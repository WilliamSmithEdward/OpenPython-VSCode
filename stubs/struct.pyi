# Generated from CPython 3.14.10 (PSF License).
"""Functions to convert between Python values and C structs.
Python bytes objects are used to hold the data representing the C struct.
The format string (explained below) describes the layout of data
in the C struct."""

class Struct:
    """Struct(fmt) --> compiled struct object"""
    def __init__(self, /, *args, **kwargs):
        """Initialize self.  See help(type(self)) for accurate signature."""
        ...
    format: object
    def iter_unpack(self, buffer, /):
        """Return an iterator yielding tuples."""
        ...
    def pack(self, *args, **kwargs):
        """S.pack(v1, v2, ...) -> bytes"""
        ...
    def pack_into(self, *args, **kwargs):
        """S.pack_into(buffer, offset, v1, v2, ...)"""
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

def pack(*args, **kwargs):
    """pack(format, v1, v2, ...) -> bytes"""
    ...

def pack_into(*args, **kwargs):
    """pack_into(format, buffer, offset, v1, v2, ...)"""
    ...

def unpack(format, buffer, /):
    """Return a tuple containing values unpacked according to the format string."""
    ...

def unpack_from(format, /, buffer, offset = ...):
    """Return a tuple containing values unpacked according to the format string."""
    ...
