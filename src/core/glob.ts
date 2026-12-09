/** Minimal glob-to-RegExp matcher for exclude patterns (supports `*`, `**`, `?`, `{a,b}`). */

export function globToRegExp(glob: string): RegExp {
  const normalized = glob.replace(/\\/g, '/');
  let out = '^';
  let i = 0;
  while (i < normalized.length) {
    const ch = normalized[i];
    if (ch === '*') {
      if (normalized[i + 1] === '*') {
        if (normalized[i + 2] === '/') {
          out += '(?:.*/)?';
          i += 3;
        } else {
          out += '.*';
          i += 2;
        }
      } else {
        out += '[^/]*';
        i++;
      }
    } else if (ch === '?') {
      out += '[^/]';
      i++;
    } else if (ch === '{') {
      const end = normalized.indexOf('}', i + 1);
      if (end > i) {
        const alts = normalized.slice(i + 1, end).split(',').map((part) => part.replace(/[.+^$|()[\]\\*?{}]/g, '\\$&'));
        out += `(?:${alts.join('|')})`;
        i = end + 1;
      } else {
        out += '\\{';
        i++;
      }
    } else if (/[.+^$|()[\]\\{}]/.test(ch)) {
      out += `\\${ch}`;
      i++;
    } else {
      out += ch;
      i++;
    }
  }
  out += '$';
  return new RegExp(out);
}

export function matchesAny(relativePath: string, patterns: readonly RegExp[]): boolean {
  const normalized = relativePath.replace(/\\/g, '/');
  for (let i = 0; i < patterns.length; i++) {
    if (patterns[i].test(normalized)) {
      return true;
    }
  }
  return false;
}
