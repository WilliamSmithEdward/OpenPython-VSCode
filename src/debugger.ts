/**
 * Inline VS Code Debug Adapter for Python using the built-in zero-dependency
 * stdlib `bdb` tracer (`src/core/dap.ts`). Listens strictly on 127.0.0.1.
 */
import { spawn, type ChildProcess } from 'node:child_process';
import * as net from 'node:net';
import { dirname, isAbsolute, resolve } from 'node:path';
import * as vscode from 'vscode';
import { DEBUGGER_SCRIPT, toLocalPath, toRemotePath, type PathMappings } from './core/dap';
import { KEYWORDS } from './core/lexer';
import { activeFolder, pythonExecutable, pythonFileOf } from './launchpad';

interface LaunchConfig {
  program?: string;
  module?: string;
  args?: string[];
  cwd?: string;
  env?: Record<string, string>;
  python?: string;
  stopOnEntry?: boolean;
  skipFiles?: string[];
  pathMappings?: PathMappings;
  host?: string;
  port?: number;
}

interface DapRequest {
  seq: number;
  command: string;
  arguments?: Record<string, unknown>;
}

interface FrameInfo {
  id: number;
  name: string;
  file: string;
  line: number;
}

const CONTAINER_REF_BASE = 1_000_000;
const MAX_DAP_BUF_CHARS = 16 * 1024 * 1024;
const ASK_PY_TIMEOUT_MS = 15_000;

class PythonDebugSession implements vscode.DebugAdapter {
  constructor(private readonly sessionFolder?: vscode.WorkspaceFolder) {}
  private readonly emitter = new vscode.EventEmitter<vscode.DebugProtocolMessage>();
  readonly onDidSendMessage = this.emitter.event;

  private seq = 1;
  private server?: net.Server;
  private socket?: net.Socket;
  private child?: ChildProcess;
  private config: LaunchConfig = {};
  private frames: FrameInfo[] = [];
  private readonly pendingBreakpoints = new Map<string, { line: number; condition?: string; hitCondition?: string; logMessage?: string }[]>();
  private readonly dirtyBreakpoints = new Set<string>();
  private breakOnExceptions = false;
  private dirtyExceptions = false;
  private configured = false;
  private pyReady = false;
  private started = false;
  private paused = false;
  private terminated = false;
  private disposed = false;
  private readonly waiters = new Map<number, (msg: Record<string, unknown>) => void>();
  private cmdSeq = 1;
  private buf = '';

  private sendEvent(event: string, body?: Record<string, unknown>): void {
    if (this.disposed) return;
    this.emitter.fire({ seq: this.seq++, type: 'event', event, body });
  }

  private terminateOnce(): void {
    if (this.terminated || this.disposed) return;
    this.terminated = true;
    this.sendEvent('terminated');
  }

  private sendResponse(req: DapRequest, body?: Record<string, unknown>, success = true, message?: string): void {
    if (this.disposed) return;
    this.emitter.fire({
      seq: this.seq++,
      type: 'response',
      request_seq: req.seq,
      command: req.command,
      success,
      message,
      body,
    });
  }

  private sendPy(payload: Record<string, unknown>): void {
    if (this.socket && !this.socket.destroyed) {
      this.socket.write(`${JSON.stringify(payload)}\n`);
    }
  }

  private askPy(payload: Record<string, unknown>): Promise<Record<string, unknown>> {
    if (!this.socket || this.socket.destroyed) {
      return Promise.resolve({ error: 'Debug session ended' });
    }
    const seq = this.cmdSeq++;
    return new Promise((resolve) => {
      const timer = setTimeout(() => {
        if (this.waiters.delete(seq)) {
          resolve({ error: 'Debug request timed out' });
        }
      }, ASK_PY_TIMEOUT_MS);
      this.waiters.set(seq, (msg) => {
        clearTimeout(timer);
        resolve(msg);
      });
      this.sendPy({ ...payload, seq });
    });
  }

  private flushStart(): void {
    if (this.started || !this.configured || !this.pyReady || !this.socket || this.socket.destroyed) {
      return;
    }
    this.started = true;
    for (const [localFile, bps] of this.pendingBreakpoints) {
      const remote = toRemotePath(localFile, this.config.pathMappings);
      this.sendPy({ cmd: 'setBreakpoints', file: remote, breakpoints: bps });
    }
    this.dirtyBreakpoints.clear();
    if (this.breakOnExceptions) {
      this.sendPy({ cmd: 'setExceptionBreakpoints', enabled: true });
    }
    this.dirtyExceptions = false;
    this.paused = false;
    this.sendPy({ cmd: 'continue' });
  }

  handleMessage(message: vscode.DebugProtocolMessage): void {
    const req = message as DapRequest;
    void this.dispatch(req).catch((err) => {
      this.sendResponse(req, undefined, false, String(err));
    });
  }

  private async dispatch(req: DapRequest): Promise<void> {
    switch (req.command) {
      case 'initialize':
        this.sendResponse(req, {
          supportsConfigurationDoneRequest: true,
          supportsConditionalBreakpoints: true,
          supportsHitConditionalBreakpoints: true,
          supportsLogPoints: true,
          supportsSetVariable: true,
          supportsEvaluateForHovers: true,
          supportsTerminateRequest: true,
          exceptionBreakpointFilters: [
            { filter: 'raised', label: 'Raised Exceptions', default: false },
          ],
        });
        this.sendEvent('initialized');
        return;

      case 'launch':
        await this.launch(req, (req.arguments ?? {}) as unknown as LaunchConfig);
        return;

      case 'attach':
        await this.attach(req, (req.arguments ?? {}) as unknown as LaunchConfig);
        return;

      case 'setBreakpoints': {
        const source = (req.arguments?.source as { path?: string } | undefined)?.path ?? '';
        const bps = ((req.arguments?.breakpoints as { line: number; condition?: string; hitCondition?: string; logMessage?: string }[] | undefined) ?? []);
        this.pendingBreakpoints.set(source, bps);
        if (this.socket && this.started && this.paused) {
          this.dirtyBreakpoints.delete(source);
          const remote = toRemotePath(source, this.config.pathMappings);
          const reply = await this.askPy({ cmd: 'setBreakpoints', file: remote, breakpoints: bps });
          this.sendResponse(req, { breakpoints: reply.breakpoints ?? bps.map((b) => ({ line: b.line, verified: true })) });
        } else {
          if (this.started) {
            this.dirtyBreakpoints.add(source);
          }
          this.sendResponse(req, { breakpoints: bps.map((b) => ({ line: b.line, verified: true })) });
        }
        return;
      }

      case 'setExceptionBreakpoints': {
        const filters = (req.arguments?.filters as string[] | undefined) ?? [];
        this.breakOnExceptions = filters.includes('raised');
        if (this.socket && this.started && this.paused) {
          this.dirtyExceptions = false;
          await this.askPy({ cmd: 'setExceptionBreakpoints', enabled: this.breakOnExceptions });
        } else if (this.started) {
          this.dirtyExceptions = true;
        }
        this.sendResponse(req);
        return;
      }

      case 'configurationDone':
        this.configured = true;
        this.sendResponse(req);
        this.flushStart();
        return;

      case 'threads':
        this.sendResponse(req, { threads: [{ id: 1, name: 'MainThread' }] });
        return;

      case 'stackTrace':
        this.sendResponse(req, {
          stackFrames: this.frames.map((f) => ({
            id: f.id,
            name: f.name,
            line: f.line,
            column: 1,
            source: { name: f.file.split(/[\\/]/).pop(), path: toLocalPath(f.file, this.config.pathMappings) },
          })),
          totalFrames: this.frames.length,
        });
        return;

      case 'scopes': {
        const frameId = Number(req.arguments?.frameId ?? 0);
        this.sendResponse(req, {
          scopes: [
            { name: 'Locals', variablesReference: frameId * 2 + 1, expensive: false },
            { name: 'Globals', variablesReference: frameId * 2 + 2, expensive: true },
          ],
        });
        return;
      }

      case 'variables': {
        if (!this.paused) {
          this.sendResponse(req, { variables: [] });
          return;
        }
        const ref = Number(req.arguments?.variablesReference ?? 1);
        const frameId = ref < CONTAINER_REF_BASE ? Math.floor((ref - 1) / 2) : 0;
        const scope = ref % 2 === 1 ? 'locals' : 'globals';
        const reply = await this.askPy({ cmd: 'variables', ref, frameId, scope });
        const vars = ((reply.variables as { name: string; value: string; type: string; ref?: number }[]) ?? []).map((v) => ({
          name: v.name,
          value: v.value,
          type: v.type,
          variablesReference: v.ref ?? 0,
        }));
        this.sendResponse(req, { variables: vars });
        return;
      }

      case 'setVariable': {
        if (!this.paused) {
          this.sendResponse(req, undefined, false, 'Target is running.');
          return;
        }
        const ref = Number(req.arguments?.variablesReference ?? 1);
        if (ref >= CONTAINER_REF_BASE) {
          this.sendResponse(req, undefined, false, 'Setting nested container elements is not supported.');
          return;
        }
        const frameId = Math.floor((ref - 1) / 2);
        const scope = ref % 2 === 1 ? 'locals' : 'globals';
        const name = String(req.arguments?.name ?? '');
        const value = String(req.arguments?.value ?? '');
        const reply = await this.askPy({ cmd: 'setVariable', frameId, scope, name, value });
        if (reply.error) {
          this.sendResponse(req, undefined, false, String(reply.error));
        } else {
          this.sendResponse(req, { value: String(reply.value ?? ''), type: String(reply.type ?? '') });
        }
        return;
      }

      case 'evaluate': {
        if (!this.paused) {
          this.sendResponse(req, undefined, false, 'Target is running.');
          return;
        }
        const frameId = Number(req.arguments?.frameId ?? 0);
        const expression = String(req.arguments?.expression ?? '');
        const reply = await this.askPy({ cmd: 'evaluate', frameId, expression });
        if (reply.error) {
          this.sendResponse(req, undefined, false, String(reply.error));
        } else {
          this.sendResponse(req, {
            result: String(reply.result ?? ''),
            type: String(reply.type ?? ''),
            variablesReference: Number(reply.ref ?? 0),
          });
        }
        return;
      }

      case 'continue':
        this.paused = false;
        this.sendPy({ cmd: 'continue' });
        this.sendResponse(req, { allThreadsContinued: true });
        return;

      case 'next':
        this.paused = false;
        this.sendPy({ cmd: 'next' });
        this.sendResponse(req);
        return;

      case 'stepIn':
        this.paused = false;
        this.sendPy({ cmd: 'stepIn' });
        this.sendResponse(req);
        return;

      case 'stepOut':
        this.paused = false;
        this.sendPy({ cmd: 'stepOut' });
        this.sendResponse(req);
        return;

      case 'disconnect':
      case 'terminate':
        this.sendPy({ cmd: 'quit' });
        this.cleanup();
        this.sendResponse(req);
        return;

      default:
        this.sendResponse(req);
    }
  }

  private async launch(req: DapRequest, cfg: LaunchConfig): Promise<void> {
    if (!vscode.workspace.isTrusted) {
      this.sendResponse(req, undefined, false, vscode.l10n.t('Debugging is disabled in an untrusted workspace.'));
      return;
    }
    this.config = cfg;
    const target = cfg.module ?? cfg.program;
    if (!target) {
      this.sendResponse(req, undefined, false, vscode.l10n.t("Specify 'program' or 'module' in the launch configuration."));
      return;
    }

    this.server?.close();
    this.server = undefined;
    let port: number;
    try {
      port = await new Promise<number>((resolve, reject) => {
        const srv = net.createServer((sock) => this.onConnect(sock));
        this.server = srv;
        srv.once('error', (err) => {
          srv.close();
          if (this.server === srv) this.server = undefined;
          reject(err);
        });
        srv.listen(0, '127.0.0.1', () => {
          srv.on('error', () => this.cleanup());
          const addr = srv.address();
          resolve(typeof addr === 'object' && addr ? addr.port : 0);
        });
      });
    } catch (err) {
      this.cleanup();
      this.sendResponse(req, undefined, false, String(err));
      return;
    }
    if (this.disposed) {
      this.cleanup();
      return;
    }

    const programUri = cfg.program ? vscode.Uri.file(cfg.program) : undefined;
    const cwdUri = cfg.cwd ? vscode.Uri.file(cfg.cwd) : undefined;
    const programFolder = (programUri && vscode.workspace.getWorkspaceFolder(programUri))
      ?? (cwdUri && vscode.workspace.getWorkspaceFolder(cwdUri))
      ?? this.sessionFolder
      ?? activeFolder();
    const cwd = cfg.cwd ?? programFolder?.uri.fsPath ?? (cfg.program ? dirname(cfg.program) : undefined);
    let exe = cfg.python || pythonExecutable(programFolder?.uri);
    if (cfg.python && !isAbsolute(cfg.python) && (cfg.python.includes('/') || cfg.python.includes('\\'))) {
      const base = cwd ?? programFolder?.uri.fsPath;
      if (base) {
        exe = resolve(base, cfg.python);
      }
    }
    const env: NodeJS.ProcessEnv = {
      ...process.env,
      ...(cfg.env ?? {}),
      OPENPYTHON_DEBUG_HOST: '127.0.0.1',
      OPENPYTHON_DEBUG_PORT: String(port),
      OPENPYTHON_STOP_ON_ENTRY: cfg.stopOnEntry ? '1' : '0',
      OPENPYTHON_DEBUG_MODE: cfg.module ? 'module' : 'script',
      OPENPYTHON_DEBUG_TARGET: target,
      OPENPYTHON_DEBUG_ARGS: JSON.stringify(cfg.args ?? []),
      OPENPYTHON_SKIP_FILES: JSON.stringify(cfg.skipFiles ?? []),
    };

    try {
      this.child = spawn(exe, ['-u', '-c', DEBUGGER_SCRIPT], { cwd, env, windowsHide: true });
    } catch (err) {
      this.cleanup();
      this.sendResponse(req, undefined, false, String(err));
      return;
    }
    this.child.stdout?.setEncoding('utf8');
    this.child.stderr?.setEncoding('utf8');
    this.child.stdout?.on('data', (d: string) => this.sendEvent('output', { category: 'stdout', output: d }));
    this.child.stderr?.on('data', (d: string) => this.sendEvent('output', { category: 'stderr', output: d }));
    this.child.on('error', (err) => {
      this.sendEvent('output', { category: 'stderr', output: `Failed to start Python: ${err.message}\n` });
      this.terminateOnce();
      this.cleanup();
    });
    this.child.on('close', () => {
      this.terminateOnce();
      this.cleanup();
    });

    this.sendResponse(req);
  }

  /** Listens on `host:port` (default `127.0.0.1:5678`) for a remote OpenPython debug script to connect. */
  private async attach(req: DapRequest, cfg: LaunchConfig): Promise<void> {
    if (!vscode.workspace.isTrusted) {
      this.sendResponse(req, undefined, false, vscode.l10n.t('Debugging is disabled in an untrusted workspace.'));
      return;
    }
    this.config = cfg;
    const host = cfg.host ?? '127.0.0.1';
    const port = cfg.port ?? 5678;
    this.server?.close();
    this.server = undefined;
    try {
      await new Promise<void>((resolve, reject) => {
        const srv = net.createServer((sock) => this.onConnect(sock));
        this.server = srv;
        srv.once('error', (err) => {
          srv.close();
          if (this.server === srv) this.server = undefined;
          reject(err);
        });
        srv.listen(port, host, () => {
          srv.on('error', () => this.cleanup());
          resolve();
        });
      });
      if (this.disposed) {
        this.cleanup();
        return;
      }
      this.sendEvent('output', { category: 'console', output: `Listening for OpenPython debugger on ${host}:${port}...\n` });
      this.sendResponse(req);
    } catch (err) {
      this.cleanup();
      this.sendResponse(req, undefined, false, String(err));
    }
  }

  private onConnect(sock: net.Socket): void {
    if (this.socket) {
      sock.destroy();
      return;
    }
    this.socket = sock;
    this.server?.close();
    this.server = undefined;
    this.buf = '';
    sock.on('error', () => this.cleanup());
    sock.on('close', () => {
      for (const resolve of this.waiters.values()) {
        resolve({ error: 'Debug session ended' });
      }
      this.waiters.clear();
      if (!this.child) {
        this.terminateOnce();
        this.cleanup();
      }
    });
    sock.setEncoding('utf8');
    sock.on('data', (chunk: string) => {
      if (this.buf.length + chunk.length > MAX_DAP_BUF_CHARS) {
        this.buf = '';
        this.cleanup();
        return;
      }
      this.buf += chunk;
      let start = 0;
      for (let nl = this.buf.indexOf('\n', start); nl >= 0; nl = this.buf.indexOf('\n', start)) {
        const line = this.buf.slice(start, nl).trim();
        start = nl + 1;
        if (!line) continue;
        try {
          this.onPyMessage(JSON.parse(line) as Record<string, unknown>);
        } catch {
          // Ignore malformed lines
        }
      }
      if (start > 0) {
        this.buf = start < this.buf.length ? this.buf.slice(start) : '';
      }
    });
  }

  private onPyMessage(msg: Record<string, unknown>): void {
    const seq = typeof msg.seq === 'number' ? msg.seq : undefined;
    if (seq !== undefined && this.waiters.has(seq)) {
      const w = this.waiters.get(seq)!;
      this.waiters.delete(seq);
      w(msg);
      return;
    }
    if (msg.event === 'ready') {
      this.pyReady = true;
      this.paused = true;
      this.flushStart();
    } else if (msg.event === 'stopped') {
      this.paused = true;
      if (this.dirtyBreakpoints.size > 0) {
        for (const localFile of this.dirtyBreakpoints) {
          const bps = this.pendingBreakpoints.get(localFile) ?? [];
          const remote = toRemotePath(localFile, this.config.pathMappings);
          this.sendPy({ cmd: 'setBreakpoints', file: remote, breakpoints: bps });
        }
        this.dirtyBreakpoints.clear();
      }
      if (this.dirtyExceptions) {
        this.sendPy({ cmd: 'setExceptionBreakpoints', enabled: this.breakOnExceptions });
        this.dirtyExceptions = false;
      }
      this.frames = (msg.frames as FrameInfo[]) ?? [];
      this.sendEvent('stopped', { reason: String(msg.reason ?? 'step'), threadId: 1, allThreadsStopped: true });
    } else if (msg.event === 'output') {
      this.sendEvent('output', { category: 'console', output: String(msg.text ?? '') });
    } else if (msg.event === 'terminated') {
      this.terminateOnce();
    }
  }

  private cleanup(): void {
    this.buf = '';
    this.frames = [];
    for (const resolve of this.waiters.values()) {
      resolve({ error: 'Debug session ended' });
    }
    this.waiters.clear();
    this.socket?.destroy();
    this.socket = undefined;
    this.server?.close();
    this.server = undefined;
    if (this.child && !this.child.killed) {
      this.child.kill();
    }
    this.child = undefined;
  }

  dispose(): void {
    this.disposed = true;
    this.cleanup();
    this.emitter.dispose();
  }
}

export function registerDebugger(): vscode.Disposable[] {
  return [
    vscode.debug.registerDebugAdapterDescriptorFactory('openpython', {
      createDebugAdapterDescriptor: (session) => new vscode.DebugAdapterInlineImplementation(new PythonDebugSession(session.workspaceFolder)),
    }),
    vscode.languages.registerInlineValuesProvider({ language: 'python' }, {
      provideInlineValues(document, viewport, context) {
        const out: vscode.InlineValue[] = [];
        const seen = new Set<string>();
        const endLine = Math.min(viewport.end.line, context.stoppedLocation.end.line);
        let inTriple = '';
        for (let line = 0; line <= endLine; line++) {
          const raw = document.lineAt(line).text;
          const inViewport = line >= viewport.start.line;
          if (!inViewport && !inTriple && !raw.includes('"""') && !raw.includes("'''")) {
            continue;
          }
          let sanitized = '';
          let inQuote = '';
          for (let i = 0; i < raw.length; i++) {
            const ch = raw[i];
            if (inTriple) {
              if (ch === '\\') {
                if (inViewport) sanitized += '  ';
                i++;
              } else if (raw.startsWith(inTriple, i)) {
                inTriple = '';
                if (inViewport) sanitized += '   ';
                i += 2;
              } else if (inViewport) {
                sanitized += ' ';
              }
              continue;
            }
            if (inQuote) {
              if (ch === '\\') {
                if (inViewport) sanitized += '  ';
                i++;
              } else if (ch === inQuote) {
                inQuote = '';
                if (inViewport) sanitized += ' ';
              } else if (inViewport) {
                sanitized += ' ';
              }
              continue;
            }
            if (ch === '#') {
              break;
            }
            if ((ch === '"' || ch === "'") && raw[i + 1] === ch && raw[i + 2] === ch) {
              inTriple = ch.repeat(3);
              if (inViewport) {
                sanitized = sanitized.replace(/(^|[^\w])([rRuUbBfFtT]{1,2})$/, (_, pre: string, pfx: string) => pre + ' '.repeat(pfx.length)) + '   ';
              }
              i += 2;
              continue;
            }
            if (ch === '"' || ch === "'") {
              inQuote = ch;
              if (inViewport) {
                sanitized = sanitized.replace(/(^|[^\w])([rRuUbBfFtT]{1,2})$/, (_, pre: string, pfx: string) => pre + ' '.repeat(pfx.length)) + ' ';
              }
              continue;
            }
            if (inViewport) sanitized += ch;
          }
          if (!inViewport) {
            continue;
          }
          for (const m of sanitized.matchAll(/\b([a-zA-Z_]\w*)\b/g)) {
            const name = m[1];
            const col = m.index ?? 0;
            if (col > 0 && sanitized[col - 1] === '.') {
              continue;
            }
            if (seen.has(name) || KEYWORDS.has(name) || name === 'self' || name === 'cls') {
              continue;
            }
            seen.add(name);
            out.push(new vscode.InlineValueVariableLookup(new vscode.Range(line, col, line, col + name.length), name, false));
          }
        }
        return out;
      },
    }),
    vscode.commands.registerCommand('openpython.debugFile', async (resource?: vscode.Uri) => {
      const uri = pythonFileOf(resource);
      if (!uri) {
        void vscode.window.showWarningMessage(vscode.l10n.t('Open a Python file to debug it.'));
        return;
      }
      await vscode.workspace.textDocuments.find((d) => d.uri.toString() === uri.toString())?.save();
      await vscode.debug.startDebugging(vscode.workspace.getWorkspaceFolder(uri), {
        type: 'openpython',
        request: 'launch',
        name: 'Debug Current File',
        program: uri.fsPath,
      });
    }),
  ];
}
