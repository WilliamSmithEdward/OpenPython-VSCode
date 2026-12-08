# Generated from CPython 3.14.10 (PSF License).
"""A multi-producer, multi-consumer queue."""

class Empty(Exception):
    """Exception raised by Queue.get(block=0)/get_nowait()."""
    ...

class Full(Exception):
    """Exception raised by Queue.put(block=0)/put_nowait()."""
    ...

class LifoQueue(Queue):
    """Variant of Queue that retrieves most recently added entries first."""
    ...

class PriorityQueue(Queue):
    """Variant of Queue that retrieves open entries in priority order (lowest first)."""
    ...

class Queue:
    """Create a queue object with a given maximum size."""
    def __init__(self, maxsize = ...):
        """Initialize self.  See help(type(self)) for accurate signature."""
        ...
    def empty(self):
        """Return True if the queue is empty, False otherwise (not reliable!)."""
        ...
    def full(self):
        """Return True if the queue is full, False otherwise (not reliable!)."""
        ...
    def get(self, block = ..., timeout = ...):
        """Remove and return an item from the queue."""
        ...
    def get_nowait(self):
        """Remove and return an item from the queue without blocking."""
        ...
    def join(self):
        """Blocks until all items in the Queue have been gotten and processed."""
        ...
    def put(self, item, block = ..., timeout = ...):
        """Put an item into the queue."""
        ...
    def put_nowait(self, item):
        """Put an item into the queue without blocking."""
        ...
    def qsize(self):
        """Return the approximate size of the queue (not reliable!)."""
        ...
    def shutdown(self, immediate = ...):
        """Shut-down the queue, making queue gets and puts raise ShutDown."""
        ...
    def task_done(self):
        """Indicate that a formerly enqueued task is complete."""
        ...

class ShutDown(Exception):
    """Raised when put/get with shut-down queue."""
    ...

class SimpleQueue:
    """Simple, unbounded, reentrant FIFO queue."""
    def empty(self, /):
        """Return True if the queue is empty, False otherwise (not reliable!)."""
        ...
    def get(self, /, block = ..., timeout = ...):
        """Remove and return an item from the queue."""
        ...
    def get_nowait(self, /):
        """Remove and return an item from the queue without blocking."""
        ...
    def put(self, /, item, block = ..., timeout = ...):
        """Put the item on the queue."""
        ...
    def put_nowait(self, /, item):
        """Put an item into the queue without blocking."""
        ...
    def qsize(self, /):
        """Return the approximate size of the queue (not reliable!)."""
        ...
