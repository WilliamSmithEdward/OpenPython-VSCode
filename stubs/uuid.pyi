# Generated from CPython 3.14.10 (PSF License).
"""UUID objects (universally unique identifiers) according to RFC 4122/9562."""

class Enum:
    """Create a collection of name/value pairs."""
    name: object
    value: object

MAX: object
NAMESPACE_DNS: object
NAMESPACE_OID: object
NAMESPACE_URL: object
NAMESPACE_X500: object
NIL: object
RESERVED_FUTURE: str
RESERVED_MICROSOFT: str
RESERVED_NCS: str
RFC_4122: str
class SafeUUID(Enum):
    """An enumeration."""
    safe: object
    unknown: object
    unsafe: object

class UUID:
    """Instances of the UUID class represent UUIDs as specified in RFC 4122.
UUID objects are immutable, hashable, and usable as dictionary keys.
Converting a UUID to a string with str() yields something in the form
'12345678-1234-1234-1234-123456789abc'.  The UUID constructor accepts
five possible forms: a similar string of hexadecimal digits, or a tuple
of six..."""
    def __init__(self, hex = ..., bytes = ..., bytes_le = ..., fields = ..., int = ..., version = ..., *, is_safe = ...):
        """Create a UUID from either a string of 32 hexadecimal digits,
a 16-byte bytes object as the 'bytes' argument, a 16-byte bytes object
in little-endian order as the 'bytes_le' argument, a tuple of six
integers (32-bit time_low, 16-bit time_mid, 16-bit time_hi_version,
8-bit clock_seq_hi_variant, 8-bit clock_seq_low, 48-bit node) as
the 'fields' argument, or..."""
        ...
    @property
    def bytes(self): ...
    @property
    def bytes_le(self): ...
    @property
    def clock_seq(self): ...
    @property
    def clock_seq_hi_variant(self): ...
    @property
    def clock_seq_low(self): ...
    @property
    def fields(self): ...
    @property
    def hex(self): ...
    int: object
    is_safe: object
    @property
    def node(self): ...
    @property
    def time(self): ...
    @property
    def time_hi_version(self): ...
    @property
    def time_low(self): ...
    @property
    def time_mid(self): ...
    @property
    def urn(self): ...
    @property
    def variant(self): ...
    @property
    def version(self): ...

class bytes_:
    """bytes(iterable_of_ints) -> bytes
bytes(string, encoding[, errors]) -> bytes
bytes(bytes_or_buffer) -> immutable copy of bytes_or_buffer
bytes(int) -> bytes object of size given by the parameter initialized with null bytes
bytes() -> empty bytes object"""
    def __getitem__(self, key, /):
        """Return self[key]."""
        ...
    def __iter__(self, /):
        """Implement iter(self)."""
        ...
    def __len__(self, /):
        """Return len(self)."""
        ...
    def capitalize(self, /):
        """B.capitalize() -> copy of B"""
        ...
    def center(self, width, fillchar = ..., /):
        """Return a centered string of length width."""
        ...
    def count(self, *args, **kwargs):
        """Return the number of non-overlapping occurrences of subsection 'sub' in bytes B[start:end]."""
        ...
    def decode(self, /, encoding = ..., errors = ...):
        """Decode the bytes using the codec registered for encoding."""
        ...
    def endswith(self, *args, **kwargs):
        """Return True if the bytes ends with the specified suffix, False otherwise."""
        ...
    def expandtabs(self, /, tabsize = ...):
        """Return a copy where all tab characters are expanded using spaces."""
        ...
    def find(self, *args, **kwargs):
        """Return the lowest index in B where subsection 'sub' is found, such that 'sub' is contained within B[start,end]."""
        ...
    def fromhex(self, type, string, /):
        """Create a bytes object from a string of hexadecimal numbers."""
        ...
    def hex(self, *args, **kwargs):
        """Create a string of hexadecimal numbers from a bytes object."""
        ...
    def index(self, *args, **kwargs):
        """Return the lowest index in B where subsection 'sub' is found, such that 'sub' is contained within B[start,end]."""
        ...
    def isalnum(self, /):
        """B.isalnum() -> bool"""
        ...
    def isalpha(self, /):
        """B.isalpha() -> bool"""
        ...
    def isascii(self, /):
        """B.isascii() -> bool"""
        ...
    def isdigit(self, /):
        """B.isdigit() -> bool"""
        ...
    def islower(self, /):
        """B.islower() -> bool"""
        ...
    def isspace(self, /):
        """B.isspace() -> bool"""
        ...
    def istitle(self, /):
        """B.istitle() -> bool"""
        ...
    def isupper(self, /):
        """B.isupper() -> bool"""
        ...
    def join(self, iterable_of_bytes, /):
        """Concatenate any number of bytes objects."""
        ...
    def ljust(self, width, fillchar = ..., /):
        """Return a left-justified string of length width."""
        ...
    def lower(self, /):
        """B.lower() -> copy of B"""
        ...
    def lstrip(self, bytes = ..., /):
        """Strip leading bytes contained in the argument."""
        ...
    @staticmethod
    def maketrans(frm, to, /):
        """Return a translation table usable for the bytes or bytearray translate method."""
        ...
    def partition(self, sep, /):
        """Partition the bytes into three parts using the given separator."""
        ...
    def removeprefix(self, prefix, /):
        """Return a bytes object with the given prefix string removed if present."""
        ...
    def removesuffix(self, suffix, /):
        """Return a bytes object with the given suffix string removed if present."""
        ...
    def replace(self, old, new, count = ..., /):
        """Return a copy with all occurrences of substring old replaced by new."""
        ...
    def rfind(self, *args, **kwargs):
        """Return the highest index in B where subsection 'sub' is found, such that 'sub' is contained within B[start,end]."""
        ...
    def rindex(self, *args, **kwargs):
        """Return the highest index in B where subsection 'sub' is found, such that 'sub' is contained within B[start,end]."""
        ...
    def rjust(self, width, fillchar = ..., /):
        """Return a right-justified string of length width."""
        ...
    def rpartition(self, sep, /):
        """Partition the bytes into three parts using the given separator."""
        ...
    def rsplit(self, /, sep = ..., maxsplit = ...):
        """Return a list of the sections in the bytes, using sep as the delimiter."""
        ...
    def rstrip(self, bytes = ..., /):
        """Strip trailing bytes contained in the argument."""
        ...
    def split(self, /, sep = ..., maxsplit = ...):
        """Return a list of the sections in the bytes, using sep as the delimiter."""
        ...
    def splitlines(self, /, keepends = ...):
        """Return a list of the lines in the bytes, breaking at line boundaries."""
        ...
    def startswith(self, *args, **kwargs):
        """Return True if the bytes starts with the specified prefix, False otherwise."""
        ...
    def strip(self, bytes = ..., /):
        """Strip leading and trailing bytes contained in the argument."""
        ...
    def swapcase(self, /):
        """B.swapcase() -> copy of B"""
        ...
    def title(self, /):
        """B.title() -> copy of B"""
        ...
    def translate(self, table, /, delete = ...):
        """Return a copy with each character mapped by the given translation table."""
        ...
    def upper(self, /):
        """B.upper() -> copy of B"""
        ...
    def zfill(self, width, /):
        """Pad a numeric string with zeros on the left, to fill a field of the given width."""
        ...

def getnode():
    """Get the hardware address as a 48-bit positive integer."""
    ...

class int_:
    """int([x]) -> integer
int(x, base=10) -> integer"""
    def as_integer_ratio(self, /):
        """Return a pair of integers, whose ratio is equal to the original int."""
        ...
    def bit_count(self, /):
        """Number of ones in the binary representation of the absolute value of self."""
        ...
    def bit_length(self, /):
        """Number of bits necessary to represent self in binary."""
        ...
    def conjugate(self, /):
        """Returns self, the complex conjugate of any int."""
        ...
    denominator: object
    def from_bytes(self, type, /, bytes, byteorder = ..., *, signed = ...):
        """Return the integer represented by the given array of bytes."""
        ...
    imag: object
    def is_integer(self, /):
        """Returns True. Exists for duck type compatibility with float.is_integer."""
        ...
    numerator: object
    real: object
    def to_bytes(self, /, length = ..., byteorder = ..., *, signed = ...):
        """Return an array of bytes representing an integer."""
        ...

def main():
    """Run the uuid command line interface."""
    ...

def uuid1(node = ..., clock_seq = ...):
    """Generate a UUID from a host ID, sequence number, and the current time.
If 'node' is not given, getnode() is used to obtain the hardware
address.  If 'clock_seq' is given, it is used as the sequence number;
otherwise a random 14-bit sequence number is chosen."""
    ...

def uuid3(namespace, name):
    """Generate a UUID from the MD5 hash of a namespace UUID and a name."""
    ...

def uuid4():
    """Generate a random UUID."""
    ...

def uuid5(namespace, name):
    """Generate a UUID from the SHA-1 hash of a namespace UUID and a name."""
    ...

def uuid6(node = ..., clock_seq = ...):
    """Similar to :func:`uuid1` but where fields are ordered differently
for improved DB locality."""
    ...

def uuid7():
    """Generate a UUID from a Unix timestamp in milliseconds and random bits."""
    ...

def uuid8(a = ..., b = ..., c = ...):
    """Generate a UUID from three custom blocks."""
    ...
