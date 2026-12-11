/**
 * Quick fixes, Organize Imports, and safe refactorings as pure text edits.
 */
import { pathAt, walk, type ClassDef, type Expr, type FunctionDef, type Span } from './ast';
import type { Problem } from './checks';
import type { Index } from './index';
import type { Doc } from './service';

export interface Edit {
  start: number;
  end: number;
  text: string;
}

export interface CodeActionInfo {
  title: string;
  kind: 'quickfix' | 'refactor.extract' | 'refactor.rewrite' | 'source.organizeImports';
  edits: Edit[];
  preferred?: boolean;
}

const STDLIB_TOP = new Set([
  'abc', 'argparse', 'asyncio', 'collections', 'contextlib', 'copy', 'csv',
  'dataclasses', 'datetime', 'decimal', 'enum', 'functools', 'glob', 'hashlib',
  'http', 'importlib', 'inspect', 'io', 'itertools', 'json', 'logging', 'math',
  'operator', 'os', 'pathlib', 'pickle', 'platform', 'pprint', 'queue', 'random',
  're', 'shutil', 'signal', 'socket', 'sqlite3', 'ssl', 'statistics', 'string',
  'struct', 'subprocess', 'sys', 'tempfile', 'textwrap', 'threading', 'time',
  'traceback', 'types', 'typing', 'unittest', 'urllib', 'uuid', 'warnings', 'weakref',
]);

function lineBounds(src: string, start: number, end: number): { lineStart: number; lineEnd: number; indent: string } {
  const nlBefore = src.lastIndexOf('\n', start - 1);
  const lineStart = nlBefore < 0 ? 0 : nlBefore + 1;
  const nlAfter = src.indexOf('\n', end);
  const lineEnd = nlAfter < 0 ? src.length : nlAfter + 1;
  const indentMatch = /^[ \t]*/.exec(src.slice(lineStart));
  return { lineStart, lineEnd, indent: indentMatch ? indentMatch[0] : '' };
}

/** Collects all identifier names referenced in `doc` outside import statements. */
function referencedNames(doc: Doc): Set<string> {
  const used = new Set<string>(doc.info.exports ?? []);
  walk(doc.module, (node) => {
    if (node.kind === 'Import' || node.kind === 'ImportFrom') {
      return false;
    }
    if (node.kind === 'Name') {
      used.add(node.name);
    }
  });
  return used;
}

/**
 * Sorts the top-level import block PEP 8 / isort style (`__future__`, stdlib,
 * third-party/project, relative) and drops unused imports (except in `__init__.py`).
 */
export function organizeImports(doc: Doc): Edit[] {
  if (doc.errors.length > 0) {
    return [];
  }
  const importStmts = doc.module.body.filter((s) => s.kind === 'Import' || s.kind === 'ImportFrom');
  if (importStmts.length === 0) {
    return [];
  }

  // Only reorganize contiguous leading top-level imports (after optional module docstring).
  const firstIdx = doc.module.body.findIndex((s) => s.kind === 'Import' || s.kind === 'ImportFrom');
  let lastIdx = firstIdx;
  while (lastIdx + 1 < doc.module.body.length && (doc.module.body[lastIdx + 1].kind === 'Import' || doc.module.body[lastIdx + 1].kind === 'ImportFrom')) {
    lastIdx++;
  }
  const block = doc.module.body.slice(firstIdx, lastIdx + 1);
  const isInit = /\/__init__\.py$/i.test(doc.uri);
  const used = referencedNames(doc);

  const groups: string[][] = [[], [], [], []]; // future, stdlib, third-party/local, relative
  const seenLines = new Set<string>();

  for (const stmt of block) {
    if (stmt.kind === 'Import') {
      const kept = stmt.names.filter((a) => {
        const local = a.asname?.name ?? a.name[0]?.name ?? '';
        return isInit || !local || local.startsWith('_') || used.has(local);
      });
      const prefix = stmt.lazy ? 'lazy ' : '';
      for (const alias of kept) {
        const mod = alias.name.map((i) => i.name).join('.');
        const line = alias.asname ? `${prefix}import ${mod} as ${alias.asname.name}` : `${prefix}import ${mod}`;
        if (seenLines.has(line)) continue;
        seenLines.add(line);
        const top = alias.name[0]?.name ?? '';
        groups[STDLIB_TOP.has(top) ? 1 : 2].push(line);
      }
    } else if (stmt.kind === 'ImportFrom') {
      const mod = stmt.module.map((i) => i.name).join('.');
      const dots = '.'.repeat(stmt.level);
      const isFuture = stmt.level === 0 && mod === '__future__';
      const kept = stmt.names.filter((a) => {
        if (a.star || isFuture || isInit) return true;
        const local = a.asname?.name ?? a.name[0]?.name ?? '';
        return !local || local.startsWith('_') || used.has(local);
      });
      if (kept.length === 0) {
        continue;
      }
      const namesText = kept
        .map((a) => (a.star ? '*' : a.asname ? `${a.name[0].name} as ${a.asname.name}` : a.name[0].name))
        .sort((a, b) => a.localeCompare(b))
        .join(', ');
      const prefix = stmt.lazy ? 'lazy ' : '';
      const line = `${prefix}from ${dots}${mod} import ${namesText}`;
      if (seenLines.has(line)) continue;
      seenLines.add(line);
      const bucket = isFuture ? 0 : stmt.level > 0 ? 3 : STDLIB_TOP.has(mod.split('.')[0]) ? 1 : 2;
      groups[bucket].push(line);
    }
  }

  const eol = doc.src.includes('\r\n') ? '\r\n' : '\n';
  const start = lineBounds(doc.src, block[0].start, block[0].end).lineStart;
  const endBounds = lineBounds(doc.src, block[block.length - 1].start, block[block.length - 1].end);
  // Don't destroy comments embedded inside or on import lines.
  if (doc.comments.some((c) => c.start >= start && c.end <= endBounds.lineEnd)) {
    return [];
  }

  for (const g of groups) {
    g.sort((a, b) => a.localeCompare(b));
  }

  const formatted = groups.filter((g) => g.length > 0).map((g) => g.join(eol)).join(`${eol}${eol}`);
  const replacement = formatted ? `${formatted}${eol}` : '';
  const current = doc.src.slice(start, endBounds.lineEnd);
  if (current === replacement) {
    return [];
  }
  return [{ start, end: endBounds.lineEnd, text: replacement }];
}

/** Finds where a new top-level import line should be inserted in `doc`. */
export function importInsertOffset(doc: Doc): { offset: number; prefix: string; suffix: string } {
  let lastImportEnd = -1;
  for (const stmt of doc.module.body) {
    if (stmt.kind === 'Import' || stmt.kind === 'ImportFrom') {
      lastImportEnd = lineBounds(doc.src, stmt.start, stmt.end).lineEnd;
    } else if (lastImportEnd >= 0) {
      break;
    }
  }
  if (lastImportEnd >= 0) {
    return { offset: lastImportEnd, prefix: '', suffix: '\n' };
  }
  const first = doc.module.body[0];
  if (first?.kind === 'ExprStmt' && first.value.kind === 'Literal' && first.value.type === 'str') {
    const afterDoc = lineBounds(doc.src, first.start, first.end).lineEnd;
    return { offset: afterDoc, prefix: '\n', suffix: '\n' };
  }
  return { offset: 0, prefix: '', suffix: '\n' };
}

function generateDocstring(fn: FunctionDef, doc: Doc): CodeActionInfo | undefined {
  const first = fn.body[0];
  if (!first) {
    return undefined;
  }
  if (first.kind === 'ExprStmt' && first.value.kind === 'Literal' && first.value.type === 'str') {
    return undefined;
  }
  // Skip single-line functions (`def f(x): return x`) where `first` shares the `def` line.
  const fnLine = lineBounds(doc.src, fn.start, fn.name.end);
  const { lineStart, indent } = lineBounds(doc.src, first.start, first.end);
  if (lineStart === fnLine.lineStart) {
    return undefined;
  }
  const params = fn.params.filter((p) => p.name.name && p.name.name !== 'self' && p.name.name !== 'cls');
  const lines = [`${indent}"""TODO: Describe ${fn.name.name}.`];
  if (params.length > 0) {
    lines.push('', `${indent}Args:`);
    for (const p of params) {
      const ann = p.annotation ? ` (${doc.src.slice(p.annotation.start, p.annotation.end).trim()})` : '';
      lines.push(`${indent}    ${p.name.name}${ann}: ...`);
    }
  }
  if (fn.returns && doc.src.slice(fn.returns.start, fn.returns.end).trim() !== 'None') {
    lines.push('', `${indent}Returns:`, `${indent}    ...`);
  }
  lines.push(`${indent}"""\n`);
  return {
    title: `Generate docstring for '${fn.name.name}'`,
    kind: 'refactor.rewrite',
    edits: [{ start: lineStart, end: lineStart, text: lines.join('\n') }],
  };
}

function generateInit(cls: ClassDef, doc: Doc): CodeActionInfo | undefined {
  if (cls.body.some((s) => s.kind === 'FunctionDef' && s.name.name === '__init__')) {
    return undefined;
  }
  // Dataclasses synthesize `__init__` automatically.
  if (cls.decorators.some((d) => /\bdataclass\b/.test(doc.src.slice(d.start, d.end)))) {
    return undefined;
  }
  const fields: { name: string; type: string; def?: string }[] = [];
  for (const stmt of cls.body) {
    if (stmt.kind === 'AnnAssign' && stmt.target.kind === 'Name') {
      const type = doc.src.slice(stmt.annotation.start, stmt.annotation.end).trim();
      if (/\bClassVar\b/.test(type)) {
        continue;
      }
      fields.push({
        name: stmt.target.name,
        type,
        def: stmt.value ? doc.src.slice(stmt.value.start, stmt.value.end).trim() : undefined,
      });
    }
  }
  if (fields.length === 0) {
    return undefined;
  }
  // Required parameters must precede defaulted parameters in Python.
  const ordered = [...fields.filter((f) => !f.def), ...fields.filter((f) => f.def)];
  const lastField = cls.body[cls.body.length - 1];
  const { lineEnd, indent } = lineBounds(doc.src, lastField.start, lastField.end);
  const paramStr = ordered.map((f) => `${f.name}: ${f.type}${f.def ? ` = ${f.def}` : ''}`).join(', ');
  const bodyLines = ordered.map((f) => `${indent}    self.${f.name} = ${f.name}`).join('\n');
  const text = `\n${indent}def __init__(self, ${paramStr}) -> None:\n${bodyLines}\n`;
  return {
    title: `Generate '__init__' for '${cls.name.name}'`,
    kind: 'refactor.rewrite',
    edits: [{ start: lineEnd, end: lineEnd, text }],
  };
}

export function codeActions(doc: Doc, range: Span, problems: readonly Problem[], index: Index): CodeActionInfo[] {
  const out: CodeActionInfo[] = [];

  // 1. Quick fixes for overlapping problems.
  for (const p of problems) {
    if (p.end < range.start || p.start > range.end) {
      continue;
    }
    if (p.code === 'unused-import') {
      const org = organizeImports(doc);
      if (org.length > 0) {
        out.push({ title: 'Remove unused imports', kind: 'quickfix', edits: org, preferred: true });
      } else {
        // Fallback for unused single-alias imports outside the top import block.
        const impStmt = doc.module.body.find(
          (s) => (s.kind === 'Import' || s.kind === 'ImportFrom') && s.names.length === 1 && s.start <= p.start && p.end <= s.end,
        );
        if (impStmt) {
          const bounds = lineBounds(doc.src, impStmt.start, impStmt.end);
          out.push({ title: 'Remove unused import', kind: 'quickfix', edits: [{ start: bounds.lineStart, end: bounds.lineEnd, text: '' }], preferred: true });
        }
      }
    }
    const { lineEnd } = lineBounds(doc.src, p.start, p.end);
    const insertAt = doc.src[lineEnd - 1] === '\n' ? (doc.src[lineEnd - 2] === '\r' ? lineEnd - 2 : lineEnd - 1) : lineEnd;
    out.push({
      title: `Ignore '${p.code}' on this line`,
      kind: 'quickfix',
      edits: [{ start: insertAt, end: insertAt, text: `  # openpython-ignore: ${p.code}` }],
    });
  }

  // 2. Auto-import quick fix when caret is on an unresolved Name matching an indexed symbol.
  const path = pathAt(doc.module, range.start);
  const leaf = path[path.length - 1];
  const fn = [...path].reverse().find((n): n is FunctionDef => n.kind === 'FunctionDef');
  const cls = [...path].reverse().find((n): n is ClassDef => n.kind === 'ClassDef');
  if (leaf?.kind === 'Name') {
    const isParamOrLocal = fn ? (
      fn.params.some((p) => p.name.name === leaf.name)
      || fn.body.some((s) => (s.kind === 'Assign' && s.targets.some((t) => t.kind === 'Name' && t.name === leaf.name))
        || (s.kind === 'AnnAssign' && s.target.kind === 'Name' && s.target.name === leaf.name))
    ) : false;
    const alreadyLocal = isParamOrLocal
      || doc.info.symbolsByName.has(leaf.name)
      || doc.info.importsByLocal.has(leaf.name)
      || index.lookup(`builtins.${leaf.name}`).length > 0;
    if (!alreadyLocal) {
      const candidates = index.lookupShort(leaf.name).filter((s) => !s.container && s.fqn.includes('.') && !s.fqn.startsWith('builtins.'));
      const seenMods = new Set<string>();
      const ins = importInsertOffset(doc);
      for (const sym of candidates.slice(0, 5)) {
        const mod = sym.fqn.slice(0, sym.fqn.lastIndexOf('.'));
        if (!mod || mod === doc.info.moduleName || seenMods.has(mod)) {
          continue;
        }
        seenMods.add(mod);
        out.push({
          title: `Import '${sym.name}' from '${mod}'`,
          kind: 'quickfix',
          edits: [{ start: ins.offset, end: ins.offset, text: `${ins.prefix}from ${mod} import ${sym.name}${ins.suffix}` }],
        });
      }
    }
  }

  // 3. Refactorings at caret / selection.
  if (fn && range.start <= fn.name.end + 40) {
    const genDoc = generateDocstring(fn, doc);
    if (genDoc) {
      out.push(genDoc);
    }
  }

  if (cls && range.start <= cls.name.end + 40) {
    const genInit = generateInit(cls, doc);
    if (genInit) {
      out.push(genInit);
    }
  }

  // Extract selected expression to a local variable, or selected statement(s) to a function.
  if (range.end > range.start) {
    const expr = [...path].reverse().find((n): n is Expr =>
      n.start === range.start && n.end === range.end && n.kind !== 'Name' && n.kind !== 'Missing',
    );
    const enclosingStmt = [...path].reverse().find((n) =>
      n.kind === 'Assign' || n.kind === 'AnnAssign' || n.kind === 'Return' || n.kind === 'ExprStmt',
    );
    const isAssignTarget = expr && enclosingStmt && (
      (enclosingStmt.kind === 'Assign' && enclosingStmt.targets.some((t) => expr.start >= t.start && expr.end <= t.end))
      || (enclosingStmt.kind === 'AnnAssign' && expr.start >= enclosingStmt.target.start && expr.end <= enclosingStmt.target.end)
    );
    if (expr && enclosingStmt && !isAssignTarget) {
      const { lineStart, indent } = lineBounds(doc.src, enclosingStmt.start, enclosingStmt.end);
      const rawExpr = doc.src.slice(expr.start, expr.end);
      const exprText = rawExpr.includes('\n') && !rawExpr.startsWith('(') ? `(${rawExpr})` : rawExpr;
      const usedInScope = new Set<string>();
      walk(fn ?? doc.module, (n) => {
        if (n.kind === 'Name') usedInScope.add(n.name);
      });
      let varName = 'value';
      for (let i = 2; usedInScope.has(varName); i++) {
        varName = `value_${i}`;
      }
      out.push({
        title: 'Extract to variable',
        kind: 'refactor.extract',
        edits: [
          { start: lineStart, end: lineStart, text: `${indent}${varName} = ${exprText}\n` },
          { start: expr.start, end: expr.end, text: varName },
        ],
      });
    } else if (fn && !cls) {
      const selected = fn.body.filter((s) => s.start >= range.start && s.end <= range.end);
      if (selected.length > 0 && selected.length < fn.body.length) {
        const first = selected[0];
        const last = selected[selected.length - 1];
        const { lineStart, indent } = lineBounds(doc.src, first.start, first.end);
        const { lineEnd } = lineBounds(doc.src, last.start, last.end);
        const fnBounds = lineBounds(doc.src, fn.start, fn.end);
        const bodyLines = doc.src.slice(lineStart, lineEnd).replace(/\r?\n$/, '').split(/\r?\n/)
          .map((l) => `${fnBounds.indent}    ${l.startsWith(indent) ? l.slice(indent.length) : l.trimStart()}`);
        const newFn = `${fnBounds.indent}def extracted() -> None:\n${bodyLines.join('\n')}\n\n\n`;
        out.push({
          title: 'Extract to function',
          kind: 'refactor.extract',
          edits: [
            { start: fnBounds.lineStart, end: fnBounds.lineStart, text: newFn },
            { start: lineStart, end: lineEnd, text: `${indent}extracted()\n` },
          ],
        });
      }
    }
  }

  // Inline local variable assigned once to a single expression.
  if (fn && leaf?.kind === 'Name') {
    const assigns = fn.body.filter(
      (s) => s.kind === 'Assign' && s.targets.length === 1 && s.targets[0].kind === 'Name' && s.targets[0].name === leaf.name,
    );
    if (assigns.length === 1 && assigns[0].kind === 'Assign') {
      const assign = assigns[0];
      const rhsRaw = doc.src.slice(assign.value.start, assign.value.end);
      const needsParens = assign.value.kind === 'Binary' || assign.value.kind === 'BoolOp'
        || assign.value.kind === 'Compare' || assign.value.kind === 'IfExpr'
        || assign.value.kind === 'Lambda' || assign.value.kind === 'Unary';
      const rhs = needsParens ? `(${rhsRaw})` : rhsRaw;
      const uses: Span[] = [];
      let mutatedOrReassigned = false;
      walk(fn, (n) => {
        if (n !== fn && (n.kind === 'FunctionDef' || n.kind === 'ClassDef')) {
          return false;
        }
        if (n.kind === 'AugAssign' && n.target.kind === 'Name' && n.target.name === leaf.name) {
          mutatedOrReassigned = true;
          return false;
        }
        if (n.kind === 'Assign' && n !== assign && n.targets.some((t) => t.kind === 'Name' && t.name === leaf.name)) {
          mutatedOrReassigned = true;
          return false;
        }
        if (n.kind === 'Name' && n.name === leaf.name && n.start !== assign.targets[0].start) {
          uses.push({ start: n.start, end: n.end });
        }
      });
      if (!mutatedOrReassigned && uses.length > 0 && !rhsRaw.includes('\n')) {
        const assignBounds = lineBounds(doc.src, assign.start, assign.end);
        const edits: Edit[] = [
          { start: assignBounds.lineStart, end: assignBounds.lineEnd, text: '' },
          ...uses.map((u) => ({ start: u.start, end: u.end, text: rhs })),
        ];
        out.push({ title: `Inline variable '${leaf.name}'`, kind: 'refactor.rewrite', edits });
      }
    }
  }

  return out;
}

/** Source Fix All: removes unused imports cleanly. */
export function fixAll(doc: Doc): Edit[] {
  return organizeImports(doc);
}
