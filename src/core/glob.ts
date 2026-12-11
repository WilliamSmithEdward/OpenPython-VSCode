/** Minimal glob-to-RegExp matcher for exclude patterns (supports `*`, `**`, `?`, `{a,b}`). */

function translateSegment(seg: string): string {
  let out = '';
  let i = 0;
  while (i < seg.length) {
    const ch = seg[i];
    if (ch === '*') {
      if (seg[i + 1] === '*') {
        if (seg[i + 2] === '/') {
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
    } else if (/[.+^$|()[\]\\{}]/.test(ch)) {
      out += `\\${ch}`;
      i++;
    } else {
      out += ch;
      i++;
    }
  }
  return out;
}

export function globToRegExp(glob: string): RegExp {
  const normalized = glob.replace(/\\/g, '/');
  let out = '^';
  let i = 0;
  while (i < normalized.length) {
    const ch = normalized[i];
    if (ch === '{') {
      const end = normalized.indexOf('}', i + 1);
      if (end > i) {
        const alts = normalized.slice(i + 1, end).split(',').map(translateSegment);
        out += `(?:${alts.join('|')})`;
        i = end + 1;
      } else {
        out += '\\{';
        i++;
      }
    } else {
      const nextBrace = normalized.indexOf('{', i);
      const end = nextBrace === -1 ? normalized.length : nextBrace;
      out += translateSegment(normalized.slice(i, end));
      i = end;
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
