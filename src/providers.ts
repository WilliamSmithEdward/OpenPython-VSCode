/**
 * Thin VS Code language provider adapters backed by the pure core `Service`.
 */
import * as vscode from 'vscode';
import { codeActions, fixAll, importInsertOffset, organizeImports } from './core/actions';
import { check as runChecks, type Problem } from './core/checks';
import { compileErrors } from './core/compile';
import { format as builtinFormat } from './core/format';
import { frameworkKeyAt } from './core/frameworks';
import { globToRegExp, matchesAny } from './core/glob';
import { KEYWORDS } from './core/lexer';
import { folds, selections, todos } from './core/ranges';
import {
  docsPage, formatSignature, TOKEN_MODIFIERS, TOKEN_TYPES,
  type CompletionItemInfo, type Doc, type Resolved, type SemanticTokenInfo,
} from './core/service';
import type { Sym, SymKind } from './core/symbols';
import { requiresPythonFromPyproject, versionErrors } from './core/versions';
import type { Tools } from './tools';
import { rangeOf, type Workspace } from './workspace';

const SELECTOR: vscode.DocumentSelector = { language: 'python' };
const LEGEND = new vscode.SemanticTokensLegend([...TOKEN_TYPES], [...TOKEN_MODIFIERS]);
const DIAGNOSTIC_DELAY_MS = 200;
const LENS_REFRESH_DELAY_MS = 1000;
const WORKSPACE_CHECK_DELAY_MS = 1500;
const WORKSPACE_CHECK_SLICE_MS = 16;

const SEVERITIES = {
  error: vscode.DiagnosticSeverity.Error,
  warning: vscode.DiagnosticSeverity.Warning,
  information: vscode.DiagnosticSeverity.Information,
  hint: vscode.DiagnosticSeverity.Hint,
};

const TAGS = {
  unnecessary: vscode.DiagnosticTag.Unnecessary,
  deprecated: vscode.DiagnosticTag.Deprecated,
};

const FOLDS = {
  comment: vscode.FoldingRangeKind.Comment,
  imports: vscode.FoldingRangeKind.Imports,
  region: vscode.FoldingRangeKind.Region,
};

const KINDS: Record<SymKind | 'keyword', [vscode.SymbolKind, vscode.CompletionItemKind]> = {
  module: [vscode.SymbolKind.Module, vscode.CompletionItemKind.Module],
  class: [vscode.SymbolKind.Class, vscode.CompletionItemKind.Class],
  function: [vscode.SymbolKind.Function, vscode.CompletionItemKind.Function],
  method: [vscode.SymbolKind.Method, vscode.CompletionItemKind.Method],
  property: [vscode.SymbolKind.Property, vscode.CompletionItemKind.Property],
  variable: [vscode.SymbolKind.Variable, vscode.CompletionItemKind.Variable],
  constant: [vscode.SymbolKind.Constant, vscode.CompletionItemKind.Constant],
  typeAlias: [vscode.SymbolKind.TypeParameter, vscode.CompletionItemKind.Interface],
  keyword: [vscode.SymbolKind.Key, vscode.CompletionItemKind.Keyword],
};

class CountLens extends vscode.CodeLens {
  constructor(
    range: vscode.Range,
    readonly document: vscode.TextDocument,
    readonly kind: 'references' | 'implementations' | 'overrides',
    readonly sym: Sym,
    readonly overridden?: Sym,
  ) {
    super(range);
  }
}

function formatQuickInfo(signature: string, summary?: string, notes?: Sym['notes'], deprecated?: boolean): vscode.MarkdownString {
  const md = new vscode.MarkdownString();
  md.appendCodeblock(signature, 'python');
  const parts: string[] = [];
  if (deprecated) {
    parts.push(`**${vscode.l10n.t('Deprecated.')}**${notes?.deprecated ? ` ${notes.deprecated}` : ''}`);
  }
  if (summary) {
    parts.push(summary);
  }
  const params = Object.entries(notes?.params ?? {});
  if (params.length > 0) {
    parts.push(`${vscode.l10n.t('Parameters:')}  \n${params.map(([name, text]) => `\`${name}\` ${text}`).join('  \n')}`);
  }
  if (notes?.returns) {
    parts.push(`${vscode.l10n.t('Returns:')}  \n${notes.returns}`);
  }
  if (notes?.raises?.length) {
    parts.push(`${vscode.l10n.t('Exceptions:')}  \n${notes.raises.map((r) => `\`${r.type}\`${r.text ? ` ${r.text}` : ''}`).join('  \n')}`);
  }
  if (parts.length > 0) {
    md.appendMarkdown(parts.join('\n\n'));
  }
  return md;
}

const UTF8 = new TextDecoder();

async function readFolderPythonVersion(folder: vscode.WorkspaceFolder): Promise<string | undefined> {
  try {
    const pyproject = await vscode.workspace.fs.readFile(vscode.Uri.joinPath(folder.uri, 'pyproject.toml'));
    const ver = requiresPythonFromPyproject(UTF8.decode(pyproject));
    if (ver) {
      return ver;
    }
  } catch {
    // No pyproject.toml
  }
  try {
    const pyver = await vscode.workspace.fs.readFile(vscode.Uri.joinPath(folder.uri, '.python-version'));
    const m = /^(\d+\.\d+)/.exec(UTF8.decode(pyver).trim());
    if (m) {
      return m[1];
    }
  } catch {
    // No .python-version
  }
  return undefined;
}

function encodeSemanticTokens(doc: Doc, tokens: readonly SemanticTokenInfo[]): vscode.SemanticTokens {
  const builder = new vscode.SemanticTokensBuilder(LEGEND);
  for (const t of tokens) {
    const range = rangeOf(doc, { start: t.start, end: t.start + t.length });
    if (range.start.line === range.end.line) {
      builder.push(range.start.line, range.start.character, t.length, TOKEN_TYPES.indexOf(t.type),
        t.modifiers.reduce((mask, mod) => mask | (1 << TOKEN_MODIFIERS.indexOf(mod)), 0));
    }
  }
  return builder.build();
}

export function registerTodos(workspace: Workspace): { disposables: vscode.Disposable[]; shown: ReadonlyMap<string, vscode.Range[]> } {
  const shown = new Map<string, vscode.Range[]>();
  const timers = new Map<string, ReturnType<typeof setTimeout>>();
  const style = vscode.window.createTextEditorDecorationType({
    color: new vscode.ThemeColor('openpython.todoForeground'),
    fontWeight: 'bold',
    overviewRulerColor: new vscode.ThemeColor('openpython.todoForeground'),
    overviewRulerLane: vscode.OverviewRulerLane.Right,
  });

  const refresh = (editor: vscode.TextEditor): void => {
    if (editor.document.languageId !== 'python') {
      return;
    }
    const keywords = vscode.workspace.getConfiguration('openpython.todo', editor.document.uri)
      .get<string[]>('keywords', ['TODO', 'FIXME', 'HACK', 'XXX', 'BUG']);
    const doc = workspace.doc(editor.document);
    const ranges = todos(doc, keywords).map((s) => rangeOf(doc, s));
    editor.setDecorations(style, ranges);
    shown.set(editor.document.uri.toString(), ranges);
  };

  vscode.window.visibleTextEditors.forEach(refresh);

  return {
    shown,
    disposables: [
      style,
      { dispose: () => { timers.forEach((t) => clearTimeout(t)); timers.clear(); } },
      vscode.window.onDidChangeVisibleTextEditors((editors) => editors.forEach(refresh)),
      vscode.workspace.onDidChangeTextDocument((event) => {
        if (event.document.languageId !== 'python') {
          return;
        }
        const key = event.document.uri.toString();
        clearTimeout(timers.get(key));
        timers.set(key, setTimeout(() => {
          timers.delete(key);
          for (const editor of vscode.window.visibleTextEditors) {
            if (editor.document === event.document) {
              refresh(editor);
            }
          }
        }, DIAGNOSTIC_DELAY_MS));
      }),
      vscode.workspace.onDidChangeConfiguration((e) => {
        if (e.affectsConfiguration('openpython.todo')) {
          vscode.window.visibleTextEditors.forEach(refresh);
        }
      }),
      vscode.workspace.onDidCloseTextDocument((doc) => {
        const key = doc.uri.toString();
        clearTimeout(timers.get(key));
        timers.delete(key);
        shown.delete(key);
      }),
    ],
  };
}

export function registerProviders(workspace: Workspace, tools: Tools): vscode.Disposable[] {
  const { service, index } = workspace;
  const diagnostics = vscode.languages.createDiagnosticCollection('openpython');
  const timers = new Map<string, ReturnType<typeof setTimeout>>();
  const cachedProblems = new Map<string, { version: number; problems: Problem[] }>();
  const pyVersionCache = new Map<string, Promise<string | undefined>>();
  const pyVersionWatcher = vscode.workspace.createFileSystemWatcher('**/{pyproject.toml,.python-version}');
  const clearPyVersionCache = (): void => {
    pyVersionCache.clear();
    vscode.workspace.textDocuments.forEach((doc) => {
      if (doc.languageId === 'python') {
        scheduleCheck(doc);
      }
    });
  };
  pyVersionWatcher.onDidChange(clearPyVersionCache);
  pyVersionWatcher.onDidCreate(clearPyVersionCache);
  pyVersionWatcher.onDidDelete(clearPyVersionCache);

  const targetPythonVersionForUri = (uri: vscode.Uri): Promise<string | undefined> => {
    const configured = vscode.workspace.getConfiguration('openpython.python', uri).get<string>('version', '').trim();
    if (/^\d+\.\d+$/.test(configured)) {
      return Promise.resolve(configured);
    }
    const folder = vscode.workspace.getWorkspaceFolder(uri);
    if (!folder) {
      return Promise.resolve(undefined);
    }
    const key = folder.uri.toString();
    let pending = pyVersionCache.get(key);
    if (!pending) {
      pending = readFolderPythonVersion(folder);
      pyVersionCache.set(key, pending);
    }
    return pending;
  };

  const targetPythonVersion = (document: vscode.TextDocument): Promise<string | undefined> =>
    targetPythonVersionForUri(document.uri);

  const locationOf = async (sym: Sym): Promise<vscode.Location | undefined> => {
    const doc = await workspace.textAt(sym.uri);
    return doc ? new vscode.Location(vscode.Uri.parse(sym.uri), rangeOf(doc, { start: sym.nameStart, end: sym.nameEnd })) : undefined;
  };

  /** Batch-loads unique URIs (max 32 concurrent) to avoid EMFILE bursts on widely subclassed bases. */
  const loadTextsBatched = async (
    syms: readonly Sym[],
    token?: vscode.CancellationToken,
  ): Promise<Map<string, Awaited<ReturnType<Workspace['textAt']>>>> => {
    const texts = new Map<string, Awaited<ReturnType<Workspace['textAt']>>>();
    const uniqueUris = [...new Set(syms.map((s) => s.uri))];
    const BATCH_SIZE = 32;
    for (let i = 0; i < uniqueUris.length; i += BATCH_SIZE) {
      if (token?.isCancellationRequested) break;
      await Promise.all(uniqueUris.slice(i, i + BATCH_SIZE).map(async (uri) => {
        texts.set(uri, await workspace.textAt(uri));
      }));
    }
    return texts;
  };

  const locationsOf = async (syms: readonly Sym[], token?: vscode.CancellationToken): Promise<vscode.Location[]> => {
    if (syms.length === 0) return [];
    const texts = await loadTextsBatched(syms, token);
    if (token?.isCancellationRequested) return [];
    const out: vscode.Location[] = [];
    for (const sym of syms) {
      const doc = texts.get(sym.uri);
      if (doc) {
        out.push(new vscode.Location(vscode.Uri.parse(sym.uri), rangeOf(doc, { start: sym.nameStart, end: sym.nameEnd })));
      }
    }
    return out;
  };

  const isTemplatePath = (uri: vscode.Uri): boolean => /\{\{.+?\}\}/.test(uri.path);

  const checkDocument = async (document: vscode.TextDocument): Promise<void> => {
    if (document.languageId !== 'python') {
      return;
    }
    if (!workspace.isIndexable(document.uri) || isTemplatePath(document.uri)) {
      diagnostics.delete(document.uri);
      cachedProblems.delete(document.uri.toString());
      return;
    }
    const cfg = vscode.workspace.getConfiguration('openpython.diagnostics', document.uri);
    if (!cfg.get<boolean>('enable', true)) {
      diagnostics.delete(document.uri);
      cachedProblems.delete(document.uri.toString());
      return;
    }
    const exclude = cfg.get<string[]>('exclude', []).map(globToRegExp);
    if (matchesAny(vscode.workspace.asRelativePath(document.uri, false), exclude)) {
      diagnostics.delete(document.uri);
      cachedProblems.delete(document.uri.toString());
      return;
    }

    const startVersion = document.version;
    const doc = workspace.doc(document);
    const items: vscode.Diagnostic[] = [];
    for (const err of doc.errors) {
      const diag = new vscode.Diagnostic(rangeOf(doc, err), err.message, vscode.DiagnosticSeverity.Error);
      diag.source = 'OpenPython';
      diag.code = 'syntax-error';
      items.push(diag);
    }

    const problems: Problem[] = [];
    if (doc.errors.length === 0 && !doc.tooDeep) {
      for (const err of compileErrors(doc.module)) {
        const diag = new vscode.Diagnostic(rangeOf(doc, err), err.message, vscode.DiagnosticSeverity.Error);
        diag.source = 'OpenPython';
        diag.code = 'compile-error';
        items.push(diag);
      }
      const pyVer = await targetPythonVersion(document);
      if (document.isClosed || document.version !== startVersion) {
        return;
      }
      if (pyVer) {
        for (const err of versionErrors(doc.module, pyVer)) {
          const diag = new vscode.Diagnostic(rangeOf(doc, err), err.message, vscode.DiagnosticSeverity.Error);
          diag.source = 'OpenPython';
          diag.code = 'python-version';
          items.push(diag);
        }
      }
      if (cfg.get<boolean>('problems', true)) {
        const overrides = cfg.get<Record<string, string>>('severity', {});
        for (const p of runChecks(doc, service)) {
          const sevSetting = overrides[p.code];
          if (sevSetting === 'off') {
            continue;
          }
          problems.push(p);
          const severity = sevSetting && sevSetting in SEVERITIES
            ? SEVERITIES[sevSetting as keyof typeof SEVERITIES]
            : SEVERITIES[p.severity];
          const diag = new vscode.Diagnostic(rangeOf(doc, p), p.message, severity);
          diag.source = 'OpenPython';
          diag.code = p.code;
          if (p.tag) {
            diag.tags = [TAGS[p.tag]];
          }
          items.push(diag);
        }
      }
    }

    cachedProblems.set(document.uri.toString(), { version: document.version, problems });
    diagnostics.set(document.uri, items);
  };

  const scheduleCheck = (document: vscode.TextDocument): void => {
    if (document.languageId !== 'python' || !workspace.isIndexable(document.uri) || isTemplatePath(document.uri)) {
      return;
    }
    const key = document.uri.toString();
    cachedProblems.delete(key);
    clearTimeout(timers.get(key));
    timers.set(key, setTimeout(() => {
      timers.delete(key);
      void checkDocument(document).catch(() => undefined);
    }, DIAGNOSTIC_DELAY_MS));
  };

  vscode.workspace.textDocuments.forEach((doc) => void checkDocument(doc).catch(() => undefined));

  // Background time-sliced workspace-wide diagnostics when `openpython.diagnostics.scope === "workspace"`.
  let wsCheckTimer: ReturnType<typeof setTimeout> | undefined;
  let wsCheckGen = 0;
  const runWorkspaceDiagnostics = async (): Promise<void> => {
    const gen = ++wsCheckGen;
    const openUris = new Set(vscode.workspace.textDocuments.map((d) => d.uri.toString()));
    const uris = [...index.files.keys()].filter((u) => !workspace.isExternal(u) && !openUris.has(u));
    const folderCfgCache = new Map<string, { enabled: boolean; exclude: RegExp[]; problems: boolean; overrides: Record<string, string> }>();
    const cfgForUri = (uri: vscode.Uri) => {
      const folderKey = vscode.workspace.getWorkspaceFolder(uri)?.uri.toString() ?? '';
      let entry = folderCfgCache.get(folderKey);
      if (!entry) {
        const cfg = vscode.workspace.getConfiguration('openpython.diagnostics', uri);
        entry = {
          enabled: cfg.get<boolean>('enable', true) && cfg.get<string>('scope', 'open') === 'workspace',
          exclude: cfg.get<string[]>('exclude', []).map(globToRegExp),
          problems: cfg.get<boolean>('problems', true),
          overrides: cfg.get<Record<string, string>>('severity', {}),
        };
        folderCfgCache.set(folderKey, entry);
      }
      return entry;
    };
    const folders = vscode.workspace.workspaceFolders ?? [];
    let anyWorkspaceScope = folders.length > 0
      ? folders.some((f) => cfgForUri(f.uri).enabled)
      : (() => {
        const cfg = vscode.workspace.getConfiguration('openpython.diagnostics');
        return cfg.get<boolean>('enable', true) && cfg.get<string>('scope', 'open') === 'workspace';
      })();
    let sliceStart = performance.now();
    for (const uriStr of uris) {
      if (gen !== wsCheckGen) return;
      const uri = vscode.Uri.parse(uriStr);
      const cfg = cfgForUri(uri);
      if (!cfg.enabled) {
        continue;
      }
      anyWorkspaceScope = true;
      if (isTemplatePath(uri) || matchesAny(vscode.workspace.asRelativePath(uri, false), cfg.exclude)) {
        diagnostics.delete(uri);
        continue;
      }
      const doc = await workspace.docAt(uriStr);
      if (!doc || gen !== wsCheckGen) continue;
      const items: vscode.Diagnostic[] = [];
      for (const err of doc.errors) {
        const d = new vscode.Diagnostic(rangeOf(doc, err), err.message, vscode.DiagnosticSeverity.Error);
        d.source = 'OpenPython';
        d.code = 'syntax-error';
        items.push(d);
      }
      if (doc.errors.length === 0 && !doc.tooDeep) {
        for (const err of compileErrors(doc.module)) {
          const d = new vscode.Diagnostic(rangeOf(doc, err), err.message, vscode.DiagnosticSeverity.Error);
          d.source = 'OpenPython';
          d.code = 'compile-error';
          items.push(d);
        }
        const pyVer = await targetPythonVersionForUri(uri);
        if (gen !== wsCheckGen) return;
        if (pyVer) {
          for (const err of versionErrors(doc.module, pyVer)) {
            const d = new vscode.Diagnostic(rangeOf(doc, err), err.message, vscode.DiagnosticSeverity.Error);
            d.source = 'OpenPython';
            d.code = 'python-version';
            items.push(d);
          }
        }
        if (cfg.problems) {
          for (const p of runChecks(doc, service)) {
            const sevSetting = cfg.overrides[p.code];
            if (sevSetting === 'off') continue;
            const severity = sevSetting && sevSetting in SEVERITIES
              ? SEVERITIES[sevSetting as keyof typeof SEVERITIES]
              : SEVERITIES[p.severity];
            const d = new vscode.Diagnostic(rangeOf(doc, p), p.message, severity);
            d.source = 'OpenPython';
            d.code = p.code;
            if (p.tag) d.tags = [TAGS[p.tag]];
            items.push(d);
          }
        }
      }
      // Do not overwrite diagnostics if the file was opened in an editor during the async loop.
      if (!vscode.workspace.textDocuments.some((d) => d.uri.toString() === uriStr)) {
        diagnostics.set(uri, items);
      }
      if (performance.now() - sliceStart >= WORKSPACE_CHECK_SLICE_MS) {
        await new Promise((r) => setTimeout(r, 0));
        sliceStart = performance.now();
      }
    }
    if (gen === wsCheckGen && anyWorkspaceScope) {
      const liveOpen = new Set(vscode.workspace.textDocuments.map((d) => d.uri.toString()));
      const stale: vscode.Uri[] = [];
      diagnostics.forEach((uri) => {
        const key = uri.toString();
        if (!index.files.has(key) && !liveOpen.has(key)) {
          stale.push(uri);
        }
      });
      for (const uri of stale) {
        diagnostics.delete(uri);
      }
    }
  };
  const scheduleWorkspaceCheck = (): void => {
    clearTimeout(wsCheckTimer);
    wsCheckTimer = setTimeout(() => void runWorkspaceDiagnostics().catch(() => undefined), WORKSPACE_CHECK_DELAY_MS);
  };

  const completionMeta = new WeakMap<vscode.CompletionItem, CompletionItemInfo>();
  const callables = new WeakMap<vscode.CallHierarchyItem, Sym>();

  const toDocumentSymbol = (doc: Doc, sym: Sym): vscode.DocumentSymbol => {
    const made = new vscode.DocumentSymbol(
      sym.name,
      sym.type ?? '',
      KINDS[sym.kind][0],
      rangeOf(doc, sym),
      rangeOf(doc, { start: sym.nameStart, end: sym.nameEnd }),
    );
    if (sym.members?.length) {
      made.children = sym.members.map((m) => toDocumentSymbol(doc, m));
    }
    return made;
  };

  const referencesTo = async (doc: Doc, target: Resolved, token?: vscode.CancellationToken): Promise<vscode.Location[]> => {
    const inDoc = (other: Doc): vscode.Location[] =>
      service.references(other, target).map((span) => new vscode.Location(vscode.Uri.parse(other.uri), rangeOf(other, span)));
    if (target.local) {
      return inDoc(doc);
    }
    const names = target.syms.map((s) => s.name);
    if (names.length === 0) {
      return [];
    }
    const found: vscode.Location[] = [];
    await workspace.eachMentioning(names, token, (other) => void found.push(...inDoc(other)));
    return found;
  };

  const hierarchyItem = async (sym: Sym): Promise<vscode.TypeHierarchyItem | undefined> => {
    const doc = await workspace.textAt(sym.uri);
    return doc && new vscode.TypeHierarchyItem(
      KINDS[sym.kind][0],
      sym.name,
      sym.fqn,
      vscode.Uri.parse(sym.uri),
      rangeOf(doc, sym),
      rangeOf(doc, { start: sym.nameStart, end: sym.nameEnd }),
    );
  };

  const hierarchyItemsOf = async (syms: readonly Sym[]): Promise<vscode.TypeHierarchyItem[]> => {
    if (syms.length === 0) return [];
    const texts = await loadTextsBatched(syms);
    const out: vscode.TypeHierarchyItem[] = [];
    for (const sym of syms) {
      const doc = texts.get(sym.uri);
      if (doc) {
        out.push(new vscode.TypeHierarchyItem(
          KINDS[sym.kind][0],
          sym.name,
          sym.fqn,
          vscode.Uri.parse(sym.uri),
          rangeOf(doc, sym),
          rangeOf(doc, { start: sym.nameStart, end: sym.nameEnd }),
        ));
      }
    }
    return out;
  };

  const callItemForSym = (text: Parameters<typeof rangeOf>[0], sym: Sym): vscode.CallHierarchyItem => {
    const uri = vscode.Uri.parse(sym.uri);
    const item = new vscode.CallHierarchyItem(
      KINDS[sym.kind][0],
      sym.name,
      sym.container ?? '',
      uri,
      rangeOf(text, sym),
      rangeOf(text, { start: sym.nameStart, end: sym.nameEnd }),
    );
    callables.set(item, sym);
    return item;
  };

  const callItem = (doc: Doc, sym: Sym | undefined): vscode.CallHierarchyItem => {
    if (sym) {
      return callItemForSym(doc, sym);
    }
    const uri = vscode.Uri.parse(doc.uri);
    return new vscode.CallHierarchyItem(vscode.SymbolKind.File, vscode.workspace.asRelativePath(uri), '', uri, rangeOf(doc, doc.module), new vscode.Range(0, 0, 0, 0));
  };

  const toWorkspaceEdit = (document: vscode.TextDocument, doc: Doc, edits: readonly { start: number; end: number; text: string }[]): vscode.WorkspaceEdit => {
    const we = new vscode.WorkspaceEdit();
    for (const e of edits) {
      we.replace(document.uri, rangeOf(doc, e), e.text);
    }
    return we;
  };

  const clearDiagnosticsPrefix = (uri: vscode.Uri): void => {
    const prefix = uri.toString();
    const slash = prefix.endsWith('/') ? prefix : `${prefix}/`;
    const toDelete: vscode.Uri[] = [uri];
    diagnostics.forEach((existing) => {
      const s = existing.toString();
      if (s === prefix || s.startsWith(slash)) {
        toDelete.push(existing);
      }
    });
    for (const u of toDelete) {
      const key = u.toString();
      clearTimeout(timers.get(key));
      timers.delete(key);
      diagnostics.delete(u);
      cachedProblems.delete(key);
    }
  };

  const codeLensEmitter = new vscode.EventEmitter<void>();
  const inlayHintsEmitter = new vscode.EventEmitter<void>();
  let lensIndexGen = 0;
  let lensRefreshTimer: ReturnType<typeof setTimeout> | undefined;
  const lensRefCache = new Map<string, { key: string; cts: vscode.CancellationTokenSource; promise: Promise<Map<string, vscode.Location[]> | undefined> }>();

  const cancelLensEntry = (uriKey: string): void => {
    const prev = lensRefCache.get(uriKey);
    if (prev) {
      prev.cts.cancel();
      prev.cts.dispose();
      lensRefCache.delete(uriKey);
    }
  };

  const clearLensCache = (): void => {
    for (const entry of lensRefCache.values()) {
      entry.cts.cancel();
      entry.cts.dispose();
    }
    lensRefCache.clear();
  };

  const invalidateLenses = (): void => {
    lensIndexGen++;
    clearLensCache();
    clearTimeout(lensRefreshTimer);
    const lensCfg = vscode.workspace.getConfiguration('openpython.codeLens');
    if (
      !lensCfg.get<boolean>('references', true)
      && !lensCfg.get<boolean>('implementations', true)
      && !lensCfg.get<boolean>('overrides', true)
    ) {
      return;
    }
    lensRefreshTimer = setTimeout(() => codeLensEmitter.fire(), LENS_REFRESH_DELAY_MS);
  };

  const lensReferencesForDoc = (
    document: vscode.TextDocument,
    doc: Doc,
  ): Promise<Map<string, vscode.Location[]> | undefined> => {
    const uriKey = document.uri.toString();
    const key = `${lensIndexGen}:${document.version}`;
    const cached = lensRefCache.get(uriKey);
    if (cached && cached.key === key) {
      return cached.promise;
    }
    cancelLensEntry(uriKey);
    const syms: Sym[] = [];
    const seenFqn = new Set<string>();
    const collect = (sym: Sym): void => {
      if ((sym.kind === 'class' || sym.kind === 'function' || sym.kind === 'method') && !seenFqn.has(sym.fqn)) {
        seenFqn.add(sym.fqn);
        syms.push(sym);
      }
      sym.members?.forEach(collect);
    };
    doc.info.symbols.forEach(collect);
    const cts = new vscode.CancellationTokenSource();
    const scanToken = cts.token;
    const pending = (async (): Promise<Map<string, vscode.Location[]> | undefined> => {
      const byFqn = new Map<string, vscode.Location[]>();
      if (syms.length === 0) {
        return byFqn;
      }
      const names = [...new Set(syms.map((s) => s.name))];
      // Per-document cancellation token so editing/closing cancels stale workspace scans
      // without letting one off-screen lens cancel its visible siblings.
      await workspace.eachMentioning(names, scanToken, (other) => {
        const matched = service.referencesBatch(other, syms);
        if (matched.size === 0) {
          return;
        }
        const otherUri = vscode.Uri.parse(other.uri);
        for (const [fqn, spans] of matched) {
          let list = byFqn.get(fqn);
          if (!list) {
            list = [];
            byFqn.set(fqn, list);
          }
          for (const span of spans) {
            list.push(new vscode.Location(otherUri, rangeOf(other, span)));
          }
        }
      });
      return scanToken.isCancellationRequested ? undefined : byFqn;
    })();
    lensRefCache.set(uriKey, { key, cts, promise: pending });
    return pending;
  };

  return [
    diagnostics,
    pyVersionWatcher,
    codeLensEmitter,
    inlayHintsEmitter,
    { dispose: () => { timers.forEach((t) => clearTimeout(t)); clearTimeout(wsCheckTimer); clearTimeout(lensRefreshTimer); wsCheckGen++; clearLensCache(); pyVersionCache.clear(); } },
    vscode.workspace.onDidChangeWorkspaceFolders((event) => {
      for (const removed of event.removed) {
        pyVersionCache.delete(removed.uri.toString());
        clearDiagnosticsPrefix(removed.uri);
      }
    }),
    workspace.onDidChange(() => {
      if (!workspace.indexing) {
        invalidateLenses();
        inlayHintsEmitter.fire();
        scheduleWorkspaceCheck();
      } else {
        lensIndexGen++;
        clearLensCache();
      }
    }),
    workspace.onDidChangeDeclarations((changedUri) => {
      invalidateLenses();
      for (const doc of vscode.workspace.textDocuments) {
        if (doc.languageId === 'python' && doc.uri.toString() !== changedUri) {
          scheduleCheck(doc);
        }
      }
      scheduleWorkspaceCheck();
    }),
    vscode.workspace.onDidDeleteFiles((event) => {
      for (const uri of event.files) {
        clearDiagnosticsPrefix(uri);
      }
      scheduleWorkspaceCheck();
    }),
    vscode.workspace.onDidRenameFiles((event) => {
      for (const { oldUri } of event.files) {
        clearDiagnosticsPrefix(oldUri);
      }
      scheduleWorkspaceCheck();
    }),
    vscode.workspace.onDidChangeConfiguration((e) => {
      if (e.affectsConfiguration('openpython.python')) {
        pyVersionCache.clear();
        vscode.workspace.textDocuments.forEach((doc) => void checkDocument(doc).catch(() => undefined));
      }
      if (e.affectsConfiguration('openpython.diagnostics')) {
        const diagCfg = vscode.workspace.getConfiguration('openpython.diagnostics');
        const enabled = diagCfg.get<boolean>('enable', true);
        const scope = diagCfg.get<string>('scope', 'open');
        if (!enabled || scope !== 'workspace') {
          wsCheckGen++;
          clearTimeout(wsCheckTimer);
          const openUris = new Set(vscode.workspace.textDocuments.map((d) => d.uri.toString()));
          const stale: vscode.Uri[] = [];
          diagnostics.forEach((uri) => {
            if (!enabled || !openUris.has(uri.toString())) {
              stale.push(uri);
            }
          });
          for (const uri of stale) {
            diagnostics.delete(uri);
          }
        }
        vscode.workspace.textDocuments.forEach((doc) => void checkDocument(doc).catch(() => undefined));
        scheduleWorkspaceCheck();
      }
      if (e.affectsConfiguration('openpython.codeLens')) {
        codeLensEmitter.fire();
      }
      if (e.affectsConfiguration('openpython.inlayHints')) {
        inlayHintsEmitter.fire();
      }
    }),
    vscode.workspace.onDidOpenTextDocument((doc) => void checkDocument(doc).catch(() => undefined)),
    vscode.workspace.onDidChangeTextDocument((event) => {
      if (event.contentChanges.length === 0) {
        return;
      }
      scheduleCheck(event.document);
    }),
    vscode.workspace.onDidSaveTextDocument((doc) => {
      if (doc.languageId === 'python') {
        invalidateLenses();
      }
    }),
    vscode.workspace.onDidCloseTextDocument((doc) => {
      const key = doc.uri.toString();
      clearTimeout(timers.get(key));
      timers.delete(key);
      cachedProblems.delete(key);
      cancelLensEntry(key);
      const scope = vscode.workspace.getConfiguration('openpython.diagnostics', doc.uri).get<string>('scope', 'open');
      if (scope !== 'workspace' || doc.uri.scheme === 'untitled' || !workspace.isIndexable(doc.uri)) {
        diagnostics.delete(doc.uri);
      }
    }),

    vscode.commands.registerCommand('openpython.organizeImports', async () => {
      const editor = vscode.window.activeTextEditor;
      if (!editor || editor.document.languageId !== 'python') {
        return;
      }
      const doc = workspace.doc(editor.document);
      const edits = organizeImports(doc);
      if (edits.length > 0) {
        await vscode.workspace.applyEdit(toWorkspaceEdit(editor.document, doc, edits));
      }
    }),

    vscode.commands.registerCommand('openpython.analyseWorkspace', () => tools.analyseWorkspace()),

    vscode.commands.registerCommand('openpython.copyQualifiedName', async () => {
      const editor = vscode.window.activeTextEditor;
      if (!editor || editor.document.languageId !== 'python') return;
      const doc = workspace.doc(editor.document);
      const sym = service.resolve(doc, editor.document.offsetAt(editor.selection.active))?.syms[0];
      if (sym) {
        await vscode.env.clipboard.writeText(sym.fqn);
        void vscode.window.showInformationMessage(vscode.l10n.t('Copied {0}', sym.fqn));
      }
    }),

    vscode.commands.registerCommand('openpython.showDependencies', async () => {
      const editor = vscode.window.activeTextEditor;
      if (!editor || editor.document.languageId !== 'python') return;
      const doc = workspace.doc(editor.document);
      const locs: vscode.Location[] = [];
      for (const mod of service.dependencies(doc)) {
        const file = index.moduleFiles(mod)[0];
        if (file) {
          locs.push(new vscode.Location(vscode.Uri.parse(file.uri), new vscode.Position(0, 0)));
        }
      }
      if (locs.length === 0) {
        void vscode.window.showInformationMessage(vscode.l10n.t('No indexed dependencies found for this module.'));
      } else {
        await vscode.commands.executeCommand('editor.action.peekLocations', editor.document.uri, editor.selection.active, locs, 'peek');
      }
    }),

    vscode.commands.registerCommand('openpython.showDependants', async () => {
      const editor = vscode.window.activeTextEditor;
      if (!editor || editor.document.languageId !== 'python') return;
      const doc = workspace.doc(editor.document);
      const mod = doc.info.moduleName;
      if (!mod) return;
      const locs: vscode.Location[] = [];
      for (const other of index.files.values()) {
        if (other.uri === doc.uri || workspace.isExternal(other.uri)) continue;
        for (const imp of other.imports) {
          const target = index.resolveImportModule(other, imp.module, imp.level);
          if (target === mod || target.startsWith(`${mod}.`)) {
            const text = await workspace.textAt(other.uri);
            if (text) {
              locs.push(new vscode.Location(vscode.Uri.parse(other.uri), rangeOf(text, imp)));
            }
            break;
          }
        }
      }
      if (locs.length === 0) {
        void vscode.window.showInformationMessage(vscode.l10n.t('No modules in the workspace import {0}.', mod));
      } else {
        await vscode.commands.executeCommand('editor.action.peekLocations', editor.document.uri, editor.selection.active, locs, 'peek');
      }
    }),

    vscode.languages.registerHoverProvider(SELECTOR, {
      provideHover(document, position) {
        const doc = workspace.doc(document);
        const offset = document.offsetAt(position);
        const fKey = frameworkKeyAt(doc.info.keys, offset);
        if (fKey) {
          const uses = index.keys(fKey.kind, fKey.name);
          const decls = uses.filter((u) => u.use.declares);
          const detail = decls[0]?.use.detail ? ` \`${decls[0].use.detail}\`` : '';
          const title = fKey.kind === 'route' ? 'Route' : fKey.kind === 'url' ? 'URL' : 'Template';
          const md = new vscode.MarkdownString(`**${title}** \`${fKey.name}\`${detail}\n\n${vscode.l10n.t('Declared in {0}, used in {1}.', decls.length, uses.length - decls.length)}`);
          return new vscode.Hover(md, rangeOf(doc, fKey));
        }
        const info = service.hover(doc, offset);
        if (!info) {
          return undefined;
        }
        const md = formatQuickInfo(info.signature, info.summary, info.notes, info.deprecated);
        const sym = info.sym;
        if (sym && workspace.isStub(sym.uri)) {
          const url = docsPage(sym);
          if (url) {
            md.appendMarkdown(`\n\n[${vscode.l10n.t('Python docs')}](${url})`);
          }
        }
        return new vscode.Hover(md, rangeOf(doc, info.range));
      },
    }),

    vscode.languages.registerCompletionItemProvider(SELECTOR, {
      provideCompletionItems(document, position) {
        const doc = workspace.doc(document);
        const list = service.complete(doc, document.offsetAt(position));
        let ins: ReturnType<typeof importInsertOffset> | undefined;
        let editRange: vscode.Range | undefined;
        return list.map((entry) => {
          const item = new vscode.CompletionItem(entry.label, KINDS[entry.kind][1]);
          item.detail = entry.detail;
          if (entry.insertText) {
            item.insertText = entry.insertText;
          }
          if (entry.deprecated) {
            item.tags = [vscode.CompletionItemTag.Deprecated];
          }
          if (entry.autoImport) {
            if (!ins) {
              ins = importInsertOffset(doc);
              editRange = rangeOf(doc, { start: ins.offset, end: ins.offset });
            }
            item.additionalTextEdits = [
              vscode.TextEdit.replace(editRange!, `${ins.prefix}from ${entry.autoImport.module} import ${entry.autoImport.name}${ins.suffix}`),
            ];
          }
          if (entry.sym) {
            completionMeta.set(item, entry);
          }
          return item;
        });
      },
      resolveCompletionItem(item) {
        const meta = completionMeta.get(item);
        if (meta?.sym) {
          const md = formatQuickInfo(formatSignature(meta.sym), meta.sym.summary, meta.sym.notes, meta.sym.deprecated);
          if (workspace.isStub(meta.sym.uri)) {
            const url = docsPage(meta.sym);
            if (url) {
              md.appendMarkdown(`\n\n[${vscode.l10n.t('Python docs')}](${url})`);
            }
          }
          item.documentation = md;
        }
        return item;
      },
    }, '.'),

    vscode.languages.registerSignatureHelpProvider(SELECTOR, {
      provideSignatureHelp(document, position) {
        const doc = workspace.doc(document);
        const info = service.signatureHelp(doc, document.offsetAt(position));
        if (!info) {
          return undefined;
        }
        const sig = new vscode.SignatureInformation(info.label, info.summary);
        sig.parameters = info.params.map((p) => new vscode.ParameterInformation(p.label, p.doc));
        const help = new vscode.SignatureHelp();
        help.signatures = [sig];
        help.activeSignature = 0;
        help.activeParameter = info.activeParam;
        return help;
      },
    }, '(', ','),

    vscode.languages.registerDefinitionProvider(SELECTOR, {
      async provideDefinition(document, position) {
        const doc = workspace.doc(document);
        const offset = document.offsetAt(position);
        const fKey = frameworkKeyAt(doc.info.keys, offset);
        if (fKey) {
          if (fKey.kind === 'template') {
            const tpl = fKey.name.replace(/^\/+/, '');
            if (!tpl) return undefined;
            const found = await vscode.workspace.findFiles(`**/${tpl}`, '**/{node_modules,.venv,venv,env}/**', 1);
            return found[0] ? new vscode.Location(found[0], new vscode.Position(0, 0)) : undefined;
          }
          const decls = index.keys(fKey.kind, fKey.name).filter((u) => u.use.declares);
          const locs: vscode.Location[] = [];
          for (const d of decls) {
            const t = await workspace.textAt(d.uri);
            if (t) locs.push(new vscode.Location(vscode.Uri.parse(d.uri), rangeOf(t, d.use)));
          }
          return locs.length > 0 ? locs : undefined;
        }
        const resolved = service.resolve(doc, offset);
        if (!resolved) {
          return undefined;
        }
        if (resolved.local) {
          return new vscode.Location(document.uri, rangeOf(doc, resolved.local));
        }
        if (resolved.moduleName) {
          const file = index.moduleFiles(resolved.moduleName)[0];
          if (file) {
            return new vscode.Location(vscode.Uri.parse(file.uri), new vscode.Position(0, 0));
          }
        }
        const locs = (await Promise.all(resolved.syms.map(locationOf))).filter((l): l is vscode.Location => l !== undefined);
        return locs.length > 0 ? locs : undefined;
      },
    }),

    vscode.languages.registerDeclarationProvider(SELECTOR, {
      async provideDeclaration(document, position) {
        const doc = workspace.doc(document);
        const sym = service.resolve(doc, document.offsetAt(position))?.syms[0];
        if (!sym) return undefined;
        const base = service.overriddenMethod(sym);
        return base ? locationOf(base) : locationOf(sym);
      },
    }),

    vscode.languages.registerDocumentLinkProvider(SELECTOR, {
      provideDocumentLinks(document) {
        const doc = workspace.doc(document);
        return service.importLinks(doc).map((l) => new vscode.DocumentLink(rangeOf(doc, l), vscode.Uri.parse(l.targetUri)));
      },
    }),

    vscode.languages.registerTypeDefinitionProvider(SELECTOR, {
      async provideTypeDefinition(document, position) {
        const doc = workspace.doc(document);
        const syms = service.typeDefinition(doc, document.offsetAt(position));
        const locs = (await Promise.all(syms.map(locationOf))).filter((l): l is vscode.Location => l !== undefined);
        return locs.length > 0 ? locs : undefined;
      },
    }),

    vscode.languages.registerImplementationProvider(SELECTOR, {
      async provideImplementation(document, position) {
        const doc = workspace.doc(document);
        const sym = service.resolve(doc, document.offsetAt(position))?.syms[0];
        if (!sym) {
          return undefined;
        }
        const locs = await locationsOf(service.implementations(sym));
        return locs.length > 0 ? locs : undefined;
      },
    }),

    vscode.languages.registerReferenceProvider(SELECTOR, {
      provideReferences(document, position, _context, token) {
        const doc = workspace.doc(document);
        const resolved = service.resolve(doc, document.offsetAt(position));
        return resolved ? referencesTo(doc, resolved, token) : [];
      },
    }),

    vscode.languages.registerDocumentHighlightProvider(SELECTOR, {
      provideDocumentHighlights(document, position) {
        const doc = workspace.doc(document);
        return service.highlights(doc, document.offsetAt(position)).map((h) =>
          new vscode.DocumentHighlight(
            rangeOf(doc, h),
            h.write ? vscode.DocumentHighlightKind.Write : vscode.DocumentHighlightKind.Read,
          ),
        );
      },
    }),

    vscode.languages.registerDocumentSymbolProvider(SELECTOR, {
      provideDocumentSymbols(document) {
        const doc = workspace.doc(document);
        return doc.info.symbols.map((sym) => toDocumentSymbol(doc, sym));
      },
    }),

    vscode.languages.registerWorkspaceSymbolProvider({
      async provideWorkspaceSymbols(query, token) {
        workspace.flush();
        const syms = index.searchSymbols(query, 100, false, (uri) => workspace.isExternal(uri));
        const textMemo = new Map<string, Promise<Awaited<ReturnType<typeof workspace.textAt>>>>();
        const getText = (uri: string) => {
          let p = textMemo.get(uri);
          if (!p) {
            p = workspace.textAt(uri);
            textMemo.set(uri, p);
          }
          return p;
        };
        const built = await Promise.all(syms.map(async (sym) => {
          if (token.isCancellationRequested) return undefined;
          const doc = await getText(sym.uri);
          if (!doc) return undefined;
          const loc = new vscode.Location(vscode.Uri.parse(sym.uri), rangeOf(doc, { start: sym.nameStart, end: sym.nameEnd }));
          return new vscode.SymbolInformation(sym.name, KINDS[sym.kind][0], sym.container ?? '', loc);
        }));
        return built.filter((item): item is vscode.SymbolInformation => item !== undefined);
      },
    }),

    vscode.languages.registerDocumentSemanticTokensProvider(SELECTOR, {
      provideDocumentSemanticTokens(document) {
        const doc = workspace.doc(document);
        return encodeSemanticTokens(doc, service.semanticTokens(doc, undefined, (uri) => workspace.isStub(uri)));
      },
    }, LEGEND),

    vscode.languages.registerDocumentRangeSemanticTokensProvider(SELECTOR, {
      provideDocumentRangeSemanticTokens(document, range) {
        const doc = workspace.doc(document);
        const span = { start: document.offsetAt(range.start), end: document.offsetAt(range.end) };
        return encodeSemanticTokens(doc, service.semanticTokens(doc, span, (uri) => workspace.isStub(uri)));
      },
    }, LEGEND),

    vscode.languages.registerInlayHintsProvider(SELECTOR, {
      onDidChangeInlayHints: inlayHintsEmitter.event,
      provideInlayHints(document, range) {
        const cfg = vscode.workspace.getConfiguration('openpython.inlayHints', document.uri);
        const parameterNames = cfg.get<'none' | 'literals' | 'all'>('parameterNames', 'literals');
        const variableTypes = cfg.get<boolean>('variableTypes', false);
        const returnTypes = cfg.get<boolean>('returnTypes', false);
        if (parameterNames === 'none' && !variableTypes && !returnTypes) {
          return [];
        }
        const doc = workspace.doc(document);
        const span = { start: document.offsetAt(range.start), end: document.offsetAt(range.end) };
        return service.inlayHints(doc, span, { parameterNames, variableTypes, returnTypes }).map((h) => {
          const hint = new vscode.InlayHint(
            document.positionAt(h.offset),
            h.label,
            h.kind === 'parameter' ? vscode.InlayHintKind.Parameter : vscode.InlayHintKind.Type,
          );
          hint.paddingLeft = h.paddingLeft;
          hint.paddingRight = h.paddingRight;
          if (h.edit) {
            hint.textEdits = [vscode.TextEdit.replace(rangeOf(doc, h.edit), h.edit.text)];
          }
          return hint;
        });
      },
    }),

    vscode.languages.registerTypeHierarchyProvider(SELECTOR, {
      async prepareTypeHierarchy(document, position) {
        const doc = workspace.doc(document);
        const sym = service.resolve(doc, document.offsetAt(position))?.syms.find((s) => s.kind === 'class');
        return sym ? hierarchyItem(sym) : undefined;
      },
      async provideTypeHierarchySupertypes(item) {
        const sym = index.lookup(item.detail ?? '').find((s) => s.kind === 'class');
        if (!sym) return [];
        const parents = index.hierarchy(sym.fqn).slice(1);
        return hierarchyItemsOf(parents);
      },
      async provideTypeHierarchySubtypes(item) {
        const subs = index.subtypes(item.detail ?? '');
        return hierarchyItemsOf(subs);
      },
    }),

    vscode.languages.registerCallHierarchyProvider(SELECTOR, {
      async prepareCallHierarchy(document, position) {
        const doc = workspace.doc(document);
        const sym = service.resolve(doc, document.offsetAt(position))?.syms.find(
          (s) => s.kind === 'function' || s.kind === 'method' || s.kind === 'class',
        );
        if (!sym) return undefined;
        const targetText = sym.uri === doc.uri ? doc : await workspace.textAt(sym.uri);
        return targetText ? callItemForSym(targetText, sym) : undefined;
      },
      async provideCallHierarchyOutgoingCalls(item) {
        const sym = callables.get(item);
        if (!sym) return [];
        const doc = await workspace.docAt(sym.uri);
        if (!doc) return [];
        const calls = service.outgoingCalls(doc, sym);
        const byCallee = new Map<string, { sym: Sym; ranges: vscode.Range[] }>();
        for (const c of calls) {
          const entry = byCallee.get(c.callee.fqn) ?? { sym: c.callee, ranges: [] };
          entry.ranges.push(rangeOf(doc, c.span));
          byCallee.set(c.callee.fqn, entry);
        }
        const out: vscode.CallHierarchyOutgoingCall[] = [];
        for (const { sym: callee, ranges } of byCallee.values()) {
          const calleeText = await workspace.textAt(callee.uri);
          if (calleeText) {
            out.push(new vscode.CallHierarchyOutgoingCall(callItemForSym(calleeText, callee), ranges));
          }
        }
        return out;
      },
      async provideCallHierarchyIncomingCalls(item, token) {
        const sym = callables.get(item);
        if (!sym) return [];
        const out: vscode.CallHierarchyIncomingCall[] = [];
        await workspace.eachMentioning([sym.name], token, (doc) => {
          const calls = service.incomingCalls(doc, sym);
          const byCaller = new Map<string, { caller?: Sym; ranges: vscode.Range[] }>();
          for (const c of calls) {
            const key = c.caller?.fqn ?? '<module>';
            const entry = byCaller.get(key) ?? { caller: c.caller, ranges: [] };
            entry.ranges.push(rangeOf(doc, c.span));
            byCaller.set(key, entry);
          }
          for (const { caller, ranges } of byCaller.values()) {
            out.push(new vscode.CallHierarchyIncomingCall(callItem(doc, caller), ranges));
          }
        });
        return out;
      },
    }),

    vscode.languages.registerCodeLensProvider(SELECTOR, {
      onDidChangeCodeLenses: codeLensEmitter.event,
      provideCodeLenses(document) {
        const cfg = vscode.workspace.getConfiguration('openpython.codeLens', document.uri);
        const showRefs = cfg.get<boolean>('references', true);
        const showImpls = cfg.get<boolean>('implementations', true);
        const showOverrides = cfg.get<boolean>('overrides', true);
        if (!showRefs && !showImpls && !showOverrides) {
          return [];
        }
        const doc = workspace.doc(document);
        const lenses: CountLens[] = [];
        const addSym = (sym: Sym): void => {
          const range = rangeOf(doc, { start: sym.nameStart, end: sym.nameEnd });
          if (showRefs && (sym.kind === 'class' || sym.kind === 'function' || sym.kind === 'method')) {
            lenses.push(new CountLens(range, document, 'references', sym));
          }
          if (showImpls && (sym.kind === 'class' || sym.kind === 'method')) {
            lenses.push(new CountLens(range, document, 'implementations', sym));
          }
          if (showOverrides && sym.kind === 'method') {
            const base = service.overriddenMethod(sym);
            if (base) {
              lenses.push(new CountLens(range, document, 'overrides', sym, base));
            }
          }
          sym.members?.forEach(addSym);
        };
        doc.info.symbols.forEach(addSym);
        return lenses;
      },
      async resolveCodeLens(lens, token) {
        if (!(lens instanceof CountLens) || lens.document.isClosed || token.isCancellationRequested) {
          return lens;
        }
        const doc = workspace.doc(lens.document);
        if (lens.kind === 'overrides') {
          const base = lens.overridden ?? service.overriddenMethod(lens.sym);
          if (!base) return lens;
          const loc = await locationOf(base);
          lens.command = {
            title: vscode.l10n.t('overrides {0}', base.fqn),
            command: loc ? 'editor.action.goToLocations' : '',
            arguments: loc ? [lens.document.uri, lens.range.start, [loc], 'goto'] : [],
          };
          return lens;
        }
        if (lens.kind === 'implementations') {
          const impls = service.implementations(lens.sym);
          if (impls.length === 0) return lens;
          const locs = await locationsOf(impls, token);
          if (token.isCancellationRequested) return lens;
          lens.command = {
            title: locs.length === 1 ? vscode.l10n.t('1 implementation') : vscode.l10n.t('{0} implementations', locs.length),
            command: 'editor.action.showReferences',
            arguments: [lens.document.uri, lens.range.start, locs],
          };
          return lens;
        }
        const refMap = await lensReferencesForDoc(lens.document, doc);
        if (!refMap || token.isCancellationRequested) {
          return lens;
        }
        const locs = (refMap.get(lens.sym.fqn) ?? []).filter(
          (l) => !(l.uri.toString() === lens.document.uri.toString() && l.range.isEqual(lens.range)),
        );
        lens.command = {
          title: locs.length === 1 ? vscode.l10n.t('1 reference') : vscode.l10n.t('{0} references', locs.length),
          command: 'editor.action.showReferences',
          arguments: [lens.document.uri, lens.range.start, locs],
        };
        return lens;
      },
    }),

    vscode.languages.registerFoldingRangeProvider(SELECTOR, {
      provideFoldingRanges(document) {
        const doc = workspace.doc(document);
        return folds(doc).map((f) => {
          const r = rangeOf(doc, f);
          return new vscode.FoldingRange(r.start.line, r.end.line, f.kind ? FOLDS[f.kind] : undefined);
        });
      },
    }),

    vscode.languages.registerSelectionRangeProvider(SELECTOR, {
      provideSelectionRanges(document, positions) {
        const doc = workspace.doc(document);
        return positions.map((pos) => {
          const spans = selections(doc, document.offsetAt(pos));
          let current: vscode.SelectionRange | undefined;
          for (let i = spans.length - 1; i >= 0; i--) {
            current = new vscode.SelectionRange(rangeOf(doc, spans[i]), current);
          }
          return current ?? new vscode.SelectionRange(new vscode.Range(pos, pos));
        });
      },
    }),

    vscode.languages.registerCodeActionsProvider(SELECTOR, {
      provideCodeActions(document, range, context) {
        const doc = workspace.doc(document);
        const only = context.only;
        const fixAllKind = vscode.CodeActionKind.SourceFixAll.append('openpython');
        const wantStandard = !only
          || only.intersects(vscode.CodeActionKind.QuickFix)
          || only.intersects(vscode.CodeActionKind.Refactor);
        const wantOrg = !only || only.intersects(vscode.CodeActionKind.SourceOrganizeImports);
        const wantFixAll = !only || only.intersects(fixAllKind);
        const list: vscode.CodeAction[] = [];

        if (wantStandard) {
          const span = { start: document.offsetAt(range.start), end: document.offsetAt(range.end) };
          const wantQuickFix = !only || only.intersects(vscode.CodeActionKind.QuickFix);
          let problems: Problem[] = [];
          if (wantQuickFix && doc.errors.length === 0 && !doc.tooDeep) {
            const cached = cachedProblems.get(document.uri.toString());
            if (cached && cached.version === document.version) {
              problems = cached.problems;
            } else if (workspace.isIndexable(document.uri) && !isTemplatePath(document.uri)) {
              const diagCfg = vscode.workspace.getConfiguration('openpython.diagnostics', document.uri);
              if (diagCfg.get<boolean>('enable', true) && diagCfg.get<boolean>('problems', true)) {
                const exclude = diagCfg.get<string[]>('exclude', []).map(globToRegExp);
                if (!matchesAny(vscode.workspace.asRelativePath(document.uri, false), exclude)) {
                  const overrides = diagCfg.get<Record<string, string>>('severity', {});
                  problems = runChecks(doc, service).filter((p) => overrides[p.code] !== 'off');
                  cachedProblems.set(document.uri.toString(), { version: document.version, problems });
                }
              }
            }
          }
          for (const a of codeActions(doc, span, problems, index)) {
            const kind = a.kind === 'quickfix' ? vscode.CodeActionKind.QuickFix
              : a.kind === 'refactor.extract' ? vscode.CodeActionKind.RefactorExtract
                : a.kind === 'source.organizeImports' ? vscode.CodeActionKind.SourceOrganizeImports
                  : vscode.CodeActionKind.RefactorRewrite;
            if (only && !only.intersects(kind)) {
              continue;
            }
            const action = new vscode.CodeAction(a.title, kind);
            action.edit = toWorkspaceEdit(document, doc, a.edits);
            action.isPreferred = a.preferred;
            list.push(action);
          }
        }

        if (wantOrg) {
          const orgEdits = organizeImports(doc);
          if (orgEdits.length > 0) {
            const org = new vscode.CodeAction(vscode.l10n.t('Organize Imports'), vscode.CodeActionKind.SourceOrganizeImports);
            org.edit = toWorkspaceEdit(document, doc, orgEdits);
            list.push(org);
          }
        }
        if (wantFixAll) {
          const allEdits = fixAll(doc);
          if (allEdits.length > 0) {
            const fa = new vscode.CodeAction(vscode.l10n.t('Fix All OpenPython Issues'), fixAllKind);
            fa.edit = toWorkspaceEdit(document, doc, allEdits);
            list.push(fa);
          }
        }
        return list;
      },
    }, {
      providedCodeActionKinds: [
        vscode.CodeActionKind.QuickFix,
        vscode.CodeActionKind.RefactorExtract,
        vscode.CodeActionKind.RefactorRewrite,
        vscode.CodeActionKind.SourceOrganizeImports,
        vscode.CodeActionKind.SourceFixAll.append('openpython'),
      ],
    }),

    vscode.languages.registerRenameProvider(SELECTOR, {
      prepareRename(document, position) {
        const doc = workspace.doc(document);
        const offset = document.offsetAt(position);
        const resolved = service.resolve(doc, offset);
        if (!resolved || (!resolved.local && resolved.syms.length === 0) || resolved.syms.some((s) => workspace.isExternal(s.uri))) {
          throw new Error(vscode.l10n.t('Cannot rename this symbol.'));
        }
        const wordRange = document.getWordRangeAtPosition(position, /[A-Za-z_]\w*/);
        if (!wordRange) {
          throw new Error(vscode.l10n.t('Cannot rename this symbol.'));
        }
        return wordRange;
      },
      async provideRenameEdits(document, position, newName, token) {
        if (!/^[A-Za-z_]\w*$/.test(newName) || KEYWORDS.has(newName)) {
          throw new Error(vscode.l10n.t("'{0}' is not a valid Python identifier.", newName));
        }
        const doc = workspace.doc(document);
        const resolved = service.resolve(doc, document.offsetAt(position));
        if (!resolved || (!resolved.local && resolved.syms.length === 0) || resolved.syms.some((s) => workspace.isExternal(s.uri))) {
          return undefined;
        }
        const locs = await referencesTo(doc, resolved, token);
        if (token.isCancellationRequested) {
          return undefined;
        }
        const edit = new vscode.WorkspaceEdit();
        for (const loc of locs) {
          if (!workspace.isExternal(loc.uri.toString())) {
            edit.replace(loc.uri, loc.range, newName);
          }
        }
        return edit;
      },
    }),

    vscode.commands.registerCommand('openpython.formatFiles', async (folderUri?: vscode.Uri) => {
      const target = folderUri ?? vscode.workspace.workspaceFolders?.[0]?.uri;
      if (!target) return;
      const exclude = vscode.workspace.getConfiguration('openpython.diagnostics', target).get<string[]>('exclude', []).map(globToRegExp);
      let files: vscode.Uri[];
      try {
        const stat = await vscode.workspace.fs.stat(target);
        if ((stat.type & vscode.FileType.Directory) === 0) {
          files = [target];
        } else {
          files = (await vscode.workspace.findFiles(new vscode.RelativePattern(target, '**/*.py'), '**/{node_modules,.venv,venv,env,__pycache__,.git}/**'))
            .filter((u) => !matchesAny(vscode.workspace.asRelativePath(u, false), exclude));
        }
      } catch {
        return;
      }
      const engine = vscode.workspace.getConfiguration('openpython.format', target).get<string>('engine', 'openpython');
      const edit = new vscode.WorkspaceEdit();
      let count = 0;
      let cancelled = false;
      let formatError: string | undefined;
      await vscode.window.withProgress(
        {
          location: vscode.ProgressLocation.Notification,
          title: vscode.l10n.t('Formatting Python files...'),
          cancellable: true,
        },
        async (_progress, token) => {
          for (const uri of files) {
            if (token.isCancellationRequested) {
              cancelled = true;
              break;
            }
            const doc = await workspace.docAt(uri.toString());
            if (!doc || doc.errors.length > 0) continue;
            if (engine !== 'openpython') {
              const ext = await tools.formatText(uri, doc.src, token);
              if (ext !== undefined) {
                if (ext.failed) {
                  formatError = ext.failed;
                  break;
                }
                if (ext.edits.length > 0) {
                  for (const e of ext.edits) {
                    edit.replace(uri, rangeOf(doc, e), e.text);
                  }
                  count++;
                }
                continue;
              }
            }
            const edits = builtinFormat(doc.src);
            if (edits && edits.length > 0) {
              for (const e of edits) {
                edit.replace(uri, rangeOf(doc, e), e.text);
              }
              count++;
            }
          }
        },
      );
      if (cancelled) {
        return;
      }
      if (formatError) {
        void vscode.window.showWarningMessage(vscode.l10n.t('External formatter failed: {0}', formatError));
        return;
      }
      if (count === 0) {
        void vscode.window.showInformationMessage(vscode.l10n.t('All Python files are already formatted.'));
        return;
      }
      await vscode.workspace.applyEdit(edit);
      void vscode.window.showInformationMessage(vscode.l10n.t('Formatted {0} Python file(s).', count));
    }),

    vscode.languages.registerDocumentFormattingEditProvider(SELECTOR, {
      async provideDocumentFormattingEdits(document, _options, token) {
        const external = await tools.format(document, token);
        if (external !== undefined) {
          return external;
        }
        const doc = workspace.doc(document);
        if (doc.errors.length > 0) {
          return [];
        }
        const edits = builtinFormat(doc.src);
        return (edits ?? []).map((e) => vscode.TextEdit.replace(rangeOf(doc, e), e.text));
      },
    }),

    vscode.languages.registerDocumentRangeFormattingEditProvider(SELECTOR, {
      async provideDocumentRangeFormattingEdits(document, range, _options, token) {
        const external = await tools.format(document, token, range);
        if (external !== undefined) {
          return external;
        }
        const doc = workspace.doc(document);
        if (doc.errors.length > 0) {
          return [];
        }
        // Format the full document so paren depth and multiline-string context are preserved,
        // then emit edits only for the lines overlapping `range`.
        const edits = builtinFormat(doc.src);
        if (!edits || edits.length === 0) {
          return [];
        }
        const eol = doc.src.includes('\r\n') ? '\r\n' : '\n';
        const origLines = doc.src.split(/\r\n|\n/);
        const fmtLines = edits[0].text.split(/\r\n|\n/);
        const startLine = range.start.line;
        const endLine = range.end.character === 0 && range.end.line > range.start.line ? range.end.line - 1 : range.end.line;
        const outEdits: vscode.TextEdit[] = [];
        let fi = 0;
        for (let oi = 0; oi < origLines.length && oi <= endLine; oi++) {
          const origTrimmed = origLines[oi].replace(/[ \t]+$/, '');
          let mapped: string;
          if (origTrimmed === '') {
            if (fi < fmtLines.length && fmtLines[fi].replace(/[ \t]+$/, '') === '') {
              mapped = fmtLines[fi++];
            } else {
              mapped = '';
            }
          } else {
            while (fi < fmtLines.length && fmtLines[fi] === '') {
              fi++;
            }
            mapped = fi < fmtLines.length ? fmtLines[fi++] : origLines[oi];
          }
          if (oi >= startLine && mapped !== origLines[oi]) {
            outEdits.push(vscode.TextEdit.replace(document.lineAt(oi).range, mapped));
          }
        }
        void eol;
        return outEdits;
      },
    }),

    vscode.languages.registerOnTypeFormattingEditProvider(SELECTOR, {
      provideOnTypeFormattingEdits(document, position) {
        const line = document.lineAt(Math.max(0, position.line - 1));
        const trimmed = line.text.replace(/[ \t]+$/, '');
        if (trimmed === line.text) {
          return [];
        }
        return [vscode.TextEdit.replace(line.range, trimmed)];
      },
    }, '\n'),
  ];
}
