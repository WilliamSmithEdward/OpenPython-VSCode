# Security Policy

## Supported Versions

Security fixes are released for the latest `1.x` version of OpenPython.

## Reporting a Vulnerability

Please report security vulnerabilities privately through GitHub Security Advisories at
https://github.com/WilliamSmithEdward/OpenPython-VSCode/security/advisories/new
rather than opening a public issue.

## Trust Model

- OpenPython has **zero third-party runtime dependencies** and makes no network requests.
- In untrusted workspaces, all external process execution (Python interpreter, debugger,
  `pytest`/`unittest`, `ruff`, `mypy`, `flake8`, `black`, and `cProfile`) is disabled while
  pure language intelligence remains available.
- Release `.vsix` artifacts are built in GitHub Actions and include a signed Sigstore
  provenance bundle (`openpython-<version>.sigstore.json`) on each GitHub Release.
