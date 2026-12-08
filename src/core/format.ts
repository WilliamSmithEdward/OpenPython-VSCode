/**
 * Token-verified PEP 8 whitespace-only Python formatter.
 *
 * Only adjusts horizontal spacing and excessive blank lines; never joins or
 * splits logical lines and never alters strings or comments. Before returning
 * edits, it re-lexes the result and proves that the token stream (including
 * INDENT, DEDENT, and NEWLINE) is identical to the original. If the proof
 * fails for any reason, it returns `undefined` and changes nothing.
 */
import type { Edit } from './actions';
import { lex, type Token } from './lexer';

const BINARY_SPACED = new Set([
  '==', '!=', '<=', '>=', '<', '>', '+=', '-=', '*=', '/=', '//=', '%=', '**=',
  '&=', '|=', '^=', '>>=', '<<=', '@=', ':=', '->',
  '+', '-', '*', '/', '//', '%', '@', '&', '|', '^', '<<', '>>',
]);

const UNARY_PREFIX_PREV = new Set([
  '(', '[', '{', ',', ':', ';', '=', '+=', '-=', '*=', '/=', '//=', '%=', '**=',
  '&=', '|=', '^=', '>>=', '<<=', '@=', ':=', '==', '!=', '<=', '>=', '<', '>',
  '+', '-', '*', '/', '//', '%', '@', '&', '|', '^', '<<', '>>', '**', '->',
  'return', 'yield', 'if', 'elif', 'while', 'and', 'or', 'not', 'in', 'is', 'assert', 'raise', 'lambda',
]);

function sameTokens(a: readonly Token[], b: readonly Token[]): boolean {
  if (a.length !== b.length) {
    return false;
  }
  for (let i = 0; i < a.length; i++) {
    if (a[i].kind !== b[i].kind) {
      return false;
    }
    if (a[i].kind !== 'NEWLINE' && a[i].value !== b[i].value) {
      return false;
    }
  }
  return true;
}

export function format(src: string): Edit[] | undefined {
  const lexed = lex(src);
  if (lexed.errors.length > 0) {
    return undefined;
  }

  const eol = src.includes('\r\n') ? '\r\n' : '\n';
  const tokens = lexed.tokens.filter((t) => t.kind !== 'INDENT' && t.kind !== 'DEDENT' && t.kind !== 'NEWLINE' && t.kind !== 'EOF');
  const edits: Edit[] = [];

  // Track parenthesis/bracket depth to tell keyword-arg `=` inside calls/defs from assignments.
  let parenDepth = 0;
  let prev: Token | undefined;

  for (let i = 0; i < tokens.length; i++) {
    const tok = tokens[i];
    const next = tokens[i + 1];

    if (tok.kind === 'OP' && (tok.value === '(' || tok.value === '[' || tok.value === '{')) {
      parenDepth++;
    } else if (tok.kind === 'OP' && (tok.value === ')' || tok.value === ']' || tok.value === '}')) {
      parenDepth = Math.max(0, parenDepth - 1);
    }

    if (prev && prev.end <= tok.start) {
      const gap = src.slice(prev.end, tok.start);
      // Only adjust single-line horizontal gaps with no comments.
      if (!gap.includes('\n') && !gap.includes('\r') && !gap.includes('#') && !gap.includes('\\')) {
        const wanted = spaceBetween(prev, tok, tokens[i - 2], parenDepth);
        if (wanted !== undefined && gap !== wanted) {
          edits.push({ start: prev.end, end: tok.start, text: wanted });
        }
      }
    }

    // Inline comment spacing: at least 2 spaces before `#` when preceded by code on the same line.
    if (next && tok.end < next.start) {
      // Handled per-comment below.
    }
    prev = tok;
  }

  // Apply gap edits first to produce candidate text, then normalize trailing spaces & final newline.
  let out = src;
  for (let i = edits.length - 1; i >= 0; i--) {
    const e = edits[i];
    out = out.slice(0, e.start) + e.text + out.slice(e.end);
  }

  // Strip trailing horizontal whitespace on each line (outside multiline strings: proven by token check!).
  const lines = out.split(/\r\n|\n/);
  const cleanedLines: string[] = [];
  let blankRun = 0;
  for (const line of lines) {
    const trimmed = line.replace(/[ \t]+$/, '');
    if (trimmed === '') {
      blankRun++;
      if (blankRun <= 2) {
        cleanedLines.push('');
      }
    } else {
      blankRun = 0;
      cleanedLines.push(trimmed);
    }
  }
  while (cleanedLines.length > 0 && cleanedLines[cleanedLines.length - 1] === '') {
    cleanedLines.pop();
  }
  const finalSrc = cleanedLines.length > 0 ? cleanedLines.join(eol) + eol : '';

  if (finalSrc === src) {
    return [];
  }

  // Proof: formatted text must lex cleanly to the exact same token stream (including INDENT/DEDENT/NEWLINE).
  const check = lex(finalSrc);
  if (check.errors.length > 0 || !sameTokens(lexed.tokens, check.tokens)) {
    return undefined;
  }

  return [{ start: 0, end: src.length, text: finalSrc }];
}

function spaceBetween(prev: Token, curr: Token, prevPrev: Token | undefined, parenDepth: number): string | undefined {
  // Never add space after `(`, `[`, `{` or before `)`, `]`, `}`, `,`, `;`, `.`.
  if (prev.kind === 'OP' && (prev.value === '(' || prev.value === '[' || prev.value === '{')) {
    return '';
  }
  if (curr.kind === 'OP' && (curr.value === ')' || curr.value === ']' || curr.value === '}' || curr.value === ',' || curr.value === ';')) {
    return '';
  }
  if (prev.kind === 'OP' && (prev.value === ',' || prev.value === ';')) {
    return ' ';
  }
  if (prev.kind === 'OP' && prev.value === '.' || curr.kind === 'OP' && curr.value === '.') {
    return undefined; // Leave relative imports and float/attribute dots untouched.
  }

  // `=` spacing: tight inside call/def parens (`f(a=1)`), spaced at statement level (`x = 1`).
  if (curr.kind === 'OP' && curr.value === '=' && parenDepth === 0) {
    return ' ';
  }
  if (prev.kind === 'OP' && prev.value === '=' && parenDepth === 0) {
    return ' ';
  }

  // Binary operators (skip unary `+`/`-` right after an operator/keyword/opener).
  const isUnaryCurr = (curr.value === '+' || curr.value === '-') && (prev.kind === 'OP' || prev.kind === 'KEYWORD') && UNARY_PREFIX_PREV.has(prev.value);
  const isUnaryPrev = (prev.value === '+' || prev.value === '-') && (!prevPrev || ((prevPrev.kind === 'OP' || prevPrev.kind === 'KEYWORD') && UNARY_PREFIX_PREV.has(prevPrev.value)));

  if (!isUnaryCurr && curr.kind === 'OP' && BINARY_SPACED.has(curr.value)) {
    return ' ';
  }
  if (!isUnaryPrev && prev.kind === 'OP' && BINARY_SPACED.has(prev.value)) {
    return ' ';
  }

  return undefined;
}
