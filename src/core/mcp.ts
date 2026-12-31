/**
 * Pure Model Context Protocol (MCP) JSON-RPC 2.0 dispatcher, HTTP security
 * checks, and Python symbol/position formatting helpers. Zero third-party
 * dependencies and zero `vscode` imports.
 */
import { timingSafeEqual } from 'node:crypto';
import type { Sym } from './symbols';

export const SUPPORTED_MCP_VERSIONS = [
  '2025-11-25',
  '2025-06-18',
  '2025-03-26',
  '2024-11-05',
] as const;

export const LATEST_MCP_VERSION = SUPPORTED_MCP_VERSIONS[0];

export interface McpToolAnnotations {
  title?: string;
  readOnlyHint?: boolean;
  destructiveHint?: boolean;
  idempotentHint?: boolean;
  openWorldHint?: boolean;
}

export interface McpToolResult {
  content: { type: 'text'; text: string }[];
  structuredContent?: Record<string, unknown>;
  isError?: boolean;
}

export interface McpToolDef {
  name: string;
  title: string;
  description: string;
  inputSchema: Record<string, unknown>;
  annotations: McpToolAnnotations;
  handler(args: Record<string, unknown>): Promise<unknown> | unknown;
}

export interface McpResourceDef {
  uri: string;
  name: string;
  title: string;
  description: string;
  mimeType: string;
  read(): Promise<string> | string;
}

export interface McpResourceTemplateDef {
  uriTemplate: string;
  name: string;
  title: string;
  description: string;
  mimeType: string;
  parseUri(uri: string): Record<string, string> | undefined;
  read(params: Record<string, string>, uri: string): Promise<string> | string;
}

export interface McpPromptArgDef {
  name: string;
  description: string;
  required?: boolean;
}

export interface McpPromptMessage {
  role: 'user' | 'assistant';
  content: { type: 'text'; text: string };
}

export interface McpPromptResult {
  description?: string;
  messages: McpPromptMessage[];
}

export interface McpPromptDef {
  name: string;
  title: string;
  description: string;
  arguments?: readonly McpPromptArgDef[];
  get(args: Record<string, string>): Promise<McpPromptResult> | McpPromptResult;
}

export interface JsonRpcError {
  code: number;
  message: string;
  data?: unknown;
}

export interface JsonRpcResponse {
  jsonrpc: '2.0';
  id: string | number | null;
  result?: unknown;
  error?: JsonRpcError;
}

export interface McpServerOptions {
  name: string;
  title: string;
  version: string;
  instructions?: string;
  tools: readonly McpToolDef[];
  resources?: readonly McpResourceDef[];
  resourceTemplates?: readonly McpResourceTemplateDef[];
  prompts?: readonly McpPromptDef[];
}

export class McpToolError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'McpToolError';
  }
}

/** Validates HTTP `Host` header against loopback addresses to block DNS rebinding. */
export function isAllowedHost(host: string | undefined, port: number): boolean {
  if (!host) {
    return false;
  }
  const lower = host.trim().toLowerCase();
  return lower === `127.0.0.1:${port}`
    || lower === `localhost:${port}`
    || lower === `[::1]:${port}`;
}

/**
 * Validates HTTP `Origin` header per the MCP Streamable HTTP security spec.
 * Native clients (including VS Code's MCP host) omit `Origin`; browser origins
 * are rejected unless explicitly loopback or a VS Code webview.
 */
export function isAllowedOrigin(origin: string | undefined): boolean {
  if (origin === undefined || origin === '') {
    return true;
  }
  try {
    const parsed = new URL(origin);
    if (parsed.protocol === 'vscode-webview:') {
      return true;
    }
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.hostname === '127.0.0.1' || parsed.hostname === 'localhost' || parsed.hostname === '[::1]';
    }
    return false;
  } catch {
    return false;
  }
}

/** Constant-time Bearer token comparison for loopback MCP authentication. */
export function isAuthorizedBearer(authHeader: string | undefined, expectedToken: string): boolean {
  if (!authHeader || !expectedToken || !authHeader.startsWith('Bearer ')) {
    return false;
  }
  const provided = Buffer.from(authHeader.slice('Bearer '.length), 'utf8');
  const expected = Buffer.from(expectedToken, 'utf8');
  if (provided.length !== expected.length) {
    return false;
  }
  return timingSafeEqual(provided, expected);
}

/** Validates that a POST request uses `application/json` (blocking simple-CORS CSRF). */
export function isJsonContentType(contentType: string | undefined): boolean {
  if (!contentType) {
    return false;
  }
  const mime = contentType.split(';', 1)[0].trim().toLowerCase();
  return mime === 'application/json';
}

const PYTHON_KEYWORDS = new Set([
  'False', 'None', 'True', 'and', 'as', 'assert', 'async', 'await', 'break',
  'class', 'continue', 'def', 'del', 'elif', 'else', 'except', 'finally',
  'for', 'from', 'global', 'if', 'import', 'in', 'is', 'lambda', 'nonlocal',
  'not', 'or', 'pass', 'raise', 'return', 'try', 'while', 'with', 'yield',
]);

/** Validates that `name` is a legal non-keyword Python identifier for safe refactoring. */
export function isValidPythonIdentifier(name: string): boolean {
  return /^[A-Za-z_][A-Za-z0-9_]*$/.test(name) && !PYTHON_KEYWORDS.has(name);
}

/** Validates that `name` is a dotted Python module path of valid identifiers (e.g. `app.models`). */
export function isValidPythonModuleName(name: string): boolean {
  if (!name) return false;
  return name.split('.').every((seg) => isValidPythonIdentifier(seg));
}

/** Converts a 0-based character offset into 1-based `{ line, column }` coordinates. */
export function offsetToLineCol(src: string, offset: number): { line: number; column: number } {
  const clamped = Math.max(0, Math.min(offset, src.length));
  let line = 1;
  let lineStart = 0;
  for (let i = 0; i < clamped; i++) {
    if (src.charCodeAt(i) === 10) {
      line++;
      lineStart = i + 1;
    }
  }
  return { line, column: clamped - lineStart + 1 };
}

/** Converts 1-based `{ line, column }` coordinates into a 0-based character offset. */
export function lineColToOffset(src: string, line: number, column: number): number {
  const targetLine = Math.max(1, Math.floor(line));
  const targetCol = Math.max(1, Math.floor(column));
  let currentLine = 1;
  let pos = 0;
  while (currentLine < targetLine && pos < src.length) {
    const nl = src.indexOf('\n', pos);
    if (nl < 0) {
      return src.length;
    }
    pos = nl + 1;
    currentLine++;
  }
  let lineEnd = src.indexOf('\n', pos);
  if (lineEnd < 0) {
    lineEnd = src.length;
  } else if (lineEnd > pos && src.charCodeAt(lineEnd - 1) === 13) {
    lineEnd--;
  }
  return Math.min(pos + targetCol - 1, lineEnd);
}

/** Returns the trimmed text of a 1-based line number (bounded to `maxChars`). */
export function lineTextAt(src: string, line: number, maxChars = 200): string {
  const start = lineColToOffset(src, line, 1);
  let end = src.indexOf('\n', start);
  if (end < 0) {
    end = src.length;
  }
  const text = src.slice(start, end).replace(/\r$/, '').trim();
  return text.length > maxChars ? `${text.slice(0, maxChars - 3)}...` : text;
}

/** Formats a `Sym` into a compact, structured summary suitable for MCP responses. */
export function formatSymbolSummary(sym: Sym, src?: string, filePath?: string): Record<string, unknown> {
  const start = src ? offsetToLineCol(src, sym.nameStart) : undefined;
  const end = src ? offsetToLineCol(src, sym.end) : undefined;
  const out: Record<string, unknown> = {
    name: sym.name,
    fqn: sym.fqn,
    kind: sym.kind,
  };
  if (filePath !== undefined) out.file = filePath;
  if (start) {
    out.line = start.line;
    out.column = start.column;
  }
  if (end) out.endLine = end.line;
  if (sym.container) out.container = sym.container;
  if (sym.isAsync) out.async = true;
  if (sym.isStatic) out.static = true;
  if (sym.isClassMethod) out.classmethod = true;
  if (sym.isProperty) out.property = true;
  if (sym.isDataclass) out.dataclass = true;
  if (sym.deprecated) out.deprecated = true;
  if (sym.bases?.length) out.bases = sym.bases;
  if (sym.params) {
    out.params = sym.params.map((p) => {
      let s = `${p.star ?? ''}${p.name}`;
      if (p.type) s += `: ${p.type}`;
      if (p.default) s += ` = ${p.default}`;
      return s;
    });
  }
  if (sym.type) out.type = sym.type;
  if (sym.value && sym.kind === 'variable') out.value = sym.value;
  if (sym.summary) out.summary = sym.summary;
  return out;
}

function errorResponse(id: string | number | null, code: number, message: string, data?: unknown): JsonRpcResponse {
  const error: JsonRpcError = data === undefined ? { code, message } : { code, message, data };
  return { jsonrpc: '2.0', id, error };
}

function toStructuredToolResult(payload: unknown): McpToolResult {
  const structured = payload !== null && typeof payload === 'object' && !Array.isArray(payload)
    ? payload as Record<string, unknown>
    : { value: payload };
  return {
    content: [{ type: 'text', text: JSON.stringify(structured, null, 2) }],
    structuredContent: structured,
    isError: false,
  };
}

/**
 * Pure JSON-RPC 2.0 MCP message dispatcher.
 * Returns `undefined` for valid notifications (HTTP `202 Accepted`),
 * or a JSON-RPC response object (HTTP `200 OK`).
 */
export class McpDispatcher {
  private readonly toolsByName: Map<string, McpToolDef>;
  private readonly resourcesByUri: Map<string, McpResourceDef>;
  private readonly resourceTemplates: readonly McpResourceTemplateDef[];
  private readonly promptsByName: Map<string, McpPromptDef>;

  constructor(private readonly options: McpServerOptions) {
    this.toolsByName = new Map(options.tools.map((t) => [t.name, t]));
    this.resourcesByUri = new Map((options.resources ?? []).map((r) => [r.uri, r]));
    this.resourceTemplates = options.resourceTemplates ?? [];
    this.promptsByName = new Map((options.prompts ?? []).map((p) => [p.name, p]));
  }

  /** Parses a raw UTF-8 JSON body and dispatches single or batch JSON-RPC payloads. */
  async handleRawJson(raw: string): Promise<JsonRpcResponse | JsonRpcResponse[] | undefined> {
    let parsed: unknown;
    try {
      parsed = JSON.parse(raw);
    } catch {
      return errorResponse(null, -32700, 'Parse error');
    }
    if (Array.isArray(parsed)) {
      if (parsed.length === 0) {
        return errorResponse(null, -32600, 'Invalid Request');
      }
      if (parsed.length > 64) {
        return errorResponse(null, -32600, 'Batch size exceeds limit');
      }
      const responses: JsonRpcResponse[] = [];
      for (const item of parsed) {
        const res = await this.handleMessage(item);
        if (res !== undefined) {
          responses.push(res);
        }
      }
      return responses.length > 0 ? responses : undefined;
    }
    return this.handleMessage(parsed);
  }

  async handleMessage(msg: unknown): Promise<JsonRpcResponse | undefined> {
    if (!msg || typeof msg !== 'object' || Array.isArray(msg)) {
      return errorResponse(null, -32600, 'Invalid Request');
    }
    const record = msg as Record<string, unknown>;
    const hasId = Object.prototype.hasOwnProperty.call(record, 'id') && record.id !== undefined;
    // Per MCP Streamable HTTP spec, valid JSON-RPC responses sent by clients yield 202 Accepted.
    if (
      record.jsonrpc === '2.0'
      && hasId
      && !Object.prototype.hasOwnProperty.call(record, 'method')
      && (Object.prototype.hasOwnProperty.call(record, 'result') || Object.prototype.hasOwnProperty.call(record, 'error'))
    ) {
      return undefined;
    }
    if (record.jsonrpc !== '2.0' || typeof record.method !== 'string') {
      const id = typeof record.id === 'string' || typeof record.id === 'number' ? record.id : null;
      return errorResponse(id, -32600, 'Invalid Request');
    }
    const id = hasId && (typeof record.id === 'string' || typeof record.id === 'number' || record.id === null)
      ? record.id
      : null;
    const method = record.method;
    const params = record.params !== undefined && typeof record.params === 'object' && record.params !== null && !Array.isArray(record.params)
      ? record.params as Record<string, unknown>
      : {};

    // Notifications (no `id`) must not produce a JSON-RPC response body.
    if (!hasId) {
      return undefined;
    }

    try {
      switch (method) {
        case 'initialize': {
          const requested = typeof params.protocolVersion === 'string' ? params.protocolVersion : undefined;
          const negotiated = requested && (SUPPORTED_MCP_VERSIONS as readonly string[]).includes(requested)
            ? requested
            : LATEST_MCP_VERSION;
          const capabilities: Record<string, unknown> = {
            tools: { listChanged: false },
          };
          if (this.resourcesByUri.size > 0 || this.resourceTemplates.length > 0) {
            capabilities.resources = { subscribe: false, listChanged: false };
          }
          if (this.promptsByName.size > 0) {
            capabilities.prompts = { listChanged: false };
          }
          const result: Record<string, unknown> = {
            protocolVersion: negotiated,
            capabilities,
            serverInfo: {
              name: this.options.name,
              title: this.options.title,
              version: this.options.version,
            },
          };
          if (this.options.instructions) {
            result.instructions = this.options.instructions;
          }
          return { jsonrpc: '2.0', id, result };
        }

        case 'ping':
          return { jsonrpc: '2.0', id, result: {} };

        case 'tools/list':
          return {
            jsonrpc: '2.0',
            id,
            result: {
              tools: this.options.tools.map((t) => ({
                name: t.name,
                title: t.title,
                description: t.description,
                inputSchema: t.inputSchema,
                annotations: t.annotations,
              })),
            },
          };

        case 'tools/call': {
          const toolName = params.name;
          if (typeof toolName !== 'string' || !toolName) {
            return errorResponse(id, -32602, 'Invalid params: tool "name" must be a non-empty string');
          }
          const tool = this.toolsByName.get(toolName);
          if (!tool) {
            return errorResponse(id, -32602, `Unknown tool: ${toolName}`);
          }
          const rawArgs = params.arguments;
          if (rawArgs !== undefined && (typeof rawArgs !== 'object' || rawArgs === null || Array.isArray(rawArgs))) {
            return errorResponse(id, -32602, 'Invalid params: "arguments" must be an object');
          }
          try {
            const payload = await tool.handler((rawArgs as Record<string, unknown> | undefined) ?? {});
            return { jsonrpc: '2.0', id, result: toStructuredToolResult(payload) };
          } catch (err) {
            const message = err instanceof Error ? err.message : String(err);
            return {
              jsonrpc: '2.0',
              id,
              result: {
                content: [{ type: 'text', text: message }],
                isError: true,
              } satisfies McpToolResult,
            };
          }
        }

        case 'resources/list':
          return {
            jsonrpc: '2.0',
            id,
            result: {
              resources: (this.options.resources ?? []).map((r) => ({
                uri: r.uri,
                name: r.name,
                title: r.title,
                description: r.description,
                mimeType: r.mimeType,
              })),
            },
          };

        case 'resources/templates/list':
          return {
            jsonrpc: '2.0',
            id,
            result: {
              resourceTemplates: this.resourceTemplates.map((t) => ({
                uriTemplate: t.uriTemplate,
                name: t.name,
                title: t.title,
                description: t.description,
                mimeType: t.mimeType,
              })),
            },
          };

        case 'resources/read': {
          const uri = params.uri;
          if (typeof uri !== 'string' || !uri) {
            return errorResponse(id, -32602, 'Invalid params: resource "uri" must be a non-empty string');
          }
          const res = this.resourcesByUri.get(uri);
          if (res) {
            const text = await res.read();
            return {
              jsonrpc: '2.0',
              id,
              result: {
                contents: [{ uri: res.uri, mimeType: res.mimeType, text }],
              },
            };
          }
          for (const tpl of this.resourceTemplates) {
            const matched = tpl.parseUri(uri);
            if (!matched) continue;
            try {
              const text = await tpl.read(matched, uri);
              return {
                jsonrpc: '2.0',
                id,
                result: {
                  contents: [{ uri, mimeType: tpl.mimeType, text }],
                },
              };
            } catch (err) {
              const message = err instanceof Error ? err.message : String(err);
              return errorResponse(id, err instanceof McpToolError ? -32002 : -32603, message, { uri });
            }
          }
          return errorResponse(id, -32002, `Resource not found: ${uri}`, { uri });
        }

        case 'prompts/list':
          return {
            jsonrpc: '2.0',
            id,
            result: {
              prompts: (this.options.prompts ?? []).map((p) => ({
                name: p.name,
                title: p.title,
                description: p.description,
                ...(p.arguments ? { arguments: p.arguments } : {}),
              })),
            },
          };

        case 'prompts/get': {
          const promptName = params.name;
          if (typeof promptName !== 'string' || !promptName) {
            return errorResponse(id, -32602, 'Invalid params: prompt "name" must be a non-empty string');
          }
          const prompt = this.promptsByName.get(promptName);
          if (!prompt) {
            return errorResponse(id, -32602, `Unknown prompt: ${promptName}`);
          }
          const rawArgs = params.arguments;
          if (rawArgs !== undefined && (typeof rawArgs !== 'object' || rawArgs === null || Array.isArray(rawArgs))) {
            return errorResponse(id, -32602, 'Invalid params: "arguments" must be an object');
          }
          const rawRecord = (rawArgs as Record<string, unknown> | undefined) ?? {};
          const stringArgs: Record<string, string> = Object.create(null);
          for (const argDef of prompt.arguments ?? []) {
            if (Object.prototype.hasOwnProperty.call(rawRecord, argDef.name)) {
              const v = rawRecord[argDef.name];
              if (typeof v === 'string') {
                stringArgs[argDef.name] = v;
              }
            }
            if (argDef.required && !stringArgs[argDef.name]?.trim()) {
              return errorResponse(id, -32602, `Missing required prompt argument: ${argDef.name}`);
            }
          }
          const result = await prompt.get(stringArgs);
          return { jsonrpc: '2.0', id, result };
        }

        case 'logging/setLevel':
          return { jsonrpc: '2.0', id, result: {} };

        default:
          return errorResponse(id, -32601, `Method not found: ${method}`);
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      return errorResponse(id, -32603, message);
    }
  }
}
