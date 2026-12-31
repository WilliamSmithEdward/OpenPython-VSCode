# Changelog

## 1.2.1

- Fixed OpenPython's built-in MCP server not appearing in VS Code's **Customizations -> MCP Servers** view when no Python file was open yet:
  - Added `onStartupFinished` and `workspaceContains:**/*.py` activation events so the MCP server definition provider registers immediately after startup instead of remaining an empty lazy collection.
  - Updated `provideMcpServerDefinitions` to bind the loopback HTTP server immediately and publish the live `http://127.0.0.1:<port>/mcp` endpoint and per-session Bearer token header (also fixing forwarded Agent Host sessions that do not call `resolveMcpServerDefinition`).
  - Kept the Python interpreter status bar item hidden and deferred interpreter version probing in non-Python windows until a Python file is opened/indexed or the OpenPython Launchpad view is opened.

## 1.2.0

- **Built-In Model Context Protocol (MCP) Server for VS Code AI Agents**:
  - Automatically registers a zero-dependency, lazy-started loopback Streamable HTTP MCP server (`127.0.0.1`) via `vscode.lm.registerMcpServerDefinitionProvider` and `McpHttpServerDefinition` (VS Code 1.101+, toggleable with `openpython.mcp.enable`, restricted in untrusted workspaces).
  - Hardened loopback transport: per-session 256-bit constant-time Bearer token auth, strict `Host` / `Origin` validation against DNS rebinding and CSRF, `application/json` `Content-Type` enforcement (`415`), `MCP-Protocol-Version` negotiation/echo (`2025-11-25` down to `2024-11-05`), body size limits (`413`), request abort cleanup, bounded concurrent request limits (`429`), symlink-safe `realpath` workspace containment, `.venv`/excluded write-boundary guards, and concurrent-edit checks before applying VS Code `WorkspaceEdit`s.
  - **15 Semantic Python MCP Tools** backed directly by the live in-memory index (including unsaved editor buffers):
    - Workspace & diagnostics: `python_workspace_overview`, `python_diagnostics` (built-in checks + active Ruff/Mypy/Flake8 diagnostics, honoring excludes and severity overrides), `python_list_tests`.
    - Navigation & types: `python_search_symbols`, `python_file_outline`, `python_hover` and `python_definition` (including FastAPI/Flask/Django route and Jinja template awareness), `python_references`, `python_type_hierarchy`, `python_call_hierarchy`, `python_module_dependencies`.
    - Safe AST refactoring & formatting: `python_format_file`, `python_rename`, `python_code_actions` (with caret/range column precision and `Organize Imports`), and `python_rewrite_imports` (all supporting undoable `WorkspaceEdit`s and `dryRun` previews where applicable).
  - **MCP Resources, Resource Templates, and Prompts**:
    - Resources: `openpython://workspace/overview`, `openpython://workspace/diagnostics`.
    - Resource templates: `openpython://file/{path}/outline`, `openpython://file/{path}/diagnostics`, `openpython://symbol/{fqn}`.
    - Built-in prompts: `python_review_file`, `python_explain_symbol`.
- Updated the `engines.vscode` floor to `^1.101.0` for the finalized MCP provider API and updated the `glob` dev-dependency override to `15.0.20`.

## 1.1.4

- Excluded bundled Python stdlib stubs and `.venv` `site-packages` from the displayed `Index` file and symbol counts in the Launchpad and status bar (showing `0 files, 0 symbols` when no folder is open), while showing the stdlib stub and `site-packages` breakdown on hover.
- Updated the pinned `minimatch` dev-dependency override to `11.0.31` (resolving `GHSA-p9q2-3w37-w9wr`).

## 1.1.3

- Kept external analyzer diagnostics (Ruff, Mypy, Flake8) in sync with live edits, pending AI/Copilot edits, rollbacks, and direct disk writes:
  - Added debounced live stdin evaluation (`--stdin-filename` / `--stdin-display-name`) for Ruff and Flake8 on buffer changes, guarded against stale versions.
  - Cleared stale Mypy diagnostics while a buffer is dirty, re-ran Mypy when reverted to clean or saved, and prevented in-flight disk scans from overwriting dirty open buffers.
  - Added a `**/*.py` file watcher in `tools.ts` (deduplicated against recent saves) to re-evaluate or clear external diagnostics on direct disk writes and deletions.
  - Normalized URI keys case-insensitively on Windows in `tools.ts` to eliminate duplicate or stranded Problems entries, and cleared analyzer diagnostics when a tool's `run` setting is switched to `never`.
- Fired `declChanged` from `Workspace.indexFile` and `watcher.onDidDelete` so open files re-check cross-file built-in diagnostics when closed dependencies change on disk.

## 1.1.2

- Enabled automated OIDC Trusted Publishing for both the Visual Studio Code Marketplace and Open VSX in the release pipeline, publishing the exact scanned and provenance-attested CI VSIX without stored tokens.

## 1.1.1

Stability, memory-safety, and anti-freeze hardening release across the Python language engine and VS Code adapters:

- **Eliminated Exponential Freezes, ReDoS, and Quadratic Scans**:
  - Fixed `O(2^N)` freezes in chained attribute resolution and fluent `-> Self` method chains (`b.step().step()...`), and added recursion depth guards across type inference and MRO linearization.
  - Replaced backtracking regexes with linear-time implementations in exclude glob matching (Thompson NFA supporting arbitrary `{a,b}` groups), reST `:param` docstring parsing, Cobertura XML coverage parsing, `pytest -v` output parsing, `mypy` report parsing, and Jinja template scanning.
  - Eliminated quadratic locals map copying inside comprehension clauses, `O(U * N)` unused-import quick-fix walks, `O(D * N)` nested function re-walks in `check()`, and `O(N^2)` leading-blank-line shifts in docstring unquoting.
- **Stack-Overflow Hardening on Deep / Generated Python Files**:
  - Converted recursive parser and AST passes to iterative loops and worklist stacks across power/ternary/lambda/f-string parsing, `compileErrors`, `checkUnreachable`, `collectSelfAttrs`, `definitelyTerminates`, `localsIn`, and `Extract to function`, and replaced variadic `push(...items)` calls on large statement lists.
- **Memory, Resource, `EMFILE`, and Disposal Leak Fixes**:
  - Capped child-process and DAP output buffers, added process and DAP request timeouts, and tracked active child processes and temp files across external analyzers (`tools.ts`), Test Explorer (`testing.ts`), Profiler (`profiler.ts`), Debugger (`debugger.ts`), and interpreter probing (`launchpad.ts`) for clean termination and cleanup on dispose.
  - Bounded concurrent file reads (`EMFILE` prevention) in workspace watcher indexing, `.dist-info/METADATA` scanning, Implementations / Type Hierarchy / Workspace Symbols / Definitions providers, and Jinja template link resolution.
  - Debounced mass file-deletion watcher events, prevented closed documents from re-entering the open/index maps, cleared stale diagnostics and caches when workspace folders are removed, guarded async callbacks against post-dispose execution, and eliminated unhandled promise rejections.

## 1.1.0

Major reliability, accuracy, and performance release across the Python language engine and VS Code adapters:

- **Parser, Lexer, and Compile-Time Accuracy**:
  - Full PEP 701 nested same-quote f-strings, f-string format-specifier interpolations (`f"{x:{width}.{prec}f}"`), `\N{...}` Unicode escape handling, and multiline `#` comments inside f-strings.
  - Stack-safe iterative parsing and AST walking for deep `elif` chains, unary operator chains, and large generated files.
  - Accurate parenthesized tuple `with` statements (`with (a, b)[0]:`, `with (a, b).ctx():`, `with (a, b), c:`), PEP 696 starred `TypeVarTuple` defaults, PEP 750 t-string duplicate-key handling, and PEP 758 `except A, B:` version gating.
  - Expanded CPython compile-time rules: `await` in generator expressions, `async for` outside async functions, `return <value>` in async generators (including `yield` inside loops and `try`), call argument ordering, and `from __future__` import placement.
- **Type Intelligence, Resolution, and Refactoring**:
  - Cross-module return and attribute type qualification (including dotted types like `-> m.User` and star imports), generic-preserving `is not None` narrowing, branch-isolated `assert` narrowing, and enclosing-scope resolution for function headers (`def f(date: date = date.today()) -> date:`).
  - Accurate Find All References, Document Highlights, Call Hierarchy, and Rename for reassigned locals/parameters, nested `def`/`class` bindings, aliased `from ... import ... as ...` usages, PEP 695 `type` aliases, and class methods.
  - Safer, smarter code actions and completions: `Inline variable` (int-literal attribute parens, `match`/`case` captures, `nonlocal` guards, multi-clause comprehensions), `Extract to variable` / `Extract to function` (`async def`/`await` support, control-flow guards, semicolon-line safety), override method completion (`kwOnly`, `*args`/`**kwargs`, `@staticmethod`, `async def`), and `dataclass` `__init__` synthesis.
- **Performance and Responsiveness**:
  - O(1) cached class member lookups (`Index.member`), single-pass batched CodeLens reference scanning (`referencesBatch`), per-URI CodeLens scan cancellation, linear-time `folds()` on long single-line files, zero-allocation comment folding, and O(N) non-open index clearing.
  - Eliminated workspace symbol (`Ctrl+T`) starvation from external stubs, debounced file-watcher cascades, guarded `provideCodeActions` against redundant `runChecks`, and prevented indefinite indexing status in the status bar.
- **Debugger, Test Explorer, Profiler, and Multi-Root/Remote Polish**:
  - Working "Raised Exceptions" breakpoints during `continue`, non-blocking breakpoint/evaluate handling while running, `sys.path[0]` sibling-import support for script debugging/profiling, UTF-8 stream decoding, high container-reference base (depth >= 500), and relative `launch.json` `python` resolution.
  - Per-line editor coverage decorations (`loadDetailedCoverage`), accurate `pytest` outcome reporting in `Profile` mode, parametrized parent outcome roll-ups, and clean cancellation of `Debug` test sessions.
  - Direct `ProcessExecution` for `pyproject.toml` scripts and tasks, multi-root Settings webview targeting, `vscode-remote://` workspace module resolution, abnormal-exit protection for Ruff/Mypy/Flake8, and non-intrusive bulk folder formatting (`openpython.formatFiles`).

## 1.0.3

- Improved Python interpreter discovery and fallback probing:
  - Scans workspace virtualenvs (`.venv`, `venv`, `env`), active `VIRTUAL_ENV`
    / `CONDA_PREFIX`, explicit `PATH` entries (preferring non-`WindowsApps`
    installs over Windows Store redirect stubs on Windows, plus `py.exe`), and
    common Windows user install directories.
  - Probes candidates in priority order until a working interpreter responds
    and caches the resolved executable per workspace folder.
  - Displays `Python (untrusted)` in untrusted workspaces instead of
    `Python not found`, and automatically re-probes when workspace trust is
    granted.

## 1.0.2

- Fixed regex escaping of glob metacharacters (`*`, `?`, `{`, `}`) inside brace
  alternations in `globToRegExp`, caught by property-based fuzzing.
- Added `fast-check` property-based fuzzing for the lexer, parser, compile-time
  checker, version checker, docstring parser, formatter, and glob matcher.
- Completed full repository security, malware scanning (ClamAV + YARA-X),
  CodeQL (JavaScript/TypeScript, Python, GitHub Actions), Semgrep, `zizmor`,
  OpenSSF Scorecard, and release provenance attestation standards.

## 1.0.1

- Full Python 3.15 support:
  - **PEP 798**: unpacking in comprehensions (`[*x for x in y]`, `{*x for x in y}`,
    `(*x for x in y)`, `{**d for d in ds}`, and `f(*x for x in y)`).
  - **PEP 810**: explicit `lazy import` / `lazy from` AST flag, CPython
    compile-time validation (rejecting lazy imports inside functions, classes,
    `try`/`except`/`else`/`finally`, `import *`, and `from __future__`), and
    `lazy` preservation in Organize Imports.
  - **Python 3.15 version gating**: flags PEP 798 and PEP 810 when targeting
    Python `<3.15`.
  - **CPython 3.15 stdlib & builtin stubs**: regenerated bundled `.pyi` stubs
    from `python:3.15-slim` (54 modules, 2,650+ declarations including
    `builtins.frozendict`, `typing.TypeForm`, `annotationlib`, `compression`,
    and `profiling`).

## 1.0.0

- Initial OpenPython engine and VS Code extension:
  - Indentation-aware Python 3.8–3.14 (+ PEP 810 `lazy import`) lexer, tolerant
    parser, CPython compile-time checker, and Python version-compatibility
    checker.
  - 51 bundled CPython 3.14 stdlib `.pyi` stub modules (2,570+ declarations)
    with `docs.python.org` links, plus guarded `.venv` `site-packages` indexing.
  - Core language intelligence: completion (with auto-imports, override stubs,
    and `param=` keyword args), Quick Info hover (Google/NumPy/reST docstrings,
    inherited fallback, literal previews), signature help, semantic tokens,
    double-click inlay hints, Go to Definition / Declaration / Type Definition /
    Implementation, References, Document Highlights, Call & Type Hierarchies,
    CodeLens, Document Links, Copy FQN, Show Dependencies / Dependants,
    Folding, Smart Select, and TODO highlights.
  - Open-file and background workspace diagnostics, quick fixes, Organize
    Imports, Fix All, Auto-Import, Generate Docstring, Generate `__init__`,
    Extract to Variable / Function, Inline Variable, Paste with Imports,
    Move/Rename Module import updates, and cross-file Rename.
  - Token-verified PEP 8 whitespace formatter (document, range, on-type, and
    folder) and external runner for Ruff, Mypy, Flake8, and Black.
  - Environment discovery, Activity Bar Launchpad, Welcome Walkthrough,
    native-themed **OpenPython Settings** webview page, and `pyproject.toml` /
    `requirements.txt` script lenses & installed version hints.
  - `pytest`/`unittest` Test Explorer (Run, Debug, Coverage, Profile,
    parametrized sub-rows, `unittest` fallback), zero-dependency inline stdlib
    DAP debugger (expandable variables, Set Value, logpoints, hit counts,
    exception breakpoints, `skipFiles`, remote `attach`, Inline Values), and
    `cProfile` Profiler view with callers and inline hot-line costs.
  - Framework intelligence for FastAPI/Flask routes, Django URLs & ORM fields,
    `pytest` fixtures (`conftest.py`), and Jinja2/Django templates.
  - Verified against 50 major open-source Python repositories (123,444 files,
    1.25 GB, ~2.71M symbols, 0 crashes, 0 false syntax/compile errors).
