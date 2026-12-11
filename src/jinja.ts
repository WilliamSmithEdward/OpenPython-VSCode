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
        if (!isJinjaDocument(document)) return [];
        const lineBefore = document.lineAt(position.line).text.slice(0, position.character);
        if (!/\{%-?\s*\w*$/.test(lineBefore)) {
          return [];
        }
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
        const out: vscode.DocumentLink[] = [];
        for (const l of links) {
          if (token.isCancellationRequested) break;
          const clean = l.template.replace(/^\/+/, '');
          if (!clean) continue;
          const found = await vscode.workspace.findFiles(`**/${clean}`, '**/{node_modules,.venv,venv,env}/**', 1, token);
          if (found[0]) {
            const range = new vscode.Range(document.positionAt(l.start), document.positionAt(l.end));
            out.push(new vscode.DocumentLink(range, found[0]));
          }
        }
        return out;
      },
    }),
  ];
}
