/**
 * Core language intelligence service (zero `vscode` imports).
 *
 * Provides document parsing, type inference & narrowing, name resolution,
 * Visual Studio Quick Info-style hovers, completion, signature help,
 * and reference finding.
 */
import { pathAt, walk, type Attribute, type Call, type ClassDef, type Expr, type FunctionDef, type Module, type Node, type Span, type Stmt, type SyntaxError } from './ast';
import type { DocNotes } from './docstrings';
import type { Index } from './index';
import { KEYWORDS, type Comment, type Token } from './lexer';
import { parse } from './parser';
import { analyze, type FileInfo, type ParamInfo, type Sym, type SymKind } from './symbols';

export interface Doc {
  uri: string;
  src: string;
  module: Module;
  tokens: Token[];
  comments: Comment[];
  errors: SyntaxError[];
  info: FileInfo;
  tooDeep?: boolean;
}

export function openDoc(uri: string, src: string, moduleName = '', isStub = false): Doc {
  const parsed = parse(src);
  const info = analyze(uri, moduleName, parsed.module, src, isStub);
  return {
    uri,
    src,
    module: parsed.module,
    tokens: parsed.tokens,
    comments: parsed.comments,
    errors: parsed.errors,
    info,
    tooDeep: parsed.tooDeep,
  };
}

export interface LocalBinding {
  name: string;
  type?: string;
  start: number;
  end: number;
  isParam?: boolean;
}

export interface Resolved {
  syms: Sym[];
  local?: LocalBinding;
  moduleName?: string;
  receiverType?: string;
}

export interface HoverInfo {
  signature: string;
  summary?: string;
  notes?: DocNotes;
  deprecated?: boolean;
  sym?: Sym;
  range: Span;
}

/** Splits `s` on `sep` only at bracket depth 0 (`[...]`, `(...)`). */
function splitTopLevel(s: string, sep: string): string[] {
  const parts: string[] = [];
  let depth = 0;
  let start = 0;
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (ch === '[' || ch === '(') {
      depth++;
    } else if (ch === ']' || ch === ')') {
      depth = Math.max(0, depth - 1);
    } else if (ch === sep && depth === 0) {
      parts.push(s.slice(start, i));
      start = i + 1;
    }
  }
  parts.push(s.slice(start));
  return parts;
}

/** Splits `name[args]` only when the trailing `]` matches the first `[`. */
function matchGeneric(s: string): { head: string; inner: string } | undefined {
  const open = s.indexOf('[');
  if (open < 0 || !s.endsWith(']')) {
    return undefined;
  }
  let depth = 0;
  for (let i = open; i < s.length; i++) {
    if (s[i] === '[') depth++;
    else if (s[i] === ']') {
      depth--;
      if (depth === 0) {
        if (i !== s.length - 1) return undefined;
        return { head: s.slice(0, open).trim(), inner: s.slice(open + 1, -1) };
      }
    }
  }
  return undefined;
}

/**
 * Unwraps common type wrappers (`Optional[T]`, `Union[T, None]`, `Annotated[T, ...]`,
 * `Final[T]`, `ClassVar[T]`) and skips `None` in unions (`None | T`) to find the primary class name.
 */
export function unwrapTypeName(raw: string): string {
  let s = raw.trim();
  for (let depth = 0; depth < 6; depth++) {
    const unionParts = splitTopLevel(s, '|').map((p) => p.trim()).filter((p) => p && p !== 'None');
    if (unionParts.length > 0 && unionParts[0] !== s) {
      s = unionParts[0];
      continue;
    }
    const gen = matchGeneric(s);
    if (gen && /^(?:typing\.)?(?:Optional|Union|Annotated|Final|ClassVar)$/.test(gen.head)) {
      const args = splitTopLevel(gen.inner, ',').map((p) => p.trim()).filter((p) => p && p !== 'None');
      if (args.length > 0) {
        s = args[0];
        continue;
      }
    }
    break;
  }
  const bracket = s.indexOf('[');
  return (bracket >= 0 ? s.slice(0, bracket) : s).trim();
}

/** Strips `None` from `Optional[T]`, `Union[T, None]`, and `T | None` while preserving generic arguments. */
function stripNoneType(raw: string): string {
  let s = raw.trim();
  for (let depth = 0; depth < 6; depth++) {
    const unionParts = splitTopLevel(s, '|').map((p) => p.trim()).filter((p) => p && p !== 'None');
    if (unionParts.length > 0) {
      const joined = unionParts.join(' | ');
      if (joined !== s) {
        s = joined;
        continue;
      }
    }
    const gen = matchGeneric(s);
    if (gen && /^(?:typing\.)?(?:Optional|Union)$/.test(gen.head)) {
      const args = splitTopLevel(gen.inner, ',').map((p) => p.trim()).filter((p) => p && p !== 'None');
      if (args.length > 0) {
        s = args.join(' | ');
        continue;
      }
    }
    break;
  }
  return s;
}

/** Returns true if every control-flow path through `stmts` terminates via `return` or `raise`. */
function definitelyTerminates(stmts: readonly Stmt[]): boolean {
  for (const s of stmts) {
    if (s.kind === 'Return' || s.kind === 'Raise') {
      return true;
    }
    if (s.kind === 'If') {
      let cur: Stmt | undefined = s;
      let allTerminate = true;
      while (cur?.kind === 'If') {
        if (!definitelyTerminates(cur.body)) {
          allTerminate = false;
          break;
        }
        if (cur.orelse.length === 1 && cur.orelse[0].kind === 'If') {
          cur = cur.orelse[0];
        } else {
          if (!definitelyTerminates(cur.orelse)) {
            allTerminate = false;
          }
          break;
        }
      }
      if (allTerminate) {
        return true;
      }
    } else if (s.kind === 'Try') {
      if (definitelyTerminates(s.finalbody)) {
        return true;
      }
      const bodyDone = definitelyTerminates(s.body) || definitelyTerminates(s.orelse);
      if (bodyDone && s.handlers.every((h) => definitelyTerminates(h.body))) {
        return true;
      }
    } else if (s.kind === 'With') {
      if (definitelyTerminates(s.body)) {
        return true;
      }
    }
  }
  return false;
}

/** Shortens module-qualified class names inside a type string without breaking generics. */
function shortenType(raw: string): string {
  return raw.replace(/\b(?:[a-z_]\w*\.)+([A-Za-z_]\w*)/g, '$1');
}

/** Extracts element/value type argument from generic container types like `list[T]` or `dict[K, V]`. */
function containerElementType(rawType: string | undefined, forSubscript: boolean): string | undefined {
  if (!rawType) return undefined;
  const parts = splitTopLevel(rawType.trim(), '|').map((p) => p.trim()).filter((p) => p && p !== 'None');
  const s = parts[0] ?? rawType.trim();
  const gen = matchGeneric(s);
  if (!gen) return undefined;
  const headMatch = /^(?:typing\.|collections\.abc\.)?(list|List|set|Set|frozenset|FrozenSet|tuple|Tuple|Sequence|MutableSequence|Iterable|Iterator|Collection|dict|Dict|Mapping|MutableMapping)$/.exec(gen.head);
  if (!headMatch) return undefined;
  const base = headMatch[1].toLowerCase();
  const args = splitTopLevel(gen.inner, ',').map((a) => a.trim()).filter(Boolean);
  if (args.length === 0) return undefined;
  if (base === 'dict' || base === 'mapping' || base === 'mutablemapping') {
    return forSubscript ? args[1] : args[0];
  }
  return args[0];
}

export interface CompletionItemInfo {
  label: string;
  kind: SymKind | 'keyword';
  detail?: string;
  sym?: Sym;
  insertText?: string;
  deprecated?: boolean;
  /** Optional auto-import edit applied when the item is accepted. */
  autoImport?: { module: string; name: string };
}

export interface SignatureHelpInfo {
  label: string;
  params: { label: string; doc?: string }[];
  activeParam: number;
  summary?: string;
}

export const TOKEN_TYPES = [
  'namespace',
  'class',
  'typeParameter',
  'function',
  'method',
  'property',
  'parameter',
  'variable',
  'decorator',
] as const;

export const TOKEN_MODIFIERS = [
  'declaration',
  'readonly',
  'static',
  'deprecated',
  'async',
  'defaultLibrary',
] as const;

export interface SemanticTokenInfo {
  start: number;
  length: number;
  type: typeof TOKEN_TYPES[number];
  modifiers: (typeof TOKEN_MODIFIERS[number])[];
}

export interface InlayHintInfo {
  offset: number;
  label: string;
  kind: 'parameter' | 'type';
  paddingLeft?: boolean;
  paddingRight?: boolean;
  /** Optional double-click text edit to materialize the hint into source code. */
  edit?: { start: number; end: number; text: string };
}

export interface InlayHintOptions {
  parameterNames: 'none' | 'literals' | 'all';
  variableTypes: boolean;
  returnTypes: boolean;
}

export interface HighlightInfo {
  start: number;
  end: number;
  write: boolean;
}

export interface CallSiteInfo {
  caller?: Sym;
  callee: Sym;
  span: Span;
}

export function formatParams(params: readonly ParamInfo[] | undefined, dropFirst = false): string {
  if (!params || params.length === 0) {
    return '';
  }
  const list = dropFirst ? params.slice(1) : params;
  const parts: string[] = [];
  let addedPosOnly = false;
  let addedKwOnly = false;
  for (let i = 0; i < list.length; i++) {
    const p = list[i];
    if (p.kwOnly && !addedKwOnly && !p.star) {
      parts.push('*');
      addedKwOnly = true;
    }
    let text = `${p.star ?? ''}${p.name}`;
    if (p.type) {
      text += `: ${p.type}`;
    }
    if (p.default) {
      text += ` = ${p.default}`;
    }
    parts.push(text);
    if (p.posOnly && !list[i + 1]?.posOnly && !addedPosOnly) {
      parts.push('/');
      addedPosOnly = true;
    }
    if (p.star === '*') {
      addedKwOnly = true;
    }
  }
  return parts.join(', ');
}

export function formatSignature(sym: Sym): string {
  switch (sym.kind) {
    case 'class': {
      const tp = sym.typeParams?.length ? `[${sym.typeParams.join(', ')}]` : '';
      const bases = sym.bases?.length ? `(${sym.bases.join(', ')})` : '';
      return `class ${sym.name}${tp}${bases}`;
    }
    case 'function':
    case 'method': {
      const prefix = sym.isAsync ? 'async def' : 'def';
      const tp = sym.typeParams?.length ? `[${sym.typeParams.join(', ')}]` : '';
      const owner = sym.container ? `${sym.container.split('.').pop()}.` : '';
      const params = formatParams(sym.params);
      const ret = sym.type ? ` -> ${sym.type}` : '';
      return `${prefix} ${owner}${sym.name}${tp}(${params})${ret}`;
    }
    case 'property': {
      const owner = sym.container ? `${sym.container.split('.').pop()}.` : '';
      return `(property) ${owner}${sym.name}${sym.type ? `: ${sym.type}` : ''}`;
    }
    case 'typeAlias': {
      const tp = sym.typeParams?.length ? `[${sym.typeParams.join(', ')}]` : '';
      return `type ${sym.name}${tp} = ${sym.value ?? '...'}`;
    }
    case 'constant':
    case 'variable': {
      const tag = sym.kind === 'constant' ? '(constant)' : '(variable)';
      return `${tag} ${sym.name}${sym.type ? `: ${sym.type}` : ''}${sym.value ? ` = ${sym.value}` : ''}`;
    }
    case 'module':
      return `(module) ${sym.fqn}`;
  }
}

/** Official Python 3 documentation URL for a stdlib stub symbol. */
export function docsPage(sym: Sym): string | undefined {
  const mod = sym.fqn.split('.')[0];
  if (!mod) return undefined;
  if (mod === 'builtins') {
    const anchor = sym.kind === 'function' ? sym.name : sym.container ? sym.fqn.replace(/^builtins\./, '') : sym.name;
    return `https://docs.python.org/3/library/functions.html#${anchor}`;
  }
  return `https://docs.python.org/3/library/${mod}.html#${sym.fqn}`;
}

export class Service {
  constructor(private readonly index: Index) {}

  hasDeprecatedName(name: string): boolean {
    return this.index.hasDeprecatedName(name);
  }

  /** Enclosing function chain (outer-to-inner) and nearest class along an AST path. */
  private enclosing(path: readonly Node[]): { fn?: FunctionDef; fns: FunctionDef[]; cls?: ClassDef } {
    const fns: FunctionDef[] = [];
    let cls: ClassDef | undefined;
    for (let i = 0; i < path.length; i++) {
      const n = path[i];
      if (n.kind === 'FunctionDef') {
        fns.push(n);
      } else if (n.kind === 'ClassDef') {
        cls = n;
      }
    }
    return { fn: fns[fns.length - 1], fns, cls };
  }

  private isInFunctionHeader(fn: FunctionDef, next: Node | undefined, afterNext: Node | undefined): boolean {
    if (!next) return false;
    if (next.kind === 'Decorator' || next.kind === 'TypeParam' || next === fn.returns) return true;
    if (next.kind === 'Param') return afterNext !== next.name;
    return false;
  }

  /** Computes and caches full-function locals once per `FunctionDef`, overlaying path-local lambda/comprehension scopes. */
  private cachedLocals(
    doc: Doc,
    path: readonly Node[],
    cache: Map<Node, Map<string, LocalBinding>>,
  ): { fn?: FunctionDef; cls?: ClassDef; locals?: Map<string, LocalBinding> } {
    let fn: FunctionDef | undefined;
    let cls: ClassDef | undefined;
    for (let i = 0; i < path.length; i++) {
      const n = path[i];
      if (n.kind === 'ClassDef') {
        cls = n;
      } else if (n.kind === 'FunctionDef' && !this.isInFunctionHeader(n, path[i + 1], path[i + 2])) {
        fn = n;
      }
    }
    let base: Map<string, LocalBinding> | undefined;
    if (fn) {
      base = cache.get(fn);
      if (!base) {
        base = this.functionChainLocals(doc, path, fn.end, cache);
        cache.set(fn, base);
      }
    }
    let exprScopeIdx = -1;
    for (let i = path.length - 1; i >= 0; i--) {
      if (path[i].kind === 'Lambda' || path[i].kind === 'Comprehension') {
        exprScopeIdx = i;
        break;
      }
    }
    if (exprScopeIdx < 0) {
      return { fn, cls, locals: base };
    }
    const exprScope = path[exprScopeIdx];
    const nextNode = path[exprScopeIdx + 1];
    // Choose a scope-exact cache key so CompClause `iter`/`ifs` and Lambda defaults do not re-copy `base` per node.
    let cacheKey: Node | undefined;
    if (exprScope.kind === 'Lambda') {
      cacheKey = nextNode === exprScope.body ? exprScope : nextNode;
    } else if (exprScope.kind === 'Comprehension') {
      if (nextNode?.kind === 'CompClause') {
        cacheKey = path[exprScopeIdx + 2] === nextNode.iter ? nextNode.iter : nextNode;
      } else if (nextNode !== undefined) {
        cacheKey = exprScope;
      }
    }
    if (cacheKey) {
      const hit = cache.get(cacheKey);
      if (hit) {
        return { fn, cls, locals: hit };
      }
    }
    const overlaid = new Map<string, LocalBinding>(base);
    this.overlayPathExprScopes(doc, path, overlaid);
    if (cacheKey) {
      cache.set(cacheKey, overlaid);
    }
    return { fn, cls, locals: overlaid };
  }

  /** Collects locals across enclosing functions on `path`, binding each method to its immediate enclosing `ClassDef`. */
  private functionChainLocals(
    doc: Doc,
    path: readonly Node[],
    offset: number,
    cache?: Map<Node, Map<string, LocalBinding>>,
  ): Map<string, LocalBinding> {
    let locals = new Map<string, LocalBinding>();
    const fnEntries: { fn: FunctionDef; cls?: ClassDef }[] = [];
    let activeCls: ClassDef | undefined;
    for (let i = 0; i < path.length; i++) {
      const n = path[i];
      if (n.kind === 'ClassDef') {
        activeCls = n;
      } else if (n.kind === 'FunctionDef') {
        if (!this.isInFunctionHeader(n, path[i + 1], path[i + 2])) {
          fnEntries.push({ fn: n, cls: activeCls });
        }
        activeCls = undefined;
      }
    }
    for (let fi = 0; fi < fnEntries.length; fi++) {
      const { fn, cls } = fnEntries[fi];
      const isInnermost = fi === fnEntries.length - 1;
      const limit = isInnermost ? offset : fn.end;
      if (cache && limit === fn.end) {
        const cached = cache.get(fn);
        if (cached) {
          locals = new Map<string, LocalBinding>(cached);
          continue;
        }
      }
      const scoped = this.localsIn(doc, fn, cls, limit, locals);
      if (cache && limit === fn.end) {
        cache.set(fn, scoped);
      }
      locals = isInnermost ? scoped : new Map<string, LocalBinding>(scoped);
    }
    return locals;
  }

  /** Overlays `Lambda` parameters and `Comprehension` loop targets along `path` into `locals`. */
  private overlayPathExprScopes(doc: Doc, path: readonly Node[], locals: Map<string, LocalBinding>): void {
    for (let i = 0; i < path.length; i++) {
      const n = path[i];
      const next = path[i + 1];
      if (n.kind === 'Lambda') {
        // Parameter defaults evaluate in the enclosing scope; only bind params inside `n.body`.
        if (next && next !== n.body) {
          continue;
        }
        for (const p of n.params) {
          if (p.name.name) {
            locals.set(p.name.name, { name: p.name.name, start: p.name.start, end: p.name.end, isParam: true });
          }
        }
      } else if (n.kind === 'Comprehension') {
        const addCompTarget = (target: Expr, elemType?: string): void => {
          if (target.kind === 'Name') {
            locals.set(target.name, { name: target.name, type: elemType, start: target.start, end: target.end });
          } else if (target.kind === 'Tuple' || target.kind === 'List') {
            target.items.forEach((it) => addCompTarget(it));
          } else if (target.kind === 'Starred') {
            addCompTarget(target.value);
          }
        };
        const nextClauseIdx = next?.kind === 'CompClause' ? n.clauses.indexOf(next) : -1;
        const inClauseIter = nextClauseIdx >= 0 && path[i + 2] === n.clauses[nextClauseIdx].iter;
        for (let ci = 0; ci < n.clauses.length; ci++) {
          if (inClauseIter && ci >= nextClauseIdx) {
            break;
          }
          const cl = n.clauses[ci];
          const iterType = this.inferExprType(doc, cl.iter, path, locals);
          addCompTarget(cl.target, containerElementType(iterType, false));
        }
      }
    }
  }

  /** Collects locals across enclosing functions (for closures) plus lambda/comprehension targets on `path`. */
  private localsForPath(
    doc: Doc,
    _fns: readonly FunctionDef[],
    _cls: ClassDef | undefined,
    path: readonly Node[],
    offset: number,
  ): Map<string, LocalBinding> {
    const locals = this.functionChainLocals(doc, path, offset);
    this.overlayPathExprScopes(doc, path, locals);
    return locals;
  }

  /** Collects local variable bindings visible in `fn` up to `offset`. */
  private localsIn(
    doc: Doc,
    fn: FunctionDef,
    cls: ClassDef | undefined,
    offset: number,
    outerLocals?: Map<string, LocalBinding>,
  ): Map<string, LocalBinding> {
    const locals = new Map<string, LocalBinding>(outerLocals);
    const ownLocals = new Set<string>();
    for (let i = 0; i < fn.params.length; i++) {
      const p = fn.params[i];
      if (!p.name.name) {
        continue;
      }
      let type = p.annotation ? doc.src.slice(p.annotation.start, p.annotation.end).trim() : undefined;
      if (!type && i === 0 && cls && (p.name.name === 'self' || p.name.name === 'cls')) {
        type = cls.name.name;
      }
      ownLocals.add(p.name.name);
      locals.set(p.name.name, { name: p.name.name, type, start: p.name.start, end: p.name.end, isParam: true });
    }

    const bindLocal = (name: string, type: string | undefined, start: number, end: number): void => {
      const prev = locals.get(name);
      if (ownLocals.has(name) && prev) {
        if (type) {
          locals.set(name, { ...prev, type });
        }
      } else {
        ownLocals.add(name);
        locals.set(name, { name, type, start, end });
      }
    };

    const collectTarget = (target: Expr, type: string | undefined): void => {
      if (target.kind === 'Name') {
        bindLocal(target.name, type, target.start, target.end);
      } else if (target.kind === 'Starred') {
        collectTarget(target.value, undefined);
      } else if (target.kind === 'Tuple' || target.kind === 'List') {
        for (const item of target.items) {
          collectTarget(item, undefined);
        }
      }
    };

    const fnPath: Node[] = cls ? [doc.module, cls, fn] : [doc.module, fn];

    const collectWalrus = (expr: Expr): void => {
      walk(expr, (n) => {
        if (n.kind === 'Lambda' || n.kind === 'Comprehension') {
          return false;
        }
        if (n.kind === 'NamedExpr') {
          const t = this.inferExprType(doc, n.value, fnPath, locals);
          collectTarget(n.target, t);
        }
      });
    };

    const applyNarrowing = (narrowed: readonly { name: string; type: string }[], fallbackStart: number, fallbackEnd: number): void => {
      for (const n of narrowed) {
        const prev = locals.get(n.name);
        locals.set(n.name, {
          name: n.name,
          type: n.type,
          start: prev?.start ?? fallbackStart,
          end: prev?.end ?? fallbackEnd,
          isParam: prev?.isParam,
        });
      }
    };

    const branchContainsOffset = (branch: readonly Stmt[]): boolean =>
      branch.length > 0 && offset >= branch[0].start && offset <= branch[branch.length - 1].end;

    const visitStmts = (stmts: readonly Stmt[], allowAssert = true): void => {
      for (const stmt of stmts) {
        if (stmt.start > offset) {
          break;
        }
        if (stmt.kind === 'AnnAssign') {
          const ann = doc.src.slice(stmt.annotation.start, stmt.annotation.end).trim();
          collectTarget(stmt.target, ann);
          if (stmt.value) collectWalrus(stmt.value);
        } else if (stmt.kind === 'Assign') {
          collectWalrus(stmt.value);
          const inferred = this.inferExprType(doc, stmt.value, fnPath, locals);
          for (const t of stmt.targets) {
            collectTarget(t, inferred);
          }
        } else if (stmt.kind === 'ExprStmt') {
          collectWalrus(stmt.value);
        } else if (stmt.kind === 'Assert') {
          if (allowAssert) {
            applyNarrowing(this.extractNarrowings(doc, stmt.test, locals), stmt.test.start, stmt.test.end);
          }
        } else if (stmt.kind === 'For') {
          const iterType = this.inferExprType(doc, stmt.iter, fnPath, locals);
          collectTarget(stmt.target, containerElementType(iterType, false));
          visitStmts(stmt.body, allowAssert && branchContainsOffset(stmt.body));
          visitStmts(stmt.orelse, allowAssert && branchContainsOffset(stmt.orelse));
        } else if (stmt.kind === 'With') {
          for (const item of stmt.items) {
            if (item.optionalVars) {
              collectTarget(item.optionalVars, undefined);
            }
          }
          visitStmts(stmt.body, allowAssert);
        } else if (stmt.kind === 'If') {
          let cur: Stmt | undefined = stmt;
          while (cur?.kind === 'If' && cur.start <= offset) {
            collectWalrus(cur.test);
            const inBody = offset >= cur.start && offset <= cur.end && branchContainsOffset(cur.body);
            if (inBody) {
              applyNarrowing(this.extractNarrowings(doc, cur.test, locals), cur.test.start, cur.test.end);
            }
            visitStmts(cur.body, allowAssert && inBody);
            if (cur.orelse.length === 1 && cur.orelse[0].kind === 'If') {
              cur = cur.orelse[0];
            } else {
              visitStmts(cur.orelse, allowAssert && branchContainsOffset(cur.orelse));
              break;
            }
          }
        } else if (stmt.kind === 'While') {
          collectWalrus(stmt.test);
          visitStmts(stmt.body, allowAssert && branchContainsOffset(stmt.body));
          visitStmts(stmt.orelse, allowAssert && branchContainsOffset(stmt.orelse));
        } else if (stmt.kind === 'Match') {
          for (const c of stmt.cases) {
            visitStmts(c.body, allowAssert && branchContainsOffset(c.body));
          }
        } else if (stmt.kind === 'Try') {
          visitStmts(stmt.body, allowAssert && branchContainsOffset(stmt.body));
          for (const h of stmt.handlers) {
            if (h.name) {
              const t = h.type ? doc.src.slice(h.type.start, h.type.end).trim() : undefined;
              bindLocal(h.name.name, t, h.name.start, h.name.end);
            }
            visitStmts(h.body, allowAssert && branchContainsOffset(h.body));
          }
          visitStmts(stmt.orelse, allowAssert && branchContainsOffset(stmt.orelse));
          visitStmts(stmt.finalbody, allowAssert && branchContainsOffset(stmt.finalbody));
        } else if (stmt.kind === 'FunctionDef' || stmt.kind === 'ClassDef') {
          if (stmt.name.name) {
            bindLocal(stmt.name.name, undefined, stmt.name.start, stmt.name.end);
          }
        }
      }
    };

    visitStmts(fn.body);
    return locals;
  }

  private extractNarrowings(doc: Doc, test: Expr, locals: Map<string, LocalBinding>): { name: string; type: string }[] {
    if (test.kind === 'BoolOp' && test.op === 'and') {
      return test.values.flatMap((v) => this.extractNarrowings(doc, v, locals));
    }
    if (test.kind === 'Call' && test.callee.kind === 'Name' && test.callee.name === 'isinstance' && test.args.length === 2) {
      const target = test.args[0].value;
      const typeArg = test.args[1].value;
      if (target.kind === 'Name' && (typeArg.kind === 'Name' || typeArg.kind === 'Attribute')) {
        return [{ name: target.name, type: doc.src.slice(typeArg.start, typeArg.end).trim() }];
      }
    }
    if (test.kind === 'Compare' && test.ops.length === 1 && test.ops[0] === 'is not' && test.comparators.length === 1) {
      const left = test.left;
      const right = test.comparators[0];
      const nameNode = left.kind === 'Name' && right.kind === 'Literal' && right.type === 'none' ? left
        : right.kind === 'Name' && left.kind === 'Literal' && left.type === 'none' ? right : undefined;
      if (nameNode) {
        const curType = locals.get(nameNode.name)?.type;
        if (curType) {
          const unwrapped = stripNoneType(curType);
          if (unwrapped && unwrapped !== curType) {
            return [{ name: nameNode.name, type: unwrapped }];
          }
        }
      }
    }
    return [];
  }

  private pathForNode(ancestors: readonly Node[], node: Node): readonly Node[] {
    if (
      ancestors[ancestors.length - 1]?.kind === 'FunctionDef'
      || ancestors.some((n) => n.kind === 'Comprehension' || n.kind === 'Lambda')
    ) {
      return [...ancestors, node];
    }
    return ancestors;
  }

  /** Qualifies class names in a cross-module symbol's type string against its defining file. */
  private qualifySymType(doc: Doc, sym: Sym): string | undefined {
    if (!sym.type) return undefined;
    if (sym.uri === doc.uri) return sym.type;
    const defFile = this.index.files.get(sym.uri);
    if (!defFile) return sym.type;
    return sym.type.replace(/(?<![.\w])([A-Za-z_]\w*(?:\.[A-Za-z_]\w*)*)(?!\s*=)/g, (tok) => {
      if (tok === 'None' || tok === 'Any' || tok === 'Self' || tok === 'Optional' || tok === 'Union') {
        return tok;
      }
      const fqn = this.index.resolveClassName(defFile, tok);
      return fqn && !fqn.startsWith('builtins.') ? fqn : tok;
    });
  }

  /** Infers the type string (e.g. `str`, `User`, `list[int]`) of an expression. */
  inferExprType(doc: Doc, expr: Expr, path: readonly Node[], locals?: Map<string, LocalBinding>, depth = 0): string | undefined {
    if (depth > 64) {
      return undefined;
    }
    switch (expr.kind) {
      case 'Literal':
        return expr.type === 'none' ? 'None' : expr.type === 'ellipsis' ? 'Ellipsis' : expr.type;
      case 'List':
        return 'list';
      case 'Tuple':
        return 'tuple';
      case 'Dict':
        return 'dict';
      case 'Set':
        return 'set';
      case 'Comprehension':
        return expr.compKind === 'list' ? 'list' : expr.compKind === 'dict' ? 'dict' : expr.compKind === 'set' ? 'set' : undefined;
      case 'Await':
        return this.inferExprType(doc, expr.value, path, locals, depth + 1);
      case 'IfExpr':
        return this.inferExprType(doc, expr.body, path, locals, depth + 1) ?? this.inferExprType(doc, expr.orelse, path, locals, depth + 1);
      case 'BoolOp':
        return expr.values.length > 0 ? this.inferExprType(doc, expr.values[0], path, locals, depth + 1) : undefined;
      case 'Name': {
        const local = locals?.get(expr.name);
        if (local?.type) {
          return local.type;
        }
        const resolved = this.resolveName(doc, expr.name, path, locals);
        const sym = resolved?.syms[0];
        if (!sym) {
          return undefined;
        }
        if (sym.kind === 'class') {
          return sym.fqn;
        }
        return this.qualifySymType(doc, sym);
      }
      case 'Subscript': {
        const containerType = this.inferExprType(doc, expr.object, path, locals, depth + 1);
        return containerElementType(containerType, true);
      }
      case 'Call': {
        if (expr.callee.kind === 'Name' && expr.callee.name === 'super') {
          const { cls } = this.enclosing(path);
          if (cls) {
            const clsSym = doc.info.byStart.get(cls.name.start);
            if (clsSym) {
              const parent = this.index.hierarchy(clsSym.fqn)[1];
              if (parent) return parent.fqn;
            }
          }
        }
        const calleeResolved = this.resolveExpr(doc, expr.callee, path, locals, depth + 1);
        const sym = calleeResolved?.syms[0];
        if (!sym) {
          return undefined;
        }
        if (sym.kind === 'class') {
          return sym.fqn;
        }
        if (sym.type === 'Self') {
          if (calleeResolved?.receiverType) {
            return calleeResolved.receiverType;
          }
          if (expr.callee.kind === 'Attribute') {
            const recvType = this.inferExprType(doc, expr.callee.object, path, locals, depth + 1);
            if (recvType) return recvType;
          }
          if (sym.container) return sym.container;
        }
        return this.qualifySymType(doc, sym);
      }
      case 'Attribute': {
        const resolved = this.resolveAttribute(doc, expr, path, locals, depth + 1);
        const sym = resolved?.syms[0];
        if (!sym) {
          return undefined;
        }
        return sym.kind === 'class' ? sym.fqn : this.qualifySymType(doc, sym);
      }
      default:
        return undefined;
    }
  }

  /** Resolves a simple name in scope (locals -> module symbols -> imports -> builtins). */
  private resolveName(doc: Doc, name: string, path: readonly Node[], locals?: Map<string, LocalBinding>): Resolved | undefined {
    const local = locals?.get(name);
    if (local) {
      return { syms: [], local };
    }

    // Check enclosing class / module declarations.
    const { cls } = this.enclosing(path);
    if (cls && cls.name.name === name) {
      const sym = doc.info.byStart.get(cls.name.start);
      if (sym) {
        return { syms: [sym] };
      }
    }
    const modSym = doc.info.symbolsByName.get(name);
    if (modSym) {
      return { syms: [modSym] };
    }

    // Check imports.
    const imp = doc.info.importsByLocal.get(name);
    if (imp) {
      const targetMod = this.index.resolveImportModule(doc.info, imp.importedName ? imp.module : (imp.boundModule ?? imp.module), imp.level);
      if (imp.importedName) {
        const sym = this.index.moduleMember(targetMod, imp.importedName);
        if (sym) {
          return { syms: [sym] };
        }
        const subMod = targetMod ? `${targetMod}.${imp.importedName}` : imp.importedName;
        if (this.index.moduleFiles(subMod).length > 0) {
          return { syms: [], moduleName: subMod };
        }
      } else {
        return { syms: [], moduleName: targetMod };
      }
    }

    // Check star imports.
    for (const starImp of doc.info.starImports) {
      const targetMod = this.index.resolveImportModule(doc.info, starImp.module, starImp.level);
      const sym = this.index.moduleMember(targetMod, name);
      if (sym) {
        return { syms: [sym] };
      }
    }

    // Check builtins.
    const builtin = this.index.lookup(`builtins.${name}`);
    if (builtin.length > 0) {
      return { syms: [...builtin] };
    }

    return undefined;
  }

  private resolveAttribute(doc: Doc, attr: Attribute, path: readonly Node[], locals?: Map<string, LocalBinding>, depth = 0): Resolved | undefined {
    if (!attr.name.name || depth > 64) {
      return undefined;
    }
    // Check if the receiver is an imported module (reuse this result for Name/Attribute to avoid O(2^N) re-entry).
    const objResolved = this.resolveExpr(doc, attr.object, path, locals, depth + 1);
    if (objResolved?.moduleName) {
      const member = this.index.moduleMember(objResolved.moduleName, attr.name.name);
      if (member) {
        return { syms: [member] };
      }
      const subMod = `${objResolved.moduleName}.${attr.name.name}`;
      if (this.index.moduleFiles(subMod).length > 0) {
        return { syms: [], moduleName: subMod };
      }
      for (const f of this.index.moduleFiles(objResolved.moduleName)) {
        const imp = f.importsByLocal.get(attr.name.name);
        if (imp && !imp.star && !imp.importedName) {
          return { syms: [], moduleName: this.index.resolveImportModule(f, imp.boundModule ?? imp.module, imp.level) };
        }
      }
      return undefined;
    }

    // Otherwise infer receiver's class type and look up member through MRO.
    let rawType: string | undefined;
    if (attr.object.kind === 'Name' || attr.object.kind === 'Attribute') {
      if (objResolved?.local?.type) {
        rawType = objResolved.local.type;
      } else {
        const sym = objResolved?.syms[0];
        if (sym) {
          rawType = sym.kind === 'class' ? sym.fqn : this.qualifySymType(doc, sym);
        }
      }
    } else {
      rawType = this.inferExprType(doc, attr.object, path, locals, depth + 1);
    }
    if (!rawType) {
      return undefined;
    }
    const baseType = unwrapTypeName(rawType);
    const classFqn = this.index.resolveClassName(doc.info, baseType);
    // Check the current document's own class declarations first when the document is not indexed (e.g. `git:` diff snapshots).
    if (!this.index.files.has(doc.uri)) {
      const localClass = doc.info.symbolsByName.get(baseType)?.kind === 'class'
        ? doc.info.symbolsByName.get(baseType)
        : doc.info.symbols.find((s) => s.kind === 'class' && classFqn && s.fqn === classFqn);
      const localMember = localClass?.members?.find((m) => m.name === attr.name.name);
      if (localMember) {
        return { syms: [localMember], receiverType: rawType };
      }
    }
    if (!classFqn) {
      return undefined;
    }
    const member = this.index.member(classFqn, attr.name.name);
    return member ? { syms: [member], receiverType: rawType } : undefined;
  }

  private resolveExpr(doc: Doc, expr: Expr, path: readonly Node[], locals?: Map<string, LocalBinding>, depth = 0): Resolved | undefined {
    if (depth > 64) {
      return undefined;
    }
    if (expr.kind === 'Name') {
      return this.resolveName(doc, expr.name, path, locals);
    }
    if (expr.kind === 'Attribute') {
      return this.resolveAttribute(doc, expr, path, locals, depth);
    }
    return undefined;
  }

  /** Fast O(1)-locals resolution for AST walkers (`checks`, `references`). */
  resolveNode(
    doc: Doc,
    node: Node,
    ancestors: readonly Node[],
    localsCache: Map<Node, Map<string, LocalBinding>>,
  ): Resolved | undefined {
    const declared = doc.info.byStart.get(node.start);
    if (declared) {
      return { syms: [declared] };
    }
    const lookupPath = this.pathForNode(ancestors, node);
    const { fn, locals } = this.cachedLocals(doc, lookupPath, localsCache);
    if (node.kind === 'Name') {
      const local = locals?.get(node.name);
      if (local?.isParam && fn?.name.name.startsWith('test') && !local.type) {
        const fix = this.index.fixture(node.name);
        if (fix) {
          return { syms: [fix] };
        }
      }
      return this.resolveName(doc, node.name, ancestors, locals);
    }
    if (node.kind === 'Attribute') {
      return this.resolveAttribute(doc, node, ancestors, locals);
    }
    return undefined;
  }

  /** Resolves whatever symbol or local variable is at `offset`. */
  resolve(doc: Doc, offset: number): Resolved | undefined {
    return this.resolveAtPath(doc, pathAt(doc.module, offset), offset);
  }

  private resolveAtPath(doc: Doc, path: readonly Node[], offset: number): Resolved | undefined {
    const leaf = path[path.length - 1];
    if (!leaf) {
      return undefined;
    }

    // On a declaration's own name.
    const declared = doc.info.byStart.get(leaf.start);
    if (declared) {
      return { syms: [declared] };
    }

    const { fn, fns, cls } = this.enclosing(path);
    const locals = fns.length > 0 || path.some((n) => n.kind === 'Lambda' || n.kind === 'Comprehension')
      ? this.localsForPath(doc, fns, cls, path, offset)
      : undefined;

    if (leaf.kind === 'Name') {
      const local = locals?.get(leaf.name);
      if (local?.isParam && fn?.name.name.startsWith('test')) {
        const fix = this.index.fixture(leaf.name);
        if (fix && !local.type) {
          return { syms: [fix] };
        }
      }
      return this.resolveName(doc, leaf.name, path, locals);
    }
    if (leaf.kind === 'Ident') {
      const parent = path[path.length - 2];
      // Parameter declaration in `def f(x: int):`
      if (parent?.kind === 'Param' && parent.name === leaf) {
        if (fn?.name.name.startsWith('test')) {
          const fix = this.index.fixture(leaf.name);
          if (fix) {
            return { syms: [fix] };
          }
        }
        const local = locals?.get(leaf.name);
        if (local) {
          return { syms: [], local };
        }
      }
      if (parent?.kind === 'ExceptHandler' && parent.name === leaf) {
        const local = locals?.get(leaf.name);
        if (local) {
          return { syms: [], local };
        }
      }
      if ((parent?.kind === 'FunctionDef' || parent?.kind === 'ClassDef') && parent.name === leaf) {
        const ownerLocals = parent.kind === 'FunctionDef' && fns.length > 1
          ? this.localsForPath(doc, fns.slice(0, -1), cls, path.slice(0, -2), offset)
          : locals;
        const local = ownerLocals?.get(leaf.name);
        if (local && local.start === leaf.start) {
          return { syms: [], local };
        }
      }
      if (parent?.kind === 'Attribute' && parent.name === leaf) {
        return this.resolveAttribute(doc, parent, path, locals);
      }
      if (parent?.kind === 'Alias') {
        const impStmt = path[path.length - 3];
        if (impStmt?.kind === 'ImportFrom') {
          const modPath = impStmt.module.map((id) => id.name).join('.');
          const targetMod = this.index.resolveImportModule(doc.info, modPath, impStmt.level);
          const importedName = parent.name[0]?.name ?? leaf.name;
          const sym = this.index.moduleMember(targetMod, importedName);
          if (sym) {
            return { syms: [sym] };
          }
          const subMod = targetMod ? `${targetMod}.${importedName}` : importedName;
          if (this.index.moduleFiles(subMod).length > 0) {
            return { syms: [], moduleName: subMod };
          }
        }
      }
    }
    return undefined;
  }

  hover(doc: Doc, offset: number): HoverInfo | undefined {
    const path = pathAt(doc.module, offset);
    const leaf = path[path.length - 1];
    if (!leaf) {
      return undefined;
    }
    // Literal value preview.
    if (leaf.kind === 'Literal') {
      const typeLabel = leaf.type === 'none' ? 'None' : leaf.type === 'ellipsis' ? 'Ellipsis' : leaf.type;
      return {
        signature: `(literal) ${typeLabel} = ${leaf.raw.length > 80 ? `${leaf.raw.slice(0, 77)}...` : leaf.raw}`,
        range: { start: leaf.start, end: leaf.end },
      };
    }
    if (leaf.kind !== 'Name' && leaf.kind !== 'Ident') {
      return undefined;
    }
    const resolved = this.resolveAtPath(doc, path, offset);
    if (!resolved) {
      return undefined;
    }
    const sym = resolved.syms[0];
    if (sym) {
      // Fall back to overridden parent method's docstring if this method has none.
      const inherited = !sym.summary && !sym.notes && sym.kind === 'method' ? this.overriddenMethod(sym) : undefined;
      return {
        signature: formatSignature(sym),
        summary: sym.summary ?? inherited?.summary,
        notes: sym.notes ?? inherited?.notes,
        deprecated: sym.deprecated,
        sym,
        range: { start: leaf.start, end: leaf.end },
      };
    }
    if (resolved.local) {
      const tag = resolved.local.isParam ? '(parameter)' : '(variable)';
      return {
        signature: `${tag} ${resolved.local.name}${resolved.local.type ? `: ${resolved.local.type}` : ''}`,
        range: { start: leaf.start, end: leaf.end },
      };
    }
    if (resolved.moduleName) {
      const modFile = this.index.moduleFiles(resolved.moduleName)[0];
      return {
        signature: `(module) ${resolved.moduleName}`,
        summary: modFile?.summary,
        range: { start: leaf.start, end: leaf.end },
      };
    }
    return undefined;
  }

  complete(doc: Doc, offset: number): CompletionItemInfo[] {
    const path = pathAt(doc.module, offset);
    const { fns, cls } = this.enclosing(path);
    const locals = fns.length > 0 || path.some((n) => n.kind === 'Lambda' || n.kind === 'Comprehension')
      ? this.localsForPath(doc, fns, cls, path, offset)
      : undefined;

    // 0. Override method completion right after `def ` inside a class body.
    if (cls) {
      const lineBefore = doc.src.slice(doc.src.lastIndexOf('\n', offset - 1) + 1, offset);
      if (/^[ \t]+(?:async\s+)?def\s+\w*$/.test(lineBefore)) {
        const clsSym = doc.info.byStart.get(cls.name.start);
        if (clsSym) {
          const ownMethods = new Set((clsSym.members ?? []).map((m) => m.name));
          const overrides: CompletionItemInfo[] = [];
          const seenOv = new Set<string>();
          for (const base of this.index.hierarchy(clsSym.fqn).slice(1)) {
            for (const m of base.members ?? []) {
              if (m.kind === 'method' && !ownMethods.has(m.name) && !seenOv.has(m.name)) {
                seenOv.add(m.name);
                const params = formatParams(m.params);
                const ret = m.type ? ` -> ${m.type}` : '';
                const callArgs = (m.params ?? [])
                  .slice(m.isStatic ? 0 : 1)
                  .filter((p) => p.name)
                  .map((p) => (p.star ? `${p.star}${p.name}` : p.kwOnly ? `${p.name}=${p.name}` : p.name))
                  .join(', ');
                const awaitPrefix = m.isAsync ? 'await ' : '';
                overrides.push({
                  label: m.name,
                  kind: 'method',
                  detail: `override ${base.name}.${m.name}`,
                  sym: m,
                  insertText: `${m.name}(${params})${ret}:\n    return ${awaitPrefix}super().${m.name}(${callArgs})`,
                });
              }
            }
          }
          if (overrides.length > 0) {
            return overrides;
          }
        }
      }
    }

    // 1. Attribute completion right after `obj.` or `obj.pre`
    const attrNode = [...path].reverse().find((n): n is Attribute => n.kind === 'Attribute' && offset >= n.dotEnd);
    if (attrNode) {
      const objResolved = this.resolveExpr(doc, attrNode.object, path, locals);
      if (objResolved?.moduleName) {
        const modName = objResolved.moduleName;
        const items: CompletionItemInfo[] = [];
        const seen = new Set<string>();
        for (const file of this.index.moduleFiles(modName)) {
          for (const sym of file.symbols) {
            if (!seen.has(sym.name)) {
              seen.add(sym.name);
              items.push({ label: sym.name, kind: sym.kind, detail: formatSignature(sym), sym, deprecated: sym.deprecated });
            }
          }
          for (const [localName, imp] of file.importsByLocal) {
            if (seen.has(localName) || imp.star) continue;
            seen.add(localName);
            const targetMod = this.index.resolveImportModule(file, imp.importedName ? imp.module : (imp.boundModule ?? imp.module), imp.level);
            const reSym = imp.importedName ? this.index.moduleMember(targetMod, imp.importedName) : undefined;
            if (reSym) {
              items.push({ label: localName, kind: reSym.kind, detail: formatSignature(reSym), sym: reSym, deprecated: reSym.deprecated });
            } else {
              items.push({ label: localName, kind: 'module', detail: `module ${targetMod}` });
            }
          }
        }
        const prefix = `${modName}.`;
        for (const candidate of this.index.allModules()) {
          if (candidate.startsWith(prefix)) {
            const child = candidate.slice(prefix.length).split('.')[0];
            if (child && !seen.has(child)) {
              seen.add(child);
              items.push({ label: child, kind: 'module', detail: `module ${modName}.${child}` });
            }
          }
        }
        return items;
      }
      const rawType = this.inferExprType(doc, attrNode.object, path, locals);
      if (rawType) {
        const baseType = unwrapTypeName(rawType);
        const classFqn = this.index.resolveClassName(doc.info, baseType);
        const members = classFqn
          ? this.index.members(classFqn)
          : (!this.index.files.has(doc.uri) && doc.info.symbolsByName.get(baseType)?.kind === 'class'
            ? (doc.info.symbolsByName.get(baseType)?.members ?? [])
            : []);
        if (members.length > 0) {
          return members.map((m) => ({
            label: m.name,
            kind: m.kind,
            detail: formatSignature(m),
            sym: m,
            deprecated: m.deprecated,
          }));
        }
      }
      return [];
    }

    // 2. General scope completion: keyword arguments inside a call, locals, module symbols, imports, builtins, keywords.
    const items: CompletionItemInfo[] = [];
    const seen = new Set<string>();
    const add = (item: CompletionItemInfo): void => {
      if (!seen.has(item.label)) {
        seen.add(item.label);
        items.push(item);
      }
    };

    // Keyword argument completion (`param=`) when inside a call's argument list.
    const callNode = [...path].reverse().find((n): n is Call => n.kind === 'Call' && offset >= n.argsStart && (offset < n.end || doc.src[n.end - 1] !== ')'));
    if (callNode) {
      const calleeSym = this.resolveExpr(doc, callNode.callee, path, locals)?.syms[0];
      const targetSym = calleeSym?.kind === 'class'
        ? this.index.member(calleeSym.fqn, '__init__')
        : calleeSym;
      if (targetSym?.params) {
        const used = new Set(callNode.args.map((a) => a.name?.name).filter(Boolean));
        const skipFirst = calleeSym?.kind === 'class' || (targetSym.kind === 'method' && !targetSym.isStatic);
        const params = skipFirst ? targetSym.params.slice(1) : targetSym.params;
        for (const p of params) {
          if (p.name && !p.star && !p.posOnly && !used.has(p.name)) {
            add({ label: `${p.name}=`, kind: 'variable', detail: p.type ? `${p.name}: ${p.type}` : p.name });
          }
        }
      }
    }

    if (locals) {
      for (const local of locals.values()) {
        add({ label: local.name, kind: 'variable', detail: local.type });
      }
    }
    for (const sym of doc.info.symbols) {
      add({ label: sym.name, kind: sym.kind, detail: formatSignature(sym), sym, deprecated: sym.deprecated });
    }
    for (const imp of doc.info.imports) {
      if (!imp.star) {
        add({ label: imp.local, kind: 'module', detail: imp.importedName ? `${imp.module}.${imp.importedName}` : imp.module });
      }
    }
    for (const file of this.index.moduleFiles('builtins')) {
      for (const sym of file.symbols) {
        add({ label: sym.name, kind: sym.kind, detail: formatSignature(sym), sym, deprecated: sym.deprecated });
      }
    }
    for (const kw of KEYWORDS) {
      add({ label: kw, kind: 'keyword' });
    }

    // Auto-import completions from workspace modules when user has typed at least 2 prefix chars.
    const prefixMatch = /([A-Za-z_]\w*)$/.exec(doc.src.slice(Math.max(0, offset - 40), offset));
    const prefix = prefixMatch?.[1] ?? '';
    if (prefix.length >= 2) {
      for (const sym of this.index.searchSymbols(prefix, 30, true)) {
        if (sym.fqn.includes('.') && !sym.fqn.startsWith('builtins.') && !seen.has(sym.name)) {
          const mod = sym.fqn.slice(0, sym.fqn.lastIndexOf('.'));
          if (mod && mod !== doc.info.moduleName) {
            add({
              label: sym.name,
              kind: sym.kind,
              detail: `Auto-import from ${mod}`,
              sym,
              deprecated: sym.deprecated,
              autoImport: { module: mod, name: sym.name },
            });
          }
        }
      }
    }

    return items;
  }

  signatureHelp(doc: Doc, offset: number): SignatureHelpInfo | undefined {
    const path = pathAt(doc.module, offset);
    const call = [...path].reverse().find((n): n is Call => n.kind === 'Call' && offset >= n.argsStart && (offset < n.end || doc.src[n.end - 1] !== ')'));
    if (!call) {
      return undefined;
    }
    const { fns, cls } = this.enclosing(path);
    const locals = fns.length > 0 || path.some((n) => n.kind === 'Lambda' || n.kind === 'Comprehension')
      ? this.localsForPath(doc, fns, cls, path, offset)
      : undefined;
    const calleeSym = this.resolveExpr(doc, call.callee, path, locals)?.syms[0];
    if (!calleeSym) {
      return undefined;
    }
    const targetSym = calleeSym.kind === 'class'
      ? this.index.member(calleeSym.fqn, '__init__') ?? calleeSym
      : calleeSym;
    if (!targetSym.params) {
      return undefined;
    }

    const skipFirst = calleeSym.kind === 'class' || (targetSym.kind === 'method' && !targetSym.isStatic);
    const params = skipFirst ? targetSym.params.slice(1) : targetSym.params;

    // Count top-level commas between `call.argsStart` and `offset` so trailing spaces before `)` don't advance activeParam.
    let activeParam = 0;
    let depth = 0;
    let inQuote = '';
    let inTriple = false;
    const slice = doc.src.slice(call.argsStart, Math.min(offset, doc.src.length));
    for (let i = 0; i < slice.length; i++) {
      const ch = slice[i];
      if (inQuote) {
        if (ch === '\\') {
          i++;
        } else if (ch === inQuote) {
          if (inTriple) {
            if (slice[i + 1] === inQuote && slice[i + 2] === inQuote) {
              inQuote = '';
              inTriple = false;
              i += 2;
            }
          } else {
            inQuote = '';
          }
        }
        continue;
      }
      if (ch === '#') {
        const nl = slice.indexOf('\n', i);
        if (nl < 0) break;
        i = nl;
        continue;
      }
      if (ch === "'" || ch === '"') {
        inQuote = ch;
        inTriple = slice[i + 1] === ch && slice[i + 2] === ch;
        if (inTriple) i += 2;
      } else if (ch === '(' || ch === '[' || ch === '{') {
        depth++;
      } else if (ch === ')' || ch === ']' || ch === '}') {
        depth = Math.max(0, depth - 1);
      } else if (ch === ',' && depth === 0) {
        activeParam++;
      }
    }

    const formattedParams = params.map((p) => {
      let label = `${p.star ?? ''}${p.name}`;
      if (p.type) {
        label += `: ${p.type}`;
      }
      if (p.default) {
        label += ` = ${p.default}`;
      }
      return { label, doc: targetSym.notes?.params?.[p.name] };
    });

    const label = `${calleeSym.name}(${formattedParams.map((p) => p.label).join(', ')})${targetSym.type ? ` -> ${targetSym.type}` : ''}`;
    return {
      label,
      params: formattedParams,
      activeParam: Math.min(activeParam, Math.max(formattedParams.length - 1, 0)),
      summary: targetSym.summary ?? calleeSym.summary,
    };
  }

  /** Finds all reference spans in `doc` that resolve to `target`. */
  references(doc: Doc, target: Resolved): Span[] {
    const spans: Span[] = [];
    const targetSym = target.syms[0];
    const targetName = targetSym?.name ?? target.local?.name;
    if (!targetName) {
      return spans;
    }

    const localsCache = new Map<Node, Map<string, LocalBinding>>();
    const candidateNames = new Set<string>([targetName]);
    if (targetSym) {
      for (const imp of doc.info.imports) {
        if (imp.importedName === targetSym.name) {
          candidateNames.add(imp.local);
        }
      }
    }
    // Scope function-local reference searches to the enclosing FunctionDef instead of walking the entire file.
    let root: Node = doc.module;
    let baseAncestors: Node[] = [];
    if (target.local && !targetSym) {
      const declPath = pathAt(doc.module, target.local.start);
      for (let i = declPath.length - 1; i >= 0; i--) {
        const node = declPath[i];
        if (node.kind === 'FunctionDef' && node.name.start !== target.local.start) {
          root = node;
          baseAncestors = declPath.slice(0, i);
          break;
        }
      }
    }
    const visitNode = (node: Node, ancestors: readonly Node[]): void => {
      if (node.kind === 'Name' && candidateNames.has(node.name)) {
        const res = this.resolveNode(doc, node, ancestors, localsCache);
        if (targetSym && res?.syms.some((s) => s.fqn === targetSym.fqn)) {
          spans.push({ start: node.start, end: node.end });
        } else if (target.local && res?.local?.start === target.local.start) {
          spans.push({ start: node.start, end: node.end });
        }
      } else if (node.kind === 'Attribute' && node.name.name === targetName) {
        const res = this.resolveNode(doc, node, ancestors, localsCache);
        if (targetSym && res?.syms.some((s) => s.fqn === targetSym.fqn)) {
          spans.push({ start: node.name.start, end: node.name.end });
        }
      } else if ((node.kind === 'FunctionDef' || node.kind === 'ClassDef' || node.kind === 'TypeAlias') && node.name.name === targetName) {
        const decl = doc.info.byStart.get(node.name.start);
        if (targetSym && decl?.fqn === targetSym.fqn) {
          spans.push({ start: node.name.start, end: node.name.end });
        } else if (target.local && node.name.start === target.local.start) {
          spans.push({ start: node.name.start, end: node.name.end });
        }
      } else if (node.kind === 'Param' && node.name.name === targetName) {
        if (target.local && node.name.start === target.local.start) {
          spans.push({ start: node.name.start, end: node.name.end });
        }
      } else if (node.kind === 'ExceptHandler' && node.name && node.name.name === targetName) {
        if (target.local && node.name.start === target.local.start) {
          spans.push({ start: node.name.start, end: node.name.end });
        }
      } else if (node.kind === 'Alias' && targetSym && !node.star) {
        const impStmt = ancestors[ancestors.length - 1];
        if (impStmt?.kind === 'ImportFrom') {
          const imported = node.name[0];
          if (imported && imported.name === targetName) {
            const modPath = impStmt.module.map((id) => id.name).join('.');
            const targetMod = this.index.resolveImportModule(doc.info, modPath, impStmt.level);
            const sym = this.index.moduleMember(targetMod, imported.name);
            if (sym?.fqn === targetSym.fqn) {
              spans.push({ start: imported.start, end: imported.end });
            }
          }
        }
      }
    };
    walk(root, visitNode, baseAncestors.length > 0 ? [...baseAncestors] : undefined);

    return spans;
  }

  /** Finds reference spans in `doc` for multiple target symbols in a single AST pass. */
  referencesBatch(doc: Doc, syms: readonly Sym[]): Map<string, Span[]> {
    const out = new Map<string, Span[]>();
    if (syms.length === 0) {
      return out;
    }
    const targetFqns = new Set<string>();
    const symNames = new Set<string>();
    for (const s of syms) {
      targetFqns.add(s.fqn);
      symNames.add(s.name);
    }
    const candidateNames = new Set<string>(symNames);
    for (const imp of doc.info.imports) {
      if (imp.importedName && symNames.has(imp.importedName)) {
        candidateNames.add(imp.local);
      }
    }
    const pushSpan = (fqn: string, span: Span): void => {
      let list = out.get(fqn);
      if (!list) {
        list = [];
        out.set(fqn, list);
      }
      list.push(span);
    };
    const localsCache = new Map<Node, Map<string, LocalBinding>>();
    walk(doc.module, (node, ancestors) => {
      if (node.kind === 'Name' && candidateNames.has(node.name)) {
        const res = this.resolveNode(doc, node, ancestors, localsCache);
        if (res) {
          for (const s of res.syms) {
            if (targetFqns.has(s.fqn)) {
              pushSpan(s.fqn, { start: node.start, end: node.end });
            }
          }
        }
      } else if (node.kind === 'Attribute' && symNames.has(node.name.name)) {
        const res = this.resolveNode(doc, node, ancestors, localsCache);
        if (res) {
          for (const s of res.syms) {
            if (targetFqns.has(s.fqn)) {
              pushSpan(s.fqn, { start: node.name.start, end: node.name.end });
            }
          }
        }
      } else if ((node.kind === 'FunctionDef' || node.kind === 'ClassDef' || node.kind === 'TypeAlias') && symNames.has(node.name.name)) {
        const decl = doc.info.byStart.get(node.name.start);
        if (decl && targetFqns.has(decl.fqn)) {
          pushSpan(decl.fqn, { start: node.name.start, end: node.name.end });
        }
      } else if (node.kind === 'Alias' && !node.star) {
        const impStmt = ancestors[ancestors.length - 1];
        if (impStmt?.kind === 'ImportFrom') {
          const imported = node.name[0];
          if (imported && symNames.has(imported.name)) {
            const modPath = impStmt.module.map((id) => id.name).join('.');
            const targetMod = this.index.resolveImportModule(doc.info, modPath, impStmt.level);
            const sym = this.index.moduleMember(targetMod, imported.name);
            if (sym && targetFqns.has(sym.fqn)) {
              pushSpan(sym.fqn, { start: imported.start, end: imported.end });
            }
          }
        }
      }
    });
    return out;
  }

  /** Document highlights distinguishing write targets from reads. */
  highlights(doc: Doc, offset: number): HighlightInfo[] {
    const resolved = this.resolve(doc, offset);
    if (!resolved) {
      return [];
    }
    const spans = this.references(doc, resolved);
    if (spans.length === 0) {
      return [];
    }
    const isTargetStart = (expr: Expr, start: number): boolean => {
      if (expr.kind === 'Name') return expr.start === start;
      if (expr.kind === 'Attribute') return expr.name.start === start;
      if (expr.kind === 'Tuple' || expr.kind === 'List') return expr.items.some((it) => isTargetStart(it, start));
      if (expr.kind === 'Starred') return isTargetStart(expr.value, start);
      return false;
    };
    const isWriteSpan = (span: Span): boolean => {
      const p = pathAt(doc.module, span.start);
      for (let i = p.length - 1; i >= 0; i--) {
        const node = p[i];
        if (node.kind === 'Assign') return node.targets.some((t) => isTargetStart(t, span.start));
        if (node.kind === 'AnnAssign' || node.kind === 'AugAssign' || node.kind === 'NamedExpr' || node.kind === 'For') {
          return isTargetStart(node.target, span.start);
        }
        if (node.kind === 'With') return node.items.some((it) => it.optionalVars && isTargetStart(it.optionalVars, span.start));
        if (node.kind === 'ExceptHandler') return node.name?.start === span.start;
        if (node.kind === 'Param') return node.name.start === span.start;
        if (node.kind === 'FunctionDef' || node.kind === 'ClassDef' || node.kind === 'TypeAlias') {
          return node.name.start === span.start;
        }
      }
      return false;
    };
    return spans.map((s) => ({ start: s.start, end: s.end, write: isWriteSpan(s) }));
  }

  /** Go to Type Definition: returns the class symbol(s) for the inferred type at `offset`. */
  typeDefinition(doc: Doc, offset: number): Sym[] {
    const path = pathAt(doc.module, offset);
    const leaf = path[path.length - 1];
    if (!leaf) {
      return [];
    }
    const { fns, cls } = this.enclosing(path);
    const locals = fns.length > 0 || path.some((n) => n.kind === 'Lambda' || n.kind === 'Comprehension')
      ? this.localsForPath(doc, fns, cls, path, offset)
      : undefined;
    let rawType: string | undefined;
    if (leaf.kind === 'Name') {
      rawType = this.inferExprType(doc, leaf, path, locals);
    } else if (leaf.kind === 'Ident') {
      const parent = path[path.length - 2];
      if (parent?.kind === 'Attribute' && parent.name === leaf) {
        rawType = this.inferExprType(doc, parent, path, locals);
      } else if (parent?.kind === 'Param' && parent.annotation) {
        rawType = doc.src.slice(parent.annotation.start, parent.annotation.end).trim();
      }
    }
    if (!rawType) {
      return [];
    }
    const base = unwrapTypeName(rawType);
    const classFqn = this.index.resolveClassName(doc.info, base);
    return classFqn ? [...this.index.lookup(classFqn).filter((s) => s.kind === 'class')] : [];
  }

  /** Finds the base class method overridden by `methodSym`, if any. */
  overriddenMethod(methodSym: Sym): Sym | undefined {
    if (methodSym.kind !== 'method' || !methodSym.container) {
      return undefined;
    }
    const bases = this.index.hierarchy(methodSym.container).slice(1);
    for (const base of bases) {
      const found = base.members?.find((m) => m.name === methodSym.name && m.kind === 'method');
      if (found) {
        return found;
      }
    }
    return undefined;
  }

  /** Go to Implementation: subclasses of a class, or overriding methods in subclasses. */
  implementations(sym: Sym): Sym[] {
    const descendants = (fqn: string): Sym[] => {
      const out: Sym[] = [];
      const seen = new Set<string>([fqn]);
      const queue = [fqn];
      for (let i = 0; i < queue.length; i++) {
        for (const sub of this.index.subtypes(queue[i])) {
          if (!seen.has(sub.fqn)) {
            seen.add(sub.fqn);
            out.push(sub);
            queue.push(sub.fqn);
          }
        }
      }
      return out;
    };

    if (sym.kind === 'class') {
      return descendants(sym.fqn);
    }
    if (sym.kind === 'method' && sym.container) {
      const out: Sym[] = [];
      for (const sub of descendants(sym.container)) {
        const override = sub.members?.find((m) => m.name === sym.name && m.kind === 'method');
        if (override) {
          out.push(override);
        }
      }
      return out;
    }
    return [];
  }

  /** Semantic tokens for resolved symbols in `doc` (optionally restricted to `range`). */
  semanticTokens(doc: Doc, range?: Span, isBuiltin?: (uri: string) => boolean): SemanticTokenInfo[] {
    const out: SemanticTokenInfo[] = [];
    const inRange = (s: number, e: number): boolean => !range || (e >= range.start && s <= range.end);

    const tokenTypeOf = (sym: Sym): typeof TOKEN_TYPES[number] => {
      switch (sym.kind) {
        case 'class': return 'class';
        case 'typeAlias': return 'typeParameter';
        case 'function': return 'function';
        case 'method': return 'method';
        case 'property': return 'property';
        case 'module': return 'namespace';
        default: return 'variable';
      }
    };

    const modsOf = (sym: Sym, isDecl: boolean): (typeof TOKEN_MODIFIERS[number])[] => {
      const mods: (typeof TOKEN_MODIFIERS[number])[] = [];
      if (isDecl) mods.push('declaration');
      if (sym.kind === 'constant') mods.push('readonly');
      if (sym.isStatic || sym.isClassMethod) mods.push('static');
      if (sym.isAsync) mods.push('async');
      if (sym.deprecated) mods.push('deprecated');
      if (isBuiltin?.(sym.uri)) mods.push('defaultLibrary');
      return mods;
    };

    const seen = new Set<number>();
    const localsCache = new Map<Node, Map<string, LocalBinding>>();
    const emit = (start: number, length: number, type: typeof TOKEN_TYPES[number], modifiers: (typeof TOKEN_MODIFIERS[number])[]): void => {
      if (length <= 0 || seen.has(start) || !inRange(start, start + length)) {
        return;
      }
      seen.add(start);
      out.push({ start, length, type, modifiers });
    };

    walk(doc.module, (node, ancestors) => {
      if (!inRange(node.start, node.end)) {
        return false;
      }
      if (node.kind === 'FunctionDef' || node.kind === 'ClassDef' || node.kind === 'TypeAlias') {
        const decl = doc.info.byStart.get(node.name.start);
        if (decl) {
          emit(node.name.start, node.name.end - node.name.start, tokenTypeOf(decl), modsOf(decl, true));
        }
        for (const tp of node.typeParams) {
          emit(tp.name.start, tp.name.end - tp.name.start, 'typeParameter', ['declaration']);
        }
      } else if (node.kind === 'Param' && node.name.name) {
        emit(node.name.start, node.name.end - node.name.start, 'parameter', ['declaration']);
      } else if (node.kind === 'Decorator') {
        const expr = node.expr.kind === 'Call' ? node.expr.callee : node.expr;
        if (expr.kind === 'Name') {
          emit(expr.start, expr.end - expr.start, 'decorator', []);
        } else if (expr.kind === 'Attribute') {
          emit(expr.name.start, expr.name.end - expr.name.start, 'decorator', []);
        }
      } else if (node.kind === 'Name') {
        const declared = doc.info.byStart.get(node.start);
        if (declared) {
          emit(node.start, node.end - node.start, tokenTypeOf(declared), modsOf(declared, false));
          return;
        }
        const { fn, locals } = this.cachedLocals(doc, this.pathForNode(ancestors, node), localsCache);
        const local = locals?.get(node.name);
        if (local?.isParam && fn?.name.name.startsWith('test') && !local.type) {
          const fix = this.index.fixture(node.name);
          if (fix) {
            emit(node.start, node.end - node.start, tokenTypeOf(fix), modsOf(fix, false));
            return;
          }
        }
        const res = this.resolveName(doc, node.name, ancestors, locals);
        if (res?.syms[0]) {
          const sym = res.syms[0];
          emit(node.start, node.end - node.start, tokenTypeOf(sym), modsOf(sym, false));
        } else if (res?.local) {
          emit(node.start, node.end - node.start, res.local.isParam ? 'parameter' : 'variable', []);
        } else if (res?.moduleName) {
          emit(node.start, node.end - node.start, 'namespace', []);
        }
      } else if (node.kind === 'Attribute' && node.name.name) {
        const parent = ancestors[ancestors.length - 1];
        if (parent?.kind !== 'Decorator') {
          const { locals } = this.cachedLocals(doc, this.pathForNode(ancestors, node), localsCache);
          const res = this.resolveAttribute(doc, node, ancestors, locals);
          if (res?.syms[0]) {
            emit(node.name.start, node.name.end - node.name.start, tokenTypeOf(res.syms[0]), modsOf(res.syms[0], false));
          }
        }
      }
    });

    out.sort((a, b) => a.start - b.start);
    return out;
  }

  /** Inlay hints for parameter names, inferred variable types, and inferred return types. */
  inlayHints(doc: Doc, range: Span, options: InlayHintOptions): InlayHintInfo[] {
    const hints: InlayHintInfo[] = [];
    const localsCache = new Map<Node, Map<string, LocalBinding>>();

    walk(doc.module, (node, ancestors) => {
      if (node.end < range.start || node.start > range.end) {
        return false;
      }

      // 1. Parameter name hints at call sites.
      if (options.parameterNames !== 'none' && node.kind === 'Call' && node.args.length > 0) {
        const { locals } = this.cachedLocals(doc, this.pathForNode(ancestors, node), localsCache);
        const calleeSym = this.resolveExpr(doc, node.callee, ancestors, locals)?.syms[0];
        const targetSym = calleeSym?.kind === 'class'
          ? this.index.member(calleeSym.fqn, '__init__')
          : calleeSym;
        if (targetSym?.params) {
          const skipFirst = calleeSym?.kind === 'class' || (targetSym.kind === 'method' && !targetSym.isStatic);
          const rawParams = skipFirst ? targetSym.params.slice(1) : targetSym.params;
          const positional: typeof rawParams = [];
          for (const p of rawParams) {
            if (p.star || p.kwOnly) break;
            positional.push(p);
          }
          for (let i = 0; i < node.args.length && i < positional.length; i++) {
            const arg = node.args[i];
            if (arg.name || arg.star) {
              break;
            }
            const param = positional[i];
            if (param.posOnly || !param.name || param.name.startsWith('_')) {
              continue;
            }
            const isLiteral = arg.value.kind === 'Literal';
            if (options.parameterNames === 'literals' && !isLiteral) {
              continue;
            }
            // Don't hint when argument is already a Name matching the parameter name.
            if (arg.value.kind === 'Name' && arg.value.name === param.name) {
              continue;
            }
            hints.push({
              offset: arg.start,
              label: `${param.name}=`,
              kind: 'parameter',
              paddingRight: true,
              edit: { start: arg.start, end: arg.start, text: `${param.name}=` },
            });
          }
        }
      }

      // 2. Variable type hints for unannotated assignments.
      if (options.variableTypes && node.kind === 'Assign' && node.targets.length === 1 && node.targets[0].kind === 'Name') {
        const target = node.targets[0];
        if (!target.name.startsWith('_')) {
          const { locals } = this.cachedLocals(doc, ancestors, localsCache);
          const inferred = this.inferExprType(doc, node.value, ancestors, locals);
          if (inferred) {
            const short = shortenType(inferred);
            hints.push({ offset: target.end, label: `: ${short}`, kind: 'type' });
          }
        }
      }

      // 3. Return type hints for unannotated functions with a single obvious return literal/call type.
      if (options.returnTypes && node.kind === 'FunctionDef' && !node.returns && node.name.name !== '__init__') {
        const returnTypes = new Set<string>();
        let hasUnknownReturn = false;
        let hasYield = false;
        const path = [...ancestors, node];
        const { locals } = this.cachedLocals(doc, path, localsCache);
        walk(node, (inner) => {
          if (inner !== node && (inner.kind === 'FunctionDef' || inner.kind === 'ClassDef')) {
            return false;
          }
          if (inner.kind === 'Yield') {
            hasYield = true;
          } else if (inner.kind === 'Return') {
            const t = inner.value ? this.inferExprType(doc, inner.value, path, locals) : 'None';
            if (t) {
              returnTypes.add(shortenType(t));
            } else {
              hasUnknownReturn = true;
            }
          }
        });
        if (!hasYield && !hasUnknownReturn && returnTypes.size > 0 && !definitelyTerminates(node.body)) {
          returnTypes.add('None');
        }
        if (!hasYield && !hasUnknownReturn && returnTypes.size === 1) {
          const only = [...returnTypes][0];
          // Place hint right before `:` after the closing `)` of the `def` parameter list.
          const header = doc.src.slice(node.name.end, node.body[0]?.start ?? node.end);
          let depth = 0;
          let seenParen = false;
          let colonIdx = -1;
          let inQ = '';
          let inTri = false;
          for (let i = 0; i < header.length; i++) {
            const ch = header[i];
            if (inQ) {
              if (ch === '\\') {
                i++;
              } else if (ch === inQ) {
                if (inTri) {
                  if (header[i + 1] === inQ && header[i + 2] === inQ) {
                    inQ = '';
                    inTri = false;
                    i += 2;
                  }
                } else {
                  inQ = '';
                }
              }
              continue;
            }
            if (ch === '#') {
              const nl = header.indexOf('\n', i);
              if (nl < 0) break;
              i = nl;
              continue;
            }
            if (ch === "'" || ch === '"') {
              inQ = ch;
              inTri = header[i + 1] === ch && header[i + 2] === ch;
              if (inTri) i += 2;
            } else if (ch === '(' || ch === '[' || ch === '{') {
              if (ch === '(') seenParen = true;
              depth++;
            } else if (ch === ')' || ch === ']' || ch === '}') {
              depth = Math.max(0, depth - 1);
            } else if (ch === ':' && seenParen && depth === 0) {
              colonIdx = i;
              break;
            }
          }
          if (colonIdx >= 0) {
            const insertOff = node.name.end + colonIdx;
            hints.push({
              offset: insertOff,
              label: ` -> ${only}`,
              kind: 'type',
              edit: { start: insertOff, end: insertOff, text: ` -> ${only}` },
            });
          }
        }
      }
    });

    return hints;
  }

  /** Outgoing calls made from inside `fnSym` in `doc`. */
  outgoingCalls(doc: Doc, fnSym: Sym): CallSiteInfo[] {
    const out: CallSiteInfo[] = [];
    const localsCache = new Map<Node, Map<string, LocalBinding>>();
    walk(doc.module, (node, ancestors) => {
      if (node.end < fnSym.start || node.start > fnSym.end) {
        return false;
      }
      if (
        (node.kind === 'FunctionDef' || node.kind === 'ClassDef')
        && node.start >= fnSym.start
        && node.end <= fnSym.end
        && node.name.start !== fnSym.nameStart
      ) {
        return false;
      }
      if (node.kind === 'Decorator') {
        return false;
      }
      if (node.kind === 'Call') {
        const { locals } = this.cachedLocals(doc, this.pathForNode(ancestors, node), localsCache);
        const callee = this.resolveExpr(doc, node.callee, ancestors, locals)?.syms[0];
        if (callee && (callee.kind === 'function' || callee.kind === 'method' || callee.kind === 'class')) {
          out.push({ caller: fnSym, callee, span: { start: node.callee.start, end: node.callee.end } });
        }
      }
    });
    return out;
  }

  /** Incoming calls to `targetSym` found inside `doc`. */
  incomingCalls(doc: Doc, targetSym: Sym): CallSiteInfo[] {
    const out: CallSiteInfo[] = [];
    const candidateNames = new Set<string>([targetSym.name]);
    for (const imp of doc.info.imports) {
      if (imp.importedName === targetSym.name) {
        candidateNames.add(imp.local);
      }
    }
    const localsCache = new Map<Node, Map<string, LocalBinding>>();
    walk(doc.module, (node, ancestors) => {
      if (node.kind === 'Call') {
        const calleeName = node.callee.kind === 'Name' ? node.callee.name
          : node.callee.kind === 'Attribute' ? node.callee.name.name : undefined;
        if (!calleeName || !candidateNames.has(calleeName)) {
          return;
        }
        const { fn, locals } = this.cachedLocals(doc, this.pathForNode(ancestors, node), localsCache);
        const callee = this.resolveExpr(doc, node.callee, ancestors, locals)?.syms[0];
        if (callee?.fqn === targetSym.fqn) {
          const caller = fn ? doc.info.byStart.get(fn.name.start) : undefined;
          out.push({ caller, callee, span: { start: node.callee.start, end: node.callee.end } });
        }
      }
    });
    return out;
  }

  /** Clickable import links in `doc` pointing to indexed module URIs. */
  importLinks(doc: Doc): { start: number; end: number; targetUri: string }[] {
    const links: { start: number; end: number; targetUri: string }[] = [];
    for (const imp of doc.info.imports) {
      const mod = this.index.resolveImportModule(doc.info, imp.module, imp.level);
      let file = this.index.moduleFiles(mod)[0];
      if (!file && imp.importedName) {
        const sub = mod ? `${mod}.${imp.importedName}` : imp.importedName;
        file = this.index.moduleFiles(sub)[0];
      }
      if (file) {
        links.push({ start: imp.start, end: imp.end, targetUri: file.uri });
      }
    }
    return links;
  }

  /** Direct module dependencies imported by `doc`. */
  dependencies(doc: Doc): string[] {
    const out = new Set<string>();
    for (const imp of doc.info.imports) {
      const mod = this.index.resolveImportModule(doc.info, imp.module, imp.level);
      if (mod) out.add(mod);
    }
    return [...out];
  }
}
