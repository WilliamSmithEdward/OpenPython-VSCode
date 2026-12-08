# Generated from CPython 3.14.10 (PSF License).
"""Text wrapping and filling."""

class TextWrapper:
    """Object for wrapping/filling text.  The public interface consists of
the wrap() and fill() methods; the other methods are just there for
subclasses to override in order to tweak the default behaviour.
If you want to completely replace the main wrapping algorithm,
you'll probably have to override _wrap_chunks()."""
    def __init__(self, width = ..., initial_indent = ..., subsequent_indent = ..., expand_tabs = ..., replace_whitespace = ..., fix_sentence_endings = ..., break_long_words = ..., drop_whitespace = ..., break_on_hyphens = ..., tabsize = ..., *, max_lines = ..., placeholder = ...):
        """Initialize self.  See help(type(self)) for accurate signature."""
        ...
    def fill(self, text):
        """fill(text : string) -> string"""
        ...
    sentence_end_re: object
    unicode_whitespace_trans: dict
    wordsep_re: object
    wordsep_simple_re: object
    def wrap(self, text):
        """wrap(text : string) -> [string]"""
        ...

def dedent(text):
    """Remove any common leading whitespace from every line in `text`."""
    ...

def fill(text, width = ..., **kwargs):
    """Fill a single paragraph of text, returning a new string."""
    ...

def indent(text, prefix, predicate = ...):
    """Adds 'prefix' to the beginning of selected lines in 'text'."""
    ...

def shorten(text, width, **kwargs):
    """Collapse and truncate the given text to fit in the given width."""
    ...

def wrap(text, width = ..., **kwargs):
    """Wrap a single paragraph of text, returning a list of wrapped lines."""
    ...
