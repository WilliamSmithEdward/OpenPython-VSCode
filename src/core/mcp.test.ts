import { describe, expect, it } from 'vitest';
import {
  formatSymbolSummary,
  isAllowedHost,
  isAllowedOrigin,
  isAuthorizedBearer,
  isJsonContentType,
  isValidPythonIdentifier,
  isValidPythonModuleName,
  LATEST_MCP_VERSION,
  lineColToOffset,
  lineTextAt,
  McpDispatcher,
  McpToolError,
  offsetToLineCol,
} from './mcp';
import { openDoc } from './service';

describe('core MCP protocol dispatcher & security helpers', () => {
  const makeDispatcher = () => new McpDispatcher({
    name: 'openpython',
    title: 'OpenPython',
    version: '1.1.4',
    instructions: 'Use semantic tools.',
    tools: [
      {
        name: 'echo',
        title: 'Echo',
        description: 'Echoes text',
        inputSchema: { type: 'object', properties: { text: { type: 'string' } }, required: ['text'] },
        annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
        handler: (args) => {
          if (args.text === 'boom') {
            throw new McpToolError('intentional failure');
          }
          return { echoed: args.text };
        },
      },
    ],
    resources: [
      {
        uri: 'openpython://workspace/overview',
        name: 'overview',
        title: 'Overview',
        description: 'Workspace summary',
        mimeType: 'application/json',
        read: () => JSON.stringify({ files: 3 }),
      },
    ],
    resourceTemplates: [
      {
        uriTemplate: 'openpython://symbol/{fqn}',
        name: 'symbol',
        title: 'Symbol',
        description: 'Symbol lookup',
        mimeType: 'application/json',
        parseUri: (uri) => uri.startsWith('openpython://symbol/') ? { fqn: uri.slice('openpython://symbol/'.length) } : undefined,
        read: (params) => {
          if (params.fqn === 'missing') {
            throw new McpToolError('Symbol not found');
          }
          return JSON.stringify({ fqn: params.fqn });
        },
      },
    ],
    prompts: [
      {
        name: 'review',
        title: 'Review',
        description: 'Review a file',
        arguments: [{ name: 'path', description: 'File path', required: true }],
        get: (args) => ({
          description: `Review ${args.path}`,
          messages: [{ role: 'user', content: { type: 'text', text: `Check ${args.path}` } }],
        }),
      },
    ],
  });

  it('negotiates protocolVersion on initialize and handles notifications with undefined', async () => {
    const d = makeDispatcher();
    const res1 = await d.handleMessage({
      jsonrpc: '2.0',
      id: 1,
      method: 'initialize',
      params: { protocolVersion: '2025-03-26' },
    });
    expect(res1?.error).toBeUndefined();
    expect((res1?.result as Record<string, unknown>).protocolVersion).toBe('2025-03-26');

    const res2 = await d.handleMessage({
      jsonrpc: '2.0',
      id: 2,
      method: 'initialize',
      params: { protocolVersion: '1999-01-01' },
    });
    expect((res2?.result as Record<string, unknown>).protocolVersion).toBe(LATEST_MCP_VERSION);

    const notif = await d.handleMessage({ jsonrpc: '2.0', method: 'notifications/initialized' });
    expect(notif).toBeUndefined();

    const clientReply = await d.handleMessage({ jsonrpc: '2.0', id: 99, result: {} });
    expect(clientReply).toBeUndefined();
  });

  it('lists tools with annotations and executes tools with structuredContent and error isolation', async () => {
    const d = makeDispatcher();
    const listRes = await d.handleMessage({ jsonrpc: '2.0', id: 1, method: 'tools/list' });
    const tools = (listRes?.result as { tools: { name: string; annotations: { readOnlyHint: boolean } }[] }).tools;
    expect(tools).toHaveLength(1);
    expect(tools[0].name).toBe('echo');
    expect(tools[0].annotations.readOnlyHint).toBe(true);

    const callOk = await d.handleMessage({
      jsonrpc: '2.0',
      id: 2,
      method: 'tools/call',
      params: { name: 'echo', arguments: { text: 'hello' } },
    });
    const okResult = callOk?.result as { structuredContent: { echoed: string }; isError: boolean };
    expect(okResult.isError).toBe(false);
    expect(okResult.structuredContent).toEqual({ echoed: 'hello' });

    const callErr = await d.handleMessage({
      jsonrpc: '2.0',
      id: 3,
      method: 'tools/call',
      params: { name: 'echo', arguments: { text: 'boom' } },
    });
    const errResult = callErr?.result as { content: { text: string }[]; isError: boolean };
    expect(errResult.isError).toBe(true);
    expect(errResult.content[0].text).toBe('intentional failure');

    const missingTool = await d.handleMessage({
      jsonrpc: '2.0',
      id: 4,
      method: 'tools/call',
      params: { name: 'nonexistent', arguments: {} },
    });
    expect(missingTool?.error?.code).toBe(-32602);
  });

  it('lists and reads resources and returns proper JSON-RPC errors on malformed inputs', async () => {
    const d = makeDispatcher();
    const list = await d.handleMessage({ jsonrpc: '2.0', id: 1, method: 'resources/list' });
    expect((list?.result as { resources: unknown[] }).resources).toHaveLength(1);

    const read = await d.handleMessage({
      jsonrpc: '2.0',
      id: 2,
      method: 'resources/read',
      params: { uri: 'openpython://workspace/overview' },
    });
    const contents = (read?.result as { contents: { uri: string; text: string }[] }).contents;
    expect(contents[0].uri).toBe('openpython://workspace/overview');
    expect(JSON.parse(contents[0].text)).toEqual({ files: 3 });

    const notFound = await d.handleMessage({
      jsonrpc: '2.0',
      id: 3,
      method: 'resources/read',
      params: { uri: 'openpython://missing' },
    });
    expect(notFound?.error?.code).toBe(-32002);

    const parseErr = await d.handleRawJson('{bad json');
    expect((parseErr as { error?: { code: number } }).error?.code).toBe(-32700);

    const badMethod = await d.handleMessage({ jsonrpc: '2.0', id: 4, method: 'unknown/method' });
    expect(badMethod?.error?.code).toBe(-32601);

    const templates = await d.handleMessage({ jsonrpc: '2.0', id: 5, method: 'resources/templates/list' });
    expect((templates?.result as { resourceTemplates: { name: string }[] }).resourceTemplates.map((t) => t.name)).toEqual(['symbol']);

    const tplRead = await d.handleMessage({
      jsonrpc: '2.0',
      id: 6,
      method: 'resources/read',
      params: { uri: 'openpython://symbol/app.Foo' },
    });
    expect(JSON.parse((tplRead?.result as { contents: { text: string }[] }).contents[0].text)).toEqual({ fqn: 'app.Foo' });

    const tplMissing = await d.handleMessage({
      jsonrpc: '2.0',
      id: 7,
      method: 'resources/read',
      params: { uri: 'openpython://symbol/missing' },
    });
    expect(tplMissing?.error?.code).toBe(-32002);
  });

  it('validates Host, Origin, and constant-time Bearer authentication strictly', () => {
    expect(isAllowedHost('127.0.0.1:4321', 4321)).toBe(true);
    expect(isAllowedHost('localhost:4321', 4321)).toBe(true);
    expect(isAllowedHost('[::1]:4321', 4321)).toBe(true);
    expect(isAllowedHost('evil.example:4321', 4321)).toBe(false);
    expect(isAllowedHost('127.0.0.1:9999', 4321)).toBe(false);
    expect(isAllowedHost(undefined, 4321)).toBe(false);

    expect(isAllowedOrigin(undefined)).toBe(true);
    expect(isAllowedOrigin('http://127.0.0.1:1234')).toBe(true);
    expect(isAllowedOrigin('http://localhost:3000')).toBe(true);
    expect(isAllowedOrigin('vscode-webview://abc123')).toBe(true);
    expect(isAllowedOrigin('https://evil.example')).toBe(false);
    expect(isAllowedOrigin('http://127.0.0.1.evil.example')).toBe(false);

    expect(isAuthorizedBearer('Bearer secret-token', 'secret-token')).toBe(true);
    expect(isAuthorizedBearer('Bearer wrong-token!', 'secret-token')).toBe(false);
    expect(isAuthorizedBearer('Bearer short', 'secret-token')).toBe(false);
    expect(isAuthorizedBearer('Basic secret-token', 'secret-token')).toBe(false);
    expect(isAuthorizedBearer(undefined, 'secret-token')).toBe(false);

    expect(isJsonContentType('application/json')).toBe(true);
    expect(isJsonContentType('application/json; charset=utf-8')).toBe(true);
    expect(isJsonContentType('text/plain')).toBe(false);
    expect(isJsonContentType(undefined)).toBe(false);

    expect(isValidPythonIdentifier('new_name')).toBe(true);
    expect(isValidPythonIdentifier('_private2')).toBe(true);
    expect(isValidPythonIdentifier('class')).toBe(false);
    expect(isValidPythonIdentifier('None')).toBe(false);
    expect(isValidPythonIdentifier('1bad')).toBe(false);
    expect(isValidPythonIdentifier('a.b')).toBe(false);

    expect(isValidPythonModuleName('app')).toBe(true);
    expect(isValidPythonModuleName('app.domain.models')).toBe(true);
    expect(isValidPythonModuleName('app.class.models')).toBe(false);
    expect(isValidPythonModuleName('.app')).toBe(false);
    expect(isValidPythonModuleName('')).toBe(false);
  });

  it('lists and resolves MCP prompts and rejects missing required arguments', async () => {
    const d = makeDispatcher();
    const list = await d.handleMessage({ jsonrpc: '2.0', id: 1, method: 'prompts/list' });
    expect((list?.result as { prompts: { name: string }[] }).prompts.map((p) => p.name)).toEqual(['review']);

    const got = await d.handleMessage({
      jsonrpc: '2.0',
      id: 2,
      method: 'prompts/get',
      params: { name: 'review', arguments: { path: 'app.py' } },
    });
    const res = got?.result as { messages: { content: { text: string } }[] };
    expect(res.messages[0].content.text).toBe('Check app.py');

    const missing = await d.handleMessage({
      jsonrpc: '2.0',
      id: 3,
      method: 'prompts/get',
      params: { name: 'review', arguments: {} },
    });
    expect(missing?.error?.code).toBe(-32602);
  });

  it('converts between 0-based offsets and 1-based line/column accurately and formats symbol summaries', () => {
    const src = 'def greet(name: str) -> str:\n    """Say hi."""\n    return name\n';
    const off = src.indexOf('return');
    expect(offsetToLineCol(src, off)).toEqual({ line: 3, column: 5 });
    expect(lineColToOffset(src, 3, 5)).toBe(off);
    expect(lineTextAt(src, 3)).toBe('return name');

    const doc = openDoc('file:///app/hello.py', src, 'app.hello', false);
    const summary = formatSymbolSummary(doc.info.symbols[0], src, 'app/hello.py');
    expect(summary).toMatchObject({
      name: 'greet',
      fqn: 'app.hello.greet',
      kind: 'function',
      file: 'app/hello.py',
      line: 1,
      column: 5,
      type: 'str',
      summary: 'Say hi.',
    });
  });
});
