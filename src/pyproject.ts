/**
 * VS Code CodeLens, Hover, and Inlay Hints for `pyproject.toml` and `requirements.txt`:
 * shows Run lenses above `[project.scripts]` and installed package versions from `.venv`.
 */
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import * as vscode from 'vscode';
import { dependencyRefs, parseDistInfoMetadata, pyprojectScripts } from './core/pyproject';
import { pythonExecutable } from './launchpad';

const pkgCache = new Map<string, { at: number; map: Map<string, string> }>();
const PKG_CACHE_TTL_MS = 15_000;

function installedPackages(folder: vscode.WorkspaceFolder): Map<string, string> {
  const key = folder.uri.fsPath;
  const cached = pkgCache.get(key);
  if (cached && Date.now() - cached.at < PKG_CACHE_TTL_MS) {
    return cached.map;
  }
  const out = new Map<string, string>();
  const isWin = process.platform === 'win32';
  for (const venv of ['.venv', 'venv']) {
    const base = join(folder.uri.fsPath, venv);
    if (!existsSync(base)) continue;
    let sp: string | undefined;
    if (isWin) {
      const candidate = join(base, 'Lib', 'site-packages');
      if (existsSync(candidate)) sp = candidate;
    } else {
      const lib = join(base, 'lib');
      if (existsSync(lib)) {
        try {
          const py = readdirSync(lib).find((d) => d.startsWith('python'));
          if (py) {
            const candidate = join(lib, py, 'site-packages');
            if (existsSync(candidate)) sp = candidate;
          }
        } catch {
          // Ignore unreadable venv lib dir
        }
      }
    }
    if (!sp) continue;
    let entries: string[] = [];
    try {
      entries = readdirSync(sp);
    } catch {
      continue;
    }
    for (const entry of entries) {
      if (!entry.endsWith('.dist-info')) continue;
      const metaPath = join(sp, entry, 'METADATA');
      if (!existsSync(metaPath)) continue;
      try {
        const parsed = parseDistInfoMetadata(readFileSync(metaPath, 'utf8'));
        if (parsed) {
          out.set(parsed.name, parsed.version);
        }
      } catch {
        // Ignore unreadable metadata
      }
    }
    break;
  }
  pkgCache.set(key, { at: Date.now(), map: out });
  return out;
}

const PYPROJECT_SELECTOR: vscode.DocumentSelector = { pattern: '**/pyproject.toml' };
const DEPS_SELECTOR: vscode.DocumentSelector = [{ pattern: '**/pyproject.toml' }, { pattern: '**/requirements*.txt' }];

export function registerPyproject(): vscode.Disposable[] {
  return [
    vscode.commands.registerCommand('openpython.runScript', async (target: string, folderUri?: vscode.Uri) => {
      if (!vscode.workspace.isTrusted) return;
      const folder = folderUri ? vscode.workspace.getWorkspaceFolder(folderUri) : vscode.workspace.workspaceFolders?.[0];
      const [mod, fn] = target.split(':');
      const code = fn && /^[A-Za-z_]\w*(?:\.[A-Za-z_]\w*)*$/.test(fn)
        ? `import importlib; obj = importlib.import_module(${JSON.stringify(mod)}); ${fn.split('.').map((p) => `obj = getattr(obj, ${JSON.stringify(p)})`).join('; ')}; obj()`
        : `import runpy; runpy.run_module(${JSON.stringify(mod)}, run_name="__main__")`;
      const task = new vscode.Task(
        { type: 'openpython', task: `script:${target}` },
        folder ?? vscode.TaskScope.Workspace,
        `Run ${target}`,
        'OpenPython',
        new vscode.ShellExecution(pythonExecutable(folder?.uri), ['-c', code], { cwd: folder?.uri.fsPath }),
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
      provideInlayHints(document, range) {
        const folder = vscode.workspace.getWorkspaceFolder(document.uri);
        if (!folder) return [];
        const installed = installedPackages(folder);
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
      provideHover(document, position) {
        const folder = vscode.workspace.getWorkspaceFolder(document.uri);
        if (!folder) return undefined;
        const isToml = document.uri.path.endsWith('.toml');
        const dep = dependencyRefs(document.getText(), isToml).find((d) => d.line === position.line);
        if (!dep) return undefined;
        const ver = installedPackages(folder).get(dep.normalized);
        if (!ver) return undefined;
        return new vscode.Hover(new vscode.MarkdownString(`**${dep.name}**: ${vscode.l10n.t('installed version `{0}`', ver)}`));
      },
    }),
  ];
}
