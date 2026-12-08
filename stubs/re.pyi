# Generated from CPython 3.15.2 (PSF License).
"""Support for regular expressions (RE)."""

A: object
ASCII: object
DOTALL: object
I: object
IGNORECASE: object
L: object
LOCALE: object
M: object
MULTILINE: object
class Match:
    """The result of re.search(), re.prefixmatch(), and re.fullmatch().
Match objects always have a boolean value of True."""
    def __getitem__(self, key, /):
        """Return self[key]."""
        ...
    def end(self, group = ..., /):
        """Return index of the end of the substring matched by group."""
        ...
    endpos: object
    def expand(self, /, template):
        """Return the string obtained by doing backslash substitution on the string template, as done by the sub() method."""
        ...
    def group(self, *args, **kwargs):
        """group([group1, ...]) -> str or tuple.
Return subgroup(s) of the match by indices or names.
For 0 returns the entire match."""
        ...
    def groupdict(self, /, default = ...):
        """Return a dictionary containing all the named subgroups of the match, keyed by the subgroup name."""
        ...
    def groups(self, /, default = ...):
        """Return a tuple containing all the subgroups of the match, from 1."""
        ...
    lastgroup: object
    lastindex: object
    pos: object
    re: object
    regs: object
    def span(self, group = ..., /):
        """For match object m, return the 2-tuple (m.start(group), m.end(group))."""
        ...
    def start(self, group = ..., /):
        """Return index of the start of the substring matched by group."""
        ...
    string: object

NOFLAG: object
class Pattern:
    """Compiled regular expression object."""
    def findall(self, /, string, pos = ..., endpos = ...):
        """Return a list of all non-overlapping matches of pattern in string."""
        ...
    def finditer(self, /, string, pos = ..., endpos = ...):
        """Return an iterator over all non-overlapping matches for the RE pattern in string."""
        ...
    flags: object
    def fullmatch(self, /, string, pos = ..., endpos = ...):
        """Matches against all of the string."""
        ...
    groupindex: object
    groups: object
    def match(self, *args, **kwargs):
        """prefixmatch($self, /, string, pos=0, endpos=sys.maxsize)
--"""
        ...
    pattern: object
    def prefixmatch(self, /, string, pos = ..., endpos = ...):
        """Matches zero or more characters at the beginning of the string."""
        ...
    def scanner(self, /, string, pos = ..., endpos = ...): ...
    def search(self, /, string, pos = ..., endpos = ...):
        """Scan through string looking for a match, and return a corresponding match object instance."""
        ...
    def split(self, /, string, maxsplit = ...):
        """Split string by the occurrences of pattern."""
        ...
    def sub(self, /, repl, string, count = ...):
        """Return the string obtained by replacing the leftmost non-overlapping occurrences of pattern in string by the replacement repl."""
        ...
    def subn(self, /, repl, string, count = ...):
        """Return the tuple (new_string, number_of_subs_made) found by replacing the leftmost non-overlapping occurrences of pattern with the replacement repl."""
        ...

class PatternError(Exception):
    """Exception raised for invalid regular expressions."""
    def __init__(self, msg, pattern = ..., pos = ...):
        """Initialize self.  See help(type(self)) for accurate signature."""
        ...

class RegexFlag(IntFlag):
    """An enumeration."""
    A: object
    ASCII: object
    DEBUG: object
    DOTALL: object
    I: object
    IGNORECASE: object
    L: object
    LOCALE: object
    M: object
    MULTILINE: object
    NOFLAG: object
    S: object
    U: object
    UNICODE: object
    VERBOSE: object
    X: object

S: object
U: object
UNICODE: object
VERBOSE: object
X: object
def compile(pattern, flags = ...):
    """Compile a regular expression pattern, returning a Pattern object."""
    ...

class error(Exception):
    """Exception raised for invalid regular expressions."""
    def __init__(self, msg, pattern = ..., pos = ...):
        """Initialize self.  See help(type(self)) for accurate signature."""
        ...

def escape(pattern):
    """Escape special characters in a string."""
    ...

def findall(pattern, string, flags = ...):
    """Return a list of all non-overlapping matches in the string."""
    ...

def finditer(pattern, string, flags = ...):
    """Return an iterator over all non-overlapping matches in the
string.  For each match, the iterator returns a Match object."""
    ...

def fullmatch(pattern, string, flags = ...):
    """Try to apply the pattern to all of the string, returning
a Match object, or None if no match was found."""
    ...

def match(pattern, string, flags = ...):
    """Try to apply the pattern at the start of the string, returning
a Match object, or None if no match was found."""
    ...

def prefixmatch(pattern, string, flags = ...):
    """Try to apply the pattern at the start of the string, returning
a Match object, or None if no match was found."""
    ...

def purge():
    """Clear the regular expression caches"""
    ...

def search(pattern, string, flags = ...):
    """Scan through string looking for a match to the pattern, returning
a Match object, or None if no match was found."""
    ...

def split(pattern, string, maxsplit = ..., flags = ...):
    """Split the source string by the occurrences of the pattern,
returning a list containing the resulting substrings.  If
capturing parentheses are used in pattern, then the text of all
groups in the pattern are also returned as part of the resulting
list.  If maxsplit is nonzero, at most maxsplit splits occur,
and the remainder of the string is returned as th..."""
    ...

def sub(pattern, repl, string, count = ..., flags = ...):
    """Return the string obtained by replacing the leftmost
non-overlapping occurrences of the pattern in string by the
replacement repl.  repl can be either a string or a callable;
if a string, backslash escapes in it are processed.  If it is
a callable, it's passed the Match object and must return
a replacement string to be used."""
    ...

def subn(pattern, repl, string, count = ..., flags = ...):
    """Return a 2-tuple containing (new_string, number).
new_string is the string obtained by replacing the leftmost
non-overlapping occurrences of the pattern in the source
string by the replacement repl.  number is the number of
substitutions that were made. repl can be either a string or a
callable; if a string, backslash escapes in it are processed.
If it is..."""
    ...
