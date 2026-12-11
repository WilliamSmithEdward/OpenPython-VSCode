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
  const nlOffsets: number[] = [];
  for (let i = src.indexOf('\n'); i !== -1; i = src.indexOf('\n', i + 1)) {
    nlOffsets.push(i);
  }
  const spansNewline = (start: number, end: number): boolean => {
    if (nlOffsets.length === 0) return false;
    let lo = 0;
    let hi = nlOffsets.length;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (nlOffsets[mid] < start) lo = mid + 1;
      else hi = mid;
    }
    return lo < nlOffsets.length && nlOffsets[lo] < end;
  };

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
      case 'ExceptHandler':
      case 'Match':
      case 'MatchCase':
      case 'List':
      case 'Dict':
      case 'Set':
      case 'Tuple':
      case 'Comprehension':
      case 'Call': {
        if (spansNewline(node.start, node.end)) {
          out.push({ start: node.start, end: node.end });
        }
        break;
      }
      case 'Literal':
        if (node.type === 'str' && spansNewline(node.start, node.end)) {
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

  const isFullLineComment = (start: number): boolean => {
    const prevNl = src.lastIndexOf('\n', start - 1);
    for (let i = prevNl + 1; i < start; i++) {
      const ch = src[i];
      if (ch !== ' ' && ch !== '\t' && ch !== '\r') {
        return false;
      }
    }
    return true;
  };

  const flushBlock = (): void => {
    if (blockCount >= 2) {
      out.push({ start: blockStart, end: blockEnd, kind: 'comment' });
    }
    blockStart = -1;
    blockEnd = -1;
    blockCount = 0;
    prevEnd = -1;
  };

  for (const c of doc.comments) {
    if (/^#\s*region\b/i.test(c.text)) {
      flushBlock();
      regionStack.push(c.start);
      continue;
    }
    if (/^#\s*endregion\b/i.test(c.text)) {
      flushBlock();
      const start = regionStack.pop();
      if (start !== undefined) {
        out.push({ start, end: c.end, kind: 'region' });
      }
      continue;
    }

    if (!isFullLineComment(c.start)) {
      flushBlock();
      continue;
    }

    let consecutive = false;
    if (prevEnd >= 0 && prevEnd < c.start) {
      let idx = prevEnd;
      if (src[idx] === '\r') {
        idx++;
        if (idx < c.start && src[idx] === '\n') idx++;
        consecutive = true;
      } else if (src[idx] === '\n') {
        idx++;
        consecutive = true;
      }
      while (consecutive && idx < c.start) {
        const ch = src[idx++];
        if (ch !== ' ' && ch !== '\t') {
          consecutive = false;
        }
      }
    }
    if (consecutive) {
      blockEnd = c.end;
      blockCount++;
    } else {
      flushBlock();
      blockStart = c.start;
      blockEnd = c.end;
      blockCount = 1;
    }
    prevEnd = c.end;
  }
  flushBlock();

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
  const clean = keywords.map((k) => k.trim()).filter(Boolean);
  if (clean.length === 0 || doc.comments.length === 0) {
    return [];
  }
  const escaped = clean.map((k) => k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|');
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
