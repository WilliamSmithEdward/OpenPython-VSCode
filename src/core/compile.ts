/**
 * CPython compile-time rules for code that parses cleanly.
 *
 * Mirrors OpenPHP's `compile.ts`: only runs on a tree with zero parse errors,
 * and reports only errors CPython's compiler unconditionally refuses (never
 * guessing about runtime behavior or other files).
 */
import { eachChild, type Call, type FunctionDef, type Lambda, type Module, type Node, type Param, type SyntaxError, type Try } from './ast';

interface Scope {
  kind: 'module' | 'class' | 'function' | 'async_function';
  inLoop: boolean;
  inTry: boolean;
  paramNames: Set<string>;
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
  const seenKw = new Set<string>();
  for (const arg of call.args) {
    if (arg.name && arg.name.name) {
      if (seenKw.has(arg.name.name)) {
        errors.push({ message: `Keyword argument repeated: '${arg.name.name}'`, start: arg.name.start, end: arg.name.end });
      }
      seenKw.add(arg.name.name);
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

  const visit = (node: Node, scope: Scope): void => {
    switch (node.kind) {
      case 'FunctionDef': {
        const fn = node as FunctionDef;
        checkParams(fn.params, errors);
        // Decorators, defaults, annotations, and return type evaluate in the enclosing scope.
        for (const dec of fn.decorators) {
          visit(dec, scope);
        }
        for (const tp of fn.typeParams) {
          visit(tp, scope);
        }
        for (const p of fn.params) {
          if (p.annotation) {
            visit(p.annotation, scope);
          }
          if (p.default) {
            visit(p.default, scope);
          }
        }
        if (fn.returns) {
          visit(fn.returns, scope);
        }
        const inner: Scope = {
          kind: fn.isAsync ? 'async_function' : 'function',
          inLoop: false,
          inTry: false,
          paramNames: new Set(fn.params.map((p) => p.name.name).filter(Boolean)),
        };
        for (const stmt of fn.body) {
          visit(stmt, inner);
        }
        return;
      }
      case 'Lambda': {
        const lam = node as Lambda;
        checkParams(lam.params, errors);
        for (const p of lam.params) {
          if (p.default) {
            visit(p.default, scope);
          }
        }
        const inner: Scope = {
          kind: 'function',
          inLoop: false,
          inTry: false,
          paramNames: new Set(lam.params.map((p) => p.name.name).filter(Boolean)),
        };
        visit(lam.body, inner);
        return;
      }
      case 'ClassDef': {
        for (const dec of node.decorators) {
          visit(dec, scope);
        }
        for (const tp of node.typeParams) {
          visit(tp, scope);
        }
        for (const base of node.bases) {
          visit(base, scope);
        }
        const inner: Scope = { kind: 'class', inLoop: false, inTry: false, paramNames: new Set() };
        for (const stmt of node.body) {
          visit(stmt, inner);
        }
        return;
      }
      case 'For': {
        if (node.isAsync && scope.kind !== 'async_function') {
          errors.push({ message: "'async for' outside async function", start: node.start, end: node.start + 9 });
        }
        visit(node.target, scope);
        visit(node.iter, scope);
        const loopScope: Scope = { ...scope, inLoop: true };
        for (const stmt of node.body) {
          visit(stmt, loopScope);
        }
        for (const stmt of node.orelse) {
          visit(stmt, scope);
        }
        return;
      }
      case 'While': {
        visit(node.test, scope);
        const loopScope: Scope = { ...scope, inLoop: true };
        for (const stmt of node.body) {
          visit(stmt, loopScope);
        }
        for (const stmt of node.orelse) {
          visit(stmt, scope);
        }
        return;
      }
      case 'With': {
        if (node.isAsync && scope.kind !== 'async_function') {
          errors.push({ message: "'async with' outside async function", start: node.start, end: node.start + 10 });
        }
        eachChild(node, (child) => visit(child, scope));
        return;
      }
      case 'Return': {
        if (scope.kind !== 'function' && scope.kind !== 'async_function') {
          errors.push({ message: "'return' outside function", start: node.start, end: node.end });
        }
        eachChild(node, (child) => visit(child, scope));
        return;
      }
      case 'Yield': {
        if (scope.kind !== 'function' && scope.kind !== 'async_function') {
          errors.push({ message: "'yield' outside function", start: node.start, end: node.end });
        } else if (node.from && scope.kind === 'async_function') {
          errors.push({ message: "'yield from' inside async function", start: node.start, end: node.end });
        }
        eachChild(node, (child) => visit(child, scope));
        return;
      }
      case 'Await': {
        if (scope.kind !== 'async_function') {
          errors.push({ message: "'await' outside async function", start: node.start, end: node.end });
        }
        eachChild(node, (child) => visit(child, scope));
        return;
      }
      case 'Break': {
        if (!scope.inLoop) {
          errors.push({ message: "'break' outside loop", start: node.start, end: node.end });
        }
        return;
      }
      case 'Continue': {
        if (!scope.inLoop) {
          errors.push({ message: "'continue' not properly in loop", start: node.start, end: node.end });
        }
        return;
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
        return;
      }
      case 'Global': {
        for (const id of node.names) {
          if (scope.paramNames.has(id.name)) {
            errors.push({ message: `name '${id.name}' is parameter and global`, start: id.start, end: id.end });
          }
        }
        return;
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
        return;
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
        return;
      }
      case 'Call': {
        checkCallArgs(node, errors);
        eachChild(node, (child) => visit(child, scope));
        return;
      }
      case 'Try': {
        checkTry(node, errors);
        const tryScope: Scope = { ...scope, inTry: true };
        eachChild(node, (child) => visit(child, tryScope));
        return;
      }
      default:
        eachChild(node, (child) => visit(child, scope));
    }
  };

  visit(module, { kind: 'module', inLoop: false, inTry: false, paramNames: new Set() });
  return errors;
}
