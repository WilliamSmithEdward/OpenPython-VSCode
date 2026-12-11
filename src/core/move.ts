/**
 * Pure helper for updating `import` / `from ... import ...` statements across
 * the workspace when a Python module is moved or renamed in the Explorer.
 */
import type { Edit } from './actions';
import { walk } from './ast';
import type { Doc } from './service';

export function rewriteModuleImports(doc: Doc, oldModule: string, newModule: string): Edit[] {
  if (!oldModule || !newModule || oldModule === newModule) {
    return [];
  }
  const edits: Edit[] = [];
  walk(doc.module, (stmt) => {
    if (stmt.kind === 'ImportFrom' && stmt.level === 0 && stmt.module.length > 0) {
      const mod = stmt.module.map((i) => i.name).join('.');
      if (mod === oldModule || mod.startsWith(`${oldModule}.`)) {
        const updated = newModule + mod.slice(oldModule.length);
        edits.push({ start: stmt.module[0].start, end: stmt.module[stmt.module.length - 1].end, text: updated });
      }
      return false;
    }
    if (stmt.kind === 'Import') {
      for (const alias of stmt.names) {
        const mod = alias.name.map((i) => i.name).join('.');
        if (mod === oldModule || mod.startsWith(`${oldModule}.`)) {
          const updated = newModule + mod.slice(oldModule.length);
          edits.push({ start: alias.name[0].start, end: alias.name[alias.name.length - 1].end, text: updated });
        }
      }
      return false;
    }
  });
  return edits;
}
