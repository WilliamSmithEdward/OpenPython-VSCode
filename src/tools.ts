/**
 * Data-driven runner for external project Python tools:
 * Analyzers (Ruff, Mypy, Flake8) run on save and via `Analyse Workspace`;
 * Formatters (Ruff format, Black) run via stdin and verify the result parses.
 * Nothing runs in an untrusted workspace.
 */
import { spawn, type ChildProcess } from 'node:child_process';
import { existsSync } from 'node:fs';
import { isAbsolute, join, resolve } from 'node:path';
import * as vscode from 'vscode';
import type { Edit } from './core/actions';
import { openDoc } from './core/service';
import { flake8Report, mypyReport, rewriteEdits, ruffReport, type ToolReport } from './core/tools';

export function words(command: string): string[] {
  return [...command.matchAll(/"([^"]*)"|(\S+)/g)].map((m) => m[1] ?? m[2]);
}

/** Finds a tool binary inside custom Python venv, `.venv`/`venv`/`env`, or falls back to the bare command name. */
export function toolCommand(folder: vscode.WorkspaceFolder, section: string, bin: string): string[] {
  const configured = vscode.workspace.getConfiguration(`openpython.${section}`, folder).get<string>('command', '').trim();
  if (configured) {
    return words(configured).map((w) => w.replaceAll('${workspaceFolder}', folder.uri.fsPath));
  }
  const isWin = process.platform === 'win32';
  const exe = isWin ? `${bin}.exe` : bin;
  const binDir = isWin ? 'Scripts' : 'bin';
  const pyExe = vscode.workspace.getConfiguration('openpython.python', folder).get<string>('executable', '').trim();
  if (pyExe) {
    const customCandidate = join(resolve(folder.uri.fsPath, pyExe), '..', exe);
    if (existsSync(customCandidate)) {
      return [customCandidate];
    }
  }
  for (const venv of ['.venv', 'venv', 'env']) {
    const candidate = join(folder.uri.fsPath, venv, binDir, exe);
    if (existsSync(candidate)) {
      return [candidate];
    }
  }
  return [bin];
}

/** Resolves a path reported by a tool (including container paths) to a local workspace file. */
export function localFile(name: string, folder: vscode.WorkspaceFolder): vscode.Uri | undefined {
  if (isAbsolute(name) && existsSync(name)) {
    return vscode.Uri.file(name);
  }
  const direct = join(folder.uri.fsPath, name);
  if (existsSync(direct)) {
    return vscode.Uri.file(direct);
  }
  const parts = name.split(/[\\/]/).filter(Boolean);
  for (let i = 1; i < parts.length; i++) {
    const candidate = vscode.Uri.joinPath(folder.uri, ...parts.slice(i));
    if (existsSync(candidate.fsPath)) {
      return candidate;
    }
  }
  return undefined;
}

interface Analyzer {
  name: string;
  section: string;
  bin: string;
  configs: string[];
  args(paths: string[]): string[];
  stdinArgs?(path: string): string[];
  read(output: string): ToolReport | undefined;
}

export const ANALYZERS: Analyzer[] = [
  {
    name: 'Ruff',
    section: 'ruff',
    bin: 'ruff',
    configs: ['ruff.toml', '.ruff.toml', 'pyproject.toml'],
    args: (paths) => ['check', '--output-format=json', '--no-fix', ...(paths.length > 0 ? paths : ['.'])],
    stdinArgs: (path) => ['check', '--output-format=json', '--no-fix', '--stdin-filename', path, '-'],
    read: ruffReport,
  },
  {
    name: 'Mypy',
    section: 'mypy',
    bin: 'mypy',
    configs: ['mypy.ini', '.mypy.ini', 'pyproject.toml'],
    args: (paths) => ['--show-column-numbers', '--no-error-summary', '--no-pretty', ...(paths.length > 0 ? paths : ['.'])],
    read: mypyReport,
  },
  {
    name: 'Flake8',
    section: 'flake8',
    bin: 'flake8',
    configs: ['.flake8', 'setup.cfg', 'tox.ini'],
    args: (paths) => ['--format=%(path)s:%(row)d:%(col)d:%(code)s:%(text)s', ...(paths.length > 0 ? paths : ['.'])],
    stdinArgs: (path) => ['--format=%(path)s:%(row)d:%(col)d:%(code)s:%(text)s', '--stdin-display-name', path, '-'],
    read: flake8Report,
  },
];

interface Formatter {
  name: string;
  section: string;
  bin: string;
  args(path: string): string[];
  read(output: string, src: string): Edit[] | undefined;
}

const FORMATTERS: Record<string, Formatter> = {
  ruff: {
    name: 'Ruff',
    section: 'ruff',
    bin: 'ruff',
    args: (path) => ['format', '--stdin-filename', path, '-'],
    read: (output, src) => rewriteEdits(src, output),
  },
  black: {
    name: 'Black',
    section: 'black',
    bin: 'black',
    args: (path) => ['--quiet', '--stdin-filename', path, '-'],
    read: (output, src) => rewriteEdits(src, output),
  },
};

const pathBinCache = new Map<string, boolean>();

function isOnPath(exe: string): boolean {
  const cached = pathBinCache.get(exe);
  if (cached !== undefined) {
    return cached;
  }
  const sep = process.platform === 'win32' ? ';' : ':';
  const dirs = (process.env.PATH ?? '').split(sep).filter(Boolean);
  const found = dirs.some((d) => existsSync(join(d, exe)));
  pathBinCache.set(exe, found);
  return found;
}

function hasAnalyzer(folder: vscode.WorkspaceFolder, tool: Analyzer): boolean {
  const configured = vscode.workspace.getConfiguration(`openpython.${tool.section}`, folder).get<string>('command', '').trim();
  if (configured) {
    return true;
  }
  const isWin = process.platform === 'win32';
  const exe = isWin ? `${tool.bin}.exe` : tool.bin;
  const binDir = isWin ? 'Scripts' : 'bin';
  const pyExe = vscode.workspace.getConfiguration('openpython.python', folder).get<string>('executable', '').trim();
  const inCustomVenv = Boolean(pyExe && existsSync(join(resolve(folder.uri.fsPath, pyExe), '..', exe)));
  const inVenv = inCustomVenv || ['.venv', 'venv', 'env'].some((v) => existsSync(join(folder.uri.fsPath, v, binDir, exe)));
  const hasConfig = tool.configs.some((c) => existsSync(join(folder.uri.fsPath, c)));
  return hasConfig && (inVenv || isOnPath(exe));
}

interface Ran {
  stdout: string;
  stderr: string;
  code: number | null;
  failed?: string;
}

const MAX_TOOL_OUTPUT_BYTES = 16 * 1024 * 1024;
const TOOL_TIMEOUT_MS = 60_000;

function run(
  command: string[],
  args: string[],
  cwd: string,
  input: string | undefined,
  token?: vscode.CancellationToken,
  activeChildren?: Set<ChildProcess>,
  timeoutMs = TOOL_TIMEOUT_MS,
): Promise<Ran> {
  if (token?.isCancellationRequested) {
    return Promise.resolve({ stdout: '', stderr: '', code: null });
  }
  if (command.length === 0 || !command[0]) {
    return Promise.resolve({ stdout: '', stderr: '', code: null, failed: 'Empty command' });
  }
  return new Promise((resolve) => {
    let child: ChildProcess;
    try {
      child = spawn(command[0], [...command.slice(1), ...args], { cwd, windowsHide: true });
    } catch (error) {
      resolve({ stdout: '', stderr: '', code: null, failed: error instanceof Error ? error.message : String(error) });
      return;
    }
    activeChildren?.add(child);
    const out: Buffer[] = [];
    const err: Buffer[] = [];
    let outBytes = 0;
    let errBytes = 0;
    let overflowed = false;
    let timedOut = false;
    let settled = false;
    const finish = (result: Ran): void => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      cancel?.dispose();
      activeChildren?.delete(child);
      resolve(result);
    };
    const timer = setTimeout(() => {
      timedOut = true;
      child.kill();
    }, timeoutMs);
    const cancel = token?.onCancellationRequested(() => child.kill());
    child.stdout?.on('data', (chunk: Buffer) => {
      if (outBytes + chunk.length <= MAX_TOOL_OUTPUT_BYTES) {
        out.push(chunk);
        outBytes += chunk.length;
      } else if (!overflowed) {
        overflowed = true;
        child.kill();
      }
    });
    child.stderr?.on('data', (chunk: Buffer) => {
      if (errBytes + chunk.length <= MAX_TOOL_OUTPUT_BYTES) {
        err.push(chunk);
        errBytes += chunk.length;
      }
    });
    const text = (chunks: Buffer[]): string => Buffer.concat(chunks).toString('utf8');
    child.on('error', (error: NodeJS.ErrnoException) => {
      finish({ stdout: text(out), stderr: text(err), code: null, failed: error.code === 'ENOENT' ? `'${command[0]}' was not found` : error.message });
    });
    child.on('close', (code) => {
      const failed = timedOut ? 'Timed out' : overflowed ? 'Output exceeded size limit' : undefined;
      finish({ stdout: text(out), stderr: text(err), code, failed });
    });
    child.stdin?.on('error', () => undefined);
    child.stdin?.end(input);
  });
}

const fromFolder = (uri: vscode.Uri): string => vscode.workspace.asRelativePath(uri, false).replace(/\\/g, '/');
const SEVERITY = {
  error: vscode.DiagnosticSeverity.Error,
  warning: vscode.DiagnosticSeverity.Warning,
  information: vscode.DiagnosticSeverity.Information,
};

export interface Tools {
  disposables: vscode.Disposable[];
  format(document: vscode.TextDocument, token?: vscode.CancellationToken, range?: vscode.Range): Promise<vscode.TextEdit[] | undefined>;
  formatText(uri: vscode.Uri, src: string, token?: vscode.CancellationToken): Promise<{ edits: { start: number; end: number; text: string }[]; failed?: string } | undefined>;
  analyseWorkspace(): Promise<void>;
}

export function registerTools(log: vscode.LogOutputChannel): Tools {
  const collections = new Map(ANALYZERS.map((t) => [t, vscode.languages.createDiagnosticCollection(`openpython-${t.section}`)]));
  const running = new Map<string, Set<string> | undefined>();
  const activeChildren = new Set<ChildProcess>();
  const changeTimers = new Map<string, ReturnType<typeof setTimeout>>();
  const diskTimers = new Map<string, ReturnType<typeof setTimeout>>();
  const recentSaves = new Map<string, number>();
  let disposed = false;

  const uriKey = (uri: vscode.Uri): string => (process.platform === 'win32' ? uri.toString().toLowerCase() : uri.toString());

  const clearUri = (col: vscode.DiagnosticCollection, target: vscode.Uri): void => {
    const key = uriKey(target);
    const stale: vscode.Uri[] = [];
    col.forEach((existing) => {
      if (uriKey(existing) === key) {
        stale.push(existing);
      }
    });
    for (const u of stale) {
      col.delete(u);
    }
  };

  const toDiagnostic = (tool: Analyzer, p: { line: number; column?: number; endLine?: number; endColumn?: number; message: string; severity: 'error' | 'warning' | 'information'; code?: string }): vscode.Diagnostic => {
    const line = Math.max(p.line - 1, 0);
    const startCol = p.column ? Math.max(p.column - 1, 0) : 0;
    const endLine = p.endLine ? Math.max(p.endLine - 1, line) : line;
    const endCol = p.endColumn
      ? (endLine === line ? Math.max(p.endColumn - 1, startCol) : Math.max(p.endColumn - 1, 0))
      : Number.MAX_SAFE_INTEGER;
    const diag = new vscode.Diagnostic(new vscode.Range(line, startCol, endLine, endCol), p.message, SEVERITY[p.severity]);
    diag.source = tool.name;
    diag.code = p.code;
    return diag;
  };

  const analyseDocument = async (tool: Analyzer, folder: vscode.WorkspaceFolder, document: vscode.TextDocument): Promise<void> => {
    if (disposed || document.isClosed || !tool.stdinArgs || !vscode.workspace.isTrusted || !hasAnalyzer(folder, tool)) {
      return;
    }
    const startVersion = document.version;
    const col = collections.get(tool)!;
    try {
      const cmd = toolCommand(folder, tool.section, tool.bin);
      const args = tool.stdinArgs(fromFolder(document.uri));
      const ran = await run(cmd, args, folder.uri.fsPath, document.getText(), undefined, activeChildren);
      if (disposed || document.isClosed || document.version !== startVersion) {
        return;
      }
      const abnormal = ran.failed !== undefined
        || (ran.code !== 0 && ran.code !== 1 && !ran.stdout.trim())
        || (ran.code !== 0 && !ran.stdout.trim() && ran.stderr.trim().length > 0);
      const report = abnormal ? undefined : tool.read(ran.stdout);
      if (!report) {
        return;
      }
      clearUri(col, document.uri);
      col.set(document.uri, report.problems.map((p) => toDiagnostic(tool, p)));
    } catch (error) {
      log.warn(`${tool.name} live check failed: ${String(error)}`);
    }
  };

  const analyse = async (tool: Analyzer, folder: vscode.WorkspaceFolder, files?: vscode.Uri[]): Promise<void> => {
    if (disposed || !vscode.workspace.isTrusted || !hasAnalyzer(folder, tool)) {
      return;
    }
    const key = `${tool.section} ${folder.uri.toString()}`;
    if (running.has(key)) {
      const queued = running.get(key);
      if (queued && files) {
        files.forEach((u) => queued.add(u.toString()));
      } else {
        running.set(key, undefined);
      }
      return;
    }
    running.set(key, new Set());
    const col = collections.get(tool)!;
    try {
      const cmd = toolCommand(folder, tool.section, tool.bin);
      const args = tool.args((files ?? []).map(fromFolder));
      log.info(`> ${[...cmd, ...args].join(' ')}`);
      const ran = await run(cmd, args, folder.uri.fsPath, undefined, undefined, activeChildren);
      if (disposed) {
        return;
      }
      const abnormal = ran.failed !== undefined
        || (ran.code !== 0 && ran.code !== 1 && !ran.stdout.trim())
        || (ran.code !== 0 && !ran.stdout.trim() && ran.stderr.trim().length > 0);
      const report = abnormal ? undefined : tool.read(ran.stdout);
      if (!report) {
        log.warn(`${tool.name} gave no report${ran.failed ? `: ${ran.failed}` : ran.code !== null ? ` (exit ${ran.code})` : ''}. ${ran.stderr.trim()}`);
        return;
      }
      // Canonicalize reported URIs against open documents and requested files so Windows casing never creates duplicates.
      const canonicalByKey = new Map<string, vscode.Uri>();
      for (const doc of vscode.workspace.textDocuments) {
        canonicalByKey.set(uriKey(doc.uri), doc.uri);
      }
      if (files) {
        for (const f of files) {
          canonicalByKey.set(uriKey(f), f);
        }
      }
      const found = new Map<string, { uri: vscode.Uri; list: vscode.Diagnostic[] }>();
      const fileCache = new Map<string, vscode.Uri | undefined>();
      for (const p of report.problems) {
        let uri: vscode.Uri | undefined;
        if (fileCache.has(p.file)) {
          uri = fileCache.get(p.file);
        } else {
          uri = localFile(p.file, folder);
          fileCache.set(p.file, uri);
        }
        if (!uri) continue;
        const normKey = uriKey(uri);
        const canonical = canonicalByKey.get(normKey) ?? uri;
        let entry = found.get(normKey);
        if (!entry) {
          entry = { uri: canonical, list: [] };
          found.set(normKey, entry);
        }
        entry.list.push(toDiagnostic(tool, p));
      }
      const folderPrefix = uriKey(folder.uri).endsWith('/') ? uriKey(folder.uri) : `${uriKey(folder.uri)}/`;
      const settledKeys = new Set(
        files
          ? files.map((u) => uriKey(u))
          : [...col].map(([u]) => uriKey(u)).filter((u) => u.startsWith(folderPrefix)),
      );
      const dirtyKeys = new Set(
        vscode.workspace.textDocuments.filter((d) => d.isDirty).map((d) => uriKey(d.uri)),
      );
      // Delete any existing entries matching settled or found keys first (eliminates Windows case duplicates),
      // without clobbering live-buffer diagnostics on currently dirty open documents.
      const toClear: vscode.Uri[] = [];
      col.forEach((existing) => {
        const k = uriKey(existing);
        if (!dirtyKeys.has(k) && (settledKeys.has(k) || found.has(k))) {
          toClear.push(existing);
        }
      });
      for (const u of toClear) {
        col.delete(u);
      }
      for (const [normKey, entry] of found) {
        if (!dirtyKeys.has(normKey)) {
          col.set(entry.uri, entry.list);
        }
      }
    } catch (error) {
      log.warn(`${tool.name} failed: ${String(error)}`);
    } finally {
      const queued = running.get(key);
      running.delete(key);
      if (!disposed) {
        if (queued === undefined) {
          void analyse(tool, folder);
        } else if (queued.size > 0) {
          void analyse(tool, folder, [...queued].map((u) => vscode.Uri.parse(u)));
        }
      }
    }
  };

  const formatText = async (
    uri: vscode.Uri,
    src: string,
    token?: vscode.CancellationToken,
  ): Promise<{ edits: { start: number; end: number; text: string }[]; failed?: string } | undefined> => {
    const engine = vscode.workspace.getConfiguration('openpython.format', uri).get<string>('engine', 'openpython');
    const tool = FORMATTERS[engine];
    if (!tool) {
      return undefined;
    }
    const folder = vscode.workspace.getWorkspaceFolder(uri);
    if (!folder) {
      return undefined;
    }
    if (!vscode.workspace.isTrusted) {
      return { edits: [], failed: 'Workspace is untrusted' };
    }
    if (openDoc(uri.toString(), src).errors.length > 0) {
      return { edits: [] };
    }
    const cmd = toolCommand(folder, tool.section, tool.bin);
    const args = tool.args(fromFolder(uri));
    const ran = await run(cmd, args, folder.uri.fsPath, src, token, activeChildren);
    if (token?.isCancellationRequested) {
      return { edits: [] };
    }
    if (ran.failed || ran.code !== 0) {
      const reason = (ran.failed ?? ran.stderr.trim()) || `exit code ${ran.code ?? 'unknown'}`;
      log.warn(`${tool.name} format failed: ${reason}`);
      return { edits: [], failed: `${tool.name}: ${reason}` };
    }
    const edits = tool.read(ran.stdout, src);
    if (!edits || (edits.length > 0 && openDoc(uri.toString(), ran.stdout).errors.length > 0)) {
      return { edits: [] };
    }
    return { edits };
  };

  const format = async (
    document: vscode.TextDocument,
    token?: vscode.CancellationToken,
    range?: vscode.Range,
  ): Promise<vscode.TextEdit[] | undefined> => {
    const engine = vscode.workspace.getConfiguration('openpython.format', document).get<string>('engine', 'openpython');
    const tool = FORMATTERS[engine];
    if (!tool) {
      return undefined;
    }
    const folder = vscode.workspace.getWorkspaceFolder(document.uri);
    const version = document.version;
    const src = document.getText();
    if (!folder) {
      return undefined; // Fall back to built-in formatter for untitled/standalone files.
    }
    if (range && engine !== 'ruff') {
      return undefined; // Only Ruff supports `--range`; let callers fall back to built-in range formatting.
    }
    if (disposed || !vscode.workspace.isTrusted || openDoc(document.uri.toString(), src).errors.length > 0) {
      return [];
    }
    const cmd = toolCommand(folder, tool.section, tool.bin);
    const args = tool.args(fromFolder(document.uri));
    if (range && engine === 'ruff') {
      const rangeSpec = `${range.start.line + 1}:${range.start.character + 1}-${range.end.line + 1}:${range.end.character + 1}`;
      args.splice(args.length - 1, 0, '--range', rangeSpec);
    }
    const ran = await run(cmd, args, folder.uri.fsPath, src, token, activeChildren);
    if (token?.isCancellationRequested || document.version !== version) {
      return [];
    }
    if (ran.failed || ran.code !== 0) {
      log.warn(`${tool.name} format failed: ${ran.failed ?? ran.stderr.trim()}`);
      return [];
    }
    const edits = tool.read(ran.stdout, src);
    if (!edits || (edits.length > 0 && openDoc(document.uri.toString(), ran.stdout).errors.length > 0)) {
      return [];
    }
    return edits.map((e) => vscode.TextEdit.replace(new vscode.Range(document.positionAt(e.start), document.positionAt(e.end)), e.text));
  };

  const analyseWorkspace = async (): Promise<void> => {
    const folders = vscode.workspace.workspaceFolders ?? [];
    let ranAny = false;
    for (const folder of folders) {
      if (disposed) return;
      const active = ANALYZERS.filter((tool) => hasAnalyzer(folder, tool));
      if (active.length > 0) {
        ranAny = true;
        await Promise.all(active.map((tool) => analyse(tool, folder)));
      }
    }
    if (!ranAny && !disposed) {
      void vscode.window.showInformationMessage(
        vscode.l10n.t('No external Python analyzers (Ruff, Mypy, Flake8) were found for this workspace.'),
      );
    }
  };

  const CHANGE_DELAY_MS = 500;
  const DISK_DELAY_MS = 400;
  const isNoisePath = (p: string): boolean => /\/(?:\.git|node_modules|__pycache__|\.venv|venv|env|\.pytest_cache|\.mypy_cache|\.ruff_cache|build|dist)(?:\/|$)/i.test(p);

  const saveSub = vscode.workspace.onDidSaveTextDocument((document) => {
    if (document.languageId !== 'python' || !vscode.workspace.isTrusted) {
      return;
    }
    const folder = vscode.workspace.getWorkspaceFolder(document.uri);
    if (!folder) {
      return;
    }
    const k = uriKey(document.uri);
    clearTimeout(changeTimers.get(k));
    changeTimers.delete(k);
    clearTimeout(diskTimers.get(k));
    diskTimers.delete(k);
    recentSaves.set(k, Date.now());
    for (const tool of ANALYZERS) {
      if (vscode.workspace.getConfiguration(`openpython.${tool.section}`, folder).get<string>('run', 'onSave') === 'onSave') {
        void analyse(tool, folder, [document.uri]);
      }
    }
  });

  // Live buffer evaluation for Copilot pending edits and rollbacks:
  // - stdin-capable analyzers (Ruff, Flake8) evaluate the new in-memory text directly.
  // - disk-only analyzers (Mypy) clear stale findings while dirty and re-run if reverted to clean.
  const changeSub = vscode.workspace.onDidChangeTextDocument((event) => {
    const document = event.document;
    if (event.contentChanges.length === 0 || document.languageId !== 'python' || document.uri.scheme !== 'file' || !vscode.workspace.isTrusted) {
      return;
    }
    const folder = vscode.workspace.getWorkspaceFolder(document.uri);
    if (!folder) {
      return;
    }
    const k = uriKey(document.uri);
    clearTimeout(diskTimers.get(k));
    diskTimers.delete(k);
    clearTimeout(changeTimers.get(k));
    changeTimers.set(k, setTimeout(() => {
      changeTimers.delete(k);
      if (disposed || document.isClosed) {
        return;
      }
      for (const tool of ANALYZERS) {
        if (vscode.workspace.getConfiguration(`openpython.${tool.section}`, folder).get<string>('run', 'onSave') !== 'onSave') {
          continue;
        }
        if (tool.stdinArgs) {
          void analyseDocument(tool, folder, document);
        } else if (document.isDirty) {
          clearUri(collections.get(tool)!, document.uri);
        } else {
          void analyse(tool, folder, [document.uri]);
        }
      }
    }, CHANGE_DELAY_MS));
  });

  const closeSub = vscode.workspace.onDidCloseTextDocument((document) => {
    const k = uriKey(document.uri);
    clearTimeout(changeTimers.get(k));
    changeTimers.delete(k);
  });

  // Re-evaluate external disk writes (e.g. Copilot Agent mode or terminal edits) that bypass onDidSaveTextDocument.
  const diskWatcher = vscode.workspace.createFileSystemWatcher('**/*.py');
  const onDiskFileChanged = (uri: vscode.Uri): void => {
    if (disposed || !vscode.workspace.isTrusted || isNoisePath(uri.path)) {
      return;
    }
    const folder = vscode.workspace.getWorkspaceFolder(uri);
    if (!folder) {
      return;
    }
    const k = uriKey(uri);
    const savedAt = recentSaves.get(k);
    if (savedAt !== undefined && Date.now() - savedAt < 1500) {
      return;
    }
    const openDocMatch = vscode.workspace.textDocuments.find((d) => uriKey(d.uri) === k);
    if (openDocMatch?.isDirty) {
      return;
    }
    clearTimeout(diskTimers.get(k));
    diskTimers.set(k, setTimeout(() => {
      diskTimers.delete(k);
      if (disposed) return;
      const targetUri = vscode.workspace.textDocuments.find((d) => uriKey(d.uri) === k)?.uri ?? uri;
      for (const tool of ANALYZERS) {
        if (vscode.workspace.getConfiguration(`openpython.${tool.section}`, folder).get<string>('run', 'onSave') === 'onSave') {
          void analyse(tool, folder, [targetUri]);
        }
      }
    }, DISK_DELAY_MS));
  };
  const diskChangeSub = diskWatcher.onDidChange(onDiskFileChanged);
  const diskCreateSub = diskWatcher.onDidCreate(onDiskFileChanged);
  const diskDeleteSub = diskWatcher.onDidDelete((uri) => {
    const k = uriKey(uri);
    clearTimeout(changeTimers.get(k));
    changeTimers.delete(k);
    clearTimeout(diskTimers.get(k));
    diskTimers.delete(k);
    recentSaves.delete(k);
    for (const col of collections.values()) {
      clearPrefix(col, uri);
    }
  });

  const clearPrefix = (col: vscode.DiagnosticCollection, uri: vscode.Uri): void => {
    const prefix = uriKey(uri);
    const slash = prefix.endsWith('/') ? prefix : `${prefix}/`;
    const stale: vscode.Uri[] = [uri];
    col.forEach((existing) => {
      const s = uriKey(existing);
      if (s === prefix || s.startsWith(slash)) {
        stale.push(existing);
      }
    });
    for (const u of stale) {
      col.delete(u);
    }
  };

  const deleteSub = vscode.workspace.onDidDeleteFiles((event) => {
    for (const col of collections.values()) {
      for (const uri of event.files) {
        clearPrefix(col, uri);
      }
    }
  });

  const renameSub = vscode.workspace.onDidRenameFiles((event) => {
    for (const col of collections.values()) {
      for (const { oldUri } of event.files) {
        clearPrefix(col, oldUri);
      }
    }
  });

  const folderSub = vscode.workspace.onDidChangeWorkspaceFolders((event) => {
    for (const col of collections.values()) {
      for (const removed of event.removed) {
        clearPrefix(col, removed.uri);
      }
    }
  });

  const configSub = vscode.workspace.onDidChangeConfiguration((e) => {
    for (const tool of ANALYZERS) {
      if (!e.affectsConfiguration(`openpython.${tool.section}.run`)) {
        continue;
      }
      const col = collections.get(tool)!;
      const folders = vscode.workspace.workspaceFolders ?? [];
      if (folders.length === 0) {
        if (vscode.workspace.getConfiguration(`openpython.${tool.section}`).get<string>('run', 'onSave') === 'never') {
          col.clear();
        }
      } else {
        for (const folder of folders) {
          if (vscode.workspace.getConfiguration(`openpython.${tool.section}`, folder).get<string>('run', 'onSave') === 'never') {
            clearPrefix(col, folder.uri);
          }
        }
      }
    }
  });

  return {
    disposables: [
      saveSub,
      changeSub,
      closeSub,
      diskWatcher,
      diskChangeSub,
      diskCreateSub,
      diskDeleteSub,
      deleteSub,
      renameSub,
      folderSub,
      configSub,
      {
        dispose: () => {
          disposed = true;
          changeTimers.forEach((t) => clearTimeout(t));
          changeTimers.clear();
          diskTimers.forEach((t) => clearTimeout(t));
          diskTimers.clear();
          recentSaves.clear();
          for (const child of activeChildren) {
            if (!child.killed) child.kill();
          }
          activeChildren.clear();
        },
      },
      ...collections.values(),
    ],
    format,
    formatText,
    analyseWorkspace,
  };
}
