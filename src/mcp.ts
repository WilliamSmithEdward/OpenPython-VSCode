/**
 * Built-in Model Context Protocol (MCP) Streamable HTTP server for OpenPython.
 *
 * Exposes OpenPython's live in-memory Python language engine directly to VS Code
 * agents (such as Copilot Agent mode) via `vscode.lm.registerMcpServerDefinitionProvider`
 * and `McpHttpServerDefinition` over a loopback-only (`127.0.0.1`) HTTP endpoint
 * authenticated with a per-session random Bearer token.
 *
 * Zero third-party runtime dependencies; starts on first MCP definition query.
 */
import { randomBytes } from 'node:crypto';
import { realpath } from 'node:fs/promises';
import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http';
import { dirname, isAbsolute, relative, resolve as resolvePath } from 'node:path';
import * as vscode from 'vscode';
import { codeActions, organizeImports } from './core/actions';
import { check as runChecks, type Problem } from './core/checks';
import { compileErrors } from './core/compile';
import { format as builtinFormat } from './core/format';
import { frameworkKeyAt } from './core/frameworks';
import { globToRegExp, matchesAny } from './core/glob';
import {
  formatSymbolSummary,
  isAllowedHost,
  isAllowedOrigin,
  isAuthorizedBearer,
  isJsonContentType,
  isValidPythonIdentifier,
  isValidPythonModuleName,
  LATEST_MCP_VERSION,
  lineColToOffset,
  lineTextAt,
  McpDispatcher,
  McpToolError,
  offsetToLineCol,
  SUPPORTED_MCP_VERSIONS,
  type McpPromptDef,
  type McpResourceDef,
  type McpResourceTemplateDef,
  type McpToolDef,
} from './core/mcp';
import { rewriteModuleImports } from './core/move';
import { dependencyRefs, pyprojectScripts } from './core/pyproject';
import { discoverTests, isTestFilePath, testClasses, type DiscoveredTest } from './core/pytest';
import { Service, type Doc, type Resolved } from './core/service';
import type { Sym } from './core/symbols';
import { versionErrors } from './core/versions';
import { discoverInterpreters, probePythonVersion, pythonExecutable } from './launchpad';
import type { Tools } from './tools';
import type { Workspace } from './workspace';

const MAX_MCP_BODY_BYTES = 2 * 1024 * 1024;
const MAX_CONCURRENT_REQUESTS = 16;
const MCP_PATH = '/mcp';
const VALID_SEVERITIES = new Set(['error', 'warning', 'information', 'hint']);
const PROTECTED_DIR_RE = /(?:^|\/)(?:\.venv|venv|env|\.git|node_modules)(?:\/|$)/i;

const READ_ONLY_ANNOTATIONS = {
  readOnlyHint: true,
  destructiveHint: false,
  idempotentHint: true,
  openWorldHint: false,
} as const;

export interface McpServerHandle {
  disposables: vscode.Disposable[];
  /** Starts the loopback MCP server (if not already running) and returns its URL and auth token. */
  ensureStarted(): Promise<{ url: string; token: string }>;
  /** Number of times VS Code has queried `provideMcpServerDefinitions`. */
  providerCalls(): number;
}

function asString(value: unknown, field: string, required = true): string | undefined {
  if (value === undefined || value === null || value === '') {
    if (required) {
      throw new McpToolError(`Missing required string parameter '${field}'.`);
    }
    return undefined;
  }
  if (typeof value !== 'string') {
    throw new McpToolError(`Parameter '${field}' must be a string.`);
  }
  return value;
}

function asInt(value: unknown, field: string, min: number, max: number, fallback?: number): number {
  if (value === undefined || value === null) {
    if (fallback !== undefined) return fallback;
    throw new McpToolError(`Missing required integer parameter '${field}'.`);
  }
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    throw new McpToolError(`Parameter '${field}' must be a number.`);
  }
  return Math.max(min, Math.min(max, Math.floor(value)));
}

function asBool(value: unknown, fallback: boolean): boolean {
  return typeof value === 'boolean' ? value : fallback;
}

function isWithinFolder(targetFsPath: string, folderFsPath: string): boolean {
  const rel = relative(folderFsPath, targetFsPath);
  if (rel === '') return true;
  if (isAbsolute(rel)) return false;
  return rel !== '..' && !rel.startsWith('..\\') && !rel.startsWith('../');
}

/**
 * Resolves `realpath` on target (or its nearest existing ancestor) to block symlink escapes.
 * Returns the canonical on-disk path when the target exists inside the folder, or the original
 * `targetFsPath` when only an ancestor exists inside the folder; returns `undefined` if outside.
 */
async function resolveCanonicalWithinFolder(targetFsPath: string, folderFsPath: string): Promise<string | undefined> {
  if (!isWithinFolder(targetFsPath, folderFsPath)) {
    return undefined;
  }
  let realFolder: string;
  try {
    realFolder = await realpath(folderFsPath);
  } catch {
    return undefined;
  }
  let probe = targetFsPath;
  while (true) {
    try {
      const resolved = await realpath(probe);
      if (!isWithinFolder(resolved, realFolder)) {
        return undefined;
      }
      return probe === targetFsPath ? resolved : targetFsPath;
    } catch {
      const parent = dirname(probe);
      if (parent === probe) {
        return undefined;
      }
      probe = parent;
    }
  }
}

const isTemplatePath = (uri: vscode.Uri): boolean => /\{\{.+?\}\}/.test(uri.path);

function displayPath(uri: vscode.Uri): string {
  const folder = vscode.workspace.getWorkspaceFolder(uri);
  if (folder) {
    const rel = vscode.workspace.asRelativePath(uri, (vscode.workspace.workspaceFolders?.length ?? 0) > 1);
    return rel.replace(/\\/g, '/');
  }
  return uri.scheme === 'file' ? uri.fsPath : uri.toString();
}

function applyTextEditsInMemory(src: string, edits: readonly { start: number; end: number; text: string }[]): string {
  const sorted = [...edits].sort((a, b) => b.start - a.start);
  let out = src;
  for (const e of sorted) {
    out = out.slice(0, e.start) + e.text + out.slice(e.end);
  }
  return out;
}

async function readFolderPythonVersion(folder: vscode.WorkspaceFolder | undefined): Promise<string | undefined> {
  if (!folder) return undefined;
  const configured = vscode.workspace.getConfiguration('openpython.python', folder.uri).get<string>('version', '').trim();
  if (/^\d+\.\d+$/.test(configured)) {
    return configured;
  }
  const decoder = new TextDecoder();
  try {
    const pv = decoder.decode(await vscode.workspace.fs.readFile(vscode.Uri.joinPath(folder.uri, '.python-version'))).trim();
    const m = /^(\d+\.\d+)/.exec(pv);
    if (m) return m[1];
  } catch {
    // No .python-version
  }
  try {
    const toml = decoder.decode(await vscode.workspace.fs.readFile(vscode.Uri.joinPath(folder.uri, 'pyproject.toml')));
    const m = /requires-python\s*=\s*["'][^"']*?(\d+\.\d+)/.exec(toml);
    if (m) return m[1];
  } catch {
    // No pyproject.toml
  }
  return undefined;
}

function readRequestBody(req: IncomingMessage): Promise<string | 'too_large'> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    let total = 0;
    let settled = false;
    req.on('data', (chunk: Buffer) => {
      if (settled) return;
      total += chunk.length;
      if (total > MAX_MCP_BODY_BYTES) {
        settled = true;
        chunks.length = 0;
        resolve('too_large');
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      if (!settled) {
        settled = true;
        resolve(Buffer.concat(chunks).toString('utf8'));
      }
    });
    req.on('close', () => {
      if (!settled) {
        settled = true;
        chunks.length = 0;
        reject(new Error('Request aborted before completion'));
      }
    });
    req.on('error', (err) => {
      if (!settled) {
        settled = true;
        chunks.length = 0;
        reject(err);
      }
    });
  });
}

function sendJson(res: ServerResponse, status: number, body: unknown, extraHeaders?: Record<string, string>): void {
  const payload = JSON.stringify(body);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': String(Buffer.byteLength(payload, 'utf8')),
    'Cache-Control': 'no-store',
    ...extraHeaders,
  });
  res.end(payload);
}

export function registerMcpServer(
  workspace: Workspace,
  tools: Tools,
  log: vscode.LogOutputChannel,
  extensionVersion: string,
): McpServerHandle {
  const service = new Service(workspace.index);
  let disposed = false;
  let server: Server | undefined;
  let port = 0;
  let authToken = '';
  let startPromise: Promise<{ url: string; token: string }> | undefined;

  /** Resolves a workspace-relative path, absolute path, or URI while enforcing symlink-safe workspace containment. */
  const resolveWorkspaceUri = async (rawPath: string, opts?: { forWrite?: boolean }): Promise<vscode.Uri> => {
    const trimmed = rawPath.trim();
    if (!trimmed) {
      throw new McpToolError('File path must not be empty.');
    }
    const folders = vscode.workspace.workspaceFolders ?? [];
    let candidate: vscode.Uri | undefined;

    if (/^[a-z][a-z0-9+.-]*:\/\//i.test(trimmed)) {
      candidate = vscode.Uri.parse(trimmed);
    } else if (isAbsolute(trimmed)) {
      candidate = vscode.Uri.file(trimmed);
    } else {
      const normalizedRel = trimmed.replace(/\\/g, '/').replace(/^\.\//, '');
      // Multi-root prefix match (`folderName/path/to/file.py`).
      if (folders.length > 1) {
        const slash = normalizedRel.indexOf('/');
        if (slash > 0) {
          const prefix = normalizedRel.slice(0, slash);
          const rest = normalizedRel.slice(slash + 1);
          const matchedFolder = folders.find((f) => f.name === prefix);
          if (matchedFolder) {
            candidate = vscode.Uri.file(resolvePath(matchedFolder.uri.fsPath, rest));
          }
        }
      }
      if (!candidate) {
        for (const folder of folders) {
          const probe = vscode.Uri.file(resolvePath(folder.uri.fsPath, normalizedRel));
          const key = probe.toString();
          if (workspace.index.files.has(key) || vscode.workspace.textDocuments.some((d) => d.uri.toString() === key)) {
            candidate = probe;
            break;
          }
          try {
            await vscode.workspace.fs.stat(probe);
            candidate = probe;
            break;
          } catch {
            // Try next folder
          }
        }
      }
      if (!candidate && folders[0]) {
        candidate = vscode.Uri.file(resolvePath(folders[0].uri.fsPath, normalizedRel));
      }
    }

    if (!candidate) {
      throw new McpToolError(`Could not resolve path '${rawPath}' without an open workspace folder.`);
    }

    const rawKey = candidate.toString();
    let inWorkspace = false;
    if (candidate.scheme === 'file') {
      for (const f of folders) {
        if (f.uri.scheme !== 'file') continue;
        const canonical = await resolveCanonicalWithinFolder(candidate.fsPath, f.uri.fsPath);
        if (canonical !== undefined) {
          candidate = vscode.Uri.file(canonical);
          inWorkspace = true;
          break;
        }
      }
    } else if (!candidate.path.split('/').includes('..') && folders.some((f) => {
      if (f.uri.scheme !== candidate!.scheme) return false;
      const base = f.uri.path.endsWith('/') ? f.uri.path : `${f.uri.path}/`;
      return candidate!.path === f.uri.path || candidate!.path.startsWith(base);
    })) {
      inWorkspace = true;
    }

    const key = candidate.toString();
    const isKnown = workspace.index.files.has(key)
      || workspace.index.files.has(rawKey)
      || vscode.workspace.textDocuments.some((d) => d.uri.toString() === key || d.uri.toString() === rawKey);

    if (opts?.forWrite) {
      if (
        !inWorkspace
        || workspace.isExternal(key)
        || workspace.isExternal(rawKey)
        || workspace.isExcluded(candidate)
        || PROTECTED_DIR_RE.test(candidate.path)
        || !workspace.isIndexable(candidate)
      ) {
        throw new McpToolError(`Write denied: '${rawPath}' must be an editable workspace Python file.`);
      }
      if (!/\.(?:py|pyi)$/i.test(candidate.path)) {
        throw new McpToolError(`Write denied: '${rawPath}' is not a Python (.py/.pyi) file.`);
      }
      return candidate;
    }

    if (!inWorkspace && !isKnown) {
      throw new McpToolError(`Access denied: '${rawPath}' is outside the open workspace.`);
    }
    return candidate;
  };

  const loadDoc = async (rawPath: string, opts?: { forWrite?: boolean }): Promise<{ uri: vscode.Uri; doc: Doc }> => {
    await workspace.ready;
    workspace.flush();
    const uri = await resolveWorkspaceUri(rawPath, opts);
    const doc = await workspace.docAt(uri.toString());
    if (!doc) {
      throw new McpToolError(`Could not read Python file '${displayPath(uri)}'.`);
    }
    return { uri, doc };
  };

  const resolveTarget = async (
    args: Record<string, unknown>,
  ): Promise<{ doc?: Doc; resolved?: Resolved; sym?: Sym }> => {
    await workspace.ready;
    workspace.flush();
    const fqn = asString(args.fqn, 'fqn', false);
    const pathArg = asString(args.path, 'path', false);

    if (pathArg) {
      const { doc } = await loadDoc(pathArg);
      const line = asInt(args.line, 'line', 1, 1_000_000);
      const column = asInt(args.column, 'column', 1, 1_000_000, 1);
      const offset = lineColToOffset(doc.src, line, column);
      const resolved = service.resolve(doc, offset);
      return { doc, resolved, sym: resolved?.syms[0] };
    }
    if (fqn) {
      const syms = workspace.index.lookup(fqn);
      if (syms.length > 0) {
        const sym = syms[0];
        const doc = await workspace.docAt(sym.uri);
        return { doc, resolved: { syms: [...syms] }, sym };
      }
      const shortSyms = workspace.index.lookupShort(fqn).filter((s) => !workspace.isExternal(s.uri));
      if (shortSyms.length > 0) {
        const sym = shortSyms[0];
        const doc = await workspace.docAt(sym.uri);
        return { doc, resolved: { syms: [...shortSyms] }, sym };
      }
      if (workspace.index.moduleFiles(fqn).length > 0) {
        return { resolved: { syms: [], moduleName: fqn } };
      }
      return {};
    }
    throw new McpToolError("Provide either 'path' + 'line' (+ optional 'column') or 'fqn'.");
  };

  const collectDocDiagnostics = async (
    uri: vscode.Uri,
    doc: Doc,
    pyVerCache?: Map<string, Promise<string | undefined>>,
  ): Promise<Record<string, unknown>[]> => {
    const file = displayPath(uri);
    const items: Record<string, unknown>[] = [];
    const seen = new Set<string>();
    const pushDiag = (source: string, severity: string, code: string | undefined, message: string, line: number, column: number, endLine: number, endColumn: number): void => {
      const dedup = `${source}|${code ?? ''}|${line}|${column}|${message}`;
      if (seen.has(dedup)) return;
      seen.add(dedup);
      const entry: Record<string, unknown> = { file, source, severity, message, line, column, endLine, endColumn };
      if (code) entry.code = code;
      items.push(entry);
    };

    for (const err of doc.errors) {
      const s = offsetToLineCol(doc.src, err.start);
      const e = offsetToLineCol(doc.src, err.end);
      pushDiag('OpenPython', 'error', 'syntax-error', err.message, s.line, s.column, e.line, e.column);
    }
    if (doc.errors.length === 0 && !doc.tooDeep) {
      for (const err of compileErrors(doc.module)) {
        const s = offsetToLineCol(doc.src, err.start);
        const e = offsetToLineCol(doc.src, err.end);
        pushDiag('OpenPython', 'error', 'compile-error', err.message, s.line, s.column, e.line, e.column);
      }
      const folder = vscode.workspace.getWorkspaceFolder(uri);
      let pyVer: string | undefined;
      if (folder && pyVerCache) {
        const fk = folder.uri.toString();
        let pending = pyVerCache.get(fk);
        if (!pending) {
          pending = readFolderPythonVersion(folder);
          pyVerCache.set(fk, pending);
        }
        pyVer = await pending;
      } else {
        pyVer = await readFolderPythonVersion(folder);
      }
      if (pyVer) {
        for (const err of versionErrors(doc.module, pyVer)) {
          const s = offsetToLineCol(doc.src, err.start);
          const e = offsetToLineCol(doc.src, err.end);
          pushDiag('OpenPython', 'error', 'python-version', err.message, s.line, s.column, e.line, e.column);
        }
      }
      const cfg = vscode.workspace.getConfiguration('openpython.diagnostics', uri);
      if (cfg.get<boolean>('problems', true)) {
        const overrides = cfg.get<Record<string, string>>('severity', {});
        const problems: Problem[] = runChecks(doc, service);
        for (const p of problems) {
          const override = overrides[p.code];
          if (override === 'off') continue;
          const sev = override && VALID_SEVERITIES.has(override) ? override : p.severity;
          const s = offsetToLineCol(doc.src, p.start);
          const e = offsetToLineCol(doc.src, p.end);
          pushDiag('OpenPython', sev, p.code, p.message, s.line, s.column, e.line, e.column);
        }
      }
    }

    // Merge any external linter diagnostics (Ruff, Mypy, Flake8) already reported in VS Code.
    const sevNames = ['error', 'warning', 'information', 'hint'];
    for (const d of vscode.languages.getDiagnostics(uri)) {
      if (d.source === 'OpenPython') continue;
      const code = typeof d.code === 'object' && d.code !== null ? String(d.code.value) : d.code !== undefined ? String(d.code) : undefined;
      pushDiag(
        d.source ?? 'external',
        sevNames[d.severity] ?? 'warning',
        code,
        d.message,
        d.range.start.line + 1,
        d.range.start.character + 1,
        d.range.end.line + 1,
        d.range.end.character + 1,
      );
    }
    return items;
  };

  const buildWorkspaceOverview = async (): Promise<Record<string, unknown>> => {
    await workspace.ready;
    workspace.flush();
    const folders = vscode.workspace.workspaceFolders ?? [];
    const primary = folders[0];
    const activeExe = pythonExecutable(primary?.uri);
    const activeVersion = vscode.workspace.isTrusted ? await probePythonVersion(activeExe) : undefined;
    const interpreters = discoverInterpreters(primary).slice(0, 10).map((c) => ({
      executable: c.executable,
      label: c.label,
    }));

    const decoder = new TextDecoder();
    const projectDependencies: { file: string; packages: string[]; scripts?: { name: string; target: string }[] }[] = [];
    for (const folder of folders) {
      try {
        const tomlUri = vscode.Uri.joinPath(folder.uri, 'pyproject.toml');
        const toml = decoder.decode(await vscode.workspace.fs.readFile(tomlUri));
        const packages = [...new Set(dependencyRefs(toml, true).map((d) => d.name))];
        const scripts = pyprojectScripts(toml).map((s) => ({ name: s.name, target: s.target }));
        projectDependencies.push({
          file: displayPath(tomlUri),
          packages,
          ...(scripts.length > 0 ? { scripts } : {}),
        });
      } catch {
        // No pyproject.toml in folder
      }
      try {
        const reqUri = vscode.Uri.joinPath(folder.uri, 'requirements.txt');
        const req = decoder.decode(await vscode.workspace.fs.readFile(reqUri));
        const packages = [...new Set(dependencyRefs(req, false).map((d) => d.name))];
        if (packages.length > 0) {
          projectDependencies.push({ file: displayPath(reqUri), packages });
        }
      } catch {
        // No requirements.txt in folder
      }
    }

    const stats = workspace.indexStats();
    const routes = workspace.index.definedKeys('route').slice(0, 50);
    const djangoUrls = workspace.index.definedKeys('url').slice(0, 50);
    const fixtures = workspace.index.allFixtures()
      .filter((f) => !workspace.isExternal(f.uri))
      .slice(0, 50)
      .map((f) => f.name);

    return {
      trusted: vscode.workspace.isTrusted,
      workspaceFolders: folders.map((f) => ({ name: f.name, path: f.uri.fsPath })),
      python: {
        executable: activeExe,
        version: activeVersion ?? null,
        targetVersion: (await readFolderPythonVersion(primary)) ?? null,
        discovered: interpreters,
      },
      index: {
        workspaceFiles: stats.files,
        workspaceSymbols: stats.symbols,
        stdlibStubFiles: stats.stubFiles,
        stdlibStubSymbols: stats.stubSymbols,
        sitePackageFiles: stats.siteFiles,
        sitePackageSymbols: stats.siteSymbols,
      },
      dependencies: projectDependencies,
      frameworks: {
        routes,
        djangoUrls,
        pytestFixtures: fixtures,
      },
    };
  };

  const buildWorkspaceDiagnostics = async (
    pathArg: string | undefined,
    severityFilter: string | undefined,
    limit: number,
  ): Promise<Record<string, unknown>> => {
    await workspace.ready;
    workspace.flush();
    const all: Record<string, unknown>[] = [];
    let scannedFiles = 0;
    let totalFiles = 0;
    let stoppedEarly = false;
    if (pathArg) {
      const { uri, doc } = await loadDoc(pathArg);
      scannedFiles = 1;
      totalFiles = 1;
      all.push(...await collectDocDiagnostics(uri, doc));
    } else {
      const pyVerCache = new Map<string, Promise<string | undefined>>();
      const folderCfgCache = new Map<string, { enabled: boolean; exclude: RegExp[] }>();
      const diagCfgFor = (uri: vscode.Uri) => {
        const fk = vscode.workspace.getWorkspaceFolder(uri)?.uri.toString() ?? '';
        let entry = folderCfgCache.get(fk);
        if (!entry) {
          const cfg = vscode.workspace.getConfiguration('openpython.diagnostics', uri);
          entry = {
            enabled: cfg.get<boolean>('enable', true),
            exclude: cfg.get<string[]>('exclude', []).map(globToRegExp),
          };
          folderCfgCache.set(fk, entry);
        }
        return entry;
      };
      const workspaceUris = [...workspace.index.files.keys()].filter((u) => {
        if (workspace.isExternal(u)) return false;
        const uri = vscode.Uri.parse(u);
        if (isTemplatePath(uri)) return false;
        const cfg = diagCfgFor(uri);
        if (!cfg.enabled) return false;
        return !matchesAny(vscode.workspace.asRelativePath(uri, false), cfg.exclude);
      }).sort();
      totalFiles = workspaceUris.length;
      const BATCH_SIZE = 32;
      for (let i = 0; i < workspaceUris.length; i += BATCH_SIZE) {
        if (all.length >= limit * 2) {
          stoppedEarly = true;
          break;
        }
        const chunk = workspaceUris.slice(i, i + BATCH_SIZE);
        const batchResults = await Promise.all(chunk.map(async (uriStr) => {
          const uri = vscode.Uri.parse(uriStr);
          const doc = await workspace.docAt(uriStr);
          return doc ? collectDocDiagnostics(uri, doc, pyVerCache) : [];
        }));
        scannedFiles += chunk.length;
        for (const list of batchResults) {
          for (const d of list) {
            if (!severityFilter || d.severity === severityFilter) {
              all.push(d);
            }
          }
        }
      }
    }

    const filtered = severityFilter
      ? all.filter((d) => d.severity === severityFilter)
      : all;
    filtered.sort((a, b) =>
      String(a.file).localeCompare(String(b.file))
      || Number(a.line) - Number(b.line)
      || Number(a.column) - Number(b.column));

    const sliced = filtered.slice(0, limit);
    return {
      returned: sliced.length,
      total: stoppedEarly ? null : filtered.length,
      truncated: stoppedEarly || filtered.length > limit,
      scannedFiles,
      totalFiles,
      diagnostics: sliced,
    };
  };

  const buildFileOutline = (uri: vscode.Uri, doc: Doc): Record<string, unknown> => {
    const file = displayPath(uri);
    const formatTree = (sym: Sym): Record<string, unknown> => {
      const item = formatSymbolSummary(sym, doc.src);
      if (sym.members?.length) {
        item.members = sym.members.map(formatTree);
      }
      return item;
    };
    return {
      file,
      module: doc.info.moduleName,
      lines: doc.src.length === 0 ? 0 : doc.src.split('\n').length,
      syntaxErrors: doc.errors.length,
      tooDeep: Boolean(doc.tooDeep),
      summary: doc.info.summary ?? null,
      exports: doc.info.exports ?? null,
      imports: doc.info.imports.map((imp) => ({
        local: imp.local,
        module: imp.module,
        importedName: imp.importedName ?? null,
        level: imp.level,
        star: Boolean(imp.star),
      })),
      symbols: doc.info.symbols.map(formatTree),
    };
  };

  const buildSymbolHoverByFqn = async (fqn: string): Promise<Record<string, unknown>> => {
    const { doc, sym } = await resolveTarget({ fqn });
    if (!sym || !doc) {
      return { found: false, fqn };
    }
    const info = service.hover(doc, sym.nameStart);
    const pos = offsetToLineCol(doc.src, sym.nameStart);
    const out: Record<string, unknown> = {
      found: true,
      signature: info?.signature ?? sym.fqn,
      summary: info?.summary ?? sym.summary ?? null,
      notes: info?.notes ?? sym.notes ?? null,
      deprecated: Boolean(info?.deprecated ?? sym.deprecated),
      definition: {
        fqn: sym.fqn,
        kind: sym.kind,
        file: displayPath(vscode.Uri.parse(sym.uri)),
        line: pos.line,
        column: pos.column,
      },
    };
    if (sym.kind === 'class') {
      out.mro = workspace.index.hierarchy(sym.fqn).map((s) => s.fqn);
      out.subtypes = workspace.index.subtypes(sym.fqn).map((s) => s.fqn);
    }
    return out;
  };

  const mcpTools: McpToolDef[] = [
    {
      name: 'python_workspace_overview',
      title: 'Python Workspace Overview',
      description: 'Summarize the open Python workspace: active interpreter, discovered virtual environments, indexed file/symbol counts, pyproject.toml/requirements dependencies & scripts, and discovered web routes or pytest fixtures.',
      inputSchema: {
        type: 'object',
        properties: {},
        additionalProperties: false,
      },
      annotations: { ...READ_ONLY_ANNOTATIONS, title: 'Python Workspace Overview' },
      handler: () => buildWorkspaceOverview(),
    },
    {
      name: 'python_diagnostics',
      title: 'Python Diagnostics',
      description: 'Check a Python file (including live unsaved editor buffers) or the entire workspace for syntax, compile-time, Python-version, static analysis (unused imports/locals, unreachable code, arity mismatches, mutable defaults, deprecated calls), and active Ruff/Mypy/Flake8 diagnostics.',
      inputSchema: {
        type: 'object',
        properties: {
          path: { type: 'string', description: 'Optional workspace-relative or absolute path to a Python file. Omit to check all workspace Python files.' },
          severity: { type: 'string', enum: ['error', 'warning', 'information', 'hint'], description: 'Optional severity filter.' },
          limit: { type: 'integer', minimum: 1, maximum: 500, default: 200, description: 'Maximum diagnostics to return.' },
        },
        additionalProperties: false,
      },
      annotations: { ...READ_ONLY_ANNOTATIONS, title: 'Python Diagnostics' },
      handler: (args) => buildWorkspaceDiagnostics(
        asString(args.path, 'path', false),
        asString(args.severity, 'severity', false),
        asInt(args.limit, 'limit', 1, 500, 200),
      ),
    },
    {
      name: 'python_search_symbols',
      title: 'Search Python Symbols',
      description: 'Fuzzy or exact semantic search for Python classes, functions, methods, variables, and type aliases across the indexed workspace (and optionally stdlib stubs or site-packages).',
      inputSchema: {
        type: 'object',
        properties: {
          query: { type: 'string', description: 'Symbol name or qualified name substring/subsequence to search for.' },
          kind: { type: 'string', enum: ['class', 'function', 'method', 'variable', 'property', 'type'], description: 'Optional symbol kind filter.' },
          includeExternal: { type: 'boolean', default: false, description: 'Include stdlib stubs and .venv site-packages.' },
          limit: { type: 'integer', minimum: 1, maximum: 100, default: 30, description: 'Maximum results to return.' },
        },
        required: ['query'],
        additionalProperties: false,
      },
      annotations: { ...READ_ONLY_ANNOTATIONS, title: 'Search Python Symbols' },
      handler: async (args) => {
        await workspace.ready;
        workspace.flush();
        const query = asString(args.query, 'query', true)!;
        const kind = asString(args.kind, 'kind', false);
        const includeExternal = asBool(args.includeExternal, false);
        const limit = asInt(args.limit, 'limit', 1, 100, 30);
        const raw = workspace.index.searchSymbols(
          query,
          kind ? limit * 4 : limit,
          false,
          includeExternal ? undefined : (uri) => workspace.isExternal(uri),
        );
        const matched = (kind ? raw.filter((s) => s.kind === kind) : raw).slice(0, limit);
        const uriList = [...new Set(matched.map((s) => s.uri))];
        const texts = new Map<string, string>();
        for (let i = 0; i < uriList.length; i += 32) {
          await Promise.all(uriList.slice(i, i + 32).map(async (u) => {
            const t = await workspace.textAt(u);
            if (t) texts.set(u, t.src);
          }));
        }
        return {
          query,
          count: matched.length,
          symbols: matched.map((sym) => formatSymbolSummary(sym, texts.get(sym.uri), displayPath(vscode.Uri.parse(sym.uri)))),
        };
      },
    },
    {
      name: 'python_file_outline',
      title: 'Python File Outline',
      description: 'Return the structured symbol outline of a Python file (module docstring, imports, exports, classes with bases and members, functions with typed signatures, and constants) without reading the entire file body.',
      inputSchema: {
        type: 'object',
        properties: {
          path: { type: 'string', description: 'Workspace-relative or absolute path to a Python file.' },
        },
        required: ['path'],
        additionalProperties: false,
      },
      annotations: { ...READ_ONLY_ANNOTATIONS, title: 'Python File Outline' },
      handler: async (args) => {
        const pathArg = asString(args.path, 'path', true)!;
        const { uri, doc } = await loadDoc(pathArg);
        return buildFileOutline(uri, doc);
      },
    },
    {
      name: 'python_hover',
      title: 'Python Type & Docstring Hover',
      description: 'Get semantic Quick Info (inferred type, signature, parsed Google/NumPy/reST docstring summary & parameter/return/raises notes, deprecation status, or Flask/FastAPI/Django/Jinja route/template metadata) at a 1-based line/column or for a symbol FQN.',
      inputSchema: {
        type: 'object',
        properties: {
          path: { type: 'string', description: 'Workspace-relative or absolute path to a Python file (use with line and column).' },
          line: { type: 'integer', minimum: 1, description: '1-based line number.' },
          column: { type: 'integer', minimum: 1, default: 1, description: '1-based column number.' },
          fqn: { type: 'string', description: 'Alternative to path/line/column: fully-qualified symbol name (e.g. app.models.Greeter.greet).' },
        },
        additionalProperties: false,
      },
      annotations: { ...READ_ONLY_ANNOTATIONS, title: 'Python Type & Docstring Hover' },
      handler: async (args) => {
        await workspace.ready;
        workspace.flush();
        const pathArg = asString(args.path, 'path', false);
        const fqn = asString(args.fqn, 'fqn', false);
        if (pathArg) {
          const { uri, doc } = await loadDoc(pathArg);
          const line = asInt(args.line, 'line', 1, 1_000_000);
          const column = asInt(args.column, 'column', 1, 1_000_000, 1);
          const offset = lineColToOffset(doc.src, line, column);
          const fKey = frameworkKeyAt(doc.info.keys, offset);
          if (fKey) {
            const uses = workspace.index.keys(fKey.kind, fKey.name);
            const decls = uses.filter((u) => u.use.declares);
            const title = fKey.kind === 'route' ? 'Route' : fKey.kind === 'url' ? 'URL' : 'Template';
            return {
              found: true,
              signature: `${title} '${fKey.name}'${decls[0]?.use.detail ? ` (${decls[0].use.detail})` : ''}`,
              summary: `Declared in ${decls.length} location(s), used in ${uses.length - decls.length} location(s).`,
              notes: null,
              deprecated: false,
              definition: null,
              framework: {
                kind: fKey.kind,
                name: fKey.name,
                detail: decls[0]?.use.detail ?? fKey.detail ?? null,
                declarations: decls.length,
                usages: uses.length - decls.length,
              },
            };
          }
          const info = service.hover(doc, offset);
          if (!info) {
            return { found: false, file: displayPath(uri), line, column };
          }
          const defText = info.sym ? await workspace.textAt(info.sym.uri) : undefined;
          const defPos = info.sym && defText ? offsetToLineCol(defText.src, info.sym.nameStart) : undefined;
          return {
            found: true,
            signature: info.signature,
            summary: info.summary ?? null,
            notes: info.notes ?? null,
            deprecated: Boolean(info.deprecated),
            definition: info.sym ? {
              fqn: info.sym.fqn,
              kind: info.sym.kind,
              file: displayPath(vscode.Uri.parse(info.sym.uri)),
              line: defPos?.line ?? null,
              column: defPos?.column ?? null,
            } : null,
          };
        }
        if (fqn) {
          return buildSymbolHoverByFqn(fqn);
        }
        throw new McpToolError("Provide either 'path' + 'line' (+ optional 'column') or 'fqn'.");
      },
    },
    {
      name: 'python_definition',
      title: 'Python Go to Definition',
      description: 'Resolve Go to Definition (Type Definition, and Flask/FastAPI/Django route or Jinja template definitions when applicable) for a Python symbol at a 1-based line/column or by FQN, returning target file paths, line/column spans, signatures, and source lines.',
      inputSchema: {
        type: 'object',
        properties: {
          path: { type: 'string', description: 'Workspace-relative or absolute path to a Python file.' },
          line: { type: 'integer', minimum: 1, description: '1-based line number.' },
          column: { type: 'integer', minimum: 1, default: 1, description: '1-based column number.' },
          fqn: { type: 'string', description: 'Alternative to path/line/column: fully-qualified or short symbol name.' },
        },
        additionalProperties: false,
      },
      annotations: { ...READ_ONLY_ANNOTATIONS, title: 'Python Go to Definition' },
      handler: async (args) => {
        const pathArg = asString(args.path, 'path', false);
        if (pathArg) {
          const { doc } = await loadDoc(pathArg);
          const line = asInt(args.line, 'line', 1, 1_000_000);
          const column = asInt(args.column, 'column', 1, 1_000_000, 1);
          const offset = lineColToOffset(doc.src, line, column);
          const fKey = frameworkKeyAt(doc.info.keys, offset);
          if (fKey) {
            const defs: Record<string, unknown>[] = [];
            if (fKey.kind === 'template') {
              const tpl = fKey.name.replace(/^\/+/, '');
              if (tpl && !tpl.includes('\\') && !/[*?[\]{}]/.test(tpl) && !tpl.split('/').includes('..')) {
                const found = await vscode.workspace.findFiles(`**/${tpl}`, '**/{node_modules,.venv,venv,env,.git}/**', 5);
                for (const u of found) {
                  defs.push({ kind: 'template', name: fKey.name, file: displayPath(u), line: 1, column: 1 });
                }
              }
            } else {
              const decls = workspace.index.keys(fKey.kind, fKey.name).filter((u) => u.use.declares);
              for (const d of decls) {
                const t = await workspace.textAt(d.uri);
                const pos = t ? offsetToLineCol(t.src, d.use.start) : { line: 1, column: 1 };
                defs.push({
                  kind: fKey.kind,
                  name: fKey.name,
                  detail: d.use.detail ?? null,
                  file: displayPath(vscode.Uri.parse(d.uri)),
                  line: pos.line,
                  column: pos.column,
                  ...(t ? { preview: lineTextAt(t.src, pos.line) } : {}),
                });
              }
            }
            return { definitions: defs, typeDefinitions: [] };
          }
        }
        const { doc, resolved } = await resolveTarget(args);
        const defs: Record<string, unknown>[] = [];
        if (resolved?.moduleName) {
          const modFile = workspace.index.moduleFiles(resolved.moduleName)[0];
          if (modFile) {
            defs.push({
              kind: 'module',
              fqn: resolved.moduleName,
              file: displayPath(vscode.Uri.parse(modFile.uri)),
              line: 1,
              column: 1,
            });
          }
        }
        if (resolved?.local && doc) {
          const pos = offsetToLineCol(doc.src, resolved.local.start);
          defs.push({
            kind: resolved.local.isParam ? 'parameter' : 'local',
            name: resolved.local.name,
            type: resolved.local.type ?? null,
            file: displayPath(vscode.Uri.parse(doc.uri)),
            line: pos.line,
            column: pos.column,
            preview: lineTextAt(doc.src, pos.line),
          });
        }
        if (resolved?.syms.length) {
          for (const sym of resolved.syms) {
            const text = await workspace.textAt(sym.uri);
            const entry = formatSymbolSummary(sym, text?.src, displayPath(vscode.Uri.parse(sym.uri)));
            if (text && typeof entry.line === 'number') {
              entry.preview = lineTextAt(text.src, entry.line);
            }
            defs.push(entry);
          }
        }

        const typeDefs: Record<string, unknown>[] = [];
        if (doc && typeof args.line === 'number') {
          const offset = lineColToOffset(doc.src, asInt(args.line, 'line', 1, 1_000_000), asInt(args.column, 'column', 1, 1_000_000, 1));
          for (const tsym of service.typeDefinition(doc, offset)) {
            const text = await workspace.textAt(tsym.uri);
            typeDefs.push(formatSymbolSummary(tsym, text?.src, displayPath(vscode.Uri.parse(tsym.uri))));
          }
        }
        return {
          definitions: defs,
          typeDefinitions: typeDefs,
        };
      },
    },
    {
      name: 'python_references',
      title: 'Find Python References',
      description: 'Scope-aware, Bloom-filter-accelerated workspace-wide Find All References (and optional class/method Implementations) for a Python symbol at a 1-based line/column or FQN, with line previews.',
      inputSchema: {
        type: 'object',
        properties: {
          path: { type: 'string', description: 'Workspace-relative or absolute path to a Python file.' },
          line: { type: 'integer', minimum: 1, description: '1-based line number.' },
          column: { type: 'integer', minimum: 1, default: 1, description: '1-based column number.' },
          fqn: { type: 'string', description: 'Alternative to path/line/column: fully-qualified symbol name.' },
          includeImplementations: { type: 'boolean', default: true, description: 'Include subclasses and overriding methods when the target is a class or method.' },
          limit: { type: 'integer', minimum: 1, maximum: 500, default: 100, description: 'Maximum references to return.' },
        },
        additionalProperties: false,
      },
      annotations: { ...READ_ONLY_ANNOTATIONS, title: 'Find Python References' },
      handler: async (args) => {
        const { doc, resolved, sym } = await resolveTarget(args);
        if (!resolved) {
          return { found: false, references: [], implementations: [] };
        }
        const limit = asInt(args.limit, 'limit', 1, 500, 100);
        const includeImplementations = asBool(args.includeImplementations, true);
        const refs: Record<string, unknown>[] = [];
        const addRefsFrom = (targetDoc: Doc): void => {
          const file = displayPath(vscode.Uri.parse(targetDoc.uri));
          for (const span of service.references(targetDoc, resolved)) {
            const pos = offsetToLineCol(targetDoc.src, span.start);
            refs.push({
              file,
              line: pos.line,
              column: pos.column,
              preview: lineTextAt(targetDoc.src, pos.line),
            });
          }
        };

        let stoppedEarly = false;
        if (resolved.local && doc) {
          addRefsFrom(doc);
        } else {
          const searchNames = new Set<string>();
          for (const s of resolved.syms) {
            searchNames.add(s.name);
            if (s.container) {
              const cls = s.container.split('.').pop();
              if (cls) searchNames.add(cls);
            }
          }
          if (resolved.moduleName) {
            const tail = resolved.moduleName.split('.').pop();
            if (tail) searchNames.add(tail);
          }
          if (searchNames.size > 0) {
            const cts = new vscode.CancellationTokenSource();
            try {
              await workspace.eachMentioning([...searchNames], cts.token, (other) => {
                addRefsFrom(other);
                if (refs.length > limit) {
                  stoppedEarly = true;
                  cts.cancel();
                }
              });
            } finally {
              cts.dispose();
            }
          }
        }
        refs.sort((a, b) =>
          String(a.file).localeCompare(String(b.file))
          || Number(a.line) - Number(b.line)
          || Number(a.column) - Number(b.column));

        const impls: Record<string, unknown>[] = [];
        if (includeImplementations && sym) {
          for (const impl of service.implementations(sym)) {
            const text = await workspace.textAt(impl.uri);
            impls.push(formatSymbolSummary(impl, text?.src, displayPath(vscode.Uri.parse(impl.uri))));
          }
        }

        const sliced = refs.slice(0, limit);
        return {
          found: true,
          target: sym?.fqn ?? resolved.moduleName ?? resolved.local?.name ?? null,
          returned: sliced.length,
          totalReferences: stoppedEarly ? null : refs.length,
          truncated: stoppedEarly || refs.length > limit,
          references: sliced,
          implementations: impls,
        };
      },
    },
    {
      name: 'python_type_hierarchy',
      title: 'Python Type Hierarchy',
      description: 'Inspect the MRO inheritance chain (supertypes), workspace subclasses (subtypes), and own + inherited members for a Python class.',
      inputSchema: {
        type: 'object',
        properties: {
          path: { type: 'string', description: 'Workspace-relative or absolute path to a Python file.' },
          line: { type: 'integer', minimum: 1, description: '1-based line number of a class reference or definition.' },
          column: { type: 'integer', minimum: 1, default: 1, description: '1-based column number.' },
          fqn: { type: 'string', description: 'Alternative to path/line/column: class FQN or name.' },
        },
        additionalProperties: false,
      },
      annotations: { ...READ_ONLY_ANNOTATIONS, title: 'Python Type Hierarchy' },
      handler: async (args) => {
        const { resolved } = await resolveTarget(args);
        const cls = resolved?.syms.find((s) => s.kind === 'class');
        if (!cls) {
          return { found: false, supertypes: [], subtypes: [], members: [] };
        }
        const mro = workspace.index.hierarchy(cls.fqn);
        const subs = workspace.index.subtypes(cls.fqn);
        const members = workspace.index.members(cls.fqn);
        const summarizeList = async (syms: readonly Sym[]): Promise<Record<string, unknown>[]> => {
          const out: Record<string, unknown>[] = [];
          for (const s of syms) {
            const t = await workspace.textAt(s.uri);
            out.push(formatSymbolSummary(s, t?.src, displayPath(vscode.Uri.parse(s.uri))));
          }
          return out;
        };
        const clsText = await workspace.textAt(cls.uri);
        return {
          found: true,
          class: formatSymbolSummary(cls, clsText?.src, displayPath(vscode.Uri.parse(cls.uri))),
          supertypes: await summarizeList(mro.slice(1)),
          subtypes: await summarizeList(subs),
          members: members.map((m) => formatSymbolSummary(m, undefined, displayPath(vscode.Uri.parse(m.uri)))),
        };
      },
    },
    {
      name: 'python_call_hierarchy',
      title: 'Python Call Hierarchy',
      description: 'Find incoming callers across the workspace and outgoing callees for a Python function, method, or class constructor.',
      inputSchema: {
        type: 'object',
        properties: {
          path: { type: 'string', description: 'Workspace-relative or absolute path to a Python file.' },
          line: { type: 'integer', minimum: 1, description: '1-based line number.' },
          column: { type: 'integer', minimum: 1, default: 1, description: '1-based column number.' },
          fqn: { type: 'string', description: 'Alternative to path/line/column: function/method/class FQN.' },
          direction: { type: 'string', enum: ['both', 'incoming', 'outgoing'], default: 'both', description: 'Call graph direction to inspect.' },
          limit: { type: 'integer', minimum: 1, maximum: 200, default: 50, description: 'Maximum callers/callees per direction.' },
        },
        additionalProperties: false,
      },
      annotations: { ...READ_ONLY_ANNOTATIONS, title: 'Python Call Hierarchy' },
      handler: async (args) => {
        const { resolved } = await resolveTarget(args);
        const sym = resolved?.syms.find((s) => s.kind === 'function' || s.kind === 'method' || s.kind === 'class');
        if (!sym) {
          return { found: false, incoming: [], outgoing: [] };
        }
        const direction = asString(args.direction, 'direction', false) ?? 'both';
        const limit = asInt(args.limit, 'limit', 1, 200, 50);

        const incoming: Record<string, unknown>[] = [];
        if (direction === 'both' || direction === 'incoming') {
          const cts = new vscode.CancellationTokenSource();
          try {
            await workspace.eachMentioning([sym.name], cts.token, (other) => {
              if (incoming.length >= limit) {
                cts.cancel();
                return;
              }
              const file = displayPath(vscode.Uri.parse(other.uri));
              for (const site of service.incomingCalls(other, sym)) {
                if (incoming.length >= limit) {
                  cts.cancel();
                  break;
                }
                const pos = offsetToLineCol(other.src, site.span.start);
                incoming.push({
                  caller: site.caller ? { fqn: site.caller.fqn, kind: site.caller.kind } : { fqn: other.info.moduleName, kind: 'module' },
                  file,
                  line: pos.line,
                  column: pos.column,
                  preview: lineTextAt(other.src, pos.line),
                });
              }
            });
          } finally {
            cts.dispose();
          }
        }

        const outgoing: Record<string, unknown>[] = [];
        if (direction === 'both' || direction === 'outgoing') {
          const defDoc = await workspace.docAt(sym.uri);
          if (defDoc) {
            const defFile = displayPath(vscode.Uri.parse(defDoc.uri));
            for (const site of service.outgoingCalls(defDoc, sym)) {
              if (outgoing.length >= limit) break;
              const pos = offsetToLineCol(defDoc.src, site.span.start);
              outgoing.push({
                callee: {
                  fqn: site.callee.fqn,
                  kind: site.callee.kind,
                  file: displayPath(vscode.Uri.parse(site.callee.uri)),
                },
                file: defFile,
                line: pos.line,
                column: pos.column,
                preview: lineTextAt(defDoc.src, pos.line),
              });
            }
          }
        }

        return {
          found: true,
          target: { fqn: sym.fqn, kind: sym.kind, file: displayPath(vscode.Uri.parse(sym.uri)) },
          incoming,
          outgoing,
        };
      },
    },
    {
      name: 'python_module_dependencies',
      title: 'Python Module Dependencies',
      description: 'Inspect a Python module or file to list its imports (resolved workspace dependencies and external modules) and every workspace file that imports it (dependants).',
      inputSchema: {
        type: 'object',
        properties: {
          path: { type: 'string', description: 'Workspace-relative or absolute path to a Python file.' },
          module: { type: 'string', description: 'Alternative to path: dotted Python module name (e.g. app.models).' },
        },
        additionalProperties: false,
      },
      annotations: { ...READ_ONLY_ANNOTATIONS, title: 'Python Module Dependencies' },
      handler: async (args) => {
        await workspace.ready;
        workspace.flush();
        const pathArg = asString(args.path, 'path', false);
        const modArg = asString(args.module, 'module', false);
        let uri: vscode.Uri;
        let doc: Doc;
        if (pathArg) {
          ({ uri, doc } = await loadDoc(pathArg));
        } else if (modArg) {
          const info = workspace.index.moduleFiles(modArg)[0];
          if (!info) {
            return { found: false, module: modArg, dependencies: [], dependants: [] };
          }
          uri = vscode.Uri.parse(info.uri);
          const loaded = await workspace.docAt(info.uri);
          if (!loaded) {
            return { found: false, module: modArg, dependencies: [], dependants: [] };
          }
          doc = loaded;
        } else {
          throw new McpToolError("Provide either 'path' or 'module'.");
        }

        const modName = doc.info.moduleName;
        const deps = service.dependencies(doc).map((depMod) => {
          const target = workspace.index.moduleFiles(depMod)[0];
          return {
            module: depMod,
            file: target ? displayPath(vscode.Uri.parse(target.uri)) : null,
            external: target ? workspace.isExternal(target.uri) : true,
          };
        });

        const dependants: { module: string; file: string }[] = [];
        for (const [otherUri, otherInfo] of workspace.index.files) {
          if (otherUri === doc.uri || workspace.isExternal(otherUri)) continue;
          const importsTarget = otherInfo.imports.some((imp) => {
            const targetMod = workspace.index.resolveImportModule(otherInfo, imp.module, imp.level);
            return targetMod === modName
              || targetMod.startsWith(`${modName}.`)
              || (imp.importedName && (targetMod ? `${targetMod}.${imp.importedName}` : imp.importedName) === modName);
          });
          if (importsTarget) {
            dependants.push({
              module: otherInfo.moduleName,
              file: displayPath(vscode.Uri.parse(otherUri)),
            });
          }
        }
        dependants.sort((a, b) => a.file.localeCompare(b.file));

        return {
          found: true,
          file: displayPath(uri),
          module: modName,
          dependencies: deps,
          dependants,
        };
      },
    },
    {
      name: 'python_list_tests',
      title: 'List Python Tests',
      description: 'Discover pytest and unittest test files, classes, and functions using pure AST analysis (never executes code), returning exact pytest node IDs, file paths, and 1-based line numbers.',
      inputSchema: {
        type: 'object',
        properties: {
          path: { type: 'string', description: 'Optional path to a specific test file. Omit to list tests across the entire workspace.' },
        },
        additionalProperties: false,
      },
      annotations: { ...READ_ONLY_ANNOTATIONS, title: 'List Python Tests' },
      handler: async (args) => {
        await workspace.ready;
        workspace.flush();
        const pathArg = asString(args.path, 'path', false);
        const flatten = (doc: Doc, file: string, items: readonly DiscoveredTest[], out: Record<string, unknown>[]): void => {
          for (const t of items) {
            const pos = offsetToLineCol(doc.src, t.start);
            if (t.children?.length) {
              flatten(doc, file, t.children, out);
            } else {
              out.push({
                nodeId: t.nodeId,
                name: t.label,
                file,
                line: pos.line,
              });
            }
          }
        };

        const tests: Record<string, unknown>[] = [];
        if (pathArg) {
          const { uri, doc } = await loadDoc(pathArg);
          const rel = vscode.workspace.asRelativePath(uri, false).replace(/\\/g, '/');
          flatten(doc, displayPath(uri), discoverTests(doc, rel, workspace.index), tests);
        } else {
          for (const [uriStr, info] of workspace.index.files) {
            if (workspace.isExternal(uriStr)) continue;
            const uri = vscode.Uri.parse(uriStr);
            const rel = vscode.workspace.asRelativePath(uri, false).replace(/\\/g, '/');
            if (!isTestFilePath(rel) && testClasses(workspace.index, info).length === 0) continue;
            const doc = await workspace.docAt(uriStr);
            if (!doc) continue;
            flatten(doc, displayPath(uri), discoverTests(doc, rel, workspace.index), tests);
          }
        }
        tests.sort((a, b) => String(a.file).localeCompare(String(b.file)) || Number(a.line) - Number(b.line));
        return { count: tests.length, tests };
      },
    },
    {
      name: 'python_format_file',
      title: 'Format Python File',
      description: 'Format a Python file using OpenPython\'s token-verified formatter (or configured Ruff/Black formatter) and optionally remove unused imports and sort imports. Applies edits through VS Code so Undo works cleanly.',
      inputSchema: {
        type: 'object',
        properties: {
          path: { type: 'string', description: 'Workspace-relative or absolute path to a Python file.' },
          organizeImports: { type: 'boolean', default: false, description: 'Also remove unused imports and sort imports.' },
          dryRun: { type: 'boolean', default: false, description: 'Compute changes without modifying the file.' },
        },
        required: ['path'],
        additionalProperties: false,
      },
      annotations: {
        title: 'Format Python File',
        readOnlyHint: false,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: false,
      },
      handler: async (args) => {
        const pathArg = asString(args.path, 'path', true)!;
        const doOrganize = asBool(args.organizeImports, false);
        const dryRun = asBool(args.dryRun, false);
        const { uri, doc } = await loadDoc(pathArg, { forWrite: !dryRun });
        if (!/\.(?:py|pyi)$/i.test(uri.path)) {
          throw new McpToolError(`'${displayPath(uri)}' is not a Python (.py/.pyi) file.`);
        }
        if (doc.errors.length > 0) {
          throw new McpToolError(`Cannot format '${displayPath(uri)}' because it has syntax errors.`);
        }
        const original = doc.src;
        let current = original;
        let organized = false;
        if (doOrganize) {
          const impEdits = organizeImports(doc);
          if (impEdits.length > 0) {
            current = applyTextEditsInMemory(current, impEdits);
            organized = true;
          }
        }

        const external = await tools.formatText(uri, current);
        if (external) {
          if (external.failed) {
            throw new McpToolError(external.failed);
          }
          if (external.edits.length > 0) {
            current = applyTextEditsInMemory(current, external.edits);
          }
        } else {
          const fmtEdits = builtinFormat(current);
          if (fmtEdits && fmtEdits.length > 0) {
            current = applyTextEditsInMemory(current, fmtEdits);
          }
        }

        const changed = current !== original;
        if (changed && !dryRun) {
          const textDoc = await vscode.workspace.openTextDocument(uri);
          if (textDoc.getText() !== original) {
            throw new McpToolError(`'${displayPath(uri)}' changed while formatting; retry.`);
          }
          const fullRange = new vscode.Range(textDoc.positionAt(0), textDoc.positionAt(textDoc.getText().length));
          const edit = new vscode.WorkspaceEdit();
          edit.replace(uri, fullRange, current);
          const applied = await vscode.workspace.applyEdit(edit);
          if (!applied) {
            throw new McpToolError(`VS Code declined to apply edits to '${displayPath(uri)}'.`);
          }
        }
        return {
          file: displayPath(uri),
          changed,
          organizedImports: organized,
          dryRun,
        };
      },
    },
    {
      name: 'python_rename',
      title: 'Rename Python Symbol',
      description: 'Safely rename a Python symbol (local, parameter, function, class, method, or module variable) across all scope-aware workspace references using an atomic VS Code WorkspaceEdit (supports dryRun preview and Undo). Refuses invalid Python identifiers and external/stdlib symbols.',
      inputSchema: {
        type: 'object',
        properties: {
          path: { type: 'string', description: 'Workspace-relative or absolute path to a Python file.' },
          line: { type: 'integer', minimum: 1, description: '1-based line number of the symbol.' },
          column: { type: 'integer', minimum: 1, default: 1, description: '1-based column number.' },
          fqn: { type: 'string', description: 'Alternative to path/line/column: fully-qualified symbol name.' },
          newName: { type: 'string', description: 'New valid Python identifier name.' },
          dryRun: { type: 'boolean', default: false, description: 'Preview all planned edits without modifying any files.' },
        },
        required: ['newName'],
        additionalProperties: false,
      },
      annotations: {
        title: 'Rename Python Symbol',
        readOnlyHint: false,
        destructiveHint: false,
        idempotentHint: false,
        openWorldHint: false,
      },
      handler: async (args) => {
        const newName = asString(args.newName, 'newName', true)!.trim();
        if (!isValidPythonIdentifier(newName)) {
          throw new McpToolError(`'${newName}' is not a valid Python identifier.`);
        }
        const dryRun = asBool(args.dryRun, false);
        const { doc, resolved, sym } = await resolveTarget(args);
        if (!resolved) {
          throw new McpToolError('No resolvable Python symbol found at the requested location.');
        }
        if (resolved.moduleName && !sym && !resolved.local) {
          throw new McpToolError(`Renaming module '${resolved.moduleName}' requires renaming its file on disk.`);
        }
        const externalSym = resolved.syms.find((s) => workspace.isExternal(s.uri));
        if (externalSym) {
          throw new McpToolError(`Refusing to rename external/stdlib symbol '${externalSym.fqn}'.`);
        }
        if (resolved.local && doc) {
          const docUri = vscode.Uri.parse(doc.uri);
          if (workspace.isExternal(doc.uri) || workspace.isExcluded(docUri) || PROTECTED_DIR_RE.test(docUri.path)) {
            throw new McpToolError(`Refusing to rename local symbol '${resolved.local.name}' in an external or excluded file.`);
          }
        }
        const currentName = sym?.name ?? resolved.local?.name;
        if (currentName === newName) {
          return {
            target: sym?.fqn ?? resolved.local?.name ?? null,
            newName,
            dryRun,
            filesEdited: 0,
            totalEdits: 0,
            edits: [],
            truncated: false,
          };
        }

        const editsByUri = new Map<string, { uri: vscode.Uri; originalSrc: string; spans: { start: number; end: number }[] }>();
        const collectFrom = (targetDoc: Doc): void => {
          if (workspace.isExternal(targetDoc.uri)) return;
          const targetUri = vscode.Uri.parse(targetDoc.uri);
          if (!workspace.isIndexable(targetUri) || workspace.isExcluded(targetUri) || PROTECTED_DIR_RE.test(targetUri.path)) return;
          const rawSpans = service.references(targetDoc, resolved);
          if (rawSpans.length === 0) return;
          const seenSpans = new Set<string>();
          const spans: { start: number; end: number }[] = [];
          for (const s of rawSpans) {
            const k = `${s.start}:${s.end}`;
            if (seenSpans.has(k)) continue;
            seenSpans.add(k);
            spans.push({ start: s.start, end: s.end });
          }
          editsByUri.set(targetDoc.uri, { uri: targetUri, originalSrc: targetDoc.src, spans });
        };

        if (resolved.local && doc) {
          collectFrom(doc);
        } else {
          const searchNames = new Set<string>();
          for (const s of resolved.syms) {
            searchNames.add(s.name);
            if (s.container) {
              const cls = s.container.split('.').pop();
              if (cls) searchNames.add(cls);
            }
          }
          if (searchNames.size > 0) {
            await workspace.eachMentioning([...searchNames], undefined, collectFrom);
          }
        }

        const previewEdits: Record<string, unknown>[] = [];
        const wsEdit = new vscode.WorkspaceEdit();
        for (const entry of editsByUri.values()) {
          if (!dryRun) {
            await resolveWorkspaceUri(entry.uri.toString(), { forWrite: true });
          }
          const file = displayPath(entry.uri);
          const textDoc = dryRun ? undefined : await vscode.workspace.openTextDocument(entry.uri);
          if (textDoc && textDoc.getText() !== entry.originalSrc) {
            throw new McpToolError(`'${file}' changed concurrently during rename; retry.`);
          }
          for (const span of entry.spans) {
            const pos = offsetToLineCol(entry.originalSrc, span.start);
            previewEdits.push({ file, line: pos.line, column: pos.column, preview: lineTextAt(entry.originalSrc, pos.line) });
            if (textDoc) {
              wsEdit.replace(entry.uri, new vscode.Range(textDoc.positionAt(span.start), textDoc.positionAt(span.end)), newName);
            }
          }
        }

        if (!dryRun && previewEdits.length > 0) {
          const applied = await vscode.workspace.applyEdit(wsEdit);
          if (!applied) {
            throw new McpToolError('VS Code declined to apply rename edits.');
          }
        }
        previewEdits.sort((a, b) =>
          String(a.file).localeCompare(String(b.file))
          || Number(a.line) - Number(b.line)
          || Number(a.column) - Number(b.column));
        return {
          target: sym?.fqn ?? resolved.local?.name ?? null,
          newName,
          dryRun,
          filesEdited: editsByUri.size,
          totalEdits: previewEdits.length,
          edits: previewEdits.slice(0, 200),
          truncated: previewEdits.length > 200,
        };
      },
    },
    {
      name: 'python_code_actions',
      title: 'Python Quick Fixes & Code Actions',
      description: 'List available safe OpenPython quick fixes and refactorings (auto-import unresolved symbols, remove unused imports, organize imports, generate __init__, generate docstring, extract/inline) at a line, caret column, or range, and optionally apply one by exact title.',
      inputSchema: {
        type: 'object',
        properties: {
          path: { type: 'string', description: 'Workspace-relative or absolute path to a Python file.' },
          line: { type: 'integer', minimum: 1, default: 1, description: '1-based start line.' },
          column: { type: 'integer', minimum: 1, description: 'Optional 1-based start column (needed for caret/selection actions like auto-import, extract, or inline; defaults to full line).' },
          endLine: { type: 'integer', minimum: 1, description: 'Optional 1-based end line (defaults to line).' },
          endColumn: { type: 'integer', minimum: 1, description: 'Optional 1-based end column for exact expression selection.' },
          applyTitle: { type: 'string', description: 'Optional exact title of an action to apply via VS Code WorkspaceEdit.' },
        },
        required: ['path'],
        additionalProperties: false,
      },
      annotations: {
        title: 'Python Quick Fixes & Code Actions',
        readOnlyHint: false,
        destructiveHint: false,
        idempotentHint: false,
        openWorldHint: false,
      },
      handler: async (args) => {
        const pathArg = asString(args.path, 'path', true)!;
        const applyTitle = asString(args.applyTitle, 'applyTitle', false);
        const { uri, doc } = await loadDoc(pathArg, { forWrite: Boolean(applyTitle) });
        const line = asInt(args.line, 'line', 1, 1_000_000, 1);
        const endLine = asInt(args.endLine, 'endLine', line, 1_000_000, line);
        const hasCol = args.column !== undefined && args.column !== null;
        const hasEndCol = args.endColumn !== undefined && args.endColumn !== null;
        const lineEndOf = (ln: number): number => {
          const s = lineColToOffset(doc.src, ln, 1);
          const nl = doc.src.indexOf('\n', s);
          return nl < 0 ? doc.src.length : nl;
        };
        const start = hasCol ? lineColToOffset(doc.src, line, asInt(args.column, 'column', 1, 1_000_000)) : lineColToOffset(doc.src, line, 1);
        const end = hasEndCol
          ? Math.max(start, lineColToOffset(doc.src, endLine, asInt(args.endColumn, 'endColumn', 1, 1_000_000)))
          : hasCol && endLine === line
            ? start
            : Math.max(start, lineEndOf(endLine));

        const diagCfg = vscode.workspace.getConfiguration('openpython.diagnostics', uri);
        let problems: Problem[] = [];
        if (doc.errors.length === 0 && !doc.tooDeep && diagCfg.get<boolean>('problems', true)) {
          const overrides = diagCfg.get<Record<string, string>>('severity', {});
          problems = runChecks(doc, service).filter((p) => overrides[p.code] !== 'off');
        }
        const rawActions = [...codeActions(doc, { start, end }, problems, workspace.index)];
        const orgEdits = organizeImports(doc);
        if (orgEdits.length > 0 && !rawActions.some((a) => a.kind === 'source.organizeImports')) {
          rawActions.push({ title: 'Organize Imports', kind: 'source.organizeImports', edits: orgEdits });
        }

        // Disambiguate duplicate titles deterministically so `applyTitle` is unambiguous.
        const titleCounts = new Map<string, number>();
        const actions = rawActions.map((a) => {
          const count = (titleCounts.get(a.title) ?? 0) + 1;
          titleCounts.set(a.title, count);
          return count === 1 ? a : { ...a, title: `${a.title} (${count})` };
        });

        if (applyTitle) {
          const matched = actions.find((a) => a.title === applyTitle);
          if (!matched) {
            throw new McpToolError(`No code action titled '${applyTitle}' is available at line ${line}.`);
          }
          const textDoc = await vscode.workspace.openTextDocument(uri);
          if (textDoc.getText() !== doc.src) {
            throw new McpToolError(`'${displayPath(uri)}' changed concurrently; retry.`);
          }
          const wsEdit = new vscode.WorkspaceEdit();
          for (const e of matched.edits) {
            wsEdit.replace(uri, new vscode.Range(textDoc.positionAt(e.start), textDoc.positionAt(e.end)), e.text);
          }
          const applied = await vscode.workspace.applyEdit(wsEdit);
          if (!applied) {
            throw new McpToolError(`VS Code declined to apply code action '${applyTitle}'.`);
          }
          return {
            file: displayPath(uri),
            applied: applyTitle,
            editCount: matched.edits.length,
          };
        }

        return {
          file: displayPath(uri),
          line,
          endLine,
          actions: actions.map((a) => ({
            title: a.title,
            kind: a.kind,
            preferred: Boolean(a.preferred),
            editCount: a.edits.length,
            edits: a.edits.slice(0, 20).map((e) => ({
              start: offsetToLineCol(doc.src, e.start),
              end: offsetToLineCol(doc.src, e.end),
              text: e.text,
            })),
          })),
        };
      },
    },
    {
      name: 'python_rewrite_imports',
      title: 'Rewrite Imports for Moved Module',
      description: 'Safely update workspace-wide `import` and `from ... import ...` statements using AST analysis when moving or renaming a Python module or package (supports dryRun preview and atomic Undo via VS Code WorkspaceEdit).',
      inputSchema: {
        type: 'object',
        properties: {
          oldModule: { type: 'string', description: 'Original dotted Python module path (e.g. app.models).' },
          newModule: { type: 'string', description: 'New dotted Python module path (e.g. app.domain.models).' },
          dryRun: { type: 'boolean', default: false, description: 'Preview planned import rewrites without modifying files.' },
        },
        required: ['oldModule', 'newModule'],
        additionalProperties: false,
      },
      annotations: {
        title: 'Rewrite Imports for Moved Module',
        readOnlyHint: false,
        destructiveHint: false,
        idempotentHint: false,
        openWorldHint: false,
      },
      handler: async (args) => {
        await workspace.ready;
        workspace.flush();
        const oldModule = asString(args.oldModule, 'oldModule', true)!.trim();
        const newModule = asString(args.newModule, 'newModule', true)!.trim();
        if (!isValidPythonModuleName(oldModule)) {
          throw new McpToolError(`'${oldModule}' is not a valid dotted Python module name.`);
        }
        if (!isValidPythonModuleName(newModule)) {
          throw new McpToolError(`'${newModule}' is not a valid dotted Python module name.`);
        }
        const dryRun = asBool(args.dryRun, false);
        if (oldModule === newModule) {
          return { oldModule, newModule, dryRun, filesEdited: 0, totalEdits: 0, edits: [], truncated: false };
        }

        const editsByUri = new Map<string, { uri: vscode.Uri; originalSrc: string; edits: { start: number; end: number; text: string }[] }>();
        const leafName = oldModule.split('.').pop()!;
        await workspace.eachMentioning([leafName], undefined, (targetDoc) => {
          if (workspace.isExternal(targetDoc.uri)) return;
          const targetUri = vscode.Uri.parse(targetDoc.uri);
          if (!workspace.isIndexable(targetUri) || workspace.isExcluded(targetUri) || PROTECTED_DIR_RE.test(targetUri.path)) return;
          const rawEdits = rewriteModuleImports(targetDoc, oldModule, newModule);
          if (rawEdits.length === 0) return;
          const seen = new Set<string>();
          const edits: { start: number; end: number; text: string }[] = [];
          for (const e of rawEdits) {
            const k = `${e.start}:${e.end}`;
            if (seen.has(k)) continue;
            seen.add(k);
            edits.push(e);
          }
          editsByUri.set(targetDoc.uri, { uri: targetUri, originalSrc: targetDoc.src, edits });
        });

        const previewEdits: Record<string, unknown>[] = [];
        const wsEdit = new vscode.WorkspaceEdit();
        for (const entry of editsByUri.values()) {
          if (!dryRun) {
            await resolveWorkspaceUri(entry.uri.toString(), { forWrite: true });
          }
          const file = displayPath(entry.uri);
          const textDoc = dryRun ? undefined : await vscode.workspace.openTextDocument(entry.uri);
          if (textDoc && textDoc.getText() !== entry.originalSrc) {
            throw new McpToolError(`'${file}' changed concurrently during import rewrite; retry.`);
          }
          for (const e of entry.edits) {
            const pos = offsetToLineCol(entry.originalSrc, e.start);
            previewEdits.push({
              file,
              line: pos.line,
              column: pos.column,
              replacement: e.text,
              preview: lineTextAt(entry.originalSrc, pos.line),
            });
            if (textDoc) {
              wsEdit.replace(entry.uri, new vscode.Range(textDoc.positionAt(e.start), textDoc.positionAt(e.end)), e.text);
            }
          }
        }

        if (!dryRun && previewEdits.length > 0) {
          const applied = await vscode.workspace.applyEdit(wsEdit);
          if (!applied) {
            throw new McpToolError('VS Code declined to apply import rewrite edits.');
          }
        }
        previewEdits.sort((a, b) =>
          String(a.file).localeCompare(String(b.file))
          || Number(a.line) - Number(b.line)
          || Number(a.column) - Number(b.column));
        return {
          oldModule,
          newModule,
          dryRun,
          filesEdited: editsByUri.size,
          totalEdits: previewEdits.length,
          edits: previewEdits.slice(0, 200),
          truncated: previewEdits.length > 200,
        };
      },
    },
  ];

  const mcpPrompts: McpPromptDef[] = [
    {
      name: 'python_review_file',
      title: 'Review Python File',
      description: 'Assemble live diagnostics, structured symbol outline, and module dependencies/dependants for a Python file to guide a focused code review.',
      arguments: [
        { name: 'path', description: 'Workspace-relative or absolute path to the Python file.', required: true },
      ],
      get: async (args) => {
        const { uri, doc } = await loadDoc(args.path);
        const file = displayPath(uri);
        const diags = await collectDocDiagnostics(uri, doc);
        const deps = service.dependencies(doc);
        const outline = doc.info.symbols.map((s) => formatSymbolSummary(s, doc.src));
        const text = [
          `Review the Python file \`${file}\` (module \`${doc.info.moduleName}\`) for bugs, type safety, edge cases, and maintainability.`,
          '',
          `Current diagnostics (${diags.length}):`,
          '```json',
          JSON.stringify(diags.slice(0, 50), null, 2),
          '```',
          '',
          `Module dependencies: ${deps.length > 0 ? deps.join(', ') : '(none)'}`,
          '',
          `Top-level symbol outline (${outline.length}):`,
          '```json',
          JSON.stringify(outline.slice(0, 60), null, 2),
          '```',
        ].join('\n');
        return {
          description: `Live OpenPython review context for ${file}`,
          messages: [{ role: 'user', content: { type: 'text', text } }],
        };
      },
    },
    {
      name: 'python_explain_symbol',
      title: 'Explain Python Symbol',
      description: 'Gather signature, docstring, inheritance hierarchy, and workspace usage context for a Python symbol FQN.',
      arguments: [
        { name: 'fqn', description: 'Fully-qualified Python symbol name (e.g. app.models.Greeter.greet).', required: true },
      ],
      get: async (args) => {
        const { doc, sym } = await resolveTarget({ fqn: args.fqn });
        if (!sym || !doc) {
          throw new McpToolError(`Symbol '${args.fqn}' was not found in the workspace index.`);
        }
        const hover = service.hover(doc, sym.nameStart);
        const summary = formatSymbolSummary(sym, doc.src, displayPath(vscode.Uri.parse(sym.uri)));
        const hierarchy = sym.kind === 'class' ? workspace.index.hierarchy(sym.fqn).map((s) => s.fqn) : undefined;
        const subtypes = sym.kind === 'class' ? workspace.index.subtypes(sym.fqn).map((s) => s.fqn) : undefined;
        const text = [
          `Explain the Python symbol \`${sym.fqn}\` clearly, including its purpose, inputs/outputs, inheritance, and callers.`,
          '',
          '```json',
          JSON.stringify({
            symbol: summary,
            signature: hover?.signature ?? null,
            notes: hover?.notes ?? null,
            ...(hierarchy ? { mro: hierarchy, subtypes } : {}),
          }, null, 2),
          '```',
        ].join('\n');
        return {
          description: `Live OpenPython symbol context for ${sym.fqn}`,
          messages: [{ role: 'user', content: { type: 'text', text } }],
        };
      },
    },
  ];

  const mcpResources: McpResourceDef[] = [
    {
      uri: 'openpython://workspace/overview',
      name: 'workspace-overview',
      title: 'Python Workspace Overview',
      description: 'Active Python interpreter, workspace index statistics, project dependencies, and discovered framework keys.',
      mimeType: 'application/json',
      read: async () => JSON.stringify(await buildWorkspaceOverview(), null, 2),
    },
    {
      uri: 'openpython://workspace/diagnostics',
      name: 'workspace-diagnostics',
      title: 'Python Workspace Diagnostics',
      description: 'Current static analysis, syntax, compile-time, and external linter diagnostics across the workspace.',
      mimeType: 'application/json',
      read: async () => JSON.stringify(await buildWorkspaceDiagnostics(undefined, undefined, 200), null, 2),
    },
  ];

  const decodeParam = (raw: string): string => {
    try {
      return decodeURIComponent(raw);
    } catch {
      return raw;
    }
  };

  const mcpResourceTemplates: McpResourceTemplateDef[] = [
    {
      uriTemplate: 'openpython://file/{path}/outline',
      name: 'file-outline',
      title: 'Python File Outline',
      description: 'Live structured symbol outline, imports, and parse health for a workspace Python file.',
      mimeType: 'application/json',
      parseUri: (uri) => {
        const prefix = 'openpython://file/';
        const suffix = '/outline';
        if (!uri.startsWith(prefix) || !uri.endsWith(suffix) || uri.length <= prefix.length + suffix.length) {
          return undefined;
        }
        return { path: decodeParam(uri.slice(prefix.length, -suffix.length)) };
      },
      read: async (params) => {
        const { uri, doc } = await loadDoc(params.path);
        return JSON.stringify(buildFileOutline(uri, doc), null, 2);
      },
    },
    {
      uriTemplate: 'openpython://file/{path}/diagnostics',
      name: 'file-diagnostics',
      title: 'Python File Diagnostics',
      description: 'Live syntax, compile-time, static analysis, and external linter diagnostics for a workspace Python file.',
      mimeType: 'application/json',
      parseUri: (uri) => {
        const prefix = 'openpython://file/';
        const suffix = '/diagnostics';
        if (!uri.startsWith(prefix) || !uri.endsWith(suffix) || uri.length <= prefix.length + suffix.length) {
          return undefined;
        }
        return { path: decodeParam(uri.slice(prefix.length, -suffix.length)) };
      },
      read: async (params) => JSON.stringify(await buildWorkspaceDiagnostics(params.path, undefined, 200), null, 2),
    },
    {
      uriTemplate: 'openpython://symbol/{fqn}',
      name: 'symbol-info',
      title: 'Python Symbol Info',
      description: 'Live signature, docstring, definition location, and class hierarchy for a Python symbol FQN.',
      mimeType: 'application/json',
      parseUri: (uri) => {
        const prefix = 'openpython://symbol/';
        if (!uri.startsWith(prefix) || uri.length <= prefix.length) {
          return undefined;
        }
        return { fqn: decodeParam(uri.slice(prefix.length)) };
      },
      read: async (params) => {
        const result = await buildSymbolHoverByFqn(params.fqn);
        if (!result.found) {
          throw new McpToolError(`Symbol '${params.fqn}' not found.`);
        }
        return JSON.stringify(result, null, 2);
      },
    },
  ];

  const dispatcher = new McpDispatcher({
    name: 'openpython',
    title: 'OpenPython',
    version: extensionVersion,
    instructions: 'OpenPython provides fast, live, AST- and type-aware Python intelligence directly from VS Code (including unsaved editor buffers). Prefer python_search_symbols, python_file_outline, python_hover, python_definition, python_references, python_type_hierarchy, python_call_hierarchy, python_diagnostics, python_list_tests, python_rename, python_code_actions, and python_rewrite_imports over blind text grep or regex search-and-replace when working on Python code.',
    tools: mcpTools,
    resources: mcpResources,
    resourceTemplates: mcpResourceTemplates,
    prompts: mcpPrompts,
  });

  let inFlight = 0;

  const handleHttpRequest = async (req: IncomingMessage, res: ServerResponse): Promise<void> => {
    if (disposed) {
      res.writeHead(503);
      res.end();
      return;
    }
    if (!isAllowedHost(req.headers.host, port)) {
      sendJson(res, 403, { error: 'Forbidden host' });
      return;
    }
    if (!isAllowedOrigin(req.headers.origin)) {
      sendJson(res, 403, { error: 'Forbidden origin' });
      return;
    }
    if (!isAuthorizedBearer(req.headers.authorization, authToken)) {
      sendJson(res, 401, { error: 'Unauthorized' });
      return;
    }

    const urlPath = (req.url ?? '').split('?')[0];
    if (urlPath !== MCP_PATH) {
      sendJson(res, 404, { error: 'Not found' });
      return;
    }

    if (req.method === 'DELETE') {
      res.writeHead(204);
      res.end();
      return;
    }
    if (req.method === 'GET') {
      res.writeHead(405, { Allow: 'POST, DELETE' });
      res.end();
      return;
    }
    if (req.method !== 'POST') {
      res.writeHead(405, { Allow: 'POST, DELETE' });
      res.end();
      return;
    }
    if (!isJsonContentType(req.headers['content-type'])) {
      sendJson(res, 415, { error: 'Unsupported Media Type: expected application/json' });
      return;
    }
    const contentLength = Number(req.headers['content-length']);
    if (Number.isFinite(contentLength) && contentLength > MAX_MCP_BODY_BYTES) {
      sendJson(res, 413, { error: 'Payload too large' }, { Connection: 'close' });
      req.destroy();
      return;
    }
    if (inFlight >= MAX_CONCURRENT_REQUESTS) {
      sendJson(res, 429, { error: 'Too many concurrent requests' }, { 'Retry-After': '1' });
      return;
    }

    const reqProto = typeof req.headers['mcp-protocol-version'] === 'string' ? req.headers['mcp-protocol-version'].trim() : undefined;
    const responseProto = reqProto && (SUPPORTED_MCP_VERSIONS as readonly string[]).includes(reqProto)
      ? reqProto
      : LATEST_MCP_VERSION;

    inFlight++;
    try {
      const body = await readRequestBody(req);
      if (body === 'too_large') {
        sendJson(res, 413, { error: 'Payload too large' }, { Connection: 'close' });
        req.destroy();
        return;
      }
      const response = await dispatcher.handleRawJson(body);
      if (response === undefined) {
        res.writeHead(202, { 'MCP-Protocol-Version': responseProto });
        res.end();
        return;
      }
      sendJson(res, 200, response, { 'MCP-Protocol-Version': responseProto });
    } finally {
      inFlight--;
    }
  };

  const ensureStarted = (): Promise<{ url: string; token: string }> => {
    if (server && port > 0 && authToken) {
      return Promise.resolve({ url: `http://127.0.0.1:${port}${MCP_PATH}`, token: authToken });
    }
    if (startPromise) {
      return startPromise;
    }
    startPromise = new Promise<{ url: string; token: string }>((resolve, reject) => {
      if (disposed) {
        reject(new Error('OpenPython MCP server has been disposed.'));
        return;
      }
      const nextToken = randomBytes(32).toString('hex');
      const srv = createServer((req, res) => {
        void handleHttpRequest(req, res).catch((err) => {
          log.warn(`MCP request error: ${err instanceof Error ? err.message : String(err)}`);
          if (!res.headersSent) {
            sendJson(res, 500, { jsonrpc: '2.0', id: null, error: { code: -32603, message: 'Internal server error' } });
          } else {
            res.end();
          }
        });
      });
      srv.requestTimeout = 30_000;
      srv.headersTimeout = 10_000;
      srv.on('error', (err) => {
        if (!port) {
          startPromise = undefined;
          reject(err);
        } else {
          log.warn(`MCP server error: ${err.message}`);
        }
      });
      srv.listen(0, '127.0.0.1', () => {
        const addr = srv.address();
        if (disposed || !addr || typeof addr === 'string') {
          srv.close();
          startPromise = undefined;
          reject(new Error('Failed to bind OpenPython MCP loopback server.'));
          return;
        }
        server = srv;
        port = addr.port;
        authToken = nextToken;
        const url = `http://127.0.0.1:${port}${MCP_PATH}`;
        log.info(`MCP server listening on ${url}`);
        resolve({ url, token: authToken });
      });
    });
    return startPromise;
  };

  const stopServer = (): void => {
    startPromise = undefined;
    port = 0;
    authToken = '';
    if (server) {
      const srv = server;
      server = undefined;
      try {
        srv.close();
        srv.closeAllConnections?.();
      } catch {
        // Ignore already-closed server
      }
    }
  };

  const changed = new vscode.EventEmitter<void>();
  const disposables: vscode.Disposable[] = [
    changed,
    {
      dispose: () => {
        disposed = true;
        stopServer();
      },
    },
    vscode.workspace.onDidChangeConfiguration((e) => {
      if (e.affectsConfiguration('openpython.mcp.enable')) {
        if (!vscode.workspace.getConfiguration('openpython.mcp').get<boolean>('enable', true)) {
          stopServer();
        }
        changed.fire();
      }
    }),
  ];

  // Runtime feature check keeps activation resilient on older or non-standard VS Code builds.
  let providedCount = 0;
  if (typeof vscode.lm?.registerMcpServerDefinitionProvider === 'function') {
    const provider: vscode.McpServerDefinitionProvider<vscode.McpHttpServerDefinition> = {
      onDidChangeMcpServerDefinitions: changed.event,
      async provideMcpServerDefinitions() {
        providedCount++;
        if (disposed || !vscode.workspace.getConfiguration('openpython.mcp').get<boolean>('enable', true)) {
          return [];
        }
        try {
          const { url, token } = await ensureStarted();
          return [
            new vscode.McpHttpServerDefinition(
              'OpenPython',
              vscode.Uri.parse(url),
              { Authorization: `Bearer ${token}` },
              extensionVersion,
            ),
          ];
        } catch (err) {
          log.warn(`Failed to start OpenPython MCP server: ${err instanceof Error ? err.message : String(err)}`);
          return [];
        }
      },
      async resolveMcpServerDefinition(def) {
        if (disposed || !vscode.workspace.getConfiguration('openpython.mcp').get<boolean>('enable', true)) {
          return undefined;
        }
        const { url, token } = await ensureStarted();
        def.uri = vscode.Uri.parse(url);
        def.headers = { Authorization: `Bearer ${token}` };
        def.version = extensionVersion;
        return def;
      },
    };
    disposables.push(vscode.lm.registerMcpServerDefinitionProvider('openpython.mcp', provider));
  }

  return { disposables, ensureStarted, providerCalls: () => providedCount };
}
