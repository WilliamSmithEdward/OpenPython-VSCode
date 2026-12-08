# Generated from CPython 3.15.2 (PSF License).
"""This module provides some more Pythonic support for SSL."""

ALERT_DESCRIPTION_ACCESS_DENIED: object
ALERT_DESCRIPTION_BAD_CERTIFICATE: object
ALERT_DESCRIPTION_BAD_CERTIFICATE_HASH_VALUE: object
ALERT_DESCRIPTION_BAD_CERTIFICATE_STATUS_RESPONSE: object
ALERT_DESCRIPTION_BAD_RECORD_MAC: object
ALERT_DESCRIPTION_CERTIFICATE_EXPIRED: object
ALERT_DESCRIPTION_CERTIFICATE_REVOKED: object
ALERT_DESCRIPTION_CERTIFICATE_UNKNOWN: object
ALERT_DESCRIPTION_CERTIFICATE_UNOBTAINABLE: object
ALERT_DESCRIPTION_CLOSE_NOTIFY: object
ALERT_DESCRIPTION_DECODE_ERROR: object
ALERT_DESCRIPTION_DECOMPRESSION_FAILURE: object
ALERT_DESCRIPTION_DECRYPT_ERROR: object
ALERT_DESCRIPTION_HANDSHAKE_FAILURE: object
ALERT_DESCRIPTION_ILLEGAL_PARAMETER: object
ALERT_DESCRIPTION_INSUFFICIENT_SECURITY: object
ALERT_DESCRIPTION_INTERNAL_ERROR: object
ALERT_DESCRIPTION_NO_RENEGOTIATION: object
ALERT_DESCRIPTION_PROTOCOL_VERSION: object
ALERT_DESCRIPTION_RECORD_OVERFLOW: object
ALERT_DESCRIPTION_UNEXPECTED_MESSAGE: object
ALERT_DESCRIPTION_UNKNOWN_CA: object
ALERT_DESCRIPTION_UNKNOWN_PSK_IDENTITY: object
ALERT_DESCRIPTION_UNRECOGNIZED_NAME: object
ALERT_DESCRIPTION_UNSUPPORTED_CERTIFICATE: object
ALERT_DESCRIPTION_UNSUPPORTED_EXTENSION: object
ALERT_DESCRIPTION_USER_CANCELLED: object
class AlertDescription(IntEnum):
    """An enumeration."""
    ALERT_DESCRIPTION_ACCESS_DENIED: object
    ALERT_DESCRIPTION_BAD_CERTIFICATE: object
    ALERT_DESCRIPTION_BAD_CERTIFICATE_HASH_VALUE: object
    ALERT_DESCRIPTION_BAD_CERTIFICATE_STATUS_RESPONSE: object
    ALERT_DESCRIPTION_BAD_RECORD_MAC: object
    ALERT_DESCRIPTION_CERTIFICATE_EXPIRED: object
    ALERT_DESCRIPTION_CERTIFICATE_REVOKED: object
    ALERT_DESCRIPTION_CERTIFICATE_UNKNOWN: object
    ALERT_DESCRIPTION_CERTIFICATE_UNOBTAINABLE: object
    ALERT_DESCRIPTION_CLOSE_NOTIFY: object
    ALERT_DESCRIPTION_DECODE_ERROR: object
    ALERT_DESCRIPTION_DECOMPRESSION_FAILURE: object
    ALERT_DESCRIPTION_DECRYPT_ERROR: object
    ALERT_DESCRIPTION_HANDSHAKE_FAILURE: object
    ALERT_DESCRIPTION_ILLEGAL_PARAMETER: object
    ALERT_DESCRIPTION_INSUFFICIENT_SECURITY: object
    ALERT_DESCRIPTION_INTERNAL_ERROR: object
    ALERT_DESCRIPTION_NO_RENEGOTIATION: object
    ALERT_DESCRIPTION_PROTOCOL_VERSION: object
    ALERT_DESCRIPTION_RECORD_OVERFLOW: object
    ALERT_DESCRIPTION_UNEXPECTED_MESSAGE: object
    ALERT_DESCRIPTION_UNKNOWN_CA: object
    ALERT_DESCRIPTION_UNKNOWN_PSK_IDENTITY: object
    ALERT_DESCRIPTION_UNRECOGNIZED_NAME: object
    ALERT_DESCRIPTION_UNSUPPORTED_CERTIFICATE: object
    ALERT_DESCRIPTION_UNSUPPORTED_EXTENSION: object
    ALERT_DESCRIPTION_USER_CANCELLED: object

CERT_NONE: object
CERT_OPTIONAL: object
CERT_REQUIRED: object
CHANNEL_BINDING_TYPES: list
class CertificateError(SSLError, ValueError):
    """A certificate could not be verified."""
    ...

def DER_cert_to_PEM_cert(der_cert_bytes):
    """Takes a certificate in binary DER format and returns the
PEM version of it as a string."""
    ...

class DefaultVerifyPaths(tuple):
    """DefaultVerifyPaths(cafile, capath, openssl_cafile_env, openssl_cafile, openssl_capath_env, openssl_capath)"""
    cafile: object
    capath: object
    openssl_cafile: object
    openssl_cafile_env: object
    openssl_capath: object
    openssl_capath_env: object

HAS_ALPN: bool
HAS_ECDH: bool
HAS_NEVER_CHECK_COMMON_NAME: bool
HAS_NPN: bool
HAS_PHA: bool
HAS_PSK: bool
HAS_PSK_TLS13: bool
HAS_SNI: bool
HAS_SSLv2: bool
HAS_SSLv3: bool
HAS_TLSv1: bool
HAS_TLSv1_1: bool
HAS_TLSv1_2: bool
HAS_TLSv1_3: bool
class MemoryBIO:
    eof: object
    pending: object
    def read(self, size = ..., /):
        """Read up to size bytes from the memory BIO."""
        ...
    def write(self, b, /):
        """Writes the bytes b into the memory BIO."""
        ...
    def write_eof(self, /):
        """Write an EOF marker to the memory BIO."""
        ...

OPENSSL_VERSION: str
OPENSSL_VERSION_INFO: tuple
OPENSSL_VERSION_NUMBER: int
OP_ALL: object
OP_CIPHER_SERVER_PREFERENCE: object
OP_ENABLE_KTLS: object
OP_ENABLE_MIDDLEBOX_COMPAT: object
OP_IGNORE_UNEXPECTED_EOF: object
OP_LEGACY_SERVER_CONNECT: object
OP_NO_COMPRESSION: object
OP_NO_RENEGOTIATION: object
OP_NO_SSLv2: object
OP_NO_SSLv3: object
OP_NO_TICKET: object
OP_NO_TLSv1: object
OP_NO_TLSv1_1: object
OP_NO_TLSv1_2: object
OP_NO_TLSv1_3: object
OP_SINGLE_DH_USE: object
OP_SINGLE_ECDH_USE: object
class Options(IntFlag):
    """An enumeration."""
    OP_ALL: object
    OP_CIPHER_SERVER_PREFERENCE: object
    OP_ENABLE_KTLS: object
    OP_ENABLE_MIDDLEBOX_COMPAT: object
    OP_IGNORE_UNEXPECTED_EOF: object
    OP_LEGACY_SERVER_CONNECT: object
    OP_NO_COMPRESSION: object
    OP_NO_RENEGOTIATION: object
    OP_NO_SSLv2: object
    OP_NO_SSLv3: object
    OP_NO_TICKET: object
    OP_NO_TLSv1: object
    OP_NO_TLSv1_1: object
    OP_NO_TLSv1_2: object
    OP_NO_TLSv1_3: object
    OP_SINGLE_DH_USE: object
    OP_SINGLE_ECDH_USE: object

PEM_FOOTER: str
PEM_HEADER: str
def PEM_cert_to_DER_cert(pem_cert_string):
    """Takes a certificate in ASCII PEM format and returns the
DER-encoded version of it as a byte sequence"""
    ...

PROTOCOL_SSLv23: object
PROTOCOL_TLS: object
PROTOCOL_TLS_CLIENT: object
PROTOCOL_TLS_SERVER: object
PROTOCOL_TLSv1: object
PROTOCOL_TLSv1_1: object
PROTOCOL_TLSv1_2: object
class Purpose(_ASN1Object, Enum):
    """SSLContext purpose flags with X509v3 Extended Key Usage objects"""
    CLIENT_AUTH: object
    SERVER_AUTH: object

def RAND_add(string, entropy, /):
    """Mix string into the OpenSSL PRNG state."""
    ...

def RAND_bytes(n, /):
    """Generate n cryptographically strong pseudo-random bytes."""
    ...

def RAND_status():
    """Returns True if the OpenSSL PRNG has been seeded with enough data and False if not."""
    ...

SOCK_STREAM: object
SOL_SOCKET: int
SO_TYPE: int
class SSLCertVerificationError(SSLError, ValueError):
    """A certificate could not be verified."""
    ...

class SSLContext(_SSLContext):
    """An SSLContext holds various SSL-related configuration options and
data, such as certificates and possibly a private key."""
    @property
    def hostname_checks_common_name(self): ...
    def load_default_certs(self, purpose = ...): ...
    @property
    def maximum_version(self): ...
    @property
    def minimum_version(self): ...
    @property
    def options(self): ...
    @property
    def protocol(self): ...
    def set_alpn_protocols(self, alpn_protocols): ...
    def set_npn_protocols(self, npn_protocols): ...
    def set_servername_callback(self, server_name_callback): ...
    sslobject_class: object
    sslsocket_class: object
    @property
    def verify_flags(self): ...
    @property
    def verify_mode(self): ...
    def wrap_bio(self, incoming, outgoing, server_side = ..., server_hostname = ..., session = ...): ...
    def wrap_socket(self, sock, server_side = ..., do_handshake_on_connect = ..., suppress_ragged_eofs = ..., server_hostname = ..., session = ...): ...

class SSLEOFError(SSLError):
    """SSL/TLS connection terminated abruptly."""
    ...

class SSLError(OSError):
    """An error occurred in the SSL implementation."""
    ...

class SSLErrorNumber(IntEnum):
    """An enumeration."""
    SSL_ERROR_EOF: object
    SSL_ERROR_INVALID_ERROR_CODE: object
    SSL_ERROR_SSL: object
    SSL_ERROR_SYSCALL: object
    SSL_ERROR_WANT_CONNECT: object
    SSL_ERROR_WANT_READ: object
    SSL_ERROR_WANT_WRITE: object
    SSL_ERROR_WANT_X509_LOOKUP: object
    SSL_ERROR_ZERO_RETURN: object

class SSLObject:
    """This class implements an interface on top of a low-level SSL object as
implemented by OpenSSL. This object captures the state of an SSL connection
but does not provide any network IO itself. IO needs to be performed
through separate "BIO" objects which are OpenSSL's IO abstraction layer."""
    def __init__(self, *args, **kwargs):
        """Initialize self.  See help(type(self)) for accurate signature."""
        ...
    def cipher(self):
        """Return the currently selected cipher as a 3-tuple ``(name,
ssl_version, secret_bits)``."""
        ...
    def client_sigalg(self):
        """Return the selected client authentication signature algorithm."""
        ...
    def compression(self):
        """Return the current compression algorithm in use, or ``None`` if
compression was not negotiated or not supported by one of the peers."""
        ...
    @property
    def context(self):
        """The SSLContext that is currently in use."""
        ...
    def do_handshake(self):
        """Start the SSL/TLS handshake."""
        ...
    def get_channel_binding(self, cb_type = ...):
        """Get channel binding data for current connection.  Raise ValueError
if the requested `cb_type` is not supported.  Return bytes of the data
or None if the data is not available (e.g. before the handshake)."""
        ...
    def get_unverified_chain(self):
        """Returns raw certificate chain provided by the other
end of the SSL channel as a list of DER-encoded bytes."""
        ...
    def get_verified_chain(self):
        """Returns verified certificate chain provided by the other
end of the SSL channel as a list of DER-encoded bytes."""
        ...
    def getpeercert(self, binary_form = ...):
        """Returns a formatted version of the data in the certificate provided
by the other end of the SSL channel."""
        ...
    def group(self):
        """Return the currently selected key agreement group name."""
        ...
    def pending(self):
        """Return the number of bytes that can be read immediately."""
        ...
    def read(self, len = ..., buffer = ...):
        """Read up to 'len' bytes from the SSL object and return them."""
        ...
    def selected_alpn_protocol(self):
        """Return the currently selected ALPN protocol as a string, or ``None``
if a next protocol was not negotiated or if ALPN is not supported by one
of the peers."""
        ...
    def selected_npn_protocol(self):
        """Return the currently selected NPN protocol as a string, or ``None``
if a next protocol was not negotiated or if NPN is not supported by one
of the peers."""
        ...
    @property
    def server_hostname(self):
        """The currently set server hostname (for SNI), or ``None`` if no
server hostname is set."""
        ...
    @property
    def server_side(self):
        """Whether this is a server-side socket."""
        ...
    def server_sigalg(self):
        """Return the selected server handshake signature algorithm."""
        ...
    @property
    def session(self):
        """The SSLSession for client socket."""
        ...
    @property
    def session_reused(self):
        """Was the client session reused during handshake"""
        ...
    def shared_ciphers(self):
        """Return a list of ciphers shared by the client during the handshake or
None if this is not a valid server connection."""
        ...
    def unwrap(self):
        """Start the SSL shutdown handshake."""
        ...
    def verify_client_post_handshake(self): ...
    def version(self):
        """Return a string identifying the protocol version used by the
current SSL channel."""
        ...
    def write(self, data):
        """Write 'data' to the SSL object and return the number of bytes
written."""
        ...

class SSLSession:
    has_ticket: object
    id: object
    ticket_lifetime_hint: object
    time: object
    timeout: object

class SSLSocket(socket):
    """This class implements a subtype of socket.socket that wraps
the underlying OS socket in an SSL context when necessary, and
provides read and write methods over that channel."""
    def __init__(self, *args, **kwargs):
        """Initialize self.  See help(type(self)) for accurate signature."""
        ...
    def accept(self):
        """Accepts a new connection from a remote client, and returns
a tuple containing that new connection wrapped with a server-side
SSL channel, and the address of the remote client."""
        ...
    def cipher(self):
        """Return the currently selected cipher as a 3-tuple ``(name,
ssl_version, secret_bits)``."""
        ...
    def client_sigalg(self):
        """Return the selected client authentication signature algorithm."""
        ...
    def compression(self):
        """Return the current compression algorithm in use, or ``None`` if
compression was not negotiated or not supported by one of the peers."""
        ...
    def connect(self, addr):
        """Connects to remote ADDR, and then wraps the connection in
an SSL channel."""
        ...
    def connect_ex(self, addr):
        """Connects to remote ADDR, and then wraps the connection in
an SSL channel."""
        ...
    @property
    def context(self):
        """The SSLContext that is currently in use."""
        ...
    def do_handshake(self, block = ...):
        """Start the SSL/TLS handshake."""
        ...
    def dup(self):
        """dup() -> socket object"""
        ...
    def get_channel_binding(self, cb_type = ...):
        """Get channel binding data for current connection.  Raise ValueError
if the requested `cb_type` is not supported.  Return bytes of the data
or None if the data is not available (e.g. before the handshake)."""
        ...
    def get_unverified_chain(self):
        """Returns raw certificate chain provided by the other
end of the SSL channel as a list of DER-encoded bytes."""
        ...
    def get_verified_chain(self):
        """Returns verified certificate chain provided by the other
end of the SSL channel as a list of DER-encoded bytes."""
        ...
    def getpeercert(self, binary_form = ...):
        """Returns a formatted version of the data in the certificate provided
by the other end of the SSL channel."""
        ...
    def group(self):
        """Return the currently selected key agreement group name."""
        ...
    def pending(self):
        """Return the number of bytes that can be read immediately."""
        ...
    def read(self, len = ..., buffer = ...):
        """Read up to LEN bytes and return them.
Return zero-length string on EOF."""
        ...
    def recv(self, buflen = ..., flags = ...):
        """recv(buffersize[, flags]) -> data"""
        ...
    def recv_into(self, buffer, nbytes = ..., flags = ...):
        """recv_into(buffer, [nbytes[, flags]]) -> nbytes_read"""
        ...
    def recvfrom(self, buflen = ..., flags = ...):
        """recvfrom(buffersize[, flags]) -> (data, address info)"""
        ...
    def recvfrom_into(self, buffer, nbytes = ..., flags = ...):
        """recvfrom_into(buffer[, nbytes[, flags]]) -> (nbytes, address info)"""
        ...
    def recvmsg(self, *args, **kwargs):
        """recvmsg(bufsize[, ancbufsize[, flags]]) -> (data, ancdata, msg_flags, address)"""
        ...
    def recvmsg_into(self, *args, **kwargs):
        """recvmsg_into(buffers[, ancbufsize[, flags]]) -> (nbytes, ancdata, msg_flags, address)"""
        ...
    def selected_alpn_protocol(self):
        """Return the currently selected ALPN protocol as a string, or ``None``
if a next protocol was not negotiated or if ALPN is not supported by one
of the peers."""
        ...
    def selected_npn_protocol(self):
        """Return the currently selected NPN protocol as a string, or ``None``
if a next protocol was not negotiated or if NPN is not supported by one
of the peers."""
        ...
    def send(self, data, flags = ...):
        """Send a data string to the socket."""
        ...
    def sendall(self, data, flags = ...):
        """Send a data string to the socket."""
        ...
    def sendfile(self, file, offset = ..., count = ...):
        """Send a file, possibly by using an efficient sendfile() call if
the system supports it.  Return the total number of bytes sent."""
        ...
    def sendmsg(self, *args, **kwargs):
        """Send normal and ancillary data to the socket."""
        ...
    def sendto(self, data, flags_or_addr, addr = ...):
        """sendto(data[, flags], address) -> count"""
        ...
    def server_sigalg(self):
        """Return the selected server handshake signature algorithm."""
        ...
    @property
    def session(self):
        """The SSLSession for client socket."""
        ...
    @property
    def session_reused(self):
        """Was the client session reused during handshake"""
        ...
    def shared_ciphers(self):
        """Return a list of ciphers shared by the client during the handshake or
None if this is not a valid server connection."""
        ...
    def shutdown(self, how):
        """shutdown(flag)"""
        ...
    def unwrap(self):
        """Start the SSL shutdown handshake."""
        ...
    def verify_client_post_handshake(self): ...
    def version(self):
        """Return a string identifying the protocol version used by the
current SSL channel."""
        ...
    def write(self, data):
        """Write DATA to the underlying SSL channel.  Returns
number of bytes of DATA actually transmitted."""
        ...

class SSLSyscallError(SSLError):
    """System error when attempting SSL operation."""
    ...

class SSLWantReadError(SSLError):
    """Non-blocking SSL socket needs to read more data
before the requested operation can be completed."""
    ...

class SSLWantWriteError(SSLError):
    """Non-blocking SSL socket needs to write more data
before the requested operation can be completed."""
    ...

class SSLZeroReturnError(SSLError):
    """SSL/TLS session closed cleanly."""
    ...

SSL_ERROR_EOF: object
SSL_ERROR_INVALID_ERROR_CODE: object
SSL_ERROR_SSL: object
SSL_ERROR_SYSCALL: object
SSL_ERROR_WANT_CONNECT: object
SSL_ERROR_WANT_READ: object
SSL_ERROR_WANT_WRITE: object
SSL_ERROR_WANT_X509_LOOKUP: object
SSL_ERROR_ZERO_RETURN: object
class TLSVersion(IntEnum):
    """An enumeration."""
    MAXIMUM_SUPPORTED: object
    MINIMUM_SUPPORTED: object
    SSLv3: object
    TLSv1: object
    TLSv1_1: object
    TLSv1_2: object
    TLSv1_3: object

VERIFY_ALLOW_PROXY_CERTS: object
VERIFY_CRL_CHECK_CHAIN: object
VERIFY_CRL_CHECK_LEAF: object
VERIFY_DEFAULT: object
VERIFY_X509_PARTIAL_CHAIN: object
VERIFY_X509_STRICT: object
VERIFY_X509_TRUSTED_FIRST: object
class VerifyFlags(IntFlag):
    """An enumeration."""
    VERIFY_ALLOW_PROXY_CERTS: object
    VERIFY_CRL_CHECK_CHAIN: object
    VERIFY_CRL_CHECK_LEAF: object
    VERIFY_DEFAULT: object
    VERIFY_X509_PARTIAL_CHAIN: object
    VERIFY_X509_STRICT: object
    VERIFY_X509_TRUSTED_FIRST: object

class VerifyMode(IntEnum):
    """An enumeration."""
    CERT_NONE: object
    CERT_OPTIONAL: object
    CERT_REQUIRED: object

def cert_time_to_seconds(cert_time):
    """Return the time in seconds since the Epoch, given the timestring
representing the "notBefore" or "notAfter" date from a certificate
in ``"%b %d %H:%M:%S %Y %Z"`` strptime format (C locale)."""
    ...

def create_connection(address, timeout = ..., source_address = ..., *, all_errors = ...):
    """Connect to *address* and return the socket object."""
    ...

def create_default_context(purpose = ..., *, cafile = ..., capath = ..., cadata = ...):
    """Create a SSLContext object with default settings."""
    ...

def get_default_verify_paths():
    """Return paths to default cafile and capath."""
    ...

def get_protocol_name(protocol_code): ...

def get_server_certificate(addr, ssl_version = ..., ca_certs = ..., timeout = ...):
    """Retrieve the certificate from the server at the specified address,
and return it as a PEM-encoded string.
If 'ca_certs' is specified, validate the server cert against it.
If 'ssl_version' is specified, use it in the connection attempt.
If 'timeout' is specified, use it in the connection attempt."""
    ...

def get_sigalgs(): ...

def namedtuple(typename, field_names, *, rename = ..., defaults = ..., module = ...):
    """Returns a new subclass of tuple with named fields."""
    ...

class socket(socket):
    """A subclass of _socket.socket adding the makefile() method."""
    def __enter__(self): ...
    def __exit__(self, *args): ...
    def __init__(self, family = ..., type = ..., proto = ..., fileno = ...):
        """Initialize self.  See help(type(self)) for accurate signature."""
        ...
    def accept(self):
        """accept() -> (socket object, address info)"""
        ...
    def close(self):
        """close()"""
        ...
    def detach(self):
        """detach() -> file descriptor"""
        ...
    def dup(self):
        """dup() -> socket object"""
        ...
    @property
    def family(self):
        """Read-only access to the address family for this socket."""
        ...
    def get_inheritable(self):
        """Get the inheritable flag of the socket"""
        ...
    def makefile(self, mode = ..., buffering = ..., *, encoding = ..., errors = ..., newline = ...):
        """makefile(...) -> an I/O stream connected to the socket"""
        ...
    def sendfile(self, file, offset = ..., count = ...):
        """sendfile(file[, offset[, count]]) -> sent"""
        ...
    def set_inheritable(self, inheritable):
        """Set the inheritable flag of the socket"""
        ...
    @property
    def type(self):
        """Read-only access to the socket type."""
        ...

class socket_error(Exception):
    """Base class for I/O related errors."""
    def __init__(self, /, *args, **kwargs):
        """Initialize self.  See help(type(self)) for accurate signature."""
        ...
    characters_written: object
    errno: object
    filename: object
    filename2: object
    strerror: object
