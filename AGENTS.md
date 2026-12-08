# Notes for agents

OpenPython is a VS Code extension for Python as a general language, MIT licensed,
with zero third-party runtime dependencies.

## Rules that do not bend

- **Never name another Python extension**, in code, comments, commits, docs or
  the marketplace listing. Their features are fair to study; their names,
  source and documentation text do not appear here.
- **No third-party code at run time.** The lexer, parser, type analyzer,
  formatter, debugger adapter and stdlib stubs are built for this project. Build
  and test tooling is exempt.
- **More code is a liability.** Add a mechanism once and drive it from data:
  the AST walker is generic (`eachChild`, `children`, `walk`, `pathAt`), every
  name lookup goes through `Service.resolve`, and tools/launchpad actions are
  table-driven.
- **Say nothing rather than guess.** An unresolved name gets no hover, no
  definition and no diagnostic. A false warning is worse than a missing one.
- **Speed has budgets.** Interactive operations: <16 ms p99 (<100 ms max).
  File-wide operations: <50 ms p99 (<1 s max). Cold indexing: >20 MB/s.
  1–2 MB generated file end-to-end: <1 s. No walk may be quadratic in file length.
- **Confirm a package exists before adding it**, and pin it exactly.

## Commands

    npm run check             type check, build, l10n check, unit tests (the gate)
    npm test                  unit tests only (vitest, src/core/*.test.ts)
    npm run test:integration  builds, then drives a real VS Code
    npm run l10n              rewrites l10n/bundle.l10n.json from src/

## Layout

    src/core/       pure engine: no `vscode` import, character offsets in and out
      lexer.ts      indentation-aware Python 3.8–3.14 tokenizer
      ast.ts        node types and generic walkers (`eachChild`, `walk`, `pathAt`)
      parser.ts     tolerant recursive-descent parser; records syntax errors
      compile.ts    CPython compile-time rules in code that parses
      versions.ts   syntax a project's Python version does not have yet
      docstrings.ts Google, NumPy and reST/Sphinx docstring parser
      symbols.ts    declarations, scopes, imports, and module metadata
      index.ts      workspace, stdlib stub, and site-packages symbol index
      words.ts      per-file Bloom filter for fast cross-file reference search
      glob.ts       exclude glob matcher
      service.ts    type inference, narrowing, resolution, completion, hover, references
    src/workspace.ts  keeps the index in step with files, stubs, site-packages and open editors
    src/providers.ts  thin adapters from VS Code providers to the core service
    src/extension.ts  activation and testability API
    src/test/         VS Code host integration suite
    stubs/            bundled Python built-in and stdlib `.pyi` stubs
    fixtures/workspace  project the integration suite opens
