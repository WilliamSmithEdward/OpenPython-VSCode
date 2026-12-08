# Generated from CPython 3.14.10 (PSF License).
"""Create portable serialized representations of Python objects."""

ADDITEMS: bytes
APPEND: bytes
APPENDS: bytes
BINBYTES: bytes
BINBYTES8: bytes
BINFLOAT: bytes
BINGET: bytes
BININT: bytes
BININT1: bytes
BININT2: bytes
BINPERSID: bytes
BINPUT: bytes
BINSTRING: bytes
BINUNICODE: bytes
BINUNICODE8: bytes
BUILD: bytes
BYTEARRAY8: bytes
DEFAULT_PROTOCOL: int
DICT: bytes
DUP: bytes
EMPTY_DICT: bytes
EMPTY_LIST: bytes
EMPTY_SET: bytes
EMPTY_TUPLE: bytes
EXT1: bytes
EXT2: bytes
EXT4: bytes
FALSE: bytes
FLOAT: bytes
FRAME: bytes
FROZENSET: bytes
GET: bytes
GLOBAL: bytes
HIGHEST_PROTOCOL: int
INST: bytes
INT: bytes
LIST: bytes
LONG: bytes
LONG1: bytes
LONG4: bytes
LONG_BINGET: bytes
LONG_BINPUT: bytes
MARK: bytes
MEMOIZE: bytes
NEWFALSE: bytes
NEWOBJ: bytes
NEWOBJ_EX: bytes
NEWTRUE: bytes
NEXT_BUFFER: bytes
NONE: bytes
OBJ: bytes
PERSID: bytes
POP: bytes
POP_MARK: bytes
PROTO: bytes
PUT: bytes
class PickleBuffer:
    """Wrapper for potentially out-of-band buffers"""
    def raw(self, /):
        """Return a memoryview of the raw memory underlying this buffer.
Will raise BufferError is the buffer isn't contiguous."""
        ...
    def release(self, /):
        """Release the underlying buffer exposed by the PickleBuffer object."""
        ...

class PickleError(Exception):
    """Common base class for all non-exit exceptions."""
    ...

class Pickler:
    """This takes a binary file for writing a pickle data stream."""
    def __init__(self, /, *args, **kwargs):
        """Initialize self.  See help(type(self)) for accurate signature."""
        ...
    bin: object
    def clear_memo(self, /):
        """Clears the pickler's "memo"."""
        ...
    dispatch_table: object
    def dump(self, obj, /):
        """Write a pickled representation of the given object to the open file."""
        ...
    fast: object
    memo: object
    def persistent_id(self, obj, /): ...

class PicklingError(PickleError):
    """Common base class for all non-exit exceptions."""
    ...

READONLY_BUFFER: bytes
REDUCE: bytes
SETITEM: bytes
SETITEMS: bytes
SHORT_BINBYTES: bytes
SHORT_BINSTRING: bytes
SHORT_BINUNICODE: bytes
STACK_GLOBAL: bytes
STOP: bytes
STRING: bytes
TRUE: bytes
TUPLE: bytes
TUPLE1: bytes
TUPLE2: bytes
TUPLE3: bytes
UNICODE: bytes
class Unpickler:
    """This takes a binary file for reading a pickle data stream."""
    def __init__(self, /, *args, **kwargs):
        """Initialize self.  See help(type(self)) for accurate signature."""
        ...
    def find_class(self, module_name, global_name, /):
        """Return an object from a specified module."""
        ...
    def load(self, /):
        """Load a pickle."""
        ...
    memo: object
    def persistent_load(self, pid, /): ...

class UnpicklingError(PickleError):
    """Common base class for all non-exit exceptions."""
    ...

def dump(obj, file, protocol = ..., *, fix_imports = ..., buffer_callback = ...):
    """Write a pickled representation of obj to the open file object file."""
    ...

def dumps(obj, protocol = ..., *, fix_imports = ..., buffer_callback = ...):
    """Return the pickled representation of the object as a bytes object."""
    ...

def load(file, *, fix_imports = ..., encoding = ..., errors = ..., buffers = ...):
    """Read and return an object from the pickle data stored in a file."""
    ...

def loads(data, /, *, fix_imports = ..., encoding = ..., errors = ..., buffers = ...):
    """Read and return an object from the given pickle data."""
    ...
