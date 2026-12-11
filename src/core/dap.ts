/**
 * Pure protocol helpers and the zero-dependency Python stdlib debugger helper
 * script (`bdb` + localhost JSON-lines TCP) driven by the inline DAP adapter.
 *
 * Supports conditional breakpoints, hit-count breakpoints, logpoints,
 * exception breakpoints, expandable nested variables, Set Value, and path mappings.
 */

export type PathMappings = Record<string, string>;

export function toLocalPath(remotePath: string, mappings?: PathMappings): string {
  if (!mappings) {
    return remotePath;
  }
  const norm = remotePath.replace(/\\/g, '/');
  const entries = Object.entries(mappings).sort((a, b) => b[0].length - a[0].length);
  for (const [remoteRoot, localRoot] of entries) {
    const cleanRemote = remoteRoot.replace(/\\/g, '/').replace(/\/$/, '');
    if (norm.toLowerCase().startsWith(`${cleanRemote.toLowerCase()}/`) || norm.toLowerCase() === cleanRemote.toLowerCase()) {
      const tail = norm.slice(cleanRemote.length);
      return `${localRoot.replace(/[\\/]$/, '')}${tail}`;
    }
  }
  return remotePath;
}

export function toRemotePath(localPath: string, mappings?: PathMappings): string {
  if (!mappings) {
    return localPath;
  }
  const norm = localPath.replace(/\\/g, '/');
  const entries = Object.entries(mappings).sort((a, b) => b[1].length - a[1].length);
  for (const [remoteRoot, localRoot] of entries) {
    const cleanLocal = localRoot.replace(/\\/g, '/').replace(/\/$/, '');
    if (norm.toLowerCase().startsWith(`${cleanLocal.toLowerCase()}/`) || norm.toLowerCase() === cleanLocal.toLowerCase()) {
      const tail = norm.slice(cleanLocal.length);
      return `${remoteRoot.replace(/\/$/, '')}${tail}`;
    }
  }
  return localPath;
}

export const DEBUGGER_SCRIPT = `
import bdb, ctypes, fnmatch, itertools, json, os, re, runpy, socket, sys

class _OpenPythonDebugger(bdb.Bdb):
    def __init__(self, host, port, stop_on_entry, skip_files=None):
        super().__init__()
        self._sock = socket.create_connection((host, port))
        self._rfile = self._sock.makefile("r", encoding="utf-8")
        self._wfile = self._sock.makefile("w", encoding="utf-8")
        self._stop_on_entry = stop_on_entry
        self._skip_files = skip_files or []
        self._started = False
        self._frames = []
        self._refs = {}
        self._next_ref = 1000000
        self._bp_meta = {}
        self._bp_hits = {}
        self._stepping = False
        self._break_on_exceptions = False
        self._send({"event": "ready"})
        self._wait_commands()

    def _is_skipped(self, filename):
        norm = filename.replace("\\\\", "/")
        return any(fnmatch.fnmatch(norm, pat.replace("\\\\", "/")) for pat in self._skip_files)

    def _send(self, msg):
        self._wfile.write(json.dumps(msg) + "\\n")
        self._wfile.flush()

    def _recv(self):
        line = self._rfile.readline()
        return json.loads(line) if line else None

    def _is_internal(self, filename):
        if not filename or filename.startswith("<"):
            return True
        fn = os.path.abspath(filename)
        base = os.path.basename(fn)
        return base in ("bdb.py", "runpy.py") or fn.endswith("<string>")

    def _collect_frames(self, frame):
        frames = []
        cur = frame
        while cur is not None:
            if not self._is_internal(cur.f_code.co_filename):
                frames.append(cur)
            cur = cur.f_back
        return frames

    def _alloc_ref(self, obj):
        if isinstance(obj, (dict, list, tuple, set)) and len(obj) > 0:
            rid = self._next_ref
            self._next_ref += 1
            self._refs[rid] = obj
            return rid
        if hasattr(obj, "__dict__") and obj.__dict__:
            rid = self._next_ref
            self._next_ref += 1
            self._refs[rid] = obj.__dict__
            return rid
        return 0

    def _serialize_mapping(self, mapping, filter_dunders=False):
        out = []
        items = itertools.islice(mapping.items(), 100) if hasattr(mapping, "items") else enumerate(itertools.islice(mapping, 100))
        for k, v in items:
            ks = str(k)
            if filter_dunders and ks.startswith("__") and ks.endswith("__"):
                continue
            try:
                rep = repr(v)
                if len(rep) > 200:
                    rep = rep[:197] + "..."
            except Exception:
                rep = "<unprintable>"
            out.append({"name": ks, "value": rep, "type": type(v).__name__, "ref": self._alloc_ref(v)})
        return out

    def _hit_matches(self, hits, cond):
        cond = cond.strip()
        m = re.match(r"^(>=|>|==|%)?\\s*(\\d+)$", cond)
        if not m:
            return True
        op, num = m.group(1) or ">=", int(m.group(2))
        if op == ">=": return hits >= num
        if op == ">": return hits > num
        if op == "==": return hits == num
        if op == "%": return num > 0 and hits % num == 0
        return True

    def _format_log(self, template, frame):
        def repl(m):
            try:
                return str(eval(m.group(1), frame.f_globals, frame.f_locals))
            except Exception as e:
                return f"<error: {e}>"
        return re.sub(r"\\{([^}]+)\\}", repl, template)

    def user_line(self, frame):
        if self._is_internal(frame.f_code.co_filename):
            self.set_step()
            return
        is_break = self.break_here(frame)
        if not self._started:
            self._started = True
            if self._stop_on_entry:
                self._pause("entry", frame)
                return
            if not is_break:
                self.set_continue()
                return
        stepping = self._stepping
        self._stepping = False
        if is_break:
            key = (self.canonic(frame.f_code.co_filename), frame.f_lineno)
            meta = self._bp_meta.get(key)
            if meta:
                self._bp_hits[key] = self._bp_hits.get(key, 0) + 1
                if meta.get("hitCondition") and not self._hit_matches(self._bp_hits[key], meta["hitCondition"]):
                    if not stepping:
                        self.set_continue()
                        return
                if meta.get("logMessage"):
                    self._send({"event": "output", "text": self._format_log(meta["logMessage"], frame) + "\\n"})
                    if not stepping:
                        self.set_continue()
                        return
        if not is_break and self._is_skipped(os.path.abspath(frame.f_code.co_filename)):
            self._stepping = True
            self.set_step()
            return
        self._pause("breakpoint" if is_break else "step", frame)

    def set_continue(self):
        if self._break_on_exceptions:
            self._set_stopinfo(self.botframe, None, -1)
            return
        super().set_continue()

    def dispatch_exception(self, frame, arg):
        if self._break_on_exceptions:
            self.user_exception(frame, arg)
            if self.quitting:
                raise bdb.BdbQuit
            return self.trace_dispatch
        return super().dispatch_exception(frame, arg)

    def user_exception(self, frame, exc_info):
        exc_type, exc_val, _ = exc_info
        if exc_type in (StopIteration, GeneratorExit) or self._is_internal(frame.f_code.co_filename):
            return
        if self._is_skipped(os.path.abspath(frame.f_code.co_filename)):
            return
        if self._break_on_exceptions:
            self._send({"event": "output", "text": f"Exception: {exc_type.__name__}: {exc_val}\\n"})
            self._pause("exception", frame)

    def _pause(self, reason, frame):
        self._refs.clear()
        self._next_ref = 1000000
        self._frames = self._collect_frames(frame)
        self._send({
            "event": "stopped",
            "reason": reason,
            "frames": [
                {"id": i, "name": f.f_code.co_name, "file": os.path.abspath(f.f_code.co_filename), "line": f.f_lineno}
                for i, f in enumerate(self._frames)
            ],
        })
        self._wait_commands()

    def _wait_commands(self):
        while True:
            cmd = self._recv()
            if not cmd:
                self.set_quit()
                return
            op = cmd.get("cmd")
            if op == "setBreakpoints":
                path = self.canonic(cmd["file"])
                self.clear_all_file_breaks(path)
                for k in [k for k in self._bp_meta if k[0] == path]:
                    del self._bp_meta[k]
                for k in [k for k in self._bp_hits if k[0] == path]:
                    del self._bp_hits[k]
                verified = []
                for bp in cmd.get("breakpoints", []):
                    line = int(bp["line"])
                    err = self.set_break(path, line, cond=bp.get("condition"))
                    self._bp_meta[(path, line)] = {"hitCondition": bp.get("hitCondition"), "logMessage": bp.get("logMessage")}
                    verified.append({"line": line, "verified": err is None})
                self._send({"event": "breakpoints", "seq": cmd.get("seq"), "breakpoints": verified})
            elif op == "setExceptionBreakpoints":
                self._break_on_exceptions = bool(cmd.get("enabled", False))
                self._send({"event": "exceptionBreakpoints", "seq": cmd.get("seq")})
            elif op == "continue":
                self._stepping = False
                self.set_continue()
                return
            elif op == "next":
                self._stepping = True
                if self._frames:
                    self.set_next(self._frames[0])
                return
            elif op == "stepIn":
                self._stepping = True
                self.set_step()
                return
            elif op == "stepOut":
                self._stepping = True
                if self._frames:
                    self.set_return(self._frames[0])
                return
            elif op == "variables":
                ref = int(cmd.get("ref", 0))
                if ref >= 1000000:
                    data = self._refs.get(ref, {})
                else:
                    fid = int(cmd.get("frameId", 0))
                    scope = cmd.get("scope", "locals")
                    data = {}
                    if 0 <= fid < len(self._frames):
                        f = self._frames[fid]
                        data = f.f_locals if scope == "locals" else f.f_globals
                self._send({"event": "variables", "seq": cmd.get("seq"), "variables": self._serialize_mapping(data, filter_dunders=(ref < 1000000))})
            elif op == "setVariable":
                fid = int(cmd.get("frameId", 0))
                scope = cmd.get("scope", "locals")
                name = cmd.get("name", "")
                expr = cmd.get("value", "")
                try:
                    f = self._frames[fid]
                    val = eval(expr, f.f_globals, f.f_locals)
                    if scope == "globals":
                        f.f_globals[name] = val
                    else:
                        f.f_locals[name] = val
                        try:
                            ctypes.pythonapi.PyFrame_LocalsToFast(ctypes.py_object(f), ctypes.c_int(0))
                        except Exception:
                            pass
                    self._send({"event": "setVariable", "seq": cmd.get("seq"), "value": repr(val), "type": type(val).__name__})
                except Exception as e:
                    self._send({"event": "setVariable", "seq": cmd.get("seq"), "error": str(e)})
            elif op == "evaluate":
                fid = int(cmd.get("frameId", 0))
                expr = cmd.get("expression", "")
                try:
                    f = self._frames[fid] if 0 <= fid < len(self._frames) else None
                    val = eval(expr, f.f_globals if f else {}, f.f_locals if f else {})
                    self._send({"event": "evaluate", "seq": cmd.get("seq"), "result": repr(val), "type": type(val).__name__, "ref": self._alloc_ref(val)})
                except Exception as e:
                    self._send({"event": "evaluate", "seq": cmd.get("seq"), "error": str(e)})
            elif op == "quit":
                self.set_quit()
                return

if __name__ == "__main__":
    host = os.environ["OPENPYTHON_DEBUG_HOST"]
    port = int(os.environ["OPENPYTHON_DEBUG_PORT"])
    stop = os.environ.get("OPENPYTHON_STOP_ON_ENTRY") == "1"
    mode = os.environ.get("OPENPYTHON_DEBUG_MODE", "script")
    target = os.environ["OPENPYTHON_DEBUG_TARGET"]
    skip_files = json.loads(os.environ.get("OPENPYTHON_SKIP_FILES", "[]"))
    sys.argv = [target] + json.loads(os.environ.get("OPENPYTHON_DEBUG_ARGS", "[]"))
    dbg = _OpenPythonDebugger(host, port, stop, skip_files)
    try:
        if mode == "module":
            dbg.runcall(runpy.run_module, target, run_name="__main__")
        else:
            sys.path[0] = os.path.dirname(os.path.abspath(target))
            dbg.runcall(runpy.run_path, target, run_name="__main__")
    except bdb.BdbQuit:
        pass
    finally:
        try:
            dbg._send({"event": "terminated"})
        except Exception:
            pass
`;
