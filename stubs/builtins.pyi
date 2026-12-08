"""Python built-in functions, types, and exceptions."""

class object:
    """The base class of the class hierarchy."""
    def __init__(self) -> None: ...
    def __repr__(self) -> str: ...
    def __str__(self) -> str: ...
    def __eq__(self, value: object) -> bool: ...
    def __hash__(self) -> int: ...

class type:
    """Return the type of an object or create a new type."""
    __name__: str
    __qualname__: str
    __module__: str
    def __init__(self, o: object) -> None: ...

class int:
    """Convert a number or string to an integer, or return 0 if no arguments are given."""
    def bit_length(self) -> int:
        """Number of bits necessary to represent self in binary."""
        ...
    def bit_count(self) -> int:
        """Number of ones in the binary representation of the absolute value of self."""
        ...
    def to_bytes(self, length: int = 1, byteorder: str = 'big', *, signed: bool = False) -> bytes:
        """Return an array of bytes representing an integer."""
        ...
    @classmethod
    def from_bytes(cls, bytes: bytes, byteorder: str = 'big', *, signed: bool = False) -> int:
        """Return the integer represented by the given array of bytes."""
        ...

class float:
    """Convert a string or number to a floating-point number, if possible."""
    def is_integer(self) -> bool:
        """Return True if the float is an integer."""
        ...
    def hex(self) -> str:
        """Return a hexadecimal representation of a floating-point number."""
        ...

class bool(int):
    """Returns True when the argument x is true, False otherwise."""
    ...

class str:
    """Create a new string object from the given object."""
    def lower(self) -> str:
        """Return a copy of the string converted to lowercase."""
        ...
    def upper(self) -> str:
        """Return a copy of the string converted to uppercase."""
        ...
    def strip(self, chars: str | None = None) -> str:
        """Return a copy of the string with leading and trailing whitespace removed."""
        ...
    def lstrip(self, chars: str | None = None) -> str:
        """Return a copy of the string with leading whitespace removed."""
        ...
    def rstrip(self, chars: str | None = None) -> str:
        """Return a copy of the string with trailing whitespace removed."""
        ...
    def split(self, sep: str | None = None, maxsplit: int = -1) -> list[str]:
        """Return a list of the substrings in the string, using sep as the separator string."""
        ...
    def rsplit(self, sep: str | None = None, maxsplit: int = -1) -> list[str]:
        """Return a list of the substrings in the string, splitting from the right."""
        ...
    def splitlines(self, keepends: bool = False) -> list[str]:
        """Return a list of the lines in the string, breaking at line boundaries."""
        ...
    def join(self, iterable: object) -> str:
        """Concatenate any number of strings."""
        ...
    def replace(self, old: str, new: str, count: int = -1) -> str:
        """Return a copy with all occurrences of substring old replaced by new."""
        ...
    def find(self, sub: str, start: int = 0, end: int = ...) -> int:
        """Return the lowest index in S where substring sub is found, or -1."""
        ...
    def startswith(self, prefix: str | tuple[str, ...], start: int = 0, end: int = ...) -> bool:
        """Return True if S starts with the specified prefix, False otherwise."""
        ...
    def endswith(self, suffix: str | tuple[str, ...], start: int = 0, end: int = ...) -> bool:
        """Return True if S ends with the specified suffix, False otherwise."""
        ...
    def encode(self, encoding: str = 'utf-8', errors: str = 'strict') -> bytes:
        """Encode the string using the codec registered for encoding."""
        ...
    def format(self, *args: object, **kwargs: object) -> str:
        """Return a formatted version of S, using substitutions from args and kwargs."""
        ...

class bytes:
    """Immutable sequence of single bytes."""
    def decode(self, encoding: str = 'utf-8', errors: str = 'strict') -> str:
        """Decode the bytes using the codec registered for encoding."""
        ...
    def hex(self) -> str:
        """Create a string of hexadecimal numbers from a bytes object."""
        ...

class list[T]:
    """Built-in mutable sequence."""
    def append(self, object: T) -> None:
        """Append object to the end of the list."""
        ...
    def extend(self, iterable: object) -> None:
        """Extend list by appending elements from the iterable."""
        ...
    def insert(self, index: int, object: T) -> None:
        """Insert object before index."""
        ...
    def pop(self, index: int = -1) -> T:
        """Remove and return item at index (default last)."""
        ...
    def remove(self, value: T) -> None:
        """Remove first occurrence of value."""
        ...
    def clear(self) -> None:
        """Remove all items from list."""
        ...
    def copy(self) -> list[T]:
        """Return a shallow copy of the list."""
        ...
    def sort(self, *, key: object = None, reverse: bool = False) -> None:
        """Sort the list in ascending order and return None."""
        ...
    def reverse(self) -> None:
        """Reverse the elements of the list in place."""
        ...
    def count(self, value: T) -> int:
        """Return number of occurrences of value."""
        ...
    def index(self, value: T, start: int = 0, stop: int = ...) -> int:
        """Return first index of value."""
        ...

class tuple[T]:
    """Built-in immutable sequence."""
    def count(self, value: T) -> int:
        """Return number of occurrences of value."""
        ...
    def index(self, value: T, start: int = 0, stop: int = ...) -> int:
        """Return first index of value."""
        ...

class dict[K, V]:
    """Built-in mutable mapping."""
    def get(self, key: K, default: V | None = None) -> V | None:
        """Return the value for key if key is in the dictionary, else default."""
        ...
    def keys(self) -> list[K]:
        """Return a set-like object providing a view on D's keys."""
        ...
    def values(self) -> list[V]:
        """Return an object providing a view on D's values."""
        ...
    def items(self) -> list[tuple[K, V]]:
        """Return a set-like object providing a view on D's items."""
        ...
    def pop(self, key: K, default: V = ...) -> V:
        """Remove specified key and return the corresponding value."""
        ...
    def update(self, other: object = (), **kwargs: V) -> None:
        """Update D from dict/iterable."""
        ...
    def setdefault(self, key: K, default: V | None = None) -> V | None:
        """Insert key with a value of default if key is not in the dictionary."""
        ...
    def clear(self) -> None:
        """Remove all items from D."""
        ...
    def copy(self) -> dict[K, V]:
        """Return a shallow copy of D."""
        ...

class frozendict[K, V]:
    """Built-in immutable, hashable mapping (PEP 814)."""
    def get(self, key: K, default: V | None = None) -> V | None:
        """Return the value for key if key is in the frozendict, else default."""
        ...
    def keys(self) -> list[K]:
        """Return a set-like object providing a view on D's keys."""
        ...
    def values(self) -> list[V]:
        """Return an object providing a view on D's values."""
        ...
    def items(self) -> list[tuple[K, V]]:
        """Return a set-like object providing a view on D's items."""
        ...
    def copy(self) -> frozendict[K, V]:
        """Return a shallow copy of D."""
        ...
    @classmethod
    def fromkeys(cls, iterable: object, value: V | None = None) -> frozendict[K, V]:
        """Create a new frozendict with keys from iterable and values set to value."""
        ...

class set[T]:
    """Build an unordered collection of unique elements."""
    def add(self, element: T) -> None:
        """Add an element to a set."""
        ...
    def remove(self, element: T) -> None:
        """Remove an element from a set; it must be a member."""
        ...
    def discard(self, element: T) -> None:
        """Remove an element from a set if it is a member."""
        ...
    def union(self, *s: object) -> set[T]:
        """Return the union of sets as a new set."""
        ...
    def intersection(self, *s: object) -> set[T]:
        """Return the intersection of two sets as a new set."""
        ...
    def difference(self, *s: object) -> set[T]:
        """Return the difference of two or more sets as a new set."""
        ...
    def clear(self) -> None:
        """Remove all elements from this set."""
        ...

class BaseException:
    """Common base class for all exceptions."""
    args: tuple[object, ...]
    def __init__(self, *args: object) -> None: ...

class Exception(BaseException):
    """Common base class for all non-exit exceptions."""
    ...

class ValueError(Exception): ...
class TypeError(Exception): ...
class KeyError(Exception): ...
class IndexError(Exception): ...
class AttributeError(Exception): ...
class RuntimeError(Exception): ...
class NotImplementedError(RuntimeError): ...
class OSError(Exception): ...
class FileNotFoundError(OSError): ...
class ZeroDivisionError(Exception): ...
class StopIteration(Exception): ...

def print(*values: object, sep: str | None = ' ', end: str | None = '\n', file: object = None, flush: bool = False) -> None:
    """Prints the values to a stream, or to sys.stdout by default."""
    ...

def len(obj: object) -> int:
    """Return the number of items in a container."""
    ...

def range(start: int, stop: int = ..., step: int = 1) -> list[int]:
    """Return an object that produces a sequence of integers from start to stop by step."""
    ...

def enumerate(iterable: object, start: int = 0) -> list[tuple[int, object]]:
    """Return an enumerate object yielding pairs of (index, value)."""
    ...

def zip(*iterables: object, strict: bool = False) -> list[tuple[object, ...]]:
    """Iterate over several iterables in parallel, producing tuples with an item from each one."""
    ...

def isinstance(obj: object, class_or_tuple: object) -> bool:
    """Return whether an object is an instance of a class or of a subclass thereof."""
    ...

def issubclass(cls: type, class_or_tuple: object) -> bool:
    """Return whether 'cls' is derived from another class or is the same class."""
    ...

def hasattr(obj: object, name: str) -> bool:
    """Return whether the object has an attribute with the given name."""
    ...

def getattr(obj: object, name: str, default: object = ...) -> object:
    """Get a named attribute from an object."""
    ...

def setattr(obj: object, name: str, value: object) -> None:
    """Sets the named attribute on the given object to the specified value."""
    ...

def sorted(iterable: object, *, key: object = None, reverse: bool = False) -> list[object]:
    """Return a new list containing all items from the iterable in ascending order."""
    ...

def sum(iterable: object, start: int = 0) -> int:
    """Return the sum of a 'start' value plus an iterable of numbers."""
    ...

def min(*args: object, key: object = None, default: object = ...) -> object:
    """Return the smallest item in an iterable or the smallest of two or more arguments."""
    ...

def max(*args: object, key: object = None, default: object = ...) -> object:
    """Return the largest item in an iterable or the largest of two or more arguments."""
    ...

def abs(x: float) -> float:
    """Return the absolute value of the argument."""
    ...

def round(number: float, ndigits: int | None = None) -> float:
    """Round a number to a given precision in decimal digits."""
    ...

def any(iterable: object) -> bool:
    """Return True if bool(x) is True for any x in the iterable."""
    ...

def all(iterable: object) -> bool:
    """Return True if bool(x) is True for all values x in the iterable."""
    ...

def repr(obj: object) -> str:
    """Return the canonical string representation of the object."""
    ...

def id(obj: object) -> int:
    """Return the identity of an object."""
    ...

def hash(obj: object) -> int:
    """Return the hash value for the given object."""
    ...

def open(file: object, mode: str = 'r', buffering: int = -1, encoding: str | None = None) -> object:
    """Open file and return a corresponding file object."""
    ...

def input(prompt: object = '') -> str:
    """Read a string from standard input."""
    ...

def callable(obj: object) -> bool:
    """Return whether the object is callable."""
    ...

def dir(obj: object = ...) -> list[str]:
    """Return an alphabetized list of names comprising some of the attributes of the given object."""
    ...

def super(type: object = ..., obj: object = ...) -> object:
    """Return a proxy object that delegates method calls to a parent or sibling class."""
    ...
