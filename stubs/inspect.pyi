# Generated from CPython 3.15.2 (PSF License).
"""Get useful information from live Python objects."""

AGEN_CLOSED: str
AGEN_CREATED: str
AGEN_RUNNING: str
AGEN_SUSPENDED: str
class ArgInfo(tuple):
    """ArgInfo(args, varargs, keywords, locals)"""
    args: object
    keywords: object
    locals: object
    varargs: object

class Arguments(tuple):
    """Arguments(args, varargs, varkw)"""
    args: object
    varargs: object
    varkw: object

class Attribute(tuple):
    """Attribute(name, kind, defining_class, object)"""
    defining_class: object
    kind: object
    name: object
    object: object

class BlockFinder:
    """Provide a tokeneater() method to detect the end of a code block."""
    def __init__(self):
        """Initialize self.  See help(type(self)) for accurate signature."""
        ...
    def tokeneater(self, type, token, srowcol, erowcol, line): ...

class BoundArguments:
    """Result of `Signature.bind` call.  Holds the mapping of arguments
to the function's parameters."""
    def __init__(self, signature, arguments):
        """Initialize self.  See help(type(self)) for accurate signature."""
        ...
    def apply_defaults(self):
        """Set default values for missing arguments."""
        ...
    @property
    def args(self): ...
    arguments: object
    @property
    def kwargs(self): ...
    @property
    def signature(self): ...

class BufferFlags(IntFlag):
    """Support for integer-based Flags"""
    ANY_CONTIGUOUS: object
    CONTIG: object
    CONTIG_RO: object
    C_CONTIGUOUS: object
    FORMAT: object
    FULL: object
    FULL_RO: object
    F_CONTIGUOUS: object
    INDIRECT: object
    ND: object
    READ: object
    RECORDS: object
    RECORDS_RO: object
    SIMPLE: object
    STRIDED: object
    STRIDED_RO: object
    STRIDES: object
    WRITABLE: object
    WRITE: object

CORO_CLOSED: str
CORO_CREATED: str
CORO_RUNNING: str
CORO_SUSPENDED: str
CO_ASYNC_GENERATOR: int
CO_COROUTINE: int
CO_GENERATOR: int
CO_HAS_DOCSTRING: int
CO_ITERABLE_COROUTINE: int
CO_METHOD: int
CO_NESTED: int
CO_NEWLOCALS: int
CO_NOFREE: int
CO_OPTIMIZED: int
CO_VARARGS: int
CO_VARKEYWORDS: int
class ClassFoundException(Exception):
    """Common base class for all non-exit exceptions."""
    ...

class ClosureVars(tuple):
    """ClosureVars(nonlocals, globals, builtins, unbound)"""
    builtins: object
    globals: object
    nonlocals: object
    unbound: object

class EndOfBlock(Exception):
    """Common base class for all non-exit exceptions."""
    ...

class FrameInfo(_FrameInfo):
    """_FrameInfo(frame, filename, lineno, function, code_context, index)"""
    ...

class FullArgSpec(tuple):
    """FullArgSpec(args, varargs, varkw, defaults, kwonlyargs, kwonlydefaults, annotations)"""
    annotations: object
    args: object
    defaults: object
    kwonlyargs: object
    kwonlydefaults: object
    varargs: object
    varkw: object

GEN_CLOSED: str
GEN_CREATED: str
GEN_RUNNING: str
GEN_SUSPENDED: str
class Parameter:
    """Represents a parameter in a function signature."""
    KEYWORD_ONLY: object
    POSITIONAL_ONLY: object
    POSITIONAL_OR_KEYWORD: object
    VAR_KEYWORD: object
    VAR_POSITIONAL: object
    def __init__(self, name, kind, *, default, annotation):
        """Initialize self.  See help(type(self)) for accurate signature."""
        ...
    @property
    def annotation(self): ...
    @property
    def default(self): ...
    empty: object
    @property
    def kind(self): ...
    @property
    def name(self): ...
    def replace(self, *, name = ..., kind = ..., annotation = ..., default = ...):
        """Creates a customized copy of the Parameter."""
        ...

class Signature:
    """A Signature object represents the overall signature of a function.
It stores a Parameter object for each parameter accepted by the
function, as well as information specific to the function itself."""
    def __init__(self, parameters = ..., *, return_annotation, __validate_parameters__ = ...):
        """Constructs Signature from the given list of Parameter
objects and 'return_annotation'.  All arguments are optional."""
        ...
    def bind(self, /, *args, **kwargs):
        """Get a BoundArguments object, that maps the passed `args`
and `kwargs` to the function's signature.  Raises `TypeError`
if the passed arguments can not be bound."""
        ...
    def bind_partial(self, /, *args, **kwargs):
        """Get a BoundArguments object, that partially maps the
passed `args` and `kwargs` to the function's signature.
Raises `TypeError` if the passed arguments can not be bound."""
        ...
    empty: object
    def format(self, *, max_width = ..., quote_annotation_strings = ...):
        """Create a string representation of the Signature object."""
        ...
    @classmethod
    def from_callable(cls, obj, *, follow_wrapped = ..., globals = ..., locals = ..., eval_str = ..., annotation_format = ...):
        """Constructs Signature for the given callable object."""
        ...
    @property
    def parameters(self): ...
    def replace(self, *, parameters = ..., return_annotation = ...):
        """Creates a customized copy of the Signature.
Pass 'parameters' and/or 'return_annotation' arguments
to override them in the new copy."""
        ...
    @property
    def return_annotation(self): ...

TPFLAGS_IS_ABSTRACT: int
class Traceback(_Traceback):
    """_Traceback(filename, lineno, function, code_context, index)"""
    ...

def classify_class_attrs(cls):
    """Return list of attribute-descriptor tuples."""
    ...

def cleandoc(doc):
    """Clean up indentation from docstrings."""
    ...

def currentframe():
    """Return the frame of the caller or None if this is not possible."""
    ...

def findsource(object):
    """Return the entire source file and starting line number for an object."""
    ...

def formatannotation(annotation, base_module = ..., *, quote_annotation_strings = ...): ...

def formatannotationrelativeto(object): ...

def formatargvalues(args, varargs, varkw, locals, formatarg = ..., formatvarargs = ..., formatvarkw = ..., formatvalue = ...):
    """Format an argument spec from the 4 values returned by getargvalues."""
    ...

def get_annotations(obj, *, globals = ..., locals = ..., eval_str = ..., format = ...):
    """Compute the annotations dict for an object."""
    ...

def getabsfile(object, _filename = ...):
    """Return an absolute path to the source or compiled file for an object."""
    ...

def getargs(co):
    """Get information about the arguments accepted by a code object."""
    ...

def getargvalues(frame):
    """Get information about arguments passed into a particular frame."""
    ...

def getasyncgenlocals(agen):
    """Get the mapping of asynchronous generator local variables to their current
values."""
    ...

def getasyncgenstate(agen):
    """Get current state of an asynchronous generator object."""
    ...

def getattr_static(obj, attr, default = ...):
    """Retrieve attributes without triggering dynamic lookup via the
descriptor protocol,  __getattr__ or __getattribute__."""
    ...

def getblock(lines):
    """Extract the block of code at the top of the given list of lines."""
    ...

def getcallargs(func, /, *positional, **named):
    """Get the mapping of arguments to values."""
    ...

def getclasstree(classes, unique = ...):
    """Arrange the given list of classes into a hierarchy of nested lists."""
    ...

def getclosurevars(func):
    """Get the mapping of free variables to their current values."""
    ...

def getcomments(object):
    """Get lines of comments immediately preceding an object's source code."""
    ...

def getcoroutinelocals(coroutine):
    """Get the mapping of coroutine local variables to their current values."""
    ...

def getcoroutinestate(coroutine):
    """Get current state of a coroutine object."""
    ...

def getdoc(object, *, fallback_to_class_doc = ..., inherit_class_doc = ...):
    """Get the documentation string for an object."""
    ...

def getfile(object):
    """Work out which source or compiled file an object was defined in."""
    ...

def getframeinfo(frame, context = ...):
    """Get information about a frame or traceback object."""
    ...

def getfullargspec(func, *, annotation_format = ...):
    """Get the names and default values of a callable object's parameters."""
    ...

def getgeneratorlocals(generator):
    """Get the mapping of generator local variables to their current values."""
    ...

def getgeneratorstate(generator):
    """Get current state of a generator-iterator."""
    ...

def getinnerframes(tb, context = ...):
    """Get a list of records for a traceback's frame and all lower frames."""
    ...

def getlineno(frame):
    """Get the line number from a frame object, allowing for optimization."""
    ...

def getmembers(object, predicate = ...):
    """Return all members of an object as (name, value) pairs sorted by name.
Optionally, only return members that satisfy a given predicate."""
    ...

def getmembers_static(object, predicate = ...):
    """Return all members of an object as (name, value) pairs sorted by name
without triggering dynamic lookup via the descriptor protocol,
__getattr__ or __getattribute__. Optionally, only return members that
satisfy a given predicate."""
    ...

def getmodule(object, _filename = ...):
    """Return the module an object was defined in, or None if not found."""
    ...

def getmodulename(path):
    """Return the module name for a given file, or None."""
    ...

def getmro(cls):
    """Return tuple of base classes (including cls) in method resolution order."""
    ...

def getouterframes(frame, context = ...):
    """Get a list of records for a frame and all higher (calling) frames."""
    ...

def getsource(object):
    """Return the text of the source code for an object."""
    ...

def getsourcefile(object):
    """Return the filename that can be used to locate an object's source.
Return None if no way can be identified to get the source."""
    ...

def getsourcelines(object):
    """Return a list of source lines and starting line number for an object."""
    ...

def indentsize(line):
    """Return the indent size, in spaces, at the start of a line of text."""
    ...

def isabstract(object):
    """Return true if the object is an abstract base class (ABC)."""
    ...

def isasyncgen(object):
    """Return true if the object is an asynchronous generator."""
    ...

def isasyncgenfunction(obj):
    """Return true if the object is an asynchronous generator function."""
    ...

def isawaitable(object):
    """Return true if object can be passed to an ``await`` expression."""
    ...

def isbuiltin(object):
    """Return true if the object is a built-in function or method."""
    ...

def isclass(object):
    """Return true if the object is a class."""
    ...

def iscode(object):
    """Return true if the object is a code object."""
    ...

def iscoroutine(object):
    """Return true if the object is a coroutine."""
    ...

def iscoroutinefunction(obj):
    """Return true if the object is a coroutine function."""
    ...

def isdatadescriptor(object):
    """Return true if the object is a data descriptor."""
    ...

def isframe(object):
    """Return true if the object is a frame object."""
    ...

def isfunction(object):
    """Return true if the object is a user-defined function."""
    ...

def isgenerator(object):
    """Return true if the object is a generator."""
    ...

def isgeneratorfunction(obj):
    """Return true if the object is a user-defined generator function."""
    ...

def isgetsetdescriptor(object):
    """Return true if the object is a getset descriptor."""
    ...

def ismemberdescriptor(object):
    """Return true if the object is a member descriptor."""
    ...

def ismethod(object):
    """Return true if the object is an instance method."""
    ...

def ismethoddescriptor(object):
    """Return true if the object is a method descriptor."""
    ...

def ismethodwrapper(object):
    """Return true if the object is a method wrapper."""
    ...

def ismodule(object):
    """Return true if the object is a module."""
    ...

def ispackage(object):
    """Return true if the object is a package."""
    ...

def isroutine(object):
    """Return true if the object is any kind of function or method."""
    ...

def istraceback(object):
    """Return true if the object is a traceback."""
    ...

def markcoroutinefunction(func):
    """Decorator to ensure callable is recognised as a coroutine function."""
    ...

def signature(obj, *, follow_wrapped = ..., globals = ..., locals = ..., eval_str = ..., annotation_format = ...):
    """Get a signature object for the passed callable."""
    ...

def stack(context = ...):
    """Return a list of records for the stack above the caller's frame."""
    ...

def trace(context = ...):
    """Return a list of records for the stack below the current exception."""
    ...

def unwrap(func, *, stop = ...):
    """Get the object wrapped by *func*."""
    ...

def walktree(classes, children, parent):
    """Recursive helper function for getclasstree()."""
    ...
