/**
 * Pure Python framework intelligence (zero `vscode` imports):
 * - FastAPI / Flask route decorators (`@app.get("/path")`, `@router.post(...)`, `@bp.route(...)`)
 * - Django URL names (`path(..., name="detail")` <-> `reverse("detail")` / `redirect("detail")`)
 * - Django ORM model field type inference (`CharField` -> `str`, `ForeignKey(User)` -> `User`, etc.)
 * - pytest fixture discovery (`@pytest.fixture` / `@fixture` in test files and `conftest.py`)
 * - Template path references (`render_template("index.html")`, `render(request, "home.html")`)
 */
import { walk, type Call, type ClassDef, type Expr, type FunctionDef, type Module, type Span } from './ast';

export type FrameworkKeyKind = 'route' | 'url' | 'template';

export interface FrameworkKeyUse extends Span {
  kind: FrameworkKeyKind;
  name: string;
  declares: boolean;
  /** Optional HTTP method or handler name (e.g. `GET`, `users_list`). */
  detail?: string;
}

const HTTP_METHODS = new Set(['get', 'post', 'put', 'patch', 'delete', 'options', 'head', 'route', 'api_route', 'websocket']);

const DJANGO_FIELD_TYPES: Record<string, string> = {
  CharField: 'str',
  TextField: 'str',
  EmailField: 'str',
  SlugField: 'str',
  URLField: 'str',
  UUIDField: 'str',
  FilePathField: 'str',
  IntegerField: 'int',
  BigIntegerField: 'int',
  SmallIntegerField: 'int',
  PositiveIntegerField: 'int',
  PositiveSmallIntegerField: 'int',
  PositiveBigIntegerField: 'int',
  AutoField: 'int',
  BigAutoField: 'int',
  FloatField: 'float',
  DecimalField: 'float',
  BooleanField: 'bool',
  NullBooleanField: 'bool',
  BinaryField: 'bytes',
  JSONField: 'dict',
  DateField: 'str',
  DateTimeField: 'str',
  TimeField: 'str',
  DurationField: 'str',
  ManyToManyField: 'list',
};

function stringLiteralValue(expr: Expr | undefined): string | undefined {
  if (!expr || expr.kind !== 'Literal' || expr.type !== 'str' || expr.parts) {
    return undefined;
  }
  const q = expr.raw.search(/['"]/);
  if (q < 0) return undefined;
  const quote = expr.raw[q];
  const triple = expr.raw[q + 1] === quote && expr.raw[q + 2] === quote;
  const delim = triple ? quote.repeat(3) : quote;
  if (expr.raw.length < q + delim.length * 2 || !expr.raw.endsWith(delim)) {
    return undefined;
  }
  return expr.raw.slice(q + delim.length, -delim.length);
}

/** Infers the Python attribute type of a Django `models.<Field>(...)` assignment RHS. */
export function djangoFieldType(value: Expr | undefined, src: string): string | undefined {
  if (!value || value.kind !== 'Call') {
    return undefined;
  }
  const fieldName = value.callee.kind === 'Attribute' ? value.callee.name.name
    : value.callee.kind === 'Name' ? value.callee.name : undefined;
  if (!fieldName) {
    return undefined;
  }
  if (fieldName === 'ForeignKey' || fieldName === 'OneToOneField') {
    const firstArg = value.args.find((a) => a.name?.name === 'to')?.value
      ?? value.args.find((a) => !a.name)?.value;
    if (!firstArg) return 'object';
    if (firstArg.kind === 'Name' || firstArg.kind === 'Attribute') {
      return src.slice(firstArg.start, firstArg.end).trim();
    }
    const strModel = stringLiteralValue(firstArg);
    return strModel ? strModel.split('.').pop() : 'object';
  }
  return Object.prototype.hasOwnProperty.call(DJANGO_FIELD_TYPES, fieldName)
    ? DJANGO_FIELD_TYPES[fieldName]
    : undefined;
}

/** Returns true if a class definition inherits from a Django `Model` base. */
export function isDjangoModelClass(cls: ClassDef, src: string): boolean {
  return cls.bases.some((b) => {
    const text = src.slice(b.value.start, b.value.end).trim();
    return text === 'Model' || text.endsWith('.Model');
  });
}

/** Returns true if a function is decorated with `@pytest.fixture` or `@fixture`. */
export function isPytestFixture(fn: FunctionDef, src: string): boolean {
  return fn.decorators.some((dec) => {
    const expr = dec.expr.kind === 'Call' ? dec.expr.callee : dec.expr;
    const text = src.slice(expr.start, expr.end).trim();
    return text === 'fixture' || text.endsWith('.fixture');
  });
}

/** Extracts FastAPI/Flask routes, Django URL names, and template paths from a module. */
export function extractFrameworkKeys(mod: Module): FrameworkKeyUse[] {
  const out: FrameworkKeyUse[] = [];

  walk(mod, (node) => {
    if (node.kind === 'FunctionDef') {
      for (const dec of node.decorators) {
        if (dec.expr.kind === 'Call' && dec.expr.callee.kind === 'Attribute') {
          const method = dec.expr.callee.name.name;
          if (HTTP_METHODS.has(method)) {
            const pathArg = dec.expr.args.find((a) => a.name?.name === 'path' || a.name?.name === 'rule')?.value
              ?? dec.expr.args.find((a) => !a.name)?.value;
            const pathVal = stringLiteralValue(pathArg);
            if (pathArg && pathVal !== undefined) {
              out.push({
                kind: 'route',
                name: pathVal,
                declares: true,
                detail: `${method.toUpperCase()} ${node.name.name}`,
                start: pathArg.start,
                end: pathArg.end,
              });
            }
          }
        }
      }
    } else if (node.kind === 'Call') {
      collectCallKeys(node, out);
    }
  });

  return out;
}

function collectCallKeys(call: Call, out: FrameworkKeyUse[]): void {
  const calleeName = call.callee.kind === 'Name' ? call.callee.name
    : call.callee.kind === 'Attribute' ? call.callee.name.name : undefined;
  if (!calleeName) return;

  // Django URL declarations: `path("users/", view, name="user-list")` / `re_path(...)`
  if (calleeName === 'path' || calleeName === 're_path' || calleeName === 'url') {
    const nameArg = call.args.find((a) => a.name?.name === 'name')?.value;
    const urlName = stringLiteralValue(nameArg);
    const routePattern = stringLiteralValue(call.args[0]?.value);
    if (nameArg && urlName) {
      out.push({
        kind: 'url',
        name: urlName,
        declares: true,
        detail: routePattern,
        start: nameArg.start,
        end: nameArg.end,
      });
    }
  }

  // Django / Flask URL references: `reverse("user-list")`, `reverse_lazy(...)`, `redirect(...)`, `url_for(...)`
  if (calleeName === 'reverse' || calleeName === 'reverse_lazy' || calleeName === 'redirect' || calleeName === 'url_for') {
    const arg0 = call.args[0]?.value;
    const val = stringLiteralValue(arg0);
    if (arg0 && val && !val.startsWith('http://') && !val.startsWith('https://') && !val.startsWith('/')) {
      out.push({ kind: 'url', name: val, declares: false, start: arg0.start, end: arg0.end });
    }
  }

  // Flask / FastAPI / Django template renders: `render_template("index.html")`, `render(request, "home.html")`
  if (calleeName === 'render_template' || calleeName === 'get_template') {
    const arg = call.args.find((a) => !a.name)?.value;
    const tpl = stringLiteralValue(arg);
    if (arg && tpl && /\.(?:html|htm|j2|jinja2?|txt)$/i.test(tpl)) {
      out.push({ kind: 'template', name: tpl, declares: false, start: arg.start, end: arg.end });
    }
  } else if (calleeName === 'TemplateResponse') {
    const candidates = [
      call.args.find((a) => a.name?.name === 'name')?.value,
      call.args[1]?.value,
      call.args[0]?.value,
    ];
    for (const arg of candidates) {
      const tpl = stringLiteralValue(arg);
      if (arg && tpl && /\.(?:html|htm|j2|jinja2?|txt)$/i.test(tpl)) {
        out.push({ kind: 'template', name: tpl, declares: false, start: arg.start, end: arg.end });
        break;
      }
    }
  } else if (calleeName === 'render' && call.args.length >= 2) {
    const arg1 = call.args[1]?.value;
    const tpl = stringLiteralValue(arg1);
    if (arg1 && tpl && /\.(?:html|htm|j2|jinja2?|txt)$/i.test(tpl)) {
      out.push({ kind: 'template', name: tpl, declares: false, start: arg1.start, end: arg1.end });
    }
  }
}

export function frameworkKeyAt(keys: readonly FrameworkKeyUse[], offset: number): FrameworkKeyUse | undefined {
  return keys.find((k) => k.start <= offset && offset <= k.end);
}
