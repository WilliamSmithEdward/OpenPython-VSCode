/**
 * VS Code providers for Jinja2 / Django HTML templates (`.j2`, `.jinja`, `.jinja2`,
 * and `.html` files containing `{% ... %}` tags): outline, folding, directive
 * completion, and clickable template links.
 */
import * as vscode from 'vscode';
import { analyzeJinja, JINJA_DIRECTIVES } from './core/jinja';

const JINJA_SELECTOR: vscode.DocumentSelector = [
  { pattern: '**/*.{j2,jinja,jinja2}' },
  { language: 'html' },
];

function isJinjaDocument(doc: vscode.TextDocument): boolean {
  if (/\.(?:j2|jinja2?)$/i.test(doc.uri.path)) {
    return true;
  }
  const text = doc.getText();
  return text.includes('{%') || text.includes('{{');
}

export function registerJinja(): vscode.Disposable[] {
  return [
    vscode.languages.registerDocumentSymbolProvider(JINJA_SELECTOR, {
      provideDocumentSymbols(document) {
        if (!isJinjaDocument(document)) return [];
        const { symbols } = analyzeJinja(document.getText());
        return symbols.map((s) => {
          const range = new vscode.Range(document.positionAt(s.start), document.positionAt(s.end));
          return new vscode.DocumentSymbol(
            s.name,
            s.kind,
            s.kind === 'macro' ? vscode.SymbolKind.Function : vscode.SymbolKind.Module,
            range,
            range,
          );
        });
      },
    }),

    vscode.languages.registerFoldingRangeProvider(JINJA_SELECTOR, {
      provideFoldingRanges(document) {
        if (!isJinjaDocument(document)) return [];
        const { folds } = analyzeJinja(document.getText());
        return folds.map((f) => new vscode.FoldingRange(document.positionAt(f.start).line, document.positionAt(f.end).line));
      },
    }),

    vscode.languages.registerCompletionItemProvider(JINJA_SELECTOR, {
      provideCompletionItems(document, position) {
        const lineBefore = document.lineAt(position.line).text.slice(0, position.character);
        if (!/\{%-?\s*\w*$/.test(lineBefore)) {
          return [];
        }
        if (!isJinjaDocument(document)) return [];
        return JINJA_DIRECTIVES.map((d) => {
          const item = new vscode.CompletionItem(d.name, vscode.CompletionItemKind.Keyword);
          item.insertText = new vscode.SnippetString(d.snippet);
          item.detail = `Jinja2 {% ${d.name} %}`;
          return item;
        });
      },
    }, ' ', '%'),

    vscode.languages.registerDocumentLinkProvider(JINJA_SELECTOR, {
      async provideDocumentLinks(document, token) {
        if (!isJinjaDocument(document)) return [];
        const { links } = analyzeJinja(document.getText());
        if (links.length === 0) return [];
        const templates = [...new Set(links.map((l) => l.template.replace(/^\/+/, '')).filter(Boolean))];
        const resolved = new Map<string, vscode.Uri | undefined>();
        const BATCH_SIZE = 16;
        for (let i = 0; i < templates.length; i += BATCH_SIZE) {
          if (token.isCancellationRequested) return [];
          await Promise.all(templates.slice(i, i + BATCH_SIZE).map(async (clean) => {
            if (token.isCancellationRequested) return;
            const found = await vscode.workspace.findFiles(`**/${clean}`, '**/{node_modules,.venv,venv,env}/**', 1, token);
            resolved.set(clean, found[0]);
          }));
        }
        if (token.isCancellationRequested) return [];
        const out: vscode.DocumentLink[] = [];
        for (const l of links) {
          const clean = l.template.replace(/^\/+/, '');
          const target = resolved.get(clean);
          if (target) {
            const range = new vscode.Range(document.positionAt(l.start), document.positionAt(l.end));
            out.push(new vscode.DocumentLink(range, target));
          }
        }
        return out;
      },
    }),
  ];
}
