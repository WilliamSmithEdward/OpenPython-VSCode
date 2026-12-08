# Generated from CPython 3.15.2 (PSF License).
"""Thread module emulating a subset of Java's threading model."""

class Barrier:
    """Implements a Barrier."""
    def __init__(self, parties, action = ..., timeout = ...):
        """Create a barrier, initialised to 'parties' threads."""
        ...
    def abort(self):
        """Place the barrier into a 'broken' state."""
        ...
    @property
    def broken(self):
        """Return True if the barrier is in a broken state."""
        ...
    @property
    def n_waiting(self):
        """Return the number of threads currently waiting at the barrier."""
        ...
    @property
    def parties(self):
        """Return the number of threads required to trip the barrier."""
        ...
    def reset(self):
        """Reset the barrier to the initial state."""
        ...
    def wait(self, timeout = ...):
        """Wait for the barrier."""
        ...

class BoundedSemaphore(Semaphore):
    """Implements a bounded semaphore."""
    def __init__(self, value = ...):
        """Initialize self.  See help(type(self)) for accurate signature."""
        ...
    def release(self, n = ...):
        """Release a semaphore, incrementing the internal counter by one or more."""
        ...

class BrokenBarrierError(RuntimeError):
    """Unspecified run-time error."""
    ...

class Condition:
    """Class that implements a condition variable."""
    def __enter__(self): ...
    def __exit__(self, *args): ...
    def __init__(self, lock = ...):
        """Initialize self.  See help(type(self)) for accurate signature."""
        ...
    def notify(self, n = ...):
        """Wake up one or more threads waiting on this condition, if any."""
        ...
    def notifyAll(self):
        """Wake up all threads waiting on this condition."""
        ...
    def notify_all(self):
        """Wake up all threads waiting on this condition."""
        ...
    def wait(self, timeout = ...):
        """Wait until notified or until a timeout occurs."""
        ...
    def wait_for(self, predicate, timeout = ...):
        """Wait until a condition evaluates to True."""
        ...

class Event:
    """Class implementing event objects."""
    def __init__(self):
        """Initialize self.  See help(type(self)) for accurate signature."""
        ...
    def clear(self):
        """Reset the internal flag to false."""
        ...
    def isSet(self):
        """Return true if and only if the internal flag is true."""
        ...
    def is_set(self):
        """Return true if and only if the internal flag is true."""
        ...
    def set(self):
        """Set the internal flag to true."""
        ...
    def wait(self, timeout = ...):
        """Block until the internal flag is true."""
        ...

class ExceptHookArgs(tuple):
    """ExceptHookArgs"""
    exc_traceback: object
    exc_type: object
    exc_value: object
    n_fields: int
    n_sequence_fields: int
    n_unnamed_fields: int
    thread: object

class Lock:
    """A lock object is a synchronization primitive.  To create a lock,
call threading.Lock().  Methods are:"""
    def __enter__(self, /):
        """Lock the lock."""
        ...
    def __exit__(self, exc_type, exc_value, exc_tb, /):
        """Release the lock."""
        ...
    def acquire(self, /, blocking = ..., timeout = ...):
        """Lock the lock."""
        ...
    def acquire_lock(self, /, blocking = ..., timeout = ...):
        """An obsolete synonym of acquire()."""
        ...
    def locked(self, /):
        """Return whether the lock is in the locked state."""
        ...
    def locked_lock(self, /):
        """An obsolete synonym of locked()."""
        ...
    def release(self, /):
        """Release the lock."""
        ...
    def release_lock(self, /):
        """An obsolete synonym of release()."""
        ...

def RLock():
    """Factory function that returns a new reentrant lock."""
    ...

class Semaphore:
    """This class implements semaphore objects."""
    def __enter__(self, blocking = ..., timeout = ...):
        """Acquire a semaphore, decrementing the internal counter by one."""
        ...
    def __exit__(self, t, v, tb): ...
    def __init__(self, value = ...):
        """Initialize self.  See help(type(self)) for accurate signature."""
        ...
    def acquire(self, blocking = ..., timeout = ...):
        """Acquire a semaphore, decrementing the internal counter by one."""
        ...
    def release(self, n = ...):
        """Release a semaphore, incrementing the internal counter by one or more."""
        ...

TIMEOUT_MAX: float
class Thread:
    """A class that represents a thread of control."""
    def __init__(self, group = ..., target = ..., name = ..., args = ..., kwargs = ..., *, daemon = ..., context = ...):
        """This constructor should always be called with keyword arguments. Arguments are:"""
        ...
    @property
    def daemon(self):
        """A boolean value indicating whether this thread is a daemon thread."""
        ...
    def getName(self):
        """Return a string used for identification purposes only."""
        ...
    @property
    def ident(self):
        """Thread identifier of this thread or None if it has not been started."""
        ...
    def isDaemon(self):
        """Return whether this thread is a daemon."""
        ...
    def is_alive(self):
        """Return whether the thread is alive."""
        ...
    def join(self, timeout = ...):
        """Wait until the thread terminates."""
        ...
    @property
    def name(self):
        """A string used for identification purposes only."""
        ...
    @property
    def native_id(self):
        """Native integral thread ID of this thread, or None if it has not been started."""
        ...
    def run(self):
        """Method representing the thread's activity."""
        ...
    def setDaemon(self, daemonic):
        """Set whether this thread is a daemon."""
        ...
    def setName(self, name):
        """Set the name string for this thread."""
        ...
    def start(self):
        """Start the thread's activity."""
        ...

class ThreadError(Exception):
    """Unspecified run-time error."""
    ...

class Timer(Thread):
    """Call a function after a specified number of seconds:"""
    def __init__(self, interval, function, args = ..., kwargs = ...):
        """This constructor should always be called with keyword arguments. Arguments are:"""
        ...
    def cancel(self):
        """Stop the timer if it hasn't finished yet."""
        ...
    def run(self):
        """Method representing the thread's activity."""
        ...

def active_count():
    """Return the number of Thread objects currently alive."""
    ...

def concurrent_tee(iterable, n = ...):
    """Variant of itertools.tee() but with guaranteed threading semantics."""
    ...

def current_thread():
    """Return the current Thread object, corresponding to the caller's thread of control."""
    ...

def enumerate():
    """Return a list of all Thread objects currently alive."""
    ...

def excepthook(args, /):
    """Handle uncaught Thread.run() exception."""
    ...

def get_ident():
    """Return a non-zero integer that uniquely identifies the current thread
amongst other threads that exist simultaneously.
This may be used to identify per-thread resources.
Even though on some platforms threads identities may appear to be
allocated consecutive numbers starting at 1, this behavior should not
be relied upon, and the number should be seen purel..."""
    ...

def get_native_id():
    """Return a non-negative integer identifying the thread as reported
by the OS (kernel). This may be used to uniquely identify a
particular thread within a system."""
    ...

def getprofile():
    """Get the profiler function as set by threading.setprofile()."""
    ...

def gettrace():
    """Get the trace function as set by threading.settrace()."""
    ...

class local:
    """Thread-local data"""
    ...

def main_thread():
    """Return the main thread object."""
    ...

class serialize_iterator:
    """Wrap a non-concurrent iterator with a lock to enforce sequential access."""
    def __init__(self, iterable):
        """Initialize self.  See help(type(self)) for accurate signature."""
        ...
    def __iter__(self): ...
    def __next__(self): ...
    def close(self):
        """Call close() on a generator."""
        ...
    def send(self, value, /):
        """Send a value to a generator."""
        ...
    def throw(self, *args):
        """Call throw() on a generator."""
        ...

def setprofile(func):
    """Set a profile function for all threads started from the threading module."""
    ...

def setprofile_all_threads(func):
    """Set a profile function for all threads started from the threading module
and all Python threads that are currently executing."""
    ...

def settrace(func):
    """Set a trace function for all threads started from the threading module."""
    ...

def settrace_all_threads(func):
    """Set a trace function for all threads started from the threading module
and all Python threads that are currently executing."""
    ...

def stack_size(size = ..., /):
    """Return the thread stack size used when creating new threads.  The
optional size argument specifies the stack size (in bytes) to be used
for subsequently created threads, and must be 0 (use platform or
configured default) or a positive integer value of at least 32,768 (32k).
If changing the thread stack size is unsupported, a ThreadError
exception is raise..."""
    ...

def synchronized_iterator(func):
    """Wrap an iterator-returning callable to make its iterators thread-safe."""
    ...
