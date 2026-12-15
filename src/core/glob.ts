/** Minimal glob-to-RegExp matcher for exclude patterns (supports `*`, `**`, `?`, `{a,b}`). */

function collapseWildcards(seg: string): string {
  return seg.replace(/(?:\*\*\/)+/g, '**/').replace(/\*{3,}/g, '**');
}

function translateSegment(seg: string): string {
  const s = collapseWildcards(seg);
  let out = '';
  let i = 0;
  while (i < s.length) {
    const ch = s[i];
    if (ch === '*') {
      if (s[i + 1] === '*') {
        if (s[i + 2] === '/') {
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

/** Linear-time O(N*M) matcher for a single brace-free glob pattern (immune to ReDoS). */
function matchSimpleGlob(pattern: string, input: string): boolean {
  const p = collapseWildcards(pattern);
  const pLen = p.length;
  const sLen = input.length;
  // DP over pattern index: reachable[pi] = whether pattern[0..pi) matches input[0..si).
  let prev = new Uint8Array(pLen + 1);
  let next = new Uint8Array(pLen + 1);
  const propagateEpsilon = (arr: Uint8Array): void => {
    for (let pi = 0; pi < pLen; pi++) {
      if (!arr[pi]) continue;
      if (p[pi] === '*') {
        if (p[pi + 1] === '*') {
          if (p[pi + 2] === '/') {
            arr[pi + 3] = 1;
          } else {
            arr[pi + 2] = 1;
          }
        } else {
          arr[pi + 1] = 1;
        }
      }
    }
  };
  prev[0] = 1;
  propagateEpsilon(prev);

  for (let si = 0; si < sLen; si++) {
    const ch = input[si];
    next.fill(0);
    for (let pi = 0; pi < pLen; pi++) {
      if (!prev[pi]) continue;
      const pc = p[pi];
      if (pc === '*') {
        if (p[pi + 1] === '*') {
          if (p[pi + 2] === '/') {
            // `**/` matches any char and stays on `**/`, or finishes on `/`.
            next[pi] = 1;
            if (ch === '/') {
              next[pi + 3] = 1;
            }
          } else {
            next[pi] = 1;
            next[pi + 2] = 1;
          }
        } else if (ch !== '/') {
          next[pi] = 1;
          next[pi + 1] = 1;
        }
      } else if (pc === '?') {
        if (ch !== '/') {
          next[pi + 1] = 1;
        }
      } else if (pc === ch) {
        next[pi + 1] = 1;
      }
    }
    propagateEpsilon(next);
    const tmp = prev;
    prev = next;
    next = tmp;
  }
  return prev[pLen] === 1;
}

function expandBraces(glob: string, maxAlts = 64): string[] | undefined {
  let results = [''];
  let i = 0;
  while (i < glob.length) {
    const open = glob.indexOf('{', i);
    if (open < 0) {
      const tail = glob.slice(i);
      results = results.map((r) => r + tail);
      break;
    }
    const close = glob.indexOf('}', open + 1);
    if (close < 0) {
      const tail = glob.slice(i);
      results = results.map((r) => r + tail);
      break;
    }
    const prefix = glob.slice(i, open);
    const alts = glob.slice(open + 1, close).split(',');
    if (results.length * alts.length > maxAlts) {
      return undefined;
    }
    const expanded: string[] = [];
    for (const r of results) {
      for (const a of alts) {
        expanded.push(r + prefix + a);
      }
    }
    results = expanded;
    i = close + 1;
  }
  return results;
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
  const re = new RegExp(out);
  const expanded = expandBraces(normalized);
  if (expanded) {
    re.test = (input: string): boolean => {
      for (let k = 0; k < expanded.length; k++) {
        if (matchSimpleGlob(expanded[k], input)) {
          return true;
        }
      }
      return false;
    };
  }
  return re;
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
