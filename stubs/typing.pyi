# Generated from CPython 3.15.2 (PSF License).
"""The typing module: Support for gradual typing as defined by PEP 484 and subsequent PEPs."""

def AbstractSet(*args, **kwargs):
    """Deprecated alias to collections.abc.Set."""
    ...

def Annotated(*args, **kwds):
    """Add context-specific metadata to a type."""
    ...

class Any:
    """Special type indicating an unconstrained type."""
    ...

AnyStr: object
def AsyncContextManager(*args, **kwargs):
    """Deprecated alias to contextlib.AbstractAsyncContextManager."""
    ...

def AsyncGenerator(*args, **kwargs):
    """Deprecated alias to collections.abc.AsyncGenerator."""
    ...

def AsyncIterable(*args, **kwargs):
    """Deprecated alias to collections.abc.AsyncIterable."""
    ...

def AsyncIterator(*args, **kwargs):
    """Deprecated alias to collections.abc.AsyncIterator."""
    ...

def Awaitable(*args, **kwargs):
    """Deprecated alias to collections.abc.Awaitable."""
    ...

class BinaryIO(IO):
    """Typed approximation of the return of open() in binary mode."""
    def __enter__(self): ...
    def write(self, s, /): ...

def Callable(*args, **kwargs):
    """Deprecated alias to collections.abc.Callable."""
    ...

def ChainMap(*args, **kwargs):
    """Deprecated alias to collections.ChainMap."""
    ...

def ClassVar(*args, **kwds):
    """Special type construct to mark class variables."""
    ...

def Collection(*args, **kwargs):
    """Deprecated alias to collections.abc.Collection."""
    ...

def Concatenate(*args, **kwds):
    """Special form for annotating higher-order functions."""
    ...

def Container(*args, **kwargs):
    """Deprecated alias to collections.abc.Container."""
    ...

def ContextManager(*args, **kwargs):
    """Deprecated alias to contextlib.AbstractContextManager."""
    ...

def Coroutine(*args, **kwargs):
    """Deprecated alias to collections.abc.Coroutine."""
    ...

def Counter(*args, **kwargs):
    """Deprecated alias to collections.Counter."""
    ...

def DefaultDict(*args, **kwargs):
    """Deprecated alias to collections.defaultdict."""
    ...

def Deque(*args, **kwargs):
    """Deprecated alias to collections.deque."""
    ...

def Dict(*args, **kwargs):
    """Deprecated alias to dict."""
    ...

def Final(*args, **kwds):
    """Special typing construct to indicate final names to type checkers."""
    ...

class ForwardRef:
    """Wrapper that holds a forward reference."""
    def __init__(self, arg, *, module = ..., owner = ..., is_argument = ..., is_class = ...):
        """Initialize self.  See help(type(self)) for accurate signature."""
        ...
    def evaluate(self, *, globals = ..., locals = ..., type_params = ..., owner = ..., format = ...):
        """Evaluate the forward reference and return the value."""
        ...

def FrozenSet(*args, **kwargs):
    """Deprecated alias to frozenset."""
    ...

def Generator(*args, **kwargs):
    """Deprecated alias to collections.abc.Generator."""
    ...

class Generic:
    """Abstract base class for generic types."""
    ...

def Hashable(*args, **kwargs):
    """Deprecated alias to collections.abc.Hashable."""
    ...

class IO(Generic):
    """Generic base class for TextIO and BinaryIO."""
    def __enter__(self): ...
    def __exit__(self, type, value, traceback, /): ...
    def close(self): ...
    @property
    def closed(self): ...
    def fileno(self): ...
    def flush(self): ...
    def isatty(self): ...
    @property
    def mode(self): ...
    @property
    def name(self): ...
    def read(self, n = ..., /): ...
    def readable(self): ...
    def readline(self, limit = ..., /): ...
    def readlines(self, hint = ..., /): ...
    def seek(self, offset, whence = ..., /): ...
    def seekable(self): ...
    def tell(self): ...
    def truncate(self, size = ..., /): ...
    def writable(self): ...
    def write(self, s, /): ...
    def writelines(self, lines, /): ...

def ItemsView(*args, **kwargs):
    """Deprecated alias to collections.abc.ItemsView."""
    ...

def Iterable(*args, **kwargs):
    """Deprecated alias to collections.abc.Iterable."""
    ...

def Iterator(*args, **kwargs):
    """Deprecated alias to collections.abc.Iterator."""
    ...

def KeysView(*args, **kwargs):
    """Deprecated alias to collections.abc.KeysView."""
    ...

def List(*args, **kwargs):
    """Deprecated alias to list."""
    ...

def Literal(*args, **kwds):
    """Special typing form to define literal types (a.k.a. value types)."""
    ...

def LiteralString(*args, **kwds):
    """Represents an arbitrary literal string."""
    ...

def Mapping(*args, **kwargs):
    """Deprecated alias to collections.abc.Mapping."""
    ...

def MappingView(*args, **kwargs):
    """Deprecated alias to collections.abc.MappingView."""
    ...

def Match(*args, **kwargs):
    """Deprecated alias to re.Match."""
    ...

def MutableMapping(*args, **kwargs):
    """Deprecated alias to collections.abc.MutableMapping."""
    ...

def MutableSequence(*args, **kwargs):
    """Deprecated alias to collections.abc.MutableSequence."""
    ...

def MutableSet(*args, **kwargs):
    """Deprecated alias to collections.abc.MutableSet."""
    ...

def NamedTuple(typename, fields, /):
    """Typed version of collections.namedtuple."""
    ...

def Never(*args, **kwds):
    """The bottom type, a type that has no members."""
    ...

class NewType:
    """NewType creates simple unique types with almost zero runtime overhead."""
    def __call__(self, x, /): ...
    def __init__(self, name, tp):
        """Initialize self.  See help(type(self)) for accurate signature."""
        ...

NoDefault: object
NoExtraItems: object
def NoReturn(*args, **kwds):
    """Special type indicating functions that never return."""
    ...

def NotRequired(*args, **kwds):
    """Special typing construct to mark a TypedDict key as potentially missing."""
    ...

def Optional(*args, **kwds):
    """Optional[X] is equivalent to X | None."""
    ...

def OrderedDict(*args, **kwargs):
    """Deprecated alias to collections.OrderedDict."""
    ...

class ParamSpec:
    """Parameter specification variable."""
    args: object
    evaluate_default: object
    def has_default(self, /): ...
    kwargs: object

class ParamSpecArgs:
    """The args for a ParamSpec object."""
    ...

class ParamSpecKwargs:
    """The kwargs for a ParamSpec object."""
    ...

def Pattern(*args, **kwargs):
    """Deprecated alias to re.Pattern."""
    ...

class Protocol(Generic):
    """Base class for protocol classes."""
    ...

def ReadOnly(*args, **kwds):
    """A special typing construct to mark an item of a TypedDict as read-only."""
    ...

def Required(*args, **kwds):
    """Special typing construct to mark a TypedDict key as required."""
    ...

def Reversible(*args, **kwargs):
    """Deprecated alias to collections.abc.Reversible."""
    ...

def Self(*args, **kwds):
    """Used to spell the type of "self" in classes."""
    ...

def Sequence(*args, **kwargs):
    """Deprecated alias to collections.abc.Sequence."""
    ...

def Set(*args, **kwargs):
    """Deprecated alias to set."""
    ...

def Sized(*args, **kwargs):
    """Deprecated alias to collections.abc.Sized."""
    ...

class SupportsAbs(Protocol):
    """A protocol with one abstract method __abs__ that is covariant in its return type."""
    def __init__(self, *args, **kwargs): ...

class SupportsBytes(Protocol):
    """A protocol with one abstract method __bytes__."""
    def __init__(self, *args, **kwargs): ...

class SupportsComplex(Protocol):
    """A protocol with one abstract method __complex__."""
    def __init__(self, *args, **kwargs): ...

class SupportsFloat(Protocol):
    """A protocol with one abstract method __float__."""
    def __init__(self, *args, **kwargs): ...

class SupportsIndex(Protocol):
    """A protocol with one abstract method __index__."""
    def __init__(self, *args, **kwargs): ...

class SupportsInt(Protocol):
    """A protocol with one abstract method __int__."""
    def __init__(self, *args, **kwargs): ...

class SupportsRound(Protocol):
    """A protocol with one abstract method __round__ that is covariant in its return type."""
    def __init__(self, *args, **kwargs): ...

TYPE_CHECKING: bool
class Text:
    """str(object='') -> str
str(bytes_or_buffer[, encoding[, errors]]) -> str"""
    def __getitem__(self, key, /):
        """Return self[key]."""
        ...
    def __iter__(self, /):
        """Implement iter(self)."""
        ...
    def __len__(self, /):
        """Return len(self)."""
        ...
    def capitalize(self, /):
        """Return a capitalized version of the string."""
        ...
    def casefold(self, /):
        """Return a version of the string suitable for caseless comparisons."""
        ...
    def center(self, width, fillchar = ..., /):
        """Return a centered string of length width."""
        ...
    def count(self, *args, **kwargs):
        """Return the number of non-overlapping occurrences of substring sub in string S[start:end]."""
        ...
    def encode(self, /, encoding = ..., errors = ...):
        """Encode the string using the codec registered for encoding."""
        ...
    def endswith(self, *args, **kwargs):
        """Return True if the string ends with the specified suffix, False otherwise."""
        ...
    def expandtabs(self, /, tabsize = ...):
        """Return a copy where all tab characters are expanded using spaces."""
        ...
    def find(self, *args, **kwargs):
        """Return the lowest index in S where substring sub is found, such that sub is contained within S[start:end]."""
        ...
    def format(self, /, *args, **kwargs):
        """Return a formatted version of the string, using substitutions from args and kwargs.
The substitutions are identified by braces ('{' and '}')."""
        ...
    def format_map(self, mapping, /):
        """Return a formatted version of the string, using substitutions from mapping.
The substitutions are identified by braces ('{' and '}')."""
        ...
    def index(self, *args, **kwargs):
        """Return the lowest index in S where substring sub is found, such that sub is contained within S[start:end]."""
        ...
    def isalnum(self, /):
        """Return True if the string is an alpha-numeric string, False otherwise."""
        ...
    def isalpha(self, /):
        """Return True if the string is an alphabetic string, False otherwise."""
        ...
    def isascii(self, /):
        """Return True if all characters in the string are ASCII, False otherwise."""
        ...
    def isdecimal(self, /):
        """Return True if the string is a decimal string, False otherwise."""
        ...
    def isdigit(self, /):
        """Return True if the string is a digit string, False otherwise."""
        ...
    def isidentifier(self, /):
        """Return True if the string is a valid Python identifier, False otherwise."""
        ...
    def islower(self, /):
        """Return True if the string is a lowercase string, False otherwise."""
        ...
    def isnumeric(self, /):
        """Return True if the string is a numeric string, False otherwise."""
        ...
    def isprintable(self, /):
        """Return True if all characters in the string are printable, False otherwise."""
        ...
    def isspace(self, /):
        """Return True if the string is a whitespace string, False otherwise."""
        ...
    def istitle(self, /):
        """Return True if the string is a title-cased string, False otherwise."""
        ...
    def isupper(self, /):
        """Return True if the string is an uppercase string, False otherwise."""
        ...
    def join(self, iterable, /):
        """Concatenate any number of strings."""
        ...
    def ljust(self, width, fillchar = ..., /):
        """Return a left-justified string of length width."""
        ...
    def lower(self, /):
        """Return a copy of the string converted to lowercase."""
        ...
    def lstrip(self, chars = ..., /):
        """Return a copy of the string with leading whitespace removed."""
        ...
    @staticmethod
    def maketrans(*args, **kwargs):
        """Return a translation table usable for str.translate()."""
        ...
    def partition(self, sep, /):
        """Partition the string into three parts using the given separator."""
        ...
    def removeprefix(self, prefix, /):
        """Return a str with the given prefix string removed if present."""
        ...
    def removesuffix(self, suffix, /):
        """Return a str with the given suffix string removed if present."""
        ...
    def replace(self, old, new, /, count = ...):
        """Return a copy with all occurrences of substring old replaced by new."""
        ...
    def rfind(self, *args, **kwargs):
        """Return the highest index in S where substring sub is found, such that sub is contained within S[start:end]."""
        ...
    def rindex(self, *args, **kwargs):
        """Return the highest index in S where substring sub is found, such that sub is contained within S[start:end]."""
        ...
    def rjust(self, width, fillchar = ..., /):
        """Return a right-justified string of length width."""
        ...
    def rpartition(self, sep, /):
        """Partition the string into three parts using the given separator."""
        ...
    def rsplit(self, /, sep = ..., maxsplit = ...):
        """Return a list of the substrings in the string, using sep as the separator string."""
        ...
    def rstrip(self, chars = ..., /):
        """Return a copy of the string with trailing whitespace removed."""
        ...
    def split(self, /, sep = ..., maxsplit = ...):
        """Return a list of the substrings in the string, using sep as the separator string."""
        ...
    def splitlines(self, /, keepends = ...):
        """Return a list of the lines in the string, breaking at line boundaries."""
        ...
    def startswith(self, *args, **kwargs):
        """Return True if the string starts with the specified prefix, False otherwise."""
        ...
    def strip(self, chars = ..., /):
        """Return a copy of the string with leading and trailing whitespace removed."""
        ...
    def swapcase(self, /):
        """Convert uppercase characters to lowercase and lowercase characters to uppercase."""
        ...
    def title(self, /):
        """Return a version of the string where each word is titlecased."""
        ...
    def translate(self, table, /):
        """Replace each character in the string using the given translation table."""
        ...
    def upper(self, /):
        """Return a copy of the string converted to uppercase."""
        ...
    def zfill(self, width, /):
        """Pad a numeric string with zeros on the left, to fill a field of the given width."""
        ...

class TextIO(IO):
    """Typed approximation of the return of open() in text mode."""
    def __enter__(self): ...
    @property
    def buffer(self): ...
    @property
    def encoding(self): ...
    @property
    def errors(self): ...
    @property
    def line_buffering(self): ...
    @property
    def newlines(self): ...

def Tuple(*args, **kwargs):
    """Deprecated alias to builtins.tuple."""
    ...

def Type(*args, **kwargs):
    """Deprecated alias to builtins.type."""
    ...

def TypeAlias(*args, **kwds):
    """Special form for marking type aliases."""
    ...

class TypeAliasType:
    """Type alias."""
    def __getitem__(self, key, /):
        """Return self[key]."""
        ...
    def __iter__(self, /):
        """Implement iter(self)."""
        ...
    evaluate_value: object

def TypeForm(obj, /):
    """A special form representing the value that results from the evaluation
of a type expression."""
    ...

def TypeGuard(*args, **kwds):
    """Special typing construct for marking user-defined type predicate functions."""
    ...

def TypeIs(*args, **kwds):
    """Special typing construct for marking user-defined type predicate functions."""
    ...

class TypeVar:
    """Type variable."""
    evaluate_bound: object
    evaluate_constraints: object
    evaluate_default: object
    def has_default(self, /): ...

class TypeVarTuple:
    """Type variable tuple. A specialized form of type variable that enables
variadic generics."""
    def __iter__(self, /):
        """Implement iter(self)."""
        ...
    evaluate_default: object
    def has_default(self, /): ...

def TypedDict(typename, fields, /, *, total = ..., closed = ..., extra_items = ...):
    """A simple typed namespace. At runtime it is equivalent to a plain dict."""
    ...

class Union:
    """Represent a union type"""
    def __getitem__(self, key, /):
        """Return self[key]."""
        ...

def Unpack(*args, **kwds):
    """Type unpack operator."""
    ...

def ValuesView(*args, **kwargs):
    """Deprecated alias to collections.abc.ValuesView."""
    ...

def assert_never(arg, /):
    """Statically assert that a line of code is unreachable."""
    ...

def assert_type(val, typ, /):
    """Ask a static type checker to confirm that the value is of the given type."""
    ...

def cast(typ, val):
    """Cast a value to a type."""
    ...

def clear_overloads():
    """Clear all overloads in the registry."""
    ...

def dataclass_transform(*, eq_default = ..., order_default = ..., kw_only_default = ..., frozen_default = ..., field_specifiers = ..., **kwargs):
    """Decorator to mark an object as providing dataclass-like behavior."""
    ...

def disjoint_base(cls):
    """This decorator marks a class as a disjoint base."""
    ...

def evaluate_forward_ref(forward_ref, *, owner = ..., globals = ..., locals = ..., type_params = ..., format = ..., _recursive_guard = ...):
    """Evaluate a forward reference as a type hint."""
    ...

def final(f):
    """Decorator to indicate final methods and final classes."""
    ...

def get_args(tp):
    """Get type arguments with all substitutions performed."""
    ...

def get_origin(tp):
    """Get the unsubscripted version of a type."""
    ...

def get_overloads(func):
    """Return all defined overloads for *func* as a sequence."""
    ...

def get_protocol_members(tp, /):
    """Return the set of members defined in a Protocol."""
    ...

def get_type_hints(obj, globalns = ..., localns = ..., include_extras = ..., *, format = ...):
    """Return type hints for an object."""
    ...

def is_protocol(tp, /):
    """Return True if the given type is a Protocol."""
    ...

def is_typeddict(tp):
    """Check if an object is a TypedDict class."""
    ...

def no_type_check(arg):
    """Decorator to indicate that annotations are not type hints."""
    ...

def overload(func):
    """Decorator for overloaded functions/methods."""
    ...

def override(method, /):
    """Indicate that a method is intended to override a method in a base class."""
    ...

def reveal_type(obj, /):
    """Ask a static type checker to reveal the inferred type of an expression."""
    ...

def runtime_checkable(cls):
    """Mark a protocol class as a runtime protocol."""
    ...
