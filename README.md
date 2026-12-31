# OpenPython

[![Marketplace version](https://vsmarketplacebadges.dev/version-short/WilliamSmithE.openpython.svg)](https://marketplace.visualstudio.com/items?itemName=WilliamSmithE.openpython)
[![Installs](https://vsmarketplacebadges.dev/installs-short/WilliamSmithE.openpython.svg)](https://marketplace.visualstudio.com/items?itemName=WilliamSmithE.openpython)
[![Rating](https://vsmarketplacebadges.dev/rating-short/WilliamSmithE.openpython.svg)](https://marketplace.visualstudio.com/items?itemName=WilliamSmithE.openpython&ssr=false#review-details)
[![CI](https://github.com/WilliamSmithEdward/OpenPython-VSCode/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/WilliamSmithEdward/OpenPython-VSCode/actions/workflows/ci.yml)
[![Security](https://github.com/WilliamSmithEdward/OpenPython-VSCode/actions/workflows/security.yml/badge.svg?branch=main)](https://github.com/WilliamSmithEdward/OpenPython-VSCode/actions/workflows/security.yml)
[![Malware scan](https://github.com/WilliamSmithEdward/OpenPython-VSCode/actions/workflows/malware-scan.yml/badge.svg?branch=main)](https://github.com/WilliamSmithEdward/OpenPython-VSCode/actions/workflows/malware-scan.yml)
[![OpenSSF Scorecard](https://api.scorecard.dev/projects/github.com/WilliamSmithEdward/OpenPython-VSCode/badge)](https://scorecard.dev/viewer/?uri=github.com/WilliamSmithEdward/OpenPython-VSCode)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue)](https://github.com/WilliamSmithEdward/OpenPython-VSCode/blob/main/LICENSE)

Fast, MIT-licensed Python 3.8–3.15 language intelligence, step debugging,
testing, and profiling for VS Code, with zero third-party runtime dependencies,
no account, no telemetry, and no paid tier.

## Features

- **Editing & Navigation**: Completion (attributes, locals, imports, builtins,
  auto-imports, override stubs after `def `, and `param=` keyword arguments),
  Visual Studio Quick Info-style hover (Google/NumPy/reST docstrings,
  inherited docstring fallback, literal value previews, and `docs.python.org`
  links), signature help, semantic tokens, double-click inlay hints
  (`parameterNames`, `variableTypes`, `returnTypes`), Go to Definition /
  Declaration / Type Definition / Implementation, Find All References
  (Bloom-filter accelerated), Document Highlights (read/write), Outline,
  fuzzy Workspace Symbols, Type & Call Hierarchies, CodeLens (references,
  implementations, overrides), Document Links, Copy Fully Qualified Name,
  Show Dependencies / Dependants, Folding, Smart Select, and TODO highlights.
- **Diagnostics & Refactorings**: Full Python 3.8–3.15 syntax & CPython
  compile-time error checks, version-gated syntax checks (`pyproject.toml`
  `requires-python`, `.python-version`, or `openpython.python.version`),
  open-file or background workspace diagnostics (`unused-import`,
  `unused-variable`, `unreachable`, `duplicate-key`, `deprecated`,
  `too-few-arguments`, `too-many-arguments`, `mutable-default` with
  `# openpython-ignore` / `# noqa` and per-rule severity overrides),
  Organize Imports, Fix All, Auto-Import, Generate Docstring, Generate
  `__init__`, Extract to Variable / Function, Inline Variable, Paste with
  Imports, Move/Rename Module import updates, and cross-file Rename.
- **Formatting & Project Analyzers**: Built-in token-verified PEP 8 whitespace
  formatter (document, range, on-type, and **Format Python Files...** for a
  folder) plus optional external tool integration for `ruff` (lint + format),
  `mypy`, `flake8`, and `black` (trusted workspaces only).
- **Environments, Packaging & Settings**: Auto-detects `.venv`/`venv` and PATH
  interpreters, bundles 54 CPython 3.15 stdlib `.pyi` stub modules (2,650+
  declarations), indexes active `site-packages` (`.pyi`-first with safety
  caps), provides `pyproject.toml` `[project.scripts]` Run CodeLenses and
  installed package version hints, a Launchpad Activity Bar view + Welcome
  Walkthrough, and a native-themed **OpenPython Settings** webview page.
- **Testing, Debugging & Profiling**: `pytest` & `unittest` Test Explorer
  (Run, Debug, Cobertura XML Coverage, Profile, `@pytest.mark.parametrize`
  sub-rows, automatic `unittest` fallback, and Go to Test), a built-in
  zero-dependency step debugger (`bdb` + inline DAP adapter with expandable
  variables, Set Value, conditional & hit-count breakpoints, logpoints,
  exception breakpoints, `skipFiles`, remote `attach`, and Inline Values),
  and a `cProfile` Profile view with callers and inline hot-line editor costs.
- **Frameworks**: FastAPI/Flask route keys, Django URL names (`path` ↔
  `reverse`/`redirect`), Django ORM model field typing, `pytest` fixture
  resolution (including `conftest.py`), and Jinja2/Django template outline,
  folding, directive completion, and template path links.
- **Built-In MCP Server (AI Agent Tools)**: Automatically registers a local
  loopback Streamable HTTP Model Context Protocol server in VS Code
  (`openpython.mcp.enable`), giving Copilot and other MCP agents live access to
  15 semantic Python tools (`python_workspace_overview`, `python_diagnostics`,
  `python_search_symbols`, `python_file_outline`, `python_hover`,
  `python_definition`, `python_references`, `python_type_hierarchy`,
  `python_call_hierarchy`, `python_module_dependencies`, `python_list_tests`,
  `python_format_file`, `python_rename`, `python_code_actions`, and
  `python_rewrite_imports`), 2 workspace resources, 3 resource templates
  (`file/{path}/outline`, `file/{path}/diagnostics`, `symbol/{fqn}`), and 2
  built-in prompts (`python_review_file`, `python_explain_symbol`) with zero
  extra dependencies or processes.

## Performance

Verified on **50 major open-source Python repositories** (**123,444 files, 1.25 GB, ~2.71M symbols**, zero crashes; full table in [docs/corpus-runs.md](docs/corpus-runs.md)):

| Repository          |  Files |      Size | Hover p99 | Completion p99 | Parse p99 | Check p99 |
| ------------------- | -----: | --------: | --------: | -------------: | --------: | --------: |
| FastAPI             |  1,233 |   4.69 MB |  0.010 ms |       0.032 ms |   1.98 ms |   3.03 ms |
| Pydantic            |  3,165 |   8.52 MB |  0.007 ms |       0.032 ms |   2.42 ms |   3.34 ms |
| typeshed (`.pyi`)   |  5,442 |  13.04 MB |  0.006 ms |       0.031 ms |   1.75 ms |   0.25 ms |
| Django              |  2,943 |  19.24 MB |  0.014 ms |       0.030 ms |   4.01 ms |  13.18 ms |
| Pandas              |  1,596 |  26.17 MB |  0.008 ms |       0.034 ms |  10.55 ms |  24.49 ms |
| CPython             |  2,386 |  43.52 MB |  0.005 ms |       0.032 ms |  11.79 ms |  22.20 ms |
| Odoo                |  9,668 |  62.47 MB |  0.006 ms |       0.023 ms |   4.16 ms |   1.87 ms |
| Sentry              |  9,216 |  75.60 MB |  0.008 ms |       0.037 ms |   4.12 ms |   2.75 ms |
| Transformers        |  5,308 |  80.74 MB |  0.005 ms |       0.026 ms |   6.74 ms |  17.96 ms |
| Apache Airflow      |  8,868 |  82.72 MB |  0.004 ms |       0.026 ms |   4.81 ms |   2.28 ms |
| vLLM                |  7,053 |  99.46 MB |  0.005 ms |       0.030 ms |   7.51 ms |   3.81 ms |
| PyTorch             |  5,052 | 120.30 MB |  0.006 ms |       0.035 ms |  15.29 ms |  10.94 ms |
| Home Assistant Core | 21,165 | 146.55 MB |  0.005 ms |       0.023 ms |   3.60 ms |   7.73 ms |

## Developing

    npm install
    npm run check             type check, build, l10n check, unit tests
    npm run test:integration  real VS Code host integration suite
    npm run generate:stubs    rebuild stubs/ from pinned CPython 3.15 Docker image
    npm run l10n              regenerate l10n/bundle.l10n.json
