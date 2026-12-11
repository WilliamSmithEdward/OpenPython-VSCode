/**
 * Pure helper for Paste with Imports: determines which imported symbols from a
 * source Python file are referenced in a copied snippet and missing in the
 * destination file, and produces the `from ... import ...` lines to insert.
 */
import { importInsertOffset, type Edit } from './actions';
import { walk } from './ast';
import type { Doc } from './service';

export interface CopiedImport {
  local: string;
  line: string;
}

function resolveRelativeImport(fromDoc: Doc, modulePath: string, level: number): string | undefined {
  if (level === 0) {
    return modulePath;
  }
  const isPackageInit = /\/__init__\.pyi?$/i.test(fromDoc.uri);
  const parts = fromDoc.info.moduleName ? fromDoc.info.moduleName.split('.') : [];
  const base = isPackageInit ? parts : parts.slice(0, -1);
  const up = level - 1;
  if (up > base.length) {
    return undefined;
  }
  const prefix = base.slice(0, base.length - up);
  const resolved = modulePath ? [...prefix, modulePath].join('.') : prefix.join('.');
  return resolved || undefined;
}

/** Snapshots the imports referenced inside `copiedRange` of `fromDoc` (survives Cut / later edits). */
export function snapshotCopiedImports(fromDoc: Doc, copiedRange: { start: number; end: number }): CopiedImport[] {
  const usedInSnippet = new Set<string>();
  walk(fromDoc.module, (node) => {
    if (node.end <= copiedRange.start || node.start >= copiedRange.end) {
      return false;
    }
    if (node.kind === 'Name') {
      usedInSnippet.add(node.name);
    }
  });
  if (usedInSnippet.size === 0) {
    return [];
  }
  const out: CopiedImport[] = [];
  const seenLocals = new Set<string>();
  for (const imp of fromDoc.info.imports) {
    if (imp.star || !usedInSnippet.has(imp.local) || seenLocals.has(imp.local)) {
      continue;
    }
    const resolvedMod = resolveRelativeImport(fromDoc, imp.module, imp.level);
    if (!resolvedMod) {
      continue;
    }
    seenLocals.add(imp.local);
    if (imp.importedName) {
      const alias = imp.local !== imp.importedName ? ` as ${imp.local}` : '';
      out.push({ local: imp.local, line: `from ${resolvedMod} import ${imp.importedName}${alias}` });
    } else {
      const top = resolvedMod.split('.')[0];
      const alias = imp.local !== top ? ` as ${imp.local}` : '';
      out.push({ local: imp.local, line: `import ${resolvedMod}${alias}` });
    }
  }
  return out;
}

export function pasteImportEditsFromSnapshot(sourceUri: string, imports: readonly CopiedImport[], toDoc: Doc): Edit[] {
  if (sourceUri === toDoc.uri || imports.length === 0) {
    return [];
  }
  const linesToAdd = imports
    .filter((imp) => !toDoc.info.symbolsByName.has(imp.local) && !toDoc.info.importsByLocal.has(imp.local))
    .map((imp) => imp.line);
  if (linesToAdd.length === 0) {
    return [];
  }
  const ins = importInsertOffset(toDoc);
  return [{ start: ins.offset, end: ins.offset, text: `${ins.prefix}${linesToAdd.join('\n')}${ins.suffix}` }];
}

export function pasteImportEdits(fromDoc: Doc, copiedRange: { start: number; end: number }, toDoc: Doc): Edit[] {
  if (fromDoc.uri === toDoc.uri) {
    return [];
  }
  return pasteImportEditsFromSnapshot(fromDoc.uri, snapshotCopiedImports(fromDoc, copiedRange), toDoc);
}
