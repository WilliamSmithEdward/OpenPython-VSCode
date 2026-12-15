/**
 * Workspace, stdlib stub, and site-packages symbol index.
 *
 * Maintains O(1) module and FQN lookup, `.pyi` stub precedence, iterative
 * cycle-safe MRO/inheritance linearization, and cached member/subtype maps
 * invalidated cleanly on any file change.
 */
import type { FrameworkKeyKind, FrameworkKeyUse } from './frameworks';
import type { FileInfo, Sym } from './symbols';

export class Index {
  readonly files = new Map<string, FileInfo>();
  /** Dotted module name -> files providing it (`.pyi` stubs sorted before `.py`). */
  private readonly modules = new Map<string, FileInfo[]>();
  /** Fully-qualified symbol name -> declarations. */
  private readonly byFqn = new Map<string, Sym[]>();
  /** Short symbol name -> declarations (for fast workspace symbol search and auto-import). */
  private readonly byShort = new Map<string, Sym[]>();
  /** Cached inherited member list per class FQN. */
  private readonly memberCache = new Map<string, Sym[]>();
  /** Cached inherited member lookup map per class FQN for O(1) attribute resolution. */
  private readonly memberMapCache = new Map<string, Map<string, Sym>>();
  /** Cached subtype list per parent class FQN. */
  private children?: Map<string, Sym[]>;
  /** Cached top-level symbols with pre-lowercased names for fast completion search. */
  private topLevelCache?: { sym: Sym; nameL: string; fqnL: string }[];
  /** Framework keys (routes, Django URL names, template renders) by `kind:name`. */
  private readonly keyTable = new Map<string, { uri: string; use: FrameworkKeyUse }[]>();
  /** Registered `@pytest.fixture` functions by fixture name. */
  private readonly fixtureTable = new Map<string, Sym[]>();
  /** Reference count of deprecated symbols by short name (O(1) pre-filter for `checks.ts`). */
  private readonly deprecatedCounts = new Map<string, number>();

  hasDeprecatedName(name: string): boolean {
    return this.deprecatedCounts.has(name);
  }

  keys(kind: FrameworkKeyKind, name: string): readonly { uri: string; use: FrameworkKeyUse }[] {
    return this.keyTable.get(`${kind}:${name}`) ?? [];
  }

  definedKeys(kind: FrameworkKeyKind): string[] {
    const out: string[] = [];
    for (const list of this.keyTable.values()) {
      if (list[0]?.use.kind === kind && list.some((e) => e.use.declares)) {
        out.push(list[0].use.name);
      }
    }
    return out;
  }

  fixture(name: string): Sym | undefined {
    return this.fixtureTable.get(name)?.[0];
  }

  allFixtures(): Sym[] {
    return [...this.fixtureTable.values()].map((list) => list[0]).filter(Boolean);
  }

  set(info: FileInfo): void {
    this.delete(info.uri);
    this.memberCache.clear();
    this.memberMapCache.clear();
    this.children = undefined;
    this.topLevelCache = undefined;
    this.files.set(info.uri, info);

    if (info.moduleName) {
      const list = this.modules.get(info.moduleName);
      if (list) {
        list.push(info);
        // `.pyi` stubs take precedence over `.py` sources for type information.
        list.sort((a, b) => Number(b.isStub) - Number(a.isStub));
      } else {
        this.modules.set(info.moduleName, [info]);
      }
    }

    const indexSym = (sym: Sym): void => {
      const fqnList = this.byFqn.get(sym.fqn);
      if (fqnList) {
        if (info.isStub) {
          fqnList.unshift(sym);
        } else {
          fqnList.push(sym);
        }
      } else {
        this.byFqn.set(sym.fqn, [sym]);
      }
      if (!sym.container) {
        const shortList = this.byShort.get(sym.name);
        if (shortList) {
          if (info.isStub) {
            shortList.unshift(sym);
          } else {
            shortList.push(sym);
          }
        } else {
          this.byShort.set(sym.name, [sym]);
        }
      }
      if (sym.deprecated) {
        this.deprecatedCounts.set(sym.name, (this.deprecatedCounts.get(sym.name) ?? 0) + 1);
      }
      if (sym.members) {
        for (const m of sym.members) {
          indexSym(m);
        }
      }
    };

    for (const sym of info.symbols) {
      indexSym(sym);
      if (sym.isFixture) {
        const fl = this.fixtureTable.get(sym.name);
        if (fl) fl.push(sym);
        else this.fixtureTable.set(sym.name, [sym]);
      }
    }
    for (const use of info.keys) {
      const k = `${use.kind}:${use.name}`;
      const list = this.keyTable.get(k);
      if (list) list.push({ uri: info.uri, use });
      else this.keyTable.set(k, [{ uri: info.uri, use }]);
    }
  }

  delete(uri: string): void {
    const info = this.files.get(uri);
    if (!info) {
      return;
    }
    this.files.delete(uri);
    this.memberCache.clear();
    this.memberMapCache.clear();
    this.children = undefined;
    this.topLevelCache = undefined;

    if (info.moduleName) {
      const rest = this.modules.get(info.moduleName)?.filter((f) => f.uri !== uri);
      if (rest?.length) {
        this.modules.set(info.moduleName, rest);
      } else {
        this.modules.delete(info.moduleName);
      }
    }

    const fqns = new Set<string>();
    const shorts = new Set<string>();
    const collect = (sym: Sym): void => {
      fqns.add(sym.fqn);
      if (!sym.container) {
        shorts.add(sym.name);
      }
      if (sym.deprecated) {
        const next = (this.deprecatedCounts.get(sym.name) ?? 0) - 1;
        if (next > 0) {
          this.deprecatedCounts.set(sym.name, next);
        } else {
          this.deprecatedCounts.delete(sym.name);
        }
      }
      if (sym.members) {
        for (const m of sym.members) {
          collect(m);
        }
      }
    };

    const fixtures = new Set<string>();
    for (const sym of info.symbols) {
      collect(sym);
      if (sym.isFixture) {
        fixtures.add(sym.name);
      }
    }
    for (const fqn of fqns) {
      const fqnRest = this.byFqn.get(fqn)?.filter((s) => s.uri !== uri);
      if (fqnRest?.length) this.byFqn.set(fqn, fqnRest);
      else this.byFqn.delete(fqn);
    }
    for (const name of shorts) {
      const shortRest = this.byShort.get(name)?.filter((s) => s.uri !== uri);
      if (shortRest?.length) this.byShort.set(name, shortRest);
      else this.byShort.delete(name);
    }
    for (const name of fixtures) {
      const rest = this.fixtureTable.get(name)?.filter((s) => s.uri !== uri);
      if (rest?.length) this.fixtureTable.set(name, rest);
      else this.fixtureTable.delete(name);
    }
    for (const k of new Set(info.keys.map((u) => `${u.kind}:${u.name}`))) {
      const rest = this.keyTable.get(k)?.filter((e) => e.uri !== uri);
      if (rest?.length) this.keyTable.set(k, rest);
      else this.keyTable.delete(k);
    }
  }

  /** Bulk-clears all indexed files except those in `keepUris` in O(N) instead of per-file filtering. */
  clearNonOpen(keepUris: ReadonlySet<string>): void {
    const kept: FileInfo[] = [];
    for (const uri of keepUris) {
      const info = this.files.get(uri);
      if (info) {
        kept.push(info);
      }
    }
    this.files.clear();
    this.modules.clear();
    this.byFqn.clear();
    this.byShort.clear();
    this.keyTable.clear();
    this.fixtureTable.clear();
    this.deprecatedCounts.clear();
    this.memberCache.clear();
    this.memberMapCache.clear();
    this.children = undefined;
    this.topLevelCache = undefined;
    for (const info of kept) {
      this.set(info);
    }
  }

  get symbolCount(): number {
    return this.byFqn.size;
  }

  /** Files defining a dotted module name (`.pyi` stubs first). */
  moduleFiles(moduleName: string): readonly FileInfo[] {
    return this.modules.get(moduleName) ?? [];
  }

  /** All known dotted module names. */
  allModules(): IterableIterator<string> {
    return this.modules.keys();
  }

  /** Lookup declarations by exact dot-qualified name. */
  lookup(fqn: string): readonly Sym[] {
    return this.byFqn.get(fqn) ?? [];
  }

  /** Lookup declarations by short name (e.g. `User`, `len`). */
  lookupShort(name: string): readonly Sym[] {
    return this.byShort.get(name) ?? [];
  }

  /** Look up a top-level symbol in a module (following re-exports via imports). */
  moduleMember(moduleName: string, name: string, visited = new Set<string>()): Sym | undefined {
    const key = `${moduleName}.${name}`;
    if (visited.has(key)) {
      return undefined;
    }
    visited.add(key);

    for (const file of this.moduleFiles(moduleName)) {
      const direct = file.symbolsByName.get(name);
      if (direct) {
        return direct;
      }
      const imp = file.importsByLocal.get(name);
      if (imp) {
        const targetMod = this.resolveImportModule(file, imp.module, imp.level);
        if (imp.importedName) {
          const found = this.moduleMember(targetMod, imp.importedName, visited);
          if (found) {
            return found;
          }
        }
      }
      for (const star of file.starImports) {
        const targetMod = this.resolveImportModule(file, star.module, star.level);
        const found = this.moduleMember(targetMod, name, visited);
        if (found) {
          return found;
        }
      }
    }
    return undefined;
  }

  /** Resolves a relative or absolute import module path from `fromFile`. */
  resolveImportModule(fromFile: FileInfo, modulePath: string, level: number): string {
    if (level === 0) {
      return modulePath;
    }
    const isPackageInit = /\/__init__\.pyi?$/i.test(fromFile.uri);
    const parts = fromFile.moduleName ? fromFile.moduleName.split('.') : [];
    const base = isPackageInit ? parts : parts.slice(0, -1);
    const up = level - 1;
    if (up > base.length) {
      return modulePath;
    }
    const prefix = base.slice(0, base.length - up);
    return modulePath ? [...prefix, modulePath].join('.') : prefix.join('.');
  }

  /** Cycle-safe C3 MRO linearization of a class and its base classes (with DFS fallback). */
  hierarchy(fqn: string): Sym[] {
    const visiting = new Set<string>();
    const memo = new Map<string, Sym[]>();

    const linearize = (current: string, depth = 0): Sym[] => {
      if (depth > 256) return [];
      const cached = memo.get(current);
      if (cached) return cached;
      if (visiting.has(current)) return [];
      const cls = this.lookup(current).find((s) => s.kind === 'class');
      if (!cls) return [];
      visiting.add(current);
      const file = this.files.get(cls.uri);
      const parentFqns: string[] = [];
      for (const rawBase of cls.bases ?? []) {
        const baseName = rawBase.replace(/\[.*\]$/, '').trim();
        const resolved = this.resolveClassName(file, baseName);
        if (resolved && !parentFqns.includes(resolved)) {
          parentFqns.push(resolved);
        }
      }
      const parentLists = parentFqns.map((p) => linearize(p, depth + 1)).filter((l) => l.length > 0);
      const directParents = parentFqns
        .map((p) => this.lookup(p).find((s) => s.kind === 'class'))
        .filter((s): s is Sym => s !== undefined);
      const seqs: Sym[][] = [...parentLists.map((l) => [...l]), ...(directParents.length > 0 ? [directParents] : [])];

      const merged: Sym[] = [cls];
      const seen = new Set<string>([cls.fqn]);
      while (seqs.length > 0) {
        let picked: Sym | undefined;
        for (const seq of seqs) {
          const head = seq[0];
          const inTail = seqs.some((other) => other.slice(1).some((s) => s.fqn === head.fqn));
          if (!inTail) {
            picked = head;
            break;
          }
        }
        if (!picked) {
          // Fallback if hierarchy is inconsistent: pick the first remaining head.
          picked = seqs[0][0];
        }
        if (!seen.has(picked.fqn)) {
          seen.add(picked.fqn);
          merged.push(picked);
        }
        for (let i = seqs.length - 1; i >= 0; i--) {
          if (seqs[i][0].fqn === picked.fqn) {
            seqs[i].shift();
          }
          if (seqs[i].length === 0) {
            seqs.splice(i, 1);
          }
        }
      }
      visiting.delete(current);
      memo.set(current, merged);
      return merged;
    };

    return linearize(fqn);
  }

  /** Resolves a base class or type name written inside `file` to an indexed class FQN. */
  resolveClassName(file: FileInfo | undefined, name: string): string | undefined {
    if (!name) {
      return undefined;
    }
    if (this.byFqn.has(name)) {
      return name;
    }
    if (file) {
      // Same module
      const localFqn = file.moduleName ? `${file.moduleName}.${name}` : name;
      if (this.byFqn.has(localFqn)) {
        return localFqn;
      }
      // Imported name
      const [first, ...rest] = name.split('.');
      const imp = file.importsByLocal.get(first);
      if (imp) {
        const targetMod = this.resolveImportModule(file, imp.importedName ? imp.module : (imp.boundModule ?? imp.module), imp.level);
        if (imp.importedName) {
          const candidate = rest.length > 0 ? `${targetMod}.${imp.importedName}.${rest.join('.')}` : `${targetMod}.${imp.importedName}`;
          if (this.byFqn.has(candidate)) {
            return candidate;
          }
          const resolved = this.moduleMember(targetMod, imp.importedName);
          if (resolved) {
            return rest.length > 0 ? `${resolved.fqn}.${rest.join('.')}` : resolved.fqn;
          }
        } else {
          const candidate = rest.length > 0 ? `${targetMod}.${rest.join('.')}` : targetMod;
          if (this.byFqn.has(candidate)) {
            return candidate;
          }
          if (rest.length > 0) {
            const resolved = this.moduleMember(targetMod, rest[0]);
            if (resolved) {
              return rest.length > 1 ? `${resolved.fqn}.${rest.slice(1).join('.')}` : resolved.fqn;
            }
          }
        }
      }
      for (const star of file.starImports) {
        const targetMod = this.resolveImportModule(file, star.module, star.level);
        const resolved = this.moduleMember(targetMod, first);
        if (resolved) {
          return rest.length > 0 ? `${resolved.fqn}.${rest.join('.')}` : resolved.fqn;
        }
      }
    }
    // Builtins fallback
    const builtinFqn = `builtins.${name}`;
    if (this.byFqn.has(builtinFqn)) {
      return builtinFqn;
    }
    return undefined;
  }

  /** A class's own members plus inherited members (first definition in MRO wins). */
  members(fqn: string): Sym[] {
    const cached = this.memberCache.get(fqn);
    if (cached) {
      return cached;
    }
    const seen = new Set<string>();
    const out: Sym[] = [];
    for (const cls of this.hierarchy(fqn)) {
      for (const m of cls.members ?? []) {
        if (!seen.has(m.name)) {
          seen.add(m.name);
          out.push(m);
        }
      }
    }
    this.memberCache.set(fqn, out);
    return out;
  }

  /** O(1) cached lookup of a single inherited or own member on class `fqn`. */
  member(fqn: string, name: string): Sym | undefined {
    let map = this.memberMapCache.get(fqn);
    if (!map) {
      map = new Map<string, Sym>();
      for (const m of this.members(fqn)) {
        map.set(m.name, m);
      }
      this.memberMapCache.set(fqn, map);
    }
    return map.get(name);
  }

  /** Direct subclasses of `fqn`. */
  subtypes(fqn: string): Sym[] {
    if (!this.children) {
      this.children = new Map();
      for (const syms of this.byFqn.values()) {
        for (const cls of syms) {
          if (cls.kind !== 'class' || !cls.bases?.length) {
            continue;
          }
          const file = this.files.get(cls.uri);
          for (const rawBase of cls.bases) {
            const baseName = rawBase.replace(/\[.*\]$/, '').trim();
            const resolved = this.resolveClassName(file, baseName);
            if (resolved) {
              const list = this.children.get(resolved);
              if (list) {
                list.push(cls);
              } else {
                this.children.set(resolved, [cls]);
              }
            }
          }
        }
      }
    }
    return this.children.get(fqn) ?? [];
  }

  /** Fuzzy camelCase, dotted-qualified, and substring workspace symbol search. */
  searchSymbols(query: string, limit = 100, topLevelOnly = false, exclude?: (uri: string) => boolean): Sym[] {
    const q = query.trim();
    const getTopLevel = (): { sym: Sym; nameL: string; fqnL: string }[] => {
      if (!this.topLevelCache) {
        const list: { sym: Sym; nameL: string; fqnL: string }[] = [];
        const seenFqn = new Set<string>();
        for (const file of this.files.values()) {
          for (const sym of file.symbols) {
            if (sym.container || seenFqn.has(sym.fqn)) continue;
            seenFqn.add(sym.fqn);
            list.push({ sym, nameL: sym.name.toLowerCase(), fqnL: sym.fqn.toLowerCase() });
          }
        }
        this.topLevelCache = list;
      }
      return this.topLevelCache;
    };
    if (!q) {
      if (topLevelOnly) {
        const out: Sym[] = [];
        for (const entry of getTopLevel()) {
          if (exclude?.(entry.sym.uri)) continue;
          out.push(entry.sym);
          if (out.length >= limit) break;
        }
        return out;
      }
      const out: Sym[] = [];
      for (const syms of this.byFqn.values()) {
        const sym = exclude ? syms.find((s) => !exclude(s.uri)) : syms[0];
        if (!sym) continue;
        out.push(sym);
        if (out.length >= limit) break;
      }
      return out;
    }
    const lower = q.toLowerCase();
    const isSubseq = (needle: string, hay: string): boolean => {
      let ni = 0;
      for (let hi = 0; hi < hay.length && ni < needle.length; hi++) {
        if (hay[hi] === needle[ni]) ni++;
      }
      return ni === needle.length;
    };
    const exact: Sym[] = [];
    const fuzzy: Sym[] = [];
    if (topLevelOnly) {
      for (const entry of getTopLevel()) {
        if (exclude?.(entry.sym.uri)) continue;
        if (entry.nameL.includes(lower) || entry.fqnL.includes(lower)) {
          exact.push(entry.sym);
          if (exact.length >= limit) break;
        } else if (fuzzy.length < limit && (isSubseq(lower, entry.nameL) || isSubseq(lower, entry.fqnL))) {
          fuzzy.push(entry.sym);
        }
      }
    } else {
      for (const syms of this.byFqn.values()) {
        const sym = exclude ? syms.find((s) => !exclude(s.uri)) : syms[0];
        if (!sym) continue;
        const nameL = sym.name.toLowerCase();
        const fqnL = sym.fqn.toLowerCase();
        if (nameL.includes(lower) || fqnL.includes(lower)) {
          exact.push(sym);
          if (exact.length >= limit) break;
        } else if (fuzzy.length < limit && (isSubseq(lower, nameL) || isSubseq(lower, fqnL))) {
          fuzzy.push(sym);
        }
      }
    }
    return [...exact, ...fuzzy].slice(0, limit);
  }
}
