# Generated from CPython 3.14.10 (PSF License).
"""Subprocesses with accessible I/O streams"""

class CalledProcessError(SubprocessError):
    """Raised when run() is called with check=True and the process
returns a non-zero exit status."""
    def __init__(self, returncode, cmd, output = ..., stderr = ...):
        """Initialize self.  See help(type(self)) for accurate signature."""
        ...
    @property
    def stdout(self):
        """Alias for output attribute, to match stderr"""
        ...

class CompletedProcess:
    """A process that has finished running."""
    def __init__(self, args, returncode, stdout = ..., stderr = ...):
        """Initialize self.  See help(type(self)) for accurate signature."""
        ...
    def check_returncode(self):
        """Raise CalledProcessError if the exit code is non-zero."""
        ...

DEVNULL: int
PIPE: int
class Popen:
    """Execute a child program in a new process."""
    def __enter__(self): ...
    def __exit__(self, exc_type, value, traceback): ...
    def __init__(self, args, bufsize = ..., executable = ..., stdin = ..., stdout = ..., stderr = ..., preexec_fn = ..., close_fds = ..., shell = ..., cwd = ..., env = ..., universal_newlines = ..., startupinfo = ..., creationflags = ..., restore_signals = ..., start_new_session = ..., pass_fds = ..., *, user = ..., group = ..., extra_groups = ..., encoding = ..., errors = ..., text = ..., umask = ..., pipesize = ..., process_group = ...):
        """Create new Popen instance."""
        ...
    def communicate(self, input = ..., timeout = ...):
        """Interact with process: Send data to stdin and close it.
Read data from stdout and stderr, until end-of-file is
reached.  Wait for process to terminate."""
        ...
    def kill(self):
        """Kill the process with SIGKILL"""
        ...
    def poll(self):
        """Check if child process has terminated. Set and return returncode
attribute."""
        ...
    def send_signal(self, sig):
        """Send a signal to the process."""
        ...
    def terminate(self):
        """Terminate the process with SIGTERM"""
        ...
    @property
    def universal_newlines(self): ...
    def wait(self, timeout = ...):
        """Wait for child process to terminate; returns self.returncode."""
        ...

STDOUT: int
class SubprocessError(Exception):
    """Common base class for all non-exit exceptions."""
    ...

class TimeoutExpired(SubprocessError):
    """This exception is raised when the timeout expires while waiting for a
child process."""
    def __init__(self, cmd, timeout, output = ..., stderr = ...):
        """Initialize self.  See help(type(self)) for accurate signature."""
        ...
    @property
    def stdout(self): ...

def call(*popenargs, timeout = ..., **kwargs):
    """Run command with arguments.  Wait for command to complete or
for timeout seconds, then return the returncode attribute."""
    ...

def check_call(*popenargs, **kwargs):
    """Run command with arguments.  Wait for command to complete.  If
the exit code was zero then return, otherwise raise
CalledProcessError.  The CalledProcessError object will have the
return code in the returncode attribute."""
    ...

def check_output(*popenargs, timeout = ..., **kwargs):
    """Run command with arguments and return its output."""
    ...

def getoutput(cmd, *, encoding = ..., errors = ...):
    """Return output (stdout or stderr) of executing cmd in a shell."""
    ...

def getstatusoutput(cmd, *, encoding = ..., errors = ...):
    """Return (exitcode, output) of executing cmd in a shell."""
    ...

def run(*popenargs, input = ..., capture_output = ..., timeout = ..., check = ..., **kwargs):
    """Run command with arguments and return a CompletedProcess instance."""
    ...
