/**
 * Tolerant recursive-descent parser for Python 3.8–3.15.
 *
 * Never throws; records syntax errors and recovers at statement/block boundaries
 * so incomplete code while typing still produces a usable syntax tree.
 * Guards nesting depth so pathological inputs never overflow the call stack.
 */
import type {
  Alias, Arg, Assign, Attribute, Call, ClassDef, CompClause, Compare, Decorator,
  DictItem, ExceptHandler, Expr, FunctionDef, Ident, If, ImportFrom, Literal,
  Match, MatchCase, Missing, Module, Name, Param, Stmt, SyntaxError, TypeAlias,
  TypeParam, WithItem,
} from './ast';
import { lex, type Comment, type Token } from './lexer';

const MAX_DEPTH = 120;

const AUG_OPS = new Set([
  '+=', '-=', '*=', '@=', '/=', '//=', '%=', '**=', '&=', '|=', '^=', '>>=', '<<=',
]);

const COMPARE_OPS = new Set(['<', '>', '==', '>=', '<=', '!=', '<>', 'in', 'is']);

export interface ParseResult {
  module: Module;
  tokens: Token[];
  comments: Comment[];
  errors: SyntaxError[];
  /** True when recursion depth limit was exceeded and the file was left unparsed. */
  tooDeep?: boolean;
}

export function parse(src: string): ParseResult {
  return parseInternal(src, 0);
}

function parseInternal(src: string, initialDepth: number): ParseResult {
  const { tokens, comments, errors } = lex(src);
  let idx = 0;
  let depth = initialDepth;
  let tooDeep = false;

  const peek = (offset = 0): Token => tokens[Math.min(idx + offset, tokens.length - 1)];
  const at = (kind: Token['kind'], value?: string): boolean => {
    const t = peek();
    return t.kind === kind && (value === undefined || t.value === value);
  };
  const atSoft = (word: string): boolean => peek().kind === 'NAME' && peek().value === word;

  const advance = (): Token => {
    const t = peek();
    if (idx < tokens.length - 1) {
      idx++;
    }
    return t;
  };

  const match = (kind: Token['kind'], value?: string): Token | undefined =>
    at(kind, value) ? advance() : undefined;

  const error = (message: string, token = peek()): void => {
    errors.push({ message, start: token.start, end: Math.max(token.end, token.start) });
  };

  const expect = (kind: Token['kind'], value?: string, message?: string): Token => {
    if (at(kind, value)) {
      return advance();
    }
    const t = peek();
    error(message ?? `Expected ${value ? `'${value}'` : kind}`, t);
    return { kind, value: value ?? '', start: t.start, end: t.start };
  };

  const missing = (atToken = peek()): Missing => ({
    kind: 'Missing',
    start: atToken.start,
    end: atToken.start,
  });

  const skipNewlines = (): void => {
    while (at('NEWLINE')) {
      advance();
    }
  };

  const syncToLineEnd = (): void => {
    while (!at('NEWLINE') && !at('DEDENT') && !at('EOF')) {
      advance();
    }
    match('NEWLINE');
  };

  const enter = (): boolean => {
    if (++depth > MAX_DEPTH) {
      tooDeep = true;
      depth--;
      return false;
    }
    return true;
  };
  const leave = (): void => {
    depth--;
  };

  const parseIdent = (): Ident => {
    const t = peek();
    if (t.kind === 'NAME') {
      advance();
      return { kind: 'Ident', name: t.value, start: t.start, end: t.end };
    }
    error('Expected identifier', t);
    return { kind: 'Ident', name: '', start: t.start, end: t.start };
  };

  /** Parse PEP 695 type parameter list `[T, *Ts, **P]`. */
  const parseTypeParams = (): TypeParam[] => {
    if (!match('OP', '[')) {
      return [];
    }
    const params: TypeParam[] = [];
    while (!at('OP', ']') && !at('EOF')) {
      const start = peek().start;
      let paramKind: TypeParam['paramKind'] = 'typevar';
      if (match('OP', '**')) {
        paramKind = 'paramspec';
      } else if (match('OP', '*')) {
        paramKind = 'typevartuple';
      }
      const name = parseIdent();
      let bound: Expr | undefined;
      if (paramKind === 'typevar' && match('OP', ':')) {
        bound = parseExpr();
      }
      let def: Expr | undefined;
      if (match('OP', '=')) {
        def = paramKind === 'typevartuple' ? parseStarNamedExpr() : parseExpr();
      }
      const end = (def ?? bound ?? name).end;
      params.push({ kind: 'TypeParam', paramKind, name, bound, default: def, start, end });
      if (!match('OP', ',')) {
        break;
      }
    }
    expect('OP', ']', "Expected ']'");
    return params;
  };

  /** Parse function/lambda parameters until `close` token (`)` or `:`). */
  const parseParams = (closeOp: string, allowAnnotations: boolean): Param[] => {
    const params: Param[] = [];
    let posOnly = false;
    let kwOnly = false;
    while (!at('OP', closeOp) && !at('EOF') && !at('NEWLINE')) {
      const start = peek().start;
      if (match('OP', '/')) {
        // Mark all preceding parameters as positional-only.
        for (const p of params) {
          p.posOnly = true;
        }
        posOnly = false;
        if (!match('OP', ',')) {
          break;
        }
        continue;
      }
      let star: '*' | '**' | undefined;
      if (match('OP', '**')) {
        star = '**';
      } else if (match('OP', '*')) {
        if (at('OP', ',') || at('OP', closeOp)) {
          kwOnly = true;
          if (!match('OP', ',')) {
            break;
          }
          continue;
        }
        star = '*';
      }
      const name = parseIdent();
      let annotation: Expr | undefined;
      if (allowAnnotations && match('OP', ':')) {
        if (star === '*' && match('OP', '*')) {
          const sStart = peek(-1).start;
          const inner = parseExpr();
          annotation = { kind: 'Starred', value: inner, start: sStart, end: inner.end };
        } else {
          annotation = parseExpr();
        }
      }
      let def: Expr | undefined;
      if (match('OP', '=')) {
        def = parseExpr();
      }
      const end = (def ?? annotation ?? name).end;
      params.push({
        kind: 'Param',
        name,
        annotation,
        default: def,
        star,
        posOnly: posOnly || undefined,
        kwOnly: kwOnly || undefined,
        start,
        end,
      });
      if (star === '*') {
        kwOnly = true;
      }
      if (!match('OP', ',')) {
        break;
      }
    }
    return params;
  };

  /** Parse call or class-base argument list until `)`. */
  const parseArgs = (): Arg[] => {
    const args: Arg[] = [];
    while (!at('OP', ')') && !at('EOF')) {
      const start = peek().start;
      if (match('OP', '**')) {
        const value = parseExpr();
        args.push({ kind: 'Arg', value, star: '**', start, end: value.end });
      } else if (match('OP', '*')) {
        const value = parseExpr();
        if (at('KEYWORD', 'for') || (at('KEYWORD', 'async') && peek(1).kind === 'KEYWORD' && peek(1).value === 'for')) {
          const clauses = parseCompClauses();
          const starred: Expr = { kind: 'Starred', value, start, end: value.end };
          const comp: Expr = {
            kind: 'Comprehension',
            compKind: 'gen',
            element: starred,
            clauses,
            start,
            end: clauses[clauses.length - 1]?.end ?? value.end,
          };
          args.push({ kind: 'Arg', value: comp, start, end: comp.end });
        } else {
          args.push({ kind: 'Arg', value, star: '*', start, end: value.end });
        }
      } else if (peek().kind === 'NAME' && peek(1).kind === 'OP' && peek(1).value === '=') {
        const nameTok = advance();
        advance(); // '='
        const value = parseExpr();
        args.push({
          kind: 'Arg',
          name: { kind: 'Ident', name: nameTok.value, start: nameTok.start, end: nameTok.end },
          value,
          start,
          end: value.end,
        });
      } else {
        let value = parseNamedExpr();
        if (at('KEYWORD', 'for') || (at('KEYWORD', 'async') && peek(1).kind === 'KEYWORD' && peek(1).value === 'for')) {
          const clauses = parseCompClauses();
          value = {
            kind: 'Comprehension',
            compKind: 'gen',
            element: value,
            clauses,
            start: value.start,
            end: clauses[clauses.length - 1]?.end ?? value.end,
          };
        }
        args.push({ kind: 'Arg', value, start, end: value.end });
      }
      if (!match('OP', ',')) {
        break;
      }
    }
    return args;
  };

  /** Parse embedded `{expr}` expressions inside an f-string or t-string literal. */
  const parseFStringParts = (raw: string, baseStart: number): Expr[] => {
    const parts: Expr[] = [];
    let i = 0;
    // Skip prefix and opening quotes.
    while (i < raw.length && raw[i] !== "'" && raw[i] !== '"') {
      i++;
    }
    const isRawString = raw.slice(0, i).toLowerCase().includes('r');
    const quote = raw[i];
    const triple = raw[i + 1] === quote && raw[i + 2] === quote;
    const delim = triple ? quote.repeat(3) : quote;
    const contentStart = i + delim.length;
    const closed = raw.length >= contentStart + delim.length && raw.endsWith(delim);
    const endLimit = closed ? raw.length - delim.length : raw.length;
    i = contentStart;

    const scanRange = (rangeStart: number, rangeEnd: number, specDepth: number): void => {
      let i = rangeStart;
      while (i < rangeEnd) {
        const ch = raw[i];
        if (ch === '\\') {
          const next = raw[i + 1];
          if (!isRawString && next === 'N' && raw[i + 2] === '{') {
            const closeBrace = raw.indexOf('}', i + 3);
            if (closeBrace >= 0 && closeBrace < rangeEnd) {
              i = closeBrace + 1;
              continue;
            }
          }
          if (next === '\\' || next === "'" || next === '"' || next === '\n' || next === '\r') {
            i += 2;
          } else {
            i++;
          }
          continue;
        }
        if (ch === '{') {
          if (raw[i + 1] === '{') {
            i += 2;
            continue;
          }
          const exprStart = i + 1;
          let braceDepth = 1;
          let parenDepth = 0;
          let exprEnd = exprStart;
          let j = exprStart;
          let inQuote: string | undefined;
          let inTriple = false;
          let foundColonOrConv = -1;
          let formatSpecStart = -1;
          let specEnd = rangeEnd;

          while (j < rangeEnd && braceDepth > 0) {
            const c = raw[j];
            if (inQuote) {
              if (c === '\\') {
                j += 2;
                continue;
              }
              if (c === inQuote) {
                if (inTriple) {
                  if (raw[j + 1] === inQuote && raw[j + 2] === inQuote) {
                    inQuote = undefined;
                    j += 3;
                    continue;
                  }
                } else {
                  inQuote = undefined;
                  j++;
                  continue;
                }
              }
              j++;
              continue;
            }
            if (foundColonOrConv < 0 && c === '#') {
              while (j < rangeEnd && raw[j] !== '\n') {
                j++;
              }
              continue;
            }
            if (foundColonOrConv < 0 && (c === "'" || c === '"')) {
              inQuote = c;
              inTriple = raw[j + 1] === c && raw[j + 2] === c;
              j += inTriple ? 3 : 1;
              continue;
            }
            if (foundColonOrConv < 0 && (c === '(' || c === '[')) {
              parenDepth++;
            } else if (foundColonOrConv < 0 && (c === ')' || c === ']')) {
              parenDepth--;
            } else if (c === '{') {
              braceDepth++;
            } else if (c === '}') {
              braceDepth--;
              if (braceDepth === 0) {
                exprEnd = foundColonOrConv >= 0 ? foundColonOrConv : j;
                specEnd = j;
                j++;
                break;
              }
            } else if (braceDepth === 1 && parenDepth === 0) {
              if (foundColonOrConv < 0 && c === '!' && (raw[j + 1] === 'r' || raw[j + 1] === 's' || raw[j + 1] === 'a')) {
                foundColonOrConv = j;
              } else if (c === ':') {
                if (foundColonOrConv < 0) {
                  foundColonOrConv = j;
                }
                if (formatSpecStart < 0) {
                  formatSpecStart = j + 1;
                }
              }
            }
            j++;
          }

          if (braceDepth > 0) {
            exprEnd = foundColonOrConv >= 0 ? foundColonOrConv : j;
            specEnd = j;
          }
          let inner = raw.slice(exprStart, exprEnd);
          // Handle Python 3.8+ f-string debug specifier `f"{x=}"`.
          const eqMatch = /=\s*$/.exec(inner);
          if (eqMatch && !/[=!<>]=\s*$/.test(inner)) {
            inner = inner.slice(0, eqMatch.index);
          }
          const trimmed = inner.trim();
          if (trimmed.length > 0 && depth < MAX_DEPTH - 5) {
            const leadSpaces = inner.length - inner.trimStart().length;
            const sub = parseInternal(trimmed, depth + 1);
            const offset = baseStart + exprStart + leadSpaces;
            const shift = (root: unknown): void => {
              const stack: unknown[] = [root];
              while (stack.length > 0) {
                const n = stack.pop();
                if (!n || typeof n !== 'object') {
                  continue;
                }
                if (Array.isArray(n)) {
                  for (let k = n.length - 1; k >= 0; k--) {
                    stack.push(n[k]);
                  }
                  continue;
                }
                const rec = n as Record<string, unknown>;
                if (typeof rec.start === 'number') {
                  rec.start += offset;
                }
                if (typeof rec.end === 'number') {
                  rec.end += offset;
                }
                if (typeof rec.dotEnd === 'number') {
                  rec.dotEnd += offset;
                }
                if (typeof rec.argsStart === 'number') {
                  rec.argsStart += offset;
                }
                for (const k in rec) {
                  if (typeof rec[k] === 'object' && rec[k] !== null) {
                    stack.push(rec[k]);
                  }
                }
              }
            };
            const firstStmt = sub.module.body[0];
            if (firstStmt?.kind === 'ExprStmt') {
              shift(firstStmt.value);
              parts.push(firstStmt.value);
            }
          }
          if (formatSpecStart >= 0 && formatSpecStart < specEnd && specDepth < 8) {
            scanRange(formatSpecStart, specEnd, specDepth + 1);
          }
          i = j;
          continue;
        }
        i++;
      }
    };
    scanRange(i, endLimit, 0);
    return parts;
  };

  const parseCompClauses = (): CompClause[] => {
    const clauses: CompClause[] = [];
    while (at('KEYWORD', 'for') || (at('KEYWORD', 'async') && peek(1).kind === 'KEYWORD' && peek(1).value === 'for')) {
      const start = peek().start;
      const isAsync = match('KEYWORD', 'async') !== undefined;
      expect('KEYWORD', 'for');
      const target = parseTargetList();
      expect('KEYWORD', 'in');
      const iter = parseOrExpr();
      const ifs: Expr[] = [];
      while (match('KEYWORD', 'if')) {
        ifs.push(parseOrExpr());
      }
      const end = (ifs[ifs.length - 1] ?? iter).end;
      clauses.push({ kind: 'CompClause', isAsync, target, iter, ifs, start, end });
    }
    return clauses;
  };

  /** Parse a target list (for `for target in ...`), stopping before `in`. */
  const parseTargetList = (): Expr => {
    const first = parseStarredOrPrimary();
    if (!at('OP', ',')) {
      return first;
    }
    const items: Expr[] = [first];
    while (match('OP', ',')) {
      if (at('KEYWORD', 'in') || at('OP', ':') || at('NEWLINE') || at('EOF')) {
        break;
      }
      items.push(parseStarredOrPrimary());
    }
    return { kind: 'Tuple', items, start: first.start, end: items[items.length - 1].end };
  };

  const parseStarredOrPrimary = (): Expr => {
    if (match('OP', '*')) {
      const starTok = peek(-1);
      const value = parsePrimary();
      return { kind: 'Starred', value, start: starTok.start, end: value.end };
    }
    return parsePrimary();
  };

  const parseAtom = (): Expr => {
    if (!enter()) {
      return missing();
    }
    try {
      const t = peek();
      if (t.kind === 'NAME') {
        advance();
        return { kind: 'Name', name: t.value, start: t.start, end: t.end } satisfies Name;
      }
      if (t.kind === 'KEYWORD') {
        if (t.value === 'True' || t.value === 'False') {
          advance();
          return { kind: 'Literal', type: 'bool', raw: t.value, start: t.start, end: t.end };
        }
        if (t.value === 'None') {
          advance();
          return { kind: 'Literal', type: 'none', raw: t.value, start: t.start, end: t.end };
        }
      }
      if (t.kind === 'OP' && t.value === '...') {
        advance();
        return { kind: 'Literal', type: 'ellipsis', raw: '...', start: t.start, end: t.end };
      }
      if (t.kind === 'NUMBER') {
        advance();
        const raw = t.value;
        const type: Literal['type'] = /[jJ]$/.test(raw) ? 'complex'
          : (raw.includes('.') || (!/^0[xXbBoO]/.test(raw) && /[eE]/.test(raw))) ? 'float' : 'int';
        return { kind: 'Literal', type, raw, start: t.start, end: t.end };
      }
      if (t.kind === 'STRING') {
        advance();
        let end = t.end;
        let raw = t.value;
        const parts: Expr[] = [];
        const collectParts = (tok: Token): void => {
          const prefix = tok.value.slice(0, tok.value.search(/['"]/)).toLowerCase();
          if (prefix.includes('f') || prefix.includes('t')) {
            for (const part of parseFStringParts(tok.value, tok.start)) {
              parts.push(part);
            }
          }
        };
        collectParts(t);
        // Implicit string literal concatenation.
        while (at('STRING')) {
          const nextStr = advance();
          raw += nextStr.value;
          end = nextStr.end;
          collectParts(nextStr);
        }
        const prefix = t.value.slice(0, t.value.search(/['"]/)).toLowerCase();
        const type: Literal['type'] = prefix.includes('b') ? 'bytes' : 'str';
        return { kind: 'Literal', type, raw, parts: parts.length > 0 ? parts : undefined, start: t.start, end };
      }
      if (match('OP', '(')) {
        if (match('OP', ')')) {
          return { kind: 'Tuple', items: [], paren: true, start: t.start, end: peek(-1).end };
        }
        if (at('KEYWORD', 'yield')) {
          const y = parseYieldExpr();
          const close = expect('OP', ')');
          y.paren = true;
          y.start = t.start;
          y.end = close.end;
          return y;
        }
        const first = parseStarNamedExpr();
        if (at('KEYWORD', 'for') || (at('KEYWORD', 'async') && peek(1).kind === 'KEYWORD' && peek(1).value === 'for')) {
          const clauses = parseCompClauses();
          const close = expect('OP', ')');
          return { kind: 'Comprehension', compKind: 'gen', element: first, clauses, paren: true, start: t.start, end: close.end };
        }
        if (match('OP', ',')) {
          const items: Expr[] = [first];
          while (!at('OP', ')') && !at('EOF')) {
            items.push(parseStarNamedExpr());
            if (!match('OP', ',')) {
              break;
            }
          }
          const close = expect('OP', ')');
          return { kind: 'Tuple', items, paren: true, start: t.start, end: close.end };
        }
        const close = expect('OP', ')');
        first.paren = true;
        if (first.kind !== 'Name' && first.kind !== 'Literal') {
          first.start = t.start;
          first.end = close.end;
        }
        return first;
      }
      if (match('OP', '[')) {
        if (match('OP', ']')) {
          return { kind: 'List', items: [], start: t.start, end: peek(-1).end };
        }
        const first = parseStarNamedExpr();
        if (at('KEYWORD', 'for') || (at('KEYWORD', 'async') && peek(1).kind === 'KEYWORD' && peek(1).value === 'for')) {
          const clauses = parseCompClauses();
          const close = expect('OP', ']');
          return { kind: 'Comprehension', compKind: 'list', element: first, clauses, start: t.start, end: close.end };
        }
        const items: Expr[] = [first];
        while (match('OP', ',')) {
          if (at('OP', ']') || at('EOF')) {
            break;
          }
          items.push(parseStarNamedExpr());
        }
        const close = expect('OP', ']');
        return { kind: 'List', items, start: t.start, end: close.end };
      }
      if (match('OP', '{')) {
        if (match('OP', '}')) {
          return { kind: 'Dict', items: [], start: t.start, end: peek(-1).end };
        }
        if (match('OP', '**')) {
          const starStart = peek(-1).start;
          const val = parseOrExpr();
          if (at('KEYWORD', 'for') || (at('KEYWORD', 'async') && peek(1).kind === 'KEYWORD' && peek(1).value === 'for')) {
            const clauses = parseCompClauses();
            const close = expect('OP', '}');
            return { kind: 'Comprehension', compKind: 'dict', element: val, unpacked: true, clauses, start: t.start, end: close.end };
          }
          const items: DictItem[] = [{ kind: 'DictItem', value: val, start: starStart, end: val.end }];
          if (match('OP', ',')) {
            return parseDictTail(t.start, items);
          }
          const close = expect('OP', '}');
          return { kind: 'Dict', items, start: t.start, end: close.end };
        }
        const first = parseStarNamedExpr();
        if (match('OP', ':')) {
          const val = parseExpr();
          if (at('KEYWORD', 'for') || (at('KEYWORD', 'async') && peek(1).kind === 'KEYWORD' && peek(1).value === 'for')) {
            const clauses = parseCompClauses();
            const close = expect('OP', '}');
            return { kind: 'Comprehension', compKind: 'dict', element: first, value: val, clauses, start: t.start, end: close.end };
          }
          const items: DictItem[] = [{ kind: 'DictItem', key: first, value: val, start: first.start, end: val.end }];
          if (match('OP', ',')) {
            return parseDictTail(t.start, items);
          }
          const close = expect('OP', '}');
          return { kind: 'Dict', items, start: t.start, end: close.end };
        }
        if (at('KEYWORD', 'for') || (at('KEYWORD', 'async') && peek(1).kind === 'KEYWORD' && peek(1).value === 'for')) {
          const clauses = parseCompClauses();
          const close = expect('OP', '}');
          return { kind: 'Comprehension', compKind: 'set', element: first, clauses, start: t.start, end: close.end };
        }
        const items: Expr[] = [first];
        while (match('OP', ',')) {
          if (at('OP', '}') || at('EOF')) {
            break;
          }
          items.push(parseStarNamedExpr());
        }
        const close = expect('OP', '}');
        return { kind: 'Set', items, start: t.start, end: close.end };
      }

      error(`Unexpected token '${t.value || t.kind}'`, t);
      return missing(t);
    } finally {
      leave();
    }
  };

  const parseDictTail = (start: number, items: DictItem[]): Expr => {
    while (!at('OP', '}') && !at('EOF')) {
      const itemStart = peek().start;
      if (match('OP', '**')) {
        const value = parseOrExpr();
        items.push({ kind: 'DictItem', value, start: itemStart, end: value.end });
      } else {
        const key = parseExpr();
        expect('OP', ':');
        const value = parseExpr();
        items.push({ kind: 'DictItem', key, value, start: itemStart, end: value.end });
      }
      if (!match('OP', ',')) {
        break;
      }
    }
    const close = expect('OP', '}');
    return { kind: 'Dict', items, start, end: close.end };
  };

  const parseSliceOrExpr = (): Expr => {
    const start = peek().start;
    let lower: Expr | undefined;
    if (!at('OP', ':')) {
      lower = parseStarNamedExpr();
      if (!at('OP', ':')) {
        return lower;
      }
    }
    expect('OP', ':');
    let upper: Expr | undefined;
    if (!at('OP', ':') && !at('OP', ',') && !at('OP', ']') && !at('EOF')) {
      upper = parseExpr();
    }
    let step: Expr | undefined;
    if (match('OP', ':')) {
      if (!at('OP', ',') && !at('OP', ']') && !at('EOF')) {
        step = parseExpr();
      }
    }
    const end = (step ?? upper ?? peek(-1)).end;
    return { kind: 'Slice', lower, upper, step, start, end };
  };

  const parsePrimary = (): Expr => {
    let expr = parseAtom();
    while (!tooDeep) {
      if (match('OP', '.')) {
        const dot = peek(-1);
        const next = peek();
        if (next.kind === 'NAME') {
          advance();
          const name: Ident = { kind: 'Ident', name: next.value, start: next.start, end: next.end };
          expr = { kind: 'Attribute', object: expr, name, dotEnd: dot.end, start: expr.start, end: name.end } satisfies Attribute;
        } else {
          // Incomplete attribute access (`obj.`) — keep an Attribute node so completion works.
          error('Expected attribute name', next);
          const name: Ident = { kind: 'Ident', name: '', start: dot.end, end: dot.end };
          expr = { kind: 'Attribute', object: expr, name, dotEnd: dot.end, start: expr.start, end: dot.end } satisfies Attribute;
        }
      } else if (match('OP', '(')) {
        const open = peek(-1);
        const args = parseArgs();
        const close = expect('OP', ')');
        expr = { kind: 'Call', callee: expr, args, argsStart: open.end, start: expr.start, end: close.end } satisfies Call;
      } else if (match('OP', '[')) {
        const first = parseSliceOrExpr();
        let slice: Expr = first;
        if (match('OP', ',')) {
          const items: Expr[] = [first];
          while (!at('OP', ']') && !at('EOF')) {
            items.push(parseSliceOrExpr());
            if (!match('OP', ',')) {
              break;
            }
          }
          slice = { kind: 'Tuple', items, start: first.start, end: items[items.length - 1].end };
        }
        const close = expect('OP', ']');
        expr = { kind: 'Subscript', object: expr, slice, start: expr.start, end: close.end };
      } else {
        break;
      }
    }
    return expr;
  };

  const parseAwaitPrimary = (): Expr => {
    if (match('KEYWORD', 'await')) {
      const start = peek(-1).start;
      const value = parsePrimary();
      return { kind: 'Await', value, start, end: value.end };
    }
    return parsePrimary();
  };

  const parsePower = (): Expr => {
    const first = parseAwaitPrimary();
    if (!match('OP', '**')) {
      return first;
    }
    const bases: { expr: Expr; unaryOps: Token[] }[] = [{ expr: first, unaryOps: [] }];
    for (;;) {
      const unaryOps: Token[] = [];
      while (at('OP', '+') || at('OP', '-') || at('OP', '~')) {
        unaryOps.push(advance());
      }
      const next = parseAwaitPrimary();
      bases.push({ expr: next, unaryOps });
      if (!match('OP', '**')) {
        break;
      }
    }
    let acc = bases[bases.length - 1].expr;
    for (let i = bases.length - 1; i >= 1; i--) {
      const { unaryOps } = bases[i];
      for (let u = unaryOps.length - 1; u >= 0; u--) {
        const op = unaryOps[u];
        acc = { kind: 'Unary', op: op.value, operand: acc, start: op.start, end: acc.end };
      }
      const left = bases[i - 1].expr;
      acc = { kind: 'Binary', op: '**', left, right: acc, start: left.start, end: acc.end };
    }
    return acc;
  };

  const parseFactor = (): Expr => {
    const ops: Token[] = [];
    while (at('OP', '+') || at('OP', '-') || at('OP', '~')) {
      ops.push(advance());
    }
    let expr = parsePower();
    for (let i = ops.length - 1; i >= 0; i--) {
      const op = ops[i];
      expr = { kind: 'Unary', op: op.value, operand: expr, start: op.start, end: expr.end };
    }
    return expr;
  };

  const parseTerm = (): Expr => {
    let left = parseFactor();
    while (at('OP', '*') || at('OP', '/') || at('OP', '//') || at('OP', '%') || at('OP', '@')) {
      const op = advance();
      const right = parseFactor();
      left = { kind: 'Binary', op: op.value, left, right, start: left.start, end: right.end };
    }
    return left;
  };

  const parseSum = (): Expr => {
    let left = parseTerm();
    while (at('OP', '+') || at('OP', '-')) {
      const op = advance();
      const right = parseTerm();
      left = { kind: 'Binary', op: op.value, left, right, start: left.start, end: right.end };
    }
    return left;
  };

  const parseShift = (): Expr => {
    let left = parseSum();
    while (at('OP', '<<') || at('OP', '>>')) {
      const op = advance();
      const right = parseSum();
      left = { kind: 'Binary', op: op.value, left, right, start: left.start, end: right.end };
    }
    return left;
  };

  const parseBitAnd = (): Expr => {
    let left = parseShift();
    while (match('OP', '&')) {
      const right = parseShift();
      left = { kind: 'Binary', op: '&', left, right, start: left.start, end: right.end };
    }
    return left;
  };

  const parseBitXor = (): Expr => {
    let left = parseBitAnd();
    while (match('OP', '^')) {
      const right = parseBitAnd();
      left = { kind: 'Binary', op: '^', left, right, start: left.start, end: right.end };
    }
    return left;
  };

  const parseBitOr = (): Expr => {
    let left = parseBitXor();
    while (match('OP', '|')) {
      const right = parseBitXor();
      left = { kind: 'Binary', op: '|', left, right, start: left.start, end: right.end };
    }
    return left;
  };

  const parseCompare = (): Expr => {
    const left = parseBitOr();
    const ops: string[] = [];
    const comparators: Expr[] = [];
    for (;;) {
      const t = peek();
      if (t.kind === 'OP' && COMPARE_OPS.has(t.value)) {
        advance();
        ops.push(t.value);
        comparators.push(parseBitOr());
      } else if (t.kind === 'KEYWORD' && t.value === 'in') {
        advance();
        ops.push('in');
        comparators.push(parseBitOr());
      } else if (t.kind === 'KEYWORD' && t.value === 'not' && peek(1).kind === 'KEYWORD' && peek(1).value === 'in') {
        advance();
        advance();
        ops.push('not in');
        comparators.push(parseBitOr());
      } else if (t.kind === 'KEYWORD' && t.value === 'is') {
        advance();
        if (match('KEYWORD', 'not')) {
          ops.push('is not');
        } else {
          ops.push('is');
        }
        comparators.push(parseBitOr());
      } else {
        break;
      }
    }
    if (ops.length === 0) {
      return left;
    }
    return { kind: 'Compare', left, ops, comparators, start: left.start, end: comparators[comparators.length - 1].end } satisfies Compare;
  };

  const parseNotExpr = (): Expr => {
    const starts: number[] = [];
    while (match('KEYWORD', 'not')) {
      starts.push(peek(-1).start);
    }
    let expr = parseCompare();
    for (let i = starts.length - 1; i >= 0; i--) {
      expr = { kind: 'Unary', op: 'not', operand: expr, start: starts[i], end: expr.end };
    }
    return expr;
  };

  const parseAndExpr = (): Expr => {
    const first = parseNotExpr();
    if (!at('KEYWORD', 'and')) {
      return first;
    }
    const values: Expr[] = [first];
    while (match('KEYWORD', 'and')) {
      values.push(parseNotExpr());
    }
    return { kind: 'BoolOp', op: 'and', values, start: first.start, end: values[values.length - 1].end };
  };

  const parseOrExpr = (): Expr => {
    const first = parseAndExpr();
    if (!at('KEYWORD', 'or')) {
      return first;
    }
    const values: Expr[] = [first];
    while (match('KEYWORD', 'or')) {
      values.push(parseAndExpr());
    }
    return { kind: 'BoolOp', op: 'or', values, start: first.start, end: values[values.length - 1].end };
  };

  const parseLambda = (): Expr => {
    if (!enter()) {
      return missing();
    }
    try {
      const start = expect('KEYWORD', 'lambda').start;
      const params = parseParams(':', false);
      expect('OP', ':');
      const body = parseExpr();
      return { kind: 'Lambda', params, body, start, end: body.end };
    } finally {
      leave();
    }
  };

  const parseExpr = (): Expr => {
    if (at('KEYWORD', 'lambda')) {
      return parseLambda();
    }
    const first = parseOrExpr();
    if (!match('KEYWORD', 'if')) {
      return first;
    }
    const chain: { body: Expr; test: Expr }[] = [{ body: first, test: parseOrExpr() }];
    expect('KEYWORD', 'else');
    let orelse: Expr;
    for (;;) {
      if (at('KEYWORD', 'lambda')) {
        orelse = parseLambda();
        break;
      }
      const nextBody = parseOrExpr();
      if (match('KEYWORD', 'if')) {
        const nextTest = parseOrExpr();
        expect('KEYWORD', 'else');
        chain.push({ body: nextBody, test: nextTest });
      } else {
        orelse = nextBody;
        break;
      }
    }
    let acc = orelse;
    for (let i = chain.length - 1; i >= 0; i--) {
      const { body, test } = chain[i];
      acc = { kind: 'IfExpr', body, test, orelse: acc, start: body.start, end: acc.end };
    }
    return acc;
  };

  const parseNamedExpr = (): Expr => {
    const left = parseExpr();
    if (match('OP', ':=')) {
      const value = parseExpr();
      if (left.kind === 'Name') {
        return { kind: 'NamedExpr', target: left, value, start: left.start, end: value.end };
      }
      error('Cannot use assignment expression with non-name target', peek(-1));
      return value;
    }
    return left;
  };

  const parseStarNamedExpr = (): Expr => {
    if (match('OP', '*')) {
      const start = peek(-1).start;
      const value = parseBitOr();
      return { kind: 'Starred', value, start, end: value.end };
    }
    return parseNamedExpr();
  };

  const parseYieldExpr = (): Expr => {
    const start = expect('KEYWORD', 'yield').start;
    if (match('KEYWORD', 'from')) {
      const value = parseExpr();
      return { kind: 'Yield', value, from: true, start, end: value.end };
    }
    if (at('NEWLINE') || at('OP', ';') || at('OP', ')') || at('OP', ']') || at('EOF')) {
      return { kind: 'Yield', from: false, start, end: peek(-1).end };
    }
    const value = parseStarExprList();
    return { kind: 'Yield', value, from: false, start, end: value.end };
  };

  const parseStarExprList = (): Expr => {
    const first = parseStarNamedExpr();
    if (!at('OP', ',')) {
      return first;
    }
    const items: Expr[] = [first];
    while (match('OP', ',')) {
      if (at('NEWLINE') || at('OP', ';') || at('OP', ':') || at('OP', '=') || at('OP', ')') || at('OP', ']') || at('EOF')) {
        break;
      }
      items.push(parseStarNamedExpr());
    }
    return { kind: 'Tuple', items, start: first.start, end: items[items.length - 1].end };
  };

  /** Parse an indented suite or inline simple statements after `:`. */
  const parseSuite = (): Stmt[] => {
    if (match('NEWLINE')) {
      skipNewlines();
      if (!match('INDENT')) {
        error('Expected an indented block');
        return [];
      }
      const stmts: Stmt[] = [];
      while (!at('DEDENT') && !at('EOF')) {
        skipNewlines();
        if (at('DEDENT') || at('EOF')) {
          break;
        }
        const before = idx;
        for (const s of parseStmt()) {
          stmts.push(s);
        }
        if (idx === before) {
          advance();
        }
      }
      match('DEDENT');
      return stmts;
    }
    // Single-line suite: `if x: return 1; pass`
    return parseSimpleStmts();
  };

  const parseDottedName = (): Ident[] => {
    const parts: Ident[] = [parseIdent()];
    while (match('OP', '.')) {
      parts.push(parseIdent());
    }
    return parts;
  };

  const parseImport = (lazyStart?: number): Stmt => {
    const start = lazyStart ?? expect('KEYWORD', 'import').start;
    if (lazyStart !== undefined) {
      expect('KEYWORD', 'import');
    }
    const names: Alias[] = [];
    for (;;) {
      const aliasStart = peek().start;
      const name = parseDottedName();
      let asname: Ident | undefined;
      if (match('KEYWORD', 'as')) {
        asname = parseIdent();
      }
      const end = (asname ?? name[name.length - 1]).end;
      names.push({ kind: 'Alias', name, asname, start: aliasStart, end });
      if (!match('OP', ',')) {
        break;
      }
    }
    return { kind: 'Import', names, ...(lazyStart !== undefined ? { lazy: true } : {}), start, end: names[names.length - 1]?.end ?? start };
  };

  const parseImportFrom = (lazyStart?: number): ImportFrom => {
    const start = lazyStart ?? expect('KEYWORD', 'from').start;
    if (lazyStart !== undefined) {
      expect('KEYWORD', 'from');
    }
    let level = 0;
    while (at('OP', '.') || at('OP', '...')) {
      const tok = advance();
      level += tok.value === '...' ? 3 : 1;
    }
    const mod: Ident[] = at('NAME') ? parseDottedName() : [];
    expect('KEYWORD', 'import');
    const names: Alias[] = [];
    if (match('OP', '*')) {
      const star = peek(-1);
      names.push({ kind: 'Alias', name: [], star: true, start: star.start, end: star.end });
    } else {
      const parens = match('OP', '(') !== undefined;
      while (!at('NEWLINE') && !at('OP', ';') && !at('OP', ')') && !at('EOF')) {
        const aliasStart = peek().start;
        const ident = parseIdent();
        let asname: Ident | undefined;
        if (match('KEYWORD', 'as')) {
          asname = parseIdent();
        }
        const end = (asname ?? ident).end;
        names.push({ kind: 'Alias', name: [ident], asname, start: aliasStart, end });
        if (!match('OP', ',')) {
          break;
        }
      }
      if (parens) {
        expect('OP', ')');
      }
    }
    return { kind: 'ImportFrom', level, module: mod, names, ...(lazyStart !== undefined ? { lazy: true } : {}), start, end: peek(-1).end };
  };

  const parseTypeAlias = (): TypeAlias => {
    const start = advance().start; // soft keyword 'type'
    const name = parseIdent();
    const typeParams = parseTypeParams();
    expect('OP', '=');
    const value = parseExpr();
    return { kind: 'TypeAlias', name, typeParams, value, start, end: value.end };
  };

  const parseSimpleStmt = (): Stmt => {
    const t = peek();
    if (t.kind === 'KEYWORD') {
      switch (t.value) {
        case 'pass':
          advance();
          return { kind: 'Pass', start: t.start, end: t.end };
        case 'break':
          advance();
          return { kind: 'Break', start: t.start, end: t.end };
        case 'continue':
          advance();
          return { kind: 'Continue', start: t.start, end: t.end };
        case 'return': {
          advance();
          if (at('NEWLINE') || at('OP', ';') || at('DEDENT') || at('EOF')) {
            return { kind: 'Return', start: t.start, end: t.end };
          }
          const value = parseStarExprList();
          return { kind: 'Return', value, start: t.start, end: value.end };
        }
        case 'del': {
          advance();
          const targets: Expr[] = [parsePrimary()];
          while (match('OP', ',')) {
            if (at('NEWLINE') || at('OP', ';') || at('EOF')) {
              break;
            }
            targets.push(parsePrimary());
          }
          return { kind: 'Delete', targets, start: t.start, end: targets[targets.length - 1].end };
        }
        case 'raise': {
          advance();
          if (at('NEWLINE') || at('OP', ';') || at('DEDENT') || at('EOF')) {
            return { kind: 'Raise', start: t.start, end: t.end };
          }
          const exc = parseExpr();
          let cause: Expr | undefined;
          if (match('KEYWORD', 'from')) {
            cause = parseExpr();
          }
          return { kind: 'Raise', exc, cause, start: t.start, end: (cause ?? exc).end };
        }
        case 'assert': {
          advance();
          const test = parseExpr();
          let msg: Expr | undefined;
          if (match('OP', ',')) {
            msg = parseExpr();
          }
          return { kind: 'Assert', test, msg, start: t.start, end: (msg ?? test).end };
        }
        case 'import':
          return parseImport();
        case 'from':
          return parseImportFrom();
        case 'global': {
          advance();
          const names: Ident[] = [parseIdent()];
          while (match('OP', ',')) {
            names.push(parseIdent());
          }
          return { kind: 'Global', names, start: t.start, end: names[names.length - 1].end };
        }
        case 'nonlocal': {
          advance();
          const names: Ident[] = [parseIdent()];
          while (match('OP', ',')) {
            names.push(parseIdent());
          }
          return { kind: 'Nonlocal', names, start: t.start, end: names[names.length - 1].end };
        }
        case 'yield': {
          const y = parseYieldExpr();
          return { kind: 'ExprStmt', value: y, start: y.start, end: y.end };
        }
      }
    }

    // PEP 810 (Python 3.15): soft keyword `lazy import ...` / `lazy from ... import ...`
    if (atSoft('lazy') && peek(1).kind === 'KEYWORD' && (peek(1).value === 'import' || peek(1).value === 'from')) {
      const lazyTok = advance();
      return peek().value === 'import' ? parseImport(lazyTok.start) : parseImportFrom(lazyTok.start);
    }

    // PEP 695 soft keyword: `type Name[T] = Expr`
    if (atSoft('type') && peek(1).kind === 'NAME' && (peek(2).value === '=' || peek(2).value === '[')) {
      // Confirm `type Name[...] =` before committing so `type(x)` or `type[0]` stays an expression.
      if (peek(2).value === '=') {
        return parseTypeAlias();
      }
      let scan = 3;
      let bracketDepth = 1;
      while (idx + scan < tokens.length && bracketDepth > 0) {
        const v = peek(scan).value;
        if (v === '[') {
          bracketDepth++;
        } else if (v === ']') {
          bracketDepth--;
        }
        scan++;
      }
      if (peek(scan).kind === 'OP' && peek(scan).value === '=') {
        return parseTypeAlias();
      }
    }

    // Assignment, annotated assignment, augmented assignment, or expression statement.
    const first = parseStarExprList();

    // Annotated assignment: `x: T` or `x: T = value`
    if (match('OP', ':')) {
      const annotation = parseExpr();
      let value: Expr | undefined;
      if (match('OP', '=')) {
        value = at('KEYWORD', 'yield') ? parseYieldExpr() : parseStarExprList();
      }
      return { kind: 'AnnAssign', target: first, annotation, value, start: first.start, end: (value ?? annotation).end };
    }

    // Augmented assignment: `x += value`
    if (peek().kind === 'OP' && AUG_OPS.has(peek().value)) {
      const op = advance().value;
      const value = at('KEYWORD', 'yield') ? parseYieldExpr() : parseStarExprList();
      return { kind: 'AugAssign', target: first, op, value, start: first.start, end: value.end };
    }

    // Chained assignment: `a = b = value`
    if (match('OP', '=')) {
      const targets: Expr[] = [first];
      let rhs: Expr = at('KEYWORD', 'yield') ? parseYieldExpr() : parseStarExprList();
      while (match('OP', '=')) {
        targets.push(rhs);
        rhs = at('KEYWORD', 'yield') ? parseYieldExpr() : parseStarExprList();
      }
      return { kind: 'Assign', targets, value: rhs, start: first.start, end: rhs.end } satisfies Assign;
    }

    return { kind: 'ExprStmt', value: first, start: first.start, end: first.end };
  };

  const parseSimpleStmts = (): Stmt[] => {
    const stmts: Stmt[] = [];
    for (;;) {
      if (at('NEWLINE') || at('DEDENT') || at('EOF')) {
        break;
      }
      const before = idx;
      stmts.push(parseSimpleStmt());
      if (idx === before) {
        syncToLineEnd();
        break;
      }
      if (!match('OP', ';')) {
        break;
      }
    }
    if (!at('EOF') && !at('DEDENT')) {
      if (!match('NEWLINE')) {
        error(`Unexpected token '${peek().value || peek().kind}'`);
        syncToLineEnd();
      }
    }
    return stmts;
  };

  const parseDecorators = (): Decorator[] => {
    const decorators: Decorator[] = [];
    while (match('OP', '@')) {
      const start = peek(-1).start;
      const expr = parseNamedExpr();
      expect('NEWLINE');
      skipNewlines();
      decorators.push({ kind: 'Decorator', expr, start, end: expr.end });
    }
    return decorators;
  };

  const parseFunctionDef = (decorators: Decorator[], isAsync: boolean, start: number): FunctionDef => {
    expect('KEYWORD', 'def');
    const name = parseIdent();
    const typeParams = parseTypeParams();
    expect('OP', '(');
    const params = parseParams(')', true);
    expect('OP', ')');
    let returns: Expr | undefined;
    if (match('OP', '->')) {
      returns = parseExpr();
    }
    expect('OP', ':');
    const body = parseSuite();
    const end = body[body.length - 1]?.end ?? (returns ?? name).end;
    return { kind: 'FunctionDef', isAsync, name, typeParams, params, returns, decorators, body, start, end };
  };

  const parseClassDef = (decorators: Decorator[], start: number): ClassDef => {
    expect('KEYWORD', 'class');
    const name = parseIdent();
    const typeParams = parseTypeParams();
    let bases: Arg[] = [];
    if (match('OP', '(')) {
      bases = parseArgs();
      expect('OP', ')');
    }
    expect('OP', ':');
    const body = parseSuite();
    const end = body[body.length - 1]?.end ?? name.end;
    return { kind: 'ClassDef', name, typeParams, bases, decorators, body, start, end };
  };

  const parseIf = (): If => {
    const start = expect('KEYWORD', 'if').start;
    const test = parseNamedExpr();
    expect('OP', ':');
    const body = parseSuite();
    const elifs: { start: number; test: Expr; body: Stmt[] }[] = [];
    while (at('KEYWORD', 'elif')) {
      const elifStart = advance().start;
      const elifTest = parseNamedExpr();
      expect('OP', ':');
      const elifBody = parseSuite();
      elifs.push({ start: elifStart, test: elifTest, body: elifBody });
    }
    let orelse: Stmt[] = [];
    if (match('KEYWORD', 'else')) {
      expect('OP', ':');
      orelse = parseSuite();
    }
    for (let i = elifs.length - 1; i >= 0; i--) {
      const e = elifs[i];
      const elifEnd = orelse[orelse.length - 1]?.end ?? e.body[e.body.length - 1]?.end ?? e.test.end;
      orelse = [{ kind: 'If', test: e.test, body: e.body, orelse, start: e.start, end: elifEnd }];
    }
    const end = orelse[orelse.length - 1]?.end ?? body[body.length - 1]?.end ?? test.end;
    return { kind: 'If', test, body, orelse, start, end };
  };

  const parseFor = (isAsync: boolean, start: number): Stmt => {
    expect('KEYWORD', 'for');
    const target = parseTargetList();
    expect('KEYWORD', 'in');
    const iter = parseStarExprList();
    expect('OP', ':');
    const body = parseSuite();
    let orelse: Stmt[] = [];
    if (match('KEYWORD', 'else')) {
      expect('OP', ':');
      orelse = parseSuite();
    }
    const end = orelse[orelse.length - 1]?.end ?? body[body.length - 1]?.end ?? iter.end;
    return { kind: 'For', isAsync, target, iter, body, orelse, start, end };
  };

  const parseWhile = (): Stmt => {
    const start = expect('KEYWORD', 'while').start;
    const test = parseNamedExpr();
    expect('OP', ':');
    const body = parseSuite();
    let orelse: Stmt[] = [];
    if (match('KEYWORD', 'else')) {
      expect('OP', ':');
      orelse = parseSuite();
    }
    const end = orelse[orelse.length - 1]?.end ?? body[body.length - 1]?.end ?? test.end;
    return { kind: 'While', test, body, orelse, start, end };
  };

  const parseWith = (isAsync: boolean, start: number): Stmt => {
    expect('KEYWORD', 'with');
    const items: WithItem[] = [];
    // Handle parenthesized context managers (Python 3.10+): `with (a as x, b as y):`
    const parseItem = (): WithItem => {
      const itemStart = peek().start;
      const context = parseNamedExpr();
      let optionalVars: Expr | undefined;
      if (match('KEYWORD', 'as')) {
        optionalVars = parseStarredOrPrimary();
      }
      return { kind: 'WithItem', context, optionalVars, start: itemStart, end: (optionalVars ?? context).end };
    };
    if (at('OP', '(')) {
      // Distinguish `with (a as b, c as d):` from `with (expr) as x:` by scanning for `as` or `,` inside parens.
      const saved = idx;
      advance(); // '('
      let isMulti = false;
      let pDepth = 1;
      let scan = idx;
      while (scan < tokens.length && pDepth > 0) {
        const tk = tokens[scan];
        if (tk.value === '(' || tk.value === '[' || tk.value === '{') {
          pDepth++;
        } else if (tk.value === ')' || tk.value === ']' || tk.value === '}') {
          pDepth--;
        } else if (pDepth === 1 && (tk.kind === 'KEYWORD' && tk.value === 'as' || tk.value === ',')) {
          isMulti = true;
        }
        scan++;
      }
      // Parenthesized with-item lists (`with (a as x, b as y):`) must be followed directly by `:`.
      if (isMulti && !(tokens[scan]?.kind === 'OP' && tokens[scan].value === ':')) {
        isMulti = false;
      }
      if (isMulti) {
        while (!at('OP', ')') && !at('EOF')) {
          items.push(parseItem());
          if (!match('OP', ',')) {
            break;
          }
        }
        expect('OP', ')');
      } else {
        idx = saved;
        items.push(parseItem());
        while (match('OP', ',')) {
          items.push(parseItem());
        }
      }
    } else {
      items.push(parseItem());
      while (match('OP', ',')) {
        items.push(parseItem());
      }
    }
    expect('OP', ':');
    const body = parseSuite();
    const end = body[body.length - 1]?.end ?? items[items.length - 1]?.end ?? start;
    return { kind: 'With', isAsync, items, body, start, end };
  };

  const parseTry = (): Stmt => {
    const start = expect('KEYWORD', 'try').start;
    expect('OP', ':');
    const body = parseSuite();
    const handlers: ExceptHandler[] = [];
    while (at('KEYWORD', 'except')) {
      const hStart = advance().start;
      const star = match('OP', '*') !== undefined;
      let type: Expr | undefined;
      let name: Ident | undefined;
      if (!at('OP', ':')) {
        type = parseExpr();
        if (at('OP', ',')) {
          // PEP 758 (Python 3.14): unparenthesized exception tuple `except A, B:`
          const items: Expr[] = [type];
          while (match('OP', ',')) {
            if (at('OP', ':') || at('NEWLINE') || at('EOF')) {
              break;
            }
            items.push(parseExpr());
          }
          type = { kind: 'Tuple', items, start: type.start, end: items[items.length - 1].end };
        }
        if (match('KEYWORD', 'as')) {
          name = parseIdent();
        }
      }
      expect('OP', ':');
      const hBody = parseSuite();
      const hEnd = hBody[hBody.length - 1]?.end ?? (name ?? type)?.end ?? hStart;
      handlers.push({ kind: 'ExceptHandler', star, type, name, body: hBody, start: hStart, end: hEnd });
    }
    let orelse: Stmt[] = [];
    if (match('KEYWORD', 'else')) {
      expect('OP', ':');
      orelse = parseSuite();
    }
    let finalbody: Stmt[] = [];
    if (match('KEYWORD', 'finally')) {
      expect('OP', ':');
      finalbody = parseSuite();
    }
    const end = finalbody[finalbody.length - 1]?.end ?? orelse[orelse.length - 1]?.end
      ?? handlers[handlers.length - 1]?.end ?? body[body.length - 1]?.end ?? start;
    return { kind: 'Try', body, handlers, orelse, finalbody, start, end };
  };

  /** Check whether `match` starts a structural pattern matching statement (`match <subject>:`). */
  const looksLikeMatchStmt = (): boolean => {
    if (!atSoft('match')) {
      return false;
    }
    // Look ahead on the same logical line for a top-level `:` before NEWLINE/EOF.
    let scan = idx + 1;
    let pDepth = 0;
    while (scan < tokens.length) {
      const tk = tokens[scan];
      if (tk.kind === 'NEWLINE' || tk.kind === 'EOF') {
        return false;
      }
      if (tk.value === '(' || tk.value === '[' || tk.value === '{') {
        pDepth++;
      } else if (tk.value === ')' || tk.value === ']' || tk.value === '}') {
        pDepth--;
      } else if (pDepth === 0) {
        if (tk.kind === 'OP' && tk.value === ':') {
          // Next token should be NEWLINE (or simple stmt), not an assignment or slice.
          const after = tokens[scan + 1];
          return scan > idx + 1 && after?.kind === 'NEWLINE';
        }
        if (tk.kind === 'OP' && (tk.value === '=' || AUG_OPS.has(tk.value))) {
          return false;
        }
      }
      scan++;
    }
    return false;
  };

  const parseMatch = (): Match => {
    const start = advance().start; // soft keyword 'match'
    const subject = parseStarExprList();
    expect('OP', ':');
    expect('NEWLINE');
    skipNewlines();
    const cases: MatchCase[] = [];
    if (match('INDENT')) {
      while (!at('DEDENT') && !at('EOF')) {
        skipNewlines();
        if (at('DEDENT') || at('EOF')) {
          break;
        }
        if (atSoft('case')) {
          const cStart = advance().start;
          const pattern = parsePattern();
          let guard: Expr | undefined;
          if (match('KEYWORD', 'if')) {
            guard = parseNamedExpr();
          }
          expect('OP', ':');
          const cBody = parseSuite();
          const cEnd = cBody[cBody.length - 1]?.end ?? (guard ?? pattern).end;
          cases.push({ kind: 'MatchCase', pattern, guard, body: cBody, start: cStart, end: cEnd });
        } else {
          error("Expected 'case' clause in match statement");
          syncToLineEnd();
        }
      }
      match('DEDENT');
    } else {
      error('Expected indented block after match');
    }
    const end = cases[cases.length - 1]?.end ?? subject.end;
    return { kind: 'Match', subject, cases, start, end };
  };

  /** Parse a PEP 634 match pattern (supports nested `as`, OR `|`, sequence, mapping, and class patterns; stops before `if` guard). */
  const parsePattern = (): Expr => {
    const parseClosedPattern = (): Expr => {
      if (!enter()) {
        return missing();
      }
      try {
        const t = peek();
        if (at('OP', '(')) {
          const start = advance().start;
          const items: Expr[] = [];
          let hasComma = false;
          while (!at('OP', ')') && !at('EOF')) {
            items.push(parsePatItem());
            if (match('OP', ',')) {
              hasComma = true;
            } else {
              break;
            }
          }
          const end = expect('OP', ')').end;
          if (!hasComma && items.length === 1) {
            return items[0];
          }
          return { kind: 'Tuple', items, start, end };
        }
        if (at('OP', '[')) {
          const start = advance().start;
          const items: Expr[] = [];
          while (!at('OP', ']') && !at('EOF')) {
            items.push(parsePatItem());
            if (!match('OP', ',')) {
              break;
            }
          }
          const end = expect('OP', ']').end;
          return { kind: 'List', items, start, end };
        }
        if (at('OP', '{')) {
          const start = advance().start;
          const items: DictItem[] = [];
          while (!at('OP', '}') && !at('EOF')) {
            const itemStart = peek().start;
            if (match('OP', '**')) {
              const target = parseIdent();
              items.push({
                kind: 'DictItem',
                value: { kind: 'Name', name: target.name, start: target.start, end: target.end },
                start: itemStart,
                end: target.end,
              });
            } else {
              const key = parseClosedPattern();
              expect('OP', ':');
              const value = parseAsPattern();
              items.push({ kind: 'DictItem', key, value, start: key.start, end: value.end });
            }
            if (!match('OP', ',')) {
              break;
            }
          }
          const end = expect('OP', '}').end;
          return { kind: 'Dict', items, start, end };
        }
        if (at('OP', '-') || at('OP', '+')) {
          const opTok = advance();
          const operand = parseAtom();
          let expr: Expr = { kind: 'Unary', op: opTok.value, operand, start: opTok.start, end: operand.end };
          if ((at('OP', '+') || at('OP', '-')) && peek(1).kind === 'NUMBER') {
            const cOp = advance().value;
            const imag = parseAtom();
            expr = { kind: 'Binary', op: cOp, left: expr, right: imag, start: expr.start, end: imag.end };
          }
          return expr;
        }
        if (t.kind === 'NUMBER') {
          let expr = parseAtom();
          if ((at('OP', '+') || at('OP', '-')) && peek(1).kind === 'NUMBER') {
            const cOp = advance().value;
            const imag = parseAtom();
            expr = { kind: 'Binary', op: cOp, left: expr, right: imag, start: expr.start, end: imag.end };
          }
          return expr;
        }
        if (t.kind === 'NAME') {
          let expr: Expr = parseAtom();
          while (at('OP', '.')) {
            const dot = advance();
            const name = parseIdent();
            expr = { kind: 'Attribute', object: expr, name, dotEnd: dot.end, start: expr.start, end: name.end };
          }
          if (at('OP', '(')) {
            const argsStart = advance().end;
            const args: Arg[] = [];
            while (!at('OP', ')') && !at('EOF')) {
              const aStart = peek().start;
              if (at('NAME') && peek(1).kind === 'OP' && peek(1).value === '=') {
                const name = parseIdent();
                advance(); // '='
                const value = parseAsPattern();
                args.push({ kind: 'Arg', name, value, start: aStart, end: value.end });
              } else {
                const value = parseAsPattern();
                args.push({ kind: 'Arg', value, start: aStart, end: value.end });
              }
              if (!match('OP', ',')) {
                break;
              }
            }
            const end = expect('OP', ')').end;
            expr = { kind: 'Call', callee: expr, args, argsStart, start: expr.start, end };
          }
          return expr;
        }
        return parseAtom();
      } finally {
        depth--;
      }
    };

    const parseOrPattern = (): Expr => {
      let left = parseClosedPattern();
      while (match('OP', '|')) {
        const right = parseClosedPattern();
        left = { kind: 'Binary', op: '|', left, right, start: left.start, end: right.end };
      }
      return left;
    };

    const parseAsPattern = (): Expr => {
      let pat = parseOrPattern();
      if (match('KEYWORD', 'as')) {
        const target = parseIdent();
        pat = {
          kind: 'Binary',
          op: 'as',
          left: pat,
          right: { kind: 'Name', name: target.name, start: target.start, end: target.end },
          start: pat.start,
          end: target.end,
        };
      }
      return pat;
    };

    const parsePatItem = (): Expr => {
      if (match('OP', '*')) {
        const start = peek(-1).start;
        const target = parseIdent();
        return {
          kind: 'Starred',
          value: { kind: 'Name', name: target.name, start: target.start, end: target.end },
          start,
          end: target.end,
        };
      }
      return parseAsPattern();
    };

    const first = parsePatItem();
    if (!at('OP', ',')) {
      return first;
    }
    const items: Expr[] = [first];
    while (match('OP', ',')) {
      if (at('KEYWORD', 'if') || at('KEYWORD', 'as') || at('OP', ':') || at('NEWLINE') || at('EOF')) {
        break;
      }
      items.push(parsePatItem());
    }
    return { kind: 'Tuple', items, start: first.start, end: items[items.length - 1].end };
  };

  const parseStmt = (): Stmt[] => {
    if (!enter()) {
      syncToLineEnd();
      return [];
    }
    try {
      const t = peek();
      if (at('OP', '@')) {
        const decorators = parseDecorators();
        const start = decorators[0].start;
        if (at('KEYWORD', 'async') && peek(1).kind === 'KEYWORD' && peek(1).value === 'def') {
          advance();
          return [parseFunctionDef(decorators, true, start)];
        }
        if (at('KEYWORD', 'def')) {
          return [parseFunctionDef(decorators, false, start)];
        }
        if (at('KEYWORD', 'class')) {
          return [parseClassDef(decorators, start)];
        }
        error("Expected 'def' or 'class' after decorator");
        return [];
      }
      if (t.kind === 'KEYWORD') {
        switch (t.value) {
          case 'def':
            return [parseFunctionDef([], false, t.start)];
          case 'class':
            return [parseClassDef([], t.start)];
          case 'if':
            return [parseIf()];
          case 'for':
            return [parseFor(false, t.start)];
          case 'while':
            return [parseWhile()];
          case 'with':
            return [parseWith(false, t.start)];
          case 'try':
            return [parseTry()];
          case 'async': {
            const next = peek(1);
            if (next.kind === 'KEYWORD' && next.value === 'def') {
              advance();
              return [parseFunctionDef([], true, t.start)];
            }
            if (next.kind === 'KEYWORD' && next.value === 'for') {
              advance();
              return [parseFor(true, t.start)];
            }
            if (next.kind === 'KEYWORD' && next.value === 'with') {
              advance();
              return [parseWith(true, t.start)];
            }
            break;
          }
        }
      }
      if (looksLikeMatchStmt()) {
        return [parseMatch()];
      }
      return parseSimpleStmts();
    } finally {
      leave();
    }
  };

  const body: Stmt[] = [];
  while (!at('EOF')) {
    skipNewlines();
    if (at('EOF')) {
      break;
    }
    if (at('INDENT') || at('DEDENT')) {
      error(`Unexpected ${peek().kind.toLowerCase()}`);
      advance();
      continue;
    }
    const before = idx;
    for (const s of parseStmt()) {
      body.push(s);
    }
    if (idx === before) {
      advance();
    }
  }

  const module: Module = {
    kind: 'Module',
    body,
    start: 0,
    end: src.length,
  };
  return { module, tokens, comments, errors, tooDeep: tooDeep || undefined };
}
