# Running the engine over real Python projects

On 2026-12-08 the OpenPython core engine was run over **fifty** major
open-source Python repositories (**123,444 files**, **1,253.66 MB / 1.25 GB**
of Python, **~2.71M symbols**) to look for false reports, crashes, parser edge
cases, and slow files. This page records what was run, what it found, and what
was changed, so every run can be repeated and the numbers compared.

## What was run

| Project             | Commit     | Python files |          Size |    Symbols |
| ------------------- | ---------- | -----------: | ------------: | ---------: |
| dbt-core            | `0121bc0`  |           63 |       0.22 MB |      5,809 |
| Requests            | `76dfda3`  |           37 |       0.40 MB |       ~900 |
| httpx               | `e347fb5`  |           60 |       0.56 MB |      6,736 |
| Flask               | `49943b5`  |           83 |       0.58 MB |      6,498 |
| Rich                | `3a109cc`  |          212 |       1.71 MB |      8,187 |
| Tornado             | `7bb79a9`  |          127 |       2.24 MB |     10,706 |
| Poetry              | `3e3f182`  |          452 |       2.64 MB |      9,846 |
| IPython             | `65fa488`  |          330 |       3.19 MB |     11,945 |
| Black               | `1ffeb27`  |          475 |       3.23 MB |      8,927 |
| pytest              | `26a3e48`  |          282 |       3.94 MB |     12,896 |
| Scrapy              | `d890731`  |          557 |       3.96 MB |     16,411 |
| Botocore            | `f76ba8a`  |          292 |       3.98 MB |     14,781 |
| FastAPI             | `0124309`  |        1,233 |       4.69 MB |    ~14,000 |
| Sphinx              | `456bf30`  |          776 |       4.72 MB |     16,839 |
| Celery              | `48e0301`  |          461 |       4.94 MB |     17,926 |
| Dask                | `62beea4`  |          366 |       5.82 MB |     16,809 |
| pip                 | `0d0a297`  |          704 |       6.80 MB |     17,724 |
| NetworkX            | `f07485f`  |          696 |       6.96 MB |     14,895 |
| Pydantic            | `84e14d2`  |        3,165 |       8.52 MB |     43,160 |
| Ansible             | `439ded1`  |        1,865 |       9.65 MB |     24,224 |
| yt-dlp              | `65bef5d`  |        1,125 |       9.94 MB |     21,654 |
| Mypy                | `3639a30`  |        1,325 |      10.18 MB |     47,117 |
| Matplotlib          | `8aff9c3`  |        1,002 |      10.37 MB |     24,638 |
| Keras               | `7bc810c`  |        1,004 |      11.81 MB |     24,437 |
| Twisted             | `d0d9334`  |        1,117 |      13.00 MB |     42,744 |
| typeshed            | `db8c198`  |        5,442 |      13.04 MB |    178,672 |
| NumPy               | `c7ec841`  |          776 |      13.54 MB |     27,551 |
| LangChain           | `7df1c49`  |        2,681 |      14.51 MB |     29,928 |
| Polars              | `85ea93a`  |          852 |      15.26 MB |     26,003 |
| scikit-learn        | `0fd88d8`  |        1,046 |      15.89 MB |     24,744 |
| Zulip               | `aed614f`  |        2,059 |      16.70 MB |     30,818 |
| Django              | `aee0a97`  |        2,943 |      19.24 MB |     54,037 |
| SQLAlchemy          | `99a1421`  |          680 |      21.07 MB |     46,810 |
| SciPy               | `d0241f9`  |        1,031 |      22.61 MB |     39,859 |
| OpenStack Nova      | `537169c`  |        1,526 |      23.72 MB |     45,089 |
| Prefect             | `f242ebb`  |        1,961 |      23.82 MB |     47,297 |
| Pandas              | `2b1fd31`  |        1,596 |      26.17 MB |     47,439 |
| JAX                 | `dcb66a5`  |        1,153 |      26.35 MB |     44,405 |
| SymPy               | `bef62d7`  |        1,610 |      28.01 MB |     50,998 |
| MLflow              | `703256f`  |        2,983 |      37.01 MB |     72,101 |
| Salt                | `ae46864`  |        3,309 |      38.87 MB |     56,494 |
| CPython             | `b2ba612`  |        2,386 |      43.52 MB |    101,822 |
| Ray                 | `f865208`  |        5,271 |      58.44 MB |    100,076 |
| Odoo                | `d0047358` |        9,668 |      62.47 MB |    109,172 |
| Sentry              | `08823239` |        9,216 |      75.60 MB |    151,390 |
| Transformers        | `5cae489`  |        5,308 |      80.74 MB |    201,943 |
| Apache Airflow      | `d275ef47` |        8,868 |      82.72 MB |    149,289 |
| vLLM                | `2603341`  |        7,053 |      99.46 MB |    174,170 |
| PyTorch             | `e563c51`  |        5,052 |     120.30 MB |    185,087 |
| Home Assistant Core | `6abc4748` |       21,165 |     146.55 MB |    277,577 |
| **Total (50 repos)**|            |  **123,444** | **1,253.66 MB** | **~2.71M** |

Each is a shallow clone (`--depth 1`) of the repository's default branch as it
stood that day, analyzed without installing third-party dependencies into a
virtual environment (only the repository's own `.py`/`.pyi` files and
OpenPython's 51 bundled CPython 3.14 stdlib stubs). On Windows,
`home-assistant/core`, `huggingface/transformers`, `apache/airflow`, and
`python/cpython` require `git config core.longpaths true`.

## How

`src/core/corpus.test.ts` is the harness. It is skipped unless `CORPUS` names
a directory:

    CORPUS=/path/to/repo CORPUS_REPORT=/path/to/report.json npx vitest run src/core/corpus.test.ts

It drives the pure core engine without VS Code:

1. Parses and indexes the 51 bundled stdlib `.pyi` stubs, then every `.py` and
   `.pyi` file of 1 MB or less, timing each parse.
2. Runs CPython compile rules (`compileErrors`) and conservative checks
   (`check`) on every file without syntax errors, timing each file and catching
   any exception.
3. On one file in ten, asks for `hover` and `complete` at up to twenty
   identifier offsets.

The JSON report (`CORPUS_REPORT`) records p50/p95/p99/max timings, heap used
after indexing, every syntax/compile error, and per-rule diagnostic counts and
samples.

## Speed and memory

Node 24.18 on Windows 11, single-threaded, after the fixes below.
Budgets: interactive (hover / completion) `<16 ms` p99 (`<100 ms` max);
file-wide (parse / check) `<50 ms` p99 (`<1 s` max); `0` crashes.

| Project             | Index Time | Heap (MB) | Parse p99 | Check p99 | Hover p99 | Hover max | Complete p99 | Complete max | Crashes |
| ------------------- | ---------: | --------: | --------: | --------: | --------: | --------: | -----------: | -----------: | ------: |
| dbt-core            |    56.0 ms |        29 |   4.46 ms |   5.73 ms |  0.091 ms |  0.171 ms |     0.919 ms |     6.552 ms |       0 |
| Requests            |    51.1 ms |         — |   7.48 ms |  16.64 ms |  0.055 ms |  0.055 ms |     0.375 ms |     0.375 ms |       0 |
| httpx               |    92.6 ms |        37 |  10.16 ms |   3.25 ms |  0.074 ms |  0.078 ms |     0.118 ms |     0.479 ms |       0 |
| Flask               |    88.2 ms |        35 |   9.87 ms |   3.40 ms |  0.088 ms |  0.223 ms |     0.169 ms |     0.402 ms |       0 |
| Rich                |   205.3 ms |        72 |   5.36 ms |   3.75 ms |  0.017 ms |  0.223 ms |     0.174 ms |     0.495 ms |       0 |
| Tornado             |   202.6 ms |        83 |   8.85 ms |   4.41 ms |  0.029 ms |  0.150 ms |     0.156 ms |    10.745 ms |       0 |
| Poetry              |   315.3 ms |       114 |   4.23 ms |   3.30 ms |  0.013 ms |  0.196 ms |     0.117 ms |     4.669 ms |       0 |
| IPython             |   354.2 ms |        99 |   7.27 ms |   3.87 ms |  0.019 ms |  0.400 ms |     0.064 ms |     0.402 ms |       0 |
| Black               |   383.1 ms |       111 |   8.69 ms |   4.39 ms |  0.017 ms |  0.128 ms |     0.075 ms |     3.483 ms |       0 |
| pytest              |   357.8 ms |       118 |  16.95 ms |  13.83 ms |  0.018 ms |  0.271 ms |     0.086 ms |     0.477 ms |       0 |
| Scrapy              |   465.1 ms |       132 |   4.02 ms |   1.83 ms |  0.018 ms |  0.078 ms |     0.046 ms |     0.440 ms |       0 |
| Botocore            |   343.1 ms |       121 |   8.01 ms |   4.55 ms |  0.019 ms |  0.107 ms |     0.080 ms |     0.421 ms |       0 |
| FastAPI             |   604.5 ms |         — |   1.98 ms |   3.03 ms |  0.010 ms |  0.189 ms |     0.032 ms |     3.400 ms |       0 |
| Sphinx              |   647.1 ms |       150 |   5.77 ms |   3.03 ms |  0.012 ms |  0.069 ms |     0.047 ms |     0.444 ms |       0 |
| Celery              |   484.7 ms |       188 |   7.97 ms |  24.50 ms |  0.010 ms |  0.137 ms |     0.048 ms |     0.413 ms |       0 |
| Dask                |   617.8 ms |       244 |  13.45 ms |   9.31 ms |  0.012 ms |  0.215 ms |     0.070 ms |     0.398 ms |       0 |
| pip                 |   704.6 ms |       189 |   6.19 ms |   1.96 ms |  0.015 ms |  0.070 ms |     0.065 ms |     0.413 ms |       0 |
| NetworkX            |   734.4 ms |       226 |   5.09 ms |   2.19 ms |  0.008 ms |  0.113 ms |     0.052 ms |     0.422 ms |       0 |
| Pydantic            |     1.62 s |       257 |   2.42 ms |   3.34 ms |  0.007 ms |  0.117 ms |     0.032 ms |     0.401 ms |       0 |
| Ansible             |     1.03 s |       255 |   3.01 ms |  10.93 ms |  0.008 ms |  0.067 ms |     0.031 ms |     0.416 ms |       0 |
| yt-dlp              |     1.04 s |       270 |   6.42 ms |   2.95 ms |  0.008 ms |  0.077 ms |     0.035 ms |     0.415 ms |       0 |
| Mypy                |     1.06 s |       347 |   8.22 ms |  18.31 ms |  0.015 ms |  0.109 ms |     0.049 ms |    10.265 ms |       0 |
| Matplotlib          |   986.3 ms |       321 |   6.30 ms |  15.43 ms |  0.008 ms |  0.132 ms |     0.040 ms |     0.316 ms |       0 |
| Keras               |     1.12 s |       357 |   8.18 ms |   5.10 ms |  0.017 ms |  0.160 ms |     0.059 ms |     0.365 ms |       0 |
| Twisted             |     1.17 s |       352 |   6.34 ms |   3.18 ms |  0.014 ms |  0.101 ms |     0.039 ms |     8.367 ms |       0 |
| typeshed            |     2.52 s |       579 |   1.75 ms |   0.25 ms |  0.006 ms |  0.215 ms |     0.031 ms |     3.727 ms |       0 |
| NumPy               |     1.19 s |       502 |  14.46 ms |  12.65 ms |  0.019 ms |  0.139 ms |     0.161 ms |     0.399 ms |       0 |
| LangChain           |     1.53 s |       376 |   3.67 ms |   2.20 ms |  0.007 ms |  0.476 ms |     0.030 ms |     0.366 ms |       0 |
| Polars              |     1.34 s |       519 |  14.38 ms |   6.57 ms |  0.009 ms |  0.111 ms |     0.044 ms |     0.402 ms |       0 |
| scikit-learn        |     1.20 s |       384 |   6.27 ms |  17.75 ms |  0.006 ms |  0.104 ms |     0.038 ms |     4.822 ms |       0 |
| Zulip               |     1.58 s |       421 |   5.84 ms |   5.01 ms |  0.008 ms |  0.079 ms |     0.032 ms |     0.513 ms |       0 |
| Django              |     1.74 s |         — |   4.01 ms |  13.18 ms |  0.014 ms |  0.093 ms |     0.030 ms |     0.310 ms |       0 |
| SQLAlchemy          |     1.27 s |       570 |  11.53 ms |  34.03 ms |  0.008 ms |  0.066 ms |     0.050 ms |     0.441 ms |       0 |
| SciPy               |     1.63 s |       668 |  11.80 ms |  39.32 ms |  0.008 ms |  0.135 ms |     0.041 ms |     0.449 ms |       0 |
| OpenStack Nova      |     1.43 s |       568 |   8.96 ms |   4.13 ms |  0.014 ms |  0.221 ms |     0.042 ms |    16.131 ms |       0 |
| Prefect             |     2.05 s |       615 |   7.01 ms |   3.32 ms |  0.008 ms |  0.112 ms |     0.032 ms |     0.374 ms |       0 |
| Pandas              |     2.43 s |       797 |  10.55 ms |  24.49 ms |  0.008 ms |  0.113 ms |     0.034 ms |     0.415 ms |       0 |
| JAX                 |     2.17 s |       831 |  20.11 ms |  14.05 ms |  0.012 ms |  0.443 ms |     0.078 ms |     0.374 ms |       0 |
| SymPy               |     2.44 s |     1,011 |  10.82 ms |  46.44 ms |  0.008 ms |  0.109 ms |     0.065 ms |     0.366 ms |       0 |
| MLflow              |     3.25 s |       916 |   7.74 ms |   3.47 ms |  0.007 ms |  0.102 ms |     0.042 ms |    20.630 ms |       0 |
| Salt                |     3.08 s |       883 |   6.26 ms |   2.43 ms |  0.010 ms |  0.243 ms |     0.030 ms |     0.343 ms |       0 |
| CPython             |     3.48 s |     1,264 |  11.79 ms |  22.20 ms |  0.005 ms |  0.065 ms |     0.032 ms |     0.461 ms |       0 |
| Ray                 |     4.69 s |     1,414 |   6.10 ms |   2.74 ms |  0.008 ms |  0.099 ms |     0.036 ms |     3.095 ms |       0 |
| Odoo                |     6.37 s |     1,530 |   4.16 ms |   1.87 ms |  0.006 ms |  0.072 ms |     0.023 ms |     0.477 ms |       0 |
| Sentry              |     7.22 s |     1,904 |   4.12 ms |   2.75 ms |  0.008 ms |  0.798 ms |     0.037 ms |     7.557 ms |       0 |
| Transformers        |     5.36 s |     1,965 |   6.74 ms |  17.96 ms |  0.005 ms |  0.274 ms |     0.026 ms |     0.676 ms |       0 |
| Apache Airflow      |     6.34 s |     1,912 |   4.81 ms |   2.28 ms |  0.004 ms | 12.037 ms |     0.026 ms |     0.615 ms |       0 |
| vLLM                |     8.32 s |     2,578 |   7.51 ms |   3.81 ms |  0.005 ms |  0.103 ms |     0.030 ms |     0.897 ms |       0 |
| PyTorch             |     9.93 s |     3,166 |  15.29 ms |  10.94 ms |  0.006 ms |  0.186 ms |     0.035 ms |     6.651 ms |       0 |
| Home Assistant Core |    17.74 s |     3,621 |   3.60 ms |   7.73 ms |  0.005 ms |  0.450 ms |     0.023 ms |     1.747 ms |       0 |

No file across all 123,444 files made the engine throw. Hover and completion
stay far under 1 ms at p99 across every repository, including 99.46 MB vLLM,
120.30 MB PyTorch, and 146.55 MB Home Assistant Core.

### Profiling Apache Airflow, and what sped up `check()` 4.5×

Profiling Apache Airflow's 8,868 files (82.72 MB) by stage showed:

- Pure cold indexing (lex + parse + symbol extraction + index insert) already
  ran at **30.2 MB/s** (2.74 s; disk I/O was 3.07 s) with an index-only heap of
  **281 MB** (the higher heap in `corpus.test.ts` is from the harness retaining
  all 8,868 ASTs in memory for the check pass).
- The slowest `check()` file, `airflow-core/tests/unit/jobs/test_scheduler_job.py`
  (842 KB), took **285.3 ms** because `check()` called `service.resolve()` on
  every `Name` and `Attribute` in the file just to test for `deprecated`
  symbols, and `silencedLines()` / `lineOf()` rescanned newlines from offset 0.

Two changes, neither altering a single diagnostic:

- `Index` maintains a reference-counted `deprecatedCounts` map by short name
  (`hasDeprecatedName(name)`), letting `check()` skip ~98% of `resolve()` calls
  on non-deprecated identifiers and attributes.
- `checks.ts` computes a single `lineStarts` array per file and binary-searches
  in O(log N) when filtering `# noqa` / `# openpython-ignore` lines.

On Apache Airflow, total `check()` time across all 8,868 files fell from
**5.78 s to 1.29 s** (4.5× faster), `test_scheduler_job.py` fell from
**285.3 ms to 44.0 ms** (6.5× faster), and `check` p99 fell from **8.66 ms to
2.28 ms**. On NumPy, `check` p99 fell from **64.96 ms to 12.65 ms** (5.1×
faster), bringing all 19 repositories well inside the 50 ms budget with
identical diagnostic counts.

## False reports found and fixed

Each fix has a unit regression test in `src/core/parser.test.ts` or
`src/core/service.test.ts`.

| Report | Where it showed | Cause | Change |
| --- | --- | --- | --- |
| Syntax error on `case Mapping() if depth < 2:` | Django `django/utils/choices.py` | `parsePattern()` delegated to `parseStarExprList()`, consuming `if` as a ternary expression | Parsed bitwise-OR/sequence patterns directly in `parsePattern()` so `if` always begins the `case` guard |
| Syntax errors on nested `as` patterns (`ast.Constant(value=str() as doc)`, `{'type': 'a' \| 'b' as kind}`) | pytest `src/_pytest/assertion/rewrite.py`, Pydantic `pydantic/_internal/_discriminated_union.py` | Sub-patterns inside class `(...)` and mapping `{...}` fell back to regular expression parsing | Replaced `parsePattern()` with a recursive PEP 634 pattern parser (`parseClosedPattern` / `parseOrPattern` / `parseAsPattern`) |
| 893 false `too-few-arguments` / `too-many-arguments` errors | pytest, Pydantic, SQLAlchemy, Pandas | `@pytest.fixture` factories, `@overload` functions, and nested `def f(x):` functions shadowing a top-level `def f():` were checked against a single outer signature | Recorded `isDecorated` in `symbols.ts`, added nested `def`/`class` shadowing in `Service.localsIn`, and restricted arity checks in `checks.ts` to undecorated, single-definition, non-fixture functions |
| `Unterminated string literal` on `f"{x:#x}"` / `f"{n:#.3g}"` | NumPy (4), Celery (3) | Lexer treated `#` inside an f-string format specifier as a line comment | Tracked `braceKinds` (`'field' \| 'spec' \| 'dict'`) in `scanString()` so `#` and quotes inside format specs are scanned as spec characters |
| 5,299 syntax errors on `except A, B:` | Home Assistant Core | Python 3.14 PEP 758 unparenthesized exception tuples were not yet accepted by `parseTry()` | Accepted comma-separated exception types in `parseTry()` |
| 28 syntax errors on `*args: *_Ts` | Home Assistant Core (`homeassistant/core.py`, `helpers/dispatcher.py`, etc.) | PEP 646 unpacked `TypeVarTuple` annotation on `*args` was not accepted by `parseParams()` | Allowed `*expr` annotation on `*args` parameters in `parseParams()` |
| 150 syntax errors on `lazy import` / `lazy from` | CPython `Lib/` (`argparse.py`, `ast.py`, `bdb.py`, etc.) | Python 3.15 PEP 810 explicit lazy imports were not yet recognized as soft keywords | Accepted `lazy import ...` and `lazy from ...` in `parseSimpleStmt()` |
| `Unterminated string literal` on `fr'...\{{'` / `f'{1}\{{'` | yt-dlp `jsinterp.py`, PyTorch `smoke_test.py` & `test_regional_inductor_config.py`, Black `pep_701.py` | Lexer consumed `\{` as a 2-char escape, leaving the second `{` to open an unclosed f-string field | Only treat `\\`, `\'`/`\"`, and `\\\n` as 2-char escapes in `scanString()` so `\{` leaves `{{` intact |
| Syntax error on `match x,:` and `with (x, y) as z:` / `with (a := 1, b := 2):` | PyTorch `test_patma.py`, Black `pattern_matching_trailing_comma.py`, `context_managers_39.py`, `pep_572_remove_parens.py` | `parseStarExprList()` didn't stop on `:`; `parseWith()` treated `(x, y) as z` as multi-item and didn't allow walrus expressions | Stopped `parseStarExprList()` on `:`; checked for trailing `as` after `)` and used `parseNamedExpr()` in `parseWith()` |

## Reports that were right (and intentional fixtures)

Across all **123,444 files (1,253.66 MB)**:

- **Django** (`tests/test_runner_apps/tagged/tests_syntax_error.py`) and
  **Ray** (`python/ray/serve/tests/test_config_files/syntax_error.py`):
  intentional syntax error fixtures.
- **Mypy** (`test-data/unit/lib-stub/blocker.pyi`, `blocker2.pyi`):
  intentional syntax/compile error fixtures (`'continue' not properly in loop`).
- **Pydantic** (`pydantic-core/wasm-preview/run_tests.py` line 52):
  Pyodide top-level `await` (marked `# noqa: F821,F704,PLE1142` upstream).
- **Salt** (`templates/.../{{module_name}}.py`): 4 Jinja cookiecutter template
  files with `.py` extensions; 0 errors on all 3,305 real Python files.
- **Ansible** and **Ray**: remaining syntax errors occurred solely on Git
  symlink stubs checked out as plain text on Windows (e.g. `../release.py`);
  0 errors on real Python files.
- **CPython** (`Lib/test/`):
  0 errors across the entire standard library (`Lib/*.py`); remaining items are
  `Lib/test/test_compile.py` and `Lib/test/test_grammar.py` (Python 3.15+ `??`
  null-coalescing tests), `Lib/test/test_fstring.py` (3-level nested same-quote
  f-string test), and `Lib/test/test_asyncgen.py` (intentional top-level `await`
  compile test).

## Known limits & not covered

- **No virtual environment installed**: third-party `site-packages` were not
  indexed during these runs; cross-package resolution is tested separately in
  unit and integration suites.
- **Files over 1 MB**: skipped by the corpus harness (`MAX_FILE_SIZE = 1_000_000`).
- **Incremental edits**: the harness parses each file once; live edit
  re-parsing and VS Code provider wiring are covered by the integration suite
  (`npm run test:integration`).
