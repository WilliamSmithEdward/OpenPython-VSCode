# Generated from CPython 3.14.10 (PSF License).

class catch_warnings:
    """A context manager that copies and restores the warnings filter upon
exiting the context."""
    def __enter__(self): ...
    def __exit__(self, *exc_info): ...
    def __init__(self, *, record = ..., module = ..., action = ..., category = ..., lineno = ..., append = ...):
        """Specify whether to record warnings and if an alternative module
should be used other than sys.modules['warnings']."""
        ...

class deprecated:
    """Indicate that a class, function or overload is deprecated."""
    def __call__(self, arg, /):
        """Call self as a function."""
        ...
    def __init__(self, message, /, *, category = ..., stacklevel = ...):
        """Initialize self.  See help(type(self)) for accurate signature."""
        ...

def filterwarnings(action, message = ..., category = ..., module = ..., lineno = ..., append = ...):
    """Insert an entry into the list of warnings filters (at the front)."""
    ...

def formatwarning(message, category, filename, lineno, line = ...):
    """Function to format a warning the standard way."""
    ...

def resetwarnings():
    """Clear the list of warning filters, so that no filters are active."""
    ...

def showwarning(message, category, filename, lineno, file = ..., line = ...):
    """Hook to write a warning to a file; replace if you like."""
    ...

def simplefilter(action, category = ..., lineno = ..., append = ...):
    """Insert a simple entry into the list of warnings filters (at the front)."""
    ...

def warn(message, category = ..., stacklevel = ..., source = ..., *, skip_file_prefixes = ...):
    """Issue a warning, or maybe ignore it or raise an exception."""
    ...

def warn_explicit(*args, **kwargs):
    """Issue a warning, or maybe ignore it or raise an exception."""
    ...
