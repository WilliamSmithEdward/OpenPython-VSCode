# Generated from CPython 3.14.10 (PSF License).
"""The io module provides the Python interfaces to stream handling. The
builtin open function is defined in this module."""

class BlockingIOError(OSError):
    """I/O operation would block."""
    ...

class BufferedIOBase(_BufferedIOBase, IOBase):
    """Base class for buffered IO objects."""
    ...

class BufferedRWPair(_BufferedIOBase):
    """A buffered reader and writer object together."""
    def __init__(self, /, *args, **kwargs):
        """Initialize self.  See help(type(self)) for accurate signature."""
        ...
    def close(self, /):
        """Flush and close the IO object."""
        ...
    closed: object
    def flush(self, /):
        """Flush write buffers, if applicable."""
        ...
    def isatty(self, /):
        """Return whether this is an 'interactive' stream."""
        ...
    def peek(self, *args, **kwargs): ...
    def read(self, *args, **kwargs):
        """Read and return up to n bytes."""
        ...
    def read1(self, *args, **kwargs):
        """Read and return up to size bytes, with at most one read() call to the underlying raw stream."""
        ...
    def readable(self, /):
        """Return whether object was opened for reading."""
        ...
    def readinto(self, *args, **kwargs): ...
    def readinto1(self, *args, **kwargs): ...
    def writable(self, /):
        """Return whether object was opened for writing."""
        ...
    def write(self, *args, **kwargs):
        """Write buffer b to the IO stream."""
        ...

class BufferedRandom(_BufferedIOBase):
    """A buffered interface to random access streams."""
    def __init__(self, /, *args, **kwargs):
        """Initialize self.  See help(type(self)) for accurate signature."""
        ...
    def __next__(self, /):
        """Implement next(self)."""
        ...
    def close(self, /):
        """Flush and close the IO object."""
        ...
    closed: object
    def detach(self, /):
        """Disconnect this buffer from its underlying raw stream and return it."""
        ...
    def fileno(self, /):
        """Return underlying file descriptor if one exists."""
        ...
    def flush(self, /):
        """Flush write buffers, if applicable."""
        ...
    def isatty(self, /):
        """Return whether this is an 'interactive' stream."""
        ...
    mode: object
    name: object
    def peek(self, size = ..., /): ...
    raw: object
    def read(self, size = ..., /):
        """Read and return up to n bytes."""
        ...
    def read1(self, size = ..., /):
        """Read and return up to size bytes, with at most one read() call to the underlying raw stream."""
        ...
    def readable(self, /):
        """Return whether object was opened for reading."""
        ...
    def readinto(self, buffer, /): ...
    def readinto1(self, buffer, /): ...
    def readline(self, size = ..., /):
        """Read and return a line from the stream."""
        ...
    def seek(self, target, whence = ..., /):
        """Change the stream position to the given byte offset."""
        ...
    def seekable(self, /):
        """Return whether object supports random access."""
        ...
    def tell(self, /):
        """Return current stream position."""
        ...
    def truncate(self, pos = ..., /):
        """Truncate file to size bytes."""
        ...
    def writable(self, /):
        """Return whether object was opened for writing."""
        ...
    def write(self, buffer, /):
        """Write buffer b to the IO stream."""
        ...

class BufferedReader(_BufferedIOBase):
    """Create a new buffered reader using the given readable raw IO object."""
    def __init__(self, /, *args, **kwargs):
        """Initialize self.  See help(type(self)) for accurate signature."""
        ...
    def __next__(self, /):
        """Implement next(self)."""
        ...
    def close(self, /):
        """Flush and close the IO object."""
        ...
    closed: object
    def detach(self, /):
        """Disconnect this buffer from its underlying raw stream and return it."""
        ...
    def fileno(self, /):
        """Return underlying file descriptor if one exists."""
        ...
    def flush(self, /):
        """Flush write buffers, if applicable."""
        ...
    def isatty(self, /):
        """Return whether this is an 'interactive' stream."""
        ...
    mode: object
    name: object
    def peek(self, size = ..., /): ...
    raw: object
    def read(self, size = ..., /):
        """Read and return up to n bytes."""
        ...
    def read1(self, size = ..., /):
        """Read and return up to size bytes, with at most one read() call to the underlying raw stream."""
        ...
    def readable(self, /):
        """Return whether object was opened for reading."""
        ...
    def readinto(self, buffer, /): ...
    def readinto1(self, buffer, /): ...
    def readline(self, size = ..., /):
        """Read and return a line from the stream."""
        ...
    def seek(self, target, whence = ..., /):
        """Change the stream position to the given byte offset."""
        ...
    def seekable(self, /):
        """Return whether object supports random access."""
        ...
    def tell(self, /):
        """Return current stream position."""
        ...
    def truncate(self, pos = ..., /):
        """Truncate file to size bytes."""
        ...

class BufferedWriter(_BufferedIOBase):
    """A buffer for a writeable sequential RawIO object."""
    def __init__(self, /, *args, **kwargs):
        """Initialize self.  See help(type(self)) for accurate signature."""
        ...
    def close(self, /):
        """Flush and close the IO object."""
        ...
    closed: object
    def detach(self, /):
        """Disconnect this buffer from its underlying raw stream and return it."""
        ...
    def fileno(self, /):
        """Return underlying file descriptor if one exists."""
        ...
    def flush(self, /):
        """Flush write buffers, if applicable."""
        ...
    def isatty(self, /):
        """Return whether this is an 'interactive' stream."""
        ...
    mode: object
    name: object
    raw: object
    def seek(self, target, whence = ..., /):
        """Change the stream position to the given byte offset."""
        ...
    def seekable(self, /):
        """Return whether object supports random access."""
        ...
    def tell(self, /):
        """Return current stream position."""
        ...
    def truncate(self, pos = ..., /):
        """Truncate file to size bytes."""
        ...
    def writable(self, /):
        """Return whether object was opened for writing."""
        ...
    def write(self, buffer, /):
        """Write buffer b to the IO stream."""
        ...

class BytesIO(_BufferedIOBase):
    """Buffered I/O implementation using an in-memory bytes buffer."""
    def __init__(self, /, *args, **kwargs):
        """Initialize self.  See help(type(self)) for accurate signature."""
        ...
    def __iter__(self, /):
        """Implement iter(self)."""
        ...
    def __next__(self, /):
        """Implement next(self)."""
        ...
    def close(self, /):
        """Disable all I/O operations."""
        ...
    closed: object
    def flush(self, /):
        """Does nothing."""
        ...
    def getbuffer(self, /):
        """Get a read-write view over the contents of the BytesIO object."""
        ...
    def getvalue(self, /):
        """Retrieve the entire contents of the BytesIO object."""
        ...
    def isatty(self, /):
        """Always returns False."""
        ...
    def read(self, size = ..., /):
        """Read at most size bytes, returned as a bytes object."""
        ...
    def read1(self, size = ..., /):
        """Read at most size bytes, returned as a bytes object."""
        ...
    def readable(self, /):
        """Returns True if the IO object can be read."""
        ...
    def readinto(self, buffer, /):
        """Read bytes into buffer."""
        ...
    def readline(self, size = ..., /):
        """Next line from the file, as a bytes object."""
        ...
    def readlines(self, size = ..., /):
        """List of bytes objects, each a line from the file."""
        ...
    def seek(self, pos, whence = ..., /):
        """Change stream position."""
        ...
    def seekable(self, /):
        """Returns True if the IO object can be seeked."""
        ...
    def tell(self, /):
        """Current file position, an integer."""
        ...
    def truncate(self, size = ..., /):
        """Truncate the file to at most size bytes."""
        ...
    def writable(self, /):
        """Returns True if the IO object can be written."""
        ...
    def write(self, b, /):
        """Write bytes to file."""
        ...
    def writelines(self, lines, /):
        """Write lines to the file."""
        ...

DEFAULT_BUFFER_SIZE: int
class FileIO(_RawIOBase):
    """Open a file."""
    def __init__(self, /, *args, **kwargs):
        """Initialize self.  See help(type(self)) for accurate signature."""
        ...
    def close(self, /):
        """Close the file."""
        ...
    closed: object
    closefd: object
    def fileno(self, /):
        """Return the underlying file descriptor (an integer)."""
        ...
    def isatty(self, /):
        """True if the file is connected to a TTY device."""
        ...
    mode: object
    def read(self, size = ..., /):
        """Read at most size bytes, returned as bytes."""
        ...
    def readable(self, /):
        """True if file was opened in a read mode."""
        ...
    def readall(self, /):
        """Read all data from the file, returned as bytes."""
        ...
    def readinto(self, buffer, /):
        """Same as RawIOBase.readinto()."""
        ...
    def seek(self, pos, whence = ..., /):
        """Move to new file position and return the file position."""
        ...
    def seekable(self, /):
        """True if file supports random-access."""
        ...
    def tell(self, /):
        """Current file position."""
        ...
    def truncate(self, size = ..., /):
        """Truncate the file to at most size bytes and return the truncated size."""
        ...
    def writable(self, /):
        """True if file was opened in a write mode."""
        ...
    def write(self, b, /):
        """Write buffer b to file, return number of bytes written."""
        ...

class IOBase(_IOBase):
    """The abstract base class for all I/O classes."""
    ...

class IncrementalNewlineDecoder:
    """Codec used when reading a file in universal newlines mode."""
    def __init__(self, /, *args, **kwargs):
        """Initialize self.  See help(type(self)) for accurate signature."""
        ...
    def decode(self, /, input, final = ...): ...
    def getstate(self, /): ...
    newlines: object
    def reset(self, /): ...
    def setstate(self, state, /): ...

class RawIOBase(_RawIOBase, IOBase):
    """Base class for raw binary I/O."""
    ...

class Reader:
    """Protocol for simple I/O reader instances."""
    def read(self, size = ..., /):
        """Read data from the input stream and return it."""
        ...

SEEK_CUR: int
SEEK_END: int
SEEK_SET: int
class StringIO(_TextIOBase):
    """Text I/O implementation using an in-memory buffer."""
    def __init__(self, /, *args, **kwargs):
        """Initialize self.  See help(type(self)) for accurate signature."""
        ...
    def __next__(self, /):
        """Implement next(self)."""
        ...
    def close(self, /):
        """Close the IO object."""
        ...
    closed: object
    def getvalue(self, /):
        """Retrieve the entire contents of the object."""
        ...
    line_buffering: object
    newlines: object
    def read(self, size = ..., /):
        """Read at most size characters, returned as a string."""
        ...
    def readable(self, /):
        """Returns True if the IO object can be read."""
        ...
    def readline(self, size = ..., /):
        """Read until newline or EOF."""
        ...
    def seek(self, pos, whence = ..., /):
        """Change stream position."""
        ...
    def seekable(self, /):
        """Returns True if the IO object can be seeked."""
        ...
    def tell(self, /):
        """Tell the current file position."""
        ...
    def truncate(self, pos = ..., /):
        """Truncate size to pos."""
        ...
    def writable(self, /):
        """Returns True if the IO object can be written."""
        ...
    def write(self, s, /):
        """Write string to file."""
        ...

class TextIOBase(_TextIOBase, IOBase):
    """Base class for text I/O."""
    ...

class TextIOWrapper(_TextIOBase):
    """Character and line based layer over a BufferedIOBase object, buffer."""
    def __init__(self, /, *args, **kwargs):
        """Initialize self.  See help(type(self)) for accurate signature."""
        ...
    def __next__(self, /):
        """Implement next(self)."""
        ...
    buffer: object
    def close(self, /):
        """Flush and close the IO object."""
        ...
    closed: object
    def detach(self, /):
        """Separate the underlying buffer from the TextIOBase and return it."""
        ...
    encoding: object
    errors: object
    def fileno(self, /):
        """Return underlying file descriptor if one exists."""
        ...
    def flush(self, /):
        """Flush write buffers, if applicable."""
        ...
    def isatty(self, /):
        """Return whether this is an 'interactive' stream."""
        ...
    line_buffering: object
    name: object
    newlines: object
    def read(self, size = ..., /):
        """Read at most size characters from stream."""
        ...
    def readable(self, /):
        """Return whether object was opened for reading."""
        ...
    def readline(self, size = ..., /):
        """Read until newline or EOF."""
        ...
    def reconfigure(self, /, *, encoding = ..., errors = ..., newline = ..., line_buffering = ..., write_through = ...):
        """Reconfigure the text stream with new parameters."""
        ...
    def seek(self, cookie, whence = ..., /):
        """Set the stream position, and return the new stream position."""
        ...
    def seekable(self, /):
        """Return whether object supports random access."""
        ...
    def tell(self, /):
        """Return the stream position as an opaque number."""
        ...
    def truncate(self, pos = ..., /):
        """Truncate file to size bytes."""
        ...
    def writable(self, /):
        """Return whether object was opened for writing."""
        ...
    def write(self, text, /):
        """Write string s to stream."""
        ...
    write_through: object

class UnsupportedOperation(OSError, ValueError):
    """Base class for I/O related errors."""
    ...

class Writer:
    """Protocol for simple I/O writer instances."""
    def write(self, data, /):
        """Write *data* to the output stream and return the number of items written."""
        ...

def open(file, mode = ..., buffering = ..., encoding = ..., errors = ..., newline = ..., closefd = ..., opener = ...):
    """Open file and return a stream.  Raise OSError upon failure."""
    ...

def open_code(path):
    """Opens the provided file with the intent to import the contents."""
    ...

def text_encoding(encoding, stacklevel = ..., /):
    """A helper function to choose the text encoding."""
    ...
