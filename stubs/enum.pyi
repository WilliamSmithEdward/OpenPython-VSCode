# Generated from CPython 3.15.2 (PSF License).

CONFORM: object
CONTINUOUS: object
EJECT: object
class Enum:
    """Create a collection of name/value pairs."""
    name: object
    value: object

class EnumCheck(StrEnum):
    """various conditions to check an enumeration for"""
    CONTINUOUS: object
    NAMED_FLAGS: object
    UNIQUE: object

class EnumDict(dict):
    """Track enum member order and ensure member names are not reused."""
    def __init__(self, cls_name = ...):
        """Initialize self.  See help(type(self)) for accurate signature."""
        ...
    member_names: object
    def update(self, members, **more_members):
        """D.update([E, ]**F) -> None.  Update D from mapping/iterable E and F.
If E is present and has a .keys() method, then does:  for k in E.keys(): D[k] = E[k]
If E is present and lacks a .keys() method, then does:  for k, v in E: D[k] = v
In either case, this is followed by: for k in F:  D[k] = F[k]"""
        ...

class EnumMeta(type):
    """Metaclass for Enum"""
    def __call__(cls, value, names = ..., *values, module = ..., qualname = ..., type = ..., start = ..., boundary = ...):
        """Either returns an existing member, or creates a new enum class."""
        ...
    def __getitem__(cls, name):
        """Return the member matching `name`."""
        ...
    def __iter__(cls):
        """Return members in definition order."""
        ...
    def __len__(cls):
        """Return the number of members (no aliases)"""
        ...

class EnumType(type):
    """Metaclass for Enum"""
    def __call__(cls, value, names = ..., *values, module = ..., qualname = ..., type = ..., start = ..., boundary = ...):
        """Either returns an existing member, or creates a new enum class."""
        ...
    def __getitem__(cls, name):
        """Return the member matching `name`."""
        ...
    def __iter__(cls):
        """Return members in definition order."""
        ...
    def __len__(cls):
        """Return the number of members (no aliases)"""
        ...

class Flag(Enum):
    """Support for flags"""
    def __iter__(self):
        """Returns flags in definition order."""
        ...
    def __len__(self):
        """Return the number of members (no aliases)"""
        ...

class FlagBoundary(StrEnum):
    """control how out of range values are handled
"strict" -> error is raised             [default for Flag]
"conform" -> extra bits are discarded
"eject" -> lose flag status
"keep" -> keep flag status and all bits [default for IntFlag]"""
    CONFORM: object
    EJECT: object
    KEEP: object
    STRICT: object

class IntEnum(int, ReprEnum):
    """Enum where members are also (and must be) ints"""
    ...

class IntFlag(int, ReprEnum, Flag):
    """Support for integer-based Flags"""
    ...

KEEP: object
NAMED_FLAGS: object
class ReprEnum(Enum):
    """Only changes the repr(), leaving str() and format() to the mixed-in type."""
    ...

STRICT: object
class StrEnum(str, ReprEnum):
    """Enum where members are also (and must be) strings"""
    ...

UNIQUE: object
class auto:
    """Instances are replaced with an appropriate value in Enum class suites."""
    def __init__(self, value = ...):
        """Initialize self.  See help(type(self)) for accurate signature."""
        ...

def bin(num, max_bits = ...):
    """Like built-in bin(), except negative values are represented in
twos-complement, and the leading bit always indicates sign
(0=positive, 1=negative)."""
    ...

def global_enum(cls, update_str = ...):
    """decorator that makes the repr() of an enum member reference its module
instead of its class; also exports all members to the enum's module's
global namespace"""
    ...

def global_enum_repr(self):
    """use module.enum_name instead of class.enum_name"""
    ...

def global_flag_repr(self):
    """use module.flag_name instead of class.flag_name"""
    ...

def global_str(self):
    """use enum_name instead of class.enum_name"""
    ...

class member:
    """Forces item to become an Enum member during class creation."""
    def __init__(self, value):
        """Initialize self.  See help(type(self)) for accurate signature."""
        ...

class nonmember:
    """Protects item from becoming an Enum member during class creation."""
    def __init__(self, value):
        """Initialize self.  See help(type(self)) for accurate signature."""
        ...

def pickle_by_enum_name(self, proto): ...

def pickle_by_global_name(self, proto): ...

class property(DynamicClassAttribute):
    """This is a descriptor, used to define attributes that act differently
when accessed through an enum member and through an enum class.
Instance access is the same as property(), but access to an attribute
through the enum class will instead look in the class' _member_map_ for
a corresponding enum member."""
    member: object

def show_flag_values(value): ...

def unique(enumeration):
    """Class decorator for enumerations ensuring unique member values."""
    ...

class verify:
    """Check an enumeration for various constraints. (see EnumCheck)"""
    def __call__(self, enumeration):
        """Call self as a function."""
        ...
    def __init__(self, *checks):
        """Initialize self.  See help(type(self)) for accurate signature."""
        ...
