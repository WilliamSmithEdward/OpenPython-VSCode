# Generated from CPython 3.14.10 (PSF License).

class Handlers(IntEnum):
    """An enumeration."""
    SIG_DFL: object
    SIG_IGN: object

ITIMER_PROF: int
ITIMER_REAL: int
ITIMER_VIRTUAL: int
class ItimerError(OSError):
    """Base class for I/O related errors."""
    ...

NSIG: int
SIGABRT: object
SIGALRM: object
SIGBUS: object
SIGCHLD: object
SIGCLD: object
SIGCONT: object
SIGFPE: object
SIGHUP: object
SIGILL: object
SIGINT: object
SIGIO: object
SIGIOT: object
SIGKILL: object
SIGPIPE: object
SIGPOLL: object
SIGPROF: object
SIGPWR: object
SIGQUIT: object
SIGRTMAX: object
SIGRTMIN: object
SIGSEGV: object
SIGSTKFLT: object
SIGSTOP: object
SIGSYS: object
SIGTERM: object
SIGTRAP: object
SIGTSTP: object
SIGTTIN: object
SIGTTOU: object
SIGURG: object
SIGUSR1: object
SIGUSR2: object
SIGVTALRM: object
SIGWINCH: object
SIGXCPU: object
SIGXFSZ: object
SIG_BLOCK: object
SIG_DFL: object
SIG_IGN: object
SIG_SETMASK: object
SIG_UNBLOCK: object
class Sigmasks(IntEnum):
    """An enumeration."""
    SIG_BLOCK: object
    SIG_SETMASK: object
    SIG_UNBLOCK: object

class Signals(IntEnum):
    """An enumeration."""
    SIGABRT: object
    SIGALRM: object
    SIGBUS: object
    SIGCHLD: object
    SIGCLD: object
    SIGCONT: object
    SIGFPE: object
    SIGHUP: object
    SIGILL: object
    SIGINT: object
    SIGIO: object
    SIGIOT: object
    SIGKILL: object
    SIGPIPE: object
    SIGPOLL: object
    SIGPROF: object
    SIGPWR: object
    SIGQUIT: object
    SIGRTMAX: object
    SIGRTMIN: object
    SIGSEGV: object
    SIGSTKFLT: object
    SIGSTOP: object
    SIGSYS: object
    SIGTERM: object
    SIGTRAP: object
    SIGTSTP: object
    SIGTTIN: object
    SIGTTOU: object
    SIGURG: object
    SIGUSR1: object
    SIGUSR2: object
    SIGVTALRM: object
    SIGWINCH: object
    SIGXCPU: object
    SIGXFSZ: object

def alarm(seconds, /):
    """Arrange for SIGALRM to arrive after the given number of seconds."""
    ...

def default_int_handler(signalnum, frame, /):
    """The default handler for SIGINT installed by Python."""
    ...

def getitimer(which, /):
    """Returns current value of given itimer."""
    ...

def getsignal(signalnum):
    """Return the current action for the given signal."""
    ...

def pause():
    """Wait until a signal arrives."""
    ...

def pidfd_send_signal(pidfd, signalnum, siginfo = ..., flags = ..., /):
    """Send a signal to a process referred to by a pid file descriptor."""
    ...

def pthread_kill(thread_id, signalnum, /):
    """Send a signal to a thread."""
    ...

def pthread_sigmask(how, mask):
    """Fetch and/or change the signal mask of the calling thread."""
    ...

def raise_signal(signalnum, /):
    """Send a signal to the executing process."""
    ...

def set_wakeup_fd(fd, /, *, warn_on_full_buffer = ...):
    """Sets the fd to be written to (with the signal number) when a signal comes in."""
    ...

def setitimer(which, seconds, interval = ..., /):
    """Sets given itimer (one of ITIMER_REAL, ITIMER_VIRTUAL or ITIMER_PROF)."""
    ...

def siginterrupt(signalnum, flag, /):
    """Change system call restart behaviour."""
    ...

def signal(signalnum, handler):
    """Set the action for the given signal."""
    ...

def sigpending():
    """Examine pending signals."""
    ...

def sigtimedwait(sigset, timeout, /):
    """Like sigwaitinfo(), but with a timeout."""
    ...

def sigwait(sigset):
    """Wait for a signal."""
    ...

def sigwaitinfo(sigset, /):
    """Wait synchronously until one of the signals in *sigset* is delivered."""
    ...

def strsignal(signalnum, /):
    """Return the system description of the given signal."""
    ...

class struct_siginfo(tuple):
    """struct_siginfo: Result from sigwaitinfo or sigtimedwait."""
    n_fields: int
    n_sequence_fields: int
    n_unnamed_fields: int
    si_band: object
    si_code: object
    si_errno: object
    si_pid: object
    si_signo: object
    si_status: object
    si_uid: object

def valid_signals():
    """Return a set of valid signal numbers on this platform."""
    ...
