/**
 * VS Code Test Explorer for pytest and unittest: discovers tests from the
 * workspace index and supports Run, Debug, and Coverage profiles.
 */
import { spawn, type ChildProcess } from 'node:child_process';
import { mkdirSync, unlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import * as vscode from 'vscode';
import { PROFILE_SCRIPT } from './core/profile';
import { discoverTests, isTestFilePath, parseCoberturaXml, parsePytestOutput, testClasses, type DiscoveredTest } from './core/pytest';
import type { FileInfo } from './core/symbols';
import { pythonExecutable } from './launchpad';
import { localFile, words } from './tools';
import { rangeOf, type Workspace } from './workspace';

const SYNC_DELAY_MS = 300;
const MAX_TEST_BUFFER_CHARS = 8 * 1024 * 1024;
const DEBUG_CANCEL_CLEANUP_MS = 15_000;

export type Outcome = 'passed' | 'failed' | 'skipped' | 'errored';
export type Mode = 'run' | 'debug' | 'coverage' | 'profile';

export interface Testing {
  disposables: vscode.Disposable[];
  testCount(): number;
}

export function registerTesting(workspace: Workspace): Testing {
  const { index } = workspace;
  const controller = vscode.tests.createTestController('openpython', 'Python tests');
  const nodeIds = new WeakMap<vscode.TestItem, string>();
  const dynamicParams = new WeakSet<vscode.TestItem>();
  const coverageDetails = new WeakMap<vscode.FileCoverage, vscode.StatementCoverage[]>();
  let disposed = false;
  const activeChildren = new Set<ChildProcess>();
  const activeTempFiles = new Set<string>();
  const pendingCleanups = new Set<() => void>();
  const syncedInfo = new Map<string, FileInfo>();
  let syncGen = 0;
  const fileKey = (uri: vscode.Uri, folder: vscode.WorkspaceFolder): { itemId: string; rel: string } => {
    const rel = vscode.workspace.asRelativePath(uri, false).replace(/\\/g, '/');
    const multi = (vscode.workspace.workspaceFolders?.length ?? 0) > 1;
    const itemId = multi ? `${folder.name}/${rel}` : rel;
    return { itemId, rel };
  };

  const syncFile = async (uriStr: string): Promise<void> => {
    if (disposed) return;
    const uri = vscode.Uri.parse(uriStr);
    const folder = vscode.workspace.getWorkspaceFolder(uri);
    if (!folder || workspace.isExternal(uriStr)) {
      return;
    }
    const { itemId, rel } = fileKey(uri, folder);
    const info = index.files.get(uriStr);
    if (!info) {
      syncedInfo.delete(uriStr);
      controller.items.delete(itemId);
      return;
    }
    if (!isTestFilePath(rel) && testClasses(index, info).length === 0) {
      syncedInfo.delete(uriStr);
      controller.items.delete(itemId);
      return;
    }
    const doc = await workspace.docAt(uriStr);
    if (disposed || !doc || index.files.get(uriStr) !== info) {
      return;
    }
    const discovered = discoverTests(doc, rel, index);
    if (discovered.length === 0) {
      syncedInfo.delete(uriStr);
      controller.items.delete(itemId);
      return;
    }

    const prefix = itemId !== rel ? `${folder.name}/` : '';
    const toItems = (list: DiscoveredTest[]): vscode.TestItem[] =>
      list.map((t) => {
        const item = controller.createTestItem(`${prefix}${t.id}`, t.label, uri);
        item.range = rangeOf(doc, t);
        nodeIds.set(item, t.nodeId);
        if (t.children?.length) {
          item.children.replace(toItems(t.children));
        }
        return item;
      });

    let fileItem = controller.items.get(itemId);
    if (!fileItem) {
      fileItem = controller.createTestItem(itemId, rel.split('/').pop() ?? rel, uri);
      fileItem.description = itemId.includes('/') ? itemId.slice(0, itemId.lastIndexOf('/')) : '';
      nodeIds.set(fileItem, rel);
      controller.items.add(fileItem);
    }
    fileItem.children.replace(toItems(discovered));
    syncedInfo.set(uriStr, info);
  };

  const syncAll = async (): Promise<void> => {
    if (disposed) return;
    const gen = ++syncGen;
    const active = new Set<string>();
    const activeUris = new Set<string>();
    const toSync: string[] = [];
    for (const uriStr of [...index.files.keys()]) {
      if (workspace.isExternal(uriStr)) continue;
      const uri = vscode.Uri.parse(uriStr);
      const folder = vscode.workspace.getWorkspaceFolder(uri);
      if (!folder) continue;
      const { itemId, rel } = fileKey(uri, folder);
      const info = index.files.get(uriStr);
      if (info && (isTestFilePath(rel) || testClasses(index, info).length > 0)) {
        active.add(itemId);
        activeUris.add(uriStr);
        if (syncedInfo.get(uriStr) !== info) {
          toSync.push(uriStr);
        }
      }
    }
    for (let i = 0; i < toSync.length; i += 32) {
      if (disposed || gen !== syncGen) return;
      await Promise.all(toSync.slice(i, i + 32).map((u) => syncFile(u)));
    }
    if (disposed || gen !== syncGen) return;
    for (const uriStr of [...syncedInfo.keys()]) {
      if (!activeUris.has(uriStr)) {
        syncedInfo.delete(uriStr);
      }
    }
    controller.items.forEach((item) => {
      if (!active.has(item.id)) {
        controller.items.delete(item.id);
      }
    });
  };

  controller.refreshHandler = async () => {
    await workspace.scan();
    await syncAll();
  };

  let timer: ReturnType<typeof setTimeout> | undefined;
  const fileTimers = new Map<string, ReturnType<typeof setTimeout>>();
  const changed = workspace.onDidChange(() => {
    clearTimeout(timer);
    timer = setTimeout(() => void syncAll().catch(() => undefined), SYNC_DELAY_MS);
  });
  const declChanged = workspace.onDidChangeDeclarations((uriStr) => {
    clearTimeout(fileTimers.get(uriStr));
    fileTimers.set(uriStr, setTimeout(() => {
      fileTimers.delete(uriStr);
      void syncFile(uriStr).catch(() => undefined);
    }, SYNC_DELAY_MS));
  });

  const collectLeaves = (items: readonly vscode.TestItem[], excluded: ReadonlySet<string>): vscode.TestItem[] => {
    const out: vscode.TestItem[] = [];
    const visit = (item: vscode.TestItem): void => {
      if (excluded.has(item.id)) {
        return;
      }
      if (item.children.size === 0) {
        out.push(item);
        return;
      }
      // If all children are dynamically created `@pytest.mark.parametrize` sub-items
      // and none are excluded, clear them and run the parent function so parameter edits stay in sync.
      let allDynamic = true;
      let anyExcluded = false;
      item.children.forEach((child) => {
        if (!dynamicParams.has(child)) allDynamic = false;
        if (excluded.has(child.id)) anyExcluded = true;
      });
      if (allDynamic && !anyExcluded) {
        item.children.replace([]);
        out.push(item);
        return;
      }
      item.children.forEach(visit);
    };
    items.forEach(visit);
    return out;
  };

  const runHandler = async (request: vscode.TestRunRequest, token: vscode.CancellationToken, mode: Mode): Promise<void> => {
    if (!vscode.workspace.isTrusted) {
      void vscode.window.showWarningMessage(vscode.l10n.t('Running Python tests is disabled in an untrusted workspace.'));
      return;
    }
    const run = controller.createTestRun(request);
    const excluded = new Set((request.exclude ?? []).map((i) => i.id));
    const roots: vscode.TestItem[] = [];
    if (request.include) {
      request.include.forEach((i) => {
        if (!excluded.has(i.id)) roots.push(i);
      });
    } else {
      controller.items.forEach((i) => {
        if (!excluded.has(i.id)) roots.push(i);
      });
    }
    const leaves = collectLeaves(roots, excluded);
    leaves.forEach((item) => run.enqueued(item));

    const byFolder = new Map<vscode.WorkspaceFolder, vscode.TestItem[]>();
    for (const leaf of leaves) {
      const f = (leaf.uri && vscode.workspace.getWorkspaceFolder(leaf.uri))
        ?? vscode.workspace.workspaceFolders?.[0];
      if (!f) continue;
      const list = byFolder.get(f);
      if (list) list.push(leaf);
      else byFolder.set(f, [leaf]);
    }
    if (byFolder.size === 0) {
      run.end();
      return;
    }

    const nodeIdOf = (item: vscode.TestItem): string => nodeIds.get(item) ?? item.id;

    try {
      for (const [folder, folderLeaves] of byFolder) {
        if (disposed || token.isCancellationRequested) break;
        const byId = new Map(folderLeaves.map((item) => [nodeIdOf(item), item]));
        const configured = vscode.workspace.getConfiguration('openpython.pytest', folder).get<string>('command', '').trim();
        const baseCmd = configured
          ? words(configured).map((w) => w.replaceAll('${workspaceFolder}', folder.uri.fsPath))
          : [pythonExecutable(folder.uri), '-m', 'pytest'];

        const covDir = join(tmpdir(), 'openpython-coverage');
        const covPath = join(covDir, `coverage.${Date.now()}.xml`);
        const covDataPath = join(covDir, `.coverage.${Date.now()}`);
        const args = ['-v', '--tb=short'];
        if (mode === 'coverage') {
          mkdirSync(covDir, { recursive: true });
          activeTempFiles.add(covPath);
          activeTempFiles.add(covDataPath);
          args.push('--cov=.', `--cov-report=xml:${covPath}`);
        }
        if (request.include || excluded.size > 0 || byFolder.size > 1) {
          args.push(...folderLeaves.map(nodeIdOf));
        }

        const reportPytestResults = (stdout: string, stderr: string, code: number | null): void => {
          const parsed = parsePytestOutput(stdout);
          const outcomeRank: Record<Outcome, number> = { skipped: 0, passed: 1, failed: 2, errored: 3 };
          const parentOutcomes = new Map<vscode.TestItem, { outcome: Outcome; message?: string }>();
          for (const res of parsed) {
            let item = byId.get(res.nodeId);
            let parentForParam: vscode.TestItem | undefined;
            if (!item && res.nodeId.includes('[')) {
              const bracket = res.nodeId.indexOf('[');
              const parent = byId.get(res.nodeId.slice(0, bracket));
              if (parent) {
                parentForParam = parent;
                const paramLabel = res.nodeId.slice(bracket);
                const paramId = `${parent.id}${paramLabel}`;
                item = parent.children.get(paramId);
                if (!item) {
                  item = controller.createTestItem(paramId, paramLabel, parent.uri);
                  item.range = parent.range;
                  nodeIds.set(item, res.nodeId);
                  dynamicParams.add(item);
                  parent.children.add(item);
                }
              }
            }
            if (!item) continue;
            if (res.outcome === 'passed') run.passed(item);
            else if (res.outcome === 'failed') run.failed(item, new vscode.TestMessage(res.message ?? 'Test failed'));
            else if (res.outcome === 'skipped') run.skipped(item);
            else run.errored(item, new vscode.TestMessage(res.message ?? 'Test error'));
            if (parentForParam) {
              const prev = parentOutcomes.get(parentForParam);
              if (!prev || outcomeRank[res.outcome] > outcomeRank[prev.outcome]) {
                parentOutcomes.set(parentForParam, { outcome: res.outcome, message: res.message });
              }
            }
          }
          for (const [parent, agg] of parentOutcomes) {
            if (agg.outcome === 'passed') run.passed(parent);
            else if (agg.outcome === 'failed') run.failed(parent, new vscode.TestMessage(agg.message ?? 'Test failed'));
            else if (agg.outcome === 'skipped') run.skipped(parent);
            else run.errored(parent, new vscode.TestMessage(agg.message ?? 'Test error'));
          }
          if (parsed.length === 0 && code !== 0 && !token.isCancellationRequested) {
            const msg = new vscode.TestMessage((stderr || stdout || 'pytest failed during collection').trim().slice(0, 500));
            folderLeaves.forEach((item) => run.errored(item, msg));
          }
        };

        if (mode === 'debug') {
          folderLeaves.forEach((item) => run.started(item));
          const sessionName = `Debug Python Tests (${Date.now()})`;
          let activeSession: vscode.DebugSession | undefined;
          let cancelledEarly = false;
          let resolveEnded!: () => void;
          const ended = new Promise<void>((resolve) => {
            resolveEnded = resolve;
          });
          const startSub = vscode.debug.onDidStartDebugSession((s) => {
            if (s.name === sessionName) {
              activeSession = s;
              if (token.isCancellationRequested || cancelledEarly) {
                void vscode.debug.stopDebugging(s);
                startSub.dispose();
                termSub.dispose();
              }
            }
          });
          const termSub = vscode.debug.onDidTerminateDebugSession((s) => {
            if (s.name === sessionName) {
              startSub.dispose();
              termSub.dispose();
              resolveEnded();
            }
          });
          let cancelSub: vscode.Disposable | undefined;
          let keepStartSubForCancel = false;
          let fallbackTimer: ReturnType<typeof setTimeout> | undefined;
          const cleanupDebugSubs = (): void => {
            clearTimeout(fallbackTimer);
            startSub.dispose();
            termSub.dispose();
            pendingCleanups.delete(cleanupDebugSubs);
          };
          pendingCleanups.add(cleanupDebugSubs);
          try {
            const started = await vscode.debug.startDebugging(folder, {
              type: 'openpython',
              request: 'launch',
              name: sessionName,
              module: 'pytest',
              args: ['-v', ...folderLeaves.map(nodeIdOf)],
              cwd: folder.uri.fsPath,
            });
            if (started) {
              if (token.isCancellationRequested) {
                cancelledEarly = true;
                if (activeSession) {
                  void vscode.debug.stopDebugging(activeSession);
                } else {
                  keepStartSubForCancel = true;
                }
              } else {
                cancelSub = token.onCancellationRequested(() => {
                  cancelledEarly = true;
                  if (activeSession) {
                    void vscode.debug.stopDebugging(activeSession);
                  } else {
                    keepStartSubForCancel = true;
                  }
                  resolveEnded();
                });
                await ended;
              }
              folderLeaves.forEach((item) => run.skipped(item));
            } else {
              folderLeaves.forEach((item) => run.errored(item, new vscode.TestMessage('Failed to start debug session')));
            }
          } catch (e) {
            folderLeaves.forEach((item) => run.errored(item, new vscode.TestMessage(String(e))));
          } finally {
            cancelSub?.dispose();
            if (keepStartSubForCancel) {
              fallbackTimer = setTimeout(cleanupDebugSubs, DEBUG_CANCEL_CLEANUP_MS);
            } else {
              cleanupDebugSubs();
            }
          }
          continue;
        }

        if (mode === 'profile') {
          folderLeaves.forEach((item) => run.started(item));
          const target = folderLeaves[0]?.uri?.fsPath ?? '';
          const outDir = join(tmpdir(), 'openpython-profiles');
          mkdirSync(outDir, { recursive: true });
          const outFile = join(outDir, `test-profile.${Date.now()}.json`);
          activeTempFiles.add(outFile);
          await new Promise<void>((resolve) => {
            const exe = pythonExecutable(folder.uri);
            if (!exe) {
              activeTempFiles.delete(outFile);
              folderLeaves.forEach((item) => run.errored(item, new vscode.TestMessage('No Python executable configured.')));
              resolve();
              return;
            }
            let child: ChildProcess;
            try {
              child = spawn(exe, ['-c', PROFILE_SCRIPT], {
                cwd: folder.uri.fsPath,
                windowsHide: true,
                env: {
                  ...process.env,
                  OPENPYTHON_PROFILE_TARGET: target,
                  OPENPYTHON_PROFILE_OUT: outFile,
                  OPENPYTHON_PROFILE_MODE: 'pytest',
                  OPENPYTHON_PROFILE_ARGS: JSON.stringify(['-v', '--tb=short', ...folderLeaves.map(nodeIdOf)]),
                },
              });
            } catch (e) {
              activeTempFiles.delete(outFile);
              folderLeaves.forEach((item) => run.errored(item, new vscode.TestMessage(e instanceof Error ? e.message : String(e))));
              resolve();
              return;
            }
            activeChildren.add(child);
            const outChunks: string[] = [];
            const errChunks: string[] = [];
            let outLen = 0;
            let errLen = 0;
            let settled = false;
            child.stdout?.setEncoding('utf8');
            child.stderr?.setEncoding('utf8');
            child.stdout?.on('data', (chunk: string) => {
              if (outLen < MAX_TEST_BUFFER_CHARS) {
                outChunks.push(chunk);
                outLen += chunk.length;
              }
              run.appendOutput(chunk.replace(/\r?\n/g, '\r\n'));
            });
            child.stderr?.on('data', (chunk: string) => {
              if (errLen < MAX_TEST_BUFFER_CHARS) {
                errChunks.push(chunk);
                errLen += chunk.length;
              }
              run.appendOutput(chunk.replace(/\r?\n/g, '\r\n'));
            });
            const cancel = token.onCancellationRequested(() => child.kill());
            const deleteOut = (): void => {
              activeTempFiles.delete(outFile);
              void Promise.resolve(vscode.workspace.fs.delete(vscode.Uri.file(outFile))).catch(() => undefined);
            };
            child.on('close', (code) => {
              if (settled) return;
              settled = true;
              activeChildren.delete(child);
              cancel.dispose();
              const outUri = vscode.Uri.file(outFile);
              if (disposed || token.isCancellationRequested) {
                deleteOut();
                if (!disposed) folderLeaves.forEach((item) => run.skipped(item));
                resolve();
                return;
              }
              const stdoutText = outChunks.join('');
              const stderrText = errChunks.join('');
              reportPytestResults(stdoutText, stderrText, code);
              void Promise.resolve(vscode.commands.executeCommand('openpython.openProfile', outUri))
                .then(() => undefined, () => undefined)
                .finally(() => {
                  deleteOut();
                  resolve();
                });
            });
            child.on('error', (e) => {
              if (settled) return;
              settled = true;
              activeChildren.delete(child);
              cancel.dispose();
              deleteOut();
              if (!disposed) {
                folderLeaves.forEach((item) => run.errored(item, new vscode.TestMessage(e.message)));
              }
              resolve();
            });
          });
          continue;
        }

        folderLeaves.forEach((item) => run.started(item));

        const runCmd = (cmd: string[], cmdArgs: string[]): Promise<{ stdout: string; stderr: string; code: number | null }> =>
          new Promise((resolve) => {
            if (!cmd[0]) {
              resolve({ stdout: '', stderr: 'Empty pytest command.', code: 1 });
              return;
            }
            let child: ChildProcess;
            try {
              child = spawn(cmd[0], [...cmd.slice(1), ...cmdArgs], {
                cwd: folder.uri.fsPath,
                windowsHide: true,
                env: mode === 'coverage' ? { ...process.env, COVERAGE_FILE: covDataPath } : process.env,
              });
            } catch (e) {
              resolve({ stdout: '', stderr: e instanceof Error ? e.message : String(e), code: 1 });
              return;
            }
            activeChildren.add(child);
            const out: string[] = [];
            const err: string[] = [];
            let outLen = 0;
            let errLen = 0;
            let settled = false;
            child.stdout?.setEncoding('utf8');
            child.stderr?.setEncoding('utf8');
            const cancel = token.onCancellationRequested(() => child.kill());
            child.stdout?.on('data', (chunk: string) => {
              if (outLen < MAX_TEST_BUFFER_CHARS) {
                out.push(chunk);
                outLen += chunk.length;
              }
              run.appendOutput(chunk.replace(/\r?\n/g, '\r\n'));
            });
            child.stderr?.on('data', (chunk: string) => {
              if (errLen < MAX_TEST_BUFFER_CHARS) {
                err.push(chunk);
                errLen += chunk.length;
              }
              run.appendOutput(chunk.replace(/\r?\n/g, '\r\n'));
            });
            child.on('error', (e) => {
              if (settled) return;
              settled = true;
              activeChildren.delete(child);
              cancel.dispose();
              resolve({ stdout: '', stderr: e.message, code: 1 });
            });
            child.on('close', (code) => {
              if (settled) return;
              settled = true;
              activeChildren.delete(child);
              cancel.dispose();
              resolve({ stdout: out.join(''), stderr: err.join(''), code });
            });
          });

        try {
          const first = await runCmd(baseCmd, args);
          if (disposed) break;
          if (!configured && first.stderr.includes('No module named pytest')) {
            const fallback = await runCmd([pythonExecutable(folder.uri), '-m', 'unittest', 'discover', '-v'], []);
            if (disposed) break;
            const ok = fallback.code === 0;
            folderLeaves.forEach((item) => (ok ? run.passed(item) : run.failed(item, new vscode.TestMessage('unittest reported failures'))));
          } else {
            reportPytestResults(first.stdout, first.stderr, first.code);
          }

          if (!disposed && mode === 'coverage') {
            const covUri = vscode.Uri.file(covPath);
            const xml = await Promise.resolve(vscode.workspace.fs.readFile(covUri))
              .then((bytes) => new TextDecoder().decode(bytes), () => undefined);
            if (xml) {
              for (const [file, lines] of parseCoberturaXml(xml)) {
                const uri = localFile(file, folder);
                if (!uri) continue;
                const details = [...lines].map(([line, hits]) => new vscode.StatementCoverage(hits, new vscode.Position(Math.max(0, line - 1), 0)));
                const fc = vscode.FileCoverage.fromDetails(uri, details);
                coverageDetails.set(fc, details);
                run.addCoverage(fc);
              }
            }
          }
        } finally {
          if (mode === 'coverage') {
            activeTempFiles.delete(covPath);
            activeTempFiles.delete(covDataPath);
            await Promise.resolve(vscode.workspace.fs.delete(vscode.Uri.file(covPath))).catch(() => undefined);
            await Promise.resolve(vscode.workspace.fs.delete(vscode.Uri.file(covDataPath))).catch(() => undefined);
          }
        }
      }
    } finally {
      run.end();
    }
  };

  controller.createRunProfile('Run', vscode.TestRunProfileKind.Run, (req, tok) => runHandler(req, tok, 'run'), true);
  controller.createRunProfile('Debug', vscode.TestRunProfileKind.Debug, (req, tok) => runHandler(req, tok, 'debug'), false);
  const coverageProfile = controller.createRunProfile('Coverage', vscode.TestRunProfileKind.Coverage, (req, tok) => runHandler(req, tok, 'coverage'), false);
  coverageProfile.loadDetailedCoverage = (_run, fc) => Promise.resolve(coverageDetails.get(fc) ?? []);
  controller.createRunProfile('Profile', vscode.TestRunProfileKind.Run, (req, tok) => runHandler(req, tok, 'profile'), false);

  return {
    disposables: [
      controller,
      changed,
      declChanged,
      {
        dispose: () => {
          disposed = true;
          syncGen++;
          clearTimeout(timer);
          fileTimers.forEach((t) => clearTimeout(t));
          fileTimers.clear();
          for (const fn of [...pendingCleanups]) fn();
          for (const child of activeChildren) {
            if (!child.killed) child.kill();
          }
          activeChildren.clear();
          for (const file of activeTempFiles) {
            try {
              unlinkSync(file);
            } catch {
              // Ignore already-deleted temp files
            }
          }
          activeTempFiles.clear();
        },
      },
    ],
    testCount: () => controller.items.size,
  };
}
