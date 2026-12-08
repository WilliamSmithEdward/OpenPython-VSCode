# Generated from CPython 3.14.10 (PSF License).
"""Utilities for with-statement contexts.  See PEP 343."""

class AbstractAsyncContextManager(ABC):
    """An abstract base class for asynchronous context managers."""
    ...

class AbstractContextManager(ABC):
    """An abstract base class for context managers."""
    def __enter__(self):
        """Return `self` upon entering the runtime context."""
        ...
    def __exit__(self, exc_type, exc_value, traceback):
        """Raise any exception triggered within the runtime context."""
        ...

class AsyncExitStack(_BaseExitStack, AbstractAsyncContextManager):
    """Async context manager for dynamic management of a stack of exit
callbacks."""
    async def aclose(self):
        """Immediately unwind the context stack."""
        ...
    async def enter_async_context(self, cm):
        """Enters the supplied async context manager."""
        ...
    def push_async_callback(self, callback, /, *args, **kwds):
        """Registers an arbitrary coroutine function and arguments."""
        ...
    def push_async_exit(self, exit):
        """Registers a coroutine function with the standard __aexit__ method
signature."""
        ...

class ContextDecorator:
    """A base class or mixin that enables context managers to work as decorators."""
    def __call__(self, func):
        """Call self as a function."""
        ...

class ExitStack(_BaseExitStack, AbstractContextManager):
    """Context manager for dynamic management of a stack of exit callbacks."""
    def __enter__(self):
        """Return `self` upon entering the runtime context."""
        ...
    def __exit__(self, *exc_details):
        """Raise any exception triggered within the runtime context."""
        ...
    def close(self):
        """Immediately unwind the context stack."""
        ...

class aclosing(AbstractAsyncContextManager):
    """Async context manager for safely finalizing an asynchronously cleaned-up
resource such as an async generator, calling its ``aclose()`` method."""
    def __init__(self, thing):
        """Initialize self.  See help(type(self)) for accurate signature."""
        ...

def asynccontextmanager(func):
    """@asynccontextmanager decorator."""
    ...

class chdir(AbstractContextManager):
    """Non thread-safe context manager to change the current working directory."""
    def __enter__(self):
        """Return `self` upon entering the runtime context."""
        ...
    def __exit__(self, *excinfo):
        """Raise any exception triggered within the runtime context."""
        ...
    def __init__(self, path):
        """Initialize self.  See help(type(self)) for accurate signature."""
        ...

class closing(AbstractContextManager):
    """Context to automatically close something at the end of a block."""
    def __enter__(self):
        """Return `self` upon entering the runtime context."""
        ...
    def __exit__(self, *exc_info):
        """Raise any exception triggered within the runtime context."""
        ...
    def __init__(self, thing):
        """Initialize self.  See help(type(self)) for accurate signature."""
        ...

def contextmanager(func):
    """@contextmanager decorator."""
    ...

class nullcontext(AbstractContextManager, AbstractAsyncContextManager):
    """Context manager that does no additional processing."""
    def __enter__(self):
        """Return `self` upon entering the runtime context."""
        ...
    def __exit__(self, *excinfo):
        """Raise any exception triggered within the runtime context."""
        ...
    def __init__(self, enter_result = ...):
        """Initialize self.  See help(type(self)) for accurate signature."""
        ...

class redirect_stderr(_RedirectStream):
    """Context manager for temporarily redirecting stderr to another file."""
    ...

class redirect_stdout(_RedirectStream):
    """Context manager for temporarily redirecting stdout to another file."""
    ...

class suppress(AbstractContextManager):
    """Context manager to suppress specified exceptions"""
    def __enter__(self):
        """Return `self` upon entering the runtime context."""
        ...
    def __exit__(self, exctype, excinst, exctb):
        """Raise any exception triggered within the runtime context."""
        ...
    def __init__(self, *exceptions):
        """Initialize self.  See help(type(self)) for accurate signature."""
        ...
