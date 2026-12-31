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

  test('exposes loopback Streamable HTTP MCP server with auth, tools, and resources', async () => {
    // VS Code's extension host should automatically invoke `provideMcpServerDefinitions` on activation.
    for (let i = 0; i < 20 && api.mcpProviderCalls() === 0; i++) {
      await new Promise((r) => setTimeout(r, 50));
    }
    assert.ok(api.mcpProviderCalls() >= 1, `expected VS Code to invoke provideMcpServerDefinitions on activation, got ${api.mcpProviderCalls()}`);
    const { url, token } = await api.mcpEndpoint();

    // Reject missing/invalid Bearer auth and untrusted Origin.
    const unauth = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'ping' }),
    });
    assert.strictEqual(unauth.status, 401, 'unauthenticated MCP request must return 401');

    const badOrigin = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
        Origin: 'https://evil.example',
      },
      body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'ping' }),
    });
    assert.strictEqual(badOrigin.status, 403, 'untrusted Origin must return 403');

    const badContentType = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'text/plain',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'ping' }),
    });
    assert.strictEqual(badContentType.status, 415, 'non-JSON Content-Type must return 415');

    const rpc = async (id: number | undefined, method: string, params?: Record<string, unknown>) => {
      const payload = id === undefined
        ? { jsonrpc: '2.0', method, ...(params ? { params } : {}) }
        : { jsonrpc: '2.0', id, method, ...(params ? { params } : {}) };
      const res = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json, text/event-stream',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
      });
      return { status: res.status, json: res.status === 200 ? await res.json() as Record<string, unknown> : undefined };
    };

    const init = await rpc(1, 'initialize', { protocolVersion: '2025-11-25', clientInfo: { name: 'test', version: '1.0' } });
    assert.strictEqual(init.status, 200);
    const initResult = init.json?.result as Record<string, unknown>;
    assert.strictEqual(initResult.protocolVersion, '2025-11-25');

    const notif = await rpc(undefined, 'notifications/initialized');
    assert.strictEqual(notif.status, 202);

    const list = await rpc(2, 'tools/list');
    const tools = (list.json?.result as { tools: { name: string }[] }).tools;
    assert.ok(tools.length >= 15, `expected at least 15 MCP tools, got ${tools.length}`);
    assert.ok(tools.some((t) => t.name === 'python_references'));
    assert.ok(tools.some((t) => t.name === 'python_diagnostics'));
    assert.ok(tools.some((t) => t.name === 'python_rename'));
    assert.ok(tools.some((t) => t.name === 'python_code_actions'));
    assert.ok(tools.some((t) => t.name === 'python_rewrite_imports'));

    // Search symbols + file outline + references + list tests on fixture workspace.
    const search = await rpc(3, 'tools/call', { name: 'python_search_symbols', arguments: { query: 'Greeter' } });
    const searchData = (search.json?.result as { structuredContent: { symbols: { fqn: string }[] }; isError: boolean });
    assert.strictEqual(searchData.isError, false);
    assert.ok(searchData.structuredContent.symbols.some((s) => s.fqn.endsWith('Greeter')));

    const outline = await rpc(4, 'tools/call', { name: 'python_file_outline', arguments: { path: 'app/models.py' } });
    const outlineData = (outline.json?.result as { structuredContent: { lines: number; syntaxErrors: number; symbols: { name: string }[] }; isError: boolean });
    assert.strictEqual(outlineData.isError, false);
    assert.ok(outlineData.structuredContent.lines >= 1, 'outline should report line count');
    assert.strictEqual(outlineData.structuredContent.syntaxErrors, 0);
    assert.ok(outlineData.structuredContent.symbols.some((s) => s.name === 'Greeter'));

    const refs = await rpc(5, 'tools/call', { name: 'python_references', arguments: { fqn: 'app.models.Greeter.greet' } });
    const refsData = (refs.json?.result as { structuredContent: { totalReferences: number }; isError: boolean });
    assert.strictEqual(refsData.isError, false);
    assert.ok(refsData.structuredContent.totalReferences >= 2, `expected >= 2 references to Greeter.greet, got ${refsData.structuredContent.totalReferences}`);

    const tests = await rpc(6, 'tools/call', { name: 'python_list_tests', arguments: {} });
    const testsData = (tests.json?.result as { structuredContent: { count: number }; isError: boolean });
    assert.strictEqual(testsData.isError, false);
    assert.ok(testsData.structuredContent.count >= 1, `expected >= 1 discovered test, got ${testsData.structuredContent.count}`);

    // Workspace containment check rejects path traversal outside workspace.
    const outside = await rpc(7, 'tools/call', { name: 'python_file_outline', arguments: { path: '../../../../etc/passwd' } });
    assert.strictEqual((outside.json?.result as { isError: boolean }).isError, true);

    // MCP Resources work.
    const resRead = await rpc(8, 'resources/read', { uri: 'openpython://workspace/overview' });
    const contents = (resRead.json?.result as { contents: { text: string }[] }).contents;
    const overview = JSON.parse(contents[0].text) as { index: { workspaceFiles: number } };
    assert.ok(overview.index.workspaceFiles >= 1, 'overview resource should report workspace files');

    // Dry-run cross-file rename + invalid-identifier & external-symbol guards.
    const renamePreview = await rpc(9, 'tools/call', {
      name: 'python_rename',
      arguments: { fqn: 'app.models.Greeter.greet', newName: 'say_hello', dryRun: true },
    });
    const renameData = (renamePreview.json?.result as { structuredContent: { totalEdits: number; filesEdited: number }; isError: boolean });
    assert.strictEqual(renameData.isError, false);
    assert.ok(renameData.structuredContent.totalEdits >= 2, `expected >= 2 rename edits, got ${renameData.structuredContent.totalEdits}`);

    const badIdent = await rpc(10, 'tools/call', {
      name: 'python_rename',
      arguments: { fqn: 'app.models.Greeter.greet', newName: 'class', dryRun: true },
    });
    assert.strictEqual((badIdent.json?.result as { isError: boolean }).isError, true, 'keyword rename must be rejected');

    const extRename = await rpc(11, 'tools/call', {
      name: 'python_rename',
      arguments: { fqn: 'builtins.len', newName: 'my_len', dryRun: true },
    });
    assert.strictEqual((extRename.json?.result as { isError: boolean }).isError, true, 'external stdlib rename must be rejected');

    // Code actions tool & write boundary check on non-Python files.
    const actionsRes = await rpc(12, 'tools/call', {
      name: 'python_code_actions',
      arguments: { path: 'app/models.py', line: 1 },
    });
    assert.strictEqual((actionsRes.json?.result as { isError: boolean }).isError, false);

    const fmtNonPy = await rpc(13, 'tools/call', {
      name: 'python_format_file',
      arguments: { path: 'pyproject.toml' },
    });
    assert.strictEqual((fmtNonPy.json?.result as { isError: boolean }).isError, true, 'formatting non-Python files must be rejected');

    // MCP Prompts work.
    const promptsList = await rpc(14, 'prompts/list');
    const prompts = (promptsList.json?.result as { prompts: { name: string }[] }).prompts;
    assert.ok(prompts.some((p) => p.name === 'python_review_file'));
    assert.ok(prompts.some((p) => p.name === 'python_explain_symbol'));

    const reviewPrompt = await rpc(15, 'prompts/get', {
      name: 'python_review_file',
      arguments: { path: 'app/service.py' },
    });
    const promptMsgs = (reviewPrompt.json?.result as { messages: { content: { text: string } }[] }).messages;
    assert.ok(promptMsgs[0].content.text.includes('app/service.py'));

    // Same-name rename no-op, dry-run non-Python rejection, and .venv write boundary guard.
    const noopRename = await rpc(16, 'tools/call', {
      name: 'python_rename',
      arguments: { fqn: 'app.models.Greeter.greet', newName: 'greet', dryRun: true },
    });
    const noopData = (noopRename.json?.result as { structuredContent: { totalEdits: number }; isError: boolean });
    assert.strictEqual(noopData.isError, false);
    assert.strictEqual(noopData.structuredContent.totalEdits, 0);

    const fmtNonPyDry = await rpc(17, 'tools/call', {
      name: 'python_format_file',
      arguments: { path: 'pyproject.toml', dryRun: true },
    });
    assert.strictEqual((fmtNonPyDry.json?.result as { isError: boolean }).isError, true, 'dry-run formatting non-Python files must be rejected');

    const fmtVenv = await rpc(18, 'tools/call', {
      name: 'python_format_file',
      arguments: { path: '.VENV/Lib/site-packages/pkg/mod.py' },
    });
    assert.strictEqual((fmtVenv.json?.result as { isError: boolean }).isError, true, 'writes inside .venv must be rejected regardless of casing');

    // Code actions accept column and AST import rewriter supports dryRun + validates module names.
    const colActions = await rpc(19, 'tools/call', {
      name: 'python_code_actions',
      arguments: { path: 'app/models.py', line: 1, column: 1 },
    });
    assert.strictEqual((colActions.json?.result as { isError: boolean }).isError, false);

    const rewritePreview = await rpc(20, 'tools/call', {
      name: 'python_rewrite_imports',
      arguments: { oldModule: 'app.models', newModule: 'app.domain.models', dryRun: true },
    });
    const rewriteData = (rewritePreview.json?.result as { structuredContent: { totalEdits: number }; isError: boolean });
    assert.strictEqual(rewriteData.isError, false);
    assert.ok(rewriteData.structuredContent.totalEdits >= 1, `expected >= 1 import rewrite edit, got ${rewriteData.structuredContent.totalEdits}`);

    const badRewrite = await rpc(21, 'tools/call', {
      name: 'python_rewrite_imports',
      arguments: { oldModule: 'app.class', newModule: 'app.models', dryRun: true },
    });
    assert.strictEqual((badRewrite.json?.result as { isError: boolean }).isError, true, 'invalid dotted module name must be rejected');

    // MCP Resource Templates work.
    const tplList = await rpc(22, 'resources/templates/list');
    const tpls = (tplList.json?.result as { resourceTemplates: { name: string }[] }).resourceTemplates;
    assert.ok(tpls.some((t) => t.name === 'file-outline'));
    assert.ok(tpls.some((t) => t.name === 'symbol-info'));

    const tplOutline = await rpc(23, 'resources/read', { uri: 'openpython://file/app/models.py/outline' });
    const tplOutlineJson = JSON.parse((tplOutline.json?.result as { contents: { text: string }[] }).contents[0].text) as { module: string };
    assert.strictEqual(tplOutlineJson.module, 'app.models');

    const tplSymbol = await rpc(24, 'resources/read', { uri: 'openpython://symbol/app.models.Greeter' });
    const tplSymbolJson = JSON.parse((tplSymbol.json?.result as { contents: { text: string }[] }).contents[0].text) as { found: boolean; definition: { fqn: string } };
    assert.strictEqual(tplSymbolJson.found, true);
    assert.strictEqual(tplSymbolJson.definition.fqn, 'app.models.Greeter');
  });
});
