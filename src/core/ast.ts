/**
 * Python 3.8–3.15 syntax tree and generic zero-allocation walkers.
 * Every node carries character offsets `[start, end)` into the source text.
 */

export interface Span {
  start: number;
  end: number;
}

interface Base<K extends string> {
  kind: K;
  start: number;
  end: number;
  /** True when the expression was enclosed in parentheses. */
  paren?: boolean;
}

export interface Ident extends Base<'Ident'> {
  name: string;
}

export interface Literal extends Base<'Literal'> {
  type: 'int' | 'float' | 'complex' | 'str' | 'bytes' | 'bool' | 'none' | 'ellipsis';
  raw: string;
  /** Embedded expressions inside an f-string or t-string. */
  parts?: Expr[];
}

export interface Name extends Base<'Name'> {
  name: string;
}

export interface Attribute extends Base<'Attribute'> {
  object: Expr;
  name: Ident;
  /** Offset right after `.`, where attribute completion triggers. */
  dotEnd: number;
}

export interface Subscript extends Base<'Subscript'> {
  object: Expr;
  slice: Expr;
}

export interface Slice extends Base<'Slice'> {
  lower?: Expr;
  upper?: Expr;
  step?: Expr;
}

export interface Arg extends Base<'Arg'> {
  name?: Ident;
  value: Expr;
  star?: '*' | '**';
}

export interface Call extends Base<'Call'> {
  callee: Expr;
  args: Arg[];
  argsStart: number;
}

export interface Unary extends Base<'Unary'> {
  op: string;
  operand: Expr;
}

export interface Binary extends Base<'Binary'> {
  op: string;
  left: Expr;
  right: Expr;
}

export interface Compare extends Base<'Compare'> {
  left: Expr;
  ops: string[];
  comparators: Expr[];
}

export interface BoolOp extends Base<'BoolOp'> {
  op: 'and' | 'or';
  values: Expr[];
}

export interface NamedExpr extends Base<'NamedExpr'> {
  target: Name;
  value: Expr;
}

export interface IfExpr extends Base<'IfExpr'> {
  body: Expr;
  test: Expr;
  orelse: Expr;
}

export interface Lambda extends Base<'Lambda'> {
  params: Param[];
  body: Expr;
}

export interface Await extends Base<'Await'> {
  value: Expr;
}

export interface Yield extends Base<'Yield'> {
  value?: Expr;
  from: boolean;
}

export interface Starred extends Base<'Starred'> {
  value: Expr;
}

export interface ListExpr extends Base<'List'> {
  items: Expr[];
}

export interface TupleExpr extends Base<'Tuple'> {
  items: Expr[];
}

export interface SetExpr extends Base<'Set'> {
  items: Expr[];
}

export interface DictItem extends Base<'DictItem'> {
  /** Undefined for `**mapping` unpacking entries. */
  key?: Expr;
  value: Expr;
}

export interface DictExpr extends Base<'Dict'> {
  items: DictItem[];
}

export interface CompClause extends Base<'CompClause'> {
  isAsync: boolean;
  target: Expr;
  iter: Expr;
  ifs: Expr[];
}

export interface Comprehension extends Base<'Comprehension'> {
  compKind: 'list' | 'set' | 'dict' | 'gen';
  element: Expr;
  /** Present only for `key: value` dict comprehensions. */
  value?: Expr;
  /** True for PEP 798 dict comprehension unpacking (`{**d for d in ds}`). */
  unpacked?: boolean;
  clauses: CompClause[];
}

export interface Missing extends Base<'Missing'> {}

export type Expr =
  | Literal | Name | Attribute | Subscript | Slice | Call | Unary | Binary
  | Compare | BoolOp | NamedExpr | IfExpr | Lambda | Await | Yield | Starred
  | ListExpr | TupleExpr | SetExpr | DictExpr | Comprehension | Missing;

export interface TypeParam extends Base<'TypeParam'> {
  paramKind: 'typevar' | 'paramspec' | 'typevartuple';
  name: Ident;
  bound?: Expr;
  default?: Expr;
}

export interface Param extends Base<'Param'> {
  name: Ident;
  annotation?: Expr;
  default?: Expr;
  star?: '*' | '**';
  /** Marker for positional-only (`/`) or keyword-only (`*`) separator. */
  posOnly?: boolean;
  kwOnly?: boolean;
}

export interface Decorator extends Base<'Decorator'> {
  expr: Expr;
}

export interface FunctionDef extends Base<'FunctionDef'> {
  isAsync: boolean;
  name: Ident;
  typeParams: TypeParam[];
  params: Param[];
  returns?: Expr;
  decorators: Decorator[];
  body: Stmt[];
}

export interface ClassDef extends Base<'ClassDef'> {
  name: Ident;
  typeParams: TypeParam[];
  bases: Arg[];
  decorators: Decorator[];
  body: Stmt[];
}

export interface TypeAlias extends Base<'TypeAlias'> {
  name: Ident;
  typeParams: TypeParam[];
  value: Expr;
}

export interface Assign extends Base<'Assign'> {
  targets: Expr[];
  value: Expr;
}

export interface AnnAssign extends Base<'AnnAssign'> {
  target: Expr;
  annotation: Expr;
  value?: Expr;
}

export interface AugAssign extends Base<'AugAssign'> {
  target: Expr;
  op: string;
  value: Expr;
}

export interface Return extends Base<'Return'> {
  value?: Expr;
}

export interface Delete extends Base<'Delete'> {
  targets: Expr[];
}

export interface Raise extends Base<'Raise'> {
  exc?: Expr;
  cause?: Expr;
}

export interface Assert extends Base<'Assert'> {
  test: Expr;
  msg?: Expr;
}

export interface Alias extends Base<'Alias'> {
  name: Ident[];
  asname?: Ident;
  /** True for `from x import *`. */
  star?: boolean;
}

export interface Import extends Base<'Import'> {
  names: Alias[];
  /** True for PEP 810 explicit lazy imports (`lazy import ...`). */
  lazy?: boolean;
}

export interface ImportFrom extends Base<'ImportFrom'> {
  /** Number of leading dots for relative imports (`0` for absolute). */
  level: number;
  module: Ident[];
  names: Alias[];
  /** True for PEP 810 explicit lazy imports (`lazy from ... import ...`). */
  lazy?: boolean;
}

export interface Global extends Base<'Global'> {
  names: Ident[];
}

export interface Nonlocal extends Base<'Nonlocal'> {
  names: Ident[];
}

export interface Pass extends Base<'Pass'> {}
export interface Break extends Base<'Break'> {}
export interface Continue extends Base<'Continue'> {}

export interface ExprStmt extends Base<'ExprStmt'> {
  value: Expr;
}

export interface If extends Base<'If'> {
  test: Expr;
  body: Stmt[];
  orelse: Stmt[];
}

export interface For extends Base<'For'> {
  isAsync: boolean;
  target: Expr;
  iter: Expr;
  body: Stmt[];
  orelse: Stmt[];
}

export interface While extends Base<'While'> {
  test: Expr;
  body: Stmt[];
  orelse: Stmt[];
}

export interface WithItem extends Base<'WithItem'> {
  context: Expr;
  optionalVars?: Expr;
}

export interface With extends Base<'With'> {
  isAsync: boolean;
  items: WithItem[];
  body: Stmt[];
}

export interface ExceptHandler extends Base<'ExceptHandler'> {
  /** True for PEP 654 `except*`. */
  star: boolean;
  type?: Expr;
  name?: Ident;
  body: Stmt[];
}

export interface Try extends Base<'Try'> {
  body: Stmt[];
  handlers: ExceptHandler[];
  orelse: Stmt[];
  finalbody: Stmt[];
}

export interface MatchCase extends Base<'MatchCase'> {
  pattern: Expr;
  guard?: Expr;
  body: Stmt[];
}

export interface Match extends Base<'Match'> {
  subject: Expr;
  cases: MatchCase[];
}

export type Stmt =
  | FunctionDef | ClassDef | TypeAlias | Assign | AnnAssign | AugAssign
  | Return | Delete | Raise | Assert | Import | ImportFrom | Global | Nonlocal
  | Pass | Break | Continue | ExprStmt | If | For | While | With | Try | Match;

export interface Module extends Base<'Module'> {
  body: Stmt[];
}

export type Node =
  | Module | Stmt | Expr | Ident | Arg | DictItem | CompClause | TypeParam
  | Param | Decorator | Alias | WithItem | ExceptHandler | MatchCase;

export interface SyntaxError {
  message: string;
  start: number;
  end: number;
}

/** A list at least this long is binary-searched in `pathAt` rather than scanned linearly. */
const LONG_LIST = 32;

/**
 * Calls `each` for every direct child node of `node` without allocating an array.
 * Leaves out array properties with length >= `below`.
 */
export function eachChild(node: Node, each: (child: Node) => void, below = Infinity): void {
  for (const key in node) {
    const value = (node as unknown as Record<string, unknown>)[key];
    if (typeof value !== 'object' || value === null) {
      continue;
    }
    if (Array.isArray(value)) {
      if (value.length >= below) {
        continue;
      }
      for (let i = 0; i < value.length; i++) {
        const item: unknown = value[i];
        if (typeof item === 'object' && item !== null && typeof (item as Node).kind === 'string') {
          each(item as Node);
        }
      }
    } else if (typeof (value as Node).kind === 'string') {
      each(value as Node);
    }
  }
}

export function children(node: Node): Node[] {
  const out: Node[] = [];
  eachChild(node, (child) => void out.push(child));
  return out;
}

/** Visits `node` and all descendants. Return `false` to skip a node's children. */
export function walk(node: Node, visit: (node: Node, ancestors: Node[]) => boolean | void, ancestors: Node[] = []): void {
  const stack: (Node | null)[] = [node];
  while (stack.length > 0) {
    const current = stack.pop()!;
    if (current === null) {
      ancestors.pop();
      continue;
    }
    if (visit(current, ancestors) === false) {
      continue;
    }
    const markerIdx = stack.length;
    stack.push(null);
    eachChild(current, (child) => {
      stack.push(child);
    });
    if (stack.length === markerIdx + 1) {
      stack.pop();
    } else {
      ancestors.push(current);
      let lo = markerIdx + 1;
      let hi = stack.length - 1;
      while (lo < hi) {
        const tmp = stack[lo];
        stack[lo] = stack[hi];
        stack[hi] = tmp;
        lo++;
        hi--;
      }
    }
  }
}

/**
 * Chain of nodes from `root` down to the innermost node covering `offset`.
 * A node ending at `offset` still matches so a caret right after an identifier finds it.
 */
export function pathAt(root: Node, offset: number): Node[] {
  const path = [root];
  for (;;) {
    let inside: Node | undefined;
    let touching: Node | undefined;
    const consider = (child: Node): void => {
      if (child.start <= offset && offset <= child.end) {
        if (offset < child.end) {
          inside ??= child;
        } else {
          touching = child;
        }
      }
    };
    const parent = path[path.length - 1] as unknown as Record<string, unknown>;
    for (const key in parent) {
      const value = parent[key];
      if (!Array.isArray(value) || value.length < LONG_LIST) {
        continue;
      }
      let low = 0;
      let high = value.length;
      while (low < high) {
        const mid = (low + high) >> 1;
        const item = value[mid] as Node | undefined;
        if (typeof item?.end !== 'number') {
          low = 0;
          break;
        }
        if (item.end < offset) {
          low = mid + 1;
        } else {
          high = mid;
        }
      }
      for (let n = low; n < value.length; n++) {
        const item = value[n] as Node | undefined;
        if (typeof item?.kind === 'string') {
          if (item.start > offset) {
            break;
          }
          consider(item);
        }
      }
    }
    eachChild(path[path.length - 1], consider, LONG_LIST);
    const next = inside ?? touching;
    if (!next) {
      return path;
    }
    path.push(next);
  }
}
