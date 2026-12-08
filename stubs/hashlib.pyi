# Generated from CPython 3.15.2 (PSF License).
"""hashlib module - A common interface to many hash functions."""

algorithms_available: set
algorithms_guaranteed: set
class blake2b:
    """Return a new BLAKE2b hash object."""
    MAX_DIGEST_SIZE: int
    MAX_KEY_SIZE: int
    PERSON_SIZE: int
    SALT_SIZE: int
    block_size: object
    def copy(self, /):
        """Return a copy of the hash object."""
        ...
    def digest(self, /):
        """Return the digest value as a bytes object."""
        ...
    digest_size: object
    def hexdigest(self, /):
        """Return the digest value as a string of hexadecimal digits."""
        ...
    name: object
    def update(self, data, /):
        """Update this hash object's state with the provided bytes-like object."""
        ...

class blake2s:
    """Return a new BLAKE2s hash object."""
    MAX_DIGEST_SIZE: int
    MAX_KEY_SIZE: int
    PERSON_SIZE: int
    SALT_SIZE: int
    block_size: object
    def copy(self, /):
        """Return a copy of the hash object."""
        ...
    def digest(self, /):
        """Return the digest value as a bytes object."""
        ...
    digest_size: object
    def hexdigest(self, /):
        """Return the digest value as a string of hexadecimal digits."""
        ...
    name: object
    def update(self, data, /):
        """Update this hash object's state with the provided bytes-like object."""
        ...

def file_digest(fileobj, digest, /, *, _bufsize = ...):
    """Hash the contents of a file-like object. Returns a digest object."""
    ...

def md5(data = ..., *, usedforsecurity = ..., string = ...):
    """Returns a md5 hash object; optionally initialized with a string"""
    ...

def new(name, *args, **kwargs):
    """new(name, data=b'') - Return a new hashing object using the named algorithm;
optionally initialized with data (which must be a bytes-like object)."""
    ...

def pbkdf2_hmac(hash_name, password, salt, iterations, dklen = ...):
    """Password based key derivation function 2 (PKCS #5 v2.0) with HMAC as pseudorandom function."""
    ...

def scrypt(password, *, salt, n, r, p, maxmem = ..., dklen = ...):
    """scrypt password-based key derivation function."""
    ...

def sha1(data = ..., *, usedforsecurity = ..., string = ...):
    """Returns a sha1 hash object; optionally initialized with a string"""
    ...

def sha224(data = ..., *, usedforsecurity = ..., string = ...):
    """Returns a sha224 hash object; optionally initialized with a string"""
    ...

def sha256(data = ..., *, usedforsecurity = ..., string = ...):
    """Returns a sha256 hash object; optionally initialized with a string"""
    ...

def sha384(data = ..., *, usedforsecurity = ..., string = ...):
    """Returns a sha384 hash object; optionally initialized with a string"""
    ...

def sha3_224(data = ..., *, usedforsecurity = ..., string = ...):
    """Returns a sha3-224 hash object; optionally initialized with a string"""
    ...

def sha3_256(data = ..., *, usedforsecurity = ..., string = ...):
    """Returns a sha3-256 hash object; optionally initialized with a string"""
    ...

def sha3_384(data = ..., *, usedforsecurity = ..., string = ...):
    """Returns a sha3-384 hash object; optionally initialized with a string"""
    ...

def sha3_512(data = ..., *, usedforsecurity = ..., string = ...):
    """Returns a sha3-512 hash object; optionally initialized with a string"""
    ...

def sha512(data = ..., *, usedforsecurity = ..., string = ...):
    """Returns a sha512 hash object; optionally initialized with a string"""
    ...

def shake_128(data = ..., *, usedforsecurity = ..., string = ...):
    """Returns a shake-128 variable hash object; optionally initialized with a string"""
    ...

def shake_256(data = ..., *, usedforsecurity = ..., string = ...):
    """Returns a shake-256 variable hash object; optionally initialized with a string"""
    ...
