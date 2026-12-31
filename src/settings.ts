/**
 * Best-in-class Settings webview page launched from the OpenPython Launchpad
 * sidebar and `openpython.openSettings` command.
 *
 * Driven from a single schema table (`SECTIONS`), styled natively with VS Code
 * theme CSS variables, protected by a nonce CSP, and kept in live two-way sync
 * with `vscode.workspace.getConfiguration()`.
 */
import { randomBytes } from 'node:crypto';
import * as vscode from 'vscode';
import { activeFolder } from './launchpad';

type ControlType = 'boolean' | 'string' | 'number' | 'enum' | 'stringArray' | 'severityMap';

const DIAGNOSTIC_CODES = [
  'unused-import',
  'unused-variable',
  'unreachable',
  'duplicate-key',
  'deprecated',
  'too-few-arguments',
  'too-many-arguments',
  'mutable-default',
] as const;

interface SettingItem {
  key: string;
  label: string;
  description: string;
  type: ControlType;
  defaultValue: unknown;
  options?: { value: string; label: string }[];
  placeholder?: string;
  min?: number;
}

interface Section {
  id: string;
  title: string;
  subtitle: string;
  items: SettingItem[];
}

export const SECTIONS: Section[] = [
  {
    id: 'python',
    title: 'Python',
    subtitle: 'Interpreter executable and target Python language version.',
    items: [
      {
        key: 'python.executable',
        label: 'Python Executable',
        description: 'Path to the Python interpreter (or container wrapper). Leave empty to auto-detect .venv or PATH.',
        type: 'string',
        defaultValue: '',
        placeholder: 'Auto-detect (.venv / PATH)',
      },
      {
        key: 'python.version',
        label: 'Target Python Version',
        description: 'Python major.minor version (e.g. 3.12) for syntax compatibility checks. Leave empty to read pyproject.toml or .python-version.',
        type: 'string',
        defaultValue: '',
        placeholder: 'Auto (pyproject.toml / .python-version)',
      },
    ],
  },
  {
    id: 'index',
    title: 'Indexing',
    subtitle: 'Control workspace scanning, virtual environment site-packages, and size limits.',
    items: [
      {
        key: 'index.sitePackages',
        label: 'Index Virtual Environment site-packages',
        description: 'Index .pyi stubs and .py modules from the active .venv/venv site-packages for third-party completion and navigation.',
        type: 'boolean',
        defaultValue: true,
      },
      {
        key: 'index.maxFileSize',
        label: 'Max Indexed File Size (bytes)',
        description: 'Files larger than this threshold are skipped during indexing.',
        type: 'number',
        defaultValue: 1000000,
        min: 1000,
      },
      {
        key: 'index.exclude',
        label: 'Excluded Glob Patterns',
        description: 'Directories and files excluded from the workspace symbol index.',
        type: 'stringArray',
        defaultValue: ['**/node_modules/**', '**/.git/**', '**/__pycache__/**', '**/.pytest_cache/**', '**/.mypy_cache/**', '**/.ruff_cache/**', '**/build/**', '**/dist/**'],
        placeholder: '**/generated/**',
      },
    ],
  },
  {
    id: 'problems',
    title: 'Problems & Analyzers',
    subtitle: 'Built-in diagnostics and project linters (Ruff, Mypy, Flake8).',
    items: [
      {
        key: 'diagnostics.enable',
        label: 'Enable Diagnostics',
        description: 'Report syntax, compile-time, version, and static analysis problems while typing.',
        type: 'boolean',
        defaultValue: true,
      },
      {
        key: 'diagnostics.scope',
        label: 'Diagnostics Scope',
        description: 'Check only open editors, or run background checks across every workspace Python file.',
        type: 'enum',
        defaultValue: 'open',
        options: [
          { value: 'open', label: 'Open Files' },
          { value: 'workspace', label: 'Whole Workspace' },
        ],
      },
      {
        key: 'diagnostics.problems',
        label: 'Static Analysis Checks',
        description: 'Report unused imports, unused locals, unreachable code, duplicate dict keys, arity mismatches, and mutable defaults.',
        type: 'boolean',
        defaultValue: true,
      },
      {
        key: 'diagnostics.exclude',
        label: 'Excluded from Diagnostics',
        description: 'Globs of files whose problems are not reported (declarations remain indexed).',
        type: 'stringArray',
        defaultValue: ['**/.venv/**', '**/venv/**', '**/site-packages/**'],
        placeholder: '**/migrations/**',
      },
      {
        key: 'diagnostics.severity',
        label: 'Diagnostic Rule Severities',
        description: 'Override the severity of individual static analysis checks, or turn a rule off.',
        type: 'severityMap',
        defaultValue: {},
      },
      {
        key: 'ruff.run',
        label: 'Ruff Analyzer',
        description: 'When to run the project Ruff linter.',
        type: 'enum',
        defaultValue: 'onSave',
        options: [{ value: 'onSave', label: 'On Save' }, { value: 'never', label: 'Manual Only' }],
      },
      {
        key: 'ruff.command',
        label: 'Ruff Command Override',
        description: 'Custom command for Ruff (leave empty to auto-detect in .venv).',
        type: 'string',
        defaultValue: '',
        placeholder: 'Auto-detect',
      },
      {
        key: 'mypy.run',
        label: 'Mypy Type Checker',
        description: 'When to run the project Mypy type checker.',
        type: 'enum',
        defaultValue: 'onSave',
        options: [{ value: 'onSave', label: 'On Save' }, { value: 'never', label: 'Manual Only' }],
      },
      {
        key: 'mypy.command',
        label: 'Mypy Command Override',
        description: 'Custom command for Mypy (leave empty to auto-detect in .venv).',
        type: 'string',
        defaultValue: '',
        placeholder: 'Auto-detect',
      },
      {
        key: 'flake8.run',
        label: 'Flake8 Linter',
        description: 'When to run the project Flake8 linter.',
        type: 'enum',
        defaultValue: 'onSave',
        options: [{ value: 'onSave', label: 'On Save' }, { value: 'never', label: 'Manual Only' }],
      },
      {
        key: 'flake8.command',
        label: 'Flake8 Command Override',
        description: 'Custom command for Flake8 (leave empty to auto-detect in .venv).',
        type: 'string',
        defaultValue: '',
        placeholder: 'Auto-detect',
      },
    ],
  },
  {
    id: 'formatting',
    title: 'Formatting & Refactoring',
    subtitle: 'Whitespace formatter engine, paste imports, and module move refactoring.',
    items: [
      {
        key: 'format.engine',
        label: 'Formatter Engine',
        description: 'Choose the built-in token-verified PEP 8 formatter, Ruff format, or Black.',
        type: 'enum',
        defaultValue: 'openpython',
        options: [
          { value: 'openpython', label: 'OpenPython (Built-in)' },
          { value: 'ruff', label: 'Ruff Format' },
          { value: 'black', label: 'Black' },
        ],
      },
      {
        key: 'black.command',
        label: 'Black Command Override',
        description: 'Custom command for Black (leave empty to auto-detect in .venv).',
        type: 'string',
        defaultValue: '',
        placeholder: 'Auto-detect',
      },
      {
        key: 'paste.addImports',
        label: 'Paste with Imports',
        description: 'Automatically add missing import lines when pasting code copied from another Python file.',
        type: 'boolean',
        defaultValue: true,
      },
      {
        key: 'files.updateImports',
        label: 'Update Imports on File Move / Rename',
        description: 'Automatically update workspace imports when a Python module is moved or renamed in Explorer.',
        type: 'enum',
        defaultValue: 'prompt',
        options: [
          { value: 'prompt', label: 'Ask First' },
          { value: 'always', label: 'Always' },
          { value: 'never', label: 'Never' },
        ],
      },
    ],
  },
  {
    id: 'hints',
    title: 'Code Lens & Inlay Hints',
    subtitle: 'Inline parameter names, inferred types, CodeLens counts, and TODO highlights.',
    items: [
      {
        key: 'inlayHints.parameterNames',
        label: 'Parameter Name Inlay Hints',
        description: 'Show parameter names before call arguments (double-click to insert keyword argument).',
        type: 'enum',
        defaultValue: 'literals',
        options: [
          { value: 'none', label: 'Off' },
          { value: 'literals', label: 'Literals Only' },
          { value: 'all', label: 'All Arguments' },
        ],
      },
      {
        key: 'inlayHints.variableTypes',
        label: 'Inferred Variable Type Hints',
        description: 'Show inferred types next to unannotated local variable assignments.',
        type: 'boolean',
        defaultValue: false,
      },
      {
        key: 'inlayHints.returnTypes',
        label: 'Inferred Return Type Hints',
        description: 'Show inferred return types on unannotated functions (double-click to insert).',
        type: 'boolean',
        defaultValue: false,
      },
      {
        key: 'codeLens.references',
        label: 'Reference Count CodeLens',
        description: 'Show reference counts above classes, functions, and methods.',
        type: 'boolean',
        defaultValue: true,
      },
      {
        key: 'codeLens.implementations',
        label: 'Implementation Count CodeLens',
        description: 'Show subclass and override counts above classes and methods.',
        type: 'boolean',
        defaultValue: true,
      },
      {
        key: 'codeLens.overrides',
        label: 'Overrides CodeLens',
        description: 'Show the base method that an overriding method replaces.',
        type: 'boolean',
        defaultValue: true,
      },
      {
        key: 'todo.keywords',
        label: 'TODO Highlight Keywords',
        description: 'Uppercase comment markers highlighted in the editor and overview ruler.',
        type: 'stringArray',
        defaultValue: ['TODO', 'FIXME', 'HACK', 'XXX', 'BUG'],
        placeholder: 'NOTE',
      },
    ],
  },
  {
    id: 'testing',
    title: 'Testing',
    subtitle: 'Configure pytest and unittest execution.',
    items: [
      {
        key: 'pytest.command',
        label: 'Pytest Command Override',
        description: 'Custom command to run pytest (e.g. docker compose exec -T app pytest). Leave empty to use the active Python interpreter.',
        type: 'string',
        defaultValue: '',
        placeholder: 'Auto (active Python -m pytest)',
      },
    ],
  },
  {
    id: 'mcp',
    title: 'MCP Server',
    subtitle: 'Expose live Python language intelligence to AI agents over Model Context Protocol (Streamable HTTP).',
    items: [
      {
        key: 'mcp.enable',
        label: 'Enable Built-In MCP Server',
        description: 'Register OpenPython as a local Streamable HTTP MCP server in VS Code so AI agents can query symbols, types, references, hierarchies, diagnostics, tests, formatting, renames, code actions, import rewrites, and prompts directly from the live index.',
        type: 'boolean',
        defaultValue: true,
      },
    ],
  },
];

function readState(scope: 'workspace' | 'user', folder?: vscode.WorkspaceFolder): { values: Record<string, unknown>; modified: Record<string, boolean> } {
  const targetFolder = scope === 'workspace' ? (folder ?? activeFolder()) : undefined;
  const cfg = vscode.workspace.getConfiguration('openpython', targetFolder?.uri);
  const values: Record<string, unknown> = {};
  const modified: Record<string, boolean> = {};
  for (const sec of SECTIONS) {
    for (const item of sec.items) {
      const inspected = cfg.inspect(item.key);
      const val = scope === 'workspace'
        ? (inspected?.workspaceFolderValue ?? inspected?.workspaceValue ?? inspected?.globalValue ?? item.defaultValue)
        : (inspected?.globalValue ?? item.defaultValue);
      values[item.key] = val;
      modified[item.key] = scope === 'workspace'
        ? (inspected?.workspaceFolderValue !== undefined || inspected?.workspaceValue !== undefined)
        : (inspected?.globalValue !== undefined);
    }
  }
  return { values, modified };
}

function buildHtml(nonce: string, hasWorkspace: boolean): string {
  const sectionsJson = JSON.stringify(SECTIONS).replace(/</g, '\\u003c');
  const codesJson = JSON.stringify(DIAGNOSTIC_CODES);
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'nonce-${nonce}'; script-src 'nonce-${nonce}';" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>OpenPython Settings</title>
  <style nonce="${nonce}">
    :root {
      --radius: 6px;
      --border: var(--vscode-panel-border, rgba(128,128,128,0.25));
      --surface: var(--vscode-sideBar-background, var(--vscode-editor-background));
      --card: var(--vscode-editorWidget-background, var(--vscode-editor-background));
      --muted: var(--vscode-descriptionForeground);
      --accent: var(--vscode-focusBorder, #3794ff);
    }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      padding: 0;
      color: var(--vscode-foreground);
      background: var(--vscode-editor-background);
      font-family: var(--vscode-font-family);
      font-size: var(--vscode-font-size, 13px);
      line-height: 1.5;
    }
    .topbar {
      position: sticky;
      top: 0;
      z-index: 10;
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 12px;
      padding: 14px 24px;
      background: var(--vscode-editor-background);
      border-bottom: 1px solid var(--border);
    }
    .brand {
      display: flex;
      align-items: center;
      gap: 8px;
      font-size: 16px;
      font-weight: 600;
      margin-right: auto;
    }
    .badge {
      font-size: 11px;
      font-weight: 500;
      padding: 2px 7px;
      border-radius: 999px;
      background: var(--vscode-badge-background);
      color: var(--vscode-badge-foreground);
    }
    .search-wrap {
      position: relative;
      flex: 1 1 240px;
      max-width: 380px;
    }
    .search-wrap input {
      width: 100%;
      padding: 6px 10px;
      border-radius: var(--radius);
      border: 1px solid var(--vscode-input-border, var(--border));
      background: var(--vscode-input-background);
      color: var(--vscode-input-foreground);
      outline: none;
    }
    .search-wrap input:focus { border-color: var(--accent); }
    .segmented {
      display: inline-flex;
      border: 1px solid var(--border);
      border-radius: var(--radius);
      overflow: hidden;
    }
    .segmented button {
      border: none;
      background: transparent;
      color: var(--vscode-foreground);
      padding: 5px 12px;
      cursor: pointer;
      font-size: 12px;
    }
    .segmented button.active {
      background: var(--vscode-button-background);
      color: var(--vscode-button-foreground);
    }
    .segmented button:disabled { opacity: 0.45; cursor: not-allowed; }
    .btn-ghost {
      border: 1px solid var(--border);
      background: transparent;
      color: var(--vscode-foreground);
      padding: 5px 10px;
      border-radius: var(--radius);
      cursor: pointer;
      font-size: 12px;
    }
    .btn-ghost:hover { background: var(--vscode-list-hoverBackground); }
    .layout {
      display: grid;
      grid-template-columns: 220px 1fr;
      min-height: calc(100vh - 58px);
    }
    @media (max-width: 720px) {
      .layout { grid-template-columns: 1fr; }
      .nav { display: flex; overflow-x: auto; border-right: none; border-bottom: 1px solid var(--border); }
    }
    .nav {
      padding: 16px 10px;
      border-right: 1px solid var(--border);
      background: var(--surface);
    }
    .nav-item {
      display: flex;
      align-items: center;
      justify-content: space-between;
      width: 100%;
      text-align: left;
      padding: 8px 12px;
      margin-bottom: 2px;
      border: none;
      border-radius: var(--radius);
      background: transparent;
      color: var(--vscode-foreground);
      cursor: pointer;
      font-size: 13px;
    }
    .nav-item:hover { background: var(--vscode-list-hoverBackground); }
    .nav-item.active {
      background: var(--vscode-list-activeSelectionBackground);
      color: var(--vscode-list-activeSelectionForeground);
      font-weight: 600;
    }
    .dot {
      width: 7px;
      height: 7px;
      border-radius: 50%;
      background: var(--accent);
      display: inline-block;
    }
    .content {
      padding: 20px 28px 64px;
      max-width: 860px;
    }
    .section { margin-bottom: 32px; }
    .section-header {
      margin-bottom: 14px;
      padding-bottom: 8px;
      border-bottom: 1px solid var(--border);
    }
    .section-header h2 { margin: 0 0 2px; font-size: 15px; font-weight: 600; }
    .section-header p { margin: 0; color: var(--muted); font-size: 12px; }
    .setting {
      position: relative;
      display: grid;
      grid-template-columns: 1fr auto;
      gap: 8px 20px;
      align-items: start;
      padding: 14px 16px;
      margin-bottom: 10px;
      border-radius: var(--radius);
      border: 1px solid var(--border);
      background: var(--card);
    }
    .setting.modified { border-left: 3px solid var(--accent); }
    .setting-title { font-weight: 600; display: flex; align-items: center; gap: 8px; }
    .setting-key {
      font-family: var(--vscode-editor-font-family, monospace);
      font-size: 11px;
      color: var(--muted);
      font-weight: 400;
      cursor: pointer;
      padding: 1px 5px;
      border-radius: 4px;
    }
    .setting-key:hover { background: var(--vscode-list-hoverBackground); color: var(--vscode-foreground); }
    .setting-desc { margin-top: 3px; color: var(--muted); font-size: 12px; }
    .control { display: flex; align-items: center; gap: 8px; }
    .text-input, .select-input {
      min-width: 220px;
      padding: 5px 9px;
      border-radius: var(--radius);
      border: 1px solid var(--vscode-input-border, var(--border));
      background: var(--vscode-input-background);
      color: var(--vscode-input-foreground);
      font-family: inherit;
      font-size: 12px;
      outline: none;
    }
    .text-input:focus, .select-input:focus { border-color: var(--accent); }
    .switch {
      position: relative;
      display: inline-block;
      width: 36px;
      height: 20px;
    }
    .switch input { opacity: 0; width: 0; height: 0; }
    .slider {
      position: absolute;
      inset: 0;
      cursor: pointer;
      border-radius: 999px;
      background: var(--vscode-input-border, rgba(128,128,128,0.45));
      transition: background 0.15s ease;
    }
    .slider::before {
      content: "";
      position: absolute;
      width: 14px;
      height: 14px;
      left: 3px;
      top: 3px;
      border-radius: 50%;
      background: #fff;
      transition: transform 0.15s ease;
    }
    .switch input:checked + .slider { background: var(--vscode-button-background); }
    .switch input:checked + .slider::before { transform: translateX(16px); }
    .switch input:focus-visible + .slider { outline: 2px solid var(--accent); outline-offset: 2px; }
    .btn-ghost.active { background: var(--vscode-button-background); color: var(--vscode-button-foreground); border-color: transparent; }
    .chips-area { grid-column: 1 / -1; margin-top: 6px; }
    .chips { display: flex; flex-wrap: wrap; gap: 6px; margin-bottom: 8px; }
    .chip {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      padding: 3px 8px;
      border-radius: 999px;
      font-size: 11px;
      font-family: var(--vscode-editor-font-family, monospace);
      background: var(--vscode-badge-background);
      color: var(--vscode-badge-foreground);
    }
    .chip button {
      border: none;
      background: transparent;
      color: inherit;
      cursor: pointer;
      padding: 0;
      font-size: 13px;
      line-height: 1;
    }
    .chip-add { display: flex; gap: 6px; }
    .sev-grid { grid-column: 1 / -1; display: grid; grid-template-columns: repeat(auto-fill, minmax(260px, 1fr)); gap: 8px; margin-top: 6px; }
    .sev-row { display: flex; align-items: center; justify-content: space-between; gap: 8px; padding: 6px 10px; border-radius: var(--radius); border: 1px solid var(--border); background: var(--surface); }
    .sev-row code { font-family: var(--vscode-editor-font-family, monospace); font-size: 11px; }
    .sev-row select { min-width: 110px; padding: 3px 6px; border-radius: 4px; border: 1px solid var(--vscode-input-border, var(--border)); background: var(--vscode-input-background); color: var(--vscode-input-foreground); font-size: 11px; }
    .reset-btn {
      border: none;
      background: transparent;
      color: var(--muted);
      cursor: pointer;
      font-size: 11px;
      padding: 3px 6px;
      border-radius: 4px;
    }
    .reset-btn:hover { color: var(--vscode-foreground); background: var(--vscode-list-hoverBackground); }
    .toast {
      position: fixed;
      right: 20px;
      bottom: 18px;
      padding: 7px 14px;
      border-radius: var(--radius);
      background: var(--vscode-button-background);
      color: var(--vscode-button-foreground);
      font-size: 12px;
      opacity: 0;
      transform: translateY(6px);
      transition: opacity 0.18s ease, transform 0.18s ease;
      pointer-events: none;
    }
    .toast.show { opacity: 1; transform: translateY(0); }
    .empty { color: var(--muted); padding: 32px 0; text-align: center; }
  </style>
</head>
<body>
  <header class="topbar">
    <div class="brand">
      <span>OpenPython Settings</span>
      <span class="badge" id="matchBadge">All</span>
    </div>
    <div class="search-wrap">
      <input id="search" type="search" placeholder="Search settings (press / to focus)..." />
    </div>
    <button class="btn-ghost" id="modifiedOnly">Modified (0)</button>
    <div class="segmented" role="group" aria-label="Settings scope">
      <button id="scopeWorkspace" class="${hasWorkspace ? 'active' : ''}" ${hasWorkspace ? '' : 'disabled'}>Workspace</button>
      <button id="scopeUser" class="${hasWorkspace ? '' : 'active'}">User</button>
    </div>
    <button class="btn-ghost" id="openJson">Open settings.json</button>
  </header>

  <div class="layout">
    <nav class="nav" id="nav"></nav>
    <main class="content" id="content"></main>
  </div>
  <div class="toast" id="toast">Saved</div>

  <script nonce="${nonce}">
    const vscode = acquireVsCodeApi();
    const SECTIONS = ${sectionsJson};
    const DIAGNOSTIC_CODES = ${codesJson};
    let scope = ${hasWorkspace ? "'workspace'" : "'user'"};
    let activeSection = 'all';
    let query = '';
    let modifiedOnly = false;
    let state = { values: {}, modified: {} };
    let toastTimer;

    function showToast(text) {
      const el = document.getElementById('toast');
      el.textContent = text;
      el.classList.add('show');
      clearTimeout(toastTimer);
      toastTimer = setTimeout(() => el.classList.remove('show'), 1200);
    }

    const inputTimers = new Map();

    function updateSetting(key, value) {
      state.values[key] = value;
      vscode.postMessage({ type: 'update', scope, key, value });
      showToast('Saved');
    }

    function resetSetting(key) {
      clearTimeout(inputTimers.get(key));
      inputTimers.delete(key);
      vscode.postMessage({ type: 'reset', scope, key });
      showToast('Reset to default');
    }

    function renderNav() {
      const nav = document.getElementById('nav');
      nav.innerHTML = '';
      const addBtn = (id, label, hasMod) => {
        const btn = document.createElement('button');
        btn.className = 'nav-item' + (activeSection === id ? ' active' : '');
        btn.innerHTML = '<span>' + label + '</span>' + (hasMod ? '<span class="dot" title="Modified"></span>' : '');
        btn.onclick = () => { activeSection = id; window.scrollTo({ top: 0, behavior: 'instant' }); render(); };
        nav.appendChild(btn);
      };
      const anyMod = Object.values(state.modified).some(Boolean);
      addBtn('all', 'All Settings', anyMod);
      for (const sec of SECTIONS) {
        const secMod = sec.items.some((i) => state.modified[i.key]);
        addBtn(sec.id, sec.title, secMod);
      }
    }

    function render() {
      renderNav();
      const modTotal = Object.values(state.modified).filter(Boolean).length;
      const modBtn = document.getElementById('modifiedOnly');
      modBtn.textContent = 'Modified (' + modTotal + ')';
      modBtn.classList.toggle('active', modifiedOnly);

      const content = document.getElementById('content');
      content.innerHTML = '';
      const q = query.trim().toLowerCase();
      let shownCount = 0;

      for (const sec of SECTIONS) {
        if (!q && !modifiedOnly && activeSection !== 'all' && activeSection !== sec.id) continue;
        const items = sec.items.filter((item) => {
          if (modifiedOnly && !state.modified[item.key]) return false;
          if (!q) return true;
          return item.label.toLowerCase().includes(q)
            || item.key.toLowerCase().includes(q)
            || item.description.toLowerCase().includes(q)
            || sec.title.toLowerCase().includes(q);
        });
        if (items.length === 0) continue;

        const secEl = document.createElement('section');
        secEl.className = 'section';
        secEl.innerHTML = '<div class="section-header"><h2>' + sec.title + '</h2><p>' + sec.subtitle + '</p></div>';

        for (const item of items) {
          shownCount++;
          const val = item.key in state.values ? state.values[item.key] : item.defaultValue;
          const isMod = Boolean(state.modified[item.key]);
          const card = document.createElement('div');
          card.className = 'setting' + (isMod ? ' modified' : '');

          const info = document.createElement('div');
          const titleDiv = document.createElement('div');
          titleDiv.className = 'setting-title';
          const lblSpan = document.createElement('span');
          lblSpan.textContent = item.label;
          const keySpan = document.createElement('span');
          keySpan.className = 'setting-key';
          keySpan.textContent = 'openpython.' + item.key;
          keySpan.title = 'Click to copy setting ID';
          keySpan.onclick = () => {
            vscode.postMessage({ type: 'copyKey', key: 'openpython.' + item.key });
            showToast('Copied openpython.' + item.key);
          };
          titleDiv.append(lblSpan, keySpan);
          const descDiv = document.createElement('div');
          descDiv.className = 'setting-desc';
          descDiv.textContent = item.description;
          info.append(titleDiv, descDiv);
          card.appendChild(info);

          const ctrl = document.createElement('div');
          ctrl.className = 'control';

          if (item.type === 'boolean') {
            const label = document.createElement('label');
            label.className = 'switch';
            const input = document.createElement('input');
            input.type = 'checkbox';
            input.checked = Boolean(val);
            input.onchange = () => updateSetting(item.key, input.checked);
            const slider = document.createElement('span');
            slider.className = 'slider';
            label.append(input, slider);
            ctrl.appendChild(label);
          } else if (item.type === 'enum') {
            const sel = document.createElement('select');
            sel.className = 'select-input';
            for (const opt of item.options || []) {
              const o = document.createElement('option');
              o.value = opt.value;
              o.textContent = opt.label;
              if (opt.value === val) o.selected = true;
              sel.appendChild(o);
            }
            sel.onchange = () => updateSetting(item.key, sel.value);
            ctrl.appendChild(sel);
          } else if (item.type === 'string' || item.type === 'number') {
            const input = document.createElement('input');
            input.className = 'text-input';
            input.dataset.settingKey = item.key;
            input.type = item.type === 'number' ? 'number' : 'text';
            if (item.min !== undefined) input.min = String(item.min);
            if (item.placeholder) input.placeholder = item.placeholder;
            input.value = val ?? '';
            input.oninput = () => {
              clearTimeout(inputTimers.get(item.key));
              const targetScope = scope;
              inputTimers.set(item.key, setTimeout(() => {
                inputTimers.delete(item.key);
                if (scope !== targetScope) return;
                if (item.type === 'number') {
                  const trimmedVal = input.value.trim();
                  if (trimmedVal === '') return;
                  const next = Number(trimmedVal);
                  if (Number.isNaN(next) || (item.min !== undefined && next < item.min)) return;
                  updateSetting(item.key, next);
                } else {
                  updateSetting(item.key, input.value);
                }
              }, 350));
            };
            ctrl.appendChild(input);
            if (item.key === 'python.executable') {
              const pickBtn = document.createElement('button');
              pickBtn.className = 'btn-ghost';
              pickBtn.textContent = 'Select...';
              pickBtn.title = 'Auto-detect or pick a Python interpreter';
              pickBtn.onclick = () => vscode.postMessage({ type: 'selectInterpreter' });
              ctrl.appendChild(pickBtn);
            }
          }

          if (isMod) {
            const rst = document.createElement('button');
            rst.className = 'reset-btn';
            rst.textContent = 'Reset';
            rst.onclick = () => resetSetting(item.key);
            ctrl.appendChild(rst);
          }
          card.appendChild(ctrl);

          if (item.type === 'severityMap') {
            const map = (val && typeof val === 'object' && !Array.isArray(val)) ? { ...val } : {};
            const grid = document.createElement('div');
            grid.className = 'sev-grid';
            const opts = [['', 'Default'], ['error', 'Error'], ['warning', 'Warning'], ['information', 'Information'], ['hint', 'Hint'], ['off', 'Off']];
            for (const code of DIAGNOSTIC_CODES) {
              const row = document.createElement('div');
              row.className = 'sev-row';
              const label = document.createElement('code');
              label.textContent = code;
              const sel = document.createElement('select');
              for (const [ov, ol] of opts) {
                const o = document.createElement('option');
                o.value = ov;
                o.textContent = ol;
                if ((map[code] || '') === ov) o.selected = true;
                sel.appendChild(o);
              }
              sel.onchange = () => {
                const cur = state.values[item.key];
                const next = (cur && typeof cur === 'object' && !Array.isArray(cur)) ? { ...cur } : {};
                if (sel.value) next[code] = sel.value;
                else delete next[code];
                updateSetting(item.key, next);
              };
              row.append(label, sel);
              grid.appendChild(row);
            }
            card.appendChild(grid);
          }

          if (item.type === 'stringArray') {
            const arr = Array.isArray(val) ? [...val] : [];
            const area = document.createElement('div');
            area.className = 'chips-area';
            const chips = document.createElement('div');
            chips.className = 'chips';
            arr.forEach((entry, idx) => {
              const chip = document.createElement('span');
              chip.className = 'chip';
              chip.textContent = entry;
              const del = document.createElement('button');
              del.textContent = '×';
              del.title = 'Remove';
              del.onclick = () => {
                const cur = Array.isArray(state.values[item.key]) ? state.values[item.key] : arr;
                const next = cur.filter((x) => x !== entry);
                updateSetting(item.key, next);
              };
              chip.appendChild(del);
              chips.appendChild(chip);
            });
            const addRow = document.createElement('div');
            addRow.className = 'chip-add';
            const addInput = document.createElement('input');
            addInput.className = 'text-input';
            addInput.placeholder = item.placeholder || 'Add item...';
            const addBtn = document.createElement('button');
            addBtn.className = 'btn-ghost';
            addBtn.textContent = 'Add';
            const commit = () => {
              const v = addInput.value.trim();
              const cur = Array.isArray(state.values[item.key]) ? state.values[item.key] : arr;
              if (!v || cur.includes(v)) return;
              updateSetting(item.key, [...cur, v]);
              addInput.value = '';
            };
            addBtn.onclick = commit;
            addInput.onkeydown = (e) => { if (e.key === 'Enter') commit(); };
            addRow.append(addInput, addBtn);
            area.append(chips, addRow);
            card.appendChild(area);
          }

          secEl.appendChild(card);
        }
        content.appendChild(secEl);
      }

      const badge = document.getElementById('matchBadge');
      badge.textContent = (q || modifiedOnly) ? shownCount + ' matching' : shownCount + ' settings';
      if (shownCount === 0) {
        const empty = document.createElement('div');
        empty.className = 'empty';
        empty.textContent = modifiedOnly && !q ? 'No modified settings in this scope.' : 'No settings match "' + query + '".';
        const clr = document.createElement('button');
        clr.className = 'btn-ghost';
        clr.style.marginLeft = '10px';
        clr.textContent = 'Clear filters';
        clr.onclick = () => {
          query = '';
          modifiedOnly = false;
          document.getElementById('search').value = '';
          render();
        };
        empty.appendChild(clr);
        content.appendChild(empty);
      }
    }

    document.getElementById('search').addEventListener('input', (e) => {
      query = e.target.value;
      render();
    });
    document.getElementById('modifiedOnly').addEventListener('click', () => {
      modifiedOnly = !modifiedOnly;
      render();
    });
    window.addEventListener('keydown', (e) => {
      const searchEl = document.getElementById('search');
      if (e.key === '/' && document.activeElement?.tagName !== 'INPUT' && document.activeElement?.tagName !== 'SELECT') {
        e.preventDefault();
        searchEl.focus();
      } else if (e.key === 'Escape' && (query || modifiedOnly)) {
        query = '';
        modifiedOnly = false;
        searchEl.value = '';
        render();
      }
    });
    const clearInputTimers = () => {
      inputTimers.forEach((t) => clearTimeout(t));
      inputTimers.clear();
    };
    document.getElementById('scopeWorkspace').addEventListener('click', () => {
      clearInputTimers();
      scope = 'workspace';
      document.getElementById('scopeWorkspace').classList.add('active');
      document.getElementById('scopeUser').classList.remove('active');
      vscode.postMessage({ type: 'load', scope });
    });
    document.getElementById('scopeUser').addEventListener('click', () => {
      clearInputTimers();
      scope = 'user';
      document.getElementById('scopeUser').classList.add('active');
      document.getElementById('scopeWorkspace').classList.remove('active');
      vscode.postMessage({ type: 'load', scope });
    });
    document.getElementById('openJson').addEventListener('click', () => {
      vscode.postMessage({ type: 'openJson', scope });
    });

    window.addEventListener('message', (event) => {
      if (event.data?.type === 'state') {
        const active = document.activeElement;
        const activeKey = active instanceof HTMLInputElement ? active.dataset.settingKey : undefined;
        const selStart = active instanceof HTMLInputElement ? active.selectionStart : null;
        const selEnd = active instanceof HTMLInputElement ? active.selectionEnd : null;
        const activeVal = active instanceof HTMLInputElement ? active.value : undefined;
        state = event.data.state;
        render();
        if (activeKey) {
          const restored = document.querySelector('input[data-setting-key="' + activeKey + '"]');
          if (restored instanceof HTMLInputElement) {
            if (activeVal !== undefined) restored.value = activeVal;
            restored.focus();
            if (selStart !== null && selEnd !== null && restored.type === 'text') {
              restored.setSelectionRange(selStart, selEnd);
            }
          }
        }
      }
    });

    vscode.postMessage({ type: 'load', scope });
  </script>
</body>
</html>`;
}

export function registerSettingsPage(): { disposables: vscode.Disposable[]; isOpen: () => boolean } {
  let panel: vscode.WebviewPanel | undefined;
  let targetFolder: vscode.WorkspaceFolder | undefined = activeFolder();
  let currentScope: 'workspace' | 'user' = targetFolder ? 'workspace' : 'user';

  const postState = (): void => {
    void panel?.webview.postMessage({ type: 'state', state: readState(currentScope, targetFolder) }).then(undefined, () => undefined);
  };

  const open = (): void => {
    const stillOpen = targetFolder && vscode.workspace.workspaceFolders?.some((f) => f.uri.toString() === targetFolder?.uri.toString())
      ? targetFolder
      : undefined;
    targetFolder = activeFolder() ?? stillOpen;
    if (panel) {
      panel.reveal(vscode.ViewColumn.One);
      postState();
      return;
    }
    const hasWorkspace = Boolean(targetFolder);
    currentScope = hasWorkspace ? 'workspace' : 'user';
    panel = vscode.window.createWebviewPanel(
      'openpython.settings',
      vscode.l10n.t('OpenPython Settings'),
      vscode.ViewColumn.One,
      { enableScripts: true, retainContextWhenHidden: true },
    );
    const nonce = randomBytes(16).toString('base64');
    panel.webview.html = buildHtml(nonce, hasWorkspace);

    panel.webview.onDidReceiveMessage(async (msg: { type: string; scope?: 'workspace' | 'user'; key?: string; value?: unknown }) => {
      try {
        if (msg.scope) {
          currentScope = msg.scope;
        }
        if (msg.type === 'load') {
          postState();
        } else if (msg.type === 'update' && msg.key) {
          const folder = currentScope === 'workspace' ? (targetFolder ?? activeFolder()) : undefined;
          const target = folder ? vscode.ConfigurationTarget.WorkspaceFolder : vscode.ConfigurationTarget.Global;
          const cfg = vscode.workspace.getConfiguration('openpython', folder?.uri);
          try {
            await cfg.update(msg.key, msg.value, target);
          } catch (err) {
            if (folder) {
              await cfg.update(msg.key, msg.value, vscode.ConfigurationTarget.Workspace);
            } else {
              throw err;
            }
          }
        } else if (msg.type === 'reset' && msg.key) {
          const folder = currentScope === 'workspace' ? (targetFolder ?? activeFolder()) : undefined;
          const target = folder ? vscode.ConfigurationTarget.WorkspaceFolder : vscode.ConfigurationTarget.Global;
          const cfg = vscode.workspace.getConfiguration('openpython', folder?.uri);
          const inspected = cfg.inspect(msg.key);
          try {
            await cfg.update(msg.key, undefined, target);
          } catch (err) {
            if (folder) {
              await cfg.update(msg.key, undefined, vscode.ConfigurationTarget.Workspace);
            } else {
              throw err;
            }
          }
          if (folder && inspected?.workspaceValue !== undefined) {
            await cfg.update(msg.key, undefined, vscode.ConfigurationTarget.Workspace).then(() => undefined, () => undefined);
          }
          postState();
        } else if (msg.type === 'openJson') {
          await vscode.commands.executeCommand(
            currentScope === 'workspace' && (targetFolder ?? activeFolder())
              ? 'workbench.action.openWorkspaceSettingsFile'
              : 'workbench.action.openSettingsJson',
          );
        } else if (msg.type === 'selectInterpreter') {
          await vscode.commands.executeCommand('openpython.selectInterpreter');
          postState();
        } else if (msg.type === 'copyKey' && msg.key) {
          await vscode.env.clipboard.writeText(msg.key);
        }
      } catch (err) {
        void vscode.window.showErrorMessage(vscode.l10n.t('Failed to update setting: {0}', String(err)));
        postState();
      }
    });

    panel.onDidDispose(() => {
      panel = undefined;
    });
  };

  return {
    isOpen: () => panel !== undefined,
    disposables: [
      { dispose: () => { panel?.dispose(); panel = undefined; } },
      vscode.commands.registerCommand('openpython.openSettings', open),
      vscode.workspace.onDidChangeConfiguration((e) => {
        if (panel && e.affectsConfiguration('openpython')) {
          postState();
        }
      }),
    ],
  };
}
