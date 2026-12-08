/**
 * Pure helper for Paste with Imports: determines which imported symbols from a
 * source Python file are referenced in a copied snippet and missing in the
 * destination file, and produces the `from ... import ...` lines to insert.
 */
import { importInsertOffset, type Edit } from './actions';
import { walk } from './ast';
import type { Doc } from './service';

export function pasteImportEdits(fromDoc: Doc, copiedRange: { start: number; end: number }, toDoc: Doc): Edit[] {
  if (fromDoc.uri === toDoc.uri) {
    return [];
  }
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

  const alreadyInDest = new Set<string>([
    ...toDoc.info.symbols.map((s) => s.name),
    ...toDoc.info.imports.map((i) => i.local),
  ]);

  const linesToAdd: string[] = [];
  for (const imp of fromDoc.info.imports) {
    if (imp.star || imp.level > 0 || !usedInSnippet.has(imp.local) || alreadyInDest.has(imp.local)) {
      continue;
    }
    if (imp.importedName) {
      const alias = imp.local !== imp.importedName ? ` as ${imp.local}` : '';
      linesToAdd.push(`from ${imp.module} import ${imp.importedName}${alias}`);
    } else {
      const top = imp.module.split('.')[0];
      const alias = imp.local !== top ? ` as ${imp.local}` : '';
      linesToAdd.push(`import ${imp.module}${alias}`);
    }
  }

  if (linesToAdd.length === 0) {
    return [];
  }
  const ins = importInsertOffset(toDoc);
  return [{ start: ins.offset, end: ins.offset, text: `${ins.prefix}${linesToAdd.join('\n')}${ins.suffix}` }];
}
