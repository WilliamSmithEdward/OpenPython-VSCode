# Generated from CPython 3.15.2 (PSF License).
"""This module provides access to some objects used or maintained by the
interpreter and to functions that interact strongly with the interpreter."""

abi_info: object
abiflags: str
def activate_stack_trampoline(backend, /):
    """Activate stack profiler trampoline *backend*."""
    ...

def addaudithook(hook):
    """Adds a new audit hook callback."""
    ...

api_version: int
argv: list
def audit(event, /, *args):
    """Passes the event to any audit hooks that are attached."""
    ...

base_exec_prefix: str
base_prefix: str
def breakpointhook(*args, **kwargs):
    """This hook function is called by built-in breakpoint()."""
    ...

builtin_module_names: tuple
byteorder: str
def call_tracing(func, args, /):
    """Call func(*args), while tracing is enabled."""
    ...

copyright: str
def deactivate_stack_trampoline():
    """Deactivate the current stack profiler trampoline backend."""
    ...

def displayhook(object, /):
    """Print an object to sys.stdout and also save it in builtins._"""
    ...

dont_write_bytecode: bool
def exc_info():
    """Return current exception information: (type, value, traceback)."""
    ...

def excepthook(exctype, value, traceback, /):
    """Handle an exception by displaying it with a traceback on sys.stderr."""
    ...

def exception():
    """Return the current exception."""
    ...

exec_prefix: str
executable: str
def exit(status = ..., /):
    """Exit the interpreter by raising SystemExit(status)."""
    ...

flags: object
float_info: object
float_repr_style: str
def get_asyncgen_hooks():
    """Return the installed asynchronous generators hooks."""
    ...

def get_coroutine_origin_tracking_depth():
    """Check status of origin tracking for coroutine objects in this thread."""
    ...

def get_int_max_str_digits():
    """Return the maximum string digits limit for non-binary int<->str conversions."""
    ...

def get_lazy_imports():
    """Gets the global lazy imports mode."""
    ...

def get_lazy_imports_filter():
    """Get the current lazy imports filter callback."""
    ...

def getallocatedblocks():
    """Return the number of memory blocks currently allocated."""
    ...

def getdefaultencoding():
    """Return the current default encoding used by the Unicode implementation."""
    ...

def getdlopenflags():
    """Return the current value of the flags that are used for dlopen calls."""
    ...

def getfilesystemencodeerrors():
    """Return the error mode used Unicode to OS filename conversion."""
    ...

def getfilesystemencoding():
    """Return the encoding used to convert Unicode filenames to OS filenames."""
    ...

def getprofile():
    """Return the profiling function set with sys.setprofile."""
    ...

def getrecursionlimit():
    """Return the current value of the recursion limit."""
    ...

def getrefcount(object, /):
    """Return the reference count of object."""
    ...

def getsizeof(*args, **kwargs):
    """getsizeof(object [, default]) -> int"""
    ...

def getswitchinterval():
    """Return the current thread switch interval; see sys.setswitchinterval()."""
    ...

def gettrace():
    """Return the global debug tracing function set with sys.settrace."""
    ...

def getunicodeinternedsize(*, _only_immortal = ...):
    """Return the number of elements of the unicode interned dictionary"""
    ...

hash_info: object
hexversion: int
implementation: object
int_info: object
def intern(string, /):
    """``Intern'' the given string."""
    ...

def is_finalizing():
    """Return True if Python is exiting."""
    ...

def is_remote_debug_enabled():
    """Return True if remote debugging is enabled, False otherwise."""
    ...

def is_stack_trampoline_active():
    """Return *True* if a stack profiler trampoline is active."""
    ...

lazy_modules: set
maxsize: int
maxunicode: int
meta_path: list
modules: dict
orig_argv: list
path: list
path_hooks: list
path_importer_cache: dict
platform: str
platlibdir: str
prefix: str
pycache_prefix: object
def remote_exec(pid, script):
    """Executes a file containing Python code in a given remote Python process."""
    ...

def set_asyncgen_hooks(*args, **kwargs):
    """set_asyncgen_hooks([firstiter] [, finalizer])"""
    ...

def set_coroutine_origin_tracking_depth(depth):
    """Enable or disable origin tracking for coroutine objects in this thread."""
    ...

def set_int_max_str_digits(maxdigits):
    """Set the maximum string digits limit for non-binary int<->str conversions."""
    ...

def set_lazy_imports(mode):
    """Sets the global lazy imports mode."""
    ...

def set_lazy_imports_filter(filter):
    """Set the lazy imports filter callback."""
    ...

def setdlopenflags(flags, /):
    """Set the flags used by the interpreter for dlopen calls."""
    ...

def setprofile(function, /):
    """Set the profiling function."""
    ...

def setrecursionlimit(limit, /):
    """Set the maximum depth of the Python interpreter stack to n."""
    ...

def setswitchinterval(interval, /):
    """Set the ideal thread switching delay inside the Python interpreter."""
    ...

def settrace(function, /):
    """Set the global debug tracing function."""
    ...

stderr: object
stdin: object
stdlib_module_names: object
stdout: object
thread_info: object
def unraisablehook(unraisable, /):
    """Handle an unraisable exception."""
    ...

version: str
version_info: object
warnoptions: list
