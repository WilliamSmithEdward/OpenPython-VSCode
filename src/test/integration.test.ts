import * as assert from 'node:assert';
import * as vscode from 'vscode';
import type { OpenPythonApi } from '../extension';

suite('OpenPython integration', () => {
  let api: OpenPythonApi;

  suiteSetup(async () => {
    const ext = vscode.extensions.getExtension<OpenPythonApi>('WilliamSmithE.openpython');
    assert.ok(ext, 'OpenPython extension should be present');
    api = await ext.activate();
    await api.ready();
  });

  test('indexes stubs and workspace Python files', () => {
    const stats = api.stats();
    assert.ok(stats.files >= 4, `expected at least 4 indexed files, got ${stats.files}`);
    assert.ok(stats.symbols >= 20, `expected at least 20 indexed symbols, got ${stats.symbols}`);
  });

  test('provides hover, definition, completion, and signature help', async () => {
    const folder = vscode.workspace.workspaceFolders?.[0];
    assert.ok(folder, 'fixture workspace folder should be open');
    const serviceUri = vscode.Uri.joinPath(folder.uri, 'app', 'service.py');
    const doc = await vscode.workspace.openTextDocument(serviceUri);
    await vscode.window.showTextDocument(doc);

    const text = doc.getText();
    const greetPos = doc.positionAt(text.indexOf('greet(') + 2);

    // Hover
    const hovers = await vscode.commands.executeCommand<vscode.Hover[]>(
      'vscode.executeHoverProvider',
      serviceUri,
      greetPos,
    );
    assert.ok(hovers && hovers.length > 0, 'hover should be returned for greeter.greet');
    const hoverText = hovers.flatMap((h) => h.contents).map((c) => (typeof c === 'string' ? c : c.value)).join('\n');
    assert.ok(hoverText.includes('Greeter.greet'), `hover should show Greeter.greet, got: ${hoverText}`);
    assert.ok(hoverText.includes('Return a formatted greeting'), 'hover should include docstring summary');

    // Go to Definition
    const defs = await vscode.commands.executeCommand<vscode.Location[]>(
      'vscode.executeDefinitionProvider',
      serviceUri,
      greetPos,
    );
    assert.ok(defs && defs.length > 0, 'definition should be returned for greeter.greet');
    assert.ok(defs[0].uri.path.endsWith('/app/models.py'), `definition should point to app/models.py, got ${defs[0].uri.path}`);

    // Signature help inside `greeter.greet(name)`
    const argPos = doc.positionAt(text.indexOf('(name)') + 1);
    const sigHelp = await vscode.commands.executeCommand<vscode.SignatureHelp>(
      'vscode.executeSignatureHelpProvider',
      serviceUri,
      argPos,
    );
    assert.ok(sigHelp && sigHelp.signatures.length > 0, 'signature help should be returned');
    assert.ok(sigHelp.signatures[0].label.includes('greet(name: str) -> str'), `unexpected signature: ${sigHelp.signatures[0].label}`);

    // Document symbols
    const symbols = await vscode.commands.executeCommand<vscode.DocumentSymbol[]>(
      'vscode.executeDocumentSymbolProvider',
      serviceUri,
    );
    assert.ok(symbols && symbols.some((s) => s.name === 'welcome'), 'outline should list welcome()');
  });

  test('reports syntax and compile errors in open documents', async () => {
    const doc = await vscode.workspace.openTextDocument({ language: 'python', content: 'return 123\n' });
    await vscode.window.showTextDocument(doc);

    // Wait briefly for debounced diagnostics.
    await new Promise((resolve) => setTimeout(resolve, 400));
    const diags = vscode.languages.getDiagnostics(doc.uri);
    assert.ok(
      diags.some((d) => d.message.includes("'return' outside function")),
      `expected compile error diagnostic, got: ${diags.map((d) => d.message).join(', ')}`,
    );
  });

  test('provides semantic tokens, folding, inlay hints, formatting, and TODO highlights', async () => {
    const folder = vscode.workspace.workspaceFolders?.[0];
    assert.ok(folder);
    const serviceUri = vscode.Uri.joinPath(folder.uri, 'app', 'service.py');
    const doc = await vscode.workspace.openTextDocument(serviceUri);
    await vscode.window.showTextDocument(doc);

    const sem = await vscode.commands.executeCommand<vscode.SemanticTokens>(
      'vscode.provideDocumentSemanticTokens',
      serviceUri,
    );
    assert.ok(sem && sem.data.length > 0, 'semantic tokens should be provided');

    const folding = await vscode.commands.executeCommand<vscode.FoldingRange[]>(
      'vscode.executeFoldingRangeProvider',
      serviceUri,
    );
    assert.ok(folding && folding.length > 0, 'folding ranges should be provided');

    const hints = await vscode.commands.executeCommand<vscode.InlayHint[]>(
      'vscode.executeInlayHintProvider',
      serviceUri,
      new vscode.Range(0, 0, doc.lineCount, 0),
    );
    assert.ok(hints && hints.some((h) => String(h.label).includes('prefix=')), 'inlay hints should include prefix= for literal argument');

    // Formatting & TODO highlights on a scratch Python document
    const scratch = await vscode.workspace.openTextDocument({
      language: 'python',
      content: '# TODO: clean up\nx=1+2\n',
    });
    await vscode.window.showTextDocument(scratch);
    const edits = await vscode.commands.executeCommand<vscode.TextEdit[]>(
      'vscode.executeFormatDocumentProvider',
      scratch.uri,
      { tabSize: 4, insertSpaces: true },
    );
    assert.ok(edits && edits.length > 0, 'formatter should return edits');
    const we = new vscode.WorkspaceEdit();
    we.set(scratch.uri, edits);
    await vscode.workspace.applyEdit(we);
    assert.ok(scratch.getText().includes('x = 1 + 2'), `formatter should normalize operator spacing, got: ${scratch.getText()}`);
    assert.ok(api.todos(scratch.uri).length === 1, 'TODO marker should be highlighted');
  });

  test('discovers pytest tests in the Testing view', async () => {
    // Allow debounced test sync to finish after workspace scan.
    await new Promise((resolve) => setTimeout(resolve, 500));
    assert.ok(api.testCount() >= 1, `expected at least 1 test file discovered, got ${api.testCount()}`);
  });

  test('opens the custom OpenPython Settings webview page', async () => {
    await vscode.commands.executeCommand('openpython.openSettings');
    assert.strictEqual(api.settingsOpen(), true, 'Settings webview panel should be open');
  });

  test('skips diagnostics on virtual diff/snapshot documents while keeping hover working', async () => {
    const folder = vscode.workspace.workspaceFolders?.[0];
    assert.ok(folder, 'fixture workspace folder should be open');
    const scheme = 'chat-editing-snapshot-text-model';
    const snapshotSrc = [
      'import os',
      'from .models import Greeter',
      '',
      'class OldHelper:',
      '    def legacy(self, x: int) -> str:',
      '        """Only in snapshot."""',
      '        return str(x)',
      '',
      '    def run(self, g: Greeter) -> str:',
      '        self.legacy(1)',
      '        return g.greet("diff")',
      '',
    ].join('\n');
    const reg = vscode.workspace.registerTextDocumentContentProvider(scheme, {
      provideTextDocumentContent: () => snapshotSrc,
    });
    try {
      const realUri = vscode.Uri.joinPath(folder.uri, 'app', 'service.py');
      const virtualUri = realUri.with({ scheme });
      const doc = await vscode.workspace.openTextDocument(virtualUri);
      await vscode.window.showTextDocument(doc);
      await new Promise((resolve) => setTimeout(resolve, 400));

      // No phantom Problems on virtual diff/snapshot documents.
      const diags = vscode.languages.getDiagnostics(virtualUri);
      assert.strictEqual(diags.length, 0, `expected 0 diagnostics on virtual snapshot, got: ${diags.map((d) => d.message).join(', ')}`);

      // Hover works on snapshot-only class method (`self.legacy`) AND relative-imported workspace class (`g.greet`).
      const legacyPos = doc.positionAt(snapshotSrc.lastIndexOf('legacy') + 2);
      const legacyHovers = await vscode.commands.executeCommand<vscode.Hover[]>('vscode.executeHoverProvider', virtualUri, legacyPos);
      assert.ok(legacyHovers && legacyHovers.length > 0, 'hover should work on self.legacy in virtual diff pane');
      const legacyText = legacyHovers.flatMap((h) => h.contents).map((c) => (typeof c === 'string' ? c : c.value)).join('\n');
      assert.ok(legacyText.includes('OldHelper.legacy'), `unexpected hover: ${legacyText}`);

      const greetPos = doc.positionAt(snapshotSrc.indexOf('greet(') + 2);
      const greetHovers = await vscode.commands.executeCommand<vscode.Hover[]>('vscode.executeHoverProvider', virtualUri, greetPos);
      assert.ok(greetHovers && greetHovers.length > 0, 'hover should resolve relative import in virtual diff pane');
      const greetText = greetHovers.flatMap((h) => h.contents).map((c) => (typeof c === 'string' ? c : c.value)).join('\n');
      assert.ok(greetText.includes('Greeter.greet'), `unexpected hover: ${greetText}`);
    } finally {
      reg.dispose();
    }
  });
});
