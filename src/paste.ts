/**
 * Paste with Imports: remembers the source file & range on copy and adds any
 * missing `import` / `from ... import ...` lines when pasted into another Python file.
 * Uses VS Code 1.97+'s `registerDocumentPasteEditProvider` via runtime feature detection
 * so the extension remains compatible with `engines.vscode: ^1.95.0`.
 */
import * as vscode from 'vscode';
import { pasteImportEditsFromSnapshot, snapshotCopiedImports, type CopiedImport } from './core/paste';
import { rangeOf, type Workspace } from './workspace';

const MIME = 'application/vnd.openpython.copy';

interface PasteApi {
  registerDocumentPasteEditProvider?: (
    selector: vscode.DocumentSelector,
    provider: {
      prepareDocumentPaste(document: vscode.TextDocument, ranges: readonly vscode.Range[], dataTransfer: vscode.DataTransfer): void;
      provideDocumentPasteEdits(document: vscode.TextDocument, ranges: readonly vscode.Range[], dataTransfer: vscode.DataTransfer): Promise<unknown[] | undefined>;
    },
    metadata: { copyMimeTypes: string[]; pasteMimeTypes: string[]; providedPasteEditKinds: unknown[] },
  ) => vscode.Disposable;
}

interface PasteConstructors {
  DocumentPasteEdit?: new (insertText: string, title: string, kind: unknown) => { additionalEdit?: vscode.WorkspaceEdit };
  DocumentDropOrPasteEditKind?: { Empty: unknown };
}

export function registerPaste(workspace: Workspace): { disposables: vscode.Disposable[] } {
  const languages = vscode.languages as unknown as PasteApi;
  const ctors = vscode as unknown as PasteConstructors;
  if (!languages.registerDocumentPasteEditProvider || !ctors.DocumentPasteEdit || !ctors.DocumentDropOrPasteEditKind) {
    return { disposables: [] };
  }
  const PasteEdit = ctors.DocumentPasteEdit;
  const emptyKind = ctors.DocumentDropOrPasteEditKind.Empty;

  return {
    disposables: [
      languages.registerDocumentPasteEditProvider({ language: 'python' }, {
        prepareDocumentPaste(document, ranges, dataTransfer) {
          if (ranges.length === 0) return;
          const fromDoc = workspace.doc(document);
          const imports: CopiedImport[] = [];
          const seen = new Set<string>();
          for (const range of ranges) {
            const effective = range.isEmpty ? document.lineAt(range.start.line).range : range;
            for (const imp of snapshotCopiedImports(fromDoc, {
              start: document.offsetAt(effective.start),
              end: document.offsetAt(effective.end),
            })) {
              if (!seen.has(imp.local)) {
                seen.add(imp.local);
                imports.push(imp);
              }
            }
          }
          if (imports.length === 0) return;
          dataTransfer.set(MIME, new vscode.DataTransferItem(JSON.stringify({
            uri: document.uri.toString(),
            imports,
          })));
        },
        async provideDocumentPasteEdits(document, ranges, dataTransfer) {
          if (ranges.length > 1) {
            return undefined;
          }
          if (!vscode.workspace.getConfiguration('openpython.paste', document.uri).get<boolean>('addImports', true)) {
            return undefined;
          }
          const raw = await dataTransfer.get(MIME)?.asString();
          const plain = await dataTransfer.get('text/plain')?.asString();
          if (!raw || plain === undefined) {
            return undefined;
          }
          try {
            const meta = JSON.parse(raw) as { uri: string; imports: CopiedImport[] };
            const toDoc = workspace.doc(document);
            const edits = pasteImportEditsFromSnapshot(meta.uri, meta.imports ?? [], toDoc);
            if (edits.length === 0) return undefined;
            const pasteEdit = new PasteEdit(plain, vscode.l10n.t('Paste with imports'), emptyKind);
            const additional = new vscode.WorkspaceEdit();
            for (const e of edits) {
              additional.replace(document.uri, rangeOf(toDoc, e), e.text);
            }
            pasteEdit.additionalEdit = additional;
            return [pasteEdit];
          } catch {
            return undefined;
          }
        },
      }, {
        copyMimeTypes: [MIME],
        pasteMimeTypes: [MIME, 'text/plain'],
        providedPasteEditKinds: [emptyKind],
      }),
    ],
  };
}
