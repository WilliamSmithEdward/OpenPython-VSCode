/**
 * Folding ranges, Smart Select (selection ranges), and comment TODO detection.
 */
import { pathAt, walk, type Span } from './ast';
import type { Doc } from './service';

export interface FoldRange {
  start: number;
  end: number;
  kind?: 'comment' | 'imports' | 'region';
}

export function folds(doc: Doc): FoldRange[] {
  const out: FoldRange[] = [];
  const src = doc.src;

  // 1. AST block and multi-line container folds.
  walk(doc.module, (node) => {
    switch (node.kind) {
      case 'FunctionDef':
      case 'ClassDef':
      case 'If':
      case 'For':
      case 'While':
      case 'With':
      case 'Try':
      case 'Match':
      case 'List':
      case 'Dict':
      case 'Set':
      case 'Tuple':
      case 'Call':
        if (src.slice(node.start, node.end).includes('\n')) {
          out.push({ start: node.start, end: node.end });
        }
        break;
      case 'Literal':
        if (node.type === 'str' && src.slice(node.start, node.end).includes('\n')) {
          out.push({ start: node.start, end: node.end, kind: 'comment' });
        }
        break;
    }
  });

  // 2. Consecutive top-level import blocks.
  let impStart = -1;
  let impEnd = -1;
  let impCount = 0;
  for (const stmt of doc.module.body) {
    if (stmt.kind === 'Import' || stmt.kind === 'ImportFrom') {
      if (impStart < 0) {
        impStart = stmt.start;
      }
      impEnd = stmt.end;
      impCount++;
    } else {
      if (impCount >= 2) {
        out.push({ start: impStart, end: impEnd, kind: 'imports' });
      }
      impStart = -1;
      impEnd = -1;
      impCount = 0;
    }
  }
  if (impCount >= 2) {
    out.push({ start: impStart, end: impEnd, kind: 'imports' });
  }

  // 3. `# region` / `# endregion` markers and multi-line comment blocks.
  const regionStack: number[] = [];
  let blockStart = -1;
  let blockEnd = -1;
  let blockCount = 0;
  let prevEnd = -1;

  for (const c of doc.comments) {
    if (/^#\s*region\b/i.test(c.text)) {
      regionStack.push(c.start);
    } else if (/^#\s*endregion\b/i.test(c.text)) {
      const start = regionStack.pop();
      if (start !== undefined) {
        out.push({ start, end: c.end, kind: 'region' });
      }
    }

    const between = prevEnd >= 0 ? src.slice(prevEnd, c.start) : '';
    const consecutive = prevEnd >= 0 && /^[\r\n][ \t]*$/.test(between.replace(/\r\n/g, '\n'));
    if (consecutive) {
      blockEnd = c.end;
      blockCount++;
    } else {
      if (blockCount >= 2) {
        out.push({ start: blockStart, end: blockEnd, kind: 'comment' });
      }
      blockStart = c.start;
      blockEnd = c.end;
      blockCount = 1;
    }
    prevEnd = c.end;
  }
  if (blockCount >= 2) {
    out.push({ start: blockStart, end: blockEnd, kind: 'comment' });
  }

  return out;
}

/** Smart Select: returns nested spans from the innermost node at `offset` out to the module. */
export function selections(doc: Doc, offset: number): Span[] {
  const path = pathAt(doc.module, offset);
  const spans: Span[] = [];
  for (let i = path.length - 1; i >= 0; i--) {
    const n = path[i];
    const prev = spans[spans.length - 1];
    if (!prev || prev.start !== n.start || prev.end !== n.end) {
      spans.push({ start: n.start, end: n.end });
    }
  }
  return spans;
}

/** Finds uppercase TODO/FIXME/HACK/XXX/BUG markers inside comments. */
export function todos(doc: Doc, keywords: readonly string[]): Span[] {
  if (keywords.length === 0 || doc.comments.length === 0) {
    return [];
  }
  const escaped = keywords.map((k) => k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|');
  const re = new RegExp(`\\b(?:${escaped})\\b`, 'g');
  const out: Span[] = [];
  for (const comment of doc.comments) {
    re.lastIndex = 0;
    let m: RegExpExecArray | null;
    while ((m = re.exec(comment.text)) !== null) {
      out.push({ start: comment.start + m.index, end: comment.start + m.index + m[0].length });
    }
  }
  return out;
}
