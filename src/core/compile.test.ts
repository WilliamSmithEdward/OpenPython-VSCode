import { describe, expect, it } from 'vitest';
import { compileErrors } from './compile';
import { parse } from './parser';
import { lowestRequiresPython, requiresPythonFromPyproject, versionErrors } from './versions';

describe('compile-time & version checks', () => {
  it('flags return/yield/await/break outside valid scopes', () => {
    const src = [
      'return 1',
      'break',
      'def sync_fn():',
      '    await foo()',
    ].join('\n');
    const parsed = parse(src);
    expect(parsed.errors).toEqual([]);
    const errs = compileErrors(parsed.module);
    expect(errs.map((e) => e.message)).toEqual([
      "'return' outside function",
      "'break' outside loop",
      "'await' outside async function",
    ]);
  });

  it('flags duplicate parameters and non-default after default', () => {
    const src = 'def f(a=1, b, a=2):\n    pass\n';
    const parsed = parse(src);
    expect(parsed.errors).toEqual([]);
    const errs = compileErrors(parsed.module);
    expect(errs.some((e) => e.message.includes('follows parameter with a default'))).toBe(true);
    expect(errs.some((e) => e.message.includes("Duplicate argument 'a'"))).toBe(true);
  });

  it('flags mixing except and except* or bare except not last', () => {
    const src = 'try:\n    pass\nexcept:\n    pass\nexcept ValueError:\n    pass\n';
    const parsed = parse(src);
    expect(compileErrors(parsed.module).some((e) => e.message.includes('must be last'))).toBe(true);

    const mixed = 'try:\n    pass\nexcept ValueError:\n    pass\nexcept* TypeError:\n    pass\n';
    expect(compileErrors(parse(mixed).module).some((e) => e.message.includes("Cannot have both 'except' and 'except*'"))).toBe(true);
  });

  it('checks Python version-gated syntax accurately', () => {
    const matchCode = 'match x:\n    case 1:\n        pass\n';
    expect(versionErrors(parse(matchCode).module, '3.9')).toHaveLength(1);
    expect(versionErrors(parse(matchCode).module, '3.10')).toHaveLength(0);

    const pep695 = 'type Point[T = int] = tuple[T, T]\n';
    expect(versionErrors(parse(pep695).module, '3.11').length).toBeGreaterThanOrEqual(2);
    expect(versionErrors(parse(pep695).module, '3.12')).toHaveLength(1); // PEP 696 default needs 3.13
    expect(versionErrors(parse(pep695).module, '3.13')).toHaveLength(0);

    const tstr = 'x = t"hello {name}"\n';
    expect(versionErrors(parse(tstr).module, '3.13')).toHaveLength(1);
    expect(versionErrors(parse(tstr).module, '3.14')).toHaveLength(0);

    const py315 = [
      'lazy import json',
      'flat = [*x for x in xs]',
      'merged = {**d for d in ds}',
      '',
    ].join('\n');
    expect(versionErrors(parse(py315).module, '3.14')).toHaveLength(3);
    expect(versionErrors(parse(py315).module, '3.15')).toHaveLength(0);
  });

  it('enforces PEP 810 lazy import compile-time rules', () => {
    const valid = 'lazy import os\nif True:\n    lazy from pathlib import Path\n';
    expect(compileErrors(parse(valid).module)).toEqual([]);

    const invalid = [
      'def f():',
      '    lazy import os',
      'class C:',
      '    lazy from sys import argv',
      'try:',
      '    lazy import json',
      'except Exception:',
      '    pass',
      'lazy from os import *',
      'lazy from __future__ import annotations',
      '',
    ].join('\n');
    const parsed = parse(invalid);
    expect(parsed.errors).toEqual([]);
    const msgs = compileErrors(parsed.module).map((e) => e.message);
    expect(msgs).toEqual([
      'lazy import not allowed inside functions',
      'lazy import not allowed inside classes',
      'lazy import not allowed inside try/except blocks',
      'lazy from ... import * is not allowed',
      'lazy from __future__ import is not allowed',
    ]);
  });

  it('parses requires-python from pyproject.toml', () => {
    expect(lowestRequiresPython('>=3.10,<3.14')).toBe('3.10');
    expect(lowestRequiresPython('~=3.11.2')).toBe('3.11');
    expect(requiresPythonFromPyproject('[project]\nname = "demo"\nrequires-python = ">=3.9"\n')).toBe('3.9');
  });
});
