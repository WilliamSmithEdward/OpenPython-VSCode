/**
 * Pure parsers for external Python analyzer and formatter outputs:
 * Ruff (`--output-format=json`), Mypy (`--show-column-numbers`), Flake8, and Black/Ruff format.
 */
import type { Edit } from './actions';

export interface ToolProblem {
  file: string;
  line: number;
  column?: number;
  endLine?: number;
  endColumn?: number;
  message: string;
  severity: 'error' | 'warning' | 'information';
  code?: string;
}

export interface ToolReport {
  problems: ToolProblem[];
  general: string[];
}

/** Parses `ruff check --output-format=json` output. */
export function ruffReport(stdout: string): ToolReport | undefined {
  const trimmed = stdout.trim();
  if (!trimmed) {
    return { problems: [], general: [] };
  }
  try {
    const raw = JSON.parse(trimmed) as {
      filename?: string;
      code?: string;
      message?: string;
      location?: { row?: number; column?: number };
      end_location?: { row?: number; column?: number };
    }[];
    if (!Array.isArray(raw)) {
      return undefined;
    }
    const problems: ToolProblem[] = raw
      .filter((item) => item.filename && item.message && item.location?.row)
      .map((item) => ({
        file: item.filename!,
        line: item.location!.row!,
        column: item.location!.column,
        endLine: item.end_location?.row,
        endColumn: item.end_location?.column,
        message: item.message!,
        severity: item.code?.startsWith('E') || item.code?.startsWith('F') ? 'error' : 'warning',
        code: item.code,
      }));
    return { problems, general: [] };
  } catch {
    return undefined;
  }
}

/** Parses `mypy --show-column-numbers --no-error-summary` line output. */
export function mypyReport(stdout: string): ToolReport {
  const problems: ToolProblem[] = [];
  const general: string[] = [];
  const re = /^(.+?):(\d+):(?:(\d+):)?\s*(error|warning|note):\s*(.+)$/;
  for (const rawLine of stdout.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || /^Found \d+ error|^Success:/.test(line)) {
      continue;
    }
    const m = re.exec(line);
    if (m) {
      let message = m[5];
      let code: string | undefined;
      if (message.endsWith(']')) {
        const bracket = message.lastIndexOf(' [');
        if (bracket > 0) {
          const candidate = message.slice(bracket + 2, -1);
          if (candidate.length > 0 && !candidate.includes(']')) {
            code = candidate;
            message = message.slice(0, bracket).trimEnd();
          }
        }
      }
      problems.push({
        file: m[1],
        line: Number(m[2]),
        column: m[3] ? Number(m[3]) : undefined,
        severity: m[4] === 'error' ? 'error' : m[4] === 'warning' ? 'warning' : 'information',
        message,
        code,
      });
    } else {
      general.push(line);
    }
  }
  return { problems, general };
}

/** Parses `flake8 --format=%(path)s:%(row)d:%(col)d:%(code)s:%(text)s` output. */
export function flake8Report(stdout: string): ToolReport {
  const problems: ToolProblem[] = [];
  const re = /^(.+?):(\d+):(\d+):([A-Z]+\d+):(.+)$/;
  for (const rawLine of stdout.split(/\r?\n/)) {
    const m = re.exec(rawLine.trim());
    if (m) {
      problems.push({
        file: m[1],
        line: Number(m[2]),
        column: Number(m[3]),
        code: m[4],
        message: m[5].trim(),
        severity: m[4].startsWith('E') || m[4].startsWith('F') ? 'error' : 'warning',
      });
    }
  }
  return { problems, general: [] };
}

/** Converts a full-file formatter rewrite into a single minimal replacement edit. */
export function rewriteEdits(src: string, output: string): Edit[] {
  if (output === src) {
    return [];
  }
  return [{ start: 0, end: src.length, text: output }];
}
