# Generated from CPython 3.15.2 (PSF License).
"""Decimal fixed-point and floating-point arithmetic."""

BasicContext: object
class Clamped(DecimalException):
    """Base class for arithmetic errors."""
    ...

class Context:
    """Create context."""
    Emax: object
    Emin: object
    def Etiny(self, /):
        """Return a value equal to Emin - prec + 1."""
        ...
    def Etop(self, /):
        """Return a value equal to Emax - prec + 1."""
        ...
    def __init__(self, /, *args, **kwargs):
        """Initialize self.  See help(type(self)) for accurate signature."""
        ...
    def abs(self, x, /):
        """Return the absolute value of x."""
        ...
    def add(self, x, y, /):
        """Return the sum of x and y."""
        ...
    def canonical(self, x, /):
        """Return a new instance of x."""
        ...
    capitals: object
    clamp: object
    def clear_flags(self, /):
        """Reset all flags to False."""
        ...
    def clear_traps(self, /):
        """Set all traps to False."""
        ...
    def compare(self, x, y, /):
        """Compare x and y numerically."""
        ...
    def compare_signal(self, x, y, /):
        """Compare x and y numerically.  All NaNs signal."""
        ...
    def compare_total(self, x, y, /):
        """Compare x and y using their abstract representation."""
        ...
    def compare_total_mag(self, x, y, /):
        """Compare x and y using their abstract representation, ignoring sign."""
        ...
    def copy(self, /):
        """Return a duplicate of the context."""
        ...
    def copy_abs(self, x, /):
        """Return a copy of x with the sign set to 0."""
        ...
    def copy_decimal(self, x, /):
        """Return a copy of Decimal x."""
        ...
    def copy_negate(self, x, /):
        """Return a copy of x with the sign inverted."""
        ...
    def copy_sign(self, x, y, /):
        """Copy the sign from y to x."""
        ...
    def create_decimal(self, num = ..., /):
        """Create a new Decimal instance from num, using self as the context."""
        ...
    def create_decimal_from_float(self, f, /):
        """Create a new Decimal instance from float f."""
        ...
    def divide(self, x, y, /):
        """Return x divided by y."""
        ...
    def divide_int(self, x, y, /):
        """Return x divided by y, truncated to an integer."""
        ...
    def divmod(self, x, y, /):
        """Return quotient and remainder of the division x / y."""
        ...
    def exp(self, x, /):
        """Return e ** x."""
        ...
    def fma(self, x, y, z, /):
        """Return x multiplied by y, plus z."""
        ...
    def is_canonical(self, x, /):
        """Return True if x is canonical, False otherwise."""
        ...
    def is_finite(self, x, /):
        """Return True if x is finite, False otherwise."""
        ...
    def is_infinite(self, x, /):
        """Return True if x is infinite, False otherwise."""
        ...
    def is_nan(self, x, /):
        """Return True if x is a qNaN or sNaN, False otherwise."""
        ...
    def is_normal(self, x, /):
        """Return True if x is a normal number, False otherwise."""
        ...
    def is_qnan(self, x, /):
        """Return True if x is a quiet NaN, False otherwise."""
        ...
    def is_signed(self, x, /):
        """Return True if x is negative, False otherwise."""
        ...
    def is_snan(self, x, /):
        """Return True if x is a signaling NaN, False otherwise."""
        ...
    def is_subnormal(self, x, /):
        """Return True if x is subnormal, False otherwise."""
        ...
    def is_zero(self, x, /):
        """Return True if x is a zero, False otherwise."""
        ...
    def ln(self, x, /):
        """Return the natural (base e) logarithm of x."""
        ...
    def log10(self, x, /):
        """Return the base 10 logarithm of x."""
        ...
    def logb(self, x, /):
        """Return the exponent of the magnitude of the operand's MSD."""
        ...
    def logical_and(self, x, y, /):
        """Applies the logical operation 'and' between each operand's digits."""
        ...
    def logical_invert(self, x, /):
        """Invert all the digits in the operand."""
        ...
    def logical_or(self, x, y, /):
        """Applies the logical operation 'or' between each operand's digits."""
        ...
    def logical_xor(self, x, y, /):
        """Applies the logical operation 'xor' between each operand's digits."""
        ...
    def max(self, x, y, /):
        """Compare the values numerically and return the maximum."""
        ...
    def max_mag(self, x, y, /):
        """Compare the values numerically with their sign ignored."""
        ...
    def min(self, x, y, /):
        """Compare the values numerically and return the minimum."""
        ...
    def min_mag(self, x, y, /):
        """Compare the values numerically with their sign ignored."""
        ...
    def minus(self, x, /):
        """Minus corresponds to unary prefix minus in Python."""
        ...
    def multiply(self, x, y, /):
        """Return the product of x and y."""
        ...
    def next_minus(self, x, /):
        """Return the largest representable number smaller than x."""
        ...
    def next_plus(self, x, /):
        """Return the smallest representable number larger than x."""
        ...
    def next_toward(self, x, y, /):
        """Return the number closest to x, in the direction towards y."""
        ...
    def normalize(self, x, /):
        """Reduce x to its simplest form. Alias for reduce(x)."""
        ...
    def number_class(self, x, /):
        """Return an indication of the class of x."""
        ...
    def plus(self, x, /):
        """Plus corresponds to the unary prefix plus operator in Python."""
        ...
    def power(self, /, a, b, modulo = ...):
        """Compute a**b."""
        ...
    prec: object
    def quantize(self, x, y, /):
        """Return a value equal to x (rounded), having the exponent of y."""
        ...
    def radix(self, /):
        """Return 10."""
        ...
    def remainder(self, x, y, /):
        """Return the remainder from integer division."""
        ...
    def remainder_near(self, x, y, /):
        """Return x - y * n."""
        ...
    def rotate(self, x, y, /):
        """Return a copy of x, rotated by y places."""
        ...
    rounding: object
    def same_quantum(self, x, y, /):
        """Return True if the two operands have the same exponent."""
        ...
    def scaleb(self, x, y, /):
        """Return the first operand after adding the second value to its exp."""
        ...
    def shift(self, x, y, /):
        """Return a copy of x, shifted by y places."""
        ...
    def sqrt(self, x, /):
        """Square root of a non-negative number to context precision."""
        ...
    def subtract(self, x, y, /):
        """Return the difference between x and y."""
        ...
    def to_eng_string(self, x, /):
        """Convert a number to a string, using engineering notation."""
        ...
    def to_integral(self, x, /):
        """Identical to to_integral_value(x)."""
        ...
    def to_integral_exact(self, x, /):
        """Round to an integer. Signal if the result is rounded or inexact."""
        ...
    def to_integral_value(self, x, /):
        """Round to an integer."""
        ...
    def to_sci_string(self, x, /):
        """Convert a number to a string using scientific notation."""
        ...

class ConversionSyntax(InvalidOperation):
    """Base class for arithmetic errors."""
    ...

class Decimal:
    """Construct a new Decimal object."""
    def adjusted(self, /):
        """Return the adjusted exponent (exp + digits - 1) of the number."""
        ...
    def as_integer_ratio(self, /):
        """Return a pair of integers whose ratio is exactly equal to the original."""
        ...
    def as_tuple(self, /):
        """Return a tuple representation of the number."""
        ...
    def canonical(self, /):
        """Return the canonical encoding of the argument."""
        ...
    def compare(self, /, other, context = ...):
        """Compare self to other."""
        ...
    def compare_signal(self, /, other, context = ...):
        """Identical to compare, except that all NaNs signal."""
        ...
    def compare_total(self, /, other, context = ...):
        """Compare two operands using their abstract representation."""
        ...
    def compare_total_mag(self, /, other, context = ...):
        """As compare_total(), but ignores the sign of each operand."""
        ...
    def conjugate(self, /):
        """Return self."""
        ...
    def copy_abs(self, /):
        """Return the absolute value of the argument."""
        ...
    def copy_negate(self, /):
        """Return the negation of the argument."""
        ...
    def copy_sign(self, /, other, context = ...):
        """Return a copy of *self* with the sign of *other*."""
        ...
    def exp(self, /, context = ...):
        """Return the value of the (natural) exponential function e**x."""
        ...
    def fma(self, /, other, third, context = ...):
        """Fused multiply-add."""
        ...
    def from_float(self, type, f, /):
        """Class method that converts a float to a decimal number, exactly."""
        ...
    def from_number(self, type, number, /):
        """Class method that converts a real number to a decimal number, exactly."""
        ...
    imag: object
    def is_canonical(self, /):
        """Return True if the argument is canonical and False otherwise."""
        ...
    def is_finite(self, /):
        """Return True if the argument is a finite number, and False otherwise."""
        ...
    def is_infinite(self, /):
        """Return True if the argument is infinite, and False otherwise."""
        ...
    def is_nan(self, /):
        """Return True if the argument is a (quiet or signaling) NaN, else False."""
        ...
    def is_normal(self, /, context = ...):
        """Return True if the argument is a normal number and False otherwise."""
        ...
    def is_qnan(self, /):
        """Return True if the argument is a quiet NaN, and False otherwise."""
        ...
    def is_signed(self, /):
        """Return True if the argument has a negative sign and False otherwise."""
        ...
    def is_snan(self, /):
        """Return True if the argument is a signaling NaN and False otherwise."""
        ...
    def is_subnormal(self, /, context = ...):
        """Return True if the argument is subnormal, and False otherwise."""
        ...
    def is_zero(self, /):
        """Return True if the argument is a zero and False otherwise."""
        ...
    def ln(self, /, context = ...):
        """Return the natural (base e) logarithm of the operand."""
        ...
    def log10(self, /, context = ...):
        """Return the base ten logarithm of the operand."""
        ...
    def logb(self, /, context = ...):
        """Return the adjusted exponent of the operand as a Decimal instance."""
        ...
    def logical_and(self, /, other, context = ...):
        """Applies an 'and' operation between self and other's digits."""
        ...
    def logical_invert(self, /, context = ...):
        """Invert all its digits."""
        ...
    def logical_or(self, /, other, context = ...):
        """Applies an 'or' operation between self and other's digits."""
        ...
    def logical_xor(self, /, other, context = ...):
        """Applies an 'xor' operation between self and other's digits."""
        ...
    def max(self, /, other, context = ...):
        """Maximum of self and other."""
        ...
    def max_mag(self, /, other, context = ...):
        """As the max() method, but compares the absolute values of the operands."""
        ...
    def min(self, /, other, context = ...):
        """Minimum of self and other."""
        ...
    def min_mag(self, /, other, context = ...):
        """As the min() method, but compares the absolute values of the operands."""
        ...
    def next_minus(self, /, context = ...):
        """Returns the largest representable number smaller than itself."""
        ...
    def next_plus(self, /, context = ...):
        """Returns the smallest representable number larger than itself."""
        ...
    def next_toward(self, /, other, context = ...):
        """Returns the number closest to self, in the direction towards other."""
        ...
    def normalize(self, /, context = ...):
        """Normalize the number by stripping trailing 0s"""
        ...
    def number_class(self, /, context = ...):
        """Return a string describing the class of the operand."""
        ...
    def quantize(self, /, exp, rounding = ..., context = ...):
        """Quantize *self* so its exponent is the same as that of *exp*."""
        ...
    def radix(self, /):
        """Return Decimal(10)."""
        ...
    real: object
    def remainder_near(self, /, other, context = ...):
        """Return the remainder from dividing self by other."""
        ...
    def rotate(self, /, other, context = ...):
        """Returns a rotated copy of self's digits, value-of-other times."""
        ...
    def same_quantum(self, /, other, context = ...):
        """Test whether self and other have the same exponent or both are NaN."""
        ...
    def scaleb(self, /, other, context = ...):
        """Return the first operand with the exponent adjusted the second."""
        ...
    def shift(self, /, other, context = ...):
        """Returns a shifted copy of self's digits, value-of-other times."""
        ...
    def sqrt(self, /, context = ...):
        """Return the square root of the argument to full precision."""
        ...
    def to_eng_string(self, /, context = ...):
        """Convert to an engineering-type string."""
        ...
    def to_integral(self, /, rounding = ..., context = ...):
        """Identical to the to_integral_value() method."""
        ...
    def to_integral_exact(self, /, rounding = ..., context = ...):
        """Round to the nearest integer."""
        ...
    def to_integral_value(self, /, rounding = ..., context = ...):
        """Round to the nearest integer without signaling Inexact or Rounded."""
        ...

class DecimalException(ArithmeticError):
    """Base class for arithmetic errors."""
    ...

class DecimalTuple(tuple):
    """DecimalTuple(sign, digits, exponent)"""
    digits: object
    exponent: object
    sign: object

DefaultContext: object
class DivisionByZero(DecimalException, ZeroDivisionError):
    """Second argument to a division or modulo operation was zero."""
    ...

class DivisionImpossible(InvalidOperation):
    """Base class for arithmetic errors."""
    ...

class DivisionUndefined(InvalidOperation, ZeroDivisionError):
    """Second argument to a division or modulo operation was zero."""
    ...

ExtendedContext: object
class FloatOperation(DecimalException, TypeError):
    """Base class for arithmetic errors."""
    ...

HAVE_CONTEXTVAR: bool
HAVE_THREADS: bool
def IEEEContext(bits, /):
    """Return a context, initialized as one of the IEEE interchange formats."""
    ...

IEEE_CONTEXT_MAX_BITS: int
class Inexact(DecimalException):
    """Base class for arithmetic errors."""
    ...

class InvalidContext(InvalidOperation):
    """Base class for arithmetic errors."""
    ...

class InvalidOperation(DecimalException):
    """Base class for arithmetic errors."""
    ...

MAX_EMAX: int
MAX_PREC: int
MIN_EMIN: int
MIN_ETINY: int
class Overflow(Inexact, Rounded):
    """Base class for arithmetic errors."""
    ...

ROUND_05UP: str
ROUND_CEILING: str
ROUND_DOWN: str
ROUND_FLOOR: str
ROUND_HALF_DOWN: str
ROUND_HALF_EVEN: str
ROUND_HALF_UP: str
ROUND_UP: str
class Rounded(DecimalException):
    """Base class for arithmetic errors."""
    ...

SPEC_VERSION: str
class Subnormal(DecimalException):
    """Base class for arithmetic errors."""
    ...

class Underflow(Inexact, Rounded, Subnormal):
    """Base class for arithmetic errors."""
    ...

def getcontext():
    """Get the current default context."""
    ...

def localcontext(ctx = ..., **kwargs):
    """Return a context manager for a copy of the supplied context."""
    ...

def setcontext(context, /):
    """Set a new default context."""
    ...
