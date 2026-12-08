# Generated from CPython 3.15.2 (PSF License).
"""functools.py - Tools for working with functions and callable objects"""

Placeholder: object
WRAPPER_ASSIGNMENTS: tuple
WRAPPER_UPDATES: tuple
def cache(user_function, /):
    """Simple lightweight unbounded cache.  Sometimes called "memoize"."""
    ...

class cached_property:
    def __init__(self, func):
        """Initialize self.  See help(type(self)) for accurate signature."""
        ...

def cmp_to_key(mycmp):
    """Convert a cmp= function into a key= function."""
    ...

def lru_cache(maxsize = ..., typed = ...):
    """Least-recently-used cache decorator."""
    ...

class partial:
    """Create a new function with partial application of the given arguments
and keywords."""
    def __call__(self, /, *args, **kwargs):
        """Call self as a function."""
        ...
    args: object
    func: object
    keywords: object

class partialmethod:
    """Method descriptor with partial application of the given arguments
and keywords."""
    ...

def reduce(function, iterable, /, initial = ...):
    """Apply a function of two arguments cumulatively to the items of an iterable, from left to right."""
    ...

def singledispatch(func):
    """Single-dispatch generic function decorator."""
    ...

class singledispatchmethod:
    """Single-dispatch generic method descriptor."""
    def __init__(self, func):
        """Initialize self.  See help(type(self)) for accurate signature."""
        ...
    def register(self, cls, method = ...):
        """generic_method.register(cls, func) -> func"""
        ...

def total_ordering(cls):
    """Class decorator that fills in missing ordering methods"""
    ...

def update_wrapper(wrapper, wrapped, assigned = ..., updated = ...):
    """Update a wrapper function to look like the wrapped function"""
    ...

def wraps(wrapped, assigned = ..., updated = ...):
    """Decorator factory to apply update_wrapper() to a wrapper function"""
    ...
