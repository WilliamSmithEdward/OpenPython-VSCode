/**
 * Pure parser and cost formatter for OpenPython cProfile JSON profiles,
 * plus the zero-dependency stdlib Python cProfile runner snippet.
 */

export interface ProfiledCall {
  name: string;
  calls: number;
  inclusiveUs: number;
}

export interface ProfiledFunction {
  name: string;
  file?: string;
  line?: number;
  calls: number;
  /** Self time in microseconds. */
  selfUs: number;
  /** Inclusive (cumulative) time in microseconds. */
  inclusiveUs: number;
  callers?: ProfiledCall[];
}

export interface Profile {
  totalUs: number;
  functions: ProfiledFunction[];
}

export function formatDuration(us: number): string {
  if (us >= 1_000_000) {
    return `${(us / 1_000_000).toFixed(2)} s`;
  }
  if (us >= 1_000) {
    return `${(us / 1_000).toFixed(2)} ms`;
  }
  return `${Math.round(us)} µs`;
}

export function parseProfileJson(text: string): Profile | undefined {
  try {
    const raw = JSON.parse(text) as { functions?: ProfiledFunction[] };
    if (!raw || !Array.isArray(raw.functions)) {
      return undefined;
    }
    const functions = raw.functions.filter((f) => typeof f.name === 'string' && typeof f.inclusiveUs === 'number');
    const totalUs = functions.reduce((max, f) => Math.max(max, f.inclusiveUs), 1);
    return { totalUs, functions };
  } catch {
    return undefined;
  }
}

/** Zero-dependency Python stdlib cProfile runner that writes OpenPython JSON output. */
export const PROFILE_SCRIPT = `
import cProfile, json, os, pstats, runpy, sys

target = os.environ["OPENPYTHON_PROFILE_TARGET"]
out_file = os.environ["OPENPYTHON_PROFILE_OUT"]
mode = os.environ.get("OPENPYTHON_PROFILE_MODE", "script")
extra_args = json.loads(os.environ.get("OPENPYTHON_PROFILE_ARGS", "[]"))
sys.argv = (["pytest"] + (extra_args if extra_args else [target])) if mode == "pytest" else ([target] + extra_args)
pr = cProfile.Profile()
pr.enable()
exit_code = 0
try:
    if mode == "pytest":
        runpy.run_module("pytest", run_name="__main__")
    else:
        sys.path[0] = os.path.dirname(os.path.abspath(target))
        runpy.run_path(target, run_name="__main__")
except SystemExit as exc:
    exit_code = exc.code if isinstance(exc.code, int) else (1 if exc.code else 0)
finally:
    pr.disable()
    stats = pstats.Stats(pr)
    funcs = []
    for (filename, lineno, funcname), (cc, nc, tt, ct, callers) in stats.stats.items():
        caller_list = []
        for (cf, cl, cn), cinfo in callers.items():
            c_nc = cinfo[0] if isinstance(cinfo, tuple) else 1
            c_ct = cinfo[3] if isinstance(cinfo, tuple) and len(cinfo) > 3 else 0.0
            caller_list.append({"name": cn, "calls": c_nc, "inclusiveUs": round(c_ct * 1_000_000, 2)})
        funcs.append({
            "name": funcname,
            "file": os.path.abspath(filename) if filename and filename != "~" and not (filename.startswith("<") and filename.endswith(">")) else None,
            "line": lineno if lineno > 0 else None,
            "calls": nc,
            "selfUs": round(tt * 1_000_000, 2),
            "inclusiveUs": round(ct * 1_000_000, 2),
            "callers": caller_list,
        })
    with open(out_file, "w", encoding="utf-8") as fp:
        json.dump({"functions": funcs}, fp)
if exit_code:
    sys.exit(exit_code)
`;
