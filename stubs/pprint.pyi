# Generated from CPython 3.15.2 (PSF License).
"""Support to pretty-print lists, tuples, & dictionaries recursively."""

class PrettyPrinter:
    def __init__(self, indent = ..., width = ..., depth = ..., stream = ..., *, compact = ..., expand = ..., sort_dicts = ..., underscore_numbers = ...):
        """Handle pretty printing operations onto a stream using a set of
configured parameters."""
        ...
    def format(self, object, context, maxlevels, level):
        """Format object for a specific context, returning a string
and flags indicating whether the representation is 'readable'
and whether the object represents a recursive construct."""
        ...
    def isreadable(self, object): ...
    def isrecursive(self, object): ...
    def pformat(self, object): ...
    def pprint(self, object): ...

def isreadable(object):
    """Determine if saferepr(object) is readable by eval()."""
    ...

def isrecursive(object):
    """Determine if object requires a recursive representation."""
    ...

def pformat(object, indent = ..., width = ..., depth = ..., *, compact = ..., expand = ..., sort_dicts = ..., underscore_numbers = ...):
    """Format a Python object into a pretty-printed representation."""
    ...

def pp(object, *args, sort_dicts = ..., **kwargs):
    """Pretty-print a Python object"""
    ...

def pprint(object, stream = ..., indent = ..., width = ..., depth = ..., *, compact = ..., expand = ..., sort_dicts = ..., underscore_numbers = ...):
    """Pretty-print a Python object to a stream [default is sys.stdout]."""
    ...

def saferepr(object):
    """Version of repr() which can handle recursive data structures."""
    ...
