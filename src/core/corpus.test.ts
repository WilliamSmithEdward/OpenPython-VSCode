/**
 * Corpus verification harness (mirrors OpenPHP's `corpus.test.ts`).
 *
 * Skipped unless `CORPUS` names a directory of Python source files.
 * Measures indexing speed (MB/s), p50/p95/p99/max parse, check, hover, and
 * completion latencies, heap usage, and collects every syntax/compile error
 * and diagnostic sample into `CORPUS_REPORT` (JSON).
 */
import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { describe, expect, it } from 'vitest';
import { walk } from './ast';
import { check } from './checks';
import { compileErrors } from './compile';
import { Index } from './index';
import { openDoc, Service, type Doc } from './service';
import { moduleNameFromPath } from './symbols';

const CORPUS = process.env.CORPUS;
const REPORT = process.env.CORPUS_REPORT;
const MAX_FILE_SIZE = 1_000_000;

function collectPyFiles(root: string): string[] {
  const out: string[] = [];
  const walkDir = (dir: string): void => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      if (entry.name === '.git' || entry.name === '__pycache__' || entry.name === 'node_modules' || entry.name === '.venv') {
        continue;
      }
      const full = join(dir, entry.name);
      if (entry.isDirectory()) {
        walkDir(full);
      } else if (entry.name.endsWith('.py') || entry.name.endsWith('.pyi')) {
        if (statSync(full).size <= MAX_FILE_SIZE) {
          out.push(full);
        }
      }
    }
  };
  walkDir(root);
  return out;
}

function percentiles(values: number[]): { p50: number; p95: number; p99: number; max: number } {
  if (values.length === 0) {
    return { p50: 0, p95: 0, p99: 0, max: 0 };
  }
  const sorted = [...values].sort((a, b) => a - b);
  const at = (q: number): number => Number(sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * q))].toFixed(3));
  return { p50: at(0.5), p95: at(0.95), p99: at(0.99), max: at(1) };
}

describe.skipIf(!CORPUS)('Corpus verification', () => {
  it('parses, indexes, checks, hovers, and completes across the corpus without crashing', () => {
    const root = CORPUS!;
    const index = new Index();
    const service = new Service(index);

    // Load bundled stdlib stubs.
    const stubsDir = join(process.cwd(), 'stubs');
    for (const name of readdirSync(stubsDir).filter((f) => f.endsWith('.pyi'))) {
      const src = readFileSync(join(stubsDir, name), 'utf8');
      index.set(openDoc(`file:///stubs/${name}`, src, moduleNameFromPath(name), true).info);
    }

    const files = collectPyFiles(root);
    let totalBytes = 0;
    const parseTimes: number[] = [];
    const checkTimes: number[] = [];
    const hoverTimes: number[] = [];
    const completeTimes: number[] = [];

    const syntaxErrors: { file: string; message: string; start: number }[] = [];
    const compErrors: { file: string; message: string; start: number }[] = [];
    const problemCounts: Record<string, number> = {};
    const problemSamples: Record<string, { file: string; message: string }[]> = {};
    const crashes: { file: string; stage: string; error: string }[] = [];

    const docs: { rel: string; doc: Doc }[] = [];
    const tIndexStart = performance.now();

    for (const file of files) {
      const rel = relative(root, file).replace(/\\/g, '/');
      const src = readFileSync(file, 'utf8');
      totalBytes += Buffer.byteLength(src, 'utf8');
      const t0 = performance.now();
      try {
        const doc = openDoc(`file:///${rel}`, src, moduleNameFromPath(rel), file.endsWith('.pyi'));
        index.set(doc.info);
        parseTimes.push(performance.now() - t0);
        docs.push({ rel, doc });
        for (const err of doc.errors) {
          syntaxErrors.push({ file: rel, message: err.message, start: err.start });
        }
      } catch (e) {
        crashes.push({ file: rel, stage: 'parse', error: String(e) });
      }
    }

    const indexMs = performance.now() - tIndexStart;
    const mbPerSec = Number(((totalBytes / (1024 * 1024)) / (indexMs / 1000)).toFixed(1));
    const heapMb = Number((process.memoryUsage().heapUsed / (1024 * 1024)).toFixed(1));

    for (let i = 0; i < docs.length; i++) {
      const { rel, doc } = docs[i];
      const t0 = performance.now();
      try {
        if (doc.errors.length === 0 && !doc.tooDeep) {
          for (const ce of compileErrors(doc.module)) {
            compErrors.push({ file: rel, message: ce.message, start: ce.start });
          }
          for (const p of check(doc, service)) {
            problemCounts[p.code] = (problemCounts[p.code] ?? 0) + 1;
            const list = (problemSamples[p.code] ??= []);
            if (list.length < 25) {
              list.push({ file: rel, message: p.message });
            }
          }
        }
        checkTimes.push(performance.now() - t0);
      } catch (e) {
        crashes.push({ file: rel, stage: 'check', error: String(e) });
      }

      // Sample hover & completion on 1 in 10 files at up to 20 identifier offsets.
      if (i % 10 === 0 && !doc.tooDeep) {
        const offsets: number[] = [];
        walk(doc.module, (node) => {
          if (offsets.length >= 20) return false;
          if (node.kind === 'Name') {
            offsets.push(node.start);
          }
        });
        for (const off of offsets) {
          try {
            const th = performance.now();
            service.hover(doc, off);
            hoverTimes.push(performance.now() - th);

            const tc = performance.now();
            service.complete(doc, off);
            completeTimes.push(performance.now() - tc);
          } catch (e) {
            crashes.push({ file: rel, stage: 'interactive', error: String(e) });
          }
        }
      }
    }

    const report = {
      corpus: root,
      files: files.length,
      sizeMb: Number((totalBytes / (1024 * 1024)).toFixed(2)),
      symbols: index.symbolCount,
      indexMs: Number(indexMs.toFixed(1)),
      mbPerSec,
      heapMb,
      parseMs: percentiles(parseTimes),
      checkMs: percentiles(checkTimes),
      hoverMs: percentiles(hoverTimes),
      completeMs: percentiles(completeTimes),
      crashes: crashes.length,
      syntaxErrorCount: syntaxErrors.length,
      syntaxErrorSamples: syntaxErrors.slice(0, 40),
      compileErrorCount: compErrors.length,
      compileErrorSamples: compErrors.slice(0, 40),
      problemCounts,
      problemSamples,
    };

    if (REPORT) {
      writeFileSync(REPORT, `${JSON.stringify(report, null, 2)}\n`);
    }
    console.log(JSON.stringify({
      files: report.files,
      sizeMb: report.sizeMb,
      indexMs: report.indexMs,
      mbPerSec: report.mbPerSec,
      heapMb: report.heapMb,
      parseMs: report.parseMs,
      checkMs: report.checkMs,
      hoverMs: report.hoverMs,
      completeMs: report.completeMs,
      crashes: report.crashes,
      syntaxErrorCount: report.syntaxErrorCount,
      compileErrorCount: report.compileErrorCount,
      problemCounts: report.problemCounts,
    }, null, 2));

    expect(crashes).toEqual([]);
  }, 120_000);
});
