# Generated from CPython 3.14.10 (PSF License).
"""This module tries to retrieve as much platform-identifying data as
possible. It makes this information available via function APIs."""

class AndroidVer(tuple):
    """AndroidVer(release, api_level, manufacturer, model, device, is_emulator)"""
    api_level: object
    device: object
    is_emulator: object
    manufacturer: object
    model: object
    release: object

class IOSVersionInfo(tuple):
    """IOSVersionInfo(system, release, model, is_simulator)"""
    is_simulator: object
    model: object
    release: object
    system: object

def android_ver(release = ..., api_level = ..., manufacturer = ..., model = ..., device = ..., is_emulator = ...): ...

def architecture(executable = ..., bits = ..., linkage = ...):
    """Queries the given executable (defaults to the Python interpreter
binary) for various architecture information."""
    ...

def freedesktop_os_release():
    """Return operation system identification from freedesktop.org os-release"""
    ...

def invalidate_caches():
    """Invalidate the cached results."""
    ...

def ios_ver(system = ..., release = ..., model = ..., is_simulator = ...):
    """Get iOS version information, and return it as a namedtuple:
    (system, release, model, is_simulator)."""
    ...

def java_ver(release = ..., vendor = ..., vminfo = ..., osinfo = ...):
    """Version interface for Jython."""
    ...

def libc_ver(executable = ..., lib = ..., version = ..., chunksize = ...):
    """Tries to determine the libc version that the file executable
(which defaults to the Python interpreter) is linked against."""
    ...

def mac_ver(release = ..., versioninfo = ..., machine = ...):
    """Get macOS version information and return it as tuple (release,
versioninfo, machine) with versioninfo being a tuple (version,
dev_stage, non_release_version)."""
    ...

def machine():
    """Returns the machine type, e.g. 'i386'"""
    ...

def node():
    """Returns the computer's network name (which may not be fully
qualified)"""
    ...

def platform(aliased = ..., terse = ...):
    """Returns a single string identifying the underlying platform
with as much useful information as possible (but no more :)."""
    ...

def processor():
    """Returns the (true) processor name, e.g. 'amdk6'"""
    ...

def python_branch():
    """Returns a string identifying the Python implementation
branch."""
    ...

def python_build():
    """Returns a tuple (buildno, builddate) stating the Python
build number and date as strings."""
    ...

def python_compiler():
    """Returns a string identifying the compiler used for compiling
Python."""
    ...

def python_implementation():
    """Returns a string identifying the Python implementation."""
    ...

def python_revision():
    """Returns a string identifying the Python implementation
revision."""
    ...

def python_version():
    """Returns the Python version as string 'major.minor.patchlevel'"""
    ...

def python_version_tuple():
    """Returns the Python version as tuple (major, minor, patchlevel)
of strings."""
    ...

def release():
    """Returns the system's release, e.g. '2.2.0' or 'NT'"""
    ...

def system():
    """Returns the system/OS name, e.g. 'Linux', 'Windows' or 'Java'."""
    ...

def system_alias(system, release, version):
    """Returns (system, release, version) aliased to common
marketing names used for some systems."""
    ...

def uname():
    """Fairly portable uname interface. Returns a tuple
of strings (system, node, release, version, machine, processor)
identifying the underlying platform."""
    ...

class uname_result(uname_result_base):
    """A uname_result that's largely compatible with a
simple namedtuple except that 'processor' is
resolved late and cached to avoid calling "uname"
except when needed."""
    def __getitem__(self, key):
        """Return self[key]."""
        ...
    def __iter__(self):
        """Implement iter(self)."""
        ...
    def __len__(self):
        """Return len(self)."""
        ...
    processor: object

def version():
    """Returns the system's release version, e.g. '#3 on degas'"""
    ...

def win32_edition(): ...

def win32_is_iot(): ...

def win32_ver(release = ..., version = ..., csd = ..., ptype = ...): ...
