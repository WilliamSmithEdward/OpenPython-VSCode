import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { codeActions, organizeImports } from './actions';
import { check } from './checks';
import { format } from './format';
import { Index } from './index';
import { folds, selections, todos } from './ranges';
import { openDoc, Service } from './service';
import { flake8Report, mypyReport, ruffReport } from './tools';

function makeService(): { index: Index; service: Service } {
  const index = new Index();
  const builtinsSrc = readFileSync(join(process.cwd(), 'stubs', 'builtins.pyi'), 'utf8');
  index.set(openDoc('file:///stubs/builtins.pyi', builtinsSrc, 'builtins', true).info);
  return { index, service: new Service(index) };
}

describe('Phase 2: checks, actions, formatting, ranges, tools, and hierarchies', () => {
  it('detects unused imports, unreachable code, duplicate dict keys, unused locals, and respects ignore comments', () => {
    const { index, service } = makeService();
    const src = [
      'import os',
      'import sys  # openpython-ignore: unused-import',
      '',
      'def demo() -> int:',
      '    unused = 42',
      '    d = {"a": 1, "a": 2}',
      '    return len(d)',
      '    x = 99',
    ].join('\n');
    const doc = openDoc('file:///ws/demo.py', src, 'demo');
    index.set(doc.info);
    const problems = check(doc, service);
    const codes = problems.map((p) => p.code);
    expect(codes).toContain('unused-import');
    expect(codes).toContain('unused-variable');
    expect(codes).toContain('duplicate-key');
    expect(codes).toContain('unreachable');
    // `sys` was silenced by `# openpython-ignore: unused-import`
    expect(problems.filter((p) => p.code === 'unused-import')).toHaveLength(1);
  });

  it('organizes imports PEP 8 style and removes unused ones', () => {
    const src = [
      'import sys',
      'from .local import helper',
      'import os',
      'from __future__ import annotations',
      '',
      'print(os.sep, helper)',
    ].join('\n');
    const doc = openDoc('file:///ws/app.py', src, 'app');
    const edits = organizeImports(doc);
    expect(edits).toHaveLength(1);
    expect(edits[0].text).toBe(
      'from __future__ import annotations\n\nimport os\n\nfrom .local import helper\n',
    );
  });

  it('offers auto-import, docstring generation, and __init__ generation actions', () => {
    const { index } = makeService();
    const models = openDoc('file:///ws/models.py', 'class Account:\n    pass\n', 'models');
    index.set(models.info);

    const src = [
      'class User:',
      '    name: str',
      '    age: int = 0',
      '',
      'def make(a: Account) -> User:',
      '    return User()',
    ].join('\n');
    const doc = openDoc('file:///ws/app.py', src, 'app');

    const clsActions = codeActions(doc, { start: 6, end: 10 }, [], index);
    expect(clsActions.some((a) => a.title.includes("Generate '__init__'"))).toBe(true);

    const fnStart = src.indexOf('def make');
    const fnActions = codeActions(doc, { start: fnStart + 4, end: fnStart + 8 }, [], index);
    expect(fnActions.some((a) => a.title.includes("Generate docstring for 'make'"))).toBe(true);

    const accStart = src.indexOf('Account');
    const impActions = codeActions(doc, { start: accStart, end: accStart + 7 }, [], index);
    expect(impActions.some((a) => a.title === "Import 'Account' from 'models'")).toBe(true);
  });

  it('formats whitespace while proving token equivalence and preserving unary/keyword spacing', () => {
    const src = 'def f(a=1,b=2):\n    x=a+b  \n    y=-x\n    return f(a=y,b=1)\n\n\n\n';
    const edits = format(src);
    expect(edits).toBeDefined();
    expect(edits!.length).toBe(1);
    const formatted = edits![0].text;
    expect(formatted).toBe('def f(a=1, b=2):\n    x = a + b\n    y = -x\n    return f(a=y, b=1)\n');
    // Second run is idempotent.
    expect(format(formatted)).toEqual([]);
  });

  it('computes folding ranges, smart select, and TODO markers', () => {
    const src = [
      'import os',
      'import sys',
      '# region helpers',
      '# TODO: refactor this',
      'def foo():',
      '    return 1 + 2',
      '# endregion',
    ].join('\n');
    const doc = openDoc('file:///ws/r.py', src, 'r');
    const f = folds(doc);
    expect(f.some((r) => r.kind === 'imports')).toBe(true);
    expect(f.some((r) => r.kind === 'region')).toBe(true);
    expect(selections(doc, src.indexOf('1 + 2')).length).toBeGreaterThanOrEqual(3);
    expect(todos(doc, ['TODO', 'FIXME'])).toHaveLength(1);
  });

  it('computes semantic tokens, inlay hints, type definition, implementations, highlights, and call hierarchy', () => {
    const { index, service } = makeService();
    const src = [
      'class Base:',
      '    def run(self, count: int) -> str:',
      '        return "ok"',
      '',
      'class Child(Base):',
      '    def run(self, count: int) -> str:',
      '        return "child"',
      '',
      'def main() -> str:',
      '    obj = Child()',
      '    res = obj.run(5)',
      '    return res',
    ].join('\n');
    const doc = openDoc('file:///ws/h.py', src, 'h');
    index.set(doc.info);

    const sem = service.semanticTokens(doc);
    expect(sem.some((t) => t.type === 'class' && t.modifiers.includes('declaration'))).toBe(true);
    expect(sem.some((t) => t.type === 'method')).toBe(true);

    const hints = service.inlayHints(doc, { start: 0, end: src.length }, {
      parameterNames: 'literals',
      variableTypes: true,
      returnTypes: false,
    });
    expect(hints.some((h) => h.label === 'count=')).toBe(true);
    expect(hints.some((h) => h.label === ': Child')).toBe(true);

    const typeDef = service.typeDefinition(doc, src.indexOf('obj.run') + 1);
    expect(typeDef[0]?.fqn).toBe('h.Child');

    const baseSym = index.lookup('h.Base')[0];
    expect(service.implementations(baseSym).map((s) => s.fqn)).toEqual(['h.Child']);

    const childRun = index.lookup('h.Child.run')[0];
    expect(service.overriddenMethod(childRun)?.fqn).toBe('h.Base.run');

    const mainSym = index.lookup('h.main')[0];
    expect(service.outgoingCalls(doc, mainSym).some((c) => c.callee.fqn === 'h.Child.run')).toBe(true);
    expect(service.incomingCalls(doc, childRun).some((c) => c.caller?.fqn === 'h.main')).toBe(true);

    const hl = service.highlights(doc, src.indexOf('res =') + 1);
    expect(hl.some((h) => h.write)).toBe(true);
    expect(hl.some((h) => !h.write)).toBe(true);
  });

  it('parses Ruff, Mypy, and Flake8 reports', () => {
    const ruff = ruffReport(JSON.stringify([{ filename: 'a.py', code: 'F401', message: 'unused', location: { row: 1, column: 8 } }]));
    expect(ruff?.problems).toHaveLength(1);
    expect(ruff?.problems[0].code).toBe('F401');

    const mypy = mypyReport('a.py:10:5: error: Incompatible return value type [return-value]\nFound 1 error\n');
    expect(mypy.problems).toHaveLength(1);
    expect(mypy.problems[0].code).toBe('return-value');

    const flake8 = flake8Report('a.py:3:1:E302:expected 2 blank lines\n');
    expect(flake8.problems).toHaveLength(1);
    expect(flake8.problems[0].code).toBe('E302');
  });
});
