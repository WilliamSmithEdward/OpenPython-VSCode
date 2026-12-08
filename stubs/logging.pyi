# Generated from CPython 3.14.10 (PSF License).
"""Logging package for Python. Based on PEP 282 and comments thereto in
comp.lang.python."""

BASIC_FORMAT: str
class BufferingFormatter:
    """A formatter suitable for formatting a number of records."""
    def __init__(self, linefmt = ...):
        """Optionally specify a formatter which will be used to format each
individual record."""
        ...
    def format(self, records):
        """Format the specified records and return the result as a string."""
        ...
    def formatFooter(self, records):
        """Return the footer string for the specified records."""
        ...
    def formatHeader(self, records):
        """Return the header string for the specified records."""
        ...

CRITICAL: int
DEBUG: int
ERROR: int
FATAL: int
class FileHandler(StreamHandler):
    """A handler class which writes formatted logging records to disk files."""
    def __init__(self, filename, mode = ..., encoding = ..., delay = ..., errors = ...):
        """Open the specified file and use it as the stream for logging."""
        ...
    def close(self):
        """Closes the stream."""
        ...
    def emit(self, record):
        """Emit a record."""
        ...

class Filter:
    """Filter instances are used to perform arbitrary filtering of LogRecords."""
    def __init__(self, name = ...):
        """Initialize a filter."""
        ...
    def filter(self, record):
        """Determine if the specified record is to be logged."""
        ...

class Formatter:
    """Formatter instances are used to convert a LogRecord to text."""
    def __init__(self, fmt = ..., datefmt = ..., style = ..., validate = ..., *, defaults = ...):
        """Initialize the formatter with specified format strings."""
        ...
    def converter(self, *args, **kwargs):
        """localtime([seconds]) -> (tm_year,tm_mon,tm_mday,tm_hour,tm_min,
                          tm_sec,tm_wday,tm_yday,tm_isdst)"""
        ...
    default_msec_format: str
    default_time_format: str
    def format(self, record):
        """Format the specified record as text."""
        ...
    def formatException(self, ei):
        """Format and return the specified exception information as a string."""
        ...
    def formatMessage(self, record): ...
    def formatStack(self, stack_info):
        """This method is provided as an extension point for specialized
formatting of stack information."""
        ...
    def formatTime(self, record, datefmt = ...):
        """Return the creation time of the specified LogRecord as formatted text."""
        ...
    def usesTime(self):
        """Check if the format uses the creation time of the record."""
        ...

class Handler(Filterer):
    """Handler instances dispatch logging events to specific destinations."""
    def __init__(self, level = ...):
        """Initializes the instance - basically setting the formatter to None
and the filter list to empty."""
        ...
    def acquire(self):
        """Acquire the I/O thread lock."""
        ...
    def close(self):
        """Tidy up any resources used by the handler."""
        ...
    def createLock(self):
        """Acquire a thread lock for serializing access to the underlying I/O."""
        ...
    def emit(self, record):
        """Do whatever it takes to actually log the specified logging record."""
        ...
    def flush(self):
        """Ensure all logging output has been flushed."""
        ...
    def format(self, record):
        """Format the specified record."""
        ...
    def get_name(self): ...
    def handle(self, record):
        """Conditionally emit the specified logging record."""
        ...
    def handleError(self, record):
        """Handle errors which occur during an emit() call."""
        ...
    @property
    def name(self): ...
    def release(self):
        """Release the I/O thread lock."""
        ...
    def setFormatter(self, fmt):
        """Set the formatter for this handler."""
        ...
    def setLevel(self, level):
        """Set the logging level of this handler.  level must be an int or a str."""
        ...
    def set_name(self, name): ...

INFO: int
class LogRecord:
    """A LogRecord instance represents an event being logged."""
    def __init__(self, name, level, pathname, lineno, msg, args, exc_info, func = ..., sinfo = ..., **kwargs):
        """Initialize a logging record with interesting information."""
        ...
    def getMessage(self):
        """Return the message for this LogRecord."""
        ...

class Logger(Filterer):
    """Instances of the Logger class represent a single logging channel. A
"logging channel" indicates an area of an application. Exactly how an
"area" is defined is up to the application developer. Since an
application can have any number of areas, logging channels are identified
by a unique string. Application areas can be nested (e.g. an area
of "input proces..."""
    def __init__(self, name, level = ...):
        """Initialize the logger with a name and an optional level."""
        ...
    def addHandler(self, hdlr):
        """Add the specified handler to this logger."""
        ...
    def callHandlers(self, record):
        """Pass a record to all relevant handlers."""
        ...
    def critical(self, msg, *args, **kwargs):
        """Log 'msg % args' with severity 'CRITICAL'."""
        ...
    def debug(self, msg, *args, **kwargs):
        """Log 'msg % args' with severity 'DEBUG'."""
        ...
    def error(self, msg, *args, **kwargs):
        """Log 'msg % args' with severity 'ERROR'."""
        ...
    def exception(self, msg, *args, exc_info = ..., **kwargs):
        """Convenience method for logging an ERROR with exception information."""
        ...
    def fatal(self, msg, *args, **kwargs):
        """Don't use this method, use critical() instead."""
        ...
    def findCaller(self, stack_info = ..., stacklevel = ...):
        """Find the stack frame of the caller so that we can note the source
file name, line number and function name."""
        ...
    def getChild(self, suffix):
        """Get a logger which is a descendant to this one."""
        ...
    def getChildren(self): ...
    def getEffectiveLevel(self):
        """Get the effective level for this logger."""
        ...
    def handle(self, record):
        """Call the handlers for the specified record."""
        ...
    def hasHandlers(self):
        """See if this logger has any handlers configured."""
        ...
    def info(self, msg, *args, **kwargs):
        """Log 'msg % args' with severity 'INFO'."""
        ...
    def isEnabledFor(self, level):
        """Is this logger enabled for level 'level'?"""
        ...
    def log(self, level, msg, *args, **kwargs):
        """Log 'msg % args' with the integer severity 'level'."""
        ...
    def makeRecord(self, name, level, fn, lno, msg, args, exc_info, func = ..., extra = ..., sinfo = ...):
        """A factory method which can be overridden in subclasses to create
specialized LogRecords."""
        ...
    manager: object
    def removeHandler(self, hdlr):
        """Remove the specified handler from this logger."""
        ...
    root: object
    def setLevel(self, level):
        """Set the logging level of this logger.  level must be an int or a str."""
        ...
    def warn(self, msg, *args, **kwargs): ...
    def warning(self, msg, *args, **kwargs):
        """Log 'msg % args' with severity 'WARNING'."""
        ...

class LoggerAdapter:
    """An adapter for loggers which makes it easier to specify contextual
information in logging output."""
    def __init__(self, logger, extra = ..., merge_extra = ...):
        """Initialize the adapter with a logger and an optional dict-like object
which provides contextual information. This constructor signature
allows easy stacking of LoggerAdapters, if so desired."""
        ...
    def critical(self, msg, *args, **kwargs):
        """Delegate a critical call to the underlying logger."""
        ...
    def debug(self, msg, *args, **kwargs):
        """Delegate a debug call to the underlying logger."""
        ...
    def error(self, msg, *args, **kwargs):
        """Delegate an error call to the underlying logger."""
        ...
    def exception(self, msg, *args, exc_info = ..., **kwargs):
        """Delegate an exception call to the underlying logger."""
        ...
    def getEffectiveLevel(self):
        """Get the effective level for the underlying logger."""
        ...
    def hasHandlers(self):
        """See if the underlying logger has any handlers."""
        ...
    def info(self, msg, *args, **kwargs):
        """Delegate an info call to the underlying logger."""
        ...
    def isEnabledFor(self, level):
        """Is this logger enabled for level 'level'?"""
        ...
    def log(self, level, msg, *args, **kwargs):
        """Delegate a log call to the underlying logger, after adding
contextual information from this adapter instance."""
        ...
    @property
    def manager(self): ...
    @property
    def name(self): ...
    def process(self, msg, kwargs):
        """Process the logging message and keyword arguments passed in to
a logging call to insert contextual information. You can either
manipulate the message itself, the keyword args or both. Return
the message and kwargs modified (or not) to suit your needs."""
        ...
    def setLevel(self, level):
        """Set the specified level on the underlying logger."""
        ...
    def warn(self, msg, *args, **kwargs): ...
    def warning(self, msg, *args, **kwargs):
        """Delegate a warning call to the underlying logger."""
        ...

NOTSET: int
class NullHandler(Handler):
    """This handler does nothing. It's intended to be used to avoid the
"No handlers could be found for logger XXX" one-off warning. This is
important for library code, which may contain code to log events. If a user
of the library does not configure logging, the one-off warning might be
produced; to avoid this, the library developer simply needs to instantiate..."""
    def createLock(self):
        """Acquire a thread lock for serializing access to the underlying I/O."""
        ...
    def emit(self, record):
        """Stub."""
        ...
    def handle(self, record):
        """Stub."""
        ...

class StreamHandler(Handler):
    """A handler class which writes logging records, appropriately formatted,
to a stream. Note that this class does not close the stream, as
sys.stdout or sys.stderr may be used."""
    def __init__(self, stream = ...):
        """Initialize the handler."""
        ...
    def emit(self, record):
        """Emit a record."""
        ...
    def flush(self):
        """Flushes the stream."""
        ...
    def setStream(self, stream):
        """Sets the StreamHandler's stream to the specified value,
if it is different."""
        ...
    terminator: str

WARN: int
WARNING: int
def addLevelName(level, levelName):
    """Associate 'levelName' with 'level'."""
    ...

def basicConfig(**kwargs):
    """Do basic configuration for the logging system."""
    ...

def captureWarnings(capture):
    """If capture is true, redirect all warnings to the logging package.
If capture is False, ensure that warnings are not redirected to logging
but to their original destinations."""
    ...

def critical(msg, *args, **kwargs):
    """Log a message with severity 'CRITICAL' on the root logger. If the logger
has no handlers, call basicConfig() to add a console handler with a
pre-defined format."""
    ...

def debug(msg, *args, **kwargs):
    """Log a message with severity 'DEBUG' on the root logger. If the logger has
no handlers, call basicConfig() to add a console handler with a pre-defined
format."""
    ...

def disable(level = ...):
    """Disable all logging calls of severity 'level' and below."""
    ...

def error(msg, *args, **kwargs):
    """Log a message with severity 'ERROR' on the root logger. If the logger has
no handlers, call basicConfig() to add a console handler with a pre-defined
format."""
    ...

def exception(msg, *args, exc_info = ..., **kwargs):
    """Log a message with severity 'ERROR' on the root logger, with exception
information. If the logger has no handlers, basicConfig() is called to add
a console handler with a pre-defined format."""
    ...

def fatal(msg, *args, **kwargs):
    """Don't use this function, use critical() instead."""
    ...

def getHandlerByName(name):
    """Get a handler with the specified *name*, or None if there isn't one with
that name."""
    ...

def getHandlerNames():
    """Return all known handler names as an immutable set."""
    ...

def getLevelName(level):
    """Return the textual or numeric representation of logging level 'level'."""
    ...

def getLevelNamesMapping(): ...

def getLogRecordFactory():
    """Return the factory to be used when instantiating a log record."""
    ...

def getLogger(name = ...):
    """Return a logger with the specified name, creating it if necessary."""
    ...

def getLoggerClass():
    """Return the class to be used when instantiating a logger."""
    ...

def info(msg, *args, **kwargs):
    """Log a message with severity 'INFO' on the root logger. If the logger has
no handlers, call basicConfig() to add a console handler with a pre-defined
format."""
    ...

lastResort: object
def log(level, msg, *args, **kwargs):
    """Log 'msg % args' with the integer severity 'level' on the root logger. If
the logger has no handlers, call basicConfig() to add a console handler
with a pre-defined format."""
    ...

def makeLogRecord(dict):
    """Make a LogRecord whose attributes are defined by the specified dictionary,
This function is useful for converting a logging event received over
a socket connection (which is sent as a dictionary) into a LogRecord
instance."""
    ...

raiseExceptions: bool
def setLogRecordFactory(factory):
    """Set the factory to be used when instantiating a log record."""
    ...

def setLoggerClass(klass):
    """Set the class to be used when instantiating a logger. The class should
define __init__() such that only a name argument is required, and the
__init__() should call Logger.__init__()"""
    ...

def shutdown(handlerList = ...):
    """Perform any cleanup actions in the logging system (e.g. flushing
buffers)."""
    ...

def warn(msg, *args, **kwargs): ...

def warning(msg, *args, **kwargs):
    """Log a message with severity 'WARNING' on the root logger. If the logger has
no handlers, call basicConfig() to add a console handler with a pre-defined
format."""
    ...
