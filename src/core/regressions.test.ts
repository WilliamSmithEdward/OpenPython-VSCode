import { describe, expect, it } from 'vitest';
import { codeActions, organizeImports } from './actions';
import { check } from './checks';
import { parseDocstring } from './docstrings';
import { format } from './format';
import { Index } from './index';
import { pasteImportEditsFromSnapshot, snapshotCopiedImports } from './paste';
import { parseCoberturaXml, parsePytestOutput } from './pytest';
import { openDoc, Service } from './service';

function moduleNameFor(uri: string): string {
  const path = uri.replace(/^file:\/\/\//, '').replace(/\.py$/, '');
  return path.endsWith('/__init__') ? path.slice(0, -'/__init__'.length).replace(/\//g, '.') : path.replace(/\//g, '.');
}

function makeEnv(files: Record<string, string>) {
  const index = new Index();
  const docs = new Map<string, ReturnType<typeof openDoc>>();
  for (const [uri, src] of Object.entries(files)) {
    const doc = openDoc(uri, src, moduleNameFor(uri), false);
    docs.set(uri, doc);
    index.set(doc.info);
  }
  const service = new Service(index);
  return { index, docs, service };
}

function applyFormat(src: string): string {
  const edits = format(src);
  if (!edits || edits.length === 0) return src;
  return edits[0].text;
}

describe('formatter fixes', () => {
  it('keeps decorators and unary unpacking tight while spacing before open parens', () => {
    expect(applyFormat('@decorator\ndef f(*args, **kwargs):\n    x=(1)\n    return x\n'))
      .toBe('@decorator\ndef f(*args, **kwargs):\n    x = (1)\n    return x\n');
  });

  it('treats leading unary minus on a new line inside parens as unary', () => {
    expect(applyFormat('x = (\n    -1\n)\n')).toBe('x = (\n    -1\n)\n');
  });

  it('preserves trailing spaces and blank lines inside multiline strings', () => {
    const src = 's = """line1   \n\n\n\nline2"""\n';
    expect(applyFormat(src)).toBe(src);
  });
});

describe('docstring parser fixes', () => {
  it('only flags directive-style deprecation notices', () => {
    expect(parseDocstring('"""This helper is not deprecated yet."""').deprecated).toBe(false);
    const sphinx = parseDocstring('""".. deprecated:: 2.0\n   Use new_fn instead."""');
    expect(sphinx.deprecated).toBe(true);
    expect(sphinx.notes.deprecated).toContain('2.0');
    const prose = parseDocstring('"""Deprecated: use new_fn instead."""');
    expect(prose.deprecated).toBe(true);
    expect(prose.notes.deprecated).toContain('use new_fn');
  });

  it('does not split Google Args continuation lines containing colons', () => {
    const parsed = parseDocstring('"""Summary.\n\nArgs:\n    url: Target address.\n        Example: https://example.com\n    timeout: Seconds.\n"""');
    expect(Object.keys(parsed.notes.params ?? {})).toEqual(['url', 'timeout']);
    expect(parsed.notes.params?.url).toContain('https://example.com');
  });

  it('consumes Sphinx :type: lines without leaking them into summary', () => {
    const parsed = parseDocstring('"""Compute value.\n\n:param x: Input.\n:type x: int\n:returns: Result.\n"""');
    expect(parsed.notes.params?.x).toBe('Input.');
    expect(parsed.notes.returns).toBe('Result.');
  });
});

describe('checks fixes', () => {
  it('handles bare noqa prose and spaced noqa code lists', () => {
    const { docs, service } = makeEnv({
      'file:///a.py': 'import os  # noqa keep for side effect\nimport sys  # noqa: unused-import, unused-variable\n',
    });
    expect(check(docs.get('file:///a.py')!, service)).toEqual([]);
  });

  it('does not flag global or nonlocal declarations as unused locals', () => {
    const { docs, service } = makeEnv({
      'file:///a.py': 'x = 0\ndef f():\n    global x\n    x = 1\n',
    });
    expect(check(docs.get('file:///a.py')!, service).filter((p) => p.code === 'unused-variable')).toEqual([]);
  });

  it('distinguishes 64-bit integer keys and raw vs regular string keys', () => {
    const { docs, service } = makeEnv({
      'file:///a.py': 'd = {1000000000000000001: 1, 1000000000000000002: 2, r"\\n": 3, "\\n": 4}\n',
    });
    expect(check(docs.get('file:///a.py')!, service).filter((p) => p.code === 'duplicate-key')).toEqual([]);
  });
});

describe('service, symbols, and index fixes', () => {
  it('unwraps Optional and union-with-None types for member resolution', () => {
    const src = [
      'class Widget:',
      '    def render(self) -> None: ...',
      'def f(a: Optional[Widget], b: Widget | None):',
      '    a.render()',
      '    b.render()',
      '',
    ].join('\n');
    const { docs, service } = makeEnv({ 'file:///a.py': src });
    const doc = docs.get('file:///a.py')!;
    const aOff = src.indexOf('a.render') + 2;
    const bOff = src.indexOf('b.render') + 2;
    expect(service.resolve(doc, aOff)?.syms[0]?.name).toBe('render');
    expect(service.resolve(doc, bOff)?.syms[0]?.name).toBe('render');
  });

  it('binds dotted import a.b to module a rather than a.b', () => {
    const { docs, service } = makeEnv({
      'file:///pkg/__init__.py': 'TOP = 1\n',
      'file:///pkg/sub.py': 'SUB = 2\n',
      'file:///main.py': 'import pkg.sub\nprint(pkg.TOP)\n',
    });
    const doc = docs.get('file:///main.py')!;
    const off = doc.src.indexOf('TOP');
    expect(service.resolve(doc, off)?.syms[0]?.fqn).toBe('pkg.TOP');
  });

  it('synthesizes __init__ signature for @dataclass classes', () => {
    const src = [
      'from dataclasses import dataclass',
      '@dataclass',
      'class Point:',
      '    x: int',
      '    y: int = 0',
      'Point(',
    ].join('\n');
    const { docs, service } = makeEnv({ 'file:///a.py': src });
    const doc = docs.get('file:///a.py')!;
    const sig = service.signatureHelp(doc, src.length);
    expect(sig?.params.map((p) => p.label)).toEqual(['x: int', 'y: int = 0']);
  });

  it('collects imports inside if TYPE_CHECKING blocks', () => {
    const { docs, service } = makeEnv({
      'file:///models.py': 'class User:\n    pass\n',
      'file:///a.py': 'if TYPE_CHECKING:\n    from models import User\ndef f(u: User): ...\n',
    });
    const doc = docs.get('file:///a.py')!;
    const off = doc.src.lastIndexOf('User');
    expect(service.resolve(doc, off)?.syms[0]?.fqn).toBe('models.User');
  });

  it('resolves parameters and except handler bindings and includes them in references', () => {
    const src = 'def f(val):\n    try:\n        return val\n    except Exception as err:\n        return err\n';
    const { docs, service } = makeEnv({ 'file:///a.py': src });
    const doc = docs.get('file:///a.py')!;
    const paramRes = service.resolve(doc, src.indexOf('val'));
    expect(paramRes?.local).toBeDefined();
    expect(service.references(doc, paramRes!).length).toBe(2);

    const errRes = service.resolve(doc, src.indexOf('err'));
    expect(errRes?.local).toBeDefined();
    expect(service.references(doc, errRes!).length).toBe(2);
  });

  it('places return-type inlay hint after annotated parameters', () => {
    const src = 'def f(x: int):\n    return 1\n';
    const { docs, service } = makeEnv({ 'file:///a.py': src });
    const doc = docs.get('file:///a.py')!;
    const hints = service.inlayHints(doc, { start: 0, end: src.length }, {
      parameterNames: 'none',
      variableTypes: false,
      returnTypes: true,
    });
    expect(hints.length).toBe(1);
    expect(hints[0].offset).toBe(src.indexOf('):') + 1);
    expect(hints[0].label).toContain('int');
  });

  it('Index.clearNonOpen preserves open URIs and drops closed ones', () => {
    const { index } = makeEnv({
      'file:///open.py': 'def keep(): ...\n',
      'file:///closed.py': 'def drop(): ...\n',
    });
    index.clearNonOpen(new Set(['file:///open.py']));
    expect(index.files.has('file:///open.py')).toBe(true);
    expect(index.files.has('file:///closed.py')).toBe(false);
    expect(index.searchSymbols('drop')).toEqual([]);
  });
});

describe('code action fixes', () => {
  it('generateInit orders required fields before defaulted fields and skips ClassVar', () => {
    const src = [
      'class Config:',
      '    tag: ClassVar[str] = "v1"',
      '    port: int = 8080',
      '    host: str',
      '',
    ].join('\n');
    const { docs, index } = makeEnv({ 'file:///a.py': src });
    const doc = docs.get('file:///a.py')!;
    const actions = codeActions(doc, { start: 0, end: 12 }, [], index);
    const init = actions.find((a) => a.title.includes('__init__'));
    expect(init).toBeDefined();
    expect(init!.edits[0].text).toContain('def __init__(self, host: str, port: int = 8080)');
    expect(init!.edits[0].text).not.toContain('tag');
  });

  it('organizeImports skips blocks with embedded comments and preserves CRLF', () => {
    const commented = 'import b\n# keep order\nimport a\n';
    expect(organizeImports(openDoc('file:///a.py', commented, 'a', false))).toEqual([]);

    const crlf = 'import z\r\nimport a\r\n\r\nx = (a, z)\r\n';
    const edits = organizeImports(openDoc('file:///b.py', crlf, 'b', false));
    expect(edits.length).toBe(1);
    expect(edits[0].text).toContain('\r\n');
  });

  it('inlineVariable parenthesizes non-atomic RHS and skips shadowed inner scopes', () => {
    const src = 'def f():\n    x = a + b\n    def g():\n        x = 9\n        return x\n    return x * 2\n';
    const { docs, index } = makeEnv({ 'file:///a.py': src });
    const doc = docs.get('file:///a.py')!;
    const start = src.indexOf('x = a + b');
    const actions = codeActions(doc, { start, end: start + 1 }, [], index);
    const inline = actions.find((a) => a.title.includes('Inline'));
    expect(inline).toBeDefined();
    // Replaces outer `return x * 2` with `(a + b)` and does not touch inner `return x`
    expect(inline!.edits.some((e) => e.text === '(a + b)')).toBe(true);
    expect(inline!.edits.length).toBe(2);
  });
});

describe('pytest and paste fixes', () => {
  it('parses parametrized pytest IDs containing spaces and Windows paths', () => {
    const out = 'tests\\test_math.py::test_add[case with spaces] PASSED\n';
    const parsed = parsePytestOutput(out);
    expect(parsed).toEqual([
      { nodeId: 'tests/test_math.py::test_add[case with spaces]', outcome: 'passed' },
    ]);
  });

  it('parses Cobertura XML lines regardless of attribute order', () => {
    const xml = '<coverage><class filename="app.py"><lines><line hits="3" number="10"/><line number="11" hits="0"/></lines></class></coverage>';
    const cov = parseCoberturaXml(xml);
    expect(cov.get('app.py')).toEqual(new Map([[10, 3], [11, 0]]));
  });

  it('pasteImportEditsFromSnapshot inserts imports even after source text is cut', () => {
    const srcDoc = openDoc('file:///src.py', 'from math import sqrt\n\nval = sqrt(9)\n', 'src', false);
    const start = srcDoc.src.indexOf('val');
    const snap = snapshotCopiedImports(srcDoc, { start, end: srcDoc.src.length });
    const dstDoc = openDoc('file:///dst.py', 'x = 1\n', 'dst', false);
    const edits = pasteImportEditsFromSnapshot(srcDoc.uri, snap, dstDoc);
    expect(edits.length).toBe(1);
    expect(edits[0].text).toContain('from math import sqrt');
  });
});
