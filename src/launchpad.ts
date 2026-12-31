/**
 * Python environment discovery, status bar, and the data-driven OpenPython
 * Activity Bar Launchpad view + commands.
 */
import { execFile, type ChildProcess } from 'node:child_process';
import { dirname, isAbsolute, resolve } from 'node:path';
import * as vscode from 'vscode';
import { discoverInterpreterCandidates, parsePythonVersionOutput, type InterpreterCandidate } from './core/interpreters';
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

/** Cached verified working executable per workspace folder (or global key ''). */
const resolvedInterpreters = new Map<string, string>();
const activeProbeChildren = new Set<ChildProcess>();

/** Discovers candidate Python executables in the workspace (`.venv`, `venv`, `env`) and system PATH. */
export function discoverInterpreters(folder?: vscode.WorkspaceFolder): InterpreterCandidate[] {
  return discoverInterpreterCandidates({
    workspaceDir: folder?.uri.fsPath,
    workspaceName: folder?.name,
  });
}

function resolveConfiguredExecutable(configured: string, folder?: vscode.WorkspaceFolder): string {
  if (folder && !isAbsolute(configured) && (configured.includes('/') || configured.includes('\\'))) {
    return resolve(folder.uri.fsPath, configured);
  }
  return configured;
}

/** Resolves the active Python executable for `scope`. */
export function pythonExecutable(scope?: vscode.Uri): string {
  const folder = (scope && vscode.workspace.getWorkspaceFolder(scope)) ?? activeFolder();
  const configured = vscode.workspace.getConfiguration('openpython.python', scope).get<string>('executable', '').trim();
  if (configured) {
    return resolveConfiguredExecutable(configured, folder);
  }
  const cached = resolvedInterpreters.get(folder?.uri.fsPath ?? '');
  if (cached) {
    return cached;
  }
  const candidates = discoverInterpreters(folder);
  return candidates[0]?.executable ?? (process.platform === 'win32' ? 'python' : 'python3');
}

export function probePythonVersion(executable: string): Promise<string | undefined> {
  if (!vscode.workspace.isTrusted) {
    return Promise.resolve(undefined);
  }
  return new Promise((resolve) => {
    const child = execFile(executable, ['--version'], { timeout: 8000, windowsHide: true }, (error, stdout, stderr) => {
      activeProbeChildren.delete(child);
      const text = `${stdout}\n${stderr}`;
      resolve(error ? undefined : parsePythonVersionOutput(text));
    });
    activeProbeChildren.add(child);
  });
}

/** Probes configured or discovered interpreters in priority order (venv -> PATH -> fallback). */
async function resolveWorkingInterpreter(
  folder: vscode.WorkspaceFolder | undefined,
  log: vscode.LogOutputChannel,
  isCancelled: () => boolean,
): Promise<{ executable: string; version?: string }> {
  const scope = folder?.uri;
  const configuredRaw = vscode.workspace.getConfiguration('openpython.python', scope).get<string>('executable', '').trim();
  if (configuredRaw) {
    const configured = resolveConfiguredExecutable(configuredRaw, folder);
    const version = await probePythonVersion(configured);
    if (!version && !isCancelled()) {
      log.warn(`Configured Python executable did not respond to --version: ${configured}`);
    }
    return { executable: configured, version };
  }

  const candidates = discoverInterpreters(folder);
  for (const candidate of candidates) {
    if (isCancelled()) {
      return { executable: candidate.executable, version: undefined };
    }
    const version = await probePythonVersion(candidate.executable);
    if (isCancelled()) {
      return { executable: candidate.executable, version: undefined };
    }
    if (version) {
      resolvedInterpreters.set(folder?.uri.fsPath ?? '', candidate.executable);
      log.debug(`Selected Python ${version} at ${candidate.executable}`);
      return { executable: candidate.executable, version };
    }
  }
  resolvedInterpreters.delete(folder?.uri.fsPath ?? '');
  const fallback = candidates[0]?.executable ?? (process.platform === 'win32' ? 'python' : 'python3');
  if (!isCancelled()) {
    log.warn(`No working Python interpreter found (tried ${candidates.length} candidates)`);
  }
  return { executable: fallback, version: undefined };
}

function runTask(name: string, executable: string, args: string[], folder?: vscode.WorkspaceFolder, cwdOverride?: string): Thenable<vscode.TaskExecution> {
  const task = new vscode.Task(
    { type: 'openpython', task: name },
    folder ?? vscode.TaskScope.Workspace,
    name,
    'OpenPython',
    new vscode.ProcessExecution(executable, args, { cwd: cwdOverride ?? folder?.uri.fsPath }),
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
  let probeSeq = 0;
  let probedOnce = false;

  const hasPythonContext = (): boolean =>
    workspace.indexStats().files > 0
    || vscode.workspace.textDocuments.some((d) => d.languageId === 'python')
    || vscode.window.activeTextEditor?.document.languageId === 'python';

  /** Synchronously updates the status bar and Launchpad tree without spawning Python. */
  const renderStatusBar = (): void => {
    if (!hasPythonContext()) {
      statusBar.hide();
      void vscode.commands.executeCommand('setContext', 'openpython.pythonFound', false);
      changed.fire();
      return;
    }
    if (!vscode.workspace.isTrusted) {
      const label = vscode.l10n.t('Python (untrusted)');
      statusBar.text = `$(shield) ${label}`;
      statusBar.tooltip = new vscode.MarkdownString(
        `**OpenPython**: ${label}\n\n`
        + `${vscode.l10n.t('Trust this workspace to detect and run Python.')}`,
      );
      statusBar.show();
      void vscode.commands.executeCommand('setContext', 'openpython.pythonFound', false);
      changed.fire();
      return;
    }
    const formatIndexHover = (stats: ReturnType<Workspace['indexStats']>): string => {
      const lines = [vscode.l10n.t('Workspace: {0} files, {1} symbols', stats.files, stats.symbols)];
      if (stats.stubFiles > 0) {
        lines.push(vscode.l10n.t('Stdlib stubs: {0} files, {1} symbols', stats.stubFiles, stats.stubSymbols));
      }
      if (stats.siteFiles > 0) {
        lines.push(vscode.l10n.t('Site-packages: {0} files, {1} symbols', stats.siteFiles, stats.siteSymbols));
      }
      return lines.join('\n\n');
    };

    const label = detectedVersion ? `Python ${detectedVersion}` : vscode.l10n.t('Python not found');
    const icon = workspace.indexing ? '$(sync~spin)' : detectedVersion ? '$(symbol-misc)' : '$(warning)';
    const indexed = workspace.indexing
      ? vscode.l10n.t('Indexing workspace...')
      : formatIndexHover(workspace.indexStats());
    statusBar.text = `${icon} ${label}`;
    statusBar.tooltip = new vscode.MarkdownString(
      `**OpenPython**: ${label}\n\n`
      + `\`${activeExe}\`\n\n`
      + `${indexed}\n\n`
      + `_${vscode.l10n.t('Click to select Python interpreter')}_`,
    );
    statusBar.show();
    void vscode.commands.executeCommand('setContext', 'openpython.pythonFound', Boolean(detectedVersion));
    changed.fire();
  };

  let disposed = false;

  const refreshStatus = async (force = false): Promise<void> => {
    if (disposed) {
      return;
    }
    if (!force && !hasPythonContext()) {
      renderStatusBar();
      return;
    }
    probedOnce = true;
    const seq = ++probeSeq;
    const folder = activeFolder();
    try {
      if (!vscode.workspace.isTrusted) {
        activeExe = pythonExecutable(folder?.uri);
        detectedVersion = undefined;
        renderStatusBar();
        return;
      }
      renderStatusBar();
      const resolved = await resolveWorkingInterpreter(folder, log, () => disposed || seq !== probeSeq);
      if (disposed || seq !== probeSeq) {
        return;
      }
      activeExe = resolved.executable;
      detectedVersion = resolved.version;
      renderStatusBar();
    } catch (err) {
      log?.appendLine(`status refresh failed: ${err instanceof Error ? err.message : String(err)}`);
    }
  };

  void refreshStatus();

  const provider: vscode.TreeDataProvider<Row> = {
    onDidChangeTreeData: changed.event,
    getChildren(row) {
      if (!row) {
        if (!probedOnce) {
          void refreshStatus(true);
        }
        const statusRows: Row[] = [
          {
            status: !vscode.workspace.isTrusted
              ? vscode.l10n.t('Python (untrusted)')
              : detectedVersion
                ? `Python ${detectedVersion}`
                : vscode.l10n.t('Python not found'),
            detail: activeExe,
            icon: !vscode.workspace.isTrusted ? 'shield' : detectedVersion ? 'check' : 'warning',
            warn: vscode.workspace.isTrusted && !detectedVersion,
            tooltip: vscode.l10n.t('Click to select Python interpreter'),
            action: GROUPS[4].actions[0],
          },
          (() => {
            if (workspace.indexing) {
              return {
                status: vscode.l10n.t('Index'),
                detail: vscode.l10n.t('Indexing...'),
                icon: 'database',
              };
            }
            const stats = workspace.indexStats();
            const hoverLines = [vscode.l10n.t('Workspace: {0} files, {1} symbols', stats.files, stats.symbols)];
            if (stats.stubFiles > 0) {
              hoverLines.push(vscode.l10n.t('Stdlib stubs: {0} files, {1} symbols', stats.stubFiles, stats.stubSymbols));
            }
            if (stats.siteFiles > 0) {
              hoverLines.push(vscode.l10n.t('Site-packages: {0} files, {1} symbols', stats.siteFiles, stats.siteSymbols));
            }
            return {
              status: vscode.l10n.t('Index'),
              detail: vscode.l10n.t('{0} files, {1} symbols', stats.files, stats.symbols),
              tooltip: hoverLines.join('\n'),
              icon: 'database',
            };
          })(),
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
    await runTask(vscode.l10n.t('Run {0}', rel), exe, [folder ? rel : uri.fsPath], folder, folder ? undefined : dirname(uri.fsPath));
  };

  const startRepl = async (): Promise<void> => {
    if (!vscode.workspace.isTrusted) {
      return;
    }
    const folder = activeFolder();
    const exe = pythonExecutable(folder?.uri);
    const term = vscode.window.createTerminal({
      name: 'Python REPL',
      shellPath: exe,
      cwd: folder?.uri.fsPath,
    });
    term.show();
  };

  const selectInterpreter = async (): Promise<void> => {
    const folder = activeFolder();
    const currentExe = pythonExecutable(folder?.uri);
    const configuredExe = vscode.workspace.getConfiguration('openpython.python', folder?.uri).get<string>('executable', '').trim();
    const enterCustom = '$(folder-opened) ' + vscode.l10n.t('Enter interpreter path...');
    const resetAuto = '$(refresh) ' + vscode.l10n.t('Auto-detect interpreter');
    const picks: { label: string; description?: string; executable?: string; action?: 'custom' | 'reset' }[] = [
      ...discoverInterpreters(folder).map((item) => ({
        label: item.executable === currentExe ? `$(check) ${item.label}` : item.label,
        description: item.executable,
        executable: item.executable,
      })),
      ...(configuredExe ? [{ label: resetAuto, description: vscode.l10n.t('Clear manual override and auto-detect'), action: 'reset' as const }] : []),
      { label: enterCustom, description: vscode.l10n.t('Browse or enter a custom Python executable'), action: 'custom' as const },
    ];
    const chosen = await vscode.window.showQuickPick(picks, {
      title: vscode.l10n.t('Select Python Interpreter'),
      placeHolder: vscode.l10n.t('Choose a Python executable'),
    });
    if (!chosen) {
      return;
    }
    const updateExecutable = async (value: string | undefined): Promise<void> => {
      const cfg = vscode.workspace.getConfiguration('openpython.python', folder?.uri);
      const target = folder ? vscode.ConfigurationTarget.WorkspaceFolder : vscode.ConfigurationTarget.Global;
      try {
        await cfg.update('executable', value, target);
      } catch {
        if (folder) {
          await cfg.update('executable', value, vscode.ConfigurationTarget.Workspace);
        }
      }
    };
    if (chosen.action === 'reset') {
      resolvedInterpreters.clear();
      await updateExecutable(undefined);
      await refreshStatus();
      return;
    }
    let executable = chosen.executable;
    if (chosen.action === 'custom' || !executable) {
      const picked = await vscode.window.showOpenDialog({
        canSelectMany: false,
        openLabel: vscode.l10n.t('Select Python Interpreter'),
        filters: process.platform === 'win32' ? { Python: ['exe'] } : undefined,
      });
      executable = picked?.[0]?.fsPath;
      if (!executable) {
        return;
      }
    }
    resolvedInterpreters.clear();
    await updateExecutable(executable);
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
    const folder = vscode.workspace.getWorkspaceFolder(uri);
    const base = uri.path.split('/').pop() ?? '';
    const { isTest, candidates } = counterpartBaseName(base);
    const matches: vscode.Uri[] = [];
    for (const name of candidates) {
      const pattern = folder ? new vscode.RelativePattern(folder, `**/${name}`) : `**/${name}`;
      const found = await vscode.workspace.findFiles(pattern, '**/{node_modules,.venv,venv,env}/**', 10);
      matches.push(...found);
    }
    if (matches.length === 1) {
      const doc = await vscode.workspace.openTextDocument(matches[0]);
      await vscode.window.showTextDocument(doc);
      return;
    }
    if (matches.length > 1) {
      const picked = await vscode.window.showQuickPick(
        matches.map((u) => ({ label: vscode.workspace.asRelativePath(u, false), uri: u })),
        { title: vscode.l10n.t('Select counterpart file') },
      );
      if (picked) {
        const doc = await vscode.workspace.openTextDocument(picked.uri);
        await vscode.window.showTextDocument(doc);
      }
      return;
    }
    if (!isTest) {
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
    } else {
      void vscode.window.showInformationMessage(vscode.l10n.t('No source file found for {0}.', base));
    }
  };

  let lastFolderPath = activeFolder()?.uri.fsPath;

  return [
    {
      dispose: () => {
        disposed = true;
        for (const child of activeProbeChildren) {
          try {
            child.kill();
          } catch {
            // Ignore already-exited probe processes
          }
        }
        activeProbeChildren.clear();
        resolvedInterpreters.clear();
      },
    },
    changed,
    statusBar,
    vscode.window.registerTreeDataProvider('openpython.launchpad', provider),
    vscode.window.onDidChangeActiveTextEditor(() => {
      const nextFolder = activeFolder()?.uri.fsPath;
      if (nextFolder !== lastFolderPath) {
        lastFolderPath = nextFolder;
        void refreshStatus();
      } else if (!probedOnce && hasPythonContext()) {
        void refreshStatus();
      } else {
        renderStatusBar();
      }
    }),
    vscode.workspace.onDidOpenTextDocument((doc) => {
      if (doc.languageId === 'python') {
        if (!probedOnce) {
          void refreshStatus();
        } else {
          renderStatusBar();
        }
      }
    }),
    vscode.workspace.onDidCloseTextDocument((doc) => {
      if (doc.languageId === 'python') {
        renderStatusBar();
      }
    }),
    vscode.workspace.onDidGrantWorkspaceTrust(() => void refreshStatus()),
    vscode.workspace.onDidChangeWorkspaceFolders(() => {
      resolvedInterpreters.clear();
      lastFolderPath = activeFolder()?.uri.fsPath;
      void refreshStatus();
    }),
    vscode.tasks.onDidEndTaskProcess((e) => {
      if (e.execution.task.definition.type === 'openpython' && e.execution.task.definition.task === vscode.l10n.t('Create .venv') && e.exitCode === 0) {
        resolvedInterpreters.clear();
        void refreshStatus(true);
        void workspace.scan();
      }
    }),
    workspace.onDidChange(() => {
      if (!probedOnce && hasPythonContext()) {
        void refreshStatus();
      } else {
        renderStatusBar();
      }
    }),
    vscode.workspace.onDidChangeConfiguration((e) => {
      if (e.affectsConfiguration('openpython.python')) {
        resolvedInterpreters.clear();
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
