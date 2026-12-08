/**
 * Python environment discovery, status bar, and the data-driven OpenPython
 * Activity Bar Launchpad view + commands.
 */
import { execFile } from 'node:child_process';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import * as vscode from 'vscode';
import { counterpartBaseName, starterTestSource } from './core/pytest';
import { moduleNameFromPath } from './core/symbols';
import type { Workspace } from './workspace';

interface Action {
  label: string;
  tip: string;
  icon: string;
  command: string;
  args?: unknown[];
  onFile?: boolean;
}

export const GROUPS: { label: string; actions: Action[] }[] = [
  {
    label: 'Run',
    actions: [
      { label: 'Run Current File', tip: 'Runs the active Python file in the Terminal panel.', icon: 'play', command: 'openpython.runFile', onFile: true },
      { label: 'Start Python REPL', tip: 'Opens an interactive Python REPL in the Terminal panel.', icon: 'terminal', command: 'openpython.startRepl' },
    ],
  },
  {
    label: 'Debug',
    actions: [
      { label: 'Debug Current File', tip: 'Debugs the active Python file with the built-in zero-dependency step debugger.', icon: 'debug-alt', command: 'openpython.debugFile', onFile: true },
    ],
  },
  {
    label: 'Profile',
    actions: [
      { label: 'Profile Current File', tip: 'Profiles the active Python file with cProfile and shows hot lines in the editor.', icon: 'dashboard', command: 'openpython.profileFile', onFile: true },
      { label: 'Open Profile...', tip: 'Opens an OpenPython JSON profile in the Profile view.', icon: 'folder-opened', command: 'openpython.openProfile' },
    ],
  },
  {
    label: 'Test',
    actions: [
      { label: 'Run All Tests', tip: 'Runs all discovered pytest and unittest tests in the Testing view.', icon: 'run-all', command: 'testing.runAll' },
      { label: 'Go to Test', tip: 'Switches between a Python module and its test file, or offers to create one.', icon: 'go-to-file', command: 'openpython.goToTest', onFile: true },
      { label: 'Open Test Explorer', tip: 'Focuses the Testing view.', icon: 'beaker', command: 'workbench.view.testing.focus' },
    ],
  },
  {
    label: 'Environment',
    actions: [
      { label: 'Select Python Interpreter', tip: 'Choose a virtual environment or Python executable for this workspace.', icon: 'versions', command: 'openpython.selectInterpreter' },
      { label: 'Create Virtual Environment', tip: 'Creates a .venv virtual environment in the workspace folder.', icon: 'add', command: 'openpython.createVenv' },
    ],
  },
  {
    label: 'Workspace',
    actions: [
      { label: 'Analyse Workspace', tip: 'Runs configured project analyzers (Ruff, Mypy, Flake8) over the workspace.', icon: 'checklist', command: 'openpython.analyseWorkspace' },
      { label: 'Reindex Workspace', tip: 'Rebuilds the workspace and stdlib symbol index.', icon: 'refresh', command: 'openpython.reindex' },
      { label: 'Open Settings', tip: 'Opens the OpenPython Settings page.', icon: 'gear', command: 'openpython.openSettings' },
      { label: 'Show Log', tip: 'Shows the OpenPython output log.', icon: 'output', command: 'openpython.showLog' },
      { label: 'Get Started', tip: 'Opens the OpenPython walkthrough: interpreter, debugging, and tests.', icon: 'mortar-board', command: 'workbench.action.openWalkthrough', args: ['WilliamSmithE.openpython#openpython.start', false] },
    ],
  },
];

type Row =
  | { group: (typeof GROUPS)[number] }
  | { action: Action }
  | { status: string; detail: string; icon: string; tooltip?: string; warn?: boolean; action?: Action };

export function activeFolder(): vscode.WorkspaceFolder | undefined {
  const active = vscode.window.activeTextEditor?.document.uri;
  return (active && vscode.workspace.getWorkspaceFolder(active)) ?? vscode.workspace.workspaceFolders?.[0];
}

export function pythonFileOf(resource?: vscode.Uri): vscode.Uri | undefined {
  const doc = vscode.window.activeTextEditor?.document;
  const uri = resource ?? (doc?.languageId === 'python' ? doc.uri : undefined);
  return uri?.scheme === 'file' ? uri : undefined;
}

/** Discovers candidate Python executables in the workspace (`.venv`, `venv`) and system PATH. */
export function discoverInterpreters(folder?: vscode.WorkspaceFolder): { label: string; executable: string }[] {
  const found: { label: string; executable: string }[] = [];
  const isWin = process.platform === 'win32';
  const exeName = isWin ? 'python.exe' : 'python';

  if (folder) {
    for (const venv of ['.venv', 'venv', 'env']) {
      const candidate = join(folder.uri.fsPath, venv, isWin ? 'Scripts' : 'bin', exeName);
      if (existsSync(candidate)) {
        found.push({ label: `${venv} (${folder.name})`, executable: candidate });
      }
    }
  }
  found.push({ label: isWin ? 'python (PATH)' : 'python3 (PATH)', executable: isWin ? 'python' : 'python3' });
  if (!isWin) {
    found.push({ label: 'python (PATH)', executable: 'python' });
  }
  return found;
}

/** Resolves the active Python executable for `scope`. */
export function pythonExecutable(scope?: vscode.Uri): string {
  const configured = vscode.workspace.getConfiguration('openpython.python', scope).get<string>('executable', '').trim();
  if (configured) {
    return configured;
  }
  const folder = (scope && vscode.workspace.getWorkspaceFolder(scope)) ?? activeFolder();
  const candidates = discoverInterpreters(folder);
  return candidates[0]?.executable ?? (process.platform === 'win32' ? 'python' : 'python3');
}

export function probePythonVersion(executable: string): Promise<string | undefined> {
  if (!vscode.workspace.isTrusted) {
    return Promise.resolve(undefined);
  }
  return new Promise((resolve) => {
    execFile(executable, ['--version'], { timeout: 4000 }, (error, stdout, stderr) => {
      const text = `${stdout}\n${stderr}`;
      resolve(error ? undefined : /Python (\d+\.\d+\.\d+)/.exec(text)?.[1]);
    });
  });
}

function runTask(name: string, executable: string, args: string[], folder?: vscode.WorkspaceFolder): Thenable<vscode.TaskExecution> {
  const task = new vscode.Task(
    { type: 'openpython', task: name },
    folder ?? vscode.TaskScope.Workspace,
    name,
    'OpenPython',
    new vscode.ShellExecution(executable, args, { cwd: folder?.uri.fsPath }),
  );
  task.presentationOptions = { reveal: vscode.TaskRevealKind.Always, clear: true };
  return vscode.tasks.executeTask(task);
}

export function registerLaunchpad(workspace: Workspace, log: vscode.LogOutputChannel): vscode.Disposable[] {
  const changed = new vscode.EventEmitter<void>();
  let detectedVersion: string | undefined;
  let activeExe = pythonExecutable();

  const statusBar = vscode.window.createStatusBarItem(vscode.StatusBarAlignment.Left, 100);
  statusBar.command = 'openpython.selectInterpreter';

  const refreshStatus = async (): Promise<void> => {
    activeExe = pythonExecutable();
    detectedVersion = await probePythonVersion(activeExe);
    const label = detectedVersion ? `Python ${detectedVersion}` : vscode.l10n.t('Python not found');
    const icon = workspace.indexing ? '$(sync~spin)' : detectedVersion ? '$(symbol-misc)' : '$(warning)';
    const indexed = workspace.indexing
      ? vscode.l10n.t('Indexing workspace...')
      : vscode.l10n.t('{0} files, {1} symbols', workspace.index.files.size, workspace.index.symbolCount);
    statusBar.text = `${icon} ${label}`;
    const tip = new vscode.MarkdownString(
      `**OpenPython** — ${label}\n\n`
      + `\`${activeExe}\`\n\n`
      + `${indexed}\n\n`
      + `_${vscode.l10n.t('Click to select Python interpreter')}_`,
    );
    statusBar.tooltip = tip;
    statusBar.show();
    void vscode.commands.executeCommand('setContext', 'openpython.pythonFound', Boolean(detectedVersion));
    changed.fire();
  };

  void refreshStatus();

  const provider: vscode.TreeDataProvider<Row> = {
    onDidChangeTreeData: changed.event,
    getChildren(row) {
      if (!row) {
        const statusRows: Row[] = [
          {
            status: detectedVersion ? `Python ${detectedVersion}` : vscode.l10n.t('Python not found'),
            detail: activeExe,
            icon: detectedVersion ? 'check' : 'warning',
            warn: !detectedVersion,
            tooltip: vscode.l10n.t('Click to select Python interpreter'),
            action: GROUPS[4].actions[0],
          },
          {
            status: vscode.l10n.t('Index'),
            detail: workspace.indexing
              ? vscode.l10n.t('Indexing...')
              : vscode.l10n.t('{0} files, {1} symbols', workspace.index.files.size, workspace.index.symbolCount),
            icon: 'database',
          },
        ];
        return [...statusRows, ...GROUPS.map((group) => ({ group }))];
      }
      if ('group' in row) {
        return row.group.actions.map((action) => ({ action }));
      }
      return [];
    },
    getTreeItem(row) {
      if ('status' in row) {
        const item = new vscode.TreeItem(row.status, vscode.TreeItemCollapsibleState.None);
        item.description = row.detail;
        item.tooltip = row.tooltip ?? `${row.status}: ${row.detail}`;
        item.iconPath = new vscode.ThemeIcon(row.icon, row.warn ? new vscode.ThemeColor('problemsWarningIcon.foreground') : undefined);
        if (row.action) {
          item.command = { command: row.action.command, title: row.status, arguments: row.action.args };
        }
        return item;
      }
      if ('group' in row) {
        return new vscode.TreeItem(vscode.l10n.t(row.group.label), vscode.TreeItemCollapsibleState.Collapsed);
      }
      const label = vscode.l10n.t(row.action.label);
      const item = new vscode.TreeItem(label, vscode.TreeItemCollapsibleState.None);
      if (row.action.onFile) {
        const activePy = pythonFileOf();
        if (activePy) {
          item.description = activePy.path.split('/').pop();
        }
      }
      item.tooltip = vscode.l10n.t(row.action.tip);
      item.iconPath = new vscode.ThemeIcon(row.action.icon);
      item.command = { command: row.action.command, title: label, arguments: row.action.args };
      return item;
    },
  };

  const runFile = async (resource?: vscode.Uri): Promise<void> => {
    if (!vscode.workspace.isTrusted) {
      void vscode.window.showWarningMessage(vscode.l10n.t('Running Python is disabled in an untrusted workspace.'));
      return;
    }
    const uri = pythonFileOf(resource);
    if (!uri) {
      void vscode.window.showWarningMessage(vscode.l10n.t('Open a Python file to run it.'));
      return;
    }
    await vscode.workspace.textDocuments.find((d) => d.uri.toString() === uri.toString())?.save();
    const folder = vscode.workspace.getWorkspaceFolder(uri);
    const rel = vscode.workspace.asRelativePath(uri, false);
    const exe = pythonExecutable(uri);
    log.info(`Running ${rel} with ${exe}`);
    await runTask(vscode.l10n.t('Run {0}', rel), exe, [folder ? rel : uri.fsPath], folder);
  };

  const startRepl = async (): Promise<void> => {
    if (!vscode.workspace.isTrusted) {
      return;
    }
    const folder = activeFolder();
    await runTask('Python REPL', pythonExecutable(folder?.uri), [], folder);
  };

  const selectInterpreter = async (): Promise<void> => {
    const folder = activeFolder();
    const picks = discoverInterpreters(folder).map((item) => ({
      label: item.label,
      description: item.executable,
      executable: item.executable,
    }));
    const chosen = await vscode.window.showQuickPick(picks, {
      title: vscode.l10n.t('Select Python Interpreter'),
      placeHolder: vscode.l10n.t('Choose a Python executable'),
    });
    if (!chosen) {
      return;
    }
    await vscode.workspace.getConfiguration('openpython.python', folder?.uri).update(
      'executable',
      chosen.executable,
      folder ? vscode.ConfigurationTarget.WorkspaceFolder : vscode.ConfigurationTarget.Global,
    );
    await refreshStatus();
  };

  const createVenv = async (): Promise<void> => {
    if (!vscode.workspace.isTrusted) {
      return;
    }
    const folder = activeFolder();
    if (!folder) {
      void vscode.window.showWarningMessage(vscode.l10n.t('Open a folder to create a virtual environment.'));
      return;
    }
    await runTask(vscode.l10n.t('Create .venv'), pythonExecutable(folder.uri), ['-m', 'venv', '.venv'], folder);
  };

  const goToTest = async (resource?: vscode.Uri): Promise<void> => {
    const uri = pythonFileOf(resource);
    if (!uri) {
      return;
    }
    const base = uri.path.split('/').pop() ?? '';
    const { isTest, candidates } = counterpartBaseName(base);
    for (const name of candidates) {
      const matches = await vscode.workspace.findFiles(`**/${name}`, '**/node_modules/**', 10);
      if (matches.length > 0) {
        const doc = await vscode.workspace.openTextDocument(matches[0]);
        await vscode.window.showTextDocument(doc);
        return;
      }
    }
    if (!isTest) {
      const folder = vscode.workspace.getWorkspaceFolder(uri);
      if (!folder) return;
      const testFile = vscode.Uri.joinPath(folder.uri, 'tests', candidates[0]);
      const create = vscode.l10n.t('Create Test File');
      const choice = await vscode.window.showInformationMessage(
        vscode.l10n.t('No test file found for {0}. Create {1}?', base, vscode.workspace.asRelativePath(testFile, false)),
        create,
      );
      if (choice === create) {
        const modName = moduleNameFromPath(vscode.workspace.asRelativePath(uri, false));
        await vscode.workspace.fs.createDirectory(vscode.Uri.joinPath(folder.uri, 'tests'));
        await vscode.workspace.fs.writeFile(testFile, new TextEncoder().encode(starterTestSource(modName)));
        const doc = await vscode.workspace.openTextDocument(testFile);
        await vscode.window.showTextDocument(doc);
      }
    }
  };

  return [
    changed,
    statusBar,
    vscode.window.registerTreeDataProvider('openpython.launchpad', provider),
    vscode.window.onDidChangeActiveTextEditor(() => changed.fire()),
    workspace.onDidChange(() => void refreshStatus()),
    vscode.workspace.onDidChangeConfiguration((e) => {
      if (e.affectsConfiguration('openpython.python')) {
        void refreshStatus();
      }
    }),
    vscode.commands.registerCommand('openpython.runFile', runFile),
    vscode.commands.registerCommand('openpython.startRepl', startRepl),
    vscode.commands.registerCommand('openpython.selectInterpreter', selectInterpreter),
    vscode.commands.registerCommand('openpython.createVenv', createVenv),
    vscode.commands.registerCommand('openpython.goToTest', goToTest),
  ];
}
