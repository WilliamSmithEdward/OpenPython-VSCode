# Generated from CPython 3.14.10 (PSF License).
"""This module provides various functions to manipulate time values."""

CLOCK_BOOTTIME: int
CLOCK_MONOTONIC: int
CLOCK_MONOTONIC_RAW: int
CLOCK_PROCESS_CPUTIME_ID: int
CLOCK_REALTIME: int
CLOCK_TAI: int
CLOCK_THREAD_CPUTIME_ID: int
altzone: int
def asctime(*args, **kwargs):
    """asctime([time_tuple]) -> string"""
    ...

def clock_getres(*args, **kwargs):
    """clock_getres(clk_id) -> floating-point number"""
    ...

def clock_gettime(clk_id, /):
    """Return the time of the specified clock clk_id as a float."""
    ...

def clock_gettime_ns(clk_id, /):
    """Return the time of the specified clock clk_id as nanoseconds (int)."""
    ...

def clock_settime(*args, **kwargs):
    """clock_settime(clk_id, time)"""
    ...

def clock_settime_ns(*args, **kwargs):
    """clock_settime_ns(clk_id, time)"""
    ...

def ctime(*args, **kwargs):
    """ctime([seconds]) -> string"""
    ...

daylight: int
def get_clock_info(*args, **kwargs):
    """get_clock_info(name: str) -> dict"""
    ...

def gmtime(*args, **kwargs):
    """gmtime([seconds]) -> (tm_year, tm_mon, tm_mday, tm_hour, tm_min,
                       tm_sec, tm_wday, tm_yday, tm_isdst)"""
    ...

def localtime(*args, **kwargs):
    """localtime([seconds]) -> (tm_year,tm_mon,tm_mday,tm_hour,tm_min,
                          tm_sec,tm_wday,tm_yday,tm_isdst)"""
    ...

def mktime(object, /):
    """mktime(time_tuple) -> floating-point number"""
    ...

def monotonic():
    """monotonic() -> float"""
    ...

def monotonic_ns():
    """monotonic_ns() -> int"""
    ...

def perf_counter():
    """perf_counter() -> float"""
    ...

def perf_counter_ns():
    """perf_counter_ns() -> int"""
    ...

def process_time():
    """process_time() -> float"""
    ...

def process_time_ns():
    """process_time() -> int"""
    ...

def pthread_getcpuclockid(*args, **kwargs):
    """pthread_getcpuclockid(thread_id) -> int"""
    ...

def sleep(object, /):
    """sleep(seconds)"""
    ...

def strftime(*args, **kwargs):
    """strftime(format[, time_tuple]) -> string"""
    ...

def strptime(*args, **kwargs):
    """strptime(string[, format]) -> struct_time"""
    ...

class struct_time(tuple):
    """The time value as returned by gmtime(), localtime(), and strptime(), and
accepted by asctime(), mktime() and strftime().  May be considered as a
sequence of 9 integers."""
    n_fields: int
    n_sequence_fields: int
    n_unnamed_fields: int
    tm_gmtoff: object
    tm_hour: object
    tm_isdst: object
    tm_mday: object
    tm_min: object
    tm_mon: object
    tm_sec: object
    tm_wday: object
    tm_yday: object
    tm_year: object
    tm_zone: object

def thread_time():
    """thread_time() -> float"""
    ...

def thread_time_ns():
    """thread_time() -> int"""
    ...

def time():
    """time() -> floating-point number"""
    ...

def time_ns():
    """time_ns() -> int"""
    ...

timezone: int
tzname: tuple
def tzset():
    """tzset()"""
    ...
