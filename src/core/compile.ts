/**
 * CPython compile-time rules for code that parses cleanly.
 *
 * Mirrors OpenPHP's `compile.ts`: only runs on a tree with zero parse errors,
 * and reports only errors CPython's compiler unconditionally refuses (never
 * guessing about runtime behavior or other files).
 */
import { eachChild, type Call, type Comprehension, type FunctionDef, type Lambda, type Module, type Node, type Param, type Return, type SyntaxError, type Try } from './ast';

interface Scope {
  kind: 'module' | 'class' | 'function' | 'async_function';
  inLoop: boolean;
  inTry: boolean;
  allowAwait: boolean;
  paramNames: Set<string>;
  asyncGenState?: { hasYield: boolean; returnValues: Return[] };
}

function checkParams(params: readonly Param[], errors: SyntaxError[]): void {
  const seen = new Set<string>();
  let seenDefault = false;
  let seenKwOnly = false;
  let seenVarArgs = false;
  let seenKwArgs = false;

  for (const param of params) {
    if (param.name.name) {
      if (seen.has(param.name.name)) {
        errors.push({ message: `Duplicate argument '${param.name.name}' in function definition`, start: param.name.start, end: param.name.end });
      }
      seen.add(param.name.name);
    }
    if (param.star === '*') {
      if (seenKwArgs) {
        errors.push({ message: 'Parameter cannot follow **kwargs', start: param.start, end: param.end });
      }
      if (seenVarArgs) {
        errors.push({ message: 'Duplicate *args parameter in function definition', start: param.start, end: param.end });
      }
      seenVarArgs = true;
      seenKwOnly = true;
      if (param.default) {
        errors.push({ message: 'Var-positional parameter cannot have a default value', start: param.default.start, end: param.default.end });
      }
      continue;
    }
    if (param.star === '**') {
      if (seenKwArgs) {
        errors.push({ message: 'Duplicate **kwargs parameter in function definition', start: param.start, end: param.end });
      }
      seenKwArgs = true;
      if (param.default) {
        errors.push({ message: 'Var-keyword parameter cannot have a default value', start: param.default.start, end: param.default.end });
      }
      continue;
    }
    if (seenKwArgs) {
      errors.push({ message: 'Parameter cannot follow **kwargs', start: param.start, end: param.end });
    }
    if (param.kwOnly) {
      seenKwOnly = true;
    }
    if (!seenKwOnly) {
      if (param.default) {
        seenDefault = true;
      } else if (seenDefault) {
        errors.push({ message: 'Parameter without a default follows parameter with a default', start: param.start, end: param.end });
      }
    }
  }
}

function checkCallArgs(call: Call, errors: SyntaxError[]): void {
  const seenKwNames = new Set<string>();
  let seenKw = false;
  let seenKwStar = false;
  for (const arg of call.args) {
    if (arg.star === '**') {
      seenKwStar = true;
    } else if (arg.star === '*') {
      if (seenKwStar) {
        errors.push({ message: 'Iterable argument unpacking follows keyword argument unpacking', start: arg.start, end: arg.end });
      }
    } else if (arg.name && arg.name.name) {
      seenKw = true;
      if (seenKwNames.has(arg.name.name)) {
        errors.push({ message: `Keyword argument repeated: '${arg.name.name}'`, start: arg.name.start, end: arg.name.end });
      }
      seenKwNames.add(arg.name.name);
    } else if (seenKw || seenKwStar) {
      errors.push({ message: 'Positional argument follows keyword argument', start: arg.start, end: arg.end });
    }
  }
}

function checkTry(node: Try, errors: SyntaxError[]): void {
  let hasStar = false;
  let hasPlain = false;
  for (let i = 0; i < node.handlers.length; i++) {
    const h = node.handlers[i];
    if (h.star) {
      hasStar = true;
      if (!h.type) {
        errors.push({ message: "Bare 'except*:' is not allowed", start: h.start, end: h.end });
      }
    } else {
      hasPlain = true;
      if (!h.type && i < node.handlers.length - 1) {
        errors.push({ message: "Default 'except:' must be last", start: h.start, end: h.end });
      }
    }
  }
  if (hasStar && hasPlain) {
    errors.push({ message: "Cannot have both 'except' and 'except*' on the same 'try'", start: node.start, end: node.end });
  }
}

export function compileErrors(module: Module): SyntaxError[] {
  const errors: SyntaxError[] = [];

  // `from __future__ import ...` must appear before any non-docstring, non-__future__ statement.
  let futureAllowed = true;
  for (let i = 0; i < module.body.length; i++) {
    const s = module.body[i];
    if (i === 0 && s.kind === 'ExprStmt' && s.value.kind === 'Literal' && s.value.type === 'str' && !s.value.parts) {
      continue;
    }
    const isFuture = s.kind === 'ImportFrom' && !s.lazy && s.level === 0 && s.module.length === 1 && s.module[0].name === '__future__';
    if (isFuture) {
      if (!futureAllowed) {
        errors.push({ message: 'from __future__ imports must occur at the beginning of the file', start: s.start, end: s.end });
      }
    } else {
      futureAllowed = false;
    }
  }

  type Frame =
    | { node: Node; scope: Scope }
    | { finalizeAsyncGen: { hasYield: boolean; returnValues: Return[] } };

  const stack: Frame[] = [{ node: module, scope: { kind: 'module', inLoop: false, inTry: false, allowAwait: false, paramNames: new Set() } }];
  const pushChildren = (node: Node, scope: Scope): void => {
    const base = stack.length;
    eachChild(node, (child) => {
      stack.push({ node: child, scope });
    });
    for (let lo = base, hi = stack.length - 1; lo < hi; lo++, hi--) {
      const tmp = stack[lo];
      stack[lo] = stack[hi];
      stack[hi] = tmp;
    }
  };
  const pushList = (nodes: readonly Node[], scope: Scope): void => {
    for (let i = nodes.length - 1; i >= 0; i--) {
      stack.push({ node: nodes[i], scope });
    }
  };

  while (stack.length > 0) {
    const frame = stack.pop()!;
    if ('finalizeAsyncGen' in frame) {
      if (frame.finalizeAsyncGen.hasYield) {
        for (const ret of frame.finalizeAsyncGen.returnValues) {
          errors.push({ message: "'return' with value in async generator", start: ret.start, end: ret.end });
        }
      }
      continue;
    }
    const { node, scope } = frame;
    switch (node.kind) {
      case 'FunctionDef': {
        const fn = node as FunctionDef;
        checkParams(fn.params, errors);
        const asyncGenState = fn.isAsync ? { hasYield: false, returnValues: [] as Return[] } : undefined;
        const inner: Scope = {
          kind: fn.isAsync ? 'async_function' : 'function',
          inLoop: false,
          inTry: false,
          allowAwait: fn.isAsync,
          paramNames: new Set(fn.params.map((p) => p.name.name).filter(Boolean)),
          asyncGenState,
        };
        if (asyncGenState) {
          stack.push({ finalizeAsyncGen: asyncGenState });
        }
        pushList(fn.body, inner);
        // Decorators, defaults, annotations, and return type evaluate in the enclosing scope.
        if (fn.returns) {
          stack.push({ node: fn.returns, scope });
        }
        for (let i = fn.params.length - 1; i >= 0; i--) {
          const p = fn.params[i];
          if (p.default) stack.push({ node: p.default, scope });
          if (p.annotation) stack.push({ node: p.annotation, scope });
        }
        pushList(fn.typeParams, scope);
        pushList(fn.decorators, scope);
        break;
      }
      case 'Lambda': {
        const lam = node as Lambda;
        checkParams(lam.params, errors);
        const inner: Scope = {
          kind: 'function',
          inLoop: false,
          inTry: false,
          allowAwait: false,
          paramNames: new Set(lam.params.map((p) => p.name.name).filter(Boolean)),
        };
        stack.push({ node: lam.body, scope: inner });
        for (let i = lam.params.length - 1; i >= 0; i--) {
          if (lam.params[i].default) {
            stack.push({ node: lam.params[i].default!, scope });
          }
        }
        break;
      }
      case 'ClassDef': {
        const inner: Scope = { kind: 'class', inLoop: false, inTry: false, allowAwait: false, paramNames: new Set() };
        pushList(node.body, inner);
        pushList(node.bases, scope);
        pushList(node.typeParams, scope);
        pushList(node.decorators, scope);
        break;
      }
      case 'For': {
        if (node.isAsync && scope.kind !== 'async_function') {
          errors.push({ message: "'async for' outside async function", start: node.start, end: node.start + 9 });
        }
        const loopScope: Scope = { ...scope, inLoop: true };
        pushList(node.orelse, scope);
        pushList(node.body, loopScope);
        stack.push({ node: node.iter, scope });
        stack.push({ node: node.target, scope });
        break;
      }
      case 'While': {
        const loopScope: Scope = { ...scope, inLoop: true };
        pushList(node.orelse, scope);
        pushList(node.body, loopScope);
        stack.push({ node: node.test, scope });
        break;
      }
      case 'With': {
        if (node.isAsync && scope.kind !== 'async_function') {
          errors.push({ message: "'async with' outside async function", start: node.start, end: node.start + 10 });
        }
        pushChildren(node, scope);
        break;
      }
      case 'Return': {
        if (scope.kind !== 'function' && scope.kind !== 'async_function') {
          errors.push({ message: "'return' outside function", start: node.start, end: node.end });
        } else if (scope.kind === 'async_function' && node.value && scope.asyncGenState) {
          scope.asyncGenState.returnValues.push(node);
        }
        pushChildren(node, scope);
        break;
      }
      case 'Yield': {
        if (scope.kind !== 'function' && scope.kind !== 'async_function') {
          errors.push({ message: "'yield' outside function", start: node.start, end: node.end });
        } else if (node.from && scope.kind === 'async_function') {
          errors.push({ message: "'yield from' inside async function", start: node.start, end: node.end });
        }
        if (scope.kind === 'async_function' && scope.asyncGenState) {
          scope.asyncGenState.hasYield = true;
        }
        pushChildren(node, scope);
        break;
      }
      case 'Await': {
        if (!scope.allowAwait) {
          errors.push({ message: "'await' outside async function", start: node.start, end: node.end });
        }
        pushChildren(node, scope);
        break;
      }
      case 'Comprehension': {
        const comp = node as Comprehension;
        const innerScope: Scope = comp.compKind === 'gen' ? { ...scope, allowAwait: true } : scope;
        if (comp.value) stack.push({ node: comp.value, scope: innerScope });
        if (comp.element) stack.push({ node: comp.element, scope: innerScope });
        for (let i = comp.clauses.length - 1; i >= 0; i--) {
          const cl = comp.clauses[i];
          if (cl.isAsync && !innerScope.allowAwait) {
            errors.push({ message: "'async for' outside async function", start: cl.start, end: cl.start + 9 });
          }
          pushList(cl.ifs, innerScope);
          stack.push({ node: cl.target, scope: innerScope });
          stack.push({ node: cl.iter, scope: i === 0 ? scope : innerScope });
        }
        break;
      }
      case 'Break': {
        if (!scope.inLoop) {
          errors.push({ message: "'break' outside loop", start: node.start, end: node.end });
        }
        break;
      }
      case 'Continue': {
        if (!scope.inLoop) {
          errors.push({ message: "'continue' not properly in loop", start: node.start, end: node.end });
        }
        break;
      }
      case 'Nonlocal': {
        if (scope.kind === 'module') {
          errors.push({ message: 'nonlocal declaration not allowed at module level', start: node.start, end: node.end });
        } else {
          for (const id of node.names) {
            if (scope.paramNames.has(id.name)) {
              errors.push({ message: `name '${id.name}' is parameter and nonlocal`, start: id.start, end: id.end });
            }
          }
        }
        break;
      }
      case 'Global': {
        for (const id of node.names) {
          if (scope.paramNames.has(id.name)) {
            errors.push({ message: `name '${id.name}' is parameter and global`, start: id.start, end: id.end });
          }
        }
        break;
      }
      case 'Import': {
        if (node.lazy) {
          if (scope.kind === 'function' || scope.kind === 'async_function') {
            errors.push({ message: 'lazy import not allowed inside functions', start: node.start, end: node.end });
          } else if (scope.kind === 'class') {
            errors.push({ message: 'lazy import not allowed inside classes', start: node.start, end: node.end });
          } else if (scope.inTry) {
            errors.push({ message: 'lazy import not allowed inside try/except blocks', start: node.start, end: node.end });
          }
        }
        break;
      }
      case 'ImportFrom': {
        if (node.lazy) {
          if (scope.kind === 'function' || scope.kind === 'async_function') {
            errors.push({ message: 'lazy import not allowed inside functions', start: node.start, end: node.end });
          } else if (scope.kind === 'class') {
            errors.push({ message: 'lazy import not allowed inside classes', start: node.start, end: node.end });
          } else if (scope.inTry) {
            errors.push({ message: 'lazy import not allowed inside try/except blocks', start: node.start, end: node.end });
          } else if (node.names.some((a) => a.star)) {
            errors.push({ message: 'lazy from ... import * is not allowed', start: node.start, end: node.end });
          } else if (node.level === 0 && node.module.length === 1 && node.module[0].name === '__future__') {
            errors.push({ message: 'lazy from __future__ import is not allowed', start: node.start, end: node.end });
          }
        }
        break;
      }
      case 'Call': {
        checkCallArgs(node, errors);
        pushChildren(node, scope);
        break;
      }
      case 'Try': {
        checkTry(node, errors);
        const tryScope: Scope = { ...scope, inTry: true };
        pushChildren(node, tryScope);
        break;
      }
      default:
        pushChildren(node, scope);
    }
  }

  return errors;
}
