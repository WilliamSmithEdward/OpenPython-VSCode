/**
 * Pure Python interpreter candidate discovery (no `vscode` dependency).
 * Priority: workspace virtualenvs (.venv, venv, env) -> active VIRTUAL_ENV /
 * CONDA_PREFIX -> PATH entries (non-WindowsApps before WindowsApps on Windows)
 * -> common Windows install locations -> bare command fallbacks.
 */
import { existsSync, readdirSync } from 'node:fs';
import { posix, win32 } from 'node:path';

export interface InterpreterCandidate {
  label: string;
  executable: string;
}

export interface DiscoverOptions {
  workspaceDir?: string;
  workspaceName?: string;
  env?: Record<string, string | undefined>;
  platform?: NodeJS.Platform;
  exists?: (p: string) => boolean;
  readDir?: (p: string) => string[];
}

export function parsePythonVersionOutput(output: string): string | undefined {
  return /Python (\d+\.\d+\.\d+[a-zA-Z0-9.+_-]*)/.exec(output)?.[1];
}

function isWindowsAppsDir(dir: string): boolean {
  return /[\\/]microsoft[\\/]windowsapps[\\/]?$/i.test(dir);
}

export function discoverInterpreterCandidates(opts: DiscoverOptions = {}): InterpreterCandidate[] {
  const platform = opts.platform ?? process.platform;
  const isWin = platform === 'win32';
  const join = isWin ? win32.join : posix.join;
  const env = opts.env ?? process.env;
  const exists = opts.exists ?? existsSync;
  const readDir = opts.readDir ?? ((p: string): string[] => {
    try {
      return readdirSync(p);
    } catch {
      return [];
    }
  });

  const found: InterpreterCandidate[] = [];
  const seen = new Set<string>();
  const add = (label: string, executable: string): void => {
    const key = isWin ? executable.toLowerCase() : executable;
    if (seen.has(key)) {
      return;
    }
    seen.add(key);
    found.push({ label, executable });
  };

  // 1. Workspace virtual environments (.venv, venv, env).
  if (opts.workspaceDir) {
    const binDir = isWin ? 'Scripts' : 'bin';
    const names = isWin ? ['python.exe'] : ['python', 'python3'];
    for (const venv of ['.venv', 'venv', 'env']) {
      for (const exe of names) {
        const candidate = join(opts.workspaceDir, venv, binDir, exe);
        if (exists(candidate)) {
          add(opts.workspaceName ? `${venv} (${opts.workspaceName})` : venv, candidate);
          break;
        }
      }
    }
  }

  // 2. Active virtual / Conda environment from process environment.
  for (const [envVar, tag] of [['VIRTUAL_ENV', 'VIRTUAL_ENV'], ['CONDA_PREFIX', 'conda']] as const) {
    const root = env[envVar]?.trim();
    if (!root) {
      continue;
    }
    const candidates = isWin
      ? [join(root, 'Scripts', 'python.exe'), join(root, 'python.exe')]
      : [join(root, 'bin', 'python'), join(root, 'bin', 'python3')];
    for (const candidate of candidates) {
      if (exists(candidate)) {
        add(`${tag} (env)`, candidate);
        break;
      }
    }
  }

  // 3. Explicit PATH scan (on Windows, prefer real installs over WindowsApps Store stubs).
  const rawPath = env.PATH ?? env.Path ?? '';
  const pathDirs = rawPath
    .split(isWin ? ';' : ':')
    .map((d) => d.trim().replace(/^"(.*)"$/, '$1'))
    .filter(Boolean);

  if (isWin) {
    const normalDirs = pathDirs.filter((d) => !isWindowsAppsDir(d));
    const storeDirs = pathDirs.filter((d) => isWindowsAppsDir(d));
    for (const dir of normalDirs) {
      for (const exe of ['python.exe', 'python3.exe']) {
        const candidate = join(dir, exe);
        if (exists(candidate)) {
          add(`${exe.replace(/\.exe$/i, '')} (PATH)`, candidate);
        }
      }
    }
    for (const dir of [...normalDirs, ...storeDirs]) {
      const pyLauncher = join(dir, 'py.exe');
      if (exists(pyLauncher)) {
        add('py (PATH)', pyLauncher);
      }
    }

    // 4. Common Windows user install locations (Python Install Manager and python.org installers).
    const localAppData = env.LOCALAPPDATA?.trim();
    if (localAppData) {
      const pyManagerExe = join(localAppData, 'Python', 'bin', 'python.exe');
      if (exists(pyManagerExe)) {
        add('python (AppData)', pyManagerExe);
      }
      const programsPy = join(localAppData, 'Programs', 'Python');
      const installs = readDir(programsPy)
        .filter((name) => /^Python\d+/i.test(name))
        .sort((a, b) => b.localeCompare(a, undefined, { numeric: true }));
      for (const dirName of installs) {
        const candidate = join(programsPy, dirName, 'python.exe');
        if (exists(candidate)) {
          add(`${dirName} (AppData)`, candidate);
        }
      }
    }
    // WindowsApps Store stubs last among explicit paths so real installs win.
    for (const dir of storeDirs) {
      for (const exe of ['python.exe', 'python3.exe']) {
        const candidate = join(dir, exe);
        if (exists(candidate)) {
          add(`${exe.replace(/\.exe$/i, '')} (WindowsApps)`, candidate);
        }
      }
    }
  } else {
    for (const dir of pathDirs) {
      for (const exe of ['python3', 'python']) {
        const candidate = join(dir, exe);
        if (exists(candidate)) {
          add(`${exe} (PATH)`, candidate);
        }
      }
    }
    const extraDirs: [string, string][] = [];
    if (platform === 'darwin') {
      extraDirs.push(['/opt/homebrew/bin', 'Homebrew'], ['/usr/local/bin', 'usr/local']);
    }
    const home = env.HOME?.trim();
    if (home) {
      extraDirs.push([join(home, '.pyenv', 'shims'), 'pyenv']);
    }
    for (const [dir, label] of extraDirs) {
      for (const exe of ['python3', 'python']) {
        const candidate = join(dir, exe);
        if (exists(candidate)) {
          add(`${exe} (${label})`, candidate);
        }
      }
    }
  }

  // 5. Bare command fallbacks.
  if (isWin) {
    add('python (PATH)', 'python');
    add('python3 (PATH)', 'python3');
    add('py (PATH)', 'py');
  } else {
    add('python3 (PATH)', 'python3');
    add('python (PATH)', 'python');
  }

  return found;
}
