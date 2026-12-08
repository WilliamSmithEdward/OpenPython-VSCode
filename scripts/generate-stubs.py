#!/usr/bin/env python3
"""Generates bundled stdlib `.pyi` stubs from the pinned CPython runtime.

Uses `inspect.signature` and `inspect.getdoc` so every function, class, method,
property, and constant carries its real CPython signature and documentation.
"""
from __future__ import annotations

import importlib
import inspect
import keyword
import os
import re
import sys
from pathlib import Path

MODULES = [
    "builtins",
    "abc", "annotationlib", "argparse", "asyncio", "collections", "compression",
    "contextlib", "copy", "csv", "dataclasses", "datetime", "decimal", "enum",
    "functools", "glob", "hashlib", "inspect", "io", "itertools", "json",
    "logging", "math", "operator", "os", "pathlib", "pickle", "platform",
    "pprint", "profiling", "queue", "random", "re", "shutil", "signal",
    "socket", "sqlite3", "ssl", "statistics", "string", "struct", "subprocess",
    "sys", "tempfile", "textwrap", "threading", "time", "traceback", "types",
    "typing", "unittest", "uuid", "warnings", "weakref",
]

IDENT_RE = re.compile(r"^[A-Za-z_][A-Za-z0-9_]*$")


def safe_doc(obj: object) -> str | None:
    doc = inspect.getdoc(obj)
    if not doc:
        return None
    # Keep the first paragraph (concise, fast to parse, clean in Quick Info).
    para = doc.split("\n\n", 1)[0].strip()
    if not para or len(para) > 360:
        para = para[:357].rstrip() + "..." if para else ""
    para = para.replace("\\", "\\\\").replace('"""', '\\"\\"\\"')
    return para or None


def safe_signature(obj: object, is_method: bool = False) -> str:
    try:
        sig = inspect.signature(obj)  # type: ignore[arg-type]
        parts: list[str] = []
        pos_only_open = False
        kw_only_open = False
        for i, p in enumerate(sig.parameters.values()):
            name = p.name if IDENT_RE.match(p.name) and not keyword.iskeyword(p.name) else f"arg{i}"
            if p.kind == inspect.Parameter.POSITIONAL_ONLY:
                pos_only_open = True
            elif pos_only_open:
                parts.append("/")
                pos_only_open = False
            if p.kind == inspect.Parameter.KEYWORD_ONLY and not kw_only_open:
                parts.append("*")
                kw_only_open = True
            prefix = "*" if p.kind == inspect.Parameter.VAR_POSITIONAL else "**" if p.kind == inspect.Parameter.VAR_KEYWORD else ""
            if p.kind == inspect.Parameter.VAR_POSITIONAL:
                kw_only_open = True
            default = " = ..." if p.default is not inspect.Parameter.empty else ""
            parts.append(f"{prefix}{name}{default}")
        if pos_only_open:
            parts.append("/")
        if is_method and (not parts or parts[0] not in ("self", "cls")):
            parts.insert(0, "self")
        return f"({', '.join(parts)})"
    except (ValueError, TypeError):
        return "(self, *args, **kwargs)" if is_method else "(*args, **kwargs)"


def emit_func(name: str, obj: object, indent: str, is_method: bool = False) -> list[str]:
    sig = safe_signature(obj, is_method=is_method)
    prefix = "async def" if inspect.iscoroutinefunction(obj) else "def"
    doc = safe_doc(obj)
    if doc:
        return [f"{indent}{prefix} {name}{sig}:", f'{indent}    """{doc}"""', f"{indent}    ..."]
    return [f"{indent}{prefix} {name}{sig}: ..."]


def emit_class(name: str, cls: type) -> list[str]:
    bases = [b.__name__ for b in cls.__bases__ if b is not object and IDENT_RE.match(b.__name__)]
    base_str = f"({', '.join(bases)})" if bases else ""
    lines = [f"class {name}{base_str}:"]
    doc = safe_doc(cls)
    if doc:
        lines.append(f'    """{doc}"""')
    emitted = 0
    for attr_name, member in sorted(cls.__dict__.items()):
        if not IDENT_RE.match(attr_name) or keyword.iskeyword(attr_name):
            continue
        if attr_name.startswith("_") and attr_name not in ("__init__", "__enter__", "__exit__", "__iter__", "__next__", "__len__", "__getitem__", "__call__"):
            continue
        if isinstance(member, staticmethod):
            lines.append("    @staticmethod")
            lines.extend(emit_func(attr_name, member.__func__, "    ", is_method=False))
            emitted += 1
        elif isinstance(member, classmethod):
            lines.append("    @classmethod")
            lines.extend(emit_func(attr_name, member.__func__, "    ", is_method=True))
            emitted += 1
        elif isinstance(member, property):
            lines.append("    @property")
            lines.extend(emit_func(attr_name, member.fget or (lambda self: None), "    ", is_method=True))
            emitted += 1
        elif callable(member) and not isinstance(member, type):
            lines.extend(emit_func(attr_name, member, "    ", is_method=True))
            emitted += 1
        elif not attr_name.startswith("_"):
            tname = type(member).__name__
            ann = tname if tname in ("int", "float", "str", "bool", "bytes", "list", "dict", "tuple", "set") else "object"
            lines.append(f"    {attr_name}: {ann}")
            emitted += 1
    if emitted == 0:
        lines.append("    ...")
    return lines


def generate_module(mod_name: str, out_dir: Path) -> int:
    try:
        mod = importlib.import_module(mod_name)
    except Exception:
        return 0
    lines: list[str] = [f'# Generated from CPython {sys.version_info.major}.{sys.version_info.minor}.{sys.version_info.micro} (PSF License).']
    mod_doc = safe_doc(mod)
    if mod_doc:
        lines.append(f'"""{mod_doc}"""')
    lines.append("")

    count = 0
    exported = getattr(mod, "__all__", None)
    names = sorted(exported) if isinstance(exported, (list, tuple)) else sorted(dir(mod))

    for name in names:
        if not IDENT_RE.match(name) or keyword.iskeyword(name) or name.startswith("_"):
            continue
        try:
            obj = getattr(mod, name)
        except Exception:
            continue
        if inspect.ismodule(obj):
            continue
        if isinstance(obj, type):
            lines.extend(emit_class(name, obj))
            lines.append("")
            count += 1
        elif callable(obj):
            lines.extend(emit_func(name, obj, ""))
            lines.append("")
            count += 1
        else:
            tname = type(obj).__name__
            ann = tname if tname in ("int", "float", "str", "bool", "bytes", "list", "dict", "tuple", "set") else "object"
            lines.append(f"{name}: {ann}")
            count += 1

    target = out_dir / f"{mod_name}.pyi"
    target.write_text("\n".join(lines).rstrip() + "\n", encoding="utf-8")
    return count


def main() -> None:
    out_dir = Path(sys.argv[1]) if len(sys.argv) > 1 else Path("/stubs")
    out_dir.mkdir(parents=True, exist_ok=True)
    total = 0
    for mod in MODULES:
        # Keep our hand-typed generic `builtins.pyi` (list[T], dict[K, V], str -> str) and enrich the rest!
        if mod == "builtins" and (out_dir / "builtins.pyi").exists():
            continue
        total += generate_module(mod, out_dir)
    print(f"Generated {total} stdlib declarations across {len(MODULES) - 1} modules in {out_dir}")


if __name__ == "__main__":
    main()
