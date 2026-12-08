# Generated from CPython 3.14.10 (PSF License).
"""Generic (shallow and deep) copying operations."""

class Error(Exception):
    """Common base class for all non-exit exceptions."""
    ...

def copy(x):
    """Shallow copy operation on arbitrary Python objects."""
    ...

def deepcopy(x, memo = ..., _nil = ...):
    """Deep copy operation on arbitrary Python objects."""
    ...

def replace(obj, /, **changes):
    """Return a new object replacing specified fields with new values."""
    ...
