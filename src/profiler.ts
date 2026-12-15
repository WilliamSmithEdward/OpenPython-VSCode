/**
 * Profile view for Python cProfile runs: shows costliest functions first,
 * navigates to source, and paints inline hot-line cost decorations in editors.
 */
import { spawn, type ChildProcess } from 'node:child_process';
import { mkdirSync, unlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import * as vscode from 'vscode';
import { formatDuration, parseProfileJson, PROFILE_SCRIPT, type Profile, type ProfiledFunction } from './core/profile';
import { pythonExecutable, pythonFileOf } from './launchpad';

const SHOWN = 300;
const HOT_SHARE = 0.1;

function sameFile(pyPath: string, uri: vscode.Uri): boolean {
  const own = uri.fsPath.replace(/\\/g, '/').toLowerCase();
  const theirs = pyPath.replace(/\\/g, '/').toLowerCase();
  if (theirs === own) {
    return true;
  }
  const rel = vscode.workspace.asRelativePath(uri, false).replace(/\\/g, '/').toLowerCase();
  if (!rel || rel === own) {
    return false;
  }
  const folder = vscode.workspace.getWorkspaceFolder(uri);
  const suffix = rel.includes('/') ? `/${rel}` : folder ? `/${folder.name.toLowerCase()}/${rel}` : '';
  return Boolean(suffix && theirs.endsWith(suffix));
}

export function registerProfiler(): { disposables: vscode.Disposable[]; shown: ReadonlyMap<string, string[]> } {
  const changed = new vscode.EventEmitter<void>();
  const shown = new Map<string, string[]>();

  const makeStyle = (hot: boolean): vscode.TextEditorDecorationType => vscode.window.createTextEditorDecorationType({
    after: {
      margin: '0 0 0 2em',
      color: new vscode.ThemeColor(hot ? 'charts.orange' : 'editorCodeLens.foreground'),
      fontWeight: hot ? 'bold' : undefined,
    },
    overviewRulerColor: hot ? new vscode.ThemeColor('charts.orange') : undefined,
    overviewRulerLane: vscode.OverviewRulerLane.Center,
    isWholeLine: true,
  });
  const cool = makeStyle(false);
  const hot = makeStyle(true);

  let profile: Profile | undefined;
  let order: 'inclusiveUs' | 'selfUs' = 'inclusiveUs';

  const share = (us: number): string => `${((us / (profile?.totalUs || 1)) * 100).toFixed(1)}%`;

  const summaryMd = (fn: ProfiledFunction): vscode.MarkdownString => new vscode.MarkdownString([
    `**${fn.name}**`,
    '',
    '| | |',
    '| --- | ---: |',
    `| ${vscode.l10n.t('With callees')} | ${formatDuration(fn.inclusiveUs)} (${share(fn.inclusiveUs)}) |`,
    `| ${vscode.l10n.t('Itself')} | ${formatDuration(fn.selfUs)} (${share(fn.selfUs)}) |`,
    `| ${vscode.l10n.t('Calls')} | ${fn.calls.toLocaleString('en-US')} |`,
    ...(fn.file ? ['', `${fn.file}${fn.line ? `:${fn.line}` : ''}`] : []),
  ].join('\n'));

  const mark = (editor: vscode.TextEditor): void => {
    const { document } = editor;
    const byLine = new Map<number, ProfiledFunction>();
    for (const fn of profile && document.languageId === 'python' ? profile.functions : []) {
      const line = (fn.line ?? 0) - 1;
      if (fn.file && line >= 0 && line < document.lineCount && sameFile(fn.file, document.uri)
        && fn.inclusiveUs > (byLine.get(line)?.inclusiveUs ?? -1)) {
        byLine.set(line, fn);
      }
    }
    const marks = [...byLine].sort(([a], [b]) => a - b).map(([line, fn]) => ({
      line,
      fn,
      hot: fn.inclusiveUs / (profile?.totalUs || 1) >= HOT_SHARE,
      text: `${formatDuration(fn.inclusiveUs)} (${share(fn.inclusiveUs)}), ${fn.calls}x`,
    }));
    const toDecos = (isHot: boolean): vscode.DecorationOptions[] => marks.filter((m) => m.hot === isHot).map((m) => ({
      range: new vscode.Range(m.line, 0, m.line, 0),
      hoverMessage: summaryMd(m.fn),
      renderOptions: { after: { contentText: m.text } },
    }));
    editor.setDecorations(hot, toDecos(true));
    editor.setDecorations(cool, toDecos(false));
    shown.set(document.uri.toString(), marks.map((m) => `${m.line + 1}: ${m.text}${m.hot ? ' hot' : ''}`));
  };

  const markAll = (): void => vscode.window.visibleTextEditors.forEach(mark);

  const loadProfile = async (uri: vscode.Uri): Promise<void> => {
    if (disposed) return;
    let bytes: Uint8Array;
    try {
      bytes = await vscode.workspace.fs.readFile(uri);
    } catch {
      if (!disposed) {
        void vscode.window.showWarningMessage(vscode.l10n.t('Could not read OpenPython profile.'));
      }
      return;
    }
    if (disposed) return;
    const parsed = parseProfileJson(new TextDecoder().decode(bytes));
    if (!parsed) {
      void vscode.window.showWarningMessage(vscode.l10n.t('Could not read OpenPython profile.'));
      return;
    }
    profile = parsed;
    void vscode.commands.executeCommand('setContext', 'openpython.profileOpen', true);
    void vscode.commands.executeCommand('setContext', 'openpython.profileOrder', order === 'selfUs' ? 'self' : 'inclusive');
    changed.fire();
    markAll();
  };

  type ProfileRow = { fn: ProfiledFunction } | { caller: { name: string; calls: number; inclusiveUs: number } };
  const provider: vscode.TreeDataProvider<ProfileRow> = {
    onDidChangeTreeData: changed.event,
    getChildren(row) {
      if (!profile) {
        return [];
      }
      if (!row) {
        return [...profile.functions].sort((a, b) => b[order] - a[order]).slice(0, SHOWN).map((fn) => ({ fn }));
      }
      if ('fn' in row && row.fn.callers?.length) {
        return [...row.fn.callers].sort((a, b) => b.inclusiveUs - a.inclusiveUs).map((caller) => ({ caller }));
      }
      return [];
    },
    getTreeItem(row) {
      if ('caller' in row) {
        const item = new vscode.TreeItem(row.caller.name, vscode.TreeItemCollapsibleState.None);
        item.description = `${formatDuration(row.caller.inclusiveUs)} · ${row.caller.calls}x`;
        item.iconPath = new vscode.ThemeIcon('call-incoming');
        return item;
      }
      const { fn } = row;
      const item = new vscode.TreeItem(
        fn.name,
        fn.callers?.length ? vscode.TreeItemCollapsibleState.Collapsed : vscode.TreeItemCollapsibleState.None,
      );
      item.description = `${formatDuration(fn[order])} (${share(fn[order])}) · ${fn.calls}x`;
      item.tooltip = summaryMd(fn);
      item.iconPath = new vscode.ThemeIcon('symbol-function');
      if (fn.file && fn.line) {
        item.command = {
          command: 'vscode.open',
          title: fn.name,
          arguments: [vscode.Uri.file(fn.file), { selection: new vscode.Range(fn.line - 1, 0, fn.line - 1, 0) }],
        };
      }
      return item;
    },
  };

  let disposed = false;
  const activeChildren = new Set<ChildProcess>();
  const activeTempFiles = new Set<string>();

  const profileFile = async (resource?: vscode.Uri): Promise<void> => {
    if (!vscode.workspace.isTrusted) {
      void vscode.window.showWarningMessage(vscode.l10n.t('Profiling Python is disabled in an untrusted workspace.'));
      return;
    }
    const uri = pythonFileOf(resource);
    if (!uri) {
      void vscode.window.showWarningMessage(vscode.l10n.t('Open a Python file to profile it.'));
      return;
    }
    await vscode.workspace.textDocuments.find((d) => d.uri.toString() === uri.toString())?.save();
    if (disposed) return;
    const outDir = join(tmpdir(), 'openpython-profiles');
    mkdirSync(outDir, { recursive: true });
    const outFile = join(outDir, `profile.${Date.now()}.json`);
    const exe = pythonExecutable(uri);
    const folder = vscode.workspace.getWorkspaceFolder(uri);

    await vscode.window.withProgress(
      {
        location: vscode.ProgressLocation.Notification,
        title: vscode.l10n.t('Profiling {0}...', vscode.workspace.asRelativePath(uri, false)),
        cancellable: true,
      },
      (_progress, token) => new Promise<void>((resolve) => {
        let child: ChildProcess;
        try {
          child = spawn(exe, ['-c', PROFILE_SCRIPT], {
            cwd: folder?.uri.fsPath ?? dirname(uri.fsPath),
            stdio: 'ignore',
            windowsHide: true,
            env: { ...process.env, OPENPYTHON_PROFILE_TARGET: uri.fsPath, OPENPYTHON_PROFILE_OUT: outFile },
          });
        } catch (err) {
          if (!disposed) {
            void vscode.window.showWarningMessage(vscode.l10n.t('Failed to start Python profiler: {0}', err instanceof Error ? err.message : String(err)));
          }
          resolve();
          return;
        }
        activeChildren.add(child);
        activeTempFiles.add(outFile);
        const cancel = token.onCancellationRequested(() => child.kill());
        let settled = false;
        const deleteOutFile = (): void => {
          activeTempFiles.delete(outFile);
          void Promise.resolve(vscode.workspace.fs.delete(vscode.Uri.file(outFile))).catch(() => undefined);
        };
        child.on('close', () => {
          if (settled) return;
          settled = true;
          activeChildren.delete(child);
          cancel.dispose();
          if (disposed || token.isCancellationRequested) {
            deleteOutFile();
            resolve();
            return;
          }
          const outUri = vscode.Uri.file(outFile);
          void loadProfile(outUri)
            .then(() => {
              if (!disposed) return vscode.commands.executeCommand('openpython.profile.focus');
              return undefined;
            })
            .then(() => undefined, () => undefined)
            .finally(() => {
              deleteOutFile();
              resolve();
            });
        });
        child.on('error', (err) => {
          if (settled) return;
          settled = true;
          activeChildren.delete(child);
          cancel.dispose();
          deleteOutFile();
          if (!disposed) {
            void vscode.window.showWarningMessage(vscode.l10n.t('Failed to start Python profiler: {0}', err.message));
          }
          resolve();
        });
      }),
    );
  };

  return {
    shown,
    disposables: [
      {
        dispose: () => {
          disposed = true;
          for (const child of activeChildren) {
            try {
              child.kill();
            } catch {
              // Ignore already-exited processes
            }
          }
          activeChildren.clear();
          for (const file of activeTempFiles) {
            try {
              unlinkSync(file);
            } catch {
              // Ignore already-deleted temp files
            }
          }
          activeTempFiles.clear();
        },
      },
      changed,
      cool,
      hot,
      vscode.window.registerTreeDataProvider('openpython.profile', provider),
      vscode.window.onDidChangeVisibleTextEditors(markAll),
      vscode.workspace.onDidCloseTextDocument((doc) => {
        shown.delete(doc.uri.toString());
      }),
      vscode.commands.registerCommand('openpython.profileFile', profileFile),
      vscode.commands.registerCommand('openpython.openProfile', async (uri?: vscode.Uri) => {
        const target = uri ?? (await vscode.window.showOpenDialog({ filters: { 'OpenPython Profile': ['json'] } }))?.[0];
        if (target) {
          await loadProfile(target);
        }
      }),
      vscode.commands.registerCommand('openpython.profile.sortBySelf', () => {
        order = 'selfUs';
        void vscode.commands.executeCommand('setContext', 'openpython.profileOrder', 'self');
        changed.fire();
      }),
      vscode.commands.registerCommand('openpython.profile.sortByInclusive', () => {
        order = 'inclusiveUs';
        void vscode.commands.executeCommand('setContext', 'openpython.profileOrder', 'inclusive');
        changed.fire();
      }),
      vscode.commands.registerCommand('openpython.profile.close', () => {
        profile = undefined;
        void vscode.commands.executeCommand('setContext', 'openpython.profileOpen', false);
        changed.fire();
        markAll();
      }),
    ],
  };
}
