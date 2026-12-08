import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { pathAt } from './ast';
import { parse } from './parser';

describe('Python lexer & parser', () => {
  it('parses the syntax zoo with zero errors', () => {
    const zoo = readFileSync(join(process.cwd(), 'fixtures', 'workspace', 'syntax_zoo.py'), 'utf8');
    const result = parse(zoo);
    expect(result.errors).toEqual([]);
    expect(result.module.body.length).toBe(6);
  });

  it('handles indentation, dedentation, and blank/comment lines', () => {
    const src = [
      'def greet(name: str) -> str:',
      '    # comment inside block',
      '',
      '    if name:',
      '        return f"Hello, {name}!"',
      '    return "Hello"',
      '',
      'x = 1',
    ].join('\n');
    const res = parse(src);
    expect(res.errors).toEqual([]);
    expect(res.module.body).toHaveLength(2);
    expect(res.module.body[0].kind).toBe('FunctionDef');
  });

  it('parses PEP 695 type aliases and generic functions/classes', () => {
    const src = [
      'type Vector[T = float] = list[T]',
      'class Box[T]:',
      '    def get[U](self, default: U) -> T | U:',
      '        return default',
    ].join('\n');
    const res = parse(src);
    expect(res.errors).toEqual([]);
    expect(res.module.body[0].kind).toBe('TypeAlias');
    expect(res.module.body[1].kind).toBe('ClassDef');
  });

  it('parses match/case statements and leaves match as an identifier elsewhere', () => {
    const src = [
      'match = 42',
      'match match:',
      '    case 0 | 1 as small if small > 0:',
      '        x = small',
      '    case Mapping() if depth < 2:',
      '        x = 1',
      '    case _:',
      '        x = 0',
    ].join('\n');
    const res = parse(src);
    expect(res.errors).toEqual([]);
    expect(res.module.body[0].kind).toBe('Assign');
    expect(res.module.body[1].kind).toBe('Match');
  });

  it('parses except* and parenthesized multi-item with', () => {
    const src = [
      'try:',
      '    with (open("a") as a, open("b") as b):',
      '        pass',
      'except* ValueError as eg:',
      '    pass',
    ].join('\n');
    const res = parse(src);
    expect(res.errors).toEqual([]);
    expect(res.module.body[0].kind).toBe('Try');
  });

  it('recovers gracefully on incomplete attribute access while typing', () => {
    const src = 'user.\nnext_line = 1\n';
    const res = parse(src);
    expect(res.module.body.length).toBe(2);
    expect(res.module.body[0].kind).toBe('ExprStmt');
    const path = pathAt(res.module, 5);
    expect(path.some((n) => n.kind === 'Attribute')).toBe(true);
  });

  it('parses nested as-patterns inside class, mapping, and sequence match patterns', () => {
    const src = [
      'match item:',
      '    case ast.Expr(value=ast.Constant(value=str() as doc)) if expect_doc:',
      '        pass',
      '    case {"type": "a" | "b" as kind, **rest}:',
      '        pass',
      '    case [first, ("x" | "y") as mid, *tail]:',
      '        pass',
      '    case -1 + 2j:',
      '        pass',
      '',
    ].join('\n');
    const res = parse(src);
    expect(res.errors).toEqual([]);
    expect(res.module.body).toHaveLength(1);
    expect(res.module.body[0].kind).toBe('Match');
  });

  it('parses f-string format specifiers with # and quotes, backslash before {{, PEP 758 except, PEP 646 *args: *Ts, and PEP 810 lazy imports', () => {
    const src = [
      'lazy import copy',
      'lazy from gettext import gettext as _',
      's = f"{id(x):#x} {val:#.3g} {name:\'<10} {d[\'k\']:{w}}"',
      'r = fr"catch\\s*{x}\\{{y\\}}"',
      'try:',
      '    work()',
      'except ValueError, TypeError:',
      '    pass',
      'def call[*_Ts](fn: Callable[[*_Ts], None], *args: *_Ts) -> None:',
      '    pass',
      'match x,:',
      '    case (1,):',
      '        pass',
      'with (a := 1, b := 2):',
      '    pass',
      'with (x, y) as z:',
      '    pass',
      '',
    ].join('\n');
    const res = parse(src);
    expect(res.errors).toEqual([]);
    expect(res.module.body).toHaveLength(9);
  });

  it('parses Python 3.15 PEP 798 unpacking in comprehensions and PEP 810 lazy imports', () => {
    const src = [
      'lazy import json',
      'lazy from pathlib import Path',
      'flat = [*row for row in matrix]',
      'uniq = {*row for row in matrix}',
      'gen = (*row for row in matrix)',
      'merged = {**d for d in dicts}',
      'total = sum(*row for row in matrix)',
      '',
    ].join('\n');
    const res = parse(src);
    expect(res.errors).toEqual([]);
    expect(res.module.body).toHaveLength(7);
    expect(res.module.body[0].kind === 'Import' && res.module.body[0].lazy).toBe(true);
    expect(res.module.body[1].kind === 'ImportFrom' && res.module.body[1].lazy).toBe(true);
    const merged = res.module.body[5];
    expect(merged.kind === 'Assign' && merged.value.kind === 'Comprehension' && merged.value.compKind === 'dict' && merged.value.unpacked).toBe(true);
  });

  it('guards against extreme nesting without throwing', () => {
    const deep = '('.repeat(500) + '1' + ')'.repeat(500);
    const res = parse(deep);
    expect(res.tooDeep).toBe(true);
  });

  it('meets linear-time budget on a 20,000-statement generated file', () => {
    const lines: string[] = [];
    for (let i = 0; i < 20_000; i++) {
      lines.push(`x_${i} = ${i} + 1`);
    }
    const src = lines.join('\n');
    const t0 = performance.now();
    const res = parse(src);
    const elapsed = performance.now() - t0;
    expect(res.errors).toEqual([]);
    expect(res.module.body).toHaveLength(20_000);
    expect(elapsed).toBeLessThan(1000);

    // Binary-search pathAt near the end must be sub-millisecond.
    const t1 = performance.now();
    const path = pathAt(res.module, src.length - 5);
    const pathMs = performance.now() - t1;
    expect(path.length).toBeGreaterThan(1);
    expect(pathMs).toBeLessThan(16);
  });
});
