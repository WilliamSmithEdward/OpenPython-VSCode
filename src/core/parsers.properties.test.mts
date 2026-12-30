// Properties of the readers that take text OpenPython does not control:
// the Python lexer, parser, compile-time checker, docstring parser, formatter,
// and glob matcher. The unit tests run each a hundred times; the Fuzz workflow
// sets OPENPYTHON_PROPERTY_RUNS to run them far longer. A failure prints the
// smallest input that breaks the property, which becomes an example in that
// reader's own tests with the fix.
import * as fc from 'fast-check';
import { expect, test } from 'vitest';
import { compileErrors } from './compile.js';
import { parseDocstring } from './docstrings.js';
import { format } from './format.js';
import { globToRegExp } from './glob.js';
import { lex } from './lexer.js';
import { parse } from './parser.js';
import { versionErrors } from './versions.js';

const numRuns = Number(process.env.OPENPYTHON_PROPERTY_RUNS ?? 100);
const timeout = Math.max(5000, numRuns * 20);

const PIECES = [
  'def ', 'async def ', 'class ', 'return ', 'yield ', 'yield from ', 'await ', 'lambda ', 'if ', 'elif ', 'else:',
  'for ', 'async for ', 'in ', 'while ', 'try:', 'except ', 'except* ', 'finally:', 'with ', 'async with ', 'as ',
  'match ', 'case ', 'type ', 'lazy ', 'import ', 'from ', 'pass', 'break', 'continue', 'raise ', 'assert ', 'del ',
  'global ', 'nonlocal ', 'and ', 'or ', 'not ', 'is ', 'True', 'False', 'None',
  '(', ')', '[', ']', '{', '}', ':', ';', ',', '.', '...', '@', '=', ':=', '==', '!=', '<=', '>=', '<', '>',
  '+', '-', '*', '**', '/', '//', '%', '&', '|', '^', '~', '<<', '>>', '->',
  'f"', 'fr"', 't"', 'r"', 'b"', '"', "'", '"""', "'''", '{x:#x}', '{{', '}}', '\\', '# comment\n',
  '    ', '\t', '\n', '\r\n', ' ', 'a', 'b', 'x', '0', '1', '0x1f', '3.14', '1j',
];

const python = fc.oneof(
  fc.array(fc.oneof(fc.constantFrom(...PIECES), fc.string({ maxLength: 4 })), { maxLength: 60 }).map((parts) => parts.join('')),
  fc.array(fc.constantFrom(...PIECES), { maxLength: 60 }).map((parts) => parts.join('')),
  fc.string({ maxLength: 200 }),
);

const run = (property: fc.Property<[string]>): void => {
  fc.assert(property, { numRuns });
};

test('the lexer does not throw, and keeps every token inside the source text', () => {
  run(fc.property(python, (src) => {
    const res = lex(src);
    for (const token of res.tokens) {
      expect(token.start).toBeGreaterThanOrEqual(0);
      expect(token.end).toBeGreaterThanOrEqual(token.start);
      expect(token.end).toBeLessThanOrEqual(src.length);
    }
    for (const err of res.errors) {
      expect(err.start).toBeGreaterThanOrEqual(0);
      expect(err.end).toBeLessThanOrEqual(src.length);
    }
  }));
}, timeout);

test('the parser, compile checker, and version checker do not throw and keep errors in range', () => {
  run(fc.property(python, (src) => {
    const res = parse(src);
    for (const err of res.errors) {
      expect(err.start).toBeGreaterThanOrEqual(0);
      expect(err.end).toBeLessThanOrEqual(src.length);
    }
    for (const err of compileErrors(res.module)) {
      expect(err.start).toBeGreaterThanOrEqual(0);
      expect(err.end).toBeLessThanOrEqual(src.length);
    }
    for (const err of versionErrors(res.module, '3.10')) {
      expect(err.start).toBeGreaterThanOrEqual(0);
      expect(err.end).toBeLessThanOrEqual(src.length);
    }
  }));
}, timeout);

test('the formatter, docstring parser, and glob matcher do not throw on arbitrary input', () => {
  run(fc.property(python, (src) => {
    const edits = format(src);
    if (edits) {
      for (const edit of edits) {
        expect(edit.start).toBeGreaterThanOrEqual(0);
        expect(edit.end).toBeGreaterThanOrEqual(edit.start);
        expect(edit.end).toBeLessThanOrEqual(src.length);
      }
    }
    parseDocstring(src);
    globToRegExp(src);
  }));
}, timeout * 2);

test('globToRegExp handles regex quantifiers inside brace alternations', () => {
  expect(() => globToRegExp('{*}}')).not.toThrow();
  expect(() => globToRegExp('{a*,b?}')).not.toThrow();
});
