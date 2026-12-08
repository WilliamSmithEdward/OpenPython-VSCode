# Generated from CPython 3.14.10 (PSF License).
"""Abstract Base Classes (ABCs) according to PEP 3119."""

class ABC:
    """Helper class that provides a standard way to create an ABC using
inheritance."""
    ...

class ABCMeta(type):
    """Metaclass for defining Abstract Base Classes (ABCs)."""
    def register(cls, subclass):
        """Register a virtual subclass of an ABC."""
        ...

class abstractclassmethod(classmethod):
    """A decorator indicating abstract classmethods."""
    def __init__(self, callable):
        """Initialize self.  See help(type(self)) for accurate signature."""
        ...

def abstractmethod(funcobj):
    """A decorator indicating abstract methods."""
    ...

class abstractproperty(property):
    """A decorator indicating abstract properties."""
    ...

class abstractstaticmethod(staticmethod):
    """A decorator indicating abstract staticmethods."""
    def __init__(self, callable):
        """Initialize self.  See help(type(self)) for accurate signature."""
        ...

def get_cache_token():
    """Returns the current ABC cache token."""
    ...

def update_abstractmethods(cls):
    """Recalculate the set of abstract methods of an abstract class."""
    ...
