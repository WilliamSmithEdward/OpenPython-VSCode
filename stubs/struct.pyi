# Generated from CPython 3.15.2 (PSF License).
"""Functions to convert between Python values and C structs.
Python bytes objects are used to hold the data representing the C struct.
The format string (explained below) describes the layout of data
in the C struct."""

class Struct:
    """Create a compiled struct object."""
    def __init__(self, /, *args, **kwargs):
        """Initialize self.  See help(type(self)) for accurate signature."""
        ...
    format: object
    def iter_unpack(self, buffer, /):
        """Return an iterator yielding tuples."""
        ...
    def pack(self, /, *values):
        """Pack values and return the packed bytes."""
        ...
    def pack_into(self, buffer, offset, /, *values):
        """Pack values and write the packed bytes into the buffer."""
        ...
    size: object
    def unpack(self, buffer, /):
        """Return a tuple containing unpacked values."""
        ...
    def unpack_from(self, /, buffer, offset = ...):
        """Return a tuple containing unpacked values."""
        ...

def calcsize(format, /):
    """Return size in bytes of the struct described by the format string."""
    ...

class error(Exception):
    """Common base class for all non-exit exceptions."""
    ...

def iter_unpack(format, buffer, /):
    """Return an iterator yielding tuples unpacked from the given bytes."""
    ...

def pack(format, /, *values):
    """Pack values and return the packed bytes."""
    ...

def pack_into(format, buffer, offset, /, *values):
    """Pack values and write the packed bytes into the buffer."""
    ...

def unpack(format, buffer, /):
    """Return a tuple containing values unpacked according to the format string."""
    ...

def unpack_from(format, /, buffer, offset = ...):
    """Return a tuple containing values unpacked according to the format string."""
    ...
