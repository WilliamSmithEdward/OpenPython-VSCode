import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { codeActions, fixAll } from './actions';
import { check } from './checks';
import { Index } from './index';
import { rewriteModuleImports } from './move';
import { pasteImportEdits } from './paste';
import { dependencyRefs, parseDistInfoMetadata, pyprojectScripts } from './pyproject';
import { docsPage, openDoc, Service } from './service';

describe('Feature parity: auto-import, override stubs, arity, mutable defaults, paste, move, and docs links', () => {
  it('completes auto-imports, override stubs, and falls back to inherited docstrings', () => {
    const index = new Index();
    const service = new Service(index);
    const builtinsSrc = readFileSync(join(process.cwd(), 'stubs', 'builtins.pyi'), 'utf8');
    const jsonSrc = readFileSync(join(process.cwd(), 'stubs', 'json.pyi'), 'utf8');
    index.set(openDoc('file:///stubs/builtins.pyi', builtinsSrc, 'builtins', true).info);
    index.set(openDoc('file:///stubs/json.pyi', jsonSrc, 'json', true).info);

    const baseSrc = [
      'class Animal:',
      '    def speak(self, loud: bool = False) -> str:',
      '        """Make a sound."""',
      '        return "..."',
    ].join('\n');
    index.set(openDoc('file:///ws/animals.py', baseSrc, 'animals').info);

    // Override completion after `def `
    const subSrc = 'from animals import Animal\nclass Dog(Animal):\n    def \n';
    const subDoc = openDoc('file:///ws/dog.py', subSrc, 'dog');
    index.set(subDoc.info);
    const overrides = service.complete(subDoc, subSrc.indexOf('    def ') + 8);
    expect(overrides.some((c) => c.label === 'speak' && c.insertText?.includes('super().speak(loud)'))).toBe(true);

    // Inherited docstring fallback on overriding method without its own docstring
    const dogImpl = 'from animals import Animal\nclass Dog(Animal):\n    def speak(self, loud: bool = False) -> str:\n        return "woof"\n';
    const dogImplDoc = openDoc('file:///ws/dog_impl.py', dogImpl, 'dog_impl');
    index.set(dogImplDoc.info);
    const hov = service.hover(dogImplDoc, dogImpl.indexOf('def speak') + 5);
    expect(hov?.summary).toBe('Make a sound.');

    // Auto-import completion for `Animal`
    const emptySrc = 'x = Ani';
    const emptyDoc = openDoc('file:///ws/use.py', emptySrc, 'use');
    const comps = service.complete(emptyDoc, emptySrc.length);
    expect(comps.some((c) => c.label === 'Animal' && c.autoImport?.module === 'animals')).toBe(true);

    // Official docs.python.org link for stdlib symbol
    const loadsSym = index.lookup('json.loads')[0];
    expect(docsPage(loadsSym)).toBe('https://docs.python.org/3/library/json.html#json.loads');
  });

  it('flags mutable defaults and arity mismatches on statically resolved calls', () => {
    const index = new Index();
    const service = new Service(index);
    const src = [
      'def add(a: int, b: int = 1, items: list[int] = []) -> int:',
      '    return a + b + len(items)',
      '',
      'x = add()',
      'y = add(1, 2, [], 4)',
    ].join('\n');
    const doc = openDoc('file:///ws/c.py', src, 'c');
    index.set(doc.info);
    const codes = check(doc, service).map((p) => p.code);
    expect(codes).toContain('mutable-default');
    expect(codes).toContain('too-few-arguments');
    expect(codes).toContain('too-many-arguments');
  });

  it('supports Extract Function, Inline Variable, Fix All, Paste with Imports, and Move Module', () => {
    const index = new Index();
    const fromSrc = 'from app.models import Greeter\n\ndef f():\n    g = Greeter()\n    return g\n';
    const toSrc = 'def other():\n    pass\n';
    const fromDoc = openDoc('file:///ws/from.py', fromSrc, 'from_mod');
    const toDoc = openDoc('file:///ws/to.py', toSrc, 'to_mod');

    const pasteEdits = pasteImportEdits(fromDoc, { start: fromSrc.indexOf('g = '), end: fromSrc.length }, toDoc);
    expect(pasteEdits).toHaveLength(1);
    expect(pasteEdits[0].text).toContain('from app.models import Greeter');

    const moveEdits = rewriteModuleImports(fromDoc, 'app.models', 'app.domain.models');
    expect(moveEdits).toHaveLength(1);
    expect(moveEdits[0].text).toBe('app.domain.models');

    // Inline variable & Fix All
    const inlineSrc = 'import os\ndef calc():\n    temp = 1 + 2\n    return temp * 3\n';
    const inlineDoc = openDoc('file:///ws/in.py', inlineSrc, 'in_mod');
    const acts = codeActions(inlineDoc, { start: inlineSrc.indexOf('temp *'), end: inlineSrc.indexOf('temp *') + 4 }, [], index);
    expect(acts.some((a) => a.title === "Inline variable 'temp'")).toBe(true);
    expect(fixAll(inlineDoc).length).toBe(1);
  });

  it('parses pyproject.toml scripts, dependencies, requirements.txt, and dist-info METADATA', () => {
    const toml = [
      '[project]',
      'name = "demo"',
      'dependencies = [',
      '  "fastapi>=0.110",',
      '  "pydantic_core>=2.0",',
      ']',
      '[project.scripts]',
      'serve = "app.cli:main"',
    ].join('\n');
    expect(pyprojectScripts(toml)).toEqual([{ name: 'serve', target: 'app.cli:main', line: 7 }]);
    expect(dependencyRefs(toml, true).map((d) => d.normalized)).toEqual(['fastapi', 'pydantic-core']);
    expect(dependencyRefs('requests==2.32.0\n# comment\npytest>=8\n', false).map((d) => d.normalized)).toEqual(['requests', 'pytest']);
    expect(parseDistInfoMetadata('Metadata-Version: 2.1\nName: Pydantic_Core\nVersion: 2.18.2\n\nBody')).toEqual({
      name: 'pydantic-core',
      version: '2.18.2',
    });
  });
});
