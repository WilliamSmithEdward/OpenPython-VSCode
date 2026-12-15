/**
 * Extracts declarations, imports, docstrings, and module metadata from a parsed
 * Python file.
 */
import type {
  ClassDef, Decorator, Expr, FunctionDef, Import, ImportFrom, Module, Node, Stmt,
} from './ast';
import { parseDocstring, type DocNotes } from './docstrings';
import { djangoFieldType, extractFrameworkKeys, isDjangoModelClass, isPytestFixture, type FrameworkKeyUse } from './frameworks';

export type SymKind =
  | 'module'
  | 'class'
  | 'function'
  | 'method'
  | 'property'
  | 'variable'
  | 'constant'
  | 'typeAlias';

export interface ParamInfo {
  name: string;
  type?: string;
  default?: string;
  star?: '*' | '**';
  posOnly?: boolean;
  kwOnly?: boolean;
}

export interface Sym {
  kind: SymKind;
  name: string;
  /** Dot-qualified name: `pkg.mod.Class.method` or `builtins.len`. */
  fqn: string;
  uri: string;
  start: number;
  end: number;
  nameStart: number;
  nameEnd: number;
  isAsync?: boolean;
  isStatic?: boolean;
  isClassMethod?: boolean;
  isProperty?: boolean;
  isDataclass?: boolean;
  isFixture?: boolean;
  isDecorated?: boolean;
  isRedefined?: boolean;
  deprecated?: boolean;
  summary?: string;
  notes?: DocNotes;
  /** Return type for functions/methods, or declared/inferred type for variables/properties. */
  type?: string;
  /** Value excerpt for constants/variables/type aliases. */
  value?: string;
  params?: ParamInfo[];
  typeParams?: string[];
  container?: string;
  bases?: string[];
  members?: Sym[];
}

export interface ImportBinding {
  /** Local name bound in the module. */
  local: string;
  /** Target module path (empty for relative imports before resolution). */
  module: string;
  /** Module bound to `local` when `import a.b` binds `a` (defaults to `module`). */
  boundModule?: string;
  /** Relative import dot level (`0` for absolute). */
  level: number;
  /** Symbol name imported from `module` (undefined for `import a.b`). */
  importedName?: string;
  /** True for `from x import *`. */
  star?: boolean;
  start: number;
  end: number;
}

export interface FileInfo {
  uri: string;
  /** Dotted module name (e.g. `app.models.user` or `builtins`). */
  moduleName: string;
  /** True for `.pyi` stub files. */
  isStub: boolean;
  symbols: Sym[];
  imports: ImportBinding[];
  /** O(1) lookup of top-level symbols by name. */
  symbolsByName: Map<string, Sym>;
  /** O(1) lookup of non-star imports by local bound name. */
  importsByLocal: Map<string, ImportBinding>;
  /** Star imports (`from x import *`) in this file. */
  starImports: ImportBinding[];
  /** Exported names if `__all__` is statically declared as a list/tuple of string literals. */
  exports?: string[];
  /** Every declared symbol indexed by the offset its name starts at. */
  byStart: Map<number, Sym>;
  /** Framework keys: FastAPI/Flask routes, Django URL names, and template renders. */
  keys: FrameworkKeyUse[];
  summary?: string;
}

function excerpt(src: string, node: Node | undefined, max = 60): string | undefined {
  if (!node) {
    return undefined;
  }
  const text = src.slice(node.start, node.end).replace(/\s+/g, ' ').trim();
  return text.length > max ? `${text.slice(0, max - 3)}...` : text;
}

function docstringOf(body: readonly Stmt[]): string | undefined {
  const first = body[0];
  if (first?.kind === 'ExprStmt' && first.value.kind === 'Literal' && first.value.type === 'str' && !first.value.parts) {
    return first.value.raw;
  }
  return undefined;
}

function decoratorNames(decorators: readonly Decorator[], src: string): Set<string> {
  const out = new Set<string>();
  for (const dec of decorators) {
    const expr = dec.expr.kind === 'Call' ? dec.expr.callee : dec.expr;
    const text = src.slice(expr.start, expr.end).trim();
    out.add(text);
    const lastDot = text.lastIndexOf('.');
    if (lastDot >= 0) {
      out.add(text.slice(lastDot + 1));
    }
  }
  return out;
}

function isConstantName(name: string): boolean {
  return name.length >= 2 && /^[A-Z][A-Z0-9_]*$/.test(name);
}

function extractStringList(expr: Expr | undefined): string[] | undefined {
  if (!expr || (expr.kind !== 'List' && expr.kind !== 'Tuple')) {
    return undefined;
  }
  const out: string[] = [];
  for (const item of expr.items) {
    if (item.kind === 'Literal' && item.type === 'str' && !item.parts) {
      const q = item.raw.search(/['"]/);
      const quote = item.raw[q];
      const triple = item.raw[q + 1] === quote && item.raw[q + 2] === quote;
      out.push(triple ? item.raw.slice(q + 3, -3) : item.raw.slice(q + 1, -1));
    }
  }
  return out;
}

/** Derives a dotted Python module name from a workspace-relative path (handles `src/` layout and `__init__.py`). */
export function moduleNameFromPath(relativePath: string): string {
  let norm = relativePath.replace(/\\/g, '/').replace(/^\/+/, '');
  if (norm.startsWith('src/')) {
    norm = norm.slice(4);
  }
  norm = norm.replace(/\.pyi?$/i, '');
  if (norm.endsWith('/__init__')) {
    norm = norm.slice(0, -'/__init__'.length);
  } else if (norm === '__init__') {
    return '';
  }
  return norm.split('/').filter(Boolean).join('.');
}

export function analyze(uri: string, moduleName: string, mod: Module, src: string, isStub = false): FileInfo {
  const modDoc = parseDocstring(docstringOf(mod.body));
  const info: FileInfo = {
    uri,
    moduleName,
    isStub,
    symbols: [],
    imports: [],
    symbolsByName: new Map(),
    importsByLocal: new Map(),
    starImports: [],
    byStart: new Map(),
    keys: isStub ? [] : extractFrameworkKeys(mod),
    summary: modDoc.summary || undefined,
  };

  const qualify = (name: string, container?: Sym): string =>
    container ? `${container.fqn}.${name}` : moduleName ? `${moduleName}.${name}` : name;

  const addSym = (sym: Sym, container?: Sym): Sym => {
    if (container) {
      (container.members ??= []).push(sym);
    } else {
      info.symbols.push(sym);
      if (!info.symbolsByName.has(sym.name)) {
        info.symbolsByName.set(sym.name, sym);
      }
    }
    if (!info.byStart.has(sym.nameStart)) {
      info.byStart.set(sym.nameStart, sym);
    }
    return sym;
  };

  const analyzeFunc = (fn: FunctionDef, container?: Sym, classMemberNames?: ReadonlySet<string>): void => {
    const doc = parseDocstring(docstringOf(fn.body));
    const decs = decoratorNames(fn.decorators, src);
    const isProp = decs.has('property') || decs.has('cached_property');
    const isStatic = decs.has('staticmethod');
    const isClassMethod = decs.has('classmethod');
    const deprecated = doc.deprecated || decs.has('deprecated');
    const kind: SymKind = isProp ? 'property' : container ? 'method' : 'function';

    const params: ParamInfo[] = fn.params.map((p) => ({
      name: p.name.name,
      type: excerpt(src, p.annotation, 80),
      default: excerpt(src, p.default, 40),
      star: p.star,
      posOnly: p.posOnly,
      kwOnly: p.kwOnly,
    }));

    addSym({
      kind,
      name: fn.name.name,
      fqn: qualify(fn.name.name, container),
      uri,
      start: fn.start,
      end: fn.end,
      nameStart: fn.name.start,
      nameEnd: fn.name.end,
      isAsync: fn.isAsync || undefined,
      isStatic: isStatic || undefined,
      isClassMethod: isClassMethod || undefined,
      isProperty: isProp || undefined,
      isFixture: (!container && isPytestFixture(fn, src)) || undefined,
      isDecorated: fn.decorators.length > 0 || undefined,
      deprecated: deprecated || undefined,
      summary: doc.summary || undefined,
      notes: Object.keys(doc.notes).length > 0 ? doc.notes : undefined,
      type: excerpt(src, fn.returns, 80),
      params,
      typeParams: fn.typeParams.length > 0 ? fn.typeParams.map((tp) => tp.name.name) : undefined,
      container: container?.fqn,
    }, container);

    // Collect `self.attr = ...` and `self.attr: T = ...` attributes inside `__init__` (including nested blocks).
    if (container && fn.name.name === '__init__') {
      const seenAttrs = new Set<string>(classMemberNames ?? (container.members ?? []).map((m) => m.name));
      const paramTypes = new Map<string, string>();
      for (const p of params) {
        if (p.type && p.name !== 'self' && p.name !== 'cls') {
          paramTypes.set(p.name, p.type);
        }
      }
      const inferLiteralOrContainer = (expr: Expr | undefined): string | undefined => {
        if (!expr) return undefined;
        if (expr.kind === 'List') return 'list';
        if (expr.kind === 'Dict') return 'dict';
        if (expr.kind === 'Set') return 'set';
        if (expr.kind === 'Tuple') return 'tuple';
        if (expr.kind === 'Literal') {
          if (expr.type === 'str') return 'str';
          if (expr.type === 'bytes') return 'bytes';
          if (expr.type === 'int') return 'int';
          if (expr.type === 'float') return 'float';
          if (expr.type === 'bool') return 'bool';
        }
        return undefined;
      };
      const recordSelfAttr = (target: Expr, typeExpr?: Expr, valueExpr?: Expr, stmtStart?: number, stmtEnd?: number): void => {
        if (target.kind === 'Attribute' && target.object.kind === 'Name' && target.object.name === 'self' && target.name.name) {
          if (seenAttrs.has(target.name.name)) {
            return;
          }
          seenAttrs.add(target.name.name);
          const inferredType = excerpt(src, typeExpr, 80)
            ?? (valueExpr?.kind === 'Name' ? paramTypes.get(valueExpr.name) : undefined)
            ?? inferLiteralOrContainer(valueExpr);
          addSym({
            kind: 'property',
            name: target.name.name,
            fqn: qualify(target.name.name, container),
            uri,
            start: stmtStart ?? target.start,
            end: stmtEnd ?? target.end,
            nameStart: target.name.start,
            nameEnd: target.name.end,
            type: inferredType,
            value: excerpt(src, valueExpr, 40),
            container: container.fqn,
          }, container);
        }
      };
      const stack: (readonly Stmt[])[] = [fn.body];
      while (stack.length > 0) {
        const stmts = stack.pop()!;
        for (const stmt of stmts) {
          if (stmt.kind === 'AnnAssign') {
            recordSelfAttr(stmt.target, stmt.annotation, stmt.value, stmt.start, stmt.end);
          } else if (stmt.kind === 'Assign') {
            for (const t of stmt.targets) {
              recordSelfAttr(t, undefined, stmt.value, stmt.start, stmt.end);
            }
          } else if (stmt.kind === 'If') {
            if (stmt.orelse.length > 0) stack.push(stmt.orelse);
            if (stmt.body.length > 0) stack.push(stmt.body);
          } else if (stmt.kind === 'Try') {
            if (stmt.finalbody.length > 0) stack.push(stmt.finalbody);
            if (stmt.orelse.length > 0) stack.push(stmt.orelse);
            for (let i = stmt.handlers.length - 1; i >= 0; i--) {
              if (stmt.handlers[i].body.length > 0) stack.push(stmt.handlers[i].body);
            }
            if (stmt.body.length > 0) stack.push(stmt.body);
          } else if (stmt.kind === 'With' || stmt.kind === 'For' || stmt.kind === 'While') {
            if (stmt.body.length > 0) stack.push(stmt.body);
          }
        }
      }
    }
  };

  const analyzeClass = (cls: ClassDef, container?: Sym): void => {
    const doc = parseDocstring(docstringOf(cls.body));
    const decs = decoratorNames(cls.decorators, src);
    const bases = cls.bases
      .filter((b) => !b.name && !b.star)
      .map((b) => src.slice(b.value.start, b.value.end).replace(/\s+/g, ' ').trim());

    const made = addSym({
      kind: 'class',
      name: cls.name.name,
      fqn: qualify(cls.name.name, container),
      uri,
      start: cls.start,
      end: cls.end,
      nameStart: cls.name.start,
      nameEnd: cls.name.end,
      isDataclass: decs.has('dataclass') || undefined,
      deprecated: (doc.deprecated || decs.has('deprecated')) || undefined,
      summary: doc.summary || undefined,
      notes: Object.keys(doc.notes).length > 0 ? doc.notes : undefined,
      bases: bases.length > 0 ? bases : undefined,
      typeParams: cls.typeParams.length > 0 ? cls.typeParams.map((tp) => tp.name.name) : undefined,
      members: [],
      container: container?.fqn,
    }, container);

    const isDjangoModel = isDjangoModelClass(cls, src);
    const directMemberNames = new Set<string>();
    for (const stmt of cls.body) {
      if (stmt.kind === 'FunctionDef' || stmt.kind === 'ClassDef') {
        directMemberNames.add(stmt.name.name);
      } else if (stmt.kind === 'AnnAssign' && stmt.target.kind === 'Name') {
        directMemberNames.add(stmt.target.name);
      } else if (stmt.kind === 'Assign') {
        for (const t of stmt.targets) {
          if (t.kind === 'Name') directMemberNames.add(t.name);
        }
      }
    }
    for (const stmt of cls.body) {
      if (stmt.kind === 'FunctionDef') {
        analyzeFunc(stmt, made, directMemberNames);
      } else if (stmt.kind === 'ClassDef') {
        analyzeClass(stmt, made);
      } else if (stmt.kind === 'AnnAssign' && stmt.target.kind === 'Name') {
        addSym({
          kind: isConstantName(stmt.target.name) ? 'constant' : 'property',
          name: stmt.target.name,
          fqn: qualify(stmt.target.name, made),
          uri,
          start: stmt.start,
          end: stmt.end,
          nameStart: stmt.target.start,
          nameEnd: stmt.target.end,
          type: excerpt(src, stmt.annotation, 80),
          value: excerpt(src, stmt.value, 40),
          container: made.fqn,
        }, made);
      } else if (stmt.kind === 'Assign') {
        const inferredField = isDjangoModel ? djangoFieldType(stmt.value, src) : undefined;
        for (const t of stmt.targets) {
          if (t.kind === 'Name') {
            addSym({
              kind: isConstantName(t.name) ? 'constant' : 'property',
              name: t.name,
              fqn: qualify(t.name, made),
              uri,
              start: stmt.start,
              end: stmt.end,
              nameStart: t.start,
              nameEnd: t.end,
              type: inferredField,
              value: excerpt(src, stmt.value, 40),
              container: made.fqn,
            }, made);
          }
        }
      }
    }
    if (made.isDataclass && !(made.members ?? []).some((m) => m.name === '__init__')) {
      const dcParams: ParamInfo[] = [{ name: 'self' }];
      for (const stmt of cls.body) {
        if (stmt.kind === 'AnnAssign' && stmt.target.kind === 'Name') {
          const ann = excerpt(src, stmt.annotation, 80);
          if (ann && /\bClassVar\b/.test(ann)) {
            continue;
          }
          dcParams.push({
            name: stmt.target.name,
            type: ann,
            default: excerpt(src, stmt.value, 40),
          });
        }
      }
      if (dcParams.length > 1) {
        made.members ??= [];
        made.members.push({
          kind: 'method',
          name: '__init__',
          fqn: qualify('__init__', made),
          uri,
          start: cls.start,
          end: cls.end,
          nameStart: cls.name.start,
          nameEnd: cls.name.end,
          params: dcParams,
          type: 'None',
          container: made.fqn,
        });
      }
    }
    if (isDjangoModel) {
      const names = new Set((made.members ?? []).map((m) => m.name));
      if (!names.has('id')) {
        addSym({
          kind: 'property', name: 'id', fqn: qualify('id', made), uri,
          start: cls.start, end: cls.end, nameStart: cls.name.start, nameEnd: cls.name.end,
          type: 'int', container: made.fqn,
        }, made);
      }
      if (!names.has('objects')) {
        addSym({
          kind: 'property', name: 'objects', fqn: qualify('objects', made), uri,
          start: cls.start, end: cls.end, nameStart: cls.name.start, nameEnd: cls.name.end,
          type: 'object', container: made.fqn,
        }, made);
      }
    }
  };

  const addImport = (binding: ImportBinding): void => {
    info.imports.push(binding);
    if (binding.star) {
      info.starImports.push(binding);
    } else if (!info.importsByLocal.has(binding.local)) {
      info.importsByLocal.set(binding.local, binding);
    }
  };

  const analyzeImport = (stmt: Import): void => {
    for (const alias of stmt.names) {
      const modPath = alias.name.map((id) => id.name).join('.');
      const local = alias.asname?.name ?? alias.name[0]?.name ?? '';
      if (local) {
        addImport({
          local,
          module: modPath,
          boundModule: !alias.asname && alias.name.length > 1 ? alias.name[0].name : undefined,
          level: 0,
          start: alias.start,
          end: alias.end,
        });
      }
    }
  };

  const analyzeImportFrom = (stmt: ImportFrom): void => {
    const modPath = stmt.module.map((id) => id.name).join('.');
    for (const alias of stmt.names) {
      if (alias.star) {
        addImport({
          local: '*',
          module: modPath,
          level: stmt.level,
          star: true,
          start: alias.start,
          end: alias.end,
        });
        continue;
      }
      const importedName = alias.name[0]?.name ?? '';
      const local = alias.asname?.name ?? importedName;
      if (local) {
        addImport({
          local,
          module: modPath,
          level: stmt.level,
          importedName,
          start: alias.start,
          end: alias.end,
        });
      }
    }
  };

  const seenTop = new Set<string>();
  const addTopVar = (nameNode: { name: string; start: number; end: number }, stmtStart: number, stmtEnd: number, typeExpr?: Expr, valueExpr?: Expr): void => {
    if (nameNode.name === '__all__') {
      info.exports = extractStringList(valueExpr);
    }
    if (seenTop.has(nameNode.name)) {
      return;
    }
    seenTop.add(nameNode.name);
    addSym({
      kind: isConstantName(nameNode.name) ? 'constant' : 'variable',
      name: nameNode.name,
      fqn: qualify(nameNode.name),
      uri,
      start: stmtStart,
      end: stmtEnd,
      nameStart: nameNode.start,
      nameEnd: nameNode.end,
      type: excerpt(src, typeExpr, 80),
      value: excerpt(src, valueExpr, 40),
    });
  };

  const analyzeTopLevel = (stmts: readonly Stmt[], conditional = false): void => {
    for (const stmt of stmts) {
      switch (stmt.kind) {
        case 'FunctionDef': {
          const prev = info.symbolsByName.get(stmt.name.name);
          if (prev) {
            prev.isRedefined = true;
          }
          if (!conditional || !prev) {
            analyzeFunc(stmt);
            if (prev) {
              const added = info.byStart.get(stmt.name.start);
              if (added) added.isRedefined = true;
            }
          }
          break;
        }
        case 'ClassDef':
          if (!conditional || !info.symbolsByName.has(stmt.name.name)) {
            analyzeClass(stmt);
          }
          break;
        case 'TypeAlias':
          if (!conditional || !info.symbolsByName.has(stmt.name.name)) {
            addSym({
              kind: 'typeAlias',
              name: stmt.name.name,
              fqn: qualify(stmt.name.name),
              uri,
              start: stmt.start,
              end: stmt.end,
              nameStart: stmt.name.start,
              nameEnd: stmt.name.end,
              typeParams: stmt.typeParams.length > 0 ? stmt.typeParams.map((tp) => tp.name.name) : undefined,
              value: excerpt(src, stmt.value, 80),
            });
          }
          break;
        case 'Import': {
          const before = info.imports.length;
          analyzeImport(stmt);
          for (let i = before; i < info.imports.length; i++) {
            const existing = info.symbolsByName.get(info.imports[i].local);
            if (existing) existing.isRedefined = true;
          }
          break;
        }
        case 'ImportFrom': {
          const before = info.imports.length;
          analyzeImportFrom(stmt);
          for (let i = before; i < info.imports.length; i++) {
            const existing = info.symbolsByName.get(info.imports[i].local);
            if (existing) existing.isRedefined = true;
          }
          break;
        }
        case 'If': {
          let cur: Stmt | undefined = stmt;
          while (cur?.kind === 'If') {
            analyzeTopLevel(cur.body, true);
            if (cur.orelse.length === 1 && cur.orelse[0].kind === 'If') {
              cur = cur.orelse[0];
            } else {
              analyzeTopLevel(cur.orelse, true);
              break;
            }
          }
          break;
        }
        case 'Try':
          analyzeTopLevel(stmt.body, true);
          for (const h of stmt.handlers) analyzeTopLevel(h.body, true);
          analyzeTopLevel(stmt.orelse, true);
          analyzeTopLevel(stmt.finalbody, true);
          break;
        case 'AnnAssign':
          if (stmt.target.kind === 'Name') {
            const existing = info.symbolsByName.get(stmt.target.name);
            if (existing) {
              existing.isRedefined = true;
            }
            if (!conditional || !existing) {
              addTopVar(stmt.target, stmt.start, stmt.end, stmt.annotation, stmt.value);
            }
          }
          break;
        case 'Assign':
          for (const t of stmt.targets) {
            if (t.kind === 'Name') {
              const existing = info.symbolsByName.get(t.name);
              if (existing) {
                existing.isRedefined = true;
              }
              if (!conditional || !existing) {
                addTopVar(t, stmt.start, stmt.end, undefined, stmt.value);
              }
            }
          }
          break;
      }
    }
  };

  analyzeTopLevel(mod.body, false);

  return info;
}
