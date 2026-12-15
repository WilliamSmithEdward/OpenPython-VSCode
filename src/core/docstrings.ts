/**
 * Parses Python docstrings in Google, NumPy, and reST/Sphinx styles into a
 * structured summary, parameter notes, return notes, and raised exceptions,
 * ready for Visual Studio Quick Info-style hovers and signature help.
 */

export interface DocNotes {
  params?: Record<string, string>;
  returns?: string;
  raises?: { type: string; text: string }[];
  deprecated?: string;
}

export interface DocInfo {
  summary: string;
  notes: DocNotes;
  deprecated: boolean;
}

/** Strips Python string quotes/prefixes and applies PEP 257 dedent. */
export function unquoteDocstring(raw: string): string {
  const quoteIdx = raw.search(/['"]/);
  if (quoteIdx < 0) {
    return raw;
  }
  const quote = raw[quoteIdx];
  const triple = raw[quoteIdx + 1] === quote && raw[quoteIdx + 2] === quote;
  const delim = triple ? quote.repeat(3) : quote;
  const start = quoteIdx + delim.length;
  const end = raw.length >= start + delim.length && raw.endsWith(delim)
    ? raw.length - delim.length
    : raw.length;
  const inner = raw.slice(start, end);

  const lines = inner.replace(/\r\n?/g, '\n').split('\n');
  if (lines.length === 0) {
    return '';
  }
  const first = lines[0].trim();
  let minIndent = Infinity;
  for (let i = 1; i < lines.length; i++) {
    const stripped = lines[i].trimStart();
    if (stripped.length > 0) {
      minIndent = Math.min(minIndent, lines[i].length - stripped.length);
    }
  }
  const dedented = [first];
  for (let i = 1; i < lines.length; i++) {
    dedented.push(minIndent < Infinity ? lines[i].slice(minIndent).trimEnd() : lines[i].trimEnd());
  }
  let startIdx = 0;
  let endIdx = dedented.length;
  while (startIdx < endIdx && dedented[startIdx] === '') {
    startIdx++;
  }
  while (endIdx > startIdx && dedented[endIdx - 1] === '') {
    endIdx--;
  }
  return dedented.slice(startIdx, endIdx).join('\n');
}

export function parseDocstring(raw: string | undefined): DocInfo {
  if (!raw) {
    return { summary: '', notes: {}, deprecated: false };
  }
  const text = unquoteDocstring(raw);
  if (!text) {
    return { summary: '', notes: {}, deprecated: false };
  }

  const lines = text.split('\n');
  const summaryLines: string[] = [];
  const params: Record<string, string> = Object.create(null);
  const raises: { type: string; text: string }[] = [];
  let returns: string | undefined;
  let deprecated = false;
  let deprecatedText: string | undefined;

  type Section = 'summary' | 'args' | 'returns' | 'raises' | 'deprecated' | 'other';
  let section: Section = 'summary';
  let currentParam: string | undefined;
  let paramIndent = -1;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const trimmed = line.trim();

    // reST / Sphinx field lists: `:param name:`, `:type name:`, `:returns:`, `:raises Exc:`
    if (/^:type\s+\*{0,2}\w+\s*:/.test(trimmed)) {
      continue;
    }
    // Avoid regex backtracking on long `:param ...` lines without a closing `:`.
    if (trimmed.startsWith(':')) {
      const secondColon = trimmed.indexOf(':', 1);
      if (secondColon > 1) {
        const headerParts = trimmed.slice(1, secondColon).trim().split(/\s+/);
        const directive = headerParts[0];
        if (
          (directive === 'param' || directive === 'arg' || directive === 'argument' || directive === 'key' || directive === 'keyword')
          && headerParts.length >= 2
        ) {
          const rawName = headerParts[headerParts.length - 1];
          if (/^\*{0,2}\w+$/.test(rawName)) {
            section = 'args';
            currentParam = rawName.replace(/^\*+/, '');
            paramIndent = 0;
            params[currentParam] = trimmed.slice(secondColon + 1).trim();
            continue;
          }
        }
      }
    }
    const restReturn = /^:(?:returns?|rtype)\s*:\s*(.*)$/.exec(trimmed);
    if (restReturn) {
      if (trimmed.startsWith(':return')) {
        section = 'returns';
        returns = returns ? `${returns} ${restReturn[1].trim()}` : restReturn[1].trim();
      }
      currentParam = undefined;
      paramIndent = -1;
      continue;
    }
    const restRaise = /^:(?:raises?|except|exception)\s+([\w.]+)\s*:\s*(.*)$/.exec(trimmed);
    if (restRaise) {
      section = 'raises';
      raises.push({ type: restRaise[1], text: restRaise[2].trim() });
      currentParam = undefined;
      paramIndent = -1;
      continue;
    }

    // Google-style headers: `Args:`, `Returns:`, `Raises:`, plus common non-signature sections.
    const googleHeader = /^(Args|Arguments|Parameters|Params|Returns|Return|Yields|Raises|Exceptions|Deprecated|Examples?|Notes?|Attributes|Warnings?|See Also|References|Todo)\s*:\s*$/i.exec(trimmed);
    if (googleHeader) {
      const h = googleHeader[1].toLowerCase();
      currentParam = undefined;
      paramIndent = -1;
      if (h === 'args' || h === 'arguments' || h === 'parameters' || h === 'params') {
        section = 'args';
      } else if (h === 'returns' || h === 'return' || h === 'yields') {
        section = 'returns';
      } else if (h === 'raises' || h === 'exceptions') {
        section = 'raises';
      } else if (h === 'deprecated') {
        deprecated = true;
        section = 'deprecated';
      } else {
        section = 'other';
      }
      continue;
    }

    // NumPy-style headers followed by `---` underline
    if (i + 1 < lines.length && /^-{3,}\s*$/.test(lines[i + 1].trim())) {
      const h = trimmed.toLowerCase();
      currentParam = undefined;
      paramIndent = -1;
      if (h === 'parameters' || h === 'args' || h === 'arguments') {
        section = 'args';
        i++;
        continue;
      }
      if (h === 'returns' || h === 'yields') {
        section = 'returns';
        i++;
        continue;
      }
      if (h === 'raises') {
        section = 'raises';
        i++;
        continue;
      }
      if (h === 'examples' || h === 'notes' || h === 'attributes' || h === 'warnings' || h === 'see also' || h === 'references') {
        section = 'other';
        i++;
        continue;
      }
    }

    if (section === 'summary') {
      if (/^(?:\.\.\s+deprecated::|deprecated\s*[:.!(-]|deprecated\s+(?:since|in|as\s+of)\b)/i.test(trimmed)) {
        deprecated = true;
        deprecatedText = trimmed;
      }
      summaryLines.push(line);
    } else if (section === 'args') {
      if (trimmed === '') {
        currentParam = undefined;
        continue;
      }
      const indent = line.length - line.trimStart().length;
      // Google style: `    name (type): description` or `    name: description`
      const gParam = /^\s*(\*{0,2}\w+)(?:\s*\([^)]*\))?\s*:\s*(.*)$/.exec(line);
      if (gParam && indent > 0 && (paramIndent < 0 || indent <= paramIndent)) {
        paramIndent = indent;
        currentParam = gParam[1].replace(/^\*+/, '');
        params[currentParam] = gParam[2].trim();
      } else if (currentParam && (indent > 1 || line.startsWith('\t'))) {
        params[currentParam] = `${params[currentParam]} ${trimmed}`.trim();
      } else {
        // NumPy style: `name : type`
        const npParam = /^(\*{0,2}\w+)\s*:\s*(.*)$/.exec(trimmed);
        if (npParam) {
          paramIndent = indent;
          currentParam = npParam[1].replace(/^\*+/, '');
          params[currentParam] = '';
        }
      }
    } else if (section === 'returns') {
      if (trimmed) {
        returns = returns ? `${returns} ${trimmed}` : trimmed;
      }
    } else if (section === 'deprecated') {
      if (trimmed) {
        deprecatedText = deprecatedText ? `${deprecatedText} ${trimmed}` : trimmed;
      }
    } else if (section === 'raises') {
      if (!trimmed) {
        continue;
      }
      const indent = line.length - line.trimStart().length;
      const gRaise = /^\s*([\w.]+)\s*:\s*(.*)$/.exec(line);
      if (gRaise) {
        raises.push({ type: gRaise[1], text: gRaise[2].trim() });
      } else if (indent === 0 && /^([\w.]+)$/.test(trimmed)) {
        raises.push({ type: trimmed, text: '' });
      } else if (raises.length > 0 && (line.startsWith('  ') || line.startsWith('\t'))) {
        raises[raises.length - 1].text = `${raises[raises.length - 1].text} ${trimmed}`.trim();
      }
    }
  }

  const notes: DocNotes = {};
  if (Object.keys(params).length > 0) {
    notes.params = params;
  }
  if (returns) {
    notes.returns = returns;
  }
  if (raises.length > 0) {
    notes.raises = raises;
  }
  if (deprecatedText) {
    notes.deprecated = deprecatedText;
  }

  return {
    summary: summaryLines.join('\n').trim(),
    notes,
    deprecated,
  };
}
