/**
 * Indentation-aware Python 3.8–3.15 lexer.
 *
 * Emits NEWLINE, INDENT, DEDENT, NAME, KEYWORD, NUMBER, STRING, OP, and EOF
 * tokens with exact character offsets `[start, end)`. Tracks bracket depth so
 * newlines inside `()`, `[]`, `{}` are suppressed as implicit line continuations,
 * and handles explicit `\` continuations, triple-quoted strings, raw/bytes/f/t
 * strings (including PEP 701 arbitrary nested f-strings), and mixed tabs/spaces.
 */
import type { SyntaxError } from './ast';

export type TokenKind =
  | 'NAME'
  | 'KEYWORD'
  | 'NUMBER'
  | 'STRING'
  | 'OP'
  | 'NEWLINE'
  | 'INDENT'
  | 'DEDENT'
  | 'EOF';

export interface Token {
  kind: TokenKind;
  value: string;
  start: number;
  end: number;
}

export interface Comment {
  text: string;
  start: number;
  end: number;
}

export interface LexResult {
  tokens: Token[];
  comments: Comment[];
  errors: SyntaxError[];
}

export const KEYWORDS = new Set([
  'False', 'None', 'True',
  'and', 'as', 'assert', 'async', 'await',
  'break', 'class', 'continue', 'def', 'del',
  'elif', 'else', 'except', 'finally', 'for', 'from',
  'global', 'if', 'import', 'in', 'is', 'lambda',
  'nonlocal', 'not', 'or', 'pass', 'raise', 'return',
  'try', 'while', 'with', 'yield',
]);

/** Soft keywords: lexed as NAME, recognized contextually by the parser. */
export const SOFT_KEYWORDS = new Set(['match', 'case', 'type', 'lazy', '_']);

const THREE_CHAR_OPS = new Set(['...', '//=', '**=', '>>=', '<<=']);
const TWO_CHAR_OPS = new Set([
  '==', '!=', '<=', '>=', '<>', '->', ':=',
  '+=', '-=', '*=', '/=', '%=', '&=', '|=', '^=', '@=',
  '//', '**', '<<', '>>',
]);

function isIdentStart(code: number): boolean {
  return (code >= 65 && code <= 90) || (code >= 97 && code <= 122) || code === 95 || code >= 128;
}

function isIdentContinue(code: number): boolean {
  return isIdentStart(code) || (code >= 48 && code <= 57);
}

function isDigit(code: number): boolean {
  return code >= 48 && code <= 57;
}

function isHexDigit(code: number): boolean {
  return isDigit(code) || (code >= 65 && code <= 70) || (code >= 97 && code <= 102);
}

function isStringPrefixChar(ch: string): boolean {
  return ch === 'r' || ch === 'R' || ch === 'u' || ch === 'U'
    || ch === 'b' || ch === 'B' || ch === 'f' || ch === 'F'
    || ch === 't' || ch === 'T';
}

function isValidStringPrefix(prefix: string): boolean {
  const lower = prefix.toLowerCase();
  return lower === '' || lower === 'r' || lower === 'u' || lower === 'b' || lower === 'f' || lower === 't'
    || lower === 'rb' || lower === 'br' || lower === 'rf' || lower === 'fr' || lower === 'rt' || lower === 'tr';
}

export function lex(src: string): LexResult {
  const tokens: Token[] = [];
  const comments: Comment[] = [];
  const errors: SyntaxError[] = [];
  const indents: number[] = [0];
  const len = src.length;

  let pos = 0;
  let atLineStart = true;
  let parenLevel = 0;

  // Skip optional UTF-8 BOM.
  if (len > 0 && src.charCodeAt(0) === 0xfeff) {
    pos = 1;
  }

  /** Advance past a string literal starting at `quoteStart` (after any prefix). */
  const scanString = (start: number, quoteStart: number, prefix: string, depth = 0): number => {
    const quote = src[quoteStart];
    const triple = src[quoteStart + 1] === quote && src[quoteStart + 2] === quote;
    const formatted = prefix.toLowerCase().includes('f') || prefix.toLowerCase().includes('t');
    let i = quoteStart + (triple ? 3 : 1);
    const braceKinds: ('field' | 'spec' | 'dict')[] = [];
    let innerParenDepth = 0;
    const quoteStack: { quote: string; triple: boolean }[] = [];

    while (i < len) {
      const ch = src[i];
      if (braceKinds.length > 0) {
        const topKind = braceKinds[braceKinds.length - 1];
        if (topKind === 'spec') {
          if (ch === '{') {
            braceKinds.push('field');
            i++;
            continue;
          }
          if (ch === '}') {
            braceKinds.pop();
            i++;
            continue;
          }
          i++;
          continue;
        }
        if (quoteStack.length > 0) {
          const top = quoteStack[quoteStack.length - 1];
          if (ch === '\\' && i + 1 < len) {
            i += 2;
            continue;
          }
          if (ch === top.quote) {
            if (top.triple) {
              if (src[i + 1] === top.quote && src[i + 2] === top.quote) {
                quoteStack.pop();
                i += 3;
                continue;
              }
            } else {
              quoteStack.pop();
              i++;
              continue;
            }
          }
          i++;
          continue;
        }
        if (ch === '#') {
          while (i < len && src[i] !== '\n' && src[i] !== '\r') {
            i++;
          }
          continue;
        }
        if (ch === "'" || ch === '"') {
          if (depth < 32) {
            let innerPrefix = '';
            let innerStart = i;
            if (i >= 2 && !/[A-Za-z0-9_]/.test(src[i - 3] ?? '')) {
              const p2 = src.slice(i - 2, i).toLowerCase();
              if (p2 === 'rf' || p2 === 'fr' || p2 === 'rt' || p2 === 'tr') {
                innerPrefix = src.slice(i - 2, i);
                innerStart = i - 2;
              }
            }
            if (!innerPrefix && i >= 1 && !/[A-Za-z0-9_]/.test(src[i - 2] ?? '')) {
              const p1 = src[i - 1].toLowerCase();
              if (p1 === 'f' || p1 === 't') {
                innerPrefix = src[i - 1];
                innerStart = i - 1;
              }
            }
            if (innerPrefix) {
              i = scanString(innerStart, i, innerPrefix, depth + 1);
              continue;
            }
          }
          const innerTriple = src[i + 1] === ch && src[i + 2] === ch;
          quoteStack.push({ quote: ch, triple: innerTriple });
          i += innerTriple ? 3 : 1;
          continue;
        }
        if (ch === '(' || ch === '[') {
          innerParenDepth++;
          i++;
          continue;
        }
        if (ch === ')' || ch === ']') {
          if (innerParenDepth > 0) {
            innerParenDepth--;
          }
          i++;
          continue;
        }
        if (topKind === 'field' && innerParenDepth === 0 && ch === ':') {
          braceKinds[braceKinds.length - 1] = 'spec';
          i++;
          continue;
        }
        if (ch === '{') {
          braceKinds.push('dict');
          i++;
          continue;
        }
        if (ch === '}') {
          braceKinds.pop();
          if (braceKinds.length === 0) {
            innerParenDepth = 0;
          }
          i++;
          continue;
        }
        i++;
        continue;
      }

      if (ch === '\\') {
        if (i + 1 < len) {
          const next = src[i + 1];
          if (next === '\r' && src[i + 2] === '\n') {
            i += 3;
            continue;
          }
          // Skip `\N{UNICODE NAME}` escapes in non-raw formatted strings so `{` does not open a field.
          if (formatted && !prefix.toLowerCase().includes('r') && next === 'N' && src[i + 2] === '{') {
            const closeBrace = src.indexOf('}', i + 3);
            if (closeBrace >= 0) {
              i = closeBrace + 1;
              continue;
            }
          }
          // Only quotes, backslashes, and newlines are escaped; `\{` in an f-string still starts `{` / `{{`.
          if (next === '\\' || next === quote || next === '\n' || next === '\r') {
            i += 2;
            continue;
          }
          i++;
          continue;
        }
        // Trailing backslash at EOF.
        i++;
        break;
      }

      if (formatted && ch === '{') {
        if (src[i + 1] === '{') {
          i += 2;
          continue;
        }
        braceKinds.push('field');
        innerParenDepth = 0;
        i++;
        continue;
      }

      if (!triple && (ch === '\n' || ch === '\r')) {
        errors.push({ message: 'Unterminated string literal', start, end: i });
        return i;
      }

      if (ch === quote) {
        if (triple) {
          if (src[i + 1] === quote && src[i + 2] === quote) {
            return i + 3;
          }
        } else {
          return i + 1;
        }
      }
      i++;
    }
    errors.push({ message: 'Unterminated string literal', start, end: len });
    return len;
  };

  while (pos < len) {
    // Handle indentation at the start of a logical line.
    if (atLineStart && parenLevel === 0) {
      const lineStart = pos;
      let col = 0;
      let hasSpaces = false;
      let hasTabs = false;
      while (pos < len) {
        const ch = src[pos];
        if (ch === ' ') {
          col++;
          hasSpaces = true;
          pos++;
        } else if (ch === '\t') {
          col = (Math.floor(col / 8) + 1) * 8;
          hasTabs = true;
          pos++;
        } else if (ch === '\f') {
          col = 0;
          pos++;
        } else {
          break;
        }
      }

      // Blank or comment-only line does not affect indentation.
      if (pos >= len) {
        break;
      }
      const next = src[pos];
      if (next === '#') {
        const commentStart = pos;
        while (pos < len && src[pos] !== '\n' && src[pos] !== '\r') {
          pos++;
        }
        comments.push({ text: src.slice(commentStart, pos), start: commentStart, end: pos });
        if (pos < len) {
          pos += src[pos] === '\r' && src[pos + 1] === '\n' ? 2 : 1;
        }
        continue;
      }
      if (next === '\n' || next === '\r') {
        pos += next === '\r' && src[pos + 1] === '\n' ? 2 : 1;
        continue;
      }

      if (hasSpaces && hasTabs) {
        errors.push({ message: 'Inconsistent use of tabs and spaces in indentation', start: lineStart, end: pos });
      }

      const currentIndent = indents[indents.length - 1];
      if (col > currentIndent) {
        indents.push(col);
        tokens.push({ kind: 'INDENT', value: src.slice(lineStart, pos), start: lineStart, end: pos });
      } else if (col < currentIndent) {
        while (indents.length > 1 && indents[indents.length - 1] > col) {
          indents.pop();
          tokens.push({ kind: 'DEDENT', value: '', start: pos, end: pos });
        }
        if (indents[indents.length - 1] !== col) {
          errors.push({ message: 'Unindent does not match any outer indentation level', start: lineStart, end: pos });
        }
      }
      atLineStart = false;
      continue;
    }

    const ch = src[pos];
    const code = src.charCodeAt(pos);

    // Horizontal whitespace inside a line.
    if (ch === ' ' || ch === '\t' || ch === '\f') {
      pos++;
      continue;
    }

    // Comment.
    if (ch === '#') {
      const start = pos;
      while (pos < len && src[pos] !== '\n' && src[pos] !== '\r') {
        pos++;
      }
      comments.push({ text: src.slice(start, pos), start, end: pos });
      continue;
    }

    // Explicit line continuation.
    if (ch === '\\') {
      const start = pos;
      pos++;
      if (pos < len && (src[pos] === '\n' || src[pos] === '\r')) {
        pos += src[pos] === '\r' && src[pos + 1] === '\n' ? 2 : 1;
        continue;
      }
      errors.push({ message: 'Unexpected character after line continuation character', start, end: pos });
      continue;
    }

    // Newline.
    if (ch === '\n' || ch === '\r') {
      const start = pos;
      pos += ch === '\r' && src[pos + 1] === '\n' ? 2 : 1;
      if (parenLevel === 0) {
        if (tokens.length > 0 && tokens[tokens.length - 1].kind !== 'NEWLINE' && tokens[tokens.length - 1].kind !== 'INDENT') {
          tokens.push({ kind: 'NEWLINE', value: src.slice(start, pos), start, end: pos });
        }
        atLineStart = true;
      }
      continue;
    }

    // String literal without prefix.
    if (ch === "'" || ch === '"') {
      const start = pos;
      const end = scanString(start, start, '');
      tokens.push({ kind: 'STRING', value: src.slice(start, end), start, end });
      pos = end;
      continue;
    }

    // Identifier, keyword, or prefixed string literal.
    if (isIdentStart(code)) {
      const start = pos;
      // Check for 1- or 2-character string prefix immediately followed by quote.
      if (isStringPrefixChar(ch)) {
        if (pos + 1 < len && (src[pos + 1] === "'" || src[pos + 1] === '"')) {
          const prefix = ch;
          const end = scanString(start, pos + 1, prefix);
          tokens.push({ kind: 'STRING', value: src.slice(start, end), start, end });
          pos = end;
          continue;
        }
        if (pos + 2 < len && isStringPrefixChar(src[pos + 1]) && (src[pos + 2] === "'" || src[pos + 2] === '"')) {
          const prefix = src.slice(pos, pos + 2);
          if (isValidStringPrefix(prefix)) {
            const end = scanString(start, pos + 2, prefix);
            tokens.push({ kind: 'STRING', value: src.slice(start, end), start, end });
            pos = end;
            continue;
          }
        }
      }

      pos++;
      while (pos < len && isIdentContinue(src.charCodeAt(pos))) {
        pos++;
      }
      const value = src.slice(start, pos);
      tokens.push({ kind: KEYWORDS.has(value) ? 'KEYWORD' : 'NAME', value, start, end: pos });
      continue;
    }

    // Number literal (int, float, hex, oct, bin, complex).
    if (isDigit(code) || (ch === '.' && pos + 1 < len && isDigit(src.charCodeAt(pos + 1)))) {
      const start = pos;
      if (ch === '0' && pos + 1 < len) {
        const nextCh = src[pos + 1];
        if (nextCh === 'x' || nextCh === 'X') {
          pos += 2;
          while (pos < len && (isHexDigit(src.charCodeAt(pos)) || src[pos] === '_')) {
            pos++;
          }
          tokens.push({ kind: 'NUMBER', value: src.slice(start, pos), start, end: pos });
          continue;
        }
        if (nextCh === 'b' || nextCh === 'B') {
          pos += 2;
          while (pos < len && (src[pos] === '0' || src[pos] === '1' || src[pos] === '_')) {
            pos++;
          }
          tokens.push({ kind: 'NUMBER', value: src.slice(start, pos), start, end: pos });
          continue;
        }
        if (nextCh === 'o' || nextCh === 'O') {
          pos += 2;
          while (pos < len && ((src.charCodeAt(pos) >= 48 && src.charCodeAt(pos) <= 55) || src[pos] === '_')) {
            pos++;
          }
          tokens.push({ kind: 'NUMBER', value: src.slice(start, pos), start, end: pos });
          continue;
        }
      }
      while (pos < len && (isDigit(src.charCodeAt(pos)) || src[pos] === '_')) {
        pos++;
      }
      if (pos < len && src[pos] === '.' && !(src[pos + 1] === '.' && src[pos + 2] === '.')) {
        pos++;
        while (pos < len && (isDigit(src.charCodeAt(pos)) || src[pos] === '_')) {
          pos++;
        }
      }
      if (pos < len && (src[pos] === 'e' || src[pos] === 'E')) {
        const expStart = pos;
        pos++;
        if (pos < len && (src[pos] === '+' || src[pos] === '-')) {
          pos++;
        }
        if (pos < len && isDigit(src.charCodeAt(pos))) {
          while (pos < len && (isDigit(src.charCodeAt(pos)) || src[pos] === '_')) {
            pos++;
          }
        } else {
          pos = expStart;
        }
      }
      if (pos < len && (src[pos] === 'j' || src[pos] === 'J')) {
        pos++;
      }
      tokens.push({ kind: 'NUMBER', value: src.slice(start, pos), start, end: pos });
      continue;
    }

    // Operators & delimiters.
    const start = pos;
    if (ch === '(' || ch === '[' || ch === '{') {
      parenLevel++;
      pos++;
      tokens.push({ kind: 'OP', value: ch, start, end: pos });
      continue;
    }
    if (ch === ')' || ch === ']' || ch === '}') {
      if (parenLevel > 0) {
        parenLevel--;
      }
      pos++;
      tokens.push({ kind: 'OP', value: ch, start, end: pos });
      continue;
    }
    if (ch === ',' || ch === ';' || ch === '~') {
      pos++;
      tokens.push({ kind: 'OP', value: ch, start, end: pos });
      continue;
    }
    if (pos + 2 < len) {
      const three = src.slice(pos, pos + 3);
      if (THREE_CHAR_OPS.has(three)) {
        pos += 3;
        tokens.push({ kind: 'OP', value: three, start, end: pos });
        continue;
      }
    }
    if (pos + 1 < len) {
      const two = src.slice(pos, pos + 2);
      if (TWO_CHAR_OPS.has(two)) {
        pos += 2;
        tokens.push({ kind: 'OP', value: two, start, end: pos });
        continue;
      }
    }
    if (':.@=+-*/%&|^<>!'.includes(ch)) {
      pos++;
      tokens.push({ kind: 'OP', value: ch, start, end: pos });
      continue;
    }

    // Unknown character: record syntax error and keep going.
    pos++;
    errors.push({ message: `Unexpected character '${ch}'`, start, end: pos });
  }

  // Close out any open logical line and remaining indentation levels.
  if (tokens.length > 0 && tokens[tokens.length - 1].kind !== 'NEWLINE' && tokens[tokens.length - 1].kind !== 'DEDENT') {
    tokens.push({ kind: 'NEWLINE', value: '', start: len, end: len });
  }
  while (indents.length > 1) {
    indents.pop();
    tokens.push({ kind: 'DEDENT', value: '', start: len, end: len });
  }
  tokens.push({ kind: 'EOF', value: '', start: len, end: len });

  return { tokens, comments, errors };
}
