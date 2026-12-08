# Generated from CPython 3.15.2 (PSF License).
"""This module provides access to the mathematical functions
defined by the C standard."""

def acos(x, /):
    """Return the arc cosine (measured in radians) of x."""
    ...

def acosh(x, /):
    """Return the inverse hyperbolic cosine of x."""
    ...

def asin(x, /):
    """Return the arc sine (measured in radians) of x."""
    ...

def asinh(x, /):
    """Return the inverse hyperbolic sine of x."""
    ...

def atan(x, /):
    """Return the arc tangent (measured in radians) of x."""
    ...

def atan2(y, x, /):
    """Return the arc tangent (measured in radians) of y/x."""
    ...

def atanh(x, /):
    """Return the inverse hyperbolic tangent of x."""
    ...

def cbrt(x, /):
    """Return the cube root of x."""
    ...

def ceil(x, /):
    """Return the ceiling of x as an Integral."""
    ...

def comb(n, k, /):
    """Number of ways to choose k items from n items without repetition and without order."""
    ...

def copysign(x, y, /):
    """Return a float with the magnitude (absolute value) of x but the sign of y."""
    ...

def cos(x, /):
    """Return the cosine of x (measured in radians)."""
    ...

def cosh(x, /):
    """Return the hyperbolic cosine of x."""
    ...

def degrees(x, /):
    """Convert angle x from radians to degrees."""
    ...

def dist(p, q, /):
    """Return the Euclidean distance between two points p and q."""
    ...

e: float
def erf(x, /):
    """Error function at x."""
    ...

def erfc(x, /):
    """Complementary error function at x."""
    ...

def exp(x, /):
    """Return e raised to the power of x."""
    ...

def exp2(x, /):
    """Return 2 raised to the power of x."""
    ...

def expm1(x, /):
    """Return exp(x)-1."""
    ...

def fabs(x, /):
    """Return the absolute value of the float x."""
    ...

def factorial(n, /):
    """Find n!."""
    ...

def floor(x, /):
    """Return the floor of x as an Integral."""
    ...

def fma(x, y, z, /):
    """Fused multiply-add operation."""
    ...

def fmax(x, y, /):
    """Return the larger of two floating-point arguments."""
    ...

def fmin(x, y, /):
    """Return the smaller of two floating-point arguments."""
    ...

def fmod(x, y, /):
    """Return fmod(x, y), according to platform C."""
    ...

def frexp(x, /):
    """Return the mantissa and exponent of x, as pair (m, e)."""
    ...

def fsum(seq, /):
    """Return an accurate floating-point sum of values in the iterable seq."""
    ...

def gamma(x, /):
    """Gamma function at x."""
    ...

def gcd(*integers):
    """Greatest Common Divisor."""
    ...

def hypot(*coordinates):
    """Multidimensional Euclidean distance from the origin to a point."""
    ...

inf: float
def isclose(a, b, *, rel_tol = ..., abs_tol = ...):
    """Determine whether two floating-point numbers are close in value."""
    ...

def isfinite(x, /):
    """Return True if x is neither an infinity nor a NaN, and False otherwise."""
    ...

def isinf(x, /):
    """Return True if x is a positive or negative infinity, and False otherwise."""
    ...

def isnan(x, /):
    """Return True if x is a NaN (not a number), and False otherwise."""
    ...

def isnormal(x, /):
    """Return True if x is normal, and False otherwise."""
    ...

def isqrt(n, /):
    """Return the integer part of the square root of the input."""
    ...

def issubnormal(x, /):
    """Return True if x is subnormal, and False otherwise."""
    ...

def lcm(*integers):
    """Least Common Multiple."""
    ...

def ldexp(x, i, /):
    """Return x * (2**i)."""
    ...

def lgamma(x, /):
    """Natural logarithm of absolute value of Gamma function at x."""
    ...

def log(*args, **kwargs):
    """log(x, [base=math.e])
Return the logarithm of x to the given base."""
    ...

def log10(x, /):
    """Return the base 10 logarithm of x."""
    ...

def log1p(x, /):
    """Return the natural logarithm of 1+x (base e)."""
    ...

def log2(x, /):
    """Return the base 2 logarithm of x."""
    ...

def modf(x, /):
    """Return the fractional and integer parts of x."""
    ...

nan: float
def nextafter(x, y, /, *, steps = ...):
    """Return the floating-point value the given number of steps after x towards y."""
    ...

def perm(n, k = ..., /):
    """Number of ways to choose k items from n items without repetition and with order."""
    ...

pi: float
def pow(x, y, /):
    """Return x**y (x to the power of y)."""
    ...

def prod(iterable, /, *, start = ...):
    """Calculate the product of all the elements in the input iterable."""
    ...

def radians(x, /):
    """Convert angle x from degrees to radians."""
    ...

def remainder(x, y, /):
    """Difference between x and the closest integer multiple of y."""
    ...

def signbit(x, /):
    """Return True if the sign of x is negative and False otherwise."""
    ...

def sin(x, /):
    """Return the sine of x (measured in radians)."""
    ...

def sinh(x, /):
    """Return the hyperbolic sine of x."""
    ...

def sqrt(x, /):
    """Return the square root of x."""
    ...

def sumprod(p, q, /):
    """Return the sum of products of values from two iterables p and q."""
    ...

def tan(x, /):
    """Return the tangent of x (measured in radians)."""
    ...

def tanh(x, /):
    """Return the hyperbolic tangent of x."""
    ...

tau: float
def trunc(x, /):
    """Truncates the Real x to the nearest Integral toward 0."""
    ...

def ulp(x, /):
    """Return the value of the least significant bit of the float x."""
    ...
