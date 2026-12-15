import { describe, expect, it } from 'vitest';
import { codeActions, importInsertOffset, organizeImports } from './actions';
import { check } from './checks';
import { compileErrors } from './compile';
import { parseDocstring } from './docstrings';
import { format } from './format';
import { globToRegExp } from './glob';
import { Index } from './index';
import { analyzeJinja } from './jinja';
import { rewriteModuleImports } from './move';
import { pasteImportEditsFromSnapshot, snapshotCopiedImports } from './paste';
import { dependencyRefs } from './pyproject';
import { parseCoberturaXml, parsePytestOutput } from './pytest';
import { folds, todos } from './ranges';
import { openDoc, Service, unwrapTypeName } from './service';
import { flake8Report, mypyReport } from './tools';
import { versionErrors } from './versions';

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

  it('parseCoberturaXml handles self-closing class tags and merges duplicates', () => {
    const xml = '<coverage><class filename="empty.py" /><class filename="a.py"><lines><line number="1" hits="0"/></lines></class><class filename="a.py"><lines><line number="1" hits="2"/></lines></class></coverage>';
    const cov = parseCoberturaXml(xml);
    expect(cov.has('empty.py')).toBe(false);
    expect(cov.get('a.py')).toEqual(new Map([[1, 2]]));
  });

  it('snapshotCopiedImports resolves relative imports to absolute module paths', () => {
    const srcDoc = openDoc('file:///pkg/mod.py', 'from .utils import helper\n\nres = helper()\n', 'pkg.mod', false);
    const start = srcDoc.src.indexOf('res');
    const snap = snapshotCopiedImports(srcDoc, { start, end: srcDoc.src.length });
    expect(snap).toEqual([{ local: 'helper', line: 'from pkg.utils import helper' }]);
  });
});

describe('pass-2 language, intelligence, and DX fixes', () => {
  it('keeps parenthesized Name spans exact for references', () => {
    const src = 'def f(x):\n    return (x)\n';
    const { docs, service } = makeEnv({ 'file:///a.py': src });
    const doc = docs.get('file:///a.py')!;
    const res = service.resolve(doc, src.indexOf('x)'));
    expect(res?.local).toBeDefined();
    const refs = service.references(doc, res!);
    expect(refs.map((r) => src.slice(r.start, r.end))).toEqual(['x', 'x']);
  });

  it('lexes and parses f-string alignment specifiers, fill quotes, and backslash before brace', () => {
    const doc = openDoc('file:///a.py', 'a = f"{255:=#10x}"\nb = f"{x:\'<10}"\nc = f"\\{y}"\n', 'a', false);
    expect(doc.errors).toEqual([]);
  });

  it('parses PEP 696 starred TypeVarTuple defaults', () => {
    const doc = openDoc('file:///a.py', 'class Box[*Ts = *tuple[int, str]]:\n    pass\n', 'a', false);
    expect(doc.errors).toEqual([]);
  });

  it('flags *args after **kwargs in compileErrors and PEP 758 except A, B in versionErrors', () => {
    const badFn = openDoc('file:///a.py', 'def f(**kwargs, *args):\n    pass\n', 'a', false);
    expect(compileErrors(badFn.module).some((e) => e.message.includes('**kwargs'))).toBe(true);

    const pep758 = openDoc('file:///b.py', 'try:\n    pass\nexcept ValueError, TypeError:\n    pass\n', 'b', false);
    expect(versionErrors(pep758.module, '3.13').some((e) => e.message.includes('PEP 758'))).toBe(true);
    expect(versionErrors(pep758.module, '3.14')).toEqual([]);
  });

  it('todos() ignores empty keywords and globToRegExp supports wildcards inside braces', () => {
    const doc = openDoc('file:///a.py', '# TODO: fix\n', 'a', false);
    expect(todos(doc, ['TODO', '']).length).toBe(1);
    const re = globToRegExp('**/{*.egg-info,__pycache__}/**');
    expect(re.test('foo/bar.egg-info/PKG-INFO')).toBe(true);
    expect(re.test('pkg/__pycache__/a.pyc')).toBe(true);
    expect(re.test('pkg/main.py')).toBe(false);
  });

  it('formatter preserves unary/star/except* spacing', () => {
    const src = 'x = a if b else -1\nfor *a, b in xs:\n    pass\nmatch v:\n    case -1:\n        pass\ntry:\n    pass\nexcept* ValueError:\n    pass\n';
    expect(applyFormat(src)).toBe(src);
  });

  it('parseDocstring handles NumPy colons in descriptions, Google Deprecated body, and NumPy Raises', () => {
    const np = parseDocstring('"""Summary.\n\nParameters\n----------\nx : int\n    Note: must be positive.\n\nRaises\n------\nValueError\n    When x <= 0.\n"""');
    expect(Object.keys(np.notes.params ?? {})).toEqual(['x']);
    expect(np.notes.params?.x).toContain('Note: must be positive.');
    expect(np.notes.raises).toEqual([{ type: 'ValueError', text: 'When x <= 0.' }]);

    const dep = parseDocstring('"""Summary.\n\nDeprecated:\n    Use new_fn() instead.\n"""');
    expect(dep.deprecated).toBe(true);
    expect(dep.notes.deprecated).toContain('Use new_fn()');
  });

  it('resolves from pkg import submod, nested generic unwrapping, super(), containers, and closures', () => {
    const { docs, service } = makeEnv({
      'file:///pkg/__init__.py': '',
      'file:///pkg/sub.py': 'def helper() -> int:\n    return 1\n',
      'file:///main.py': [
        'from pkg import sub',
        'class Base:',
        '    def greet(self) -> str: ...',
        'class Child(Base):',
        '    def run(self, users: list[Base], mapping: dict[str, Base], maybe: Base | None):',
        '        super().greet()',
        '        for u in users:',
        '            u.greet()',
        '        mapping["k"].greet()',
        '        if maybe is not None:',
        '            maybe.greet()',
        '        outer_val = 42',
        '        def inner():',
        '            return outer_val',
        'sub.helper()',
        '',
      ].join('\n'),
    });
    const doc = docs.get('file:///main.py')!;
    expect(unwrapTypeName('Optional[dict[str, int]]')).toBe('dict');
    expect(unwrapTypeName('Union[None, list[str | int]]')).toBe('list');
    expect(service.resolve(doc, doc.src.indexOf('sub.helper'))?.moduleName).toBe('pkg.sub');
    expect(service.resolve(doc, doc.src.indexOf('super().greet') + 8)?.syms[0]?.fqn).toBe('main.Base.greet');
    expect(service.resolve(doc, doc.src.indexOf('u.greet') + 2)?.syms[0]?.fqn).toBe('main.Base.greet');
    expect(service.resolve(doc, doc.src.indexOf('mapping["k"].greet') + 13)?.syms[0]?.fqn).toBe('main.Base.greet');
    expect(service.resolve(doc, doc.src.indexOf('maybe.greet') + 6)?.syms[0]?.fqn).toBe('main.Base.greet');
    expect(service.resolve(doc, doc.src.lastIndexOf('outer_val'))?.local?.name).toBe('outer_val');
  });

  it('preserves string forward-ref annotations and PEP 484 explicit re-exports', () => {
    const src = 'from helpers import util as util\nfrom models import User\n\nx: "User"\n';
    const { docs, service } = makeEnv({
      'file:///models.py': 'class User:\n    pass\n',
      'file:///helpers.py': 'def util(): ...\n',
      'file:///a.py': src,
    });
    const doc = docs.get('file:///a.py')!;
    expect(check(doc, service).filter((p) => p.code === 'unused-import')).toEqual([]);
    expect(organizeImports(doc)).toEqual([]);
  });
});

describe('pass-3 adversarial bug-hunt regressions', () => {
  it('inlineVariable rejects self-reference and preserves comprehension/lambda shadowing', () => {
    const selfRef = 'def f():\n    x = x + 1\n    return x\n';
    const env1 = makeEnv({ 'file:///a.py': selfRef });
    const start1 = selfRef.indexOf('x = x + 1');
    expect(codeActions(env1.docs.get('file:///a.py')!, { start: start1, end: start1 + 1 }, [], env1.index)
      .some((a) => a.title.includes('Inline'))).toBe(false);

    const compShadow = 'def f(items):\n    x = 1\n    y = [x for x in items]\n    return x\n';
    const env2 = makeEnv({ 'file:///b.py': compShadow });
    const start2 = compShadow.indexOf('x = 1');
    const inline = codeActions(env2.docs.get('file:///b.py')!, { start: start2, end: start2 + 1 }, [], env2.index)
      .find((a) => a.title.includes('Inline'));
    expect(inline).toBeDefined();
    // Only deletes `x = 1` and replaces `return x`; does not touch `[x for x in items]`.
    expect(inline!.edits.length).toBe(2);
    expect(inline!.edits[1].start).toBe(compShadow.lastIndexOf('x'));
  });

  it('extractToFunction includes self-updated outer variables in parameters', () => {
    const src = 'def f(x):\n    x = x + 1\n    return x\n';
    const { docs, index } = makeEnv({ 'file:///a.py': src });
    const start = src.indexOf('x = x + 1');
    const end = start + 'x = x + 1'.length;
    const extract = codeActions(docs.get('file:///a.py')!, { start, end }, [], index)
      .find((a) => a.title === 'Extract to function');
    expect(extract).toBeDefined();
    expect(extract!.edits[0].text).toContain('def extracted(x) -> None:');
  });

  it('unwrapTypeName handles unions of wrapped/generic types without stray brackets', () => {
    expect(unwrapTypeName('Optional[User] | list[int]')).toBe('User');
    expect(unwrapTypeName('Optional[int] | Optional[str]')).toBe('int');
  });

  it('cachedLocals does not poison outer scope with comprehension targets and handles nested classes + closure signatureHelp', () => {
    const src = [
      'class User:',
      '    def greet(self, msg: str) -> str: ...',
      'def outer(u: User, items: list[User]):',
      '    names = [x for x in items]',
      '    class Inner:',
      '        val: int',
      '        def method(self):',
      '            return self.val',
      '    def inner():',
      '        u.greet(',
      '',
    ].join('\n');
    const { docs, service } = makeEnv({ 'file:///a.py': src });
    const doc = docs.get('file:///a.py')!;
    // Nested class inside function types `self` as `Inner`.
    expect(service.hover(doc, src.indexOf('self.val'))?.signature).toBe('(parameter) self: Inner');
    // Closure signatureHelp resolves outer parameter `u.greet(`.
    const sig = service.signatureHelp(doc, src.indexOf('u.greet(') + 'u.greet('.length);
    expect(sig?.params[0]?.label).toBe('msg: str');
  });

  it('parseFStringParts ignores # comments containing } in PEP 701 multiline f-strings', () => {
    const src = 'x = f"""{\n    foo  # } in comment\n    + bar\n}"""\n';
    const doc = openDoc('file:///a.py', src, 'a', false);
    expect(doc.errors).toEqual([]);
  });

  it('formatter spaces binary minus after variable named case and parseDocstring preserves reST :param continuations with colons', () => {
    expect(applyFormat('x = case-1\n')).toBe('x = case - 1\n');
    const parsed = parseDocstring('"""Summary.\n\n:param x: First line\n    Note: second line.\n"""');
    expect(Object.keys(parsed.notes.params ?? {})).toEqual(['x']);
    expect(parsed.notes.params?.x).toContain('Note: second line.');
  });
});

describe('pass-4 bug & perf regressions', () => {
  it('Extract to variable rejects non-Expr AST nodes like Ident and Arg', () => {
    const src = 'x = a.b\ny = f(k=1)\n';
    const { docs, index } = makeEnv({ 'file:///a.py': src });
    const doc = docs.get('file:///a.py')!;
    const bStart = src.indexOf('.b') + 1;
    expect(codeActions(doc, { start: bStart, end: bStart + 1 }, [], index)
      .some((a) => a.title === 'Extract to variable')).toBe(false);
    const kStart = src.indexOf('k=1');
    expect(codeActions(doc, { start: kStart, end: kStart + 3 }, [], index)
      .some((a) => a.title === 'Extract to variable')).toBe(false);
  });

  it('Extract to function captures subscript/attribute targets and ignores comprehension locals', () => {
    const src = 'def f(a, i, items):\n    a[i] = 1\n    y = [i for i in items]\n    return y\n';
    const { docs, index } = makeEnv({ 'file:///a.py': src });
    const start = src.indexOf('a[i] = 1');
    const end = src.indexOf('return y') - 1;
    const extract = codeActions(docs.get('file:///a.py')!, { start, end }, [], index)
      .find((a) => a.title === 'Extract to function');
    expect(extract).toBeDefined();
    expect(extract!.edits[0].text).toContain('def extracted(a, i, items) -> None:');
  });

  it('Inline variable ignores fn param defaults, updates shadowed lambda defaults, and parenthesizes tuples', () => {
    const src1 = 'def f(a=x):\n    x = 1, 2\n    g = lambda x=x: x\n    return f(x)\n';
    const env1 = makeEnv({ 'file:///a.py': src1 });
    const xStart = src1.indexOf('x = 1, 2');
    const inline = codeActions(env1.docs.get('file:///a.py')!, { start: xStart, end: xStart + 1 }, [], env1.index)
      .find((a) => a.title.includes('Inline'));
    expect(inline).toBeDefined();
    // Replaces `=x` in lambda default and `f(x)` with `(1, 2)`, and never touches `def f(a=x):`.
    expect(inline!.edits.some((e) => e.start === src1.indexOf('a=x') + 2)).toBe(false);
    expect(inline!.edits.some((e) => e.start === src1.indexOf('x=x') + 2 && e.text === '(1, 2)')).toBe(true);
    expect(inline!.edits.some((e) => e.start === src1.lastIndexOf('x') && e.text === '(1, 2)')).toBe(true);
  });

  it('overlayPathExprScopes does not shadow comprehension iter or lambda default with inner binding, and typeDefinition works in module comps', () => {
    const src = [
      'class User:',
      '    name: str',
      'users: list[User] = []',
      'res = [users.name for users in users]',
      '',
    ].join('\n');
    const { docs, service } = makeEnv({ 'file:///a.py': src });
    const doc = docs.get('file:///a.py')!;
    // `users` in `for users in users` (the iterable) resolves to module `users`, not the loop target.
    const iterOff = src.lastIndexOf('users');
    expect(service.resolve(doc, iterOff)?.syms[0]?.fqn).toBe('a.users');
    // Go to Type Definition on `users` inside `users.name` (the loop variable) resolves to `User`.
    const eltOff = src.indexOf('users.name');
    expect(service.typeDefinition(doc, eltOff)[0]?.fqn).toBe('a.User');
  });

  it('parameter inlay hints skip posOnly, kwOnly after *args, and args after *starred', () => {
    const src = [
      'def f(x, /, y, *args, z=1): ...',
      'f(1, 2, 3, 4)',
      'f(*xs, 2)',
      '',
    ].join('\n');
    const { docs, service } = makeEnv({ 'file:///a.py': src });
    const doc = docs.get('file:///a.py')!;
    const hints = service.inlayHints(doc, { start: 0, end: src.length }, {
      parameterNames: 'all',
      variableTypes: false,
      returnTypes: false,
    });
    expect(hints.map((h) => h.label)).toEqual(['y=']);
  });

  it('skips arity diagnostics on conditionally redefined functions and avoids prototype-chain lookups', () => {
    const src = [
      'if True:',
      '    def g(a): ...',
      'else:',
      '    def g(a, b): ...',
      'g(1, 2)',
      '',
    ].join('\n');
    const { docs, service } = makeEnv({ 'file:///a.py': src });
    expect(check(docs.get('file:///a.py')!, service).filter((p) => p.code.includes('arguments'))).toEqual([]);

    const doc = parseDocstring('"""Doc.\n\nArgs:\n    x: val.\n"""');
    expect(doc.notes.params?.constructor).toBeUndefined();
  });
});

describe('pass-5 bug & perf regressions', () => {
  it('dependencyRefs handles single-line arrays, closing bracket on item line, and comments', () => {
    const toml = [
      '[project]',
      'dependencies = ["requests>=2.0", "flask"]',
      'name = "not-a-dep"',
      '',
    ].join('\n');
    expect(dependencyRefs(toml, true).map((d) => d.name)).toEqual(['requests', 'flask']);

    const multi = [
      '[project]',
      'dependencies = [',
      '  # "commented-pkg",',
      '  "httpx>=0.27"]',
      'readme = "README.md"',
      '',
    ].join('\n');
    expect(dependencyRefs(multi, true).map((d) => d.name)).toEqual(['httpx']);
  });

  it('rewriteModuleImports updates nested imports inside TYPE_CHECKING and functions', () => {
    const doc = openDoc('file:///a.py', 'if TYPE_CHECKING:\n    from pkg.old import Foo\ndef f():\n    import pkg.old\n', 'a', false);
    const edits = rewriteModuleImports(doc, 'pkg.old', 'pkg.new');
    expect(edits.length).toBe(2);
    expect(edits.every((e) => e.text === 'pkg.new')).toBe(true);
  });

  it('flake8Report parses multi-letter plugin codes like SIM102 and ANN001', () => {
    const rep = flake8Report('app.py:10:5:SIM102:Use a single if statement\napp.py:12:1:ANN001:Missing type annotation\n');
    expect(rep.problems.map((p) => p.code)).toEqual(['SIM102', 'ANN001']);
  });

  it('importInsertOffset prepends a newline when file ends with an import and no trailing newline', () => {
    const doc = openDoc('file:///a.py', 'import os', 'a', false);
    expect(importInsertOffset(doc)).toEqual({ offset: 9, prefix: '\n', suffix: '\n' });
  });

  it('references includes aliased ImportFrom names and PEP 695 TypeAlias declarations, and inlayHints skips generator -> None', () => {
    const { docs, service } = makeEnv({
      'file:///mod.py': 'def foo(): ...\n',
      'file:///a.py': [
        'from mod import foo as bar',
        'type UserId[T] = list[T]',
        'x: UserId[int] = []',
        'def gen(flag):',
        '    if not flag:',
        '        return',
        '    yield 1',
        '',
      ].join('\n'),
    });
    const modDoc = docs.get('file:///mod.py')!;
    const aDoc = docs.get('file:///a.py')!;
    const fooRes = service.resolve(modDoc, modDoc.src.indexOf('foo'))!;
    expect(service.references(aDoc, fooRes).map((s) => aDoc.src.slice(s.start, s.end))).toEqual(['foo']);

    const aliasRes = service.resolve(aDoc, aDoc.src.indexOf('UserId'))!;
    expect(service.references(aDoc, aliasRes).length).toBe(2);
    const semTokens = service.semanticTokens(aDoc);
    expect(semTokens.some((t) => t.start === aDoc.src.indexOf('UserId') && t.type === 'typeParameter')).toBe(true);

    const hints = service.inlayHints(aDoc, { start: 0, end: aDoc.src.length }, {
      parameterNames: 'none',
      variableTypes: false,
      returnTypes: true,
    });
    expect(hints).toEqual([]);
  });

  it('lexes and parses PEP 701 nested f-strings reusing the same quote', () => {
    const src = 'x = f"{f"{"}"}"}"\ny = f"{rf"{x}"}"\n';
    const doc = openDoc('file:///a.py', src, 'a', false);
    expect(doc.errors).toEqual([]);
  });

  it('parses interpolations inside f-string format specifiers', () => {
    const src = [
      'def fmt(x: float, width: int, prec: int) -> str:',
      '    return f"{x:{width}.{prec}f}" + f"{x!r:{width}}"',
      '',
    ].join('\n');
    const { docs, service } = makeEnv({ 'file:///a.py': src });
    const doc = docs.get('file:///a.py')!;
    expect(doc.errors).toEqual([]);
    const problems = check(doc, service);
    expect(problems.filter((p) => p.code.startsWith('unused'))).toEqual([]);
    const widthRes = service.resolve(doc, src.indexOf('width'))!;
    expect(service.references(doc, widthRes).length).toBe(3);
  });

  it('parses 5000-branch elif chains and deep unary chains without stack overflow', () => {
    const branches = ['if x == 0:\n    y = 0'];
    for (let i = 1; i <= 5000; i++) {
      branches.push(`elif x == ${i}:\n    y = ${i}`);
    }
    branches.push('else:\n    y = -1\n');
    const elifDoc = openDoc('file:///elif.py', branches.join('\n'), 'elif', false);
    expect(elifDoc.errors).toEqual([]);

    const unarySrc = `a = ${'-'.repeat(3000)}1\nb = ${'not '.repeat(3000)}True\n`;
    const unaryDoc = openDoc('file:///unary.py', unarySrc, 'unary', false);
    expect(unaryDoc.errors).toEqual([]);
  });

  it('parses parenthesized tuple expressions in with statements followed by indexing, attributes, or commas', () => {
    const src = [
      'with (a, b)[0]:',
      '    pass',
      'with (a, b).ctx():',
      '    pass',
      'with (a, b), c:',
      '    pass',
      '',
    ].join('\n');
    const doc = openDoc('file:///w.py', src, 'w', false);
    expect(doc.errors).toEqual([]);
  });

  it('does not trigger signatureHelp or keyword-arg completion right after a closed call parenthesis', () => {
    const src = 'def greet(name: str, excited: bool = False) -> str:\n    return name\ngreet("hi")\n';
    const { docs, service } = makeEnv({ 'file:///a.py': src });
    const doc = docs.get('file:///a.py')!;
    const insideOffset = src.indexOf('"hi"');
    const afterCloseOffset = src.indexOf('greet("hi")') + 'greet("hi")'.length;

    expect(service.signatureHelp(doc, insideOffset)).toBeDefined();
    expect(service.signatureHelp(doc, afterCloseOffset)).toBeUndefined();
    expect(service.complete(doc, insideOffset).some((c) => c.label === 'excited=')).toBe(true);
    expect(service.complete(doc, afterCloseOffset).some((c) => c.label === 'excited=')).toBe(false);
  });

  it('resolves nested FunctionDef and ClassDef names inside functions and includes them in references', () => {
    const src = [
      'def outer():',
      '    def helper():',
      '        return 1',
      '    class Inner:',
      '        pass',
      '    return helper(), Inner()',
      '',
    ].join('\n');
    const { docs, service } = makeEnv({ 'file:///a.py': src });
    const doc = docs.get('file:///a.py')!;
    const helperRes = service.resolve(doc, src.indexOf('helper'))!;
    expect(helperRes?.local?.name).toBe('helper');
    expect(service.references(doc, helperRes).length).toBe(2);

    const innerRes = service.resolve(doc, src.indexOf('Inner'))!;
    expect(innerRes?.local?.name).toBe('Inner');
    expect(service.references(doc, innerRes).length).toBe(2);
  });

  it('does not delete sibling statements on semicolon-separated lines in organizeImports or inline variable', () => {
    const { docs, index, service } = makeEnv({
      'file:///a.py': 'import os; x = 1\nprint(x)\n',
      'file:///b.py': 'def f():\n    x = 1; y = 2\n    return x + y\n',
    });
    const docA = docs.get('file:///a.py')!;
    expect(organizeImports(docA)).toEqual([]);
    const actionsA = codeActions(docA, { start: 0, end: 9 }, check(docA, service), index);
    expect(actionsA.some((a) => a.title.includes('Remove unused import'))).toBe(false);

    const docB = docs.get('file:///b.py')!;
    const xOff = docB.src.indexOf('x = 1');
    const actionsB = codeActions(docB, { start: xOff, end: xOff + 1 }, check(docB, service), index);
    expect(actionsB.some((a) => a.title.includes('Inline variable'))).toBe(false);
  });

  it('Index.searchSymbols applies exclude predicate before limit so external symbols do not starve workspace results', () => {
    const index = new Index();
    for (let i = 0; i < 150; i++) {
      const stub = openDoc(`file:///stubs/m${i}.pyi`, `def target_${i}() -> None: ...\n`, `m${i}`, true);
      index.set(stub.info);
    }
    const ws = openDoc('file:///ws/app.py', 'def target_workspace():\n    pass\n', 'app', false);
    index.set(ws.info);

    const filtered = index.searchSymbols('target', 100, false, (uri) => uri.includes('/stubs/'));
    expect(filtered.map((s) => s.name)).toEqual(['target_workspace']);
  });

  it('dependencyRefs records startCol and endCol for multi-dependency pyproject lines', () => {
    const toml = '[project]\ndependencies = ["requests>=2", "httpx>=0.27"]\n';
    const refs = dependencyRefs(toml, true);
    expect(refs.map((r) => ({ name: r.name, startCol: r.startCol, endCol: r.endCol }))).toEqual([
      { name: 'requests', startCol: 16, endCol: 29 },
      { name: 'httpx', startCol: 31, endCol: 44 },
    ]);
  });
});

describe('pass-7 bug & perf regressions', () => {
  it('preserves parameter and local identity in references when reassigned', () => {
    const src = [
      'def f(x: int):',
      '    y = x + 1',
      '    x = 2',
      '    return x',
      '',
    ].join('\n');
    const { docs, service } = makeEnv({ 'file:///a.py': src });
    const doc = docs.get('file:///a.py')!;
    const fromParam = service.resolve(doc, src.indexOf('x: int'))!;
    const fromReturn = service.resolve(doc, src.lastIndexOf('x'))!;
    expect(service.references(doc, fromParam).length).toBe(4);
    expect(service.references(doc, fromReturn).length).toBe(4);
  });

  it('Inline variable parenthesizes int attribute targets, skips match captures, and handles multi-clause comprehensions', () => {
    const { docs, index, service } = makeEnv({
      'file:///int.py': 'def f():\n    x = 1\n    return x.bit_length()\n',
      'file:///match.py': 'def f(v):\n    x = 1\n    match v:\n        case x:\n            return x\n',
      'file:///comp.py': 'def f(items):\n    x = [1, 2]\n    return [x for a in items for x in x]\n',
    });

    const intDoc = docs.get('file:///int.py')!;
    const intAct = codeActions(intDoc, { start: intDoc.src.indexOf('x = 1'), end: intDoc.src.indexOf('x = 1') + 1 }, check(intDoc, service), index)
      .find((a) => a.title.startsWith('Inline variable'));
    expect(intAct).toBeDefined();
    expect(intAct!.edits.some((e) => e.text === '(1)')).toBe(true);

    const matchDoc = docs.get('file:///match.py')!;
    const matchAct = codeActions(matchDoc, { start: matchDoc.src.indexOf('x = 1'), end: matchDoc.src.indexOf('x = 1') + 1 }, check(matchDoc, service), index)
      .find((a) => a.title.startsWith('Inline variable'));
    expect(matchAct).toBeUndefined();

    const compDoc = docs.get('file:///comp.py')!;
    const compAct = codeActions(compDoc, { start: compDoc.src.indexOf('x = [1, 2]'), end: compDoc.src.indexOf('x = [1, 2]') + 1 }, check(compDoc, service), index)
      .find((a) => a.title.startsWith('Inline variable'));
    expect(compAct).toBeDefined();
    // Should replace the second clause's `in x` iterable without touching the shadowed element `x`.
    expect(compAct!.edits.filter((e) => e.text === '[1, 2]').length).toBe(1);
  });

  it('Extract to variable rejects inline compound statements, and Extract to function handles async and rejects return', () => {
    const { docs, index, service } = makeEnv({
      'file:///inline.py': 'def f(cond, a, b):\n    if cond: return a + b\n',
      'file:///async.py': 'async def f(x):\n    await work(x)\n    print(x)\n    return x\n',
      'file:///ret.py': 'def f(flag):\n    if flag:\n        return 1\n    return 2\n',
    });

    const inlineDoc = docs.get('file:///inline.py')!;
    const exprStart = inlineDoc.src.indexOf('a + b');
    expect(codeActions(inlineDoc, { start: exprStart, end: exprStart + 5 }, check(inlineDoc, service), index)
      .some((a) => a.title === 'Extract to variable')).toBe(false);

    const asyncDoc = docs.get('file:///async.py')!;
    const awaitStart = asyncDoc.src.indexOf('await work(x)');
    const printEnd = asyncDoc.src.indexOf('print(x)') + 'print(x)'.length;
    const asyncAct = codeActions(asyncDoc, { start: awaitStart, end: printEnd }, check(asyncDoc, service), index)
      .find((a) => a.title === 'Extract to function');
    expect(asyncAct).toBeDefined();
    expect(asyncAct!.edits[0].text).toContain('async def extracted');
    expect(asyncAct!.edits[1].text).toContain('await extracted');

    const retDoc = docs.get('file:///ret.py')!;
    const ifStart = retDoc.src.indexOf('if flag:');
    const ifEnd = retDoc.src.indexOf('return 1') + 'return 1'.length;
    expect(codeActions(retDoc, { start: ifStart, end: ifEnd }, check(retDoc, service), index)
      .some((a) => a.title === 'Extract to function')).toBe(false);
  });

  it('marks top-level functions reassigned via Assign/partial as redefined to avoid false arity errors', () => {
    const src = [
      'from functools import partial',
      'def add(a, b):',
      '    return a + b',
      'add = partial(add, 1)',
      'add(2)',
      '',
    ].join('\n');
    const { docs, service } = makeEnv({ 'file:///a.py': src });
    const problems = check(docs.get('file:///a.py')!, service);
    expect(problems.filter((p) => p.code === 'too-few-arguments' || p.code === 'too-many-arguments')).toEqual([]);
  });

  it('preserves generic arguments on is-not-None narrowing and does not leak assert narrowing out of if blocks', () => {
    const src = [
      'class User:',
      '    def greet(self) -> str: ...',
      'def f(users: list[User] | None, x: int | str, flag: bool):',
      '    if users is not None:',
      '        u = users[0]',
      '        u.greet()',
      '    if flag:',
      '        assert isinstance(x, str)',
      '    return x',
      '',
    ].join('\n');
    const { docs, service } = makeEnv({ 'file:///a.py': src });
    const doc = docs.get('file:///a.py')!;
    const greetOff = src.indexOf('greet()');
    expect(service.resolve(doc, greetOff)?.syms[0]?.name).toBe('greet');

    const retXOff = src.indexOf('return x') + 'return '.length;
    expect(service.resolve(doc, retXOff)?.local?.type).toBe('int | str');
  });

  it('does not flag duplicate-key on PEP 750 t-strings or implicitly concatenated string keys', () => {
    const src = 'd1 = {t"a": 1, "a": 2}\nd2 = {t"a": 1, t"a": 2}\nd3 = {\'a""b\': 1, "a" "b": 2}\n';
    const { docs, service } = makeEnv({ 'file:///a.py': src });
    expect(check(docs.get('file:///a.py')!, service).filter((p) => p.code === 'duplicate-key')).toEqual([]);
  });

  it('compileErrors allows await in generator expressions and flags async-for outside async, async-gen return value, bad call arg order, and late __future__', () => {
    expect(compileErrors(openDoc('file:///g.py', 'def f(xs):\n    return (await x for x in xs)\n', 'g', false).module)).toEqual([]);
    expect(compileErrors(openDoc('file:///af.py', 'def f(xs):\n    return [x async for x in xs]\n', 'af', false).module).length).toBeGreaterThan(0);
    expect(compileErrors(openDoc('file:///ag.py', 'async def f():\n    yield 1\n    return 2\n', 'ag', false).module).length).toBeGreaterThan(0);
    expect(compileErrors(openDoc('file:///ca.py', 'f(a=1, 2)\nf(**d, *xs)\n', 'ca', false).module).length).toBe(2);
    expect(compileErrors(openDoc('file:///fu.py', 'x = 1\nfrom __future__ import annotations\n', 'fu', false).module).length).toBe(1);
  });

  it('format keeps unary sign tight after match subject', () => {
    const src = 'match -1:\n    case -1:\n        pass\n';
    expect(format(src)).toEqual([]);
  });

  it('codeActions emits a single Remove unused imports quick fix and inlayHints skips non-exhaustive return types', () => {
    const { docs, index, service } = makeEnv({
      'file:///imp.py': 'import os\nimport sys\nprint(1)\n',
      'file:///ret.py': 'def find(flag: bool):\n    if flag:\n        return 42\n',
    });
    const impDoc = docs.get('file:///imp.py')!;
    const acts = codeActions(impDoc, { start: 0, end: impDoc.src.length }, check(impDoc, service), index);
    expect(acts.filter((a) => a.title === 'Remove unused imports').length).toBe(1);

    const retDoc = docs.get('file:///ret.py')!;
    const hints = service.inlayHints(retDoc, { start: 0, end: retDoc.src.length }, {
      parameterNames: 'none',
      variableTypes: false,
      returnTypes: true,
    });
    expect(hints).toEqual([]);
  });
});

describe('pass-8 bug & perf regressions', () => {
  it('compileErrors flags return-with-value in async generator when yield is inside for/while/try', () => {
    const src = [
      'async def gen():',
      '    for i in range(3):',
      '        yield i',
      '    return 1',
      '',
    ].join('\n');
    const errs = compileErrors(openDoc('file:///g.py', src, 'g', false).module);
    expect(errs.map((e) => e.message)).toContain("'return' with value in async generator");
  });

  it('resolves shadowed comprehension loop iterables to outer parameter in references', () => {
    const src = 'def f(x: list[int]):\n    return [x for x in x]\n';
    const { docs, service } = makeEnv({ 'file:///a.py': src });
    const doc = docs.get('file:///a.py')!;
    const paramRes = service.resolve(doc, src.indexOf('x: list'))!;
    const refs = service.references(doc, paramRes);
    // Param `x` and `in x` iterable (not the shadowed loop target or element `x`).
    expect(refs.length).toBe(2);
    expect(refs[1].start).toBe(src.lastIndexOf('x'));
  });

  it('references, highlights, and referencesBatch find aliased import usages', () => {
    const { docs, service } = makeEnv({
      'file:///a.py': 'def foo():\n    pass\n',
      'file:///b.py': 'from a import foo as bar\nx = bar()\n',
    });
    const docA = docs.get('file:///a.py')!;
    const docB = docs.get('file:///b.py')!;
    const fooRes = service.resolve(docA, docA.src.indexOf('foo'))!;
    expect(service.references(docB, fooRes).map((s) => docB.src.slice(s.start, s.end))).toEqual(['foo', 'bar']);
    expect(service.highlights(docB, docB.src.indexOf('bar()')).length).toBe(2);

    const batch = service.referencesBatch(docB, [fooRes.syms[0]]);
    expect(batch.get(fooRes.syms[0].fqn)?.map((s) => docB.src.slice(s.start, s.end))).toEqual(['foo', 'bar']);
  });

  it('Inline variable rejects variables bound via nonlocal in nested functions', () => {
    const src = [
      'def f():',
      '    x = 1',
      '    def inc():',
      '        nonlocal x',
      '        x = 2',
      '    inc()',
      '    return x',
      '',
    ].join('\n');
    const { docs, index, service } = makeEnv({ 'file:///a.py': src });
    const doc = docs.get('file:///a.py')!;
    const xOff = src.indexOf('x = 1');
    const acts = codeActions(doc, { start: xOff, end: xOff + 1 }, check(doc, service), index);
    expect(acts.some((a) => a.title.startsWith('Inline variable'))).toBe(false);
  });

  it('folds groups consecutive full-line comments with LF and CRLF without folding separated comments', () => {
    const src = '# one\r\n# two\r\nx = 1\r\n# three\r\n';
    const doc = openDoc('file:///c.py', src, 'c', false);
    const commentFolds = folds(doc).filter((f) => f.kind === 'comment');
    expect(commentFolds.length).toBe(1);
    expect(src.slice(commentFolds[0].start, commentFolds[0].end)).toBe('# one\r\n# two');
  });
});

describe('pass-9 bug & perf regressions', () => {
  it('does not shadow comprehension iterables in semanticTokens, outgoingCalls, or incomingCalls', () => {
    const src = [
      'ITEMS: list[int] = [1, 2]',
      'def foo() -> list[int]:',
      '    return [1, 2]',
      'def caller():',
      '    a = [ITEMS for ITEMS in ITEMS]',
      '    return [foo for foo in foo()]',
      '',
    ].join('\n');
    const { docs, service } = makeEnv({ 'file:///a.py': src });
    const doc = docs.get('file:///a.py')!;
    const fooSym = doc.info.symbolsByName.get('foo')!;
    const callerSym = doc.info.symbolsByName.get('caller')!;

    expect(service.outgoingCalls(doc, callerSym).map((c) => c.callee.name)).toContain('foo');
    expect(service.incomingCalls(doc, fooSym).map((c) => c.caller?.name)).toContain('caller');

    const iterItemsOff = src.indexOf('in ITEMS') + 3;
    const tok = service.semanticTokens(doc).find((t) => t.start === iterItemsOff);
    expect(tok?.type).toBe('variable');
    expect(tok?.modifiers).toContain('readonly');
  });

  it('qualifies cross-module return and attribute types so chained member access resolves without importing the return type', () => {
    const { docs, service } = makeEnv({
      'file:///models.py': [
        'class Address:',
        '    city: str',
        'class User:',
        '    address: Address',
        '    def get_address(self) -> Address:',
        '        return self.address',
        '',
      ].join('\n'),
      'file:///app.py': [
        'from models import User',
        'def show(u: User):',
        '    a = u.get_address()',
        '    x = a.city',
        '    y = u.address.city',
        '    return x, y',
        '',
      ].join('\n'),
    });
    const appDoc = docs.get('file:///app.py')!;
    expect(service.resolve(appDoc, appDoc.src.indexOf('a.city') + 2)?.syms[0]?.fqn).toBe('models.Address.city');
    expect(service.resolve(appDoc, appDoc.src.indexOf('u.address.city') + 'u.address.'.length)?.syms[0]?.fqn).toBe('models.Address.city');
  });

  it('unescapes f-string doubled braces in duplicate-key checks', () => {
    const { docs, service } = makeEnv({
      'file:///ok.py': 'd = {f"{{a}}": 1, "{{a}}": 2}\n',
      'file:///dup.py': 'd = {f"{{a}}": 1, "{a}": 2}\n',
    });
    expect(check(docs.get('file:///ok.py')!, service).filter((p) => p.code === 'duplicate-key')).toEqual([]);
    expect(check(docs.get('file:///dup.py')!, service).filter((p) => p.code === 'duplicate-key').length).toBe(1);
  });

  it('outgoingCalls ignores nested functions and decorators', () => {
    const src = [
      'def helper():',
      '    pass',
      'def dec(fn):',
      '    return fn',
      '@dec(helper())',
      'def outer():',
      '    def inner():',
      '        helper()',
      '    return inner',
      '',
    ].join('\n');
    const { docs, service } = makeEnv({ 'file:///a.py': src });
    const doc = docs.get('file:///a.py')!;
    const outerSym = doc.info.symbolsByName.get('outer')!;
    expect(service.outgoingCalls(doc, outerSym)).toEqual([]);
  });

  it('override method completion handles kwOnly, *args/**kwargs, @staticmethod, and async def', () => {
    const src = [
      'class Base:',
      '    async def connect(self, host: str, *args, port: int = 80, **kwargs) -> None:',
      '        pass',
      '    @staticmethod',
      '    def make(x: int) -> int:',
      '        return x',
      'class Sub(Base):',
      '    def con',
      '    pass',
      '',
    ].join('\n');
    const { docs, service } = makeEnv({ 'file:///a.py': src });
    const doc = docs.get('file:///a.py')!;
    const items = service.complete(doc, src.indexOf('    def con') + '    def con'.length);
    const connect = items.find((i) => i.label === 'connect');
    const make = items.find((i) => i.label === 'make');
    expect(connect?.insertText).toContain('await super().connect(host, *args, port=port, **kwargs)');
    expect(make?.insertText).toContain('return super().make(x)');
  });

  it('does not parse \\N{...} unicode escapes in non-raw f-strings as expressions', () => {
    const src = 'from unicodedata import LATIN\ns = f"\\N{LATIN SMALL LETTER A}"\nprint(s)\n';
    const { docs, service } = makeEnv({ 'file:///a.py': src });
    const doc = docs.get('file:///a.py')!;
    expect(doc.errors).toEqual([]);
    const problems = check(doc, service);
    expect(problems.some((p) => p.code === 'unused-import')).toBe(true);
  });

  it('Index.member provides O(1) lookup for own and inherited class members', () => {
    const { index } = makeEnv({
      'file:///a.py': 'class Base:\n    def ping(self): ...\nclass Sub(Base):\n    def pong(self): ...\n',
    });
    expect(index.member('a.Sub', 'pong')?.fqn).toBe('a.Sub.pong');
    expect(index.member('a.Sub', 'ping')?.fqn).toBe('a.Base.ping');
    expect(index.member('a.Sub', 'missing')).toBeUndefined();
  });
});

describe('pass-10 bug & perf regressions', () => {
  it('outgoingCalls finds calls inside class methods while still skipping nested functions', () => {
    const src = [
      'def helper():',
      '    pass',
      'class Svc:',
      '    def run(self):',
      '        def inner():',
      '            helper()',
      '        helper()',
      '',
    ].join('\n');
    const { docs, service } = makeEnv({ 'file:///a.py': src });
    const doc = docs.get('file:///a.py')!;
    const runSym = doc.info.symbolsByName.get('Svc')!.members!.find((m) => m.name === 'run')!;
    const calls = service.outgoingCalls(doc, runSym);
    expect(calls.length).toBe(1);
    expect(calls[0].callee.name).toBe('helper');
  });

  it('resolves function header annotations, defaults, and return types in the enclosing scope', () => {
    const src = [
      'class date:',
      '    @staticmethod',
      '    def today(): ...',
      'def f(date: date = date.today()) -> date:',
      '    return date',
      'def outer(x: int):',
      '    def inner(x=x):',
      '        return x',
      '    return inner',
      '',
    ].join('\n');
    const { docs, service } = makeEnv({ 'file:///a.py': src });
    const doc = docs.get('file:///a.py')!;
    const annOff = src.indexOf(': date') + 2;
    const defOff = src.indexOf('= date.today') + 2;
    const retOff = src.indexOf('-> date') + 3;
    const bodyOff = src.indexOf('return date') + 7;
    expect(service.resolve(doc, annOff)?.syms[0]?.fqn).toBe('a.date');
    expect(service.resolve(doc, defOff)?.syms[0]?.fqn).toBe('a.date');
    expect(service.resolve(doc, retOff)?.syms[0]?.fqn).toBe('a.date');
    expect(service.resolve(doc, bodyOff)?.local?.name).toBe('date');

    const outerParamOff = src.indexOf('x: int');
    const innerDefaultRhsOff = src.indexOf('x=x') + 2;
    expect(service.resolve(doc, innerDefaultRhsOff)?.local?.start).toBe(outerParamOff);
  });

  it('qualifies dotted cross-module return types like m.User', () => {
    const { docs, service } = makeEnv({
      'file:///models.py': 'class User:\n    def greet(self) -> str: ...\n',
      'file:///repo.py': 'import models as m\ndef get_user() -> m.User: ...\n',
      'file:///app.py': 'from repo import get_user\ndef show():\n    u = get_user()\n    return u.greet()\n',
    });
    const appDoc = docs.get('file:///app.py')!;
    expect(service.resolve(appDoc, appDoc.src.indexOf('greet()'))?.syms[0]?.fqn).toBe('models.User.greet');
  });

  it('resolveClassName follows star imports for attributes and inheritance', () => {
    const { docs, index, service } = makeEnv({
      'file:///models.py': 'class User:\n    def greet(self) -> str: ...\n',
      'file:///app.py': 'from models import *\nclass Admin(User):\n    pass\nu: User\nu.greet()\n',
    });
    const appDoc = docs.get('file:///app.py')!;
    expect(service.resolve(appDoc, appDoc.src.indexOf('greet()'))?.syms[0]?.fqn).toBe('models.User.greet');
    expect(index.hierarchy('app.Admin').map((s) => s.fqn)).toEqual(['app.Admin', 'models.User']);
  });

  it('resolveAttribute follows re-exported module aliases and complete works on unindexed docs', () => {
    const { docs, index, service } = makeEnv({
      'file:///other.py': 'def foo() -> int:\n    return 1\n',
      'file:///pkg/__init__.py': 'import other as alias\n',
      'file:///main.py': 'import pkg\npkg.alias.foo()\n',
    });
    const mainDoc = docs.get('file:///main.py')!;
    expect(service.resolve(mainDoc, mainDoc.src.indexOf('foo()'))?.syms[0]?.fqn).toBe('other.foo');

    const unindexedSrc = 'class LocalOnly:\n    def ping(self): ...\ndef f(u: LocalOnly):\n    u.\n';
    const unindexedDoc = openDoc('untitled:Untitled-1', unindexedSrc, 'untitled', false);
    const comps = new Service(index).complete(unindexedDoc, unindexedSrc.indexOf('u.') + 2);
    expect(comps.map((c) => c.label)).toContain('ping');
  });

  it('folds handles long single-line generated dicts in linear time', () => {
    const items = Array.from({ length: 5000 }, (_, i) => `{"k${i}": "${i}"}`).join(', ');
    const src = `DATA = [${items}]\n`;
    const doc = openDoc('file:///gen.py', src, 'gen', false);
    const t0 = performance.now();
    expect(folds(doc)).toEqual([]);
    expect(performance.now() - t0).toBeLessThan(200);
  });
});

describe('memory leak, ReDoS, and stack-safety regressions', () => {
  it('resolves deep attribute chains in linear time instead of exponential O(2^N)', () => {
    const src = `x = 1\ny = x${'.a'.repeat(35)}\n`;
    const { docs, service } = makeEnv({ 'file:///chain.py': src });
    const doc = docs.get('file:///chain.py')!;
    const t0 = performance.now();
    service.hover(doc, src.length - 2);
    expect(performance.now() - t0).toBeLessThan(100);
  });

  it('parses pathological reST :param docstrings without ReDoS backtracking', () => {
    const evil = `"""\n:param${' '.repeat(2500)}a\n"""`;
    const t0 = performance.now();
    const res = parseDocstring(evil);
    expect(performance.now() - t0).toBeLessThan(100);
    expect(res).toBeDefined();

    const normal = parseDocstring('"""\nSummary.\n\n:param int count: Number of items.\n:param name: User name.\n"""');
    expect(normal?.notes.params?.count).toBe('Number of items.');
    expect(normal?.notes.params?.name).toBe('User name.');
  });

  it('matches pathological globs in linear time while preserving standard glob semantics', () => {
    const re1 = globToRegExp('*a*a*a*a*a*a*a*a*a*a*a*a*b');
    const re2 = globToRegExp('**/**/**/**/**/**/**/**/x');
    const t0 = performance.now();
    expect(re1.test('a'.repeat(32))).toBe(false);
    expect(re2.test(`${'a/'.repeat(22)}y`)).toBe(false);
    expect(performance.now() - t0).toBeLessThan(100);

    expect(globToRegExp('**/*.py').test('src/core/app.py')).toBe(true);
    expect(globToRegExp('**/*.py').test('app.py')).toBe(true);
    expect(globToRegExp('**/{.venv,node_modules}/**').test('pkg/.venv/lib/x.py')).toBe(true);
    expect(globToRegExp('**/{.venv,node_modules}/**').test('pkg/src/x.py')).toBe(false);
    expect(globToRegExp('foo?.py').test('foo1.py')).toBe(true);
    expect(globToRegExp('foo?.py').test('foo/1.py')).toBe(false);
  });

  it('parses deep power, lambda, ternary, f-string, and many-statement lines without stack overflow', () => {
    expect(() => openDoc('file:///pow.py', `x = ${'a**'.repeat(4000)}a\n`, 'pow', false)).not.toThrow();
    expect(() => openDoc('file:///lam.py', `x = ${'lambda: '.repeat(4000)}1\n`, 'lam', false)).not.toThrow();
    expect(() => openDoc('file:///tern.py', `x = ${'1 if c else '.repeat(4000)}2\n`, 'tern', false)).not.toThrow();
    expect(() => openDoc('file:///fstr.py', `x = f"{${'a+'.repeat(4000)}a}"\n`, 'fstr', false)).not.toThrow();
    expect(() => openDoc('file:///semi.py', `${'pass;'.repeat(130000)}\n`, 'semi', false)).not.toThrow();
  });

  it('handles deep ASTs in compileErrors, checks, symbols, service, actions, and Index.hierarchy without stack overflow', () => {
    const sumDoc = openDoc('file:///sum.py', `x = ${'a+'.repeat(4000)}a\n`, 'sum', false);
    expect(() => compileErrors(sumDoc.module)).not.toThrow();

    const elifLines = ['class C:', '    def __init__(self, x):', '        if x == 0:', '            self.v = 0'];
    for (let i = 1; i <= 4000; i++) {
      elifLines.push(`        elif x == ${i}:`);
      elifLines.push(`            self.v = ${i}`);
    }
    elifLines.push('        else:', '            self.v = -1', '        return', '');
    const elifSrc = elifLines.join('\n');
    const { docs, service } = makeEnv({ 'file:///elif.py': elifSrc });
    const elifDoc = docs.get('file:///elif.py')!;
    expect(() => check(elifDoc, service)).not.toThrow();
    expect(() => service.inlayHints(elifDoc, { start: 0, end: elifSrc.length }, { parameterNames: 'all', variableTypes: true, returnTypes: true })).not.toThrow();

    const subSrc = `x = 1\ny = x${'[0]'.repeat(4000)}\n`;
    const subEnv = makeEnv({ 'file:///sub.py': subSrc });
    expect(() => subEnv.service.hover(subEnv.docs.get('file:///sub.py')!, subSrc.length - 2)).not.toThrow();

    const extractSrc = `def f(a):\n    y = ${'a+'.repeat(3000)}a\n    return y\n`;
    const extractEnv = makeEnv({ 'file:///ext.py': extractSrc });
    const extractDoc = extractEnv.docs.get('file:///ext.py')!;
    const stmtStart = extractSrc.indexOf('y = ');
    const stmtEnd = extractSrc.indexOf('\n    return');
    expect(() => codeActions(extractDoc, { start: stmtStart, end: stmtEnd }, [], extractEnv.index)).not.toThrow();

    const hierLines = ['class C0:', '    pass'];
    for (let i = 1; i < 500; i++) {
      hierLines.push(`class C${i}(C${i - 1}):`, '    pass');
    }
    const hierEnv = makeEnv({ 'file:///hier.py': `${hierLines.join('\n')}\n` });
    expect(() => hierEnv.index.hierarchy('hier.C499')).not.toThrow();
  });

  it('infers long fluent Self-returning builder chains in linear time', () => {
    const src = [
      'from typing import Self',
      'class Builder:',
      '    def step(self) -> Self:',
      '        return self',
      'def f(b: Builder):',
      `    x = b${'.step()'.repeat(28)}`,
      '    return x',
      '',
    ].join('\n');
    const { docs, service } = makeEnv({ 'file:///builder.py': src });
    const doc = docs.get('file:///builder.py')!;
    const t0 = performance.now();
    const hov = service.hover(doc, src.lastIndexOf('x'));
    expect(performance.now() - t0).toBeLessThan(100);
    expect(hov?.signature).toContain('Builder');
  });

  it('matches high-brace-count globs in linear time without ReDoS fallback', () => {
    const pattern = `${'{a,b}'.repeat(8)}${'*a'.repeat(20)}*b`;
    const re = globToRegExp(pattern);
    const t0 = performance.now();
    expect(re.test(`${'a'.repeat(35)}c`)).toBe(false);
    expect(performance.now() - t0).toBeLessThan(100);
    expect(globToRegExp('{a,b}{c,d}/*.{py,pyi}').test('ac/mod.pyi')).toBe(true);
    expect(globToRegExp('{a,b}{c,d}/*.{py,pyi}').test('ae/mod.pyi')).toBe(false);
  });

  it('parses malformed Cobertura XML, unclosed Jinja tags, and large blank-prefix docstrings in linear time', () => {
    const t0 = performance.now();
    expect(parseCoberturaXml('<class filename="a">'.repeat(20000)).size).toBe(0);
    expect(analyzeJinja('{% a '.repeat(25000)).symbols).toEqual([]);
    const doc = parseDocstring(`"""\n${'\n'.repeat(20000)}Summary line.\n"""`);
    expect(doc.summary).toBe('Summary line.');
    expect(performance.now() - t0).toBeLessThan(200);
  });

  it('caches CompClause locals in semanticTokens instead of O(M*K) map copying', () => {
    const assigns = Array.from({ length: 400 }, (_, i) => `    v${i} = ${i}`).join('\n');
    const items = Array.from({ length: 400 }, (_, i) => `v${i}`).join(', ');
    const src = `def f():\n${assigns}\n    return [x for x in [${items}]]\n`;
    const { docs, service } = makeEnv({ 'file:///comp.py': src });
    const t0 = performance.now();
    const tokens = service.semanticTokens(docs.get('file:///comp.py')!);
    expect(tokens.length).toBeGreaterThan(0);
    expect(performance.now() - t0).toBeLessThan(200);
  });

  it('avoids O(N^2) backtracking in Cobertura XML, pytest output, mypy output, and Jinja tag stacks', () => {
    const t0 = performance.now();
    expect(parseCoberturaXml(`${'<class>'.repeat(40000)}</class>`).size).toBe(0);
    expect(parsePytestOutput(`${'a.py:: '.repeat(20000)}NOPE`)).toEqual([]);
    expect(parsePytestOutput('tests/test_a.py::test_ok PASSED')).toEqual([
      { nodeId: 'tests/test_a.py::test_ok', outcome: 'passed' },
    ]);
    const evilMypy = mypyReport(`a:1:error: ${' ['.repeat(40000)}`);
    expect(evilMypy.problems.length).toBe(1);
    expect(evilMypy.problems[0].code).toBeUndefined();
    const normalMypy = mypyReport('app.py:10:5: error: Bad type  [arg-type]\n');
    expect(normalMypy.problems).toEqual([
      { file: 'app.py', line: 10, column: 5, severity: 'error', message: 'Bad type', code: 'arg-type' },
    ]);
    expect(analyzeJinja(`${'{% block a %}'.repeat(20000)}${'{% endif %}'.repeat(20000)}`).folds).toEqual([]);
    expect(performance.now() - t0).toBeLessThan(250);
  });

  it('handles many commented unused imports in codeActions and deeply nested defs in check() linearly', () => {
    const imports = ['# keep', ...Array.from({ length: 400 }, (_, i) => `import mod_${i}`)].join('\n') + '\n';
    const impEnv = makeEnv({ 'file:///imps.py': imports });
    const impDoc = impEnv.docs.get('file:///imps.py')!;
    const problems = check(impDoc, impEnv.service);
    const t0 = performance.now();
    const actions = codeActions(impDoc, { start: 0, end: imports.length }, problems, impEnv.index);
    expect(actions.length).toBeGreaterThan(0);
    expect(performance.now() - t0).toBeLessThan(200);

    const lines: string[] = [];
    for (let d = 0; d < 40; d++) {
      lines.push(`${'    '.repeat(d)}def f${d}():`);
    }
    const innerIndent = '    '.repeat(40);
    for (let i = 0; i < 400; i++) {
      lines.push(`${innerIndent}x = ${i}`);
    }
    lines.push(`${innerIndent}return x`, '');
    const nestEnv = makeEnv({ 'file:///nest.py': lines.join('\n') });
    const t1 = performance.now();
    expect(() => check(nestEnv.docs.get('file:///nest.py')!, nestEnv.service)).not.toThrow();
    expect(performance.now() - t1).toBeLessThan(250);
  });
});
