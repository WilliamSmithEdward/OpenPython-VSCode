/**
 * Pure Python test discovery (pytest and unittest), Go to Test counterpart
 * mapping, and Cobertura XML coverage report parsing.
 */
import type { FunctionDef, Span } from './ast';
import type { Index } from './index';
import type { Doc } from './service';
import type { FileInfo, Sym } from './symbols';

export interface DiscoveredTest {
  id: string;
  label: string;
  nodeId: string;
  start: number;
  end: number;
  children?: DiscoveredTest[];
}

export function isTestFilePath(path: string): boolean {
  const base = path.replace(/\\/g, '/').split('/').pop() ?? '';
  return /^(?:test_.+|.+_test)\.py$/i.test(base);
}

/** Returns classes in `info` that are pytest `Test*` classes or `unittest.TestCase` subclasses. */
export function testClasses(index: Index, info: FileInfo): Sym[] {
  const out: Sym[] = [];
  for (const sym of info.symbols) {
    if (sym.kind !== 'class') {
      continue;
    }
    const isTestCase = index.hierarchy(sym.fqn).some((c) => c.name === 'TestCase');
    if (isTestCase || (isTestFilePath(info.uri) && sym.name.startsWith('Test'))) {
      out.push(sym);
    }
  }
  return out;
}

/** Discovers pytest top-level `def test_*` functions and test class methods in `doc`. */
export function discoverTests(doc: Doc, relativePath: string, index: Index): DiscoveredTest[] {
  const normPath = relativePath.replace(/\\/g, '/');
  const tests: DiscoveredTest[] = [];
  const isTestFile = isTestFilePath(normPath);

  const testMethodsOf = (cls: Sym, isTestCase: boolean): DiscoveredTest[] => {
    const out: DiscoveredTest[] = [];
    for (const m of cls.members ?? []) {
      if (m.kind === 'method' && (isTestCase ? m.name.startsWith('test') : m.name.startsWith('test_'))) {
        out.push({
          id: `${normPath}::${cls.name}::${m.name}`,
          label: m.name,
          nodeId: `${normPath}::${cls.name}::${m.name}`,
          start: m.start,
          end: m.end,
        });
      }
    }
    return out;
  };

  for (const sym of doc.info.symbols) {
    if (sym.kind === 'function' && isTestFile && sym.name.startsWith('test_')) {
      tests.push({
        id: `${normPath}::${sym.name}`,
        label: sym.name,
        nodeId: `${normPath}::${sym.name}`,
        start: sym.start,
        end: sym.end,
      });
    } else if (sym.kind === 'class') {
      const isTestCase = index.hierarchy(sym.fqn).some((c) => c.name === 'TestCase');
      const hasInit = (sym.members ?? []).some((m) => m.name === '__init__');
      if (isTestCase || (isTestFile && sym.name.startsWith('Test') && !hasInit)) {
        const methods = testMethodsOf(sym, isTestCase);
        if (methods.length > 0) {
          tests.push({
            id: `${normPath}::${sym.name}`,
            label: sym.name,
            nodeId: `${normPath}::${sym.name}`,
            start: sym.start,
            end: sym.end,
            children: methods,
          });
        }
      }
    }
  }

  return tests;
}

/** Counterpart test/source file name for Go to Test (e.g. `models.py` <-> `test_models.py`). */
export function counterpartBaseName(fileName: string): { isTest: boolean; candidates: string[] } {
  const stem = fileName.replace(/\.py$/i, '');
  if (stem.startsWith('test_')) {
    return { isTest: true, candidates: [`${stem.slice(5)}.py`] };
  }
  if (stem.endsWith('_test')) {
    return { isTest: true, candidates: [`${stem.slice(0, -5)}.py`] };
  }
  return { isTest: false, candidates: [`test_${stem}.py`, `${stem}_test.py`] };
}

/** Generates starter test file contents for a module. */
export function starterTestSource(moduleName: string): string {
  return [
    `"""Tests for ${moduleName}."""`,
    '',
    '',
    `def test_${moduleName.split('.').pop() ?? 'example'}() -> None:`,
    '    assert True',
    '',
  ].join('\n');
}

export interface PytestResult {
  nodeId: string;
  outcome: 'passed' | 'failed' | 'skipped' | 'errored';
  message?: string;
}

/** Parses `pytest -v --tb=short` lines into per-test outcomes. */
export function parsePytestOutput(stdout: string): PytestResult[] {
  const out: PytestResult[] = [];
  const statusRe = /\s+(PASSED|FAILED|SKIPPED|ERROR|XFAIL|XPASS)\b/g;
  for (const raw of stdout.split(/\r?\n/)) {
    const line = raw.trim();
    const sep = line.indexOf('.py::');
    if (sep <= 0) continue;
    statusRe.lastIndex = sep + 5;
    const m = statusRe.exec(line);
    if (!m || m.index <= sep + 5) continue;
    const status = m[1];
    const outcome: PytestResult['outcome'] = status === 'PASSED' || status === 'XPASS' ? 'passed'
      : status === 'FAILED' ? 'failed'
        : status === 'SKIPPED' || status === 'XFAIL' ? 'skipped' : 'errored';
    out.push({ nodeId: line.slice(0, m.index).replace(/\\/g, '/'), outcome });
  }
  return out;
}

/** Parses Cobertura XML coverage output (`coverage.xml` from `pytest --cov --cov-report=xml`). */
export function parseCoberturaXml(xml: string): Map<string, Map<number, number>> {
  const files = new Map<string, Map<number, number>>();
  const filenameRe = /\bfilename="([^"]+)"/;
  const lineTagRe = /<line\b([^>]*)/g;
  const numRe = /\bnumber="(\d+)"/;
  const hitsRe = /\bhits="(\d+)"/;
  let pos = 0;
  let cachedClose = -2;
  while (pos < xml.length) {
    const start = xml.indexOf('<class', pos);
    if (start < 0) break;
    const afterName = xml[start + 6];
    if (afterName && !/[\s>/]/.test(afterName)) {
      pos = start + 6;
      continue;
    }
    const tagEnd = xml.indexOf('>', start + 6);
    if (tagEnd < 0) break;
    if (xml[tagEnd - 1] === '/') {
      pos = tagEnd + 1;
      continue;
    }
    if (cachedClose <= tagEnd) {
      cachedClose = xml.indexOf('</class>', tagEnd + 1);
    }
    if (cachedClose < 0) break;
    const nextClass = xml.indexOf('<class', tagEnd + 1);
    if (nextClass >= 0 && nextClass < cachedClose) {
      pos = nextClass;
      continue;
    }
    const fnMatch = filenameRe.exec(xml.slice(start + 6, tagEnd));
    if (fnMatch) {
      const filename = fnMatch[1];
      const body = xml.slice(tagEnd + 1, cachedClose);
      const lines = files.get(filename) ?? new Map<number, number>();
      let lm: RegExpExecArray | null;
      lineTagRe.lastIndex = 0;
      while ((lm = lineTagRe.exec(body)) !== null) {
        const numMatch = numRe.exec(lm[1]);
        const hitsMatch = hitsRe.exec(lm[1]);
        if (numMatch && hitsMatch) {
          const lineNum = Number(numMatch[1]);
          const hits = Number(hitsMatch[1]);
          lines.set(lineNum, Math.max(lines.get(lineNum) ?? 0, hits));
        }
      }
      files.set(filename, lines);
    }
    pos = cachedClose + 8;
  }
  return files;
}

export type TestFuncSpan = Span & Pick<FunctionDef, 'name'>;
