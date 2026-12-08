# Generated from CPython 3.14.10 (PSF License).
"""The sqlite3 extension module provides a DB-API 2.0 (PEP 249) compliant
interface to the SQLite library, and requires SQLite 3.15.2 or newer."""

class Binary:
    """Create a new memoryview object which references the given object."""
    def __enter__(self, /): ...
    def __exit__(self, /, *exc_info):
        """Release the underlying buffer exposed by the memoryview object."""
        ...
    def __getitem__(self, key, /):
        """Return self[key]."""
        ...
    def __iter__(self, /):
        """Implement iter(self)."""
        ...
    def __len__(self, /):
        """Return len(self)."""
        ...
    c_contiguous: object
    def cast(self, *args, **kwargs):
        """Cast a memoryview to a new format or shape."""
        ...
    contiguous: object
    def count(self, value, /):
        """Count the number of occurrences of a value."""
        ...
    f_contiguous: object
    format: object
    def hex(self, *args, **kwargs):
        """Return the data in the buffer as a str of hexadecimal numbers."""
        ...
    def index(self, value, start = ..., stop = ..., /):
        """Return the index of the first occurrence of a value."""
        ...
    itemsize: object
    nbytes: object
    ndim: object
    obj: object
    readonly: object
    def release(self, /):
        """Release the underlying buffer exposed by the memoryview object."""
        ...
    shape: object
    strides: object
    suboffsets: object
    def tobytes(self, /, order = ...):
        """Return the data in the buffer as a byte string."""
        ...
    def tolist(self, /):
        """Return the data in the buffer as a list of elements."""
        ...
    def toreadonly(self, /):
        """Return a readonly version of the memoryview."""
        ...

class Blob:
    def __enter__(self, /):
        """Blob context manager enter."""
        ...
    def __exit__(self, type, val, tb, /):
        """Blob context manager exit."""
        ...
    def __getitem__(self, key, /):
        """Return self[key]."""
        ...
    def __len__(self, /):
        """Return len(self)."""
        ...
    def close(self, /):
        """Close the blob."""
        ...
    def read(self, length = ..., /):
        """Read data at the current offset position."""
        ...
    def seek(self, offset, origin = ..., /):
        """Set the current access position to offset."""
        ...
    def tell(self, /):
        """Return the current access position for the blob."""
        ...
    def write(self, data, /):
        """Write data at the current offset."""
        ...

class Connection:
    """SQLite database connection object."""
    DataError: object
    DatabaseError: object
    Error: object
    IntegrityError: object
    InterfaceError: object
    InternalError: object
    NotSupportedError: object
    OperationalError: object
    ProgrammingError: object
    Warning: object
    def __call__(self, /, *args, **kwargs):
        """Call self as a function."""
        ...
    def __enter__(self, /):
        """Called when the connection is used as a context manager."""
        ...
    def __exit__(self, type, value, traceback, /):
        """Called when the connection is used as a context manager."""
        ...
    def __init__(self, /, *args, **kwargs):
        """Initialize self.  See help(type(self)) for accurate signature."""
        ...
    autocommit: object
    def backup(self, /, target, *, pages = ..., progress = ..., name = ..., sleep = ...):
        """Makes a backup of the database."""
        ...
    def blobopen(self, table, column, rowid, /, *, readonly = ..., name = ...):
        """Open and return a BLOB object."""
        ...
    def close(self, /):
        """Close the database connection."""
        ...
    def commit(self, /):
        """Commit any pending transaction to the database."""
        ...
    def create_aggregate(self, /, name, n_arg, aggregate_class):
        """Creates a new aggregate."""
        ...
    def create_collation(self, name, callback, /):
        """Creates a collation function."""
        ...
    def create_function(self, /, name, narg, func, *, deterministic = ...):
        """Creates a new function."""
        ...
    def create_window_function(self, name, num_params, aggregate_class, /):
        """Creates or redefines an aggregate window function. Non-standard."""
        ...
    def cursor(self, *args, **kwargs):
        """Return a cursor for the connection."""
        ...
    def deserialize(self, data, /, *, name = ...):
        """Load a serialized database."""
        ...
    def enable_load_extension(self, enable, /):
        """Enable dynamic loading of SQLite extension modules."""
        ...
    def execute(self, sql, parameters = ..., /):
        """Executes an SQL statement."""
        ...
    def executemany(self, sql, parameters, /):
        """Repeatedly executes an SQL statement."""
        ...
    def executescript(self, sql_script, /):
        """Executes multiple SQL statements at once."""
        ...
    def getconfig(self, op, /):
        """Query a boolean connection configuration option."""
        ...
    def getlimit(self, category, /):
        """Get connection run-time limits."""
        ...
    in_transaction: object
    def interrupt(self, /):
        """Abort any pending database operation."""
        ...
    isolation_level: object
    def iterdump(self, /, *, filter = ...):
        """Returns iterator to the dump of the database in an SQL text format."""
        ...
    def load_extension(self, name, /, *, entrypoint = ...):
        """Load SQLite extension module."""
        ...
    def rollback(self, /):
        """Roll back to the start of any pending transaction."""
        ...
    row_factory: object
    def serialize(self, /, *, name = ...):
        """Serialize a database into a byte string."""
        ...
    def set_authorizer(self, /, authorizer_callback):
        """Set authorizer callback."""
        ...
    def set_progress_handler(self, /, progress_handler, n):
        """Set progress handler callback."""
        ...
    def set_trace_callback(self, /, trace_callback):
        """Set a trace callback called for each SQL statement (passed as unicode)."""
        ...
    def setconfig(self, op, enable = ..., /):
        """Set a boolean connection configuration option."""
        ...
    def setlimit(self, category, limit, /):
        """Set connection run-time limits."""
        ...
    text_factory: object
    total_changes: object

class Cursor:
    """SQLite database cursor class."""
    def __init__(self, /, *args, **kwargs):
        """Initialize self.  See help(type(self)) for accurate signature."""
        ...
    def __iter__(self, /):
        """Implement iter(self)."""
        ...
    def __next__(self, /):
        """Implement next(self)."""
        ...
    arraysize: object
    def close(self, /):
        """Closes the cursor."""
        ...
    connection: object
    description: object
    def execute(self, sql, parameters = ..., /):
        """Executes an SQL statement."""
        ...
    def executemany(self, sql, seq_of_parameters, /):
        """Repeatedly executes an SQL statement."""
        ...
    def executescript(self, sql_script, /):
        """Executes multiple SQL statements at once."""
        ...
    def fetchall(self, /):
        """Fetches all rows from the resultset."""
        ...
    def fetchmany(self, /, size = ...):
        """Fetches several rows from the resultset."""
        ...
    def fetchone(self, /):
        """Fetches one row from the resultset."""
        ...
    lastrowid: object
    row_factory: object
    rowcount: object
    def setinputsizes(self, sizes, /):
        """Required by DB-API. Does nothing in sqlite3."""
        ...
    def setoutputsize(self, size, column = ..., /):
        """Required by DB-API. Does nothing in sqlite3."""
        ...

class DataError(DatabaseError):
    """Common base class for all non-exit exceptions."""
    ...

class DatabaseError(Error):
    """Common base class for all non-exit exceptions."""
    ...

class Date:
    """date(year, month, day) --> date object"""
    def ctime(self, /):
        """Return ctime() style string."""
        ...
    day: object
    def fromisocalendar(self, *args, **kwargs):
        """int, int, int -> Construct a date from the ISO year, week number and weekday."""
        ...
    def fromisoformat(self, type, object, /):
        """str -> Construct a date from a string in ISO 8601 format."""
        ...
    def fromordinal(self, *args, **kwargs):
        """int -> date corresponding to a proleptic Gregorian ordinal."""
        ...
    def fromtimestamp(self, type, timestamp, /):
        """Create a date from a POSIX timestamp."""
        ...
    def isocalendar(self, /):
        """Return a named tuple containing ISO year, week number, and weekday."""
        ...
    def isoformat(self, /):
        """Return string in ISO 8601 format, YYYY-MM-DD."""
        ...
    def isoweekday(self, /):
        """Return the day of the week represented by the date.
Monday == 1 ... Sunday == 7"""
        ...
    max: object
    min: object
    month: object
    def replace(self, *args, **kwargs):
        """Return date with new specified fields."""
        ...
    resolution: object
    def strftime(self, *args, **kwargs):
        """format -> strftime() style string."""
        ...
    def strptime(self, *args, **kwargs):
        """string, format -> new date parsed from a string (like time.strptime())."""
        ...
    def timetuple(self, /):
        """Return time tuple, compatible with time.localtime()."""
        ...
    def today(self, type, /):
        """Current date or datetime:  same as self.__class__.fromtimestamp(time.time())."""
        ...
    def toordinal(self, /):
        """Return proleptic Gregorian ordinal.  January 1 of year 1 is day 1."""
        ...
    def weekday(self, /):
        """Return the day of the week represented by the date.
Monday == 0 ... Sunday == 6"""
        ...
    year: object

def DateFromTicks(ticks): ...

class Error(Exception):
    """Common base class for all non-exit exceptions."""
    ...

class IntegrityError(DatabaseError):
    """Common base class for all non-exit exceptions."""
    ...

class InterfaceError(Error):
    """Common base class for all non-exit exceptions."""
    ...

class InternalError(DatabaseError):
    """Common base class for all non-exit exceptions."""
    ...

LEGACY_TRANSACTION_CONTROL: int
class NotSupportedError(DatabaseError):
    """Common base class for all non-exit exceptions."""
    ...

class OperationalError(DatabaseError):
    """Common base class for all non-exit exceptions."""
    ...

PARSE_COLNAMES: int
PARSE_DECLTYPES: int
class PrepareProtocol:
    """PEP 246 style object adaption protocol type."""
    def __init__(self, /, *args, **kwargs):
        """Initialize self.  See help(type(self)) for accurate signature."""
        ...

class ProgrammingError(DatabaseError):
    """Common base class for all non-exit exceptions."""
    ...

class Row:
    def __getitem__(self, key, /):
        """Return self[key]."""
        ...
    def __iter__(self, /):
        """Implement iter(self)."""
        ...
    def __len__(self, /):
        """Return len(self)."""
        ...
    def keys(self, /):
        """Returns the keys of the row."""
        ...

SQLITE_ABORT: int
SQLITE_ABORT_ROLLBACK: int
SQLITE_ALTER_TABLE: int
SQLITE_ANALYZE: int
SQLITE_ATTACH: int
SQLITE_AUTH: int
SQLITE_AUTH_USER: int
SQLITE_BUSY: int
SQLITE_BUSY_RECOVERY: int
SQLITE_BUSY_SNAPSHOT: int
SQLITE_BUSY_TIMEOUT: int
SQLITE_CANTOPEN: int
SQLITE_CANTOPEN_CONVPATH: int
SQLITE_CANTOPEN_DIRTYWAL: int
SQLITE_CANTOPEN_FULLPATH: int
SQLITE_CANTOPEN_ISDIR: int
SQLITE_CANTOPEN_NOTEMPDIR: int
SQLITE_CANTOPEN_SYMLINK: int
SQLITE_CONSTRAINT: int
SQLITE_CONSTRAINT_CHECK: int
SQLITE_CONSTRAINT_COMMITHOOK: int
SQLITE_CONSTRAINT_FOREIGNKEY: int
SQLITE_CONSTRAINT_FUNCTION: int
SQLITE_CONSTRAINT_NOTNULL: int
SQLITE_CONSTRAINT_PINNED: int
SQLITE_CONSTRAINT_PRIMARYKEY: int
SQLITE_CONSTRAINT_ROWID: int
SQLITE_CONSTRAINT_TRIGGER: int
SQLITE_CONSTRAINT_UNIQUE: int
SQLITE_CONSTRAINT_VTAB: int
SQLITE_CORRUPT: int
SQLITE_CORRUPT_INDEX: int
SQLITE_CORRUPT_SEQUENCE: int
SQLITE_CORRUPT_VTAB: int
SQLITE_CREATE_INDEX: int
SQLITE_CREATE_TABLE: int
SQLITE_CREATE_TEMP_INDEX: int
SQLITE_CREATE_TEMP_TABLE: int
SQLITE_CREATE_TEMP_TRIGGER: int
SQLITE_CREATE_TEMP_VIEW: int
SQLITE_CREATE_TRIGGER: int
SQLITE_CREATE_VIEW: int
SQLITE_CREATE_VTABLE: int
SQLITE_DBCONFIG_DEFENSIVE: int
SQLITE_DBCONFIG_DQS_DDL: int
SQLITE_DBCONFIG_DQS_DML: int
SQLITE_DBCONFIG_ENABLE_FKEY: int
SQLITE_DBCONFIG_ENABLE_FTS3_TOKENIZER: int
SQLITE_DBCONFIG_ENABLE_LOAD_EXTENSION: int
SQLITE_DBCONFIG_ENABLE_QPSG: int
SQLITE_DBCONFIG_ENABLE_TRIGGER: int
SQLITE_DBCONFIG_ENABLE_VIEW: int
SQLITE_DBCONFIG_LEGACY_ALTER_TABLE: int
SQLITE_DBCONFIG_LEGACY_FILE_FORMAT: int
SQLITE_DBCONFIG_NO_CKPT_ON_CLOSE: int
SQLITE_DBCONFIG_RESET_DATABASE: int
SQLITE_DBCONFIG_TRIGGER_EQP: int
SQLITE_DBCONFIG_TRUSTED_SCHEMA: int
SQLITE_DBCONFIG_WRITABLE_SCHEMA: int
SQLITE_DELETE: int
SQLITE_DENY: int
SQLITE_DETACH: int
SQLITE_DONE: int
SQLITE_DROP_INDEX: int
SQLITE_DROP_TABLE: int
SQLITE_DROP_TEMP_INDEX: int
SQLITE_DROP_TEMP_TABLE: int
SQLITE_DROP_TEMP_TRIGGER: int
SQLITE_DROP_TEMP_VIEW: int
SQLITE_DROP_TRIGGER: int
SQLITE_DROP_VIEW: int
SQLITE_DROP_VTABLE: int
SQLITE_EMPTY: int
SQLITE_ERROR: int
SQLITE_ERROR_MISSING_COLLSEQ: int
SQLITE_ERROR_RETRY: int
SQLITE_ERROR_SNAPSHOT: int
SQLITE_FORMAT: int
SQLITE_FULL: int
SQLITE_FUNCTION: int
SQLITE_IGNORE: int
SQLITE_INSERT: int
SQLITE_INTERNAL: int
SQLITE_INTERRUPT: int
SQLITE_IOERR: int
SQLITE_IOERR_ACCESS: int
SQLITE_IOERR_AUTH: int
SQLITE_IOERR_BEGIN_ATOMIC: int
SQLITE_IOERR_BLOCKED: int
SQLITE_IOERR_CHECKRESERVEDLOCK: int
SQLITE_IOERR_CLOSE: int
SQLITE_IOERR_COMMIT_ATOMIC: int
SQLITE_IOERR_CONVPATH: int
SQLITE_IOERR_CORRUPTFS: int
SQLITE_IOERR_DATA: int
SQLITE_IOERR_DELETE: int
SQLITE_IOERR_DELETE_NOENT: int
SQLITE_IOERR_DIR_CLOSE: int
SQLITE_IOERR_DIR_FSYNC: int
SQLITE_IOERR_FSTAT: int
SQLITE_IOERR_FSYNC: int
SQLITE_IOERR_GETTEMPPATH: int
SQLITE_IOERR_LOCK: int
SQLITE_IOERR_MMAP: int
SQLITE_IOERR_NOMEM: int
SQLITE_IOERR_RDLOCK: int
SQLITE_IOERR_READ: int
SQLITE_IOERR_ROLLBACK_ATOMIC: int
SQLITE_IOERR_SEEK: int
SQLITE_IOERR_SHMLOCK: int
SQLITE_IOERR_SHMMAP: int
SQLITE_IOERR_SHMOPEN: int
SQLITE_IOERR_SHMSIZE: int
SQLITE_IOERR_SHORT_READ: int
SQLITE_IOERR_TRUNCATE: int
SQLITE_IOERR_UNLOCK: int
SQLITE_IOERR_VNODE: int
SQLITE_IOERR_WRITE: int
SQLITE_LIMIT_ATTACHED: int
SQLITE_LIMIT_COLUMN: int
SQLITE_LIMIT_COMPOUND_SELECT: int
SQLITE_LIMIT_EXPR_DEPTH: int
SQLITE_LIMIT_FUNCTION_ARG: int
SQLITE_LIMIT_LENGTH: int
SQLITE_LIMIT_LIKE_PATTERN_LENGTH: int
SQLITE_LIMIT_SQL_LENGTH: int
SQLITE_LIMIT_TRIGGER_DEPTH: int
SQLITE_LIMIT_VARIABLE_NUMBER: int
SQLITE_LIMIT_VDBE_OP: int
SQLITE_LIMIT_WORKER_THREADS: int
SQLITE_LOCKED: int
SQLITE_LOCKED_SHAREDCACHE: int
SQLITE_LOCKED_VTAB: int
SQLITE_MISMATCH: int
SQLITE_MISUSE: int
SQLITE_NOLFS: int
SQLITE_NOMEM: int
SQLITE_NOTADB: int
SQLITE_NOTFOUND: int
SQLITE_NOTICE: int
SQLITE_NOTICE_RECOVER_ROLLBACK: int
SQLITE_NOTICE_RECOVER_WAL: int
SQLITE_OK: int
SQLITE_OK_LOAD_PERMANENTLY: int
SQLITE_OK_SYMLINK: int
SQLITE_PERM: int
SQLITE_PRAGMA: int
SQLITE_PROTOCOL: int
SQLITE_RANGE: int
SQLITE_READ: int
SQLITE_READONLY: int
SQLITE_READONLY_CANTINIT: int
SQLITE_READONLY_CANTLOCK: int
SQLITE_READONLY_DBMOVED: int
SQLITE_READONLY_DIRECTORY: int
SQLITE_READONLY_RECOVERY: int
SQLITE_READONLY_ROLLBACK: int
SQLITE_RECURSIVE: int
SQLITE_REINDEX: int
SQLITE_ROW: int
SQLITE_SAVEPOINT: int
SQLITE_SCHEMA: int
SQLITE_SELECT: int
SQLITE_TOOBIG: int
SQLITE_TRANSACTION: int
SQLITE_UPDATE: int
SQLITE_WARNING: int
SQLITE_WARNING_AUTOINDEX: int
class Time:
    """time([hour[, minute[, second[, microsecond[, tzinfo]]]]]) --> a time object"""
    def dst(self, /):
        """Return self.tzinfo.dst(self)."""
        ...
    fold: object
    def fromisoformat(self, type, object, /):
        """string -> time from a string in ISO 8601 format"""
        ...
    hour: object
    def isoformat(self, *args, **kwargs):
        """Return string in ISO 8601 format, [HH[:MM[:SS[.mmm[uuu]]]]][+HH:MM]."""
        ...
    max: object
    microsecond: object
    min: object
    minute: object
    def replace(self, *args, **kwargs):
        """Return time with new specified fields."""
        ...
    resolution: object
    second: object
    def strftime(self, *args, **kwargs):
        """format -> strftime() style string."""
        ...
    def strptime(self, *args, **kwargs):
        """string, format -> new time parsed from a string (like time.strptime())."""
        ...
    tzinfo: object
    def tzname(self, /):
        """Return self.tzinfo.tzname(self)."""
        ...
    def utcoffset(self, /):
        """Return self.tzinfo.utcoffset(self)."""
        ...

def TimeFromTicks(ticks): ...

class Timestamp(date):
    """datetime(year, month, day[, hour[, minute[, second[, microsecond[,tzinfo]]]]])"""
    def astimezone(self, *args, **kwargs):
        """tz -> convert to local time in new timezone tz"""
        ...
    def combine(self, *args, **kwargs):
        """date, time -> datetime with same date and time fields"""
        ...
    def ctime(self, /):
        """Return ctime() style string."""
        ...
    def date(self, /):
        """Return date object with same year, month and day."""
        ...
    def dst(self, /):
        """Return self.tzinfo.dst(self)."""
        ...
    fold: object
    def fromisoformat(self, type, object, /):
        """string -> datetime from a string in most ISO 8601 formats"""
        ...
    def fromtimestamp(self, *args, **kwargs):
        """timestamp[, tz] -> tz's local time from POSIX timestamp."""
        ...
    hour: object
    def isoformat(self, *args, **kwargs):
        """[sep] -> string in ISO 8601 format, YYYY-MM-DDT[HH[:MM[:SS[.mmm[uuu]]]]][+HH:MM].
sep is used to separate the year from the time, and defaults to 'T'.
The optional argument timespec specifies the number of additional terms
of the time to include. Valid options are 'auto', 'hours', 'minutes',
'seconds', 'milliseconds' and 'microseconds'."""
        ...
    max: object
    microsecond: object
    min: object
    minute: object
    def now(self, type, /, tz = ...):
        """Returns new datetime object representing current time local to tz."""
        ...
    def replace(self, *args, **kwargs):
        """Return datetime with new specified fields."""
        ...
    resolution: object
    second: object
    def strptime(self, *args, **kwargs):
        """string, format -> new datetime parsed from a string (like time.strptime())."""
        ...
    def time(self, /):
        """Return time object with same time but with tzinfo=None."""
        ...
    def timestamp(self, /):
        """Return POSIX timestamp as float."""
        ...
    def timetuple(self, /):
        """Return time tuple, compatible with time.localtime()."""
        ...
    def timetz(self, /):
        """Return time object with same time and tzinfo."""
        ...
    tzinfo: object
    def tzname(self, /):
        """Return self.tzinfo.tzname(self)."""
        ...
    def utcfromtimestamp(self, *args, **kwargs):
        """Construct a naive UTC datetime from a POSIX timestamp."""
        ...
    def utcnow(self, type, /):
        """Return a new datetime representing UTC day and time."""
        ...
    def utcoffset(self, /):
        """Return self.tzinfo.utcoffset(self)."""
        ...
    def utctimetuple(self, /):
        """Return UTC time tuple, compatible with time.localtime()."""
        ...

def TimestampFromTicks(ticks): ...

class Warning(Exception):
    """Common base class for all non-exit exceptions."""
    ...

def adapt(*args, **kwargs):
    """Adapt given object to given protocol."""
    ...

adapters: dict
apilevel: str
def complete_statement(statement):
    """Checks if a string contains a complete SQL statement."""
    ...

def connect(*args, **kwargs):
    """Open a connection to the SQLite database file 'database'."""
    ...

converters: dict
def enable_callback_tracebacks(enable, /):
    """Enable or disable callback functions throwing errors to stderr."""
    ...

paramstyle: str
def register_adapter(type, adapter, /):
    """Register a function to adapt Python objects to SQLite values."""
    ...

def register_converter(typename, converter, /):
    """Register a function to convert SQLite values to Python objects."""
    ...

sqlite_version: str
sqlite_version_info: tuple
threadsafety: int
