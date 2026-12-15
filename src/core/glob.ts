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

const enum NfaOp {
  Char = 0,
  AnyNonSlash = 1,
  Any = 2,
  Split = 3,
  Match = 4,
}

interface NfaState {
  op: NfaOp;
  ch: number;
  out1: number;
  out2: number;
}

interface CompiledGlobNfa {
  start: number;
  states: NfaState[];
}

/** Compiles a glob (supporting `*`, `**`, `?`, `{a,b}`) into a linear-size Thompson NFA. */
function compileGlobNfa(glob: string): CompiledGlobNfa {
  const states: NfaState[] = [];
  const add = (op: NfaOp, ch = 0, out1 = -1, out2 = -1): number => {
    states.push({ op, ch, out1, out2 });
    return states.length - 1;
  };
  const patch = (exits: number[], target: number): void => {
    for (let i = 0; i < exits.length; i++) {
      const idx = exits[i];
      if (idx >= 0) {
        states[idx].out1 = target;
      } else {
        states[~idx].out2 = target;
      }
    }
  };
  // Compiles a brace-free segment and returns { start, exits } where negative exit encodes `out2`.
  const compileSegment = (seg: string): { start: number; exits: number[] } => {
    const s = collapseWildcards(seg);
    let start = -1;
    let exits: number[] = [];
    const append = (fragStart: number, fragExits: number[]): void => {
      if (start < 0) {
        start = fragStart;
      } else {
        patch(exits, fragStart);
      }
      exits = fragExits;
    };
    let i = 0;
    while (i < s.length) {
      const ch = s[i];
      if (ch === '*') {
        if (s[i + 1] === '*') {
          if (s[i + 2] === '/') {
            // `**/` matches `(?:.*/)?`: either skip to next, or consume 0+ any chars then `/`.
            const any = add(NfaOp.Any);
            const slash = add(NfaOp.Char, 47);
            const loop = add(NfaOp.Split, 0, any, slash);
            states[any].out1 = loop;
            const entry = add(NfaOp.Split, 0, loop, -1);
            append(entry, [slash, ~entry]);
            i += 3;
          } else {
            const any = add(NfaOp.Any);
            const split = add(NfaOp.Split, 0, any, -1);
            states[any].out1 = split;
            append(split, [~split]);
            i += 2;
          }
        } else {
          const anyNs = add(NfaOp.AnyNonSlash);
          const split = add(NfaOp.Split, 0, anyNs, -1);
          states[anyNs].out1 = split;
          append(split, [~split]);
          i++;
        }
      } else if (ch === '?') {
        const st = add(NfaOp.AnyNonSlash);
        append(st, [st]);
        i++;
      } else {
        const st = add(NfaOp.Char, ch.charCodeAt(0));
        append(st, [st]);
        i++;
      }
    }
    if (start < 0) {
      const eps = add(NfaOp.Split, 0, -1, -1);
      return { start: eps, exits: [eps] };
    }
    return { start, exits };
  };

  let start = -1;
  let exits: number[] = [];
  const append = (fragStart: number, fragExits: number[]): void => {
    if (start < 0) {
      start = fragStart;
    } else {
      patch(exits, fragStart);
    }
    exits = fragExits;
  };

  let i = 0;
  while (i < glob.length) {
    if (glob[i] === '{') {
      const end = glob.indexOf('}', i + 1);
      if (end > i) {
        const alts = glob.slice(i + 1, end).split(',');
        const frags = alts.map(compileSegment);
        let altStart = frags[0].start;
        const altExits: number[] = [...frags[0].exits];
        for (let k = 1; k < frags.length; k++) {
          altStart = add(NfaOp.Split, 0, altStart, frags[k].start);
          for (let e = 0; e < frags[k].exits.length; e++) {
            altExits.push(frags[k].exits[e]);
          }
        }
        append(altStart, altExits);
        i = end + 1;
        continue;
      }
      const st = add(NfaOp.Char, 123);
      append(st, [st]);
      i++;
    } else {
      const nextBrace = glob.indexOf('{', i);
      const end = nextBrace === -1 ? glob.length : nextBrace;
      const frag = compileSegment(glob.slice(i, end));
      append(frag.start, frag.exits);
      i = end;
    }
  }

  const matchState = add(NfaOp.Match);
  if (start < 0) {
    start = matchState;
  } else {
    patch(exits, matchState);
  }
  return { start, states };
}

/** Linear-time O(N*M) Thompson NFA simulator (immune to ReDoS regardless of brace count). */
function matchGlobNfa(nfa: CompiledGlobNfa, input: string): boolean {
  const { states, start } = nfa;
  const count = states.length;
  const seen = new Int32Array(count);
  let stamp = 1;
  let curr: number[] = [];
  let next: number[] = [];
  const stack: number[] = [];

  const addState = (list: number[], id: number, curStamp: number): void => {
    if (id < 0 || seen[id] === curStamp) return;
    stack.length = 0;
    stack.push(id);
    while (stack.length > 0) {
      const s = stack.pop()!;
      if (s < 0 || seen[s] === curStamp) continue;
      seen[s] = curStamp;
      const st = states[s];
      if (st.op === NfaOp.Split) {
        if (st.out2 >= 0) stack.push(st.out2);
        if (st.out1 >= 0) stack.push(st.out1);
      } else {
        list.push(s);
      }
    }
  };

  addState(curr, start, stamp);
  for (let i = 0; i < input.length && curr.length > 0; i++) {
    const ch = input.charCodeAt(i);
    stamp++;
    next.length = 0;
    for (let k = 0; k < curr.length; k++) {
      const st = states[curr[k]];
      if (
        (st.op === NfaOp.Char && st.ch === ch)
        || (st.op === NfaOp.AnyNonSlash && ch !== 47)
        || st.op === NfaOp.Any
      ) {
        addState(next, st.out1, stamp);
      }
    }
    const tmp = curr;
    curr = next;
    next = tmp;
  }

  for (let k = 0; k < curr.length; k++) {
    if (states[curr[k]].op === NfaOp.Match) {
      return true;
    }
  }
  return false;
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
  const nfa = compileGlobNfa(normalized);
  re.test = (input: string): boolean => matchGlobNfa(nfa, input);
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
