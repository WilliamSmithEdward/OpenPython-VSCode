# Generated from CPython 3.15.2 (PSF License).
"""A collection of string constants."""

class Formatter:
    """See PEP 3101 for details and purpose of this class."""
    def check_unused_args(self, used_args, args, kwargs): ...
    def convert_field(self, value, conversion): ...
    def format(self, format_string, /, *args, **kwargs): ...
    def format_field(self, value, format_spec): ...
    def get_field(self, field_name, args, kwargs):
        """Find the object referenced by a given field name."""
        ...
    def get_value(self, key, args, kwargs): ...
    def parse(self, format_string):
        """Return an iterable that contains tuples of the form
(literal_text, field_name, format_spec, conversion)."""
        ...
    def vformat(self, format_string, args, kwargs): ...

class Template:
    """A string class for supporting $-substitutions."""
    def __init__(self, template):
        """Initialize self.  See help(type(self)) for accurate signature."""
        ...
    braceidpattern: object
    delimiter: str
    flags: object
    def get_identifiers(self): ...
    idpattern: str
    def is_valid(self): ...
    pattern: object
    def safe_substitute(self, mapping = ..., /, **kws): ...
    def substitute(self, mapping = ..., /, **kws): ...

ascii_letters: str
ascii_lowercase: str
ascii_uppercase: str
def capwords(s, sep = ...):
    """capwords(s [,sep]) -> string"""
    ...

digits: str
hexdigits: str
octdigits: str
printable: str
punctuation: str
whitespace: str
