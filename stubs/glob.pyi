# Generated from CPython 3.14.10 (PSF License).
"""Filename globbing utility."""

def escape(pathname):
    """Escape all special characters."""
    ...

def glob(pathname, *, root_dir = ..., dir_fd = ..., recursive = ..., include_hidden = ...):
    """Return a list of paths matching a `pathname` pattern."""
    ...

def iglob(pathname, *, root_dir = ..., dir_fd = ..., recursive = ..., include_hidden = ...):
    """Return an iterator which yields the paths matching a `pathname` pattern."""
    ...

def translate(pat, *, recursive = ..., include_hidden = ..., seps = ...):
    """Translate a pathname with shell wildcards to a regular expression."""
    ...
