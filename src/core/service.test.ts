import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { check } from './checks';
import { parseDocstring } from './docstrings';
import { Index } from './index';
import { openDoc, Service } from './service';

function setupIndex(): { index: Index; service: Service } {
  const index = new Index();
  const builtinsSrc = readFileSync(join(process.cwd(), 'stubs', 'builtins.pyi'), 'utf8');
  index.set(openDoc('file:///stubs/builtins.pyi', builtinsSrc, 'builtins', true).info);
  return { index, service: new Service(index) };
}

describe('Core language service', () => {
  it('parses Google, NumPy, and reST docstrings', () => {
    const google = parseDocstring('"""Greets a user.\n\nArgs:\n    name (str): The user name.\n\nReturns:\n    The greeting.\n\nRaises:\n    ValueError: If name is empty.\n"""');
    expect(google.summary).toBe('Greets a user.');
    expect(google.notes.params?.name).toBe('The user name.');
    expect(google.notes.returns).toBe('The greeting.');
    expect(google.notes.raises?.[0]).toEqual({ type: 'ValueError', text: 'If name is empty.' });

    const rest = parseDocstring('"""Adds two numbers.\n\n:param a: First number.\n:returns: Sum.\n:raises TypeError: Bad input.\n"""');
    expect(rest.notes.params?.a).toBe('First number.');
    expect(rest.notes.returns).toBe('Sum.');
    expect(rest.notes.raises?.[0].type).toBe('TypeError');
  });

  it('resolves cross-module imports, hovers, completions, and signature help', () => {
    const { index, service } = setupIndex();
    const modelsSrc = [
      'class User:',
      '    """A registered user."""',
      '    def __init__(self, name: str, age: int = 0) -> None:',
      '        self.name: str = name',
      '        self.age: int = age',
      '',
      '    def greet(self, prefix: str = "Hi") -> str:',
      '        """Return a greeting.',
      '',
      '        Args:',
      '            prefix: Greeting prefix.',
      '        """',
      '        return f"{prefix}, {self.name}"',
    ].join('\n');

    const mainSrc = [
      'from app.models import User',
      '',
      'def run(u: User) -> str:',
      '    msg = u.greet(prefix="Hello")',
      '    return msg.upper()',
    ].join('\n');

    const modelsDoc = openDoc('file:///ws/app/models.py', modelsSrc, 'app.models');
    const mainDoc = openDoc('file:///ws/main.py', mainSrc, 'main');
    index.set(modelsDoc.info);
    index.set(mainDoc.info);

    // Hover on `u.greet`
    const greetOffset = mainSrc.indexOf('greet') + 2;
    const hover = service.hover(mainDoc, greetOffset);
    expect(hover?.signature).toContain('def User.greet');
    expect(hover?.summary).toBe('Return a greeting.');
    expect(hover?.notes?.params?.prefix).toBe('Greeting prefix.');

    // Hover on `msg.upper` (inferred from `u.greet()` -> `str` -> `builtins.str.upper`)
    const upperOffset = mainSrc.indexOf('upper') + 2;
    const upperHover = service.hover(mainDoc, upperOffset);
    expect(upperHover?.signature).toContain('def str.upper');

    // Signature help inside `u.greet(`
    const sigOffset = mainSrc.indexOf('prefix="Hello"');
    const sig = service.signatureHelp(mainDoc, sigOffset);
    expect(sig?.label).toContain('greet(prefix: str = "Hi") -> str');

    // Member completion on `u.`
    const dotSrc = 'from app.models import User\ndef f(u: User):\n    u.\n';
    const dotDoc = openDoc('file:///ws/dot.py', dotSrc, 'dot');
    const items = service.complete(dotDoc, dotSrc.indexOf('u.') + 2);
    expect(items.map((i) => i.label)).toEqual(expect.arrayContaining(['greet', 'name', 'age']));

    // References to `User` across files
    const userRes = service.resolve(mainDoc, mainSrc.indexOf('User') + 1);
    expect(userRes?.syms[0].fqn).toBe('app.models.User');
    expect(service.references(mainDoc, userRes!).length).toBeGreaterThanOrEqual(1);
    expect(service.references(modelsDoc, userRes!).length).toBeGreaterThanOrEqual(1);
  });

  it('skips arity diagnostics on decorated, overloaded, and locally shadowed functions', () => {
    const index = new Index();
    const service = new Service(index);
    const src = [
      'import pytest',
      'from typing import overload',
      '',
      '@pytest.fixture',
      'def make_op(request):',
      '    return lambda a, b: a + b',
      '',
      '@overload',
      'def select(a: int) -> int: ...',
      '@overload',
      'def select(a: int, b: int) -> int: ...',
      'def select(*args):',
      '    return sum(args)',
      '',
      'def f():',
      '    pass',
      '',
      'def test_all(make_op):',
      '    make_op(1, 2)',
      '    select(1, 2)',
      '    def f(x):',
      '        return x',
      '    f(42)',
      '',
    ].join('\n');
    const doc = openDoc('file:///ws/arity.py', src, 'arity');
    index.set(doc.info);
    const problems = check(doc, service).filter(
      (p) => p.code === 'too-few-arguments' || p.code === 'too-many-arguments',
    );
    expect(problems).toEqual([]);
  });

  it('resolves hover on self.method in a non-indexed virtual diff snapshot', () => {
    const { service } = setupIndex();
    const diffSrc = [
      'class SnapshotOnly:',
      '    def old_method(self, count: int) -> str:',
      '        """Removed in working tree."""',
      '        return str(count)',
      '',
      '    def caller(self) -> str:',
      '        return self.old_method(3)',
      '',
    ].join('\n');
    // Intentionally NOT inserted into `index` (mirrors `git:` / snapshot diff panes).
    const diffDoc = openDoc('git:///ws/app/models.py', diffSrc, 'app.models');
    const offset = diffSrc.lastIndexOf('old_method') + 2;
    const hover = service.hover(diffDoc, offset);
    expect(hover?.signature).toContain('def SnapshotOnly.old_method(self, count: int) -> str');
    expect(hover?.summary).toBe('Removed in working tree.');
  });
});
