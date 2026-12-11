/**
 * Checks syntax constructs against a target Python `major.minor` version
 * (3.8 through 3.15), and extracts the minimum Python version from
 * `pyproject.toml` (`requires-python`) or `.python-version`.
 */
import { walk, type Module, type SyntaxError } from './ast';

export interface PyVersion {
  major: number;
  minor: number;
}

export function parseVersion(text: string): PyVersion | undefined {
  const m = /^(\d+)\.(\d+)/.exec(text.trim());
  return m ? { major: Number(m[1]), minor: Number(m[2]) } : undefined;
}

export function versionLt(a: PyVersion, b: PyVersion): boolean {
  return a.major !== b.major ? a.major < b.major : a.minor < b.minor;
}

/**
 * Extracts the lowest Python `major.minor` allowed by a PEP 440 `requires-python`
 * specifier (e.g., `">=3.10"`, `">=3.9,<3.13"`, `"~=3.11.0"`, `"==3.12.*"`).
 */
export function lowestRequiresPython(spec: string): string | undefined {
  let lowest: PyVersion | undefined;
  for (const part of spec.split(',')) {
    const m = /^\s*(?:>=|==|~=|===)\s*(\d+\.\d+)/.exec(part);
    if (m) {
      const v = parseVersion(m[1]);
      if (v && (!lowest || versionLt(v, lowest))) {
        lowest = v;
      }
    }
  }
  return lowest ? `${lowest.major}.${lowest.minor}` : undefined;
}

/** Reads `requires-python` from a `pyproject.toml` string without a TOML dependency. */
export function requiresPythonFromPyproject(toml: string): string | undefined {
  const m = /^\s*requires-python\s*=\s*["']([^"']+)["']/m.exec(toml);
  return m ? lowestRequiresPython(m[1]) : undefined;
}

export function versionErrors(module: Module, target: string): SyntaxError[] {
  const ver = parseVersion(target);
  if (!ver) {
    return [];
  }
  const errors: SyntaxError[] = [];
  const requireVer = (major: number, minor: number, feature: string, start: number, end: number): void => {
    if (versionLt(ver, { major, minor })) {
      errors.push({
        message: `${feature} requires Python ${major}.${minor} or later (project targets ${ver.major}.${ver.minor})`,
        start,
        end,
      });
    }
  };

  walk(module, (node) => {
    switch (node.kind) {
      case 'NamedExpr':
        requireVer(3, 8, 'Assignment expressions (:=)', node.start, node.end);
        break;
      case 'Match':
        requireVer(3, 10, 'match statements', node.start, node.start + 5);
        break;
      case 'ExceptHandler':
        if (node.star) {
          requireVer(3, 11, "Exception groups ('except*')", node.start, node.start + 7);
        }
        if (node.type?.kind === 'Tuple' && !node.type.paren) {
          requireVer(3, 14, 'Unparenthesized except types (PEP 758)', node.type.start, node.type.end);
        }
        break;
      case 'TypeAlias':
        requireVer(3, 12, 'type alias statements (PEP 695)', node.start, node.name.end);
        break;
      case 'FunctionDef':
      case 'ClassDef':
        if (node.typeParams.length > 0) {
          const first = node.typeParams[0];
          const last = node.typeParams[node.typeParams.length - 1];
          requireVer(3, 12, 'Type parameter syntax (PEP 695)', first.start, last.end);
        }
        break;
      case 'TypeParam':
        if (node.default) {
          requireVer(3, 13, 'Type parameter defaults (PEP 696)', node.default.start, node.default.end);
        }
        break;
      case 'Literal':
        if (node.type === 'str' && /^[rR]?[tT]['"]|^[tT][rR]['"]/.test(node.raw)) {
          requireVer(3, 14, 'Template string literals (PEP 750)', node.start, node.end);
        }
        break;
      case 'Import':
      case 'ImportFrom':
        if (node.lazy) {
          requireVer(3, 15, 'Lazy imports (PEP 810)', node.start, node.start + 4);
        }
        break;
      case 'Comprehension':
        if (node.unpacked || node.element.kind === 'Starred') {
          requireVer(3, 15, 'Unpacking in comprehensions (PEP 798)', node.start, node.end);
        }
        break;
    }
  });

  return errors;
}
