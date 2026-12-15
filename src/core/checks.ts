/**
 * High-confidence Python diagnostics beyond syntax and compile-time errors.
 *
 * Strictly follows "say nothing rather than guess": every check avoids false
 * positives on dynamic Python patterns, `__init__.py` re-exports, `_` discards,
 * and inline `# openpython-ignore` / `# noqa` comments.
 */
import { walk, type ClassDef, type DictExpr, type Expr, type FunctionDef, type Node, type Span, type Stmt } from './ast';
import type { Doc, LocalBinding, Service } from './service';

export type ProblemCode =
  | 'unused-import'
  | 'unused-variable'
  | 'unreachable'
  | 'duplicate-key'
  | 'deprecated'
  | 'too-few-arguments'
  | 'too-many-arguments'
  | 'mutable-default';

export type Severity = 'error' | 'warning' | 'information' | 'hint';

export interface Problem extends Span {
  code: ProblemCode;
  message: string;
  severity: Severity;
  tag?: 'unnecessary' | 'deprecated';
}

function buildLineLookup(src: string): (offset: number) => number {
  const starts = [0];
  for (let i = src.indexOf('\n'); i >= 0; i = src.indexOf('\n', i + 1)) {
    starts.push(i + 1);
  }
  return (offset: number): number => {
    let low = 0;
    let high = starts.length - 1;
    while (low < high) {
      const mid = (low + high + 1) >> 1;
      if (starts[mid] <= offset) {
        low = mid;
      } else {
        high = mid - 1;
      }
    }
    return low;
  };
}

/** Collects line numbers (0-based) silenced by `# openpython-ignore` or `# noqa`. */
function silencedLines(doc: Doc, lineAt: (offset: number) => number): Map<number, Set<string> | 'all'> {
  const map = new Map<number, Set<string> | 'all'>();
  for (const c of doc.comments) {
    const m = /^#\s*(?:openpython-ignore(?:-next-line)?|noqa)\b(?:\s*:\s*([\w-]+(?:\s*,\s*[\w-]+)*))?/i.exec(c.text);
    if (!m) {
      continue;
    }
    const targetLine = lineAt(c.start) + (/ignore-next-line/i.test(c.text) ? 1 : 0);
    const existing = map.get(targetLine);
    if (existing === 'all') {
      continue;
    }
    if (m[1]) {
      const codes = existing ?? new Set<string>();
      for (const s of m[1].split(',')) {
        const trimmed = s.trim().toLowerCase();
        if (trimmed) codes.add(trimmed);
      }
      map.set(targetLine, codes);
    } else {
      map.set(targetLine, 'all');
    }
  }
  return map;
}

function checkUnreachable(rootStmts: readonly Stmt[], out: Problem[]): void {
  const stack: (readonly Stmt[])[] = [rootStmts];
  while (stack.length > 0) {
    const stmts = stack.pop()!;
    let terminated = false;
    for (const stmt of stmts) {
      if (terminated) {
        out.push({
          code: 'unreachable',
          message: 'Unreachable code',
          severity: 'hint',
          tag: 'unnecessary',
          start: stmt.start,
          end: stmt.end,
        });
        // Report once per contiguous unreachable tail to avoid noisy cascades.
        break;
      }
      if (stmt.kind === 'Return' || stmt.kind === 'Raise' || stmt.kind === 'Break' || stmt.kind === 'Continue') {
        terminated = true;
      } else if (stmt.kind === 'FunctionDef' || stmt.kind === 'ClassDef' || stmt.kind === 'With') {
        if (stmt.body.length > 0) stack.push(stmt.body);
      } else if (stmt.kind === 'If' || stmt.kind === 'For' || stmt.kind === 'While') {
        if (stmt.orelse.length > 0) stack.push(stmt.orelse);
        if (stmt.body.length > 0) stack.push(stmt.body);
      } else if (stmt.kind === 'Try') {
        if (stmt.finalbody.length > 0) stack.push(stmt.finalbody);
        if (stmt.orelse.length > 0) stack.push(stmt.orelse);
        for (let i = stmt.handlers.length - 1; i >= 0; i--) {
          if (stmt.handlers[i].body.length > 0) stack.push(stmt.handlers[i].body);
        }
        if (stmt.body.length > 0) stack.push(stmt.body);
      } else if (stmt.kind === 'Match') {
        for (let i = stmt.cases.length - 1; i >= 0; i--) {
          if (stmt.cases[i].body.length > 0) stack.push(stmt.cases[i].body);
        }
      }
    }
  }
}

function literalKeyOf(expr: Expr): string | undefined {
  if (expr.kind !== 'Literal' || expr.parts) {
    return undefined;
  }
  if (expr.type === 'int') {
    const cleaned = expr.raw.replace(/_/g, '');
    try {
      return `num:${BigInt(cleaned).toString()}`;
    } catch {
      const n = Number(cleaned);
      return Number.isNaN(n) ? undefined : `num:${n}`;
    }
  }
  if (expr.type === 'bool') {
    // In Python, True == 1 and False == 0 as dict keys.
    return expr.raw === 'True' ? 'num:1' : 'num:0';
  }
  if (expr.type === 'none') {
    return 'none';
  }
  if (expr.type === 'str') {
    const q = expr.raw.search(/['"]/);
    if (q < 0) return undefined;
    const prefix = expr.raw.slice(0, q).toLowerCase();
    // PEP 750 template strings (`t"..."`) are Template instances (identity-compared), not str.
    if (prefix.includes('t')) return undefined;
    const isRaw = prefix.includes('r');
    const quote = expr.raw[q];
    const triple = expr.raw[q + 1] === quote && expr.raw[q + 2] === quote;
    const delimLen = triple ? 3 : 1;
    const endPos = expr.raw.length - delimLen;
    // Skip implicitly concatenated string literals (`"a" "b"`), where the first quote closes early.
    for (let i = q + delimLen; i < endPos; i++) {
      if (expr.raw[i] === '\\') {
        i++;
        continue;
      }
      if (expr.raw[i] === quote && (!triple || (expr.raw[i + 1] === quote && expr.raw[i + 2] === quote))) {
        return undefined;
      }
    }
    const rawInner = expr.raw.slice(q + delimLen, endPos);
    const inner = prefix.includes('f') ? rawInner.replace(/\{\{/g, '{').replace(/\}\}/g, '}') : rawInner;
    return `${isRaw && inner.includes('\\') ? 'rstr' : 'str'}:${inner}`;
  }
  return undefined;
}

function checkDuplicateDictKeys(dict: DictExpr, out: Problem[]): void {
  const seen = new Set<string>();
  for (const item of dict.items) {
    if (!item.key) {
      continue;
    }
    const key = literalKeyOf(item.key);
    if (key === undefined) {
      continue;
    }
    if (seen.has(key)) {
      out.push({
        code: 'duplicate-key',
        message: 'Duplicate dictionary key',
        severity: 'warning',
        start: item.key.start,
        end: item.key.end,
      });
    } else {
      seen.add(key);
    }
  }
}

function collectNestedReads(root: FunctionDef | ClassDef, cache: Map<Node, Set<string>>): Set<string> {
  const cached = cache.get(root);
  if (cached) {
    return cached;
  }
  const names = new Set<string>();
  walk(root, (inner) => {
    if (inner !== root && (inner.kind === 'FunctionDef' || inner.kind === 'ClassDef')) {
      for (const n of collectNestedReads(inner, cache)) {
        names.add(n);
      }
      return false;
    }
    if (inner.kind === 'Name') {
      names.add(inner.name);
    }
  });
  cache.set(root, names);
  return names;
}

function checkUnusedLocals(fn: FunctionDef, out: Problem[], nestedReadsCache: Map<Node, Set<string>>): void {
  const assigned = new Map<string, { start: number; end: number; scalarOnly: boolean }>();
  const read = new Set<string>();
  const params = new Set(fn.params.map((p) => p.name.name).filter(Boolean));
  let dynamicScope = false;

  const markReads = (node: Expr): void => {
    walk(node, (n) => {
      if (n.kind === 'Name') {
        read.add(n.name);
        if (n.name === 'locals' || n.name === 'eval' || n.name === 'exec' || n.name === 'vars') {
          dynamicScope = true;
        }
      }
    });
  };

  walk(fn, (node) => {
    if (node !== fn && (node.kind === 'FunctionDef' || node.kind === 'ClassDef')) {
      // Inner functions/classes may capture outer locals (memoized so nested bodies are walked once).
      for (const name of collectNestedReads(node, nestedReadsCache)) {
        read.add(name);
      }
      return false;
    }
    if (node.kind === 'Assign') {
      markReads(node.value);
      const isScalar = node.value.kind === 'Literal' && !node.value.parts;
      if (node.targets.length === 1 && node.targets[0].kind === 'Name') {
        const name = node.targets[0].name;
        if (!params.has(name) && !name.startsWith('_')) {
          const prev = assigned.get(name);
          assigned.set(name, {
            start: prev?.start ?? node.targets[0].start,
            end: prev?.end ?? node.targets[0].end,
            scalarOnly: prev ? prev.scalarOnly && isScalar : isScalar,
          });
        }
      } else {
        // Unpacking or attribute/subscript targets: mark any nested expressions as reads.
        for (const t of node.targets) {
          if (t.kind !== 'Name') {
            markReads(t);
          }
        }
      }
      return false;
    }
    if (node.kind === 'Global' || node.kind === 'Nonlocal') {
      for (const id of node.names) {
        read.add(id.name);
      }
      return false;
    }
    if (node.kind === 'AnnAssign') {
      markReads(node.annotation);
      if (node.value) {
        markReads(node.value);
      }
      if (node.target.kind === 'Name' && node.value) {
        const name = node.target.name;
        const isScalar = node.value.kind === 'Literal' && !node.value.parts;
        if (!params.has(name) && !name.startsWith('_')) {
          const prev = assigned.get(name);
          assigned.set(name, {
            start: prev?.start ?? node.target.start,
            end: prev?.end ?? node.target.end,
            scalarOnly: prev ? prev.scalarOnly && isScalar : isScalar,
          });
        }
      } else if (node.target.kind !== 'Name') {
        markReads(node.target);
      }
      return false;
    }
    if (node.kind === 'AugAssign') {
      markReads(node.target);
      markReads(node.value);
      return false;
    }
    if (node.kind === 'Name') {
      read.add(node.name);
      if (node.name === 'locals' || node.name === 'eval' || node.name === 'exec' || node.name === 'vars') {
        dynamicScope = true;
      }
    }
  });

  if (dynamicScope) {
    return;
  }

  for (const [name, info] of assigned) {
    if (info.scalarOnly && !read.has(name)) {
      out.push({
        code: 'unused-variable',
        message: `Local variable '${name}' is assigned to but never used`,
        severity: 'hint',
        tag: 'unnecessary',
        start: info.start,
        end: info.end,
      });
    }
  }
}

export function check(doc: Doc, service: Service): Problem[] {
  if (doc.errors.length > 0 || doc.tooDeep || doc.info.isStub) {
    return [];
  }

  const out: Problem[] = [];

  // 1. Unreachable statements.
  checkUnreachable(doc.module.body, out);

  // 2. Collect all referenced identifiers across the module (including type annotations, forward-ref strings & f-string parts).
  const usedNames = new Set<string>(doc.info.exports ?? []);
  const addStringAnnotationNames = (expr: Expr | undefined): void => {
    if (!expr) return;
    walk(expr, (n) => {
      if (n.kind === 'Literal' && n.type === 'str' && !n.parts) {
        const matches = n.raw.match(/[A-Za-z_]\w*/g);
        if (matches) {
          for (const id of matches) usedNames.add(id);
        }
      }
    });
  };
  const localsCache = new Map<FunctionDef, Map<string, LocalBinding>>();
  const nestedReadsCache = new Map<Node, Set<string>>();
  walk(doc.module, (node, ancestors) => {
    if (node.kind === 'Alias' && node.asname && node.name.length === 1 && node.asname.name === node.name[0].name) {
      // PEP 484 explicit re-export (`from foo import bar as bar` or `import x as x`).
      usedNames.add(node.asname.name);
      return;
    }
    if (node.kind === 'AnnAssign') {
      addStringAnnotationNames(node.annotation);
    } else if (node.kind === 'TypeAlias') {
      addStringAnnotationNames(node.value);
    }
    if (node.kind === 'Name') {
      usedNames.add(node.name);
      if (service.hasDeprecatedName(node.name)) {
        const res = service.resolveNode(doc, node, ancestors, localsCache);
        if (res?.syms[0]?.deprecated && res.syms[0].uri !== doc.uri) {
          out.push({
            code: 'deprecated',
            message: `'${res.syms[0].name}' is deprecated`,
            severity: 'hint',
            tag: 'deprecated',
            start: node.start,
            end: node.end,
          });
        }
      }
    } else if (node.kind === 'Attribute' && node.name.name) {
      if (service.hasDeprecatedName(node.name.name)) {
        const res = service.resolveNode(doc, node, ancestors, localsCache);
        if (res?.syms[0]?.deprecated && res.syms[0].uri !== doc.uri) {
          out.push({
            code: 'deprecated',
            message: `'${res.syms[0].name}' is deprecated`,
            severity: 'hint',
            tag: 'deprecated',
            start: node.name.start,
            end: node.name.end,
          });
        }
      }
    } else if (node.kind === 'Dict') {
      checkDuplicateDictKeys(node, out);
    } else if (node.kind === 'FunctionDef') {
      addStringAnnotationNames(node.returns);
      for (const p of node.params) {
        addStringAnnotationNames(p.annotation);
      }
      checkUnusedLocals(node, out, nestedReadsCache);
      // Flag mutable literal defaults (`def f(x=[], y={}):`), a classic Python pitfall.
      for (const p of node.params) {
        if (p.default && (p.default.kind === 'List' || p.default.kind === 'Dict' || p.default.kind === 'Set')) {
          out.push({
            code: 'mutable-default',
            message: `Mutable default value for parameter '${p.name.name}'; use None and initialize inside the function`,
            severity: 'warning',
            start: p.default.start,
            end: p.default.end,
          });
        }
      }
    } else if (node.kind === 'Call' && !node.args.some((a) => a.star)) {
      // Conservative arity check on statically resolved, undecorated, single-definition direct function calls.
      if (node.callee.kind === 'Name') {
        const res = service.resolveNode(doc, node.callee, ancestors, localsCache);
        const sym = res?.syms.length === 1 ? res.syms[0] : undefined;
        if (
          sym &&
          sym.kind === 'function' &&
          !sym.isDecorated &&
          !sym.isFixture &&
          !sym.isRedefined &&
          sym.params &&
          !sym.params.some((p) => p.star) &&
          !sym.uri.endsWith('.pyi')
        ) {
          const required = sym.params.filter((p) => !p.default).length;
          const max = sym.params.length;
          const given = node.args.length;
          if (given < required) {
            out.push({
              code: 'too-few-arguments',
              message: `'${sym.name}()' missing ${required - given} required argument(s)`,
              severity: 'error',
              start: node.callee.start,
              end: node.callee.end,
            });
          } else if (given > max) {
            out.push({
              code: 'too-many-arguments',
              message: `'${sym.name}()' takes at most ${max} argument(s) but ${given} were given`,
              severity: 'error',
              start: node.callee.start,
              end: node.callee.end,
            });
          }
        }
      }
    }
  });

  // 3. Unused imports (skip `__init__.py` where imports are commonly re-exports).
  const isInit = /\/__init__\.py$/i.test(doc.uri);
  if (!isInit) {
    for (const imp of doc.info.imports) {
      if (imp.star || imp.module === '__future__' || imp.local.startsWith('_')) {
        continue;
      }
      if (!usedNames.has(imp.local)) {
        out.push({
          code: 'unused-import',
          message: `'${imp.local}' is imported but unused`,
          severity: 'warning',
          tag: 'unnecessary',
          start: imp.start,
          end: imp.end,
        });
      }
    }
  }

  // Filter out silenced lines (`# openpython-ignore`, `# noqa`).
  if (out.length === 0 || doc.comments.length === 0) {
    return out;
  }
  const lineAt = buildLineLookup(doc.src);
  const silenced = silencedLines(doc, lineAt);
  if (silenced.size === 0) {
    return out;
  }
  return out.filter((p) => {
    const rule = silenced.get(lineAt(p.start));
    if (!rule) {
      return true;
    }
    return rule !== 'all' && !rule.has(p.code);
  });
}
