/**
 * Keeps the core index synchronized with the workspace, bundled stdlib stubs,
 * active virtual environment site-packages, and open unsaved editors.
 */
import { access, readdir, readFile } from 'node:fs/promises';
import { dirname, join, relative, resolve } from 'node:path';
import * as vscode from 'vscode';
import type { Span } from './core/ast';
import { globToRegExp, matchesAny } from './core/glob';
import { Index } from './core/index';
import { openDoc, Service, type Doc } from './core/service';
import { moduleNameFromPath, type FileInfo } from './core/symbols';
import { mayMention, wordFilter } from './core/words';

const BATCH = 64;
const FOLDER_SETTLE_MS = 1000;
/** Cap site-packages indexing so massive ML/scientific venvs never stall startup. */
const MAX_SITE_PACKAGE_FILES = 2000;
/** Virtualenv directories are indexed separately via bounded `indexSitePackages`. */
const VENV_EXCLUDES = ['**/.venv/**', '**/venv/**', '**/env/**', '**/site-packages/**'];
const decoder = new TextDecoder();

export type Text = Pick<Doc, 'src'>;
const lineStarts = new WeakMap<Text, number[]>();

/** Converts a character-offset span to a VS Code Range without requiring a full parse. */
export function rangeOf(doc: Text, span: Span): vscode.Range {
  let starts = lineStarts.get(doc);
  if (!starts) {
    starts = [0];
    for (let i = doc.src.indexOf('\n'); i >= 0; i = doc.src.indexOf('\n', i + 1)) {
      starts.push(i + 1);
    }
    lineStarts.set(doc, starts);
  }
  const position = (offset: number): vscode.Position => {
    let low = 0;
    let high = starts.length - 1;
    while (low < high) {
      const mid = (low + high + 1) >> 1;
      if (starts[mid] <= offset) {
        low = mid;
      } else {
        high = mid - 1;
      }
    }
    return new vscode.Position(low, Math.max(0, offset - starts[low]));
  };
  return new vscode.Range(position(span.start), position(span.end));
}

function declarationFingerprint(info: FileInfo): string {
  const parts: string[] = [];
  if (info.exports) {
    parts.push(`all:${info.exports.join(',')}`);
  }
  const paramSig = (params?: readonly { star?: string; name: string; type?: string; default?: string }[]): string =>
    params?.map((p) => `${p.star ?? ''}${p.name}:${p.type ?? ''}=${p.default ? '1' : '0'}`).join(',') ?? '';
  for (const s of info.symbols) {
    const params = paramSig(s.params);
    const bases = s.bases?.join(',') ?? '';
    const members = s.members?.map((m) =>
      `${m.kind}:${m.name}:${m.type ?? ''}:${m.deprecated ? '1' : '0'}:${m.isDecorated ? '1' : '0'}:(${paramSig(m.params)})`,
    ).join(';') ?? '';
    parts.push(`${s.kind}:${s.fqn}:${s.type ?? ''}:${bases}:${s.deprecated ? '1' : '0'}:${s.isDecorated ? '1' : '0'}:(${params}):[${members}]`);
  }
  return parts.join('\n');
}

export class Workspace implements vscode.Disposable {
  readonly index = new Index();
  readonly service = new Service(this.index);
  ready: Promise<void> = Promise.resolve();
  indexing = false;
  indexed = false;

  private readonly open = new Map<string, { version: number; doc: Doc }>();
  private readonly stale = new Set<vscode.TextDocument>();
  private readonly stubs = new Set<string>();
  private readonly sitePackages = new Set<string>();
  private readonly words = new Map<string, Uint32Array>();
  private readonly reads = new Map<string, number>();
  private readSeq = 0;
  private readonly excludes = new Map<string, RegExp[]>();
  private readonly changed = new vscode.EventEmitter<void>();
  readonly onDidChange = this.changed.event;
  private readonly declChanged = new vscode.EventEmitter<string>();
  readonly onDidChangeDeclarations = this.declChanged.event;
  private readonly disposables: vscode.Disposable[] = [this.changed, this.declChanged];
  private disposed = false;

  constructor(private readonly stubsFolder: vscode.Uri, private readonly log: vscode.LogOutputChannel) {
    const watcher = vscode.workspace.createFileSystemWatcher('**/*.{py,pyi}');
    let changeTimer: ReturnType<typeof setTimeout> | undefined;
    const fireChangedSoon = (): void => {
      if (this.disposed) return;
      clearTimeout(changeTimer);
      changeTimer = setTimeout(() => {
        if (!this.disposed) this.changed.fire();
      }, 150);
    };
    // Bounded queue for watcher-triggered disk indexing to avoid EMFILE bursts on git checkout/pull.
    const diskQueue = new Map<string, vscode.Uri>();
    let diskActive = 0;
    const DISK_CONCURRENCY = 32;
    const pumpDiskQueue = (): void => {
      while (!this.disposed && diskActive < DISK_CONCURRENCY && diskQueue.size > 0) {
        const nextEntry = diskQueue.entries().next().value as [string, vscode.Uri] | undefined;
        if (!nextEntry) break;
        const [key, uri] = nextEntry;
        diskQueue.delete(key);
        if (this.open.has(key) || !this.isIndexable(uri) || this.excluded(uri)) continue;
        diskActive++;
        void this.indexFile(uri, this.moduleNameFor(uri), this.maxFileSize(uri))
          .finally(() => {
            diskActive--;
            fireChangedSoon();
            pumpDiskQueue();
          });
      }
    };
    const fromDisk = (uri: vscode.Uri): void => {
      if (!this.disposed && !this.open.has(uri.toString()) && this.isIndexable(uri) && !this.excluded(uri)) {
        diskQueue.set(uri.toString(), uri);
        pumpDiskQueue();
      }
    };

    const deleted = new Set<string>();
    const created = new Set<string>();
    let settle: ReturnType<typeof setTimeout> | undefined;
    const within = (folders: Set<string>, uri: string): boolean => {
      for (let slash = uri.lastIndexOf('/'); slash > 0; slash = uri.lastIndexOf('/', slash - 1)) {
        if (folders.has(uri.slice(0, slash))) {
          return true;
        }
      }
      return false;
    };

    const settled = async (): Promise<void> => {
      let mutated = false;
      const gone = new Set(deleted);
      deleted.clear();
      for (const key of [...this.index.files.keys()]) {
        if (!this.isExternal(key) && !this.open.has(key) && within(gone, key)) {
          this.forget(key);
          mutated = true;
        }
      }
      const uris = new Set(created);
      created.clear();
      const topUris = [...uris].filter((t) => !within(uris, t)).map((t) => vscode.Uri.parse(t));
      for (let idx = 0; idx < topUris.length; idx += BATCH) {
        if (this.disposed) return;
        const chunk = topUris.slice(idx, idx + BATCH);
        const stats = await Promise.all(
          chunk.map((uri) => Promise.resolve(vscode.workspace.fs.stat(uri)).then((stat) => ({ uri, stat }), () => ({ uri, stat: undefined }))),
        );
        for (const { uri, stat } of stats) {
          if (this.disposed) return;
          if (stat && stat.type & vscode.FileType.Directory) {
            const maxSize = this.maxFileSize(uri);
            const files = (await vscode.workspace.findFiles(new vscode.RelativePattern(uri, '**/*.{py,pyi}'), this.excludeGlob()))
              .filter((file) => !this.open.has(file.toString()) && !this.index.files.has(file.toString()));
            for (let i = 0; i < files.length; i += BATCH) {
              if (this.disposed) return;
              await Promise.all(files.slice(i, i + BATCH).map((f) => this.indexFile(f, this.moduleNameFor(f), maxSize)));
            }
            if (files.length > 0) {
              mutated = true;
            }
          }
        }
      }
      if (mutated && !this.disposed) {
        this.changed.fire();
      }
    };

    const later = (): void => {
      if (this.disposed) return;
      clearTimeout(settle);
      settle = setTimeout(() => {
        if (!this.disposed) {
          void settled().catch((e) => this.log.debug(`Folders not updated: ${String(e)}`));
        }
      }, FOLDER_SETTLE_MS);
    };

    const isNoisePath = (p: string): boolean => /\/(?:\.git|node_modules|__pycache__|\.venv|venv|\.pytest_cache|\.mypy_cache|\.ruff_cache)(?:\/|$)/i.test(p);
    const isNonDirFile = (p: string): boolean => /\.(?:pyi?|json|js|ts|tsx|jsx|md|txt|log|map|css|html|xml|yml|yaml|toml|lock|png|jpg|jpeg|gif|svg|ico|pyc|pyo|whl|zip|tar|gz)$/i.test(p);

    const anyWatcher = vscode.workspace.createFileSystemWatcher('**', false, true, false);
    this.disposables.push(
      anyWatcher,
      anyWatcher.onDidCreate((uri) => {
        if (!isNonDirFile(uri.path) && !isNoisePath(uri.path) && !this.excluded(uri)) {
          created.add(uri.toString());
          later();
        }
      }),
      anyWatcher.onDidDelete((uri) => {
        if (!isNonDirFile(uri.path) && !isNoisePath(uri.path)) {
          deleted.add(uri.toString());
          later();
        }
      }),
      { dispose: () => { clearTimeout(settle); clearTimeout(changeTimer); diskQueue.clear(); } },
      watcher,
      watcher.onDidCreate(fromDisk),
      watcher.onDidChange(fromDisk),
      watcher.onDidDelete((uri) => {
        const key = uri.toString();
        diskQueue.delete(key);
        const hadWorkspaceFile = !this.isExternal(key) && this.index.files.has(key);
        this.forget(key);
        if (hadWorkspaceFile) {
          this.declChanged.fire(key);
        }
        fireChangedSoon();
      }),
      vscode.workspace.onDidChangeTextDocument((event) => {
        if (event.document.languageId === 'python') {
          this.stale.add(event.document);
        }
      }),
      vscode.workspace.onDidCloseTextDocument((document) => {
        this.stale.delete(document);
        const key = document.uri.toString();
        if (this.open.delete(key) && !this.isExternal(key)) {
          if (document.uri.scheme === 'untitled' || this.excluded(document.uri)) {
            this.forget(key);
          } else {
            fromDisk(document.uri);
          }
        }
      }),
      vscode.workspace.onDidDeleteFiles((event) => {
        for (const uri of event.files) {
          this.forgetPrefix(uri.toString());
        }
        this.changed.fire();
      }),
      vscode.workspace.onDidRenameFiles((event) => {
        for (const { oldUri, newUri } of event.files) {
          this.forgetPrefix(oldUri.toString());
          if (/\.pyi?$/i.test(newUri.path)) {
            fromDisk(newUri);
          } else if (!this.excluded(newUri)) {
            created.add(newUri.toString());
            later();
          }
        }
        this.changed.fire();
      }),
      vscode.workspace.onDidChangeWorkspaceFolders(() => void this.scan()),
      vscode.workspace.onDidChangeConfiguration((e) => {
        if (e.affectsConfiguration('openpython.index') || e.affectsConfiguration('openpython.python.executable')) {
          this.excludes.clear();
          void this.scan();
        }
      }),
    );
  }

  dispose(): void {
    this.disposed = true;
    vscode.Disposable.from(...this.disposables).dispose();
  }

  isStub(uri: string): boolean {
    return this.stubs.has(uri);
  }

  /** True for bundled stdlib stubs and `.venv` site-packages (not editable workspace source). */
  isExternal(uri: string): boolean {
    return this.stubs.has(uri) || this.sitePackages.has(uri);
  }

  /** True when `uri` matches `openpython.index.exclude` or virtual-environment exclude patterns. */
  isExcluded(uri: vscode.Uri): boolean {
    return this.excluded(uri);
  }

  /** Counts indexed workspace files separately from bundled stdlib stubs and site-packages. */
  indexStats(): { files: number; symbols: number; stubFiles: number; stubSymbols: number; siteFiles: number; siteSymbols: number } {
    let files = 0;
    let symbols = 0;
    let stubFiles = 0;
    let stubSymbols = 0;
    let siteFiles = 0;
    let siteSymbols = 0;
    for (const [uri, info] of this.index.files) {
      const count = info.byStart.size;
      if (this.stubs.has(uri)) {
        stubFiles++;
        stubSymbols += count;
      } else if (this.sitePackages.has(uri)) {
        siteFiles++;
        siteSymbols += count;
      } else {
        files++;
        symbols += count;
      }
    }
    return { files, symbols, stubFiles, stubSymbols, siteFiles, siteSymbols };
  }

  isIndexable(uri: vscode.Uri): boolean {
    return uri.scheme === 'file' || uri.scheme === 'untitled'
      || vscode.workspace.workspaceFolders?.some((f) => f.uri.scheme === uri.scheme) === true;
  }

  private maxFileSize(scope?: vscode.Uri): number {
    return vscode.workspace.getConfiguration('openpython.index', scope).get<number>('maxFileSize', 1_000_000);
  }

  private excludePatterns(scope?: vscode.Uri): string[] {
    const configured = vscode.workspace.getConfiguration('openpython.index', scope).get<string[]>('exclude', []);
    return [...new Set([...configured, ...VENV_EXCLUDES])];
  }

  private excludeGlob(): string | null {
    const exclude = this.excludePatterns();
    if (exclude.length === 0) {
      return null;
    }
    return exclude.length === 1 ? exclude[0] : `{${exclude.join(',')}}`;
  }

  private excluded(uri: vscode.Uri): boolean {
    const globs = this.excludePatterns(uri);
    const key = globs.join('\n');
    let compiled = this.excludes.get(key);
    if (!compiled) {
      this.excludes.set(key, compiled = globs.map(globToRegExp));
    }
    return matchesAny(vscode.workspace.asRelativePath(uri, false), compiled);
  }

  moduleNameFor(uri: vscode.Uri): string {
    let target = uri;
    let folder = vscode.workspace.getWorkspaceFolder(target);
    if (!folder && uri.scheme !== 'file' && uri.fsPath) {
      target = vscode.Uri.file(uri.fsPath);
      folder = vscode.workspace.getWorkspaceFolder(target);
    }
    const rel = folder ? relative(folder.uri.fsPath, target.fsPath) : uri.path.split('/').pop() ?? '';
    return moduleNameFromPath(rel);
  }

  /** Reparses every edited open document synchronously so no provider sees stale text. */
  flush(): void {
    const changed = [...this.stale];
    this.stale.clear();
    for (const document of changed) {
      if (!document.isClosed) {
        this.doc(document);
      }
    }
  }

  doc(document: vscode.TextDocument): Doc {
    this.stale.delete(document);
    this.flush();
    const key = document.uri.toString();
    const cached = this.open.get(key);
    if (cached?.version === document.version) {
      return cached.doc;
    }
    const isStub = document.uri.path.endsWith('.pyi');
    const external = this.isExternal(key);
    const modName = external ? (this.index.files.get(key)?.moduleName ?? this.moduleNameFor(document.uri)) : this.moduleNameFor(document.uri);
    const doc = openDoc(key, document.getText(), modName, isStub);
    if (document.isClosed) {
      return doc;
    }
    this.open.set(key, { version: document.version, doc });
    if (!external && this.isIndexable(document.uri)) {
      const prev = this.index.files.get(key);
      const prevSig = prev ? declarationFingerprint(prev) : undefined;
      this.index.set(doc.info);
      if (prevSig !== undefined && prevSig !== declarationFingerprint(doc.info)) {
        this.declChanged.fire(key);
      }
    }
    return doc;
  }

  private bytes(uri: vscode.Uri): Promise<Uint8Array> | Thenable<Uint8Array> {
    return uri.scheme === 'file' ? readFile(uri.fsPath) : vscode.workspace.fs.readFile(uri);
  }

  async textAt(uri: string): Promise<Doc | Text | undefined> {
    const open = vscode.workspace.textDocuments.find((d) => d.uri.toString() === uri);
    if (open) {
      return this.doc(open);
    }
    try {
      return { src: decoder.decode(await this.bytes(vscode.Uri.parse(uri))) };
    } catch {
      return undefined;
    }
  }

  async docAt(uri: string): Promise<Doc | undefined> {
    const text = await this.textAt(uri);
    if (!text) {
      return undefined;
    }
    if ('module' in text) {
      return text;
    }
    const parsedUri = vscode.Uri.parse(uri);
    return openDoc(uri, text.src, this.moduleNameFor(parsedUri), uri.endsWith('.pyi'));
  }

  async eachMentioning(names: string[], token: vscode.CancellationToken | undefined, visit: (doc: Doc) => void): Promise<void> {
    this.flush();
    const wanted = names.map((n) => n.toLowerCase());
    const open = new Map(vscode.workspace.textDocuments.map((d) => [d.uri.toString(), d]));
    const uris = [...this.index.files.keys()].filter((uri) => {
      if (this.isExternal(uri)) {
        return false;
      }
      const filter = this.words.get(uri);
      return open.has(uri) || !filter || wanted.some((name) => mayMention(filter, name));
    });

    for (let i = 0; i < uris.length && !token?.isCancellationRequested; i += BATCH) {
      await Promise.all(uris.slice(i, i + BATCH).map(async (uri) => {
        if (token?.isCancellationRequested) return;
        const document = open.get(uri);
        try {
          const src = document ? document.getText() : decoder.decode(await this.bytes(vscode.Uri.parse(uri)));
          if (token?.isCancellationRequested) return;
          const lower = src.toLowerCase();
          if (wanted.some((name) => lower.includes(name))) {
            const parsedUri = vscode.Uri.parse(uri);
            const doc = document && !document.isClosed ? this.doc(document) : openDoc(uri, src, this.moduleNameFor(parsedUri), uri.endsWith('.pyi'));
            if (!token?.isCancellationRequested) {
              visit(doc);
            }
          }
        } catch (error) {
          this.log.debug(`Not searched: ${uri}: ${String(error)}`);
        }
      }));
    }
  }

  private forget(key: string): void {
    this.reads.delete(key);
    this.index.delete(key);
    this.words.delete(key);
    this.sitePackages.delete(key);
  }

  private forgetPrefix(prefix: string): void {
    const slash = prefix.endsWith('/') ? prefix : `${prefix}/`;
    for (const key of [...this.index.files.keys()]) {
      if (key === prefix || key.startsWith(slash)) {
        this.forget(key);
      }
    }
    for (const key of [...this.open.keys()]) {
      if (key === prefix || key.startsWith(slash)) {
        this.open.delete(key);
      }
    }
  }

  private async indexFile(uri: vscode.Uri, moduleName: string, maxSize = Infinity, external = false): Promise<void> {
    const key = uri.toString();
    const read = ++this.readSeq;
    this.reads.set(key, read);
    try {
      const bytes = await this.bytes(uri);
      if (this.reads.get(key) !== read || this.open.has(key)) {
        return;
      }
      if (bytes.length > maxSize) {
        this.forget(key);
        return;
      }
      const src = decoder.decode(bytes);
      const isStub = uri.path.endsWith('.pyi');
      const trackDecl = !external && !this.stubs.has(key);
      const prev = trackDecl ? this.index.files.get(key) : undefined;
      const prevSig = prev ? declarationFingerprint(prev) : undefined;
      const info = openDoc(key, src, moduleName, isStub).info;
      this.index.set(info);
      if (trackDecl && prevSig !== undefined && prevSig !== declarationFingerprint(info)) {
        this.declChanged.fire(key);
      }
      if (external) {
        this.sitePackages.add(key);
      } else if (!this.stubs.has(key)) {
        this.words.set(key, wordFilter(src));
      }
    } catch (error) {
      if (this.reads.get(key) === read) {
        this.forget(key);
      }
      this.log.debug(`Not indexed: ${key}: ${String(error)}`);
    } finally {
      if (this.reads.get(key) === read) {
        this.reads.delete(key);
      }
    }
  }

  private async pathExists(p: string): Promise<boolean> {
    try {
      await access(p);
      return true;
    } catch {
      return false;
    }
  }

  /** Finds site-packages from configured Python executable or `.venv` / `venv` / `env` in `folder`. */
  private async findSitePackages(folder: vscode.WorkspaceFolder): Promise<string | undefined> {
    const bases: string[] = [];
    const configured = vscode.workspace.getConfiguration('openpython.python', folder).get<string>('executable', '').trim();
    if (configured) {
      const exePath = resolve(folder.uri.fsPath, configured);
      const binDir = dirname(exePath);
      bases.push(binDir, dirname(binDir));
    }
    for (const venvName of ['.venv', 'venv', 'env']) {
      bases.push(join(folder.uri.fsPath, venvName));
    }
    const seen = new Set<string>();
    for (const base of bases) {
      if (seen.has(base)) continue;
      seen.add(base);
      if (!(await this.pathExists(base))) {
        continue;
      }
      // Windows: <venv>/Lib/site-packages
      const winSp = join(base, 'Lib', 'site-packages');
      if (await this.pathExists(winSp)) {
        return winSp;
      }
      // POSIX: <venv>/lib/python3.*/site-packages
      const libDir = join(base, 'lib');
      if (await this.pathExists(libDir)) {
        const entries = await readdir(libDir).catch(() => []);
        for (const entry of entries) {
          if (entry.startsWith('python')) {
            const sp = join(libDir, entry, 'site-packages');
            if (await this.pathExists(sp)) {
              return sp;
            }
          }
        }
      }
    }
    return undefined;
  }

  /** Indexes top-level `.pyi` and `.py` modules in `sitePackages` up to `MAX_SITE_PACKAGE_FILES`. */
  private async indexSitePackages(sitePackages: string, maxSize: number): Promise<void> {
    const collected: { uri: vscode.Uri; moduleName: string }[] = [];
    const walkDir = async (dir: string, depth: number): Promise<void> => {
      if (this.disposed || depth > 3 || collected.length >= MAX_SITE_PACKAGE_FILES) {
        return;
      }
      const entries = await readdir(dir, { withFileTypes: true }).catch(() => []);
      for (const entry of entries) {
        if (this.disposed || collected.length >= MAX_SITE_PACKAGE_FILES) {
          break;
        }
        if (entry.name.startsWith('.') || entry.name === '__pycache__' || entry.name.endsWith('.dist-info') || entry.name === 'tests' || entry.name === 'test') {
          continue;
        }
        const full = join(dir, entry.name);
        if (entry.isDirectory()) {
          await walkDir(full, depth + 1);
        } else if (entry.name.endsWith('.pyi') || entry.name.endsWith('.py')) {
          const rel = relative(sitePackages, full);
          collected.push({ uri: vscode.Uri.file(full), moduleName: moduleNameFromPath(rel) });
        }
      }
    };
    await walkDir(sitePackages, 0);
    if (this.disposed) return;
    // Prioritize `.pyi` stubs first and register all paths as external before indexing
    // so open site-packages documents remain marked external across rescans.
    collected.sort((a, b) => Number(b.uri.path.endsWith('.pyi')) - Number(a.uri.path.endsWith('.pyi')));
    for (const item of collected) {
      this.sitePackages.add(item.uri.toString());
    }
    for (let i = 0; i < collected.length; i += BATCH) {
      if (this.disposed) return;
      await Promise.all(collected.slice(i, i + BATCH).map((item) => this.indexFile(item.uri, item.moduleName, maxSize, true)));
    }
  }

  scan(): Promise<void> {
    this.ready = this.ready.catch(() => undefined).then(async () => {
      if (this.disposed) return;
      const started = Date.now();
      this.indexing = true;
      this.changed.fire();

      try {
        const openKeys = new Set(this.open.keys());
        this.index.clearNonOpen(openKeys);
        // Preserve external markers for already-open stubs/site-packages files across async discovery.
        for (const key of [...this.stubs]) {
          if (!openKeys.has(key)) this.stubs.delete(key);
        }
        for (const key of [...this.sitePackages]) {
          if (!openKeys.has(key)) this.sitePackages.delete(key);
        }
        for (const key of [...this.words.keys()]) {
          if (!openKeys.has(key)) {
            this.words.delete(key);
          }
        }

        // 1. Bundled stdlib stubs.
        const stubEntries = await Promise.resolve(vscode.workspace.fs.readDirectory(this.stubsFolder)).catch(() => []);
        if (this.disposed) return;
        const stubItems = stubEntries
          .filter(([name]) => name.endsWith('.pyi'))
          .map(([name]) => {
            const uri = vscode.Uri.joinPath(this.stubsFolder, name);
            this.stubs.add(uri.toString());
            return { uri, moduleName: moduleNameFromPath(name) };
          });

        // 2. Workspace Python files (virtualenvs excluded here and indexed via step 3).
        const wsFiles = (await vscode.workspace.findFiles('**/*.{py,pyi}', this.excludeGlob()))
          .filter((uri) => !this.open.has(uri.toString()))
          .map((uri) => ({ uri, moduleName: this.moduleNameFor(uri) }));
        if (this.disposed) return;

        const maxSize = this.maxFileSize();
        // Bundled stdlib stubs are always indexed regardless of the user's maxFileSize setting.
        for (let i = 0; i < stubItems.length; i += BATCH) {
          if (this.disposed) return;
          await Promise.all(stubItems.slice(i, i + BATCH).map((item) => this.indexFile(item.uri, item.moduleName, Number.POSITIVE_INFINITY)));
        }
        for (let i = 0; i < wsFiles.length; i += BATCH) {
          if (this.disposed) return;
          await Promise.all(wsFiles.slice(i, i + BATCH).map((item) => this.indexFile(item.uri, item.moduleName, maxSize)));
        }

        // 3. Active virtual environment site-packages (when enabled).
        if (!this.disposed && vscode.workspace.getConfiguration('openpython.index').get<boolean>('sitePackages', true)) {
          for (const folder of vscode.workspace.workspaceFolders ?? []) {
            if (this.disposed) return;
            const sp = await this.findSitePackages(folder);
            if (sp && !this.disposed) {
              await this.indexSitePackages(sp, maxSize);
            }
          }
        }

        if (!this.disposed) {
          const { files, symbols } = this.indexStats();
          this.log.info(`Indexed ${files} files, ${symbols} symbols, in ${Date.now() - started} ms.`);
        }
      } catch (error) {
        if (!this.disposed) {
          this.log.error(`Workspace indexing failed: ${String(error)}`);
        }
      } finally {
        this.indexing = false;
        this.indexed = true;
        if (!this.disposed) {
          this.changed.fire();
        }
      }
    });
    return this.ready;
  }
}
