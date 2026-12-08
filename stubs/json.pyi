# Generated from CPython 3.15.2 (PSF License).
"""JSON (JavaScript Object Notation) <https://json.org> is a subset of
JavaScript syntax (ECMA-262 3rd edition) used as a lightweight data
interchange format."""

class JSONDecodeError(ValueError):
    """Subclass of ValueError with the following additional properties:"""
    def __init__(self, msg, doc, pos):
        """Initialize self.  See help(type(self)) for accurate signature."""
        ...

class JSONDecoder:
    """Simple JSON <https://json.org> decoder"""
    def __init__(self, *, object_hook = ..., parse_float = ..., parse_int = ..., parse_constant = ..., strict = ..., object_pairs_hook = ..., array_hook = ...):
        """``object_hook``, if specified, will be called with the result
of every JSON object decoded and its return value will be used in
place of the given ``dict``.  This can be used to provide custom
deserializations (e.g. to support JSON-RPC class hinting)."""
        ...
    def decode(self, s, _w = ...):
        """Return the Python representation of ``s`` (a ``str`` instance
containing a JSON document)."""
        ...
    def raw_decode(self, s, idx = ...):
        """Decode a JSON document from ``s`` (a ``str`` beginning with
a JSON document) and return a 2-tuple of the Python
representation and the index in ``s`` where the document ended."""
        ...

class JSONEncoder:
    """Extensible JSON <https://json.org> encoder for Python data structures."""
    def __init__(self, *, skipkeys = ..., ensure_ascii = ..., check_circular = ..., allow_nan = ..., sort_keys = ..., indent = ..., separators = ..., default = ...):
        """Constructor for JSONEncoder, with sensible defaults."""
        ...
    def default(self, o):
        """Implement this method in a subclass such that it returns
a serializable object for ``o``, or calls the base implementation
(to raise a ``TypeError``)."""
        ...
    def encode(self, o):
        """Return a JSON string representation of a Python data structure."""
        ...
    item_separator: str
    def iterencode(self, o, _one_shot = ...):
        """Encode the given object and yield each string
representation as available."""
        ...
    key_separator: str

def dump(obj, fp, *, skipkeys = ..., ensure_ascii = ..., check_circular = ..., allow_nan = ..., cls = ..., indent = ..., separators = ..., default = ..., sort_keys = ..., **kw):
    """Serialize ``obj`` as a JSON formatted stream to ``fp`` (a
``.write()``-supporting file-like object)."""
    ...

def dumps(obj, *, skipkeys = ..., ensure_ascii = ..., check_circular = ..., allow_nan = ..., cls = ..., indent = ..., separators = ..., default = ..., sort_keys = ..., **kw):
    """Serialize ``obj`` to a JSON formatted ``str``."""
    ...

def load(fp, *, cls = ..., object_hook = ..., parse_float = ..., parse_int = ..., parse_constant = ..., object_pairs_hook = ..., array_hook = ..., **kw):
    """Deserialize ``fp`` (a ``.read()``-supporting file-like object containing
a JSON document) to a Python object."""
    ...

def loads(s, *, cls = ..., object_hook = ..., parse_float = ..., parse_int = ..., parse_constant = ..., object_pairs_hook = ..., array_hook = ..., **kw):
    """Deserialize ``s`` (a ``str``, ``bytes`` or ``bytearray`` instance
containing a JSON document) to a Python object."""
    ...
