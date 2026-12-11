/**
 * VS Code Test Explorer for pytest and unittest: discovers tests from the
 * workspace index and supports Run, Debug, and Coverage profiles.
 */
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import * as vscode from 'vscode';
import { PROFILE_SCRIPT } from './core/profile';
import { discoverTests, isTestFilePath, parseCoberturaXml, parsePytestOutput, testClasses, type DiscoveredTest } from './core/pytest';
import { pythonExecutable } from './launchpad';
import { localFile, words } from './tools';
import { rangeOf, type Workspace } from './workspace';

const SYNC_DELAY_MS = 300;

export type Outcome = 'passed' | 'failed' | 'skipped' | 'errored';
export type Mode = 'run' | 'debug' | 'coverage' | 'profile';

export interface Testing {
  disposables: vscode.Disposable[];
  testCount(): number;
}

export function registerTesting(workspace: Workspace): Testing {
  const { index } = workspace;
  const controller = vscode.tests.createTestController('openpython', 'Python tests');

  const syncFile = async (uriStr: string): Promise<void> => {
    const uri = vscode.Uri.parse(uriStr);
    const folder = vscode.workspace.getWorkspaceFolder(uri);
    if (!folder || workspace.isExternal(uriStr)) {
      return;
    }
    const rel = vscode.workspace.asRelativePath(uri, false).replace(/\\/g, '/');
    const info = index.files.get(uriStr);
    if (!info) {
      controller.items.delete(rel);
      return;
    }
    if (!isTestFilePath(rel) && testClasses(index, info).length === 0) {
      controller.items.delete(rel);
      return;
    }
    const doc = await workspace.docAt(uriStr);
    if (!doc) {
      return;
    }
    const discovered = discoverTests(doc, rel, index);
    if (discovered.length === 0) {
      controller.items.delete(rel);
      return;
    }

    const toItems = (list: DiscoveredTest[]): vscode.TestItem[] =>
      list.map((t) => {
        const item = controller.createTestItem(t.id, t.label, uri);
        item.range = rangeOf(doc, t);
        if (t.children?.length) {
          item.children.replace(toItems(t.children));
        }
        return item;
      });

    let fileItem = controller.items.get(rel);
    if (!fileItem) {
      fileItem = controller.createTestItem(rel, rel.split('/').pop() ?? rel, uri);
      fileItem.description = rel.includes('/') ? rel.slice(0, rel.lastIndexOf('/')) : '';
      controller.items.add(fileItem);
    }
    fileItem.children.replace(toItems(discovered));
  };

  const syncAll = async (): Promise<void> => {
    const active = new Set<string>();
    for (const uriStr of index.files.keys()) {
      if (workspace.isExternal(uriStr)) continue;
      const uri = vscode.Uri.parse(uriStr);
      const rel = vscode.workspace.asRelativePath(uri, false).replace(/\\/g, '/');
      const info = index.files.get(uriStr);
      if (info && (isTestFilePath(rel) || testClasses(index, info).length > 0)) {
        active.add(rel);
        await syncFile(uriStr);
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
  const changed = workspace.onDidChange(() => {
    clearTimeout(timer);
    timer = setTimeout(() => void syncAll(), SYNC_DELAY_MS);
  });

  const collectLeaves = (items: readonly vscode.TestItem[]): vscode.TestItem[] => {
    const out: vscode.TestItem[] = [];
    const visit = (item: vscode.TestItem): void => {
      if (item.children.size === 0) {
        out.push(item);
      } else {
        item.children.forEach(visit);
      }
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
    const leaves = collectLeaves(roots).filter((item) => !excluded.has(item.id));
    const byId = new Map(leaves.map((item) => [item.id, item]));
    leaves.forEach((item) => run.enqueued(item));

    const folder = (roots[0]?.uri && vscode.workspace.getWorkspaceFolder(roots[0].uri))
      ?? vscode.workspace.workspaceFolders?.[0];
    if (!folder || leaves.length === 0) {
      run.end();
      return;
    }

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
      args.push('--cov=.', `--cov-report=xml:${covPath}`);
    }
    if (request.include || excluded.size > 0) {
      args.push(...leaves.map((l) => l.id));
    }

    if (mode === 'debug') {
      const target = roots[0]?.uri?.fsPath;
      if (target) {
        await vscode.debug.startDebugging(folder, {
          type: 'openpython',
          request: 'launch',
          name: 'Debug Python Tests',
          module: 'pytest',
          args: ['-v', ...leaves.map((l) => l.id)],
          cwd: folder.uri.fsPath,
        });
      }
      run.end();
      return;
    }

    if (mode === 'profile') {
      const target = roots[0]?.uri?.fsPath;
      if (target) {
        const outDir = join(tmpdir(), 'openpython-profiles');
        mkdirSync(outDir, { recursive: true });
        const outFile = join(outDir, `test-profile.${Date.now()}.json`);
        await new Promise<void>((resolve) => {
          const child = spawn(pythonExecutable(folder.uri), ['-c', PROFILE_SCRIPT], {
            cwd: folder.uri.fsPath,
            stdio: 'ignore',
            windowsHide: true,
            env: {
              ...process.env,
              OPENPYTHON_PROFILE_TARGET: target,
              OPENPYTHON_PROFILE_OUT: outFile,
              OPENPYTHON_PROFILE_MODE: 'pytest',
              OPENPYTHON_PROFILE_ARGS: JSON.stringify(leaves.map((l) => l.id)),
            },
          });
          const cancel = token.onCancellationRequested(() => child.kill());
          child.on('close', () => {
            cancel.dispose();
            if (token.isCancellationRequested) {
              resolve();
              return;
            }
            void vscode.commands.executeCommand('openpython.openProfile', vscode.Uri.file(outFile)).then(() => resolve(), () => resolve());
          });
          child.on('error', () => {
            cancel.dispose();
            resolve();
          });
        });
      }
      run.end();
      return;
    }

    leaves.forEach((item) => run.started(item));

    const runCmd = (cmd: string[], cmdArgs: string[]): Promise<{ stdout: string; stderr: string; code: number | null }> =>
      new Promise((resolve) => {
        const child = spawn(cmd[0], [...cmd.slice(1), ...cmdArgs], {
          cwd: folder.uri.fsPath,
          windowsHide: true,
          env: mode === 'coverage' ? { ...process.env, COVERAGE_FILE: covDataPath } : process.env,
        });
        const out: Buffer[] = [];
        const err: Buffer[] = [];
        const cancel = token.onCancellationRequested(() => child.kill());
        child.stdout.on('data', (chunk: Buffer) => {
          out.push(chunk);
          run.appendOutput(chunk.toString('utf8').replace(/\r?\n/g, '\r\n'));
        });
        child.stderr.on('data', (chunk: Buffer) => {
          err.push(chunk);
          run.appendOutput(chunk.toString('utf8').replace(/\r?\n/g, '\r\n'));
        });
        child.on('error', (e) => {
          cancel.dispose();
          resolve({ stdout: '', stderr: e.message, code: 1 });
        });
        child.on('close', (code) => {
          cancel.dispose();
          resolve({ stdout: Buffer.concat(out).toString('utf8'), stderr: Buffer.concat(err).toString('utf8'), code });
        });
      });

    try {
      const first = await runCmd(baseCmd, args);
      if (!configured && first.stderr.includes('No module named pytest')) {
        // Automatic `python -m unittest discover` fallback when pytest is not installed.
        const fallback = await runCmd([pythonExecutable(folder.uri), '-m', 'unittest', 'discover', '-v'], []);
        const ok = fallback.code === 0;
        leaves.forEach((item) => (ok ? run.passed(item) : run.failed(item, new vscode.TestMessage('unittest reported failures'))));
      } else {
        const parsed = parsePytestOutput(first.stdout);
        for (const res of parsed) {
          let item = byId.get(res.nodeId);
          // Handle `@pytest.mark.parametrize` sub-rows (e.g. `tests/test_x.py::test_add[1-2]`).
          if (!item && res.nodeId.includes('[')) {
            const bracket = res.nodeId.indexOf('[');
            const parent = byId.get(res.nodeId.slice(0, bracket));
            if (parent) {
              const paramLabel = res.nodeId.slice(bracket);
              item = parent.children.get(res.nodeId);
              if (!item) {
                item = controller.createTestItem(res.nodeId, paramLabel, parent.uri);
                item.range = parent.range;
                parent.children.add(item);
              }
            }
          }
          if (!item) continue;
          if (res.outcome === 'passed') run.passed(item);
          else if (res.outcome === 'failed') run.failed(item, new vscode.TestMessage(res.message ?? 'Test failed'));
          else if (res.outcome === 'skipped') run.skipped(item);
          else run.errored(item, new vscode.TestMessage(res.message ?? 'Test error'));
        }
        if (parsed.length === 0 && first.code !== 0 && !token.isCancellationRequested) {
          const msg = new vscode.TestMessage((first.stderr || first.stdout || 'pytest failed during collection').trim().slice(0, 500));
          leaves.forEach((item) => run.errored(item, msg));
        }
      }

      if (mode === 'coverage') {
        const covUri = vscode.Uri.file(covPath);
        const xml = await Promise.resolve(vscode.workspace.fs.readFile(covUri))
          .then((bytes) => new TextDecoder().decode(bytes), () => undefined);
        if (xml) {
          for (const [file, lines] of parseCoberturaXml(xml)) {
            const uri = localFile(file, folder);
            if (!uri) continue;
            const details = [...lines].map(([line, hits]) => new vscode.StatementCoverage(hits, new vscode.Position(Math.max(0, line - 1), 0)));
            run.addCoverage(vscode.FileCoverage.fromDetails(uri, details));
          }
        }
      }
    } finally {
      if (mode === 'coverage') {
        await Promise.resolve(vscode.workspace.fs.delete(vscode.Uri.file(covPath))).catch(() => undefined);
        await Promise.resolve(vscode.workspace.fs.delete(vscode.Uri.file(covDataPath))).catch(() => undefined);
      }
      run.end();
    }
  };

  controller.createRunProfile('Run', vscode.TestRunProfileKind.Run, (req, tok) => runHandler(req, tok, 'run'), true);
  controller.createRunProfile('Debug', vscode.TestRunProfileKind.Debug, (req, tok) => runHandler(req, tok, 'debug'), false);
  controller.createRunProfile('Coverage', vscode.TestRunProfileKind.Coverage, (req, tok) => runHandler(req, tok, 'coverage'), false);
  controller.createRunProfile('Profile', vscode.TestRunProfileKind.Run, (req, tok) => runHandler(req, tok, 'profile'), false);

  return {
    disposables: [controller, changed, { dispose: () => clearTimeout(timer) }],
    testCount: () => controller.items.size,
  };
}
