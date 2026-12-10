import { describe, expect, it } from 'vitest';
import { discoverInterpreterCandidates, parsePythonVersionOutput } from './interpreters';

describe('interpreter discovery', () => {
  it('prefers workspace venv, then non-WindowsApps PATH, then WindowsApps, then AppData, then bare fallbacks on Windows', () => {
    const existing = new Set([
      'C:\\proj\\.venv\\Scripts\\python.exe',
      'C:\\Users\\me\\AppData\\Local\\Microsoft\\WindowsApps\\python.exe',
      'C:\\Users\\me\\AppData\\Local\\Python\\bin\\python.exe',
      'C:\\Users\\me\\AppData\\Local\\Programs\\Python\\Python313\\python.exe',
      'C:\\Windows\\py.exe',
    ].map((p) => p.toLowerCase()));

    const list = discoverInterpreterCandidates({
      workspaceDir: 'C:\\proj',
      workspaceName: 'proj',
      platform: 'win32',
      env: {
        PATH: 'C:\\Users\\me\\AppData\\Local\\Microsoft\\WindowsApps;C:\\Users\\me\\AppData\\Local\\Python\\bin;C:\\Windows',
        LOCALAPPDATA: 'C:\\Users\\me\\AppData\\Local',
      },
      exists: (p) => existing.has(p.toLowerCase()),
      readDir: () => ['Python313', 'Python311'],
    });

    const exes = list.map((c) => c.executable);
    // 1. Workspace .venv first
    expect(exes[0].toLowerCase()).toContain('.venv');
    // 2. Non-WindowsApps PATH before WindowsApps Store stub
    const realPathIdx = exes.findIndex((p) => p.toLowerCase().includes('python\\bin\\python.exe'));
    const storeIdx = exes.findIndex((p) => p.toLowerCase().includes('windowsapps\\python.exe'));
    expect(realPathIdx).toBeGreaterThan(0);
    expect(storeIdx).toBeGreaterThan(realPathIdx);
    // 3. py.exe and AppData installs included, plus bare fallbacks
    expect(exes.some((p) => p.toLowerCase().endsWith('py.exe'))).toBe(true);
    expect(exes.some((p) => p.toLowerCase().includes('python313'))).toBe(true);
    expect(exes).toContain('python');
  });

  it('falls back cleanly to PATH when no workspace venv exists', () => {
    const existing = new Set(['/usr/local/bin/python3']);
    const list = discoverInterpreterCandidates({
      workspaceDir: '/work/app',
      workspaceName: 'app',
      platform: 'linux',
      env: { PATH: '/usr/local/bin:/usr/bin' },
      exists: (p) => existing.has(p),
    });
    expect(list[0].executable).toBe('/usr/local/bin/python3');
    expect(list.map((c) => c.executable)).toContain('python3');
    expect(list.map((c) => c.executable)).toContain('python');
  });

  it('parses stable and prerelease Python version strings', () => {
    expect(parsePythonVersionOutput('Python 3.15.2\r\n')).toBe('3.15.2');
    expect(parsePythonVersionOutput('Python 3.15.0rc1\n')).toBe('3.15.0rc1');
    expect(parsePythonVersionOutput('Python was not found; run without arguments to install from the Microsoft Store')).toBeUndefined();
  });
});
