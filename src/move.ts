/**
 * Updates `import` / `from ... import ...` statements across the workspace when
 * a Python file is moved or renamed in the Explorer.
 */
import * as vscode from 'vscode';
import { rewriteModuleImports } from './core/move';
import { rangeOf, type Workspace } from './workspace';

export function registerMove(workspace: Workspace): vscode.Disposable[] {
  return [
    vscode.workspace.onDidRenameFiles(async (event) => {
      const mode = vscode.workspace.getConfiguration('openpython.files').get<'prompt' | 'always' | 'never'>('updateImports', 'prompt');
      if (mode === 'never') {
        return;
      }
      const moved: { oldMod: string; newMod: string }[] = [];
      for (const f of event.files) {
        const bothPy = f.oldUri.path.endsWith('.py') && f.newUri.path.endsWith('.py');
        let isDir = false;
        if (!bothPy && !/\.\w+$/.test(f.newUri.path)) {
          const stat = await Promise.resolve(vscode.workspace.fs.stat(f.newUri)).catch(() => undefined);
          isDir = Boolean(stat && (stat.type & vscode.FileType.Directory));
        }
        if (bothPy || isDir) {
          const oldMod = workspace.moduleNameFor(f.oldUri);
          const newMod = workspace.moduleNameFor(f.newUri);
          if (oldMod && newMod && oldMod !== newMod) {
            moved.push({ oldMod, newMod });
          }
        }
      }

      if (moved.length === 0) {
        return;
      }

      const edit = new vscode.WorkspaceEdit();
      let editCount = 0;
      const names = moved.map((m) => m.oldMod.split('.').pop()!);
      await workspace.eachMentioning(names, undefined, (doc) => {
        for (const { oldMod, newMod } of moved) {
          const edits = rewriteModuleImports(doc, oldMod, newMod);
          for (const e of edits) {
            edit.replace(vscode.Uri.parse(doc.uri), rangeOf(doc, e), e.text);
            editCount++;
          }
        }
      });

      if (editCount === 0) {
        return;
      }
      if (mode === 'prompt') {
        const update = vscode.l10n.t('Update Imports');
        const choice = await vscode.window.showInformationMessage(
          vscode.l10n.t('Update {0} import(s) for moved Python module(s)?', editCount),
          update,
        );
        if (choice !== update) {
          return;
        }
      }
      await vscode.workspace.applyEdit(edit);
    }),
  ];
}
