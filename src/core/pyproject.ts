/**
 * Pure parsers for `pyproject.toml` (`[project.scripts]`, `dependencies`) and
 * `requirements.txt`, plus `.dist-info/METADATA` version extraction.
 */

export interface PyprojectScript {
  name: string;
  target: string;
  line: number;
}

export interface DependencyRef {
  name: string;
  normalized: string;
  line: number;
  startCol: number;
  endCol: number;
}

export function normalizePkgName(name: string): string {
  return name.toLowerCase().replace(/[-_.]+/g, '-');
}

/** Parses `[project.scripts]` entries from a `pyproject.toml` file. */
export function pyprojectScripts(toml: string): PyprojectScript[] {
  const out: PyprojectScript[] = [];
  const lines = toml.split(/\r?\n/);
  let inScripts = false;
  for (let i = 0; i < lines.length; i++) {
    const trimmed = lines[i].trim();
    if (trimmed.startsWith('[')) {
      inScripts = trimmed === '[project.scripts]';
      continue;
    }
    if (!inScripts || !trimmed || trimmed.startsWith('#')) {
      continue;
    }
    const m = /^([A-Za-z0-9_.-]+)\s*=\s*["']([^"']+)["']/.exec(trimmed);
    if (m) {
      out.push({ name: m[1], target: m[2], line: i });
    }
  }
  return out;
}

/** Extracts dependency package names and positions from `pyproject.toml` or `requirements.txt`. */
export function dependencyRefs(text: string, isToml: boolean): DependencyRef[] {
  const out: DependencyRef[] = [];
  const lines = text.split(/\r?\n/);
  if (!isToml) {
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('#') || trimmed.startsWith('-')) {
        continue;
      }
      const m = /^([A-Za-z0-9_.-]+)/.exec(trimmed);
      if (m) {
        const startCol = line.indexOf(m[1]);
        out.push({ name: m[1], normalized: normalizePkgName(m[1]), line: i, startCol, endCol: line.trimEnd().length });
      }
    }
    return out;
  }

  let inDeps = false;
  const scanLine = (line: string, lineIdx: number, startCol: number): boolean => {
    let i = startCol;
    let closed = false;
    while (i < line.length) {
      const ch = line[i];
      if (ch === '#') {
        break;
      }
      if (ch === ']') {
        closed = true;
        break;
      }
      if (ch === '"' || ch === "'") {
        const endQ = line.indexOf(ch, i + 1);
        if (endQ < 0) break;
        const inner = line.slice(i + 1, endQ).trim();
        const m = /^([A-Za-z0-9_.-]+)/.exec(inner);
        if (m) {
          out.push({ name: m[1], normalized: normalizePkgName(m[1]), line: lineIdx, startCol: i, endCol: endQ + 1 });
        }
        i = endQ + 1;
        continue;
      }
      i++;
    }
    return closed;
  };

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) {
      continue;
    }
    const header = /^dependencies\s*=\s*\[/.exec(trimmed);
    if (header) {
      const bracketIdx = line.indexOf('[');
      const closed = scanLine(line, i, bracketIdx + 1);
      inDeps = !closed;
      continue;
    }
    if (inDeps) {
      const closed = scanLine(line, i, 0);
      if (closed) {
        inDeps = false;
      }
    }
  }
  return out;
}

/** Extracts `Name` and `Version` from a `.dist-info/METADATA` file. */
export function parseDistInfoMetadata(metadata: string): { name: string; version: string } | undefined {
  let name: string | undefined;
  let version: string | undefined;
  for (const line of metadata.split(/\r?\n/)) {
    if (!line) break; // End of RFC 822 headers
    if (line.startsWith('Name:')) name = line.slice(5).trim();
    else if (line.startsWith('Version:')) version = line.slice(8).trim();
    if (name && version) break;
  }
  return name && version ? { name: normalizePkgName(name), version } : undefined;
}
