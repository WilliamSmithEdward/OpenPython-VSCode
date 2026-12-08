import { describe, expect, it } from 'vitest';
import { toLocalPath, toRemotePath } from './dap';
import { Index } from './index';
import { formatDuration, parseProfileJson } from './profile';
import { counterpartBaseName, discoverTests, parseCoberturaXml, parsePytestOutput } from './pytest';
import { openDoc } from './service';

describe('Phase 3: pytest discovery, DAP path mapping, and cProfile parsing', () => {
  it('discovers pytest functions and Test* class methods', () => {
    const index = new Index();
    const src = [
      'def test_alpha():',
      '    assert True',
      '',
      'class TestSuite:',
      '    def test_beta(self):',
      '        assert 1 == 1',
      '    def helper(self):',
      '        pass',
    ].join('\n');
    const doc = openDoc('file:///ws/tests/test_demo.py', src, 'tests.test_demo');
    index.set(doc.info);
    const items = discoverTests(doc, 'tests/test_demo.py', index);
    expect(items.map((i) => i.id)).toEqual(['tests/test_demo.py::test_alpha', 'tests/test_demo.py::TestSuite']);
    expect(items[1].children?.map((c) => c.id)).toEqual(['tests/test_demo.py::TestSuite::test_beta']);
  });

  it('maps Go to Test counterparts, parses pytest output and Cobertura XML', () => {
    expect(counterpartBaseName('models.py')).toEqual({ isTest: false, candidates: ['test_models.py', 'models_test.py'] });
    expect(counterpartBaseName('test_models.py')).toEqual({ isTest: true, candidates: ['models.py'] });

    const out = 'tests/test_models.py::test_greeter PASSED [ 50%]\ntests/test_models.py::TestG::test_fail FAILED [100%]\n';
    expect(parsePytestOutput(out)).toEqual([
      { nodeId: 'tests/test_models.py::test_greeter', outcome: 'passed' },
      { nodeId: 'tests/test_models.py::TestG::test_fail', outcome: 'failed' },
    ]);

    const xml = '<coverage><packages><package><classes><class filename="app/models.py"><lines><line number="4" hits="1"/><line number="5" hits="0"/></lines></class></classes></package></packages></coverage>';
    const cov = parseCoberturaXml(xml);
    expect(cov.get('app/models.py')?.get(4)).toBe(1);
    expect(cov.get('app/models.py')?.get(5)).toBe(0);
  });

  it('maps container/remote debugger paths both directions', () => {
    const map = { '/app': 'F:/GitHub/demo' };
    expect(toLocalPath('/app/src/main.py', map)).toBe('F:/GitHub/demo/src/main.py');
    expect(toRemotePath('F:\\GitHub\\demo\\src\\main.py', map)).toBe('/app/src/main.py');
  });

  it('parses and formats OpenPython cProfile JSON', () => {
    const raw = JSON.stringify({
      functions: [
        { name: 'main', file: '/app/main.py', line: 1, calls: 1, selfUs: 500, inclusiveUs: 25000 },
        { name: 'work', file: '/app/main.py', line: 5, calls: 10, selfUs: 24500, inclusiveUs: 24500 },
      ],
    });
    const prof = parseProfileJson(raw);
    expect(prof?.totalUs).toBe(25000);
    expect(prof?.functions).toHaveLength(2);
    expect(formatDuration(25000)).toBe('25.00 ms');
    expect(formatDuration(1_500_000)).toBe('1.50 s');
    expect(formatDuration(42)).toBe('42 µs');
  });
});
