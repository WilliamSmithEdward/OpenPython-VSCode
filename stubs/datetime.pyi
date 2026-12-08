# Generated from CPython 3.15.2 (PSF License).
"""Specific date/time and related types."""

MAXYEAR: int
MINYEAR: int
UTC: object
class date:
    """Concrete date type."""
    def ctime(self, /):
        """Return ctime() style string."""
        ...
    day: object
    def fromisocalendar(self, type, /, year, week, day):
        """Construct a date from the ISO year, week number and weekday."""
        ...
    def fromisoformat(self, type, string, /):
        """Construct a date from a string in ISO 8601 format."""
        ...
    def fromordinal(self, type, ordinal, /):
        """Construct a date from a proleptic Gregorian ordinal."""
        ...
    def fromtimestamp(self, type, timestamp, /):
        """Create a date from a POSIX timestamp."""
        ...
    def isocalendar(self, /):
        """Return a named tuple containing ISO year, week number, and weekday."""
        ...
    def isoformat(self, /):
        """Return string in ISO 8601 format, YYYY-MM-DD."""
        ...
    def isoweekday(self, /):
        """Return the day of the week represented by the date.
Monday == 1 ... Sunday == 7"""
        ...
    max: object
    min: object
    month: object
    def replace(self, *args, **kwargs):
        """Return date with new specified fields."""
        ...
    resolution: object
    def strftime(self, /, format):
        """Format using strftime()."""
        ...
    def strptime(self, type, string, format, /):
        """Parse string according to the given date format (like time.strptime())."""
        ...
    def timetuple(self, /):
        """Return time tuple, compatible with time.localtime()."""
        ...
    def today(self, type, /):
        """Current date or datetime."""
        ...
    def toordinal(self, /):
        """Return proleptic Gregorian ordinal.  January 1 of year 1 is day 1."""
        ...
    def weekday(self, /):
        """Return the day of the week represented by the date.
Monday == 0 ... Sunday == 6"""
        ...
    year: object

class datetime(date):
    """A combination of a date and a time."""
    def astimezone(self, /, tz = ...):
        """Convert to local time in new timezone tz."""
        ...
    def combine(self, *args, **kwargs):
        """Construct a datetime from a given date and a given time."""
        ...
    def ctime(self, /):
        """Return ctime() style string."""
        ...
    def date(self, /):
        """Return date object with same year, month and day."""
        ...
    def dst(self, /):
        """Return self.tzinfo.dst(self)."""
        ...
    fold: object
    def fromisoformat(self, type, string, /):
        """Construct a date from a string in ISO 8601 format."""
        ...
    def fromtimestamp(self, type, /, timestamp, tz = ...):
        """Create a datetime from a POSIX timestamp."""
        ...
    hour: object
    def isoformat(self, /, sep = ..., timespec = ...):
        """Return the time formatted according to ISO."""
        ...
    max: object
    microsecond: object
    min: object
    minute: object
    def now(self, type, /, tz = ...):
        """Returns new datetime object representing current time local to tz."""
        ...
    def replace(self, *args, **kwargs):
        """Return datetime with new specified fields."""
        ...
    resolution: object
    second: object
    def strptime(self, type, string, format, /):
        """Parse string according to the given date and time format (like time.strptime())."""
        ...
    def time(self, /):
        """Return time object with same time but with tzinfo=None."""
        ...
    def timestamp(self, /):
        """Return POSIX timestamp as float."""
        ...
    def timetuple(self, /):
        """Return time tuple, compatible with time.localtime()."""
        ...
    def timetz(self, /):
        """Return time object with same time and tzinfo."""
        ...
    tzinfo: object
    def tzname(self, /):
        """Return self.tzinfo.tzname(self)."""
        ...
    def utcfromtimestamp(self, type, timestamp, /):
        """Create a naive UTC datetime from a POSIX timestamp."""
        ...
    def utcnow(self, type, /):
        """Return a new datetime representing UTC day and time."""
        ...
    def utcoffset(self, /):
        """Return self.tzinfo.utcoffset(self)."""
        ...
    def utctimetuple(self, /):
        """Return UTC time tuple, compatible with time.localtime()."""
        ...

class time:
    """Time with time zone."""
    def dst(self, /):
        """Return self.tzinfo.dst(self)."""
        ...
    fold: object
    def fromisoformat(self, type, string, /):
        """Construct a time from a string in ISO 8601 format."""
        ...
    hour: object
    def isoformat(self, /, timespec = ...):
        """Return the time formatted according to ISO."""
        ...
    max: object
    microsecond: object
    min: object
    minute: object
    def replace(self, *args, **kwargs):
        """Return time with new specified fields."""
        ...
    resolution: object
    second: object
    def strftime(self, /, format):
        """Format using strftime()."""
        ...
    def strptime(self, type, string, format, /):
        """Parse string according to the given time format (like time.strptime())."""
        ...
    tzinfo: object
    def tzname(self, /):
        """Return self.tzinfo.tzname(self)."""
        ...
    def utcoffset(self, /):
        """Return self.tzinfo.utcoffset(self)."""
        ...

class timedelta:
    """Difference between two datetime values."""
    days: object
    max: object
    microseconds: object
    min: object
    resolution: object
    seconds: object
    def total_seconds(self, /):
        """Total seconds in the duration."""
        ...

class timezone(tzinfo):
    """Fixed offset from UTC implementation of tzinfo."""
    def dst(self, object, /):
        """Return None."""
        ...
    def fromutc(self, object, /):
        """datetime in UTC -> datetime in local time."""
        ...
    max: object
    min: object
    def tzname(self, object, /):
        """If name is specified when timezone is created, returns the name.  Otherwise returns offset as 'UTC(+|-)HH:MM'."""
        ...
    utc: object
    def utcoffset(self, object, /):
        """Return fixed offset."""
        ...

class tzinfo:
    """Abstract base class for time zone info objects."""
    def dst(self, object, /):
        """datetime -> DST offset as timedelta positive east of UTC."""
        ...
    def fromutc(self, object, /):
        """datetime in UTC -> datetime in local time."""
        ...
    def tzname(self, object, /):
        """datetime -> string name of time zone."""
        ...
    def utcoffset(self, object, /):
        """datetime -> timedelta showing offset from UTC, negative values indicating West of UTC"""
        ...
