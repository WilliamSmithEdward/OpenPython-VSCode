# Changelog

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
