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

/** Snapshots the imports referenced inside `copiedRange` of `fromDoc` (survives Cut / later edits). */
export function snapshotCopiedImports(fromDoc: Doc, copiedRange: { start: number; end: number }): CopiedImport[] {
  const usedInSnippet = new Set<string>();
  walk(fromDoc.module, (node) => {
    if (node.end < copiedRange.start || node.start > copiedRange.end) {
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
  for (const imp of fromDoc.info.imports) {
    if (imp.star || imp.level > 0 || !usedInSnippet.has(imp.local)) {
      continue;
    }
    if (imp.importedName) {
      const alias = imp.local !== imp.importedName ? ` as ${imp.local}` : '';
      out.push({ local: imp.local, line: `from ${imp.module} import ${imp.importedName}${alias}` });
    } else {
      const top = imp.module.split('.')[0];
      const alias = imp.local !== top ? ` as ${imp.local}` : '';
      out.push({ local: imp.local, line: `import ${imp.module}${alias}` });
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
