# Generated from CPython 3.15.2 (PSF License).
"""This module provides socket operations and some related functions.
On Unix, it supports IP (Internet Protocol) and Unix domain sockets.
On other systems, it only supports IP. Functions specific for a
socket are available as methods of the socket object."""

AF_ALG: object
AF_APPLETALK: object
AF_ASH: object
AF_ATMPVC: object
AF_ATMSVC: object
AF_AX25: object
AF_BLUETOOTH: object
AF_BRIDGE: object
AF_CAN: object
AF_DECnet: int
AF_ECONET: object
AF_INET: object
AF_INET6: object
AF_IPX: object
AF_IRDA: object
AF_KEY: object
AF_LLC: object
AF_NETBEUI: object
AF_NETLINK: object
AF_NETROM: object
AF_PACKET: object
AF_PPPOX: object
AF_QIPCRTR: object
AF_RDS: object
AF_ROSE: object
AF_ROUTE: object
AF_SECURITY: object
AF_SNA: object
AF_TIPC: object
AF_UNIX: object
AF_UNSPEC: object
AF_VSOCK: object
AF_WANPIPE: object
AF_X25: object
AI_ADDRCONFIG: object
AI_ALL: object
AI_CANONNAME: object
AI_NUMERICHOST: object
AI_NUMERICSERV: object
AI_PASSIVE: object
AI_V4MAPPED: object
ALG_OP_DECRYPT: int
ALG_OP_ENCRYPT: int
ALG_OP_SIGN: int
ALG_OP_VERIFY: int
ALG_SET_AEAD_ASSOCLEN: int
ALG_SET_AEAD_AUTHSIZE: int
ALG_SET_IV: int
ALG_SET_KEY: int
ALG_SET_OP: int
ALG_SET_PUBKEY: int
class AddressFamily(IntEnum):
    """An enumeration."""
    AF_ALG: object
    AF_APPLETALK: object
    AF_ASH: object
    AF_ATMPVC: object
    AF_ATMSVC: object
    AF_AX25: object
    AF_BLUETOOTH: object
    AF_BRIDGE: object
    AF_CAN: object
    AF_ECONET: object
    AF_INET: object
    AF_INET6: object
    AF_IPX: object
    AF_IRDA: object
    AF_KEY: object
    AF_LLC: object
    AF_NETBEUI: object
    AF_NETLINK: object
    AF_NETROM: object
    AF_PACKET: object
    AF_PPPOX: object
    AF_QIPCRTR: object
    AF_RDS: object
    AF_ROSE: object
    AF_ROUTE: object
    AF_SECURITY: object
    AF_SNA: object
    AF_TIPC: object
    AF_UNIX: object
    AF_UNSPEC: object
    AF_VSOCK: object
    AF_WANPIPE: object
    AF_X25: object

BDADDR_ANY: str
BDADDR_BREDR: int
BDADDR_LE_PUBLIC: int
BDADDR_LE_RANDOM: int
BDADDR_LOCAL: str
BTPROTO_HCI: int
BTPROTO_L2CAP: int
BTPROTO_RFCOMM: int
BTPROTO_SCO: int
BT_CHANNEL_POLICY: int
BT_CHANNEL_POLICY_BREDR_ONLY: int
BT_CHANNEL_POLICY_BREDR_PREFERRED: int
BT_CODEC: int
BT_DEFER_SETUP: int
BT_FLUSHABLE: int
BT_FLUSHABLE_OFF: int
BT_FLUSHABLE_ON: int
BT_ISO_QOS: int
BT_MODE: int
BT_MODE_BASIC: int
BT_MODE_ERTM: int
BT_MODE_EXT_FLOWCTL: int
BT_MODE_LE_FLOWCTL: int
BT_MODE_STREAMING: int
BT_PHY: int
BT_PHY_BR_1M_1SLOT: int
BT_PHY_BR_1M_3SLOT: int
BT_PHY_BR_1M_5SLOT: int
BT_PHY_EDR_2M_1SLOT: int
BT_PHY_EDR_2M_3SLOT: int
BT_PHY_EDR_2M_5SLOT: int
BT_PHY_EDR_3M_1SLOT: int
BT_PHY_EDR_3M_3SLOT: int
BT_PHY_EDR_3M_5SLOT: int
BT_PHY_LE_1M_RX: int
BT_PHY_LE_1M_TX: int
BT_PHY_LE_2M_RX: int
BT_PHY_LE_2M_TX: int
BT_PHY_LE_CODED_RX: int
BT_PHY_LE_CODED_TX: int
BT_PKT_STATUS: int
BT_POWER: int
BT_POWER_FORCE_ACTIVE_OFF: int
BT_POWER_FORCE_ACTIVE_ON: int
BT_RCVMTU: int
BT_SECURITY: int
BT_SECURITY_FIPS: int
BT_SECURITY_HIGH: int
BT_SECURITY_LOW: int
BT_SECURITY_MEDIUM: int
BT_SECURITY_SDP: int
BT_SNDMTU: int
BT_VOICE: int
BT_VOICE_CVSD_16BIT: int
BT_VOICE_TRANSPARENT: int
BT_VOICE_TRANSPARENT_16BIT: int
CAN_BCM: int
CAN_BCM_CAN_FD_FRAME: int
CAN_BCM_RX_ANNOUNCE_RESUME: int
CAN_BCM_RX_CHANGED: int
CAN_BCM_RX_CHECK_DLC: int
CAN_BCM_RX_DELETE: int
CAN_BCM_RX_FILTER_ID: int
CAN_BCM_RX_NO_AUTOTIMER: int
CAN_BCM_RX_READ: int
CAN_BCM_RX_RTR_FRAME: int
CAN_BCM_RX_SETUP: int
CAN_BCM_RX_STATUS: int
CAN_BCM_RX_TIMEOUT: int
CAN_BCM_SETTIMER: int
CAN_BCM_STARTTIMER: int
CAN_BCM_TX_ANNOUNCE: int
CAN_BCM_TX_COUNTEVT: int
CAN_BCM_TX_CP_CAN_ID: int
CAN_BCM_TX_DELETE: int
CAN_BCM_TX_EXPIRED: int
CAN_BCM_TX_READ: int
CAN_BCM_TX_RESET_MULTI_IDX: int
CAN_BCM_TX_SEND: int
CAN_BCM_TX_SETUP: int
CAN_BCM_TX_STATUS: int
CAN_EFF_FLAG: int
CAN_EFF_MASK: int
CAN_ERR_FLAG: int
CAN_ERR_MASK: int
CAN_ISOTP: int
CAN_ISOTP_CHK_PAD_DATA: int
CAN_ISOTP_CHK_PAD_LEN: int
CAN_ISOTP_DEFAULT_EXT_ADDRESS: int
CAN_ISOTP_DEFAULT_FLAGS: int
CAN_ISOTP_DEFAULT_FRAME_TXTIME: int
CAN_ISOTP_DEFAULT_LL_MTU: int
CAN_ISOTP_DEFAULT_LL_TX_DL: int
CAN_ISOTP_DEFAULT_LL_TX_FLAGS: int
CAN_ISOTP_DEFAULT_PAD_CONTENT: int
CAN_ISOTP_DEFAULT_RECV_BS: int
CAN_ISOTP_DEFAULT_RECV_STMIN: int
CAN_ISOTP_DEFAULT_RECV_WFTMAX: int
CAN_ISOTP_EXTEND_ADDR: int
CAN_ISOTP_FORCE_RXSTMIN: int
CAN_ISOTP_FORCE_TXSTMIN: int
CAN_ISOTP_HALF_DUPLEX: int
CAN_ISOTP_LISTEN_MODE: int
CAN_ISOTP_LL_OPTS: int
CAN_ISOTP_OPTS: int
CAN_ISOTP_RECV_FC: int
CAN_ISOTP_RX_EXT_ADDR: int
CAN_ISOTP_RX_PADDING: int
CAN_ISOTP_RX_STMIN: int
CAN_ISOTP_SF_BROADCAST: int
CAN_ISOTP_TX_PADDING: int
CAN_ISOTP_TX_STMIN: int
CAN_ISOTP_WAIT_TX_DONE: int
CAN_J1939: int
CAN_RAW: int
CAN_RAW_ERR_FILTER: int
CAN_RAW_FD_FRAMES: int
CAN_RAW_FILTER: int
CAN_RAW_JOIN_FILTERS: int
CAN_RAW_LOOPBACK: int
CAN_RAW_RECV_OWN_MSGS: int
CAN_RTR_FLAG: int
CAN_SFF_MASK: int
CAPI: object
def CMSG_LEN(*args, **kwargs):
    """CMSG_LEN(length) -> control message length"""
    ...

def CMSG_SPACE(*args, **kwargs):
    """CMSG_SPACE(length) -> buffer size"""
    ...

EAI_ADDRFAMILY: int
EAI_AGAIN: int
EAI_BADFLAGS: int
EAI_FAIL: int
EAI_FAMILY: int
EAI_MEMORY: int
EAI_NODATA: int
EAI_NONAME: int
EAI_OVERFLOW: int
EAI_SERVICE: int
EAI_SOCKTYPE: int
EAI_SYSTEM: int
ETHERTYPE_ARP: int
ETHERTYPE_IP: int
ETHERTYPE_IPV6: int
ETHERTYPE_VLAN: int
ETH_P_ALL: int
HCI_CHANNEL_CONTROL: int
HCI_CHANNEL_LOGGING: int
HCI_CHANNEL_MONITOR: int
HCI_CHANNEL_RAW: int
HCI_CHANNEL_USER: int
HCI_DATA_DIR: int
HCI_DEV_NONE: int
HCI_FILTER: int
HCI_TIME_STAMP: int
INADDR_ALLHOSTS_GROUP: int
INADDR_ANY: int
INADDR_BROADCAST: int
INADDR_LOOPBACK: int
INADDR_MAX_LOCAL_GROUP: int
INADDR_NONE: int
INADDR_UNSPEC_GROUP: int
IOCTL_VM_SOCKETS_GET_LOCAL_CID: int
IPPORT_RESERVED: int
IPPORT_USERRESERVED: int
IPPROTO_AH: int
IPPROTO_DSTOPTS: int
IPPROTO_EGP: int
IPPROTO_ESP: int
IPPROTO_FRAGMENT: int
IPPROTO_GRE: int
IPPROTO_HOPOPTS: int
IPPROTO_ICMP: int
IPPROTO_ICMPV6: int
IPPROTO_IDP: int
IPPROTO_IGMP: int
IPPROTO_IP: int
IPPROTO_IPIP: int
IPPROTO_IPV6: int
IPPROTO_MPTCP: int
IPPROTO_NONE: int
IPPROTO_PIM: int
IPPROTO_PUP: int
IPPROTO_RAW: int
IPPROTO_ROUTING: int
IPPROTO_RSVP: int
IPPROTO_SCTP: int
IPPROTO_TCP: int
IPPROTO_TP: int
IPPROTO_UDP: int
IPPROTO_UDPLITE: int
IPV6_CHECKSUM: int
IPV6_DONTFRAG: int
IPV6_DSTOPTS: int
IPV6_HDRINCL: int
IPV6_HOPLIMIT: int
IPV6_HOPOPTS: int
IPV6_JOIN_GROUP: int
IPV6_LEAVE_GROUP: int
IPV6_MULTICAST_HOPS: int
IPV6_MULTICAST_IF: int
IPV6_MULTICAST_LOOP: int
IPV6_NEXTHOP: int
IPV6_PATHMTU: int
IPV6_PKTINFO: int
IPV6_RECVDSTOPTS: int
IPV6_RECVERR: int
IPV6_RECVHOPLIMIT: int
IPV6_RECVHOPOPTS: int
IPV6_RECVPATHMTU: int
IPV6_RECVPKTINFO: int
IPV6_RECVRTHDR: int
IPV6_RECVTCLASS: int
IPV6_RTHDR: int
IPV6_RTHDRDSTOPTS: int
IPV6_RTHDR_TYPE_0: int
IPV6_TCLASS: int
IPV6_UNICAST_HOPS: int
IPV6_V6ONLY: int
IP_ADD_MEMBERSHIP: int
IP_ADD_SOURCE_MEMBERSHIP: int
IP_BIND_ADDRESS_NO_PORT: int
IP_BLOCK_SOURCE: int
IP_DEFAULT_MULTICAST_LOOP: int
IP_DEFAULT_MULTICAST_TTL: int
IP_DROP_MEMBERSHIP: int
IP_DROP_SOURCE_MEMBERSHIP: int
IP_FREEBIND: int
IP_HDRINCL: int
IP_MAX_MEMBERSHIPS: int
IP_MULTICAST_IF: int
IP_MULTICAST_LOOP: int
IP_MULTICAST_TTL: int
IP_OPTIONS: int
IP_PKTINFO: int
IP_RECVERR: int
IP_RECVOPTS: int
IP_RECVORIGDSTADDR: int
IP_RECVRETOPTS: int
IP_RECVTOS: int
IP_RECVTTL: int
IP_RETOPTS: int
IP_TOS: int
IP_TRANSPARENT: int
IP_TTL: int
IP_UNBLOCK_SOURCE: int
J1939_EE_INFO_NONE: int
J1939_EE_INFO_TX_ABORT: int
J1939_FILTER_MAX: int
J1939_IDLE_ADDR: int
J1939_MAX_UNICAST_ADDR: int
J1939_NLA_BYTES_ACKED: int
J1939_NLA_PAD: int
J1939_NO_ADDR: int
J1939_NO_NAME: int
J1939_NO_PGN: int
J1939_PGN_ADDRESS_CLAIMED: int
J1939_PGN_ADDRESS_COMMANDED: int
J1939_PGN_MAX: int
J1939_PGN_PDU1_MAX: int
J1939_PGN_REQUEST: int
L2CAP_LM: int
L2CAP_LM_AUTH: int
L2CAP_LM_ENCRYPT: int
L2CAP_LM_MASTER: int
L2CAP_LM_RELIABLE: int
L2CAP_LM_SECURE: int
L2CAP_LM_TRUSTED: int
MSG_CMSG_CLOEXEC: object
MSG_CONFIRM: object
MSG_CTRUNC: object
MSG_DONTROUTE: object
MSG_DONTWAIT: object
MSG_EOR: object
MSG_ERRQUEUE: object
MSG_FASTOPEN: object
MSG_MORE: object
MSG_NOSIGNAL: object
MSG_OOB: object
MSG_PEEK: object
MSG_TRUNC: object
MSG_WAITALL: object
NETLINK_CRYPTO: int
NETLINK_DNRTMSG: int
NETLINK_FIREWALL: int
NETLINK_IP6_FW: int
NETLINK_NFLOG: int
NETLINK_ROUTE: int
NETLINK_USERSOCK: int
NETLINK_XFRM: int
NI_DGRAM: int
NI_IDN: int
NI_MAXHOST: int
NI_MAXSERV: int
NI_NAMEREQD: int
NI_NOFQDN: int
NI_NUMERICHOST: int
NI_NUMERICSERV: int
PACKET_BROADCAST: int
PACKET_FASTROUTE: int
PACKET_HOST: int
PACKET_LOOPBACK: int
PACKET_MULTICAST: int
PACKET_OTHERHOST: int
PACKET_OUTGOING: int
PF_CAN: int
PF_PACKET: int
PF_RDS: int
SCM_CREDENTIALS: int
SCM_J1939_DEST_ADDR: int
SCM_J1939_DEST_NAME: int
SCM_J1939_ERRQUEUE: int
SCM_J1939_PRIO: int
SCM_RIGHTS: int
SHUT_RD: int
SHUT_RDWR: int
SHUT_WR: int
SOCK_CLOEXEC: object
SOCK_DGRAM: object
SOCK_NONBLOCK: object
SOCK_RAW: object
SOCK_RDM: object
SOCK_SEQPACKET: object
SOCK_STREAM: object
SOL_ALG: int
SOL_BLUETOOTH: int
SOL_CAN_BASE: int
SOL_CAN_ISOTP: int
SOL_CAN_RAW: int
SOL_HCI: int
SOL_IP: int
SOL_L2CAP: int
SOL_RDS: int
SOL_RFCOMM: int
SOL_SCO: int
SOL_SOCKET: int
SOL_TCP: int
SOL_TIPC: int
SOL_UDP: int
SOMAXCONN: int
SO_ACCEPTCONN: int
SO_BINDTODEVICE: int
SO_BINDTOIFINDEX: int
SO_BROADCAST: int
SO_DEBUG: int
SO_DOMAIN: int
SO_DONTROUTE: int
SO_ERROR: int
SO_INCOMING_CPU: int
SO_J1939_ERRQUEUE: int
SO_J1939_FILTER: int
SO_J1939_PROMISC: int
SO_J1939_SEND_PRIO: int
SO_KEEPALIVE: int
SO_LINGER: int
SO_MARK: int
SO_OOBINLINE: int
SO_ORIGINAL_DST: int
SO_PASSCRED: int
SO_PASSSEC: int
SO_PEERCRED: int
SO_PEERSEC: int
SO_PRIORITY: int
SO_PROTOCOL: int
SO_RCVBUF: int
SO_RCVLOWAT: int
SO_RCVTIMEO: int
SO_REUSEADDR: int
SO_REUSEPORT: int
SO_SNDBUF: int
SO_SNDLOWAT: int
SO_SNDTIMEO: int
SO_TYPE: int
SO_VM_SOCKETS_BUFFER_MAX_SIZE: int
SO_VM_SOCKETS_BUFFER_MIN_SIZE: int
SO_VM_SOCKETS_BUFFER_SIZE: int
class SocketKind(IntEnum):
    """An enumeration."""
    SOCK_CLOEXEC: object
    SOCK_DGRAM: object
    SOCK_NONBLOCK: object
    SOCK_RAW: object
    SOCK_RDM: object
    SOCK_SEQPACKET: object
    SOCK_STREAM: object

class SocketType:
    """socket(family=AF_INET, type=SOCK_STREAM, proto=0) -> socket object
socket(family=-1, type=-1, proto=-1, fileno=None) -> socket object"""
    def __init__(self, /, *args, **kwargs):
        """Initialize self.  See help(type(self)) for accurate signature."""
        ...
    def bind(self, object, /):
        """bind(address)"""
        ...
    def close(self, /):
        """close()"""
        ...
    def connect(self, object, /):
        """connect(address)"""
        ...
    def connect_ex(self, object, /):
        """connect_ex(address) -> errno"""
        ...
    def detach(self, /):
        """detach()"""
        ...
    family: object
    def fileno(self, /):
        """fileno() -> integer"""
        ...
    def getblocking(self, /):
        """getblocking()"""
        ...
    def getpeername(self, /):
        """getpeername() -> address info"""
        ...
    def getsockname(self, /):
        """getsockname() -> address info"""
        ...
    def getsockopt(self, *args, **kwargs):
        """getsockopt(level, option[, buffersize]) -> value"""
        ...
    def gettimeout(self, /):
        """gettimeout() -> timeout"""
        ...
    def listen(self, *args, **kwargs):
        """listen([backlog])"""
        ...
    proto: object
    def recv(self, *args, **kwargs):
        """recv(buffersize[, flags]) -> data"""
        ...
    def recv_into(self, *args, **kwargs):
        """recv_into(buffer, [nbytes[, flags]]) -> nbytes_read"""
        ...
    def recvfrom(self, *args, **kwargs):
        """recvfrom(buffersize[, flags]) -> (data, address info)"""
        ...
    def recvfrom_into(self, *args, **kwargs):
        """recvfrom_into(buffer[, nbytes[, flags]]) -> (nbytes, address info)"""
        ...
    def recvmsg(self, *args, **kwargs):
        """recvmsg(bufsize[, ancbufsize[, flags]]) -> (data, ancdata, msg_flags, address)"""
        ...
    def recvmsg_into(self, *args, **kwargs):
        """recvmsg_into(buffers[, ancbufsize[, flags]]) -> (nbytes, ancdata, msg_flags, address)"""
        ...
    def send(self, data, flags = ..., /):
        """Send a data string to the socket."""
        ...
    def sendall(self, data, flags = ..., /):
        """Send a data string to the socket."""
        ...
    def sendmsg(self, buffers, ancdata = ..., flags = ..., address = ..., /):
        """Send normal and ancillary data to the socket."""
        ...
    def sendmsg_afalg(self, *args, **kwargs):
        """sendmsg_afalg([msg], *, op[, iv[, assoclen[, flags=MSG_MORE]]])"""
        ...
    def sendto(self, *args, **kwargs):
        """sendto(data[, flags], address) -> count"""
        ...
    def setblocking(self, object, /):
        """setblocking(flag)"""
        ...
    def setsockopt(self, *args, **kwargs):
        """setsockopt(level, option, value: int)
setsockopt(level, option, value: buffer)
setsockopt(level, option, None, optlen: int)"""
        ...
    def settimeout(self, object, /):
        """settimeout(timeout)"""
        ...
    def shutdown(self, object, /):
        """shutdown(flag)"""
        ...
    timeout: object
    type: object

TCP_CC_INFO: int
TCP_CONGESTION: int
TCP_CORK: int
TCP_DEFER_ACCEPT: int
TCP_FASTOPEN: int
TCP_FASTOPEN_CONNECT: int
TCP_FASTOPEN_KEY: int
TCP_FASTOPEN_NO_COOKIE: int
TCP_INFO: int
TCP_INQ: int
TCP_KEEPCNT: int
TCP_KEEPIDLE: int
TCP_KEEPINTVL: int
TCP_LINGER2: int
TCP_MAXSEG: int
TCP_MD5SIG: int
TCP_MD5SIG_EXT: int
TCP_NODELAY: int
TCP_NOTSENT_LOWAT: int
TCP_QUEUE_SEQ: int
TCP_QUICKACK: int
TCP_REPAIR: int
TCP_REPAIR_OPTIONS: int
TCP_REPAIR_QUEUE: int
TCP_REPAIR_WINDOW: int
TCP_SAVED_SYN: int
TCP_SAVE_SYN: int
TCP_SYNCNT: int
TCP_THIN_DUPACK: int
TCP_THIN_LINEAR_TIMEOUTS: int
TCP_TIMESTAMP: int
TCP_TX_DELAY: int
TCP_ULP: int
TCP_USER_TIMEOUT: int
TCP_WINDOW_CLAMP: int
TCP_ZEROCOPY_RECEIVE: int
TIPC_ADDR_ID: int
TIPC_ADDR_NAME: int
TIPC_ADDR_NAMESEQ: int
TIPC_CFG_SRV: int
TIPC_CLUSTER_SCOPE: int
TIPC_CONN_TIMEOUT: int
TIPC_CRITICAL_IMPORTANCE: int
TIPC_DEST_DROPPABLE: int
TIPC_HIGH_IMPORTANCE: int
TIPC_IMPORTANCE: int
TIPC_LOW_IMPORTANCE: int
TIPC_MEDIUM_IMPORTANCE: int
TIPC_NODE_SCOPE: int
TIPC_PUBLISHED: int
TIPC_SRC_DROPPABLE: int
TIPC_SUBSCR_TIMEOUT: int
TIPC_SUB_CANCEL: int
TIPC_SUB_PORTS: int
TIPC_SUB_SERVICE: int
TIPC_TOP_SRV: int
TIPC_WAIT_FOREVER: int
TIPC_WITHDRAWN: int
TIPC_ZONE_SCOPE: int
UDPLITE_RECV_CSCOV: int
UDPLITE_SEND_CSCOV: int
VMADDR_CID_ANY: int
VMADDR_CID_HOST: int
VMADDR_CID_LOCAL: int
VMADDR_PORT_ANY: int
VM_SOCKETS_INVALID_VERSION: int
def close(object, /):
    """close(integer) -> None"""
    ...

def create_connection(address, timeout = ..., source_address = ..., *, all_errors = ...):
    """Connect to *address* and return the socket object."""
    ...

def create_server(address, *, family = ..., backlog = ..., reuse_port = ..., dualstack_ipv6 = ...):
    """Convenience function which creates a SOCK_STREAM type socket
bound to *address* (a 2-tuple (host, port)) and return the socket
object."""
    ...

def dup(object, /):
    """dup(integer) -> integer"""
    ...

class error(Exception):
    """Base class for I/O related errors."""
    def __init__(self, /, *args, **kwargs):
        """Initialize self.  See help(type(self)) for accurate signature."""
        ...
    characters_written: object
    errno: object
    filename: object
    filename2: object
    strerror: object

def fromfd(fd, family, type, proto = ...):
    """fromfd(fd, family, type[, proto]) -> socket object"""
    ...

class gaierror(OSError):
    """Base class for I/O related errors."""
    ...

def getaddrinfo(host, port, family = ..., type = ..., proto = ..., flags = ...):
    """Resolve host and port into list of address info entries."""
    ...

def getdefaulttimeout():
    """getdefaulttimeout() -> timeout"""
    ...

def getfqdn(name = ...):
    """Get fully qualified domain name from name."""
    ...

def gethostbyaddr(*args, **kwargs):
    """gethostbyaddr(host) -> (name, aliaslist, addresslist)"""
    ...

def gethostbyname(*args, **kwargs):
    """gethostbyname(host) -> address"""
    ...

def gethostbyname_ex(*args, **kwargs):
    """gethostbyname_ex(host) -> (name, aliaslist, addresslist)"""
    ...

def gethostname():
    """gethostname() -> string"""
    ...

def getnameinfo(*args, **kwargs):
    """getnameinfo(sockaddr, flags) --> (host, port)"""
    ...

def getprotobyname(*args, **kwargs):
    """getprotobyname(name) -> integer"""
    ...

def getservbyname(*args, **kwargs):
    """getservbyname(servicename[, protocolname]) -> integer"""
    ...

def getservbyport(*args, **kwargs):
    """getservbyport(port[, protocolname]) -> string"""
    ...

def has_dualstack_ipv6():
    """Return True if the platform supports creating a SOCK_STREAM socket
which can handle both AF_INET and AF_INET6 (IPv4 / IPv6) connections."""
    ...

has_ipv6: bool
class herror(OSError):
    """Base class for I/O related errors."""
    ...

def htonl(integer, /):
    """Convert a 32-bit unsigned integer from host to network byte order."""
    ...

def htons(integer, /):
    """Convert a 16-bit unsigned integer from host to network byte order."""
    ...

def if_indextoname(if_index, /):
    """Returns the interface name corresponding to the interface index if_index."""
    ...

def if_nameindex():
    """if_nameindex()"""
    ...

def if_nametoindex(oname, /):
    """Returns the interface index corresponding to the interface name if_name."""
    ...

def inet_aton(ip_addr, /):
    """Convert an IP address in string format (123.45.67.89) to the 32-bit packed binary format used in low-level network functions."""
    ...

def inet_ntoa(packed_ip, /):
    """Convert an IP address from 32-bit packed binary format to string format."""
    ...

def inet_ntop(*args, **kwargs):
    """inet_ntop(af, packed_ip) -> string formatted IP address"""
    ...

def inet_pton(*args, **kwargs):
    """inet_pton(af, ip) -> packed IP address string"""
    ...

def ntohl(integer, /):
    """Convert a 32-bit unsigned integer from network to host byte order."""
    ...

def ntohs(integer, /):
    """Convert a 16-bit unsigned integer from network to host byte order."""
    ...

def recv_fds(sock, bufsize, maxfds, flags = ...):
    """recv_fds(sock, bufsize, maxfds[, flags]) -> (data, list of file
descriptors, msg_flags, address)"""
    ...

def send_fds(sock, buffers, fds, flags = ..., address = ...):
    """send_fds(sock, buffers, fds[, flags[, address]]) -> integer"""
    ...

def setdefaulttimeout(object, /):
    """setdefaulttimeout(timeout)"""
    ...

def sethostname(*args, **kwargs):
    """sethostname(name)"""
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

def socketpair(family = ..., type = ..., proto = ...):
    """socketpair([family[, type[, proto]]]) -> (socket object, socket object)
Create a pair of socket objects from the sockets returned by the platform
socketpair() function.
The arguments are the same as for socket() except the default family is AF_UNIX
if defined on the platform; otherwise, the default is AF_INET."""
    ...

class timeout(OSError):
    """Timeout expired."""
    ...
