# Generated from CPython 3.14.10 (PSF License).
"""Object-oriented filesystem paths."""

class Path(PurePath):
    """PurePath subclass that can make system calls."""
    def absolute(self):
        """Return an absolute version of this path
No normalization or symlink resolution is performed."""
        ...
    def as_uri(self):
        """Return the path as a URI."""
        ...
    def chmod(self, mode, *, follow_symlinks = ...):
        """Change the permissions of the path, like os.chmod()."""
        ...
    def copy(self, target, **kwargs):
        """Recursively copy this file or directory tree to the given destination."""
        ...
    def copy_into(self, target_dir, **kwargs):
        """Copy this file or directory tree into the given existing directory."""
        ...
    @classmethod
    def cwd(cls):
        """Return a new path pointing to the current working directory."""
        ...
    def exists(self, *, follow_symlinks = ...):
        """Whether this path exists."""
        ...
    def expanduser(self):
        """Return a new path with expanded ~ and ~user constructs
(as returned by os.path.expanduser)"""
        ...
    @classmethod
    def from_uri(cls, uri):
        """Return a new path from the given 'file' URI."""
        ...
    def glob(self, pattern, *, case_sensitive = ..., recurse_symlinks = ...):
        """Iterate over this subtree and yield all existing files (of any
kind, including directories) matching the given relative pattern."""
        ...
    def group(self, *, follow_symlinks = ...):
        """Return the group name of the file gid."""
        ...
    def hardlink_to(self, target):
        """Make this path a hard link pointing to the same file as *target*."""
        ...
    @classmethod
    def home(cls):
        """Return a new path pointing to expanduser('~')."""
        ...
    @property
    def info(self):
        """A PathInfo object that exposes the file type and other file attributes
of this path."""
        ...
    def is_block_device(self):
        """Whether this path is a block device."""
        ...
    def is_char_device(self):
        """Whether this path is a character device."""
        ...
    def is_dir(self, *, follow_symlinks = ...):
        """Whether this path is a directory."""
        ...
    def is_fifo(self):
        """Whether this path is a FIFO."""
        ...
    def is_file(self, *, follow_symlinks = ...):
        """Whether this path is a regular file (also True for symlinks pointing
to regular files)."""
        ...
    def is_junction(self):
        """Whether this path is a junction."""
        ...
    def is_mount(self):
        """Check if this path is a mount point"""
        ...
    def is_socket(self):
        """Whether this path is a socket."""
        ...
    def is_symlink(self):
        """Whether this path is a symbolic link."""
        ...
    def iterdir(self):
        """Yield path objects of the directory contents."""
        ...
    def lchmod(self, mode):
        """Like chmod(), except if the path points to a symlink, the symlink's
permissions are changed, rather than its target's."""
        ...
    def lstat(self):
        """Like stat(), except if the path points to a symlink, the symlink's
status information is returned, rather than its target's."""
        ...
    def mkdir(self, mode = ..., parents = ..., exist_ok = ...):
        """Create a new directory at this given path."""
        ...
    def move(self, target):
        """Recursively move this file or directory tree to the given destination."""
        ...
    def move_into(self, target_dir):
        """Move this file or directory tree into the given existing directory."""
        ...
    def open(self, mode = ..., buffering = ..., encoding = ..., errors = ..., newline = ...):
        """Open the file pointed to by this path and return a file object, as
the built-in open() function does."""
        ...
    def owner(self, *, follow_symlinks = ...):
        """Return the login name of the file owner."""
        ...
    def read_bytes(self):
        """Open the file in bytes mode, read it, and close the file."""
        ...
    def read_text(self, encoding = ..., errors = ..., newline = ...):
        """Open the file in text mode, read it, and close the file."""
        ...
    def readlink(self):
        """Return the path to which the symbolic link points."""
        ...
    def rename(self, target):
        """Rename this path to the target path."""
        ...
    def replace(self, target):
        """Rename this path to the target path, overwriting if that path exists."""
        ...
    def resolve(self, strict = ...):
        """Make the path absolute, resolving all symlinks on the way and also
normalizing it."""
        ...
    def rglob(self, pattern, *, case_sensitive = ..., recurse_symlinks = ...):
        """Recursively yield all existing files (of any kind, including
directories) matching the given relative pattern, anywhere in
this subtree."""
        ...
    def rmdir(self):
        """Remove this directory.  The directory must be empty."""
        ...
    def samefile(self, other_path):
        """Return whether other_path is the same or not as this file
(as returned by os.path.samefile())."""
        ...
    def stat(self, *, follow_symlinks = ...):
        """Return the result of the stat() system call on this path, like
os.stat() does."""
        ...
    def symlink_to(self, target, target_is_directory = ...):
        """Make this path a symlink pointing to the target path.
Note the order of arguments (link, target) is the reverse of os.symlink."""
        ...
    def touch(self, mode = ..., exist_ok = ...):
        """Create this file with the given access mode, if it doesn't exist."""
        ...
    def unlink(self, missing_ok = ...):
        """Remove this file or link.
If the path is a directory, use rmdir() instead."""
        ...
    def walk(self, top_down = ..., on_error = ..., follow_symlinks = ...):
        """Walk the directory tree from this directory, similar to os.walk()."""
        ...
    def write_bytes(self, data):
        """Open the file in bytes mode, write to it, and close the file."""
        ...
    def write_text(self, data, encoding = ..., errors = ..., newline = ...):
        """Open the file in text mode, write to it, and close the file."""
        ...

class PosixPath(Path, PurePosixPath):
    """Path subclass for non-Windows systems."""
    ...

class PurePath:
    """Base class for manipulating paths without I/O."""
    def __init__(self, *args):
        """Initialize self.  See help(type(self)) for accurate signature."""
        ...
    @property
    def anchor(self):
        """The concatenation of the drive and root, or ''."""
        ...
    def as_posix(self):
        """Return the string representation of the path with forward (/)
slashes."""
        ...
    def as_uri(self):
        """Return the path as a URI."""
        ...
    @property
    def drive(self):
        """The drive prefix (letter or UNC path), if any."""
        ...
    def full_match(self, pattern, *, case_sensitive = ...):
        """Return True if this path matches the given glob-style pattern. The
pattern is matched against the entire path."""
        ...
    def is_absolute(self):
        """True if the path is absolute (has both a root and, if applicable,
a drive)."""
        ...
    def is_relative_to(self, other):
        """Return True if the path is relative to another path or False."""
        ...
    def is_reserved(self):
        """Return True if the path contains one of the special names reserved
by the system, if any."""
        ...
    def joinpath(self, *pathsegments):
        """Combine this path with one or several arguments, and return a
new path representing either a subpath (if all arguments are relative
paths) or a totally different path (if one of the arguments is
anchored)."""
        ...
    def match(self, path_pattern, *, case_sensitive = ...):
        """Return True if this path matches the given pattern. If the pattern is
relative, matching is done from the right; otherwise, the entire path
is matched. The recursive wildcard '**' is *not* supported by this
method."""
        ...
    @property
    def name(self):
        """The final path component, if any."""
        ...
    @property
    def parent(self):
        """The logical parent of the path."""
        ...
    @property
    def parents(self):
        """A sequence of this path's logical parents."""
        ...
    parser: object
    @property
    def parts(self):
        """An object providing sequence-like access to the
components in the filesystem path."""
        ...
    def relative_to(self, other, *, walk_up = ...):
        """Return the relative path to another path identified by the passed
arguments.  If the operation is not possible (because this is not
related to the other path), raise ValueError."""
        ...
    @property
    def root(self):
        """The root of the path, if any."""
        ...
    @property
    def stem(self):
        """The final path component, minus its last suffix."""
        ...
    @property
    def suffix(self):
        """The final component's last suffix, if any."""
        ...
    @property
    def suffixes(self):
        """A list of the final component's suffixes, if any."""
        ...
    def with_name(self, name):
        """Return a new path with the file name changed."""
        ...
    def with_segments(self, *pathsegments):
        """Construct a new path object from any number of path-like objects.
Subclasses may override this method to customize how new path objects
are created from methods like `iterdir()`."""
        ...
    def with_stem(self, stem):
        """Return a new path with the stem changed."""
        ...
    def with_suffix(self, suffix):
        """Return a new path with the file suffix changed.  If the path
has no suffix, add given suffix.  If the given suffix is an empty
string, remove the suffix from the path."""
        ...

class PurePosixPath(PurePath):
    """PurePath subclass for non-Windows systems."""
    parser: object

class PureWindowsPath(PurePath):
    """PurePath subclass for Windows systems."""
    parser: object

class UnsupportedOperation(NotImplementedError):
    """An exception that is raised when an unsupported operation is attempted."""
    ...

class WindowsPath(Path, PureWindowsPath):
    """Path subclass for Windows systems."""
    ...
