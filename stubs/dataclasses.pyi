# Generated from CPython 3.14.10 (PSF License).

class Field:
    def __init__(self, default, default_factory, init, repr, hash, compare, metadata, kw_only, doc):
        """Initialize self.  See help(type(self)) for accurate signature."""
        ...
    compare: object
    default: object
    default_factory: object
    doc: object
    hash: object
    init: object
    kw_only: object
    metadata: object
    name: object
    repr: object
    type: object

class FrozenInstanceError(AttributeError):
    """Attribute not found."""
    ...

class InitVar:
    def __init__(self, type):
        """Initialize self.  See help(type(self)) for accurate signature."""
        ...
    type: object

KW_ONLY: object
MISSING: object
def asdict(obj, *, dict_factory = ...):
    """Return the fields of a dataclass instance as a new dictionary mapping
field names to field values."""
    ...

def astuple(obj, *, tuple_factory = ...):
    """Return the fields of a dataclass instance as a new tuple of field values."""
    ...

def dataclass(cls = ..., /, *, init = ..., repr = ..., eq = ..., order = ..., unsafe_hash = ..., frozen = ..., match_args = ..., kw_only = ..., slots = ..., weakref_slot = ...):
    """Add dunder methods based on the fields defined in the class."""
    ...

def field(*, default = ..., default_factory = ..., init = ..., repr = ..., hash = ..., compare = ..., metadata = ..., kw_only = ..., doc = ...):
    """Return an object to identify dataclass fields."""
    ...

def fields(class_or_instance):
    """Return a tuple describing the fields of this dataclass."""
    ...

def is_dataclass(obj):
    """Returns True if obj is a dataclass or an instance of a
dataclass."""
    ...

def make_dataclass(cls_name, fields, *, bases = ..., namespace = ..., init = ..., repr = ..., eq = ..., order = ..., unsafe_hash = ..., frozen = ..., match_args = ..., kw_only = ..., slots = ..., weakref_slot = ..., module = ..., decorator = ...):
    """Return a new dynamically created dataclass."""
    ...

def replace(obj, /, **changes):
    """Return a new object replacing specified fields with new values."""
    ...
