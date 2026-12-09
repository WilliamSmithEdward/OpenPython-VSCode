# Security policy

## Reporting a vulnerability

Report a vulnerability privately, not in a public issue or pull request:
[open a private report](https://github.com/WilliamSmithEdward/OpenPython-VSCode/security/advisories/new).
Only the maintainer sees it. Include the extension version, VS Code version,
Python version, and the smallest file or steps that show it, with credentials
and private data removed.

A confirmed vulnerability is fixed in a release on the Visual Studio
Marketplace, and the advisory is published with it, crediting you unless you
ask otherwise.

## Supported versions

Only the latest release on the Visual Studio Marketplace receives security
fixes. Older releases are not maintained separately; update when a fix ships.

## Scope

OpenPython is a VS Code extension with zero third-party runtime dependencies.
Its language engine parses Python source files in the workspace, bundled stdlib
`.pyi` stubs, and (when enabled) the active virtual environment's
`site-packages` without executing Python code.

In a trusted workspace, OpenPython can invoke the configured Python interpreter,
step debugger, `cProfile` profiler, `pytest`/`unittest`, and optional external
linters or formatters (`ruff`, `mypy`, `flake8`, `black`). OpenPython makes no
telemetry or network calls of its own.

### Untrusted workspaces

OpenPython declares limited untrusted workspace support in `package.json`:
language analysis remains available, while running, debugging, profiling,
testing, and invoking external linters or custom executable overrides are
disabled until the workspace is trusted.

## How the code is checked

Three workflows check every pull request and every push to `main`, and
their gates decide whether a change can merge: **CI passed**,
**Security passed** and **Malware scan passed**. A gate passes only when
every job before it did, and any unexpected finding fails it, whatever its
severity. Security and Malware scan also run daily on `main`.

- **Code:** CodeQL (`security-extended` queries for JavaScript/TypeScript,
  Python, and GitHub Actions) and Semgrep (`p/security-audit` and `p/secrets`).
  Results upload to GitHub code scanning and are retained as run artifacts.
- **Workflows:** zizmor audits the GitHub Actions workflows; a finding fails
  Security.
- **Dependencies:** `npm audit --package-lock-only --include=dev --audit-level=low`
  checks the locked development dependencies; OpenPython has zero runtime
  dependencies.
- **Malware:** ClamAV, with signatures freshclam fetches and verifies on
  every run, and YARA-X, with the YARA Forge rules pinned to a release and
  its SHA-256, scan every tracked file, installed dependencies, and the built
  VSIX package.
- **Fuzzing:** The Python lexer, parser, compile-time checker, version checker,
  docstring parser, formatter, and glob matcher are fuzzed with `fast-check`
  (`src/core/parsers.properties.test.ts`). The Fuzz workflow runs on every
  change to `src/core/**` and daily. It is not a gate: a finding becomes a
  regression test with its fix.
- **OpenSSF Scorecard** rates the repository's security practices on every
  change to `main` and weekly, and the README badge shows the result. Checks
  that require multiple maintainers (Code-Review, Contributors) cannot be met
  by a single-maintainer project, so Scorecard SARIF stays a run artifact
  rather than code scanning alerts.

## Accepted findings

A finding is fixed, or accepted with a written reason in
`.github/security/semgrep-exceptions.json`,
`.github/security/npm-audit-exceptions.json`, or
`.github/security/malware-exceptions.json`. An entry matches the tool, rule or
advisory, and path (plus SHA-256 where applicable), and an entry that no longer
matches fails the report. zizmor keeps its exceptions in `.github/zizmor.yml`
or inline beside the line they excuse, each with its reason. There are no
accepted scanner findings; `.github/zizmor.yml` disables `self-repository` and
`superfluous-actions` with written reasons.

## Pinning and updates

Everything the workflows run is pinned: actions to full commit SHAs,
runners to named OS releases, scanner images to digests, Python tools to
hash-locked lock files, the project's own development dependencies to
`package-lock.json`, the YARA Forge rules to a release and its SHA-256, and
the YARA-X engine to a release and its SHA-256 in `.github/security/yara.json`.
ClamAV's signatures change too often to pin, so freshclam fetches and verifies
them on every run.

Dependabot proposes updates to npm, GitHub Actions, Docker images, and pip
locks once a version is a week old, and at once for a security advisory. The
Update YARA rules workflow proposes new YARA pins each week. A minor or patch
update, and the YARA pull request, merges itself once CI, Security and Malware
scan pass; a third-party major version waits for review.

## Releases

Pushing a `vX.Y.Z` tag runs the Publish workflow, which builds the VSIX in CI,
runs Security and Malware scan against that commit and VSIX, signs GitHub build
provenance with `actions/attest`, and creates the GitHub release carrying the
VSIX, the `<name>-<version>.sigstore.json` provenance bundle, and the security
and malware reports. The Visual Studio Marketplace upload is performed by hand
from the CI-built VSIX on the GitHub release.

### Verifying a download

Verify any downloaded VSIX against its signed build provenance:

```bash
gh attestation verify openpython-<version>.vsix --owner WilliamSmithEdward
```

Or offline using the provenance bundle attached to the GitHub release:

```bash
gh attestation verify openpython-<version>.vsix --bundle openpython-<version>.sigstore.json --owner WilliamSmithEdward
```

## Repository settings

<!-- repo-standards:begin security-settings. Copied from WilliamSmithEdward/repo-standards, templates/security/settings-block.md. Change it there; the weekly rescan fails a copy that differs. -->
- `main` accepts changes only through a pull request that passes
  **CI passed**, **Security passed** and **Malware scan passed**. The
  ruleset has no bypass, for the owner either, and refuses force-pushes and
  deleting the branch.
- A `v*` release tag cannot be moved or deleted once pushed, except by a
  repository admin.
- A workflow that uses an action not pinned to a full commit SHA fails to
  run. Workflow tokens are read-only unless a job is granted more for
  itself.
- Secret scanning with push protection, Dependabot alerts and security
  updates, and private vulnerability reporting are on.
<!-- repo-standards:end -->
