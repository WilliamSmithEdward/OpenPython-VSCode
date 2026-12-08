/**
 * Paste with Imports: remembers the source file & range on copy and adds any
 * missing `import` / `from ... import ...` lines when pasted into another Python file.
 * Uses VS Code 1.97+'s `registerDocumentPasteEditProvider` via runtime feature detection
 * so the extension remains compatible with `engines.vscode: ^1.95.0`.
 */
import * as vscode from 'vscode';
import { pasteImportEdits } from './core/paste';
import { rangeOf, type Workspace } from './workspace';

const MIME = 'application/vnd.openpython.copy';

interface PasteApi {
  registerDocumentPasteEditProvider?: (
    selector: vscode.DocumentSelector,
    provider: {
      prepareDocumentPaste(document: vscode.TextDocument, ranges: readonly vscode.Range[], dataTransfer: vscode.DataTransfer): void;
      provideDocumentPasteEdits(document: vscode.TextDocument, ranges: readonly vscode.Range[], dataTransfer: vscode.DataTransfer): Promise<unknown[] | undefined>;
    },
    metadata: { pasteMimeTypes: string[]; providedPasteEditKinds: unknown[] },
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
          const first = ranges[0];
          dataTransfer.set(MIME, new vscode.DataTransferItem(JSON.stringify({
            uri: document.uri.toString(),
            start: document.offsetAt(first.start),
            end: document.offsetAt(first.end),
          })));
        },
        async provideDocumentPasteEdits(document, _ranges, dataTransfer) {
          if (!vscode.workspace.getConfiguration('openpython.paste', document.uri).get<boolean>('addImports', true)) {
            return undefined;
          }
          const raw = await dataTransfer.get(MIME)?.asString();
          const plain = await dataTransfer.get('text/plain')?.asString();
          if (!raw || plain === undefined) {
            return undefined;
          }
          try {
            const meta = JSON.parse(raw) as { uri: string; start: number; end: number };
            const fromDoc = await workspace.docAt(meta.uri);
            if (!fromDoc) return undefined;
            const toDoc = workspace.doc(document);
            const edits = pasteImportEdits(fromDoc, { start: meta.start, end: meta.end }, toDoc);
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
        pasteMimeTypes: [MIME, 'text/plain'],
        providedPasteEditKinds: [emptyKind],
      }),
    ],
  };
}
