# Generated from CPython 3.15.2 (PSF License).
"""OS routines for NT or Posix depending on what system we're on."""

AT_NO_AUTOMOUNT: int
AT_STATX_DONT_SYNC: int
AT_STATX_FORCE_SYNC: int
AT_STATX_SYNC_AS_STAT: int
CLD_CONTINUED: int
CLD_DUMPED: int
CLD_EXITED: int
CLD_KILLED: int
CLD_STOPPED: int
CLD_TRAPPED: int
CLONE_FILES: int
CLONE_FS: int
CLONE_NEWCGROUP: int
CLONE_NEWIPC: int
CLONE_NEWNET: int
CLONE_NEWNS: int
CLONE_NEWPID: int
CLONE_NEWTIME: int
CLONE_NEWUSER: int
CLONE_NEWUTS: int
CLONE_SIGHAND: int
CLONE_SYSVSEM: int
CLONE_THREAD: int
CLONE_VM: int
class DirEntry:
    def inode(self, /):
        """Return inode of the entry; cached per entry."""
        ...
    def is_dir(self, /, *, follow_symlinks = ...):
        """Return True if the entry is a directory; cached per entry."""
        ...
    def is_file(self, /, *, follow_symlinks = ...):
        """Return True if the entry is a file; cached per entry."""
        ...
    def is_junction(self, /):
        """Return True if the entry is a junction; cached per entry."""
        ...
    def is_symlink(self, /):
        """Return True if the entry is a symbolic link; cached per entry."""
        ...
    name: object
    path: object
    def stat(self, /, *, follow_symlinks = ...):
        """Return stat_result object for the entry; cached per entry."""
        ...

EFD_CLOEXEC: int
EFD_NONBLOCK: int
EFD_SEMAPHORE: int
EX_CANTCREAT: int
EX_CONFIG: int
EX_DATAERR: int
EX_IOERR: int
EX_NOHOST: int
EX_NOINPUT: int
EX_NOPERM: int
EX_NOUSER: int
EX_OK: int
EX_OSERR: int
EX_OSFILE: int
EX_PROTOCOL: int
EX_SOFTWARE: int
EX_TEMPFAIL: int
EX_UNAVAILABLE: int
EX_USAGE: int
F_LOCK: int
F_OK: int
F_TEST: int
F_TLOCK: int
F_ULOCK: int
GRND_NONBLOCK: int
GRND_RANDOM: int
MFD_ALLOW_SEALING: int
MFD_CLOEXEC: int
MFD_HUGETLB: int
MFD_HUGE_16GB: int
MFD_HUGE_16MB: int
MFD_HUGE_1GB: int
MFD_HUGE_1MB: int
MFD_HUGE_256MB: int
MFD_HUGE_2GB: int
MFD_HUGE_2MB: int
MFD_HUGE_32MB: int
MFD_HUGE_512KB: int
MFD_HUGE_512MB: int
MFD_HUGE_64KB: int
MFD_HUGE_8MB: int
MFD_HUGE_MASK: int
MFD_HUGE_SHIFT: int
NGROUPS_MAX: int
NODEV: int
O_ACCMODE: int
O_APPEND: int
O_ASYNC: int
O_CLOEXEC: int
O_CREAT: int
O_DIRECT: int
O_DIRECTORY: int
O_DSYNC: int
O_EXCL: int
O_FSYNC: int
O_LARGEFILE: int
O_NDELAY: int
O_NOATIME: int
O_NOCTTY: int
O_NOFOLLOW: int
O_NONBLOCK: int
O_PATH: int
O_RDONLY: int
O_RDWR: int
O_RSYNC: int
O_SYNC: int
O_TMPFILE: int
O_TRUNC: int
O_WRONLY: int
PIDFD_NONBLOCK: int
POSIX_FADV_DONTNEED: int
POSIX_FADV_NOREUSE: int
POSIX_FADV_NORMAL: int
POSIX_FADV_RANDOM: int
POSIX_FADV_SEQUENTIAL: int
POSIX_FADV_WILLNEED: int
POSIX_SPAWN_CLOSE: int
POSIX_SPAWN_CLOSEFROM: int
POSIX_SPAWN_DUP2: int
POSIX_SPAWN_OPEN: int
PRIO_PGRP: int
PRIO_PROCESS: int
PRIO_USER: int
P_ALL: int
P_NOWAIT: int
P_NOWAITO: int
P_PGID: int
P_PID: int
P_PIDFD: int
P_WAIT: int
RTLD_DEEPBIND: int
RTLD_GLOBAL: int
RTLD_LAZY: int
RTLD_LOCAL: int
RTLD_NODELETE: int
RTLD_NOLOAD: int
RTLD_NOW: int
RWF_APPEND: int
RWF_ATOMIC: int
RWF_DSYNC: int
RWF_HIPRI: int
RWF_NOWAIT: int
RWF_SYNC: int
R_OK: int
SCHED_BATCH: int
SCHED_DEADLINE: int
SCHED_FIFO: int
SCHED_IDLE: int
SCHED_NORMAL: int
SCHED_OTHER: int
SCHED_RESET_ON_FORK: int
SCHED_RR: int
SEEK_CUR: int
SEEK_DATA: int
SEEK_END: int
SEEK_HOLE: int
SEEK_SET: int
SPLICE_F_MORE: int
SPLICE_F_MOVE: int
SPLICE_F_NONBLOCK: int
STATX_ATIME: int
STATX_BASIC_STATS: int
STATX_BLOCKS: int
STATX_BTIME: int
STATX_CTIME: int
STATX_DIOALIGN: int
STATX_GID: int
STATX_INO: int
STATX_MNT_ID: int
STATX_MNT_ID_UNIQUE: int
STATX_MODE: int
STATX_MTIME: int
STATX_NLINK: int
STATX_SIZE: int
STATX_SUBVOL: int
STATX_TYPE: int
STATX_UID: int
STATX_WRITE_ATOMIC: int
ST_APPEND: int
ST_MANDLOCK: int
ST_NOATIME: int
ST_NODEV: int
ST_NODIRATIME: int
ST_NOEXEC: int
ST_NOSUID: int
ST_RDONLY: int
ST_RELATIME: int
ST_SYNCHRONOUS: int
ST_WRITE: int
TFD_CLOEXEC: int
TFD_NONBLOCK: int
TFD_TIMER_ABSTIME: int
TFD_TIMER_CANCEL_ON_SET: int
TMP_MAX: int
WCONTINUED: int
def WCOREDUMP(status, /):
    """Return True if the process returning status was dumped to a core file."""
    ...

WEXITED: int
def WEXITSTATUS(status):
    """Return the process return code from status."""
    ...

def WIFCONTINUED(status):
    """Return True if a particular process was continued from a job control stop."""
    ...

def WIFEXITED(status):
    """Return True if the process returning status exited via the exit() system call."""
    ...

def WIFSIGNALED(status):
    """Return True if the process returning status was terminated by a signal."""
    ...

def WIFSTOPPED(status):
    """Return True if the process returning status was stopped."""
    ...

WNOHANG: int
WNOWAIT: int
WSTOPPED: int
def WSTOPSIG(status):
    """Return the signal that stopped the process that provided the status value."""
    ...

def WTERMSIG(status):
    """Return the signal that terminated the process that provided the status value."""
    ...

WUNTRACED: int
W_OK: int
XATTR_CREATE: int
XATTR_REPLACE: int
XATTR_SIZE_MAX: int
X_OK: int
def abort():
    """Abort the interpreter immediately."""
    ...

def access(path, mode, *, dir_fd = ..., effective_ids = ..., follow_symlinks = ...):
    """Use the real uid/gid to test for access to a path."""
    ...

altsep: object
def chdir(path):
    """Change the current working directory to the specified path."""
    ...

def chmod(*args, **kwargs):
    """Change the access permissions of a file."""
    ...

def chown(path, uid, gid, *, dir_fd = ..., follow_symlinks = ...):
    """Change the owner and group id of path to the numeric uid and gid."""
    ...

def chroot(path):
    """Change root directory to path."""
    ...

def close(fd):
    """Close a file descriptor."""
    ...

def closerange(fd_low, fd_high, /):
    """Closes all file descriptors in [fd_low, fd_high), ignoring errors."""
    ...

def confstr(name, /):
    """Return a string-valued system configuration variable."""
    ...

confstr_names: dict
def copy_file_range(src, dst, count, offset_src = ..., offset_dst = ...):
    """Copy count bytes from one file descriptor to another."""
    ...

def cpu_count():
    """Return the number of logical CPUs in the system."""
    ...

def ctermid():
    """Return the name of the controlling terminal for this process."""
    ...

curdir: str
defpath: str
def device_encoding(fd):
    """Return a string describing the encoding of a terminal's file descriptor."""
    ...

devnull: str
def dup(fd, /):
    """Return a duplicate of a file descriptor."""
    ...

def dup2(fd, fd2, inheritable = ...):
    """Duplicate file descriptor."""
    ...

environ: object
environb: object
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

def eventfd(initval, flags = ...):
    """Creates and returns an event notification file descriptor."""
    ...

def eventfd_read(fd):
    """Read eventfd value"""
    ...

def eventfd_write(fd, value):
    """Write eventfd value."""
    ...

def execl(file, *args):
    """execl(file, *args)"""
    ...

def execle(file, *args):
    """execle(file, *args, env)"""
    ...

def execlp(file, *args):
    """execlp(file, *args)"""
    ...

def execlpe(file, *args):
    """execlpe(file, *args, env)"""
    ...

def execv(path, argv, /):
    """Execute an executable path with arguments, replacing current process."""
    ...

def execve(path, argv, env):
    """Execute an executable path with arguments, replacing current process."""
    ...

def execvp(file, args):
    """execvp(file, args)"""
    ...

def execvpe(file, args, env):
    """execvpe(file, args, env)"""
    ...

extsep: str
def fchdir(fd):
    """Change to the directory of the given file descriptor."""
    ...

def fchmod(fd, mode):
    """Change the access permissions of the file given by file descriptor fd."""
    ...

def fchown(fd, uid, gid):
    """Change the owner and group id of the file specified by file descriptor."""
    ...

def fdatasync(fd):
    """Force write of fd to disk without forcing update of metadata."""
    ...

def fdopen(fd, mode = ..., buffering = ..., encoding = ..., *args, **kwargs): ...

def fork():
    """Fork a child process."""
    ...

def forkpty():
    """Fork a new process with a new pseudo-terminal as controlling tty."""
    ...

def fpathconf(fd, name, /):
    """Return the configuration limit name for the file descriptor fd."""
    ...

def fsdecode(filename):
    """Decode filename (an os.PathLike, bytes, or str) from the filesystem
encoding with 'surrogateescape' error handler, return str unchanged. On
Windows, use 'strict' error handler if the file system encoding is
'mbcs' (which is the default encoding)."""
    ...

def fsencode(filename):
    """Encode filename (an os.PathLike, bytes, or str) to the filesystem
encoding with 'surrogateescape' error handler, return bytes unchanged.
On Windows, use 'strict' error handler if the file system encoding is
'mbcs' (which is the default encoding)."""
    ...

def fspath(path):
    """Return the file system path representation of the object."""
    ...

def fstat(fd):
    """Perform a stat system call on the given file descriptor."""
    ...

def fstatvfs(fd, /):
    """Perform an fstatvfs system call on the given fd."""
    ...

def fsync(fd):
    """Force write of fd to disk."""
    ...

def ftruncate(fd, length, /):
    """Truncate a file, specified by file descriptor, to a specific length."""
    ...

def fwalk(top = ..., topdown = ..., onerror = ..., *, follow_symlinks = ..., dir_fd = ...):
    """Directory tree generator."""
    ...

def get_blocking(fd, /):
    """Get the blocking mode of the file descriptor."""
    ...

def get_exec_path(env = ...):
    """Returns the sequence of directories that will be searched for the
named executable (similar to a shell) when launching a process."""
    ...

def get_inheritable(fd, /):
    """Get the close-on-exe flag of the specified file descriptor."""
    ...

def get_terminal_size(*args, **kwargs):
    """Return the size of the terminal window as (columns, lines)."""
    ...

def getcwd():
    """Return a unicode string representing the current working directory."""
    ...

def getcwdb():
    """Return a bytes string representing the current working directory."""
    ...

def getegid():
    """Return the current process's effective group id."""
    ...

def getenv(key, default = ...):
    """Get an environment variable, return None if it doesn't exist.
The optional second argument can specify an alternate default.
key, default and the result are str."""
    ...

def getenvb(key, default = ...):
    """Get an environment variable, return None if it doesn't exist.
The optional second argument can specify an alternate default.
key, default and the result are bytes."""
    ...

def geteuid():
    """Return the current process's effective user id."""
    ...

def getgid():
    """Return the current process's group id."""
    ...

def getgrouplist(user, group, /):
    """Returns a list of groups to which a user belongs."""
    ...

def getgroups():
    """Return list of supplemental group IDs for the process."""
    ...

def getloadavg():
    """Return average recent system load information."""
    ...

def getlogin():
    """Return the actual login name."""
    ...

def getpgid(pid):
    """Call the system call getpgid(), and return the result."""
    ...

def getpgrp():
    """Return the current process group id."""
    ...

def getpid():
    """Return the current process id."""
    ...

def getppid():
    """Return the parent's process id."""
    ...

def getpriority(which, who):
    """Return program scheduling priority."""
    ...

def getrandom(size, flags = ...):
    """Obtain a series of random bytes."""
    ...

def getresgid():
    """Return a tuple of the current process's real, effective, and saved group ids."""
    ...

def getresuid():
    """Return a tuple of the current process's real, effective, and saved user ids."""
    ...

def getsid(pid, /):
    """Call the system call getsid(pid) and return the result."""
    ...

def getuid():
    """Return the current process's user id."""
    ...

def getxattr(path, attribute, *, follow_symlinks = ...):
    """Return the value of extended attribute attribute on path."""
    ...

def grantpt(fd, /):
    """Grant access to the slave pseudo-terminal device."""
    ...

def initgroups(username, gid, /):
    """Initialize the group access list."""
    ...

def isatty(fd, /):
    """Return True if the fd is connected to a terminal."""
    ...

def kill(pid, signal, /):
    """Kill a process with a signal."""
    ...

def killpg(pgid, signal, /):
    """Kill a process group with a signal."""
    ...

def lchown(path, uid, gid):
    """Change the owner and group id of path to the numeric uid and gid."""
    ...

linesep: str
def link(*args, **kwargs):
    """Create a hard link to a file."""
    ...

def listdir(path = ...):
    """Return a list containing the names of the files in the directory."""
    ...

def listxattr(path = ..., *, follow_symlinks = ...):
    """Return a list of extended attributes on path."""
    ...

def lockf(fd, command, length, /):
    """Apply, test or remove a POSIX lock on an open file descriptor."""
    ...

def login_tty(fd, /):
    """Prepare the tty of which fd is a file descriptor for a new login session."""
    ...

def lseek(fd, position, whence, /):
    """Set the position of a file descriptor.  Return the new position."""
    ...

def lstat(path, *, dir_fd = ...):
    """Perform a stat system call on the given path, without following symbolic links."""
    ...

def major(device, /):
    """Extracts a device major number from a raw device number."""
    ...

def makedev(major, minor, /):
    """Composes a raw device number from the major and minor device numbers."""
    ...

def makedirs(name, mode = ..., exist_ok = ..., *, parent_mode = ...):
    """makedirs(name [, mode=0o777][, exist_ok=False][, parent_mode=None])"""
    ...

def memfd_create(name, flags = ...): ...

def minor(device, /):
    """Extracts a device minor number from a raw device number."""
    ...

def mkdir(path, mode = ..., *, dir_fd = ...):
    """Create a directory."""
    ...

def mkfifo(path, mode = ..., *, dir_fd = ...):
    """Create a "fifo" (a POSIX named pipe)."""
    ...

def mknod(path, mode = ..., device = ..., *, dir_fd = ...):
    """Create a node in the file system."""
    ...

name: str
def nice(increment, /):
    """Add increment to the priority of process and return the new priority."""
    ...

def open(path, flags, mode = ..., *, dir_fd = ...):
    """Open a file for low level IO.  Returns a file descriptor (integer)."""
    ...

def openpty():
    """Open a pseudo-terminal."""
    ...

pardir: str
def pathconf(path, name):
    """Return the configuration limit name for the file or directory path."""
    ...

pathconf_names: dict
pathsep: str
def pidfd_open(pid, flags = ...):
    """Return a file descriptor referring to the process *pid*."""
    ...

def pipe():
    """Create a pipe."""
    ...

def pipe2(flags, /):
    """Create a pipe with flags set atomically."""
    ...

def popen(cmd, mode = ..., buffering = ...): ...

def posix_fadvise(fd, offset, length, advice, /):
    """Announce an intention to access data in a specific pattern."""
    ...

def posix_fallocate(fd, offset, length, /):
    """Ensure a file has allocated at least a particular number of bytes on disk."""
    ...

def posix_openpt(oflag, /):
    """Open and return a file descriptor for a master pseudo-terminal device."""
    ...

def posix_spawn(path, argv, env, /, *, file_actions = ..., setpgroup = ..., resetids = ..., setsid = ..., setsigmask = ..., setsigdef = ..., scheduler = ...):
    """Execute the program specified by path in a new process."""
    ...

def posix_spawnp(path, argv, env, /, *, file_actions = ..., setpgroup = ..., resetids = ..., setsid = ..., setsigmask = ..., setsigdef = ..., scheduler = ...):
    """Execute the program specified by path in a new process."""
    ...

def pread(fd, length, offset, /):
    """Read a number of bytes from a file descriptor starting at a particular offset."""
    ...

def preadv(fd, buffers, offset, flags = ..., /):
    """Reads from a file descriptor into a number of mutable bytes-like objects."""
    ...

def ptsname(fd, /):
    """Return the name of the slave pseudo-terminal device."""
    ...

def putenv(name, value, /):
    """Change or add an environment variable."""
    ...

def pwrite(fd, buffer, offset, /):
    """Write bytes to a file descriptor starting at a particular offset."""
    ...

def pwritev(fd, buffers, offset, flags = ..., /):
    """Writes the contents of bytes-like objects to a file descriptor at a given offset."""
    ...

def read(fd, length, /):
    """Read from a file descriptor.  Returns a bytes object."""
    ...

def readinto(fd, buffer, /):
    """Read into a buffer object from a file descriptor."""
    ...

def readlink(path, *, dir_fd = ...):
    """Return a string representing the path to which the symbolic link points."""
    ...

def readv(fd, buffers, /):
    """Read from a file descriptor fd into an iterable of buffers."""
    ...

def register_at_fork(*args, **kwargs):
    """Register callables to be called when forking a new process."""
    ...

def reload_environ(): ...

def remove(path, *, dir_fd = ...):
    """Remove a file (same as unlink())."""
    ...

def removedirs(name):
    """removedirs(name)"""
    ...

def removexattr(path, attribute, *, follow_symlinks = ...):
    """Remove extended attribute attribute on path."""
    ...

def rename(src, dst, *, src_dir_fd = ..., dst_dir_fd = ...):
    """Rename a file or directory."""
    ...

def renames(old, new):
    """renames(old, new)"""
    ...

def replace(src, dst, *, src_dir_fd = ..., dst_dir_fd = ...):
    """Rename a file or directory, overwriting the destination."""
    ...

def rmdir(path, *, dir_fd = ...):
    """Remove a directory."""
    ...

def scandir(path = ...):
    """Return an iterator of DirEntry objects for given path."""
    ...

def sched_get_priority_max(policy):
    """Get the maximum scheduling priority for policy."""
    ...

def sched_get_priority_min(policy):
    """Get the minimum scheduling priority for policy."""
    ...

def sched_getaffinity(pid, /):
    """Return the affinity of the process identified by pid (or the current process if zero)."""
    ...

def sched_getparam(pid, /):
    """Returns scheduling parameters for the process identified by pid."""
    ...

def sched_getscheduler(pid, /):
    """Get the scheduling policy for the process identified by pid."""
    ...

class sched_param(tuple):
    """Currently has only one field: sched_priority"""
    n_fields: int
    n_sequence_fields: int
    n_unnamed_fields: int
    sched_priority: object

def sched_rr_get_interval(pid, /):
    """Return the round-robin quantum for the process identified by pid, in seconds."""
    ...

def sched_setaffinity(pid, mask, /):
    """Set the CPU affinity of the process identified by pid to mask."""
    ...

def sched_setparam(pid, param, /):
    """Set scheduling parameters for the process identified by pid."""
    ...

def sched_setscheduler(pid, policy, param, /):
    """Set the scheduling policy for the process identified by pid."""
    ...

def sched_yield():
    """Voluntarily relinquish the CPU."""
    ...

def sendfile(out_fd, in_fd, offset, count):
    """Copy count bytes from file descriptor in_fd to file descriptor out_fd."""
    ...

sep: str
def set_blocking(fd, blocking, /):
    """Set the blocking mode of the specified file descriptor."""
    ...

def set_inheritable(fd, inheritable, /):
    """Set the inheritable flag of the specified file descriptor."""
    ...

def setegid(egid, /):
    """Set the current process's effective group id."""
    ...

def seteuid(euid, /):
    """Set the current process's effective user id."""
    ...

def setgid(gid, /):
    """Set the current process's group id."""
    ...

def setgroups(groups, /):
    """Set the groups of the current process to list."""
    ...

def setns(fd, nstype = ...):
    """Move the calling thread into different namespaces."""
    ...

def setpgid(pid, pgrp, /):
    """Call the system call setpgid(pid, pgrp)."""
    ...

def setpgrp():
    """Make the current process the leader of its process group."""
    ...

def setpriority(which, who, priority):
    """Set program scheduling priority."""
    ...

def setregid(rgid, egid, /):
    """Set the current process's real and effective group ids."""
    ...

def setresgid(rgid, egid, sgid, /):
    """Set the current process's real, effective, and saved group ids."""
    ...

def setresuid(ruid, euid, suid, /):
    """Set the current process's real, effective, and saved user ids."""
    ...

def setreuid(ruid, euid, /):
    """Set the current process's real and effective user ids."""
    ...

def setsid():
    """Call the system call setsid()."""
    ...

def setuid(uid, /):
    """Set the current process's user id."""
    ...

def setxattr(path, attribute, value, flags = ..., *, follow_symlinks = ...):
    """Set extended attribute attribute on path to value."""
    ...

def spawnl(mode, file, *args):
    """spawnl(mode, file, *args) -> integer"""
    ...

def spawnle(mode, file, *args):
    """spawnle(mode, file, *args, env) -> integer"""
    ...

def spawnlp(mode, file, *args):
    """spawnlp(mode, file, *args) -> integer"""
    ...

def spawnlpe(mode, file, *args):
    """spawnlpe(mode, file, *args, env) -> integer"""
    ...

def spawnv(mode, file, args):
    """spawnv(mode, file, args) -> integer"""
    ...

def spawnve(mode, file, args, env):
    """spawnve(mode, file, args, env) -> integer"""
    ...

def spawnvp(mode, file, args):
    """spawnvp(mode, file, args) -> integer"""
    ...

def spawnvpe(mode, file, args, env):
    """spawnvpe(mode, file, args, env) -> integer"""
    ...

def splice(src, dst, count, offset_src = ..., offset_dst = ..., flags = ...):
    """Transfer count bytes from one pipe to a descriptor or vice versa."""
    ...

def stat(path, *, dir_fd = ..., follow_symlinks = ...):
    """Perform a stat system call on the given path."""
    ...

class stat_result(tuple):
    """stat_result: Result from stat, fstat, or lstat."""
    n_fields: int
    n_sequence_fields: int
    n_unnamed_fields: int
    st_atime: object
    st_atime_ns: object
    st_blksize: object
    st_blocks: object
    st_ctime: object
    st_ctime_ns: object
    st_dev: object
    st_gid: object
    st_ino: object
    st_mode: object
    st_mtime: object
    st_mtime_ns: object
    st_nlink: object
    st_rdev: object
    st_size: object
    st_uid: object

def statvfs(path):
    """Perform a statvfs system call on the given path."""
    ...

class statvfs_result(tuple):
    """statvfs_result: Result from statvfs or fstatvfs."""
    f_bavail: object
    f_bfree: object
    f_blocks: object
    f_bsize: object
    f_favail: object
    f_ffree: object
    f_files: object
    f_flag: object
    f_frsize: object
    f_fsid: object
    f_namemax: object
    n_fields: int
    n_sequence_fields: int
    n_unnamed_fields: int

def statx(path, mask, *, flags = ..., dir_fd = ..., follow_symlinks = ...):
    """Perform a statx system call on the given path."""
    ...

class statx_result:
    stx_atime: object
    stx_atime_ns: object
    stx_atomic_write_segments_max: object
    stx_atomic_write_unit_max: object
    stx_atomic_write_unit_min: object
    stx_attributes: object
    stx_attributes_mask: object
    stx_blksize: object
    stx_blocks: object
    stx_btime: object
    stx_btime_ns: object
    stx_ctime: object
    stx_ctime_ns: object
    stx_dev: object
    stx_dev_major: object
    stx_dev_minor: object
    stx_dio_mem_align: object
    stx_dio_offset_align: object
    stx_gid: object
    stx_ino: object
    stx_mask: object
    stx_mnt_id: object
    stx_mode: object
    stx_mtime: object
    stx_mtime_ns: object
    stx_nlink: object
    stx_rdev: object
    stx_rdev_major: object
    stx_rdev_minor: object
    stx_size: object
    stx_subvol: object
    stx_uid: object

def strerror(code, /):
    """Translate an error code to a message string."""
    ...

supports_bytes_environ: bool
def symlink(src, dst, target_is_directory = ..., *, dir_fd = ...):
    """Create a symbolic link pointing to src named dst."""
    ...

def sync():
    """Force write of everything to disk."""
    ...

def sysconf(name, /):
    """Return an integer-valued system configuration variable."""
    ...

sysconf_names: dict
def system(command):
    """Execute the command in a subshell."""
    ...

def tcgetpgrp(fd, /):
    """Return the process group associated with the terminal specified by fd."""
    ...

def tcsetpgrp(fd, pgid, /):
    """Set the process group associated with the terminal specified by fd."""
    ...

class terminal_size(tuple):
    """A tuple of (columns, lines) for holding terminal window size"""
    columns: object
    lines: object
    n_fields: int
    n_sequence_fields: int
    n_unnamed_fields: int

def timerfd_create(clockid, /, *, flags = ...):
    """Create and return a timer file descriptor."""
    ...

def timerfd_gettime(fd, /):
    """Return a tuple of a timer file descriptor's (next expiration, interval) in float seconds."""
    ...

def timerfd_gettime_ns(fd, /):
    """Return a tuple of a timer file descriptor's (next expiration, interval) in nanoseconds."""
    ...

def timerfd_settime(fd, /, *, flags = ..., initial = ..., interval = ...):
    """Alter a timer file descriptor's internal timer in seconds."""
    ...

def timerfd_settime_ns(fd, /, *, flags = ..., initial = ..., interval = ...):
    """Alter a timer file descriptor's internal timer in nanoseconds."""
    ...

def times():
    """Return a collection containing process timing information."""
    ...

class times_result(tuple):
    """times_result: Result from os.times()."""
    children_system: object
    children_user: object
    elapsed: object
    n_fields: int
    n_sequence_fields: int
    n_unnamed_fields: int
    system: object
    user: object

def truncate(path, length):
    """Truncate a file, specified by path, to a specific length."""
    ...

def ttyname(fd, /):
    """Return the name of the terminal device connected to 'fd'."""
    ...

def umask(mask, /):
    """Set the current numeric umask and return the previous umask."""
    ...

def uname():
    """Return an object identifying the current operating system."""
    ...

class uname_result(tuple):
    """uname_result: Result from os.uname()."""
    machine: object
    n_fields: int
    n_sequence_fields: int
    n_unnamed_fields: int
    nodename: object
    release: object
    sysname: object
    version: object

def unlink(path, *, dir_fd = ...):
    """Remove a file (same as remove())."""
    ...

def unlockpt(fd, /):
    """Unlock a pseudo-terminal master/slave pair."""
    ...

def unsetenv(name, /):
    """Delete an environment variable."""
    ...

def unshare(flags):
    """Disassociate parts of a process (or thread) execution context."""
    ...

def urandom(size, /):
    """Return a bytes object containing random bytes suitable for cryptographic use."""
    ...

def utime(*args, **kwargs):
    """Set the access and modified time of path."""
    ...

def wait():
    """Wait for completion of a child process."""
    ...

def wait3(options):
    """Wait for completion of a child process."""
    ...

def wait4(pid, options):
    """Wait for completion of a specific child process."""
    ...

def waitid(idtype, id, options, /):
    """Returns the result of waiting for a process or processes."""
    ...

class waitid_result(tuple):
    """waitid_result: Result from waitid."""
    n_fields: int
    n_sequence_fields: int
    n_unnamed_fields: int
    si_code: object
    si_pid: object
    si_signo: object
    si_status: object
    si_uid: object

def waitpid(pid, options, /):
    """Wait for completion of a given child process."""
    ...

def waitstatus_to_exitcode(status):
    """Convert a wait status to an exit code."""
    ...

def walk(top, topdown = ..., onerror = ..., followlinks = ...):
    """Directory tree generator."""
    ...

def write(fd, data, /):
    """Write a bytes object to a file descriptor."""
    ...

def writev(fd, buffers, /):
    """Iterate over buffers, and write the contents of each to a file descriptor."""
    ...
