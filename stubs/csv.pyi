# Generated from CPython 3.14.10 (PSF License).
"""CSV parsing and writing."""

class Dialect:
    """Describe a CSV dialect."""
    def __init__(self):
        """Initialize self.  See help(type(self)) for accurate signature."""
        ...
    delimiter: object
    doublequote: object
    escapechar: object
    lineterminator: object
    quotechar: object
    quoting: object
    skipinitialspace: object

class DictReader:
    def __init__(self, f, fieldnames = ..., restkey = ..., restval = ..., dialect = ..., *args, **kwds):
        """Initialize self.  See help(type(self)) for accurate signature."""
        ...
    def __iter__(self): ...
    def __next__(self): ...
    @property
    def fieldnames(self): ...

class DictWriter:
    def __init__(self, f, fieldnames, restval = ..., extrasaction = ..., dialect = ..., *args, **kwds):
        """Initialize self.  See help(type(self)) for accurate signature."""
        ...
    def writeheader(self): ...
    def writerow(self, rowdict): ...
    def writerows(self, rowdicts): ...

class Error(Exception):
    """Common base class for all non-exit exceptions."""
    ...

QUOTE_ALL: int
QUOTE_MINIMAL: int
QUOTE_NONE: int
QUOTE_NONNUMERIC: int
QUOTE_NOTNULL: int
QUOTE_STRINGS: int
class Sniffer:
    """"Sniffs" the format of a CSV file (i.e. delimiter, quotechar)
Returns a Dialect object."""
    def __init__(self):
        """Initialize self.  See help(type(self)) for accurate signature."""
        ...
    def has_header(self, sample): ...
    def sniff(self, sample, delimiters = ...):
        """Returns a dialect (or None) corresponding to the sample"""
        ...

class excel(Dialect):
    """Describe the usual properties of Excel-generated CSV files."""
    delimiter: str
    doublequote: bool
    lineterminator: str
    quotechar: str
    quoting: int
    skipinitialspace: bool

class excel_tab(excel):
    """Describe the usual properties of Excel-generated TAB-delimited files."""
    delimiter: str

def field_size_limit(*args, **kwargs):
    """Sets an upper limit on parsed fields."""
    ...

def get_dialect(name):
    """Return the dialect instance associated with name."""
    ...

def list_dialects():
    """Return a list of all known dialect names."""
    ...

def reader(iterable, /, dialect = ..., **fmtparams):
    """Return a reader object that will process lines from the given iterable."""
    ...

def register_dialect(name, /, dialect = ..., **fmtparams):
    """Create a mapping from a string name to a CVS dialect."""
    ...

class unix_dialect(Dialect):
    """Describe the usual properties of Unix-generated CSV files."""
    delimiter: str
    doublequote: bool
    lineterminator: str
    quotechar: str
    quoting: int
    skipinitialspace: bool

def unregister_dialect(name):
    """Delete the name/dialect mapping associated with a string name."""
    ...

def writer(fileobj, /, dialect = ..., **fmtparams):
    """Return a writer object that will write user data on the given file object."""
    ...
