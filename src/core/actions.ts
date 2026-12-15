/**
 * Quick fixes, Organize Imports, and safe refactorings as pure text edits.
 */
import { eachChild, pathAt, walk, type ClassDef, type Expr, type FunctionDef, type Node, type Span } from './ast';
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
  let indentEnd = lineStart;
  while (indentEnd < lineEnd && (src[indentEnd] === ' ' || src[indentEnd] === '\t')) {
    indentEnd++;
  }
  return { lineStart, lineEnd, indent: src.slice(lineStart, indentEnd) };
}

/** Collects all identifier names referenced in `doc` outside import statements (including string annotations). */
function referencedNames(doc: Doc): Set<string> {
  const used = new Set<string>(doc.info.exports ?? []);
  const addStringAnnotationNames = (expr: Expr | undefined): void => {
    if (!expr) return;
    walk(expr, (n) => {
      if (n.kind === 'Literal' && n.type === 'str' && !n.parts) {
        const matches = n.raw.match(/[A-Za-z_]\w*/g);
        if (matches) {
          for (const id of matches) used.add(id);
        }
      }
    });
  };
  walk(doc.module, (node) => {
    if (node.kind === 'Import' || node.kind === 'ImportFrom') {
      return false;
    }
    if (node.kind === 'Name') {
      used.add(node.name);
    } else if (node.kind === 'AnnAssign') {
      addStringAnnotationNames(node.annotation);
    } else if (node.kind === 'TypeAlias') {
      addStringAnnotationNames(node.value);
    } else if (node.kind === 'FunctionDef') {
      addStringAnnotationNames(node.returns);
      for (const p of node.params) {
        addStringAnnotationNames(p.annotation);
      }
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
        const isExplicitReexport = Boolean(a.asname && a.name.length === 1 && a.asname.name === a.name[0].name);
        const local = a.asname?.name ?? a.name[0]?.name ?? '';
        return isInit || isExplicitReexport || !local || local.startsWith('_') || used.has(local);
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
        const isExplicitReexport = Boolean(a.asname && a.name.length === 1 && a.asname.name === a.name[0].name);
        if (a.star || isFuture || isInit || isExplicitReexport) return true;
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
  // Don't destroy sibling statements sharing a semicolon-separated line with the import block.
  if (
    (firstIdx > 0 && doc.module.body[firstIdx - 1].end > start) ||
    (lastIdx + 1 < doc.module.body.length && doc.module.body[lastIdx + 1].start < endBounds.lineEnd)
  ) {
    return [];
  }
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
    const needsLeadingNl = lastImportEnd === doc.src.length && doc.src.length > 0 && !doc.src.endsWith('\n');
    return { offset: lastImportEnd, prefix: needsLeadingNl ? '\n' : '', suffix: '\n' };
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
  let orgEdits: Edit[] | undefined;
  let addedRemoveUnusedImports = false;
  for (const p of problems) {
    if (p.end < range.start || p.start > range.end) {
      continue;
    }
    if (p.code === 'unused-import') {
      orgEdits ??= organizeImports(doc);
      if (orgEdits.length > 0) {
        if (!addedRemoveUnusedImports) {
          addedRemoveUnusedImports = true;
          out.push({ title: 'Remove unused imports', kind: 'quickfix', edits: orgEdits, preferred: true });
        }
      } else {
        // Fallback for unused imports outside the top block or inside commented import blocks.
        const impPath = pathAt(doc.module, p.start);
        let matchedImp: { kind: 'Import' | 'ImportFrom'; start: number; end: number; names: readonly { start: number; end: number }[] } | undefined;
        for (let i = impPath.length - 1; i >= 0; i--) {
          const n = impPath[i];
          if ((n.kind === 'Import' || n.kind === 'ImportFrom') && n.start <= p.start && p.end <= n.end) {
            matchedImp = n;
            break;
          }
        }
        if (matchedImp) {
          if (matchedImp.names.length === 1) {
            const bounds = lineBounds(doc.src, matchedImp.start, matchedImp.end);
            if (isSoleStmtOnLine(doc.src, matchedImp.start, matchedImp.end, bounds)) {
              out.push({ title: 'Remove unused import', kind: 'quickfix', edits: [{ start: bounds.lineStart, end: bounds.lineEnd, text: '' }], preferred: true });
            }
          } else {
            const idx = matchedImp.names.findIndex((a) => a.start <= p.start && p.end <= a.end);
            if (idx >= 0) {
              const alias = matchedImp.names[idx];
              let delStart = alias.start;
              let delEnd = alias.end;
              if (idx < matchedImp.names.length - 1) {
                const next = matchedImp.names[idx + 1];
                delEnd = next.start;
              } else {
                const prev = matchedImp.names[idx - 1];
                delStart = prev.end;
              }
              out.push({ title: 'Remove unused import', kind: 'quickfix', edits: [{ start: delStart, end: delEnd, text: '' }], preferred: true });
            }
          }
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
    const collectTargetNames = (target: Expr, into: Set<string>): void => {
      if (target.kind === 'Name') into.add(target.name);
      else if (target.kind === 'Starred') collectTargetNames(target.value, into);
      else if (target.kind === 'Tuple' || target.kind === 'List') target.items.forEach((it) => collectTargetNames(it, into));
    };
    const isBoundInFn = (): boolean => {
      const bound = new Set<string>();
      for (const n of path) {
        if (n.kind === 'Lambda') {
          n.params.forEach((p) => { if (p.name.name) bound.add(p.name.name); });
        } else if (n.kind === 'Comprehension') {
          n.clauses.forEach((c) => collectTargetNames(c.target, bound));
        }
      }
      if (bound.has(leaf.name)) return true;
      if (!fn) return false;
      if (fn.params.some((p) => p.name.name === leaf.name)) return true;
      walk(fn, (n) => {
        if (n !== fn && (n.kind === 'FunctionDef' || n.kind === 'ClassDef')) {
          bound.add(n.name.name);
          return false;
        }
        if (n.kind === 'Assign') n.targets.forEach((t) => collectTargetNames(t, bound));
        else if (n.kind === 'AnnAssign' || n.kind === 'For' || n.kind === 'NamedExpr') collectTargetNames(n.target, bound);
        else if (n.kind === 'With') n.items.forEach((it) => { if (it.optionalVars) collectTargetNames(it.optionalVars, bound); });
        else if (n.kind === 'ExceptHandler' && n.name) bound.add(n.name.name);
      });
      return bound.has(leaf.name);
    };
    const alreadyLocal = isBoundInFn()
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

const EXTRACTABLE_EXPR_KINDS = new Set<Node['kind']>([
  'Literal', 'Call', 'Attribute', 'Subscript', 'Binary', 'Unary', 'BoolOp',
  'Compare', 'IfExpr', 'Lambda', 'List', 'Tuple', 'Set', 'Dict',
  'Comprehension', 'Await', 'NamedExpr',
]);

  // Extract selected expression to a local variable, or selected statement(s) to a function.
  if (range.end > range.start) {
    const enclosingStmt = [...path].reverse().find((n) =>
      n.kind === 'Assign' || n.kind === 'AnnAssign' || n.kind === 'Return' || n.kind === 'ExprStmt',
    );
    const expr = [...path].reverse().find((n): n is Expr =>
      n !== enclosingStmt && n.start === range.start && n.end === range.end && EXTRACTABLE_EXPR_KINDS.has(n.kind),
    );
    const isAssignTarget = expr && enclosingStmt && (
      (enclosingStmt.kind === 'Assign' && enclosingStmt.targets.some((t) => expr.start >= t.start && expr.end <= t.end))
      || (enclosingStmt.kind === 'AnnAssign' && expr.start >= enclosingStmt.target.start && expr.end <= enclosingStmt.target.end)
    );
    if (expr && enclosingStmt && !isAssignTarget) {
      const stmtBounds = lineBounds(doc.src, enclosingStmt.start, enclosingStmt.end);
      if (isSoleStmtOnLine(doc.src, enclosingStmt.start, enclosingStmt.end, stmtBounds)) {
        const { lineStart, indent } = stmtBounds;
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
      }
    } else if (fn && !cls) {
      const selected = fn.body.filter((s) => s.start >= range.start && s.end <= range.end);
      if (selected.length > 0 && selected.length < fn.body.length) {
        const first = selected[0];
        const last = selected[selected.length - 1];
        const { lineStart, indent } = lineBounds(doc.src, first.start, first.end);
        const { lineEnd } = lineBounds(doc.src, last.start, last.end);
        const fnBounds = lineBounds(doc.src, fn.start, fn.end);
        // Find outer locals/params referenced inside the extracted statements to pass as parameters.
        const fnLocals = new Set<string>(fn.params.map((p) => p.name.name).filter(Boolean));
        const collectNames = (target: Expr, into: Set<string>): void => {
          if (target.kind === 'Name') into.add(target.name);
          else if (target.kind === 'Starred') collectNames(target.value, into);
          else if (target.kind === 'Tuple' || target.kind === 'List') target.items.forEach((it) => collectNames(it, into));
        };
        for (const s of fn.body) {
          if (s.start >= first.start) break;
          if (s.kind === 'Assign') s.targets.forEach((t) => collectNames(t, fnLocals));
          else if (s.kind === 'AnnAssign' || s.kind === 'For') collectNames(s.target, fnLocals);
        }
        const assignedInSelection = new Set<string>();
        const freeParams: string[] = [];
        const freeSeen = new Set<string>();
        const visitFree = (root: Node, initShadowed: ReadonlySet<string>): void => {
          type WorkItem = { kind: 'node'; node: Node; shadowed: ReadonlySet<string> } | { kind: 'target'; target: Expr; shadowed: ReadonlySet<string> };
          const work: WorkItem[] = [{ kind: 'node', node: root, shadowed: initShadowed }];
          while (work.length > 0) {
            const item = work.pop()!;
            if (item.kind === 'target') {
              const { target, shadowed } = item;
              if (target.kind === 'Name') {
                assignedInSelection.add(target.name);
              } else if (target.kind === 'Starred') {
                work.push({ kind: 'target', target: target.value, shadowed });
              } else if (target.kind === 'Tuple' || target.kind === 'List') {
                for (let i = target.items.length - 1; i >= 0; i--) {
                  work.push({ kind: 'target', target: target.items[i], shadowed });
                }
              } else if (target.kind === 'Attribute') {
                work.push({ kind: 'node', node: target.object, shadowed });
              } else if (target.kind === 'Subscript') {
                work.push({ kind: 'node', node: target.slice, shadowed });
                work.push({ kind: 'node', node: target.object, shadowed });
              }
              continue;
            }
            const { node, shadowed } = item;
            if (node.kind === 'Assign') {
              for (let i = node.targets.length - 1; i >= 0; i--) {
                work.push({ kind: 'target', target: node.targets[i], shadowed });
              }
              work.push({ kind: 'node', node: node.value, shadowed });
              continue;
            }
            if (node.kind === 'AnnAssign') {
              work.push({ kind: 'target', target: node.target, shadowed });
              if (node.value) work.push({ kind: 'node', node: node.value, shadowed });
              work.push({ kind: 'node', node: node.annotation, shadowed });
              continue;
            }
            if (node.kind === 'For') {
              for (let i = node.orelse.length - 1; i >= 0; i--) work.push({ kind: 'node', node: node.orelse[i], shadowed });
              for (let i = node.body.length - 1; i >= 0; i--) work.push({ kind: 'node', node: node.body[i], shadowed });
              work.push({ kind: 'target', target: node.target, shadowed });
              work.push({ kind: 'node', node: node.iter, shadowed });
              continue;
            }
            if (node.kind === 'Lambda') {
              const next = new Set(shadowed);
              for (const p of node.params) {
                if (p.name.name) next.add(p.name.name);
              }
              work.push({ kind: 'node', node: node.body, shadowed: next });
              for (let i = node.params.length - 1; i >= 0; i--) {
                if (node.params[i].default) work.push({ kind: 'node', node: node.params[i].default!, shadowed });
              }
              continue;
            }
            if (node.kind === 'Comprehension') {
              const next = new Set(shadowed);
              const clauseScopes: { cl: (typeof node.clauses)[number]; iterScope: ReadonlySet<string>; ifScope: ReadonlySet<string> }[] = [];
              for (const cl of node.clauses) {
                const iterScope = new Set(next);
                collectNames(cl.target, next);
                const ifScope = new Set(next);
                clauseScopes.push({ cl, iterScope, ifScope });
              }
              if (node.value) work.push({ kind: 'node', node: node.value, shadowed: next });
              if (node.element) work.push({ kind: 'node', node: node.element, shadowed: next });
              for (let i = clauseScopes.length - 1; i >= 0; i--) {
                const { cl, iterScope, ifScope } = clauseScopes[i];
                for (let j = cl.ifs.length - 1; j >= 0; j--) work.push({ kind: 'node', node: cl.ifs[j], shadowed: ifScope });
                work.push({ kind: 'node', node: cl.iter, shadowed: iterScope });
              }
              continue;
            }
            if (node.kind === 'Name') {
              if (fnLocals.has(node.name) && !assignedInSelection.has(node.name) && !shadowed.has(node.name) && !freeSeen.has(node.name)) {
                freeSeen.add(node.name);
                freeParams.push(node.name);
              }
              continue;
            }
            const base = work.length;
            eachChild(node, (child) => {
              work.push({ kind: 'node', node: child, shadowed });
            });
            for (let lo = base, hi = work.length - 1; lo < hi; lo++, hi--) {
              const tmp = work[lo];
              work[lo] = work[hi];
              work[hi] = tmp;
            }
          }
        };
        const emptyShadow = new Set<string>();
        let hasControlFlow = false;
        let usesAsync = false;
        for (const s of selected) {
          visitFree(s, emptyShadow);
          walk(s, (n) => {
            if (n.kind === 'FunctionDef' || n.kind === 'ClassDef' || n.kind === 'Lambda') {
              return false;
            }
            if (n.kind === 'Return' || n.kind === 'Break' || n.kind === 'Continue' || n.kind === 'Yield') {
              hasControlFlow = true;
            }
            if (n.kind === 'Await' || ((n.kind === 'For' || n.kind === 'With') && n.isAsync)) {
              usesAsync = true;
            }
          });
        }
        if (!hasControlFlow) {
          let fnName = 'extracted';
          for (let i = 2; doc.info.symbolsByName.has(fnName); i++) {
            fnName = `extracted_${i}`;
          }
          const paramList = freeParams.join(', ');
          const bodyLines = doc.src.slice(lineStart, lineEnd).replace(/\r?\n$/, '').split(/\r?\n/)
            .map((l) => `${fnBounds.indent}    ${l.startsWith(indent) ? l.slice(indent.length) : l.trimStart()}`);
          const defKw = usesAsync ? 'async def' : 'def';
          const callPrefix = usesAsync ? 'await ' : '';
          const newFn = `${fnBounds.indent}${defKw} ${fnName}(${paramList}) -> None:\n${bodyLines.join('\n')}\n\n\n`;
          out.push({
            title: 'Extract to function',
            kind: 'refactor.extract',
            edits: [
              { start: fnBounds.lineStart, end: fnBounds.lineStart, text: newFn },
              { start: lineStart, end: lineEnd, text: `${indent}${callPrefix}${fnName}(${paramList})\n` },
            ],
          });
        }
      }
    }
  }

  // Inline local variable assigned once to a single expression.
  if (fn && leaf?.kind === 'Name' && !fn.params.some((p) => p.name.name === leaf.name)) {
    const assigns = fn.body.filter(
      (s) => s.kind === 'Assign' && s.targets.length === 1 && s.targets[0].kind === 'Name' && s.targets[0].name === leaf.name,
    );
    if (assigns.length === 1 && assigns[0].kind === 'Assign') {
      const assign = assigns[0];
      const rhsRaw = doc.src.slice(assign.value.start, assign.value.end);
      const needsParens = assign.value.kind === 'Binary' || assign.value.kind === 'BoolOp'
        || assign.value.kind === 'Compare' || assign.value.kind === 'IfExpr'
        || assign.value.kind === 'Lambda' || assign.value.kind === 'Unary'
        || assign.value.kind === 'Await' || assign.value.kind === 'Yield'
        || assign.value.kind === 'NamedExpr'
        || (assign.value.kind === 'Tuple' && !assign.value.paren);
      const rhs = needsParens ? `(${rhsRaw})` : rhsRaw;
      const isIntLiteral = assign.value.kind === 'Literal' && assign.value.type === 'int';
      const uses: { start: number; end: number; parens: boolean }[] = [];
      let mutatedOrReassigned = false;
      const targetContains = (target: Expr): boolean => {
        if (target.kind === 'Name') return target.name === leaf.name;
        if (target.kind === 'Starred') return targetContains(target.value);
        if (target.kind === 'Tuple' || target.kind === 'List') return target.items.some(targetContains);
        return false;
      };
      // Reject self-referencing assignments like `x = x + 1` (would create overlapping edits).
      let selfReferenced = false;
      walk(assign.value, (v) => {
        if (v.kind === 'Name' && v.name === leaf.name) {
          selfReferenced = true;
          return false;
        }
      });
      const collectOuterReads = (expr: Expr | undefined): void => {
        if (!expr) return;
        walk(expr, (it, anc) => {
          if (it.kind === 'Name' && it.name === leaf.name) {
            const parent = anc[anc.length - 1];
            const parens = isIntLiteral && parent?.kind === 'Attribute' && parent.object === it;
            uses.push({ start: it.start, end: it.end, parens });
          }
        });
      };
      if (!selfReferenced) {
        for (const bodyStmt of fn.body) {
          walk(bodyStmt, (n, anc) => {
            if (n === assign) {
              return false;
            }
            if (n.kind === 'FunctionDef' || n.kind === 'ClassDef') {
              // Decorators, param defaults/annotations, return annotation, and class bases evaluate in `fn`.
              for (const dec of n.decorators) collectOuterReads(dec.expr);
              if (n.kind === 'FunctionDef') {
                for (const p of n.params) {
                  collectOuterReads(p.default);
                  collectOuterReads(p.annotation);
                }
                collectOuterReads(n.returns);
              } else {
                for (const b of n.bases) collectOuterReads(b.value);
              }
              // If the inner body references this variable without shadowing it, abort to avoid NameError.
              let innerBound = n.kind === 'FunctionDef' && n.params.some((p) => p.name.name === leaf.name);
              let innerRead = false;
              for (const innerStmt of n.body) {
                walk(innerStmt, (inner) => {
                  if (inner.kind === 'Nonlocal' && inner.names.some((id) => id.name === leaf.name)) {
                    mutatedOrReassigned = true;
                    return false;
                  }
                  if (inner.kind === 'Assign' && inner.targets.some(targetContains)) innerBound = true;
                  else if (inner.kind === 'Name' && inner.name === leaf.name) innerRead = true;
                });
              }
              if (innerRead && !innerBound) {
                mutatedOrReassigned = true;
              }
              return false;
            }
            if (n.kind === 'Lambda' && n.params.some((p) => p.name.name === leaf.name)) {
              for (const p of n.params) collectOuterReads(p.default);
              return false;
            }
            if (n.kind === 'Comprehension' && n.clauses.some((c) => targetContains(c.target))) {
              for (const cl of n.clauses) {
                collectOuterReads(cl.iter);
                if (targetContains(cl.target)) {
                  break;
                }
                for (const cond of cl.ifs) collectOuterReads(cond);
              }
              return false;
            }
            if (n.kind === 'MatchCase') {
              let patternBinds = false;
              walk(n.pattern, (pn, pAnc) => {
                if (pn.kind === 'Name' && pn.name === leaf.name && pAnc[pAnc.length - 1]?.kind !== 'Attribute') {
                  patternBinds = true;
                  return false;
                }
              });
              if (patternBinds) {
                mutatedOrReassigned = true;
                return false;
              }
            }
            if (n.kind === 'AugAssign' && targetContains(n.target)) {
              mutatedOrReassigned = true;
              return false;
            }
            if (n.kind === 'Assign' && n.targets.some(targetContains)) {
              mutatedOrReassigned = true;
              return false;
            }
            if ((n.kind === 'AnnAssign' || n.kind === 'For' || n.kind === 'NamedExpr') && targetContains(n.target)) {
              mutatedOrReassigned = true;
              return false;
            }
            if (n.kind === 'With' && n.items.some((it) => it.optionalVars && targetContains(it.optionalVars))) {
              mutatedOrReassigned = true;
              return false;
            }
            if (n.kind === 'ExceptHandler' && n.name?.name === leaf.name) {
              mutatedOrReassigned = true;
              return false;
            }
            if ((n.kind === 'Global' || n.kind === 'Nonlocal') && n.names.some((id) => id.name === leaf.name)) {
              mutatedOrReassigned = true;
              return false;
            }
            if (n.kind === 'Delete' && n.targets.some(targetContains)) {
              mutatedOrReassigned = true;
              return false;
            }
            if (n.kind === 'Name' && n.name === leaf.name) {
              const parent = anc[anc.length - 1];
              const parens = isIntLiteral && parent?.kind === 'Attribute' && parent.object === n;
              uses.push({ start: n.start, end: n.end, parens });
            }
          });
        }
      }
      if (!selfReferenced && !mutatedOrReassigned && uses.length > 0 && !rhsRaw.includes('\n')) {
        const assignBounds = lineBounds(doc.src, assign.start, assign.end);
        if (isSoleStmtOnLine(doc.src, assign.start, assign.end, assignBounds)) {
          const edits: Edit[] = [
            { start: assignBounds.lineStart, end: assignBounds.lineEnd, text: '' },
            ...uses.map((u) => ({ start: u.start, end: u.end, text: u.parens ? `(${rhs})` : rhs })),
          ];
          out.push({ title: `Inline variable '${leaf.name}'`, kind: 'refactor.rewrite', edits });
        }
      }
    }
  }

  return out;
}

/** Source Fix All: removes unused imports cleanly. */
export function fixAll(doc: Doc): Edit[] {
  return organizeImports(doc);
}

function isSoleStmtOnLine(src: string, stmtStart: number, stmtEnd: number, bounds: { lineStart: number; lineEnd: number }): boolean {
  if (src.slice(bounds.lineStart, stmtStart).trim() !== '') {
    return false;
  }
  const after = src.slice(stmtEnd, bounds.lineEnd).trim();
  return after === '' || after.startsWith('#');
}
