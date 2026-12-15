/**
 * Pure Jinja2 / Django HTML template analyzer (zero `vscode` imports):
 * - Block/macro outline (`{% block content %}`, `{% macro button() %}`)
 * - Folding ranges (`{% block %}`..`{% endblock %}`, `{% if %}`..`{% endif %}`, `{% for %}`..`{% endfor %}`)
 * - Template path links (`{% extends "base.html" %}`, `{% include "nav.html" %}`)
 * - Directive completions after `{% `
 */
import type { Span } from './ast';

export interface JinjaSymbol extends Span {
  kind: 'block' | 'macro';
  name: string;
}

export interface JinjaLink extends Span {
  template: string;
}

export const JINJA_DIRECTIVES = [
  { name: 'block', snippet: 'block ${1:content} %}\n\t$0\n{% endblock' },
  { name: 'extends', snippet: 'extends "${1:base.html}"' },
  { name: 'include', snippet: 'include "${1:partial.html}"' },
  { name: 'if', snippet: 'if ${1:condition} %}\n\t$0\n{% endif' },
  { name: 'elif', snippet: 'elif ${1:condition}' },
  { name: 'else', snippet: 'else' },
  { name: 'for', snippet: 'for ${1:item} in ${2:items} %}\n\t$0\n{% endfor' },
  { name: 'macro', snippet: 'macro ${1:name}(${2:args}) %}\n\t$0\n{% endmacro' },
  { name: 'set', snippet: 'set ${1:var} = ${2:value}' },
  { name: 'with', snippet: 'with ${1:var}=${2:value} %}\n\t$0\n{% endwith' },
  { name: 'csrf_token', snippet: 'csrf_token' },
  { name: 'url', snippet: "url '${1:name}'" },
  { name: 'static', snippet: "static '${1:path}'" },
  { name: 'load', snippet: 'load ${1:static}' },
] as const;

const OPEN_TAGS = new Set(['block', 'if', 'for', 'macro', 'with', 'call', 'filter', 'autoescape']);

export function analyzeJinja(src: string): { symbols: JinjaSymbol[]; folds: Span[]; links: JinjaLink[] } {
  const symbols: JinjaSymbol[] = [];
  const folds: Span[] = [];
  const links: JinjaLink[] = [];
  const stacks = new Map<string, number[]>();

  // Linear indexOf scan avoids O(N^2) regex backtracking on unclosed `{%` tags.
  let pos = 0;
  while (pos < src.length) {
    const start = src.indexOf('{%', pos);
    if (start < 0) break;
    const close = src.indexOf('%}', start + 2);
    if (close < 0) break;
    const end = close + 2;
    pos = end;

    let innerStart = start + 2;
    let innerEnd = close;
    if (innerStart < innerEnd && src[innerStart] === '-') innerStart++;
    if (innerEnd > innerStart && src[innerEnd - 1] === '-') innerEnd--;
    const inner = src.slice(innerStart, innerEnd);
    const m = /^\s*(\w+)([\s\S]*)$/.exec(inner);
    if (!m) continue;
    const tag = m[1];
    const rest = m[2];

    if (OPEN_TAGS.has(tag)) {
      let s = stacks.get(tag);
      if (!s) {
        s = [];
        stacks.set(tag, s);
      }
      s.push(start);
      if (tag === 'block' || tag === 'macro') {
        const nameMatch = /^\s*([A-Za-z_]\w*)/.exec(rest);
        if (nameMatch) {
          symbols.push({ kind: tag, name: nameMatch[1], start, end });
        }
      }
    } else if (tag.startsWith('end')) {
      const target = tag.slice(3);
      const s = stacks.get(target);
      const openedStart = s?.pop();
      if (openedStart !== undefined) {
        const nl = src.indexOf('\n', openedStart);
        if (nl !== -1 && nl < end) {
          folds.push({ start: openedStart, end });
        }
      }
    } else if (tag === 'extends' || tag === 'include') {
      const strMatch = /["']([^"']+)["']/.exec(rest);
      if (strMatch) {
        const tagSlice = src.slice(start, end);
        const strStart = start + tagSlice.indexOf(strMatch[0]);
        links.push({ template: strMatch[1], start: strStart, end: strStart + strMatch[0].length });
      }
    }
  }

  return { symbols, folds, links };
}
