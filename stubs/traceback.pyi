# Generated from CPython 3.15.2 (PSF License).
"""Extract, format and print information about Python stack traces."""

class FrameSummary:
    """Information about a single frame from a traceback."""
    def __getitem__(self, pos): ...
    def __init__(self, filename, lineno, name, *, lookup_line = ..., locals = ..., line = ..., end_lineno = ..., colno = ..., end_colno = ..., **kwargs):
        """Construct a FrameSummary."""
        ...
    def __iter__(self): ...
    def __len__(self): ...
    colno: object
    end_colno: object
    end_lineno: object
    filename: object
    @property
    def line(self): ...
    lineno: object
    locals: object
    name: object

class StackSummary(list):
    """A list of FrameSummary objects, representing a stack of frames."""
    @classmethod
    def extract(self, klass, frame_gen, *, limit = ..., lookup_lines = ..., capture_locals = ...):
        """Create a StackSummary from a traceback or stack object."""
        ...
    def format(self, **kwargs):
        """Format the stack ready for printing."""
        ...
    def format_frame_summary(self, frame_summary, **kwargs):
        """Format the lines for a single FrameSummary."""
        ...
    @classmethod
    def from_list(self, klass, a_list):
        """Create a StackSummary object from a supplied list of
FrameSummary objects or old-style list of tuples."""
        ...

class TracebackException:
    """An exception ready for rendering."""
    def __init__(self, exc_type, exc_value, exc_traceback, *, limit = ..., lookup_lines = ..., capture_locals = ..., compact = ..., max_group_width = ..., max_group_depth = ..., save_exc_type = ..., _seen = ...):
        """Initialize self.  See help(type(self)) for accurate signature."""
        ...
    @property
    def exc_type(self): ...
    @property
    def exc_type_str(self): ...
    def format(self, *, chain = ..., _ctx = ..., **kwargs):
        """Format the exception."""
        ...
    def format_exception_only(self, *, show_group = ..., _depth = ..., **kwargs):
        """Format the exception part of the traceback."""
        ...
    @classmethod
    def from_exception(cls, exc, *args, **kwargs):
        """Create a TracebackException from an exception."""
        ...
    def print(self, *, file = ..., chain = ..., **kwargs):
        """Print the result of self.format(chain=chain) to 'file'."""
        ...

def clear_frames(tb):
    """Clear all references to local variables in the frames of a traceback."""
    ...

def extract_stack(f = ..., limit = ...):
    """Extract the raw traceback from the current stack frame."""
    ...

def extract_tb(tb, limit = ...):
    """Return a StackSummary object representing a list of
pre-processed entries from traceback."""
    ...

def format_exc(limit = ..., chain = ...):
    """Like print_exc() but return a string."""
    ...

def format_exception(exc, /, value = ..., tb = ..., limit = ..., chain = ..., **kwargs):
    """Format a stack trace and the exception information."""
    ...

def format_exception_only(exc, /, value = ..., *, show_group = ..., **kwargs):
    """Format the exception part of a traceback."""
    ...

def format_list(extracted_list):
    """Format a list of tuples or FrameSummary objects for printing."""
    ...

def format_stack(f = ..., limit = ...):
    """Shorthand for 'format_list(extract_stack(f, limit))'."""
    ...

def format_tb(tb, limit = ...):
    """A shorthand for 'format_list(extract_tb(tb, limit))'."""
    ...

def print_exc(limit = ..., file = ..., chain = ..., **kwargs):
    """Shorthand for 'print_exception(sys.exception(), limit=limit, file=file, chain=chain)'."""
    ...

def print_exception(exc, /, value = ..., tb = ..., limit = ..., file = ..., chain = ..., **kwargs):
    """Print exception up to 'limit' stack trace entries from 'tb' to 'file'."""
    ...

def print_last(limit = ..., file = ..., chain = ...):
    """This is a shorthand for 'print_exception(sys.last_exc, limit=limit, file=file, chain=chain)'."""
    ...

def print_list(extracted_list, file = ...):
    """Print the list of tuples as returned by extract_tb() or
extract_stack() as a formatted stack trace to the given file."""
    ...

def print_stack(f = ..., limit = ..., file = ...):
    """Print a stack trace from its invocation point."""
    ...

def print_tb(tb, limit = ..., file = ...):
    """Print up to 'limit' stack trace entries from the traceback 'tb'."""
    ...

def walk_stack(f):
    """Walk a stack yielding the frame and line number for each frame."""
    ...

def walk_tb(tb):
    """Walk a traceback yielding the frame and line number for each frame."""
    ...
