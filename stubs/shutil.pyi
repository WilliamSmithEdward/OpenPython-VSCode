# Generated from CPython 3.14.10 (PSF License).
"""Utility functions for copying and archiving files and directory trees."""

class Error(OSError):
    """Base class for I/O related errors."""
    ...

class SameFileError(Error):
    """Raised when source and destination are the same file."""
    ...

class SpecialFileError(OSError):
    """Raised when trying to do a kind of operation (e.g. copying) which is
not supported on a special file (e.g. a named pipe)"""
    ...

def chown(path, user = ..., group = ..., *, dir_fd = ..., follow_symlinks = ...):
    """Change owner user and group of the given path."""
    ...

def copy(src, dst, *, follow_symlinks = ...):
    """Copy data and mode bits ("cp src dst"). Return the file's destination."""
    ...

def copy2(src, dst, *, follow_symlinks = ...):
    """Copy data and metadata. Return the file's destination."""
    ...

def copyfile(src, dst, *, follow_symlinks = ...):
    """Copy data from src to dst in the most efficient way possible."""
    ...

def copyfileobj(fsrc, fdst, length = ...):
    """copy data from file-like object fsrc to file-like object fdst"""
    ...

def copymode(src, dst, *, follow_symlinks = ...):
    """Copy mode bits from src to dst."""
    ...

def copystat(src, dst, *, follow_symlinks = ...):
    """Copy file metadata"""
    ...

def copytree(src, dst, symlinks = ..., ignore = ..., copy_function = ..., ignore_dangling_symlinks = ..., dirs_exist_ok = ...):
    """Recursively copy a directory tree and return the destination directory."""
    ...

def disk_usage(path):
    """Return disk usage statistics about the given path."""
    ...

def get_archive_formats():
    """Returns a list of supported formats for archiving and unarchiving."""
    ...

def get_terminal_size(fallback = ...):
    """Get the size of the terminal window."""
    ...

def get_unpack_formats():
    """Returns a list of supported formats for unpacking."""
    ...

def ignore_patterns(*patterns):
    """Function that can be used as copytree() ignore parameter."""
    ...

def make_archive(base_name, format, root_dir = ..., base_dir = ..., verbose = ..., dry_run = ..., owner = ..., group = ..., logger = ...):
    """Create an archive file (eg. zip or tar)."""
    ...

def move(src, dst, copy_function = ...):
    """Recursively move a file or directory to another location. This is
similar to the Unix "mv" command. Return the file or directory's
destination."""
    ...

def register_archive_format(name, function, extra_args = ..., description = ...):
    """Registers an archive format."""
    ...

def register_unpack_format(name, extensions, function, extra_args = ..., description = ...):
    """Registers an unpack format."""
    ...

def rmtree(path, ignore_errors = ..., onerror = ..., *, onexc = ..., dir_fd = ..., _onexc_kwargs = ...):
    """Recursively delete a directory tree."""
    ...

def unpack_archive(filename, extract_dir = ..., format = ..., *, filter = ...):
    """Unpack an archive."""
    ...

def unregister_archive_format(name): ...

def unregister_unpack_format(name):
    """Removes the pack format from the registry."""
    ...

def which(cmd, mode = ..., path = ...):
    """Given a command, mode, and a PATH string, return the path which
conforms to the given mode on the PATH, or None if there is no such
file."""
    ...
