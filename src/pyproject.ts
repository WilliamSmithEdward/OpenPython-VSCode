/**
 * VS Code CodeLens, Hover, and Inlay Hints for `pyproject.toml` and `requirements.txt`:
 * shows Run lenses above `[project.scripts]` and installed package versions from `.venv`.
 */
import { access, readdir, readFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import * as vscode from 'vscode';
import { dependencyRefs, parseDistInfoMetadata, pyprojectScripts } from './core/pyproject';
import { pythonExecutable } from './launchpad';

const pkgCache = new Map<string, { at: number; map: Map<string, string> }>();
const pkgInFlight = new Map<string, Promise<Map<string, string>>>();
const PKG_CACHE_TTL_MS = 15_000;

async function pathExists(p: string): Promise<boolean> {
  try {
    await access(p);
    return true;
  } catch {
    return false;
  }
}

async function readInstalledPackages(folder: vscode.WorkspaceFolder): Promise<Map<string, string>> {
  const out = new Map<string, string>();
  const isWin = process.platform === 'win32';
  const roots: string[] = [];
  const configured = vscode.workspace.getConfiguration('openpython.python', folder.uri).get<string>('executable', '').trim();
  if (configured && (configured.includes('/') || configured.includes('\\'))) {
    const exePath = resolve(folder.uri.fsPath, configured);
    roots.push(dirname(exePath), dirname(dirname(exePath)));
  }
  for (const venv of ['.venv', 'venv', 'env']) {
    roots.push(join(folder.uri.fsPath, venv));
  }
  for (const base of new Set(roots)) {
    if (!(await pathExists(base))) continue;
    let sp: string | undefined;
    if (isWin) {
      const candidate = join(base, 'Lib', 'site-packages');
      if (await pathExists(candidate)) sp = candidate;
    } else {
      const lib = join(base, 'lib');
      try {
        const dirs = await readdir(lib);
        for (const py of dirs) {
          if (!py.startsWith('python')) continue;
          const candidate = join(lib, py, 'site-packages');
          if (await pathExists(candidate)) {
            sp = candidate;
            break;
          }
        }
      } catch {
        // Ignore unreadable venv lib dir
      }
    }
    if (!sp) continue;
    let entries: string[] = [];
    try {
      entries = await readdir(sp);
    } catch {
      continue;
    }
    const distInfos = entries.filter((entry) => entry.endsWith('.dist-info'));
    // Read METADATA files in bounded batches to avoid EMFILE on large virtualenvs.
    const BATCH_SIZE = 32;
    for (let i = 0; i < distInfos.length; i += BATCH_SIZE) {
      await Promise.all(distInfos.slice(i, i + BATCH_SIZE).map(async (entry) => {
        const metaPath = join(sp!, entry, 'METADATA');
        try {
          const parsed = parseDistInfoMetadata(await readFile(metaPath, 'utf8'));
          if (parsed) {
            out.set(parsed.name, parsed.version);
          }
        } catch {
          // Ignore missing/unreadable metadata
        }
      }));
    }
    break;
  }
  return out;
}

function installedPackages(folder: vscode.WorkspaceFolder): Promise<Map<string, string>> {
  const key = folder.uri.fsPath;
  const cached = pkgCache.get(key);
  if (cached && Date.now() - cached.at < PKG_CACHE_TTL_MS) {
    return Promise.resolve(cached.map);
  }
  const existing = pkgInFlight.get(key);
  if (existing) {
    return existing;
  }
  const pending = readInstalledPackages(folder)
    .then((map) => {
      pkgCache.set(key, { at: Date.now(), map });
      return map;
    })
    .finally(() => {
      pkgInFlight.delete(key);
    });
  pkgInFlight.set(key, pending);
  return pending;
}

const PYPROJECT_SELECTOR: vscode.DocumentSelector = { pattern: '**/pyproject.toml' };
const DEPS_SELECTOR: vscode.DocumentSelector = [{ pattern: '**/pyproject.toml' }, { pattern: '**/requirements*.txt' }];

export function registerPyproject(): vscode.Disposable[] {
  return [
    vscode.workspace.onDidChangeConfiguration((e) => {
      if (e.affectsConfiguration('openpython.python')) {
        pkgCache.clear();
      }
    }),
    vscode.workspace.onDidChangeWorkspaceFolders(() => {
      pkgCache.clear();
    }),
    {
      dispose: () => {
        pkgCache.clear();
      },
    },
    vscode.commands.registerCommand('openpython.runScript', async (target: string, folderUri?: vscode.Uri) => {
      if (!vscode.workspace.isTrusted) return;
      const folder = folderUri ? vscode.workspace.getWorkspaceFolder(folderUri) : vscode.workspace.workspaceFolders?.[0];
      const [mod, fn] = target.split(':');
      const code = fn && /^[A-Za-z_]\w*(?:\.[A-Za-z_]\w*)*$/.test(fn)
        ? `import importlib; obj = importlib.import_module(${JSON.stringify(mod)}); ${fn.split('.').map((p) => `obj = getattr(obj, ${JSON.stringify(p)})`).join('; ')}; obj()`
        : `import runpy; runpy.run_module(${JSON.stringify(mod)}, run_name="__main__")`;
      const cwd = folderUri?.scheme === 'file' ? dirname(folderUri.fsPath) : folder?.uri.fsPath;
      const task = new vscode.Task(
        { type: 'openpython', task: `script:${target}` },
        folder ?? vscode.TaskScope.Workspace,
        `Run ${target}`,
        'OpenPython',
        new vscode.ProcessExecution(pythonExecutable(folder?.uri), ['-c', code], { cwd }),
      );
      await vscode.tasks.executeTask(task);
    }),

    vscode.languages.registerCodeLensProvider(PYPROJECT_SELECTOR, {
      provideCodeLenses(document) {
        if (!vscode.workspace.isTrusted) return [];
        return pyprojectScripts(document.getText()).map((s) => new vscode.CodeLens(
          new vscode.Range(s.line, 0, s.line, 0),
          {
            title: `$(play) ${vscode.l10n.t('Run {0}', s.name)}`,
            command: 'openpython.runScript',
            arguments: [s.target, document.uri],
          },
        ));
      },
    }),

    vscode.languages.registerInlayHintsProvider(DEPS_SELECTOR, {
      async provideInlayHints(document, range) {
        const folder = vscode.workspace.getWorkspaceFolder(document.uri);
        if (!folder) return [];
        const installed = await installedPackages(folder);
        if (installed.size === 0) return [];
        const isToml = document.uri.path.endsWith('.toml');
        const hints: vscode.InlayHint[] = [];
        for (const dep of dependencyRefs(document.getText(), isToml)) {
          if (dep.line < range.start.line || dep.line > range.end.line) continue;
          const ver = installed.get(dep.normalized);
          if (ver) {
            const hint = new vscode.InlayHint(new vscode.Position(dep.line, dep.endCol), `  installed: ${ver}`);
            hint.paddingLeft = true;
            hints.push(hint);
          }
        }
        return hints;
      },
    }),

    vscode.languages.registerHoverProvider(DEPS_SELECTOR, {
      async provideHover(document, position) {
        const folder = vscode.workspace.getWorkspaceFolder(document.uri);
        if (!folder) return undefined;
        const isToml = document.uri.path.endsWith('.toml');
        const refs = dependencyRefs(document.getText(), isToml);
        const dep = refs.find((d) => d.line === position.line && position.character >= d.startCol && position.character <= d.endCol)
          ?? refs.find((d) => d.line === position.line);
        if (!dep) return undefined;
        const ver = (await installedPackages(folder)).get(dep.normalized);
        if (!ver) return undefined;
        return new vscode.Hover(new vscode.MarkdownString(`**${dep.name}**: ${vscode.l10n.t('installed version `{0}`', ver)}`));
      },
    }),
  ];
}
