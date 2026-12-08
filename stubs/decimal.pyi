# Generated from CPython 3.14.10 (PSF License).
"""Decimal fixed-point and floating-point arithmetic."""

BasicContext: object
class Clamped(DecimalException):
    """Base class for arithmetic errors."""
    ...

class Context:
    """The context affects almost all operations and controls rounding,
Over/Underflow, raising of exceptions and much more.  A new context
can be constructed as follows:"""
    Emax: object
    Emin: object
    def Etiny(self, /):
        """Return a value equal to Emin - prec + 1, which is the minimum exponent value
for subnormal results.  When underflow occurs, the exponent is set to Etiny."""
        ...
    def Etop(self, /):
        """Return a value equal to Emax - prec + 1.  This is the maximum exponent
if the _clamp field of the context is set to 1 (IEEE clamp mode).  Etop()
must not be negative."""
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
        """Create a new Decimal instance from num, using self as the context. Unlike the
Decimal constructor, this function observes the context limits."""
        ...
    def create_decimal_from_float(self, f, /):
        """Create a new Decimal instance from float f.  Unlike the Decimal.from_float()
class method, this function observes the context limits."""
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
        """Minus corresponds to the unary prefix minus operator in Python, but applies
the context to the result."""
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
        """Plus corresponds to the unary prefix plus operator in Python, but applies
the context to the result."""
        ...
    def power(self, /, a, b, modulo = ...):
        """Compute a**b. If 'a' is negative, then 'b' must be integral. The result
will be inexact unless 'a' is integral and the result is finite and can
be expressed exactly in 'precision' digits.  In the Python version the
result is always correctly rounded, in the C version the result is almost
always correctly rounded."""
        ...
    prec: object
    def quantize(self, x, y, /):
        """Return a value equal to x (rounded), having the exponent of y."""
        ...
    def radix(self, /):
        """Return 10."""
        ...
    def remainder(self, x, y, /):
        """Return the remainder from integer division.  The sign of the result,
if non-zero, is the same as that of the original dividend."""
        ...
    def remainder_near(self, x, y, /):
        """Return x - y * n, where n is the integer nearest the exact value of x / y
(if the result is 0 then its sign will be the sign of x)."""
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
    """Construct a new Decimal object. 'value' can be an integer, string, tuple,
or another Decimal object. If no value is given, return Decimal('0'). The
context does not affect the conversion and is only passed to determine if
the InvalidOperation trap is active."""
    def adjusted(self, /):
        """Return the adjusted exponent of the number.  Defined as exp + digits - 1."""
        ...
    def as_integer_ratio(self, /):
        """Decimal.as_integer_ratio() -> (int, int)"""
        ...
    def as_tuple(self, /):
        """Return a tuple representation of the number."""
        ...
    def canonical(self, /):
        """Return the canonical encoding of the argument.  Currently, the encoding
of a Decimal instance is always canonical, so this operation returns its
argument unchanged."""
        ...
    def compare(self, /, other, context = ...):
        """Compare self to other.  Return a decimal value:"""
        ...
    def compare_signal(self, /, other, context = ...):
        """Identical to compare, except that all NaNs signal."""
        ...
    def compare_total(self, /, other, context = ...):
        """Compare two operands using their abstract representation rather than
their numerical value.  Similar to the compare() method, but the result
gives a total ordering on Decimal instances.  Two Decimal instances with
the same numeric value but different representations compare unequal
in this ordering:"""
        ...
    def compare_total_mag(self, /, other, context = ...):
        """Compare two operands using their abstract representation rather than their
value as in compare_total(), but ignoring the sign of each operand."""
        ...
    def conjugate(self, /):
        """Return self."""
        ...
    def copy_abs(self, /):
        """Return the absolute value of the argument.  This operation is unaffected by
context and is quiet: no flags are changed and no rounding is performed."""
        ...
    def copy_negate(self, /):
        """Return the negation of the argument.  This operation is unaffected by context
and is quiet: no flags are changed and no rounding is performed."""
        ...
    def copy_sign(self, /, other, context = ...):
        """Return a copy of the first operand with the sign set to be the same as the
sign of the second operand. For example:"""
        ...
    def exp(self, /, context = ...):
        """Return the value of the (natural) exponential function e**x at the given
number.  The function always uses the ROUND_HALF_EVEN mode and the result
is correctly rounded."""
        ...
    def fma(self, /, other, third, context = ...):
        """Fused multiply-add.  Return self*other+third with no rounding of the
intermediate product self*other."""
        ...
    def from_float(self, type, f, /):
        """Class method that converts a float to a decimal number, exactly.
Since 0.1 is not exactly representable in binary floating point,
Decimal.from_float(0.1) is not the same as Decimal('0.1')."""
        ...
    def from_number(self, type, number, /):
        """Class method that converts a real number to a decimal number, exactly."""
        ...
    imag: object
    def is_canonical(self, /):
        """Return True if the argument is canonical and False otherwise.  Currently,
a Decimal instance is always canonical, so this operation always returns
True."""
        ...
    def is_finite(self, /):
        """Return True if the argument is a finite number, and False if the argument
is infinite or a NaN."""
        ...
    def is_infinite(self, /):
        """Return True if the argument is either positive or negative infinity and
False otherwise."""
        ...
    def is_nan(self, /):
        """Return True if the argument is a (quiet or signaling) NaN and False
otherwise."""
        ...
    def is_normal(self, /, context = ...):
        """Return True if the argument is a normal finite non-zero number with an
adjusted exponent greater than or equal to Emin. Return False if the
argument is zero, subnormal, infinite or a NaN."""
        ...
    def is_qnan(self, /):
        """Return True if the argument is a quiet NaN, and False otherwise."""
        ...
    def is_signed(self, /):
        """Return True if the argument has a negative sign and False otherwise.
Note that both zeros and NaNs can carry signs."""
        ...
    def is_snan(self, /):
        """Return True if the argument is a signaling NaN and False otherwise."""
        ...
    def is_subnormal(self, /, context = ...):
        """Return True if the argument is subnormal, and False otherwise. A number is
subnormal if it is non-zero, finite, and has an adjusted exponent less
than Emin."""
        ...
    def is_zero(self, /):
        """Return True if the argument is a (positive or negative) zero and False
otherwise."""
        ...
    def ln(self, /, context = ...):
        """Return the natural (base e) logarithm of the operand. The function always
uses the ROUND_HALF_EVEN mode and the result is correctly rounded."""
        ...
    def log10(self, /, context = ...):
        """Return the base ten logarithm of the operand. The function always uses the
ROUND_HALF_EVEN mode and the result is correctly rounded."""
        ...
    def logb(self, /, context = ...):
        """For a non-zero number, return the adjusted exponent of the operand as a
Decimal instance.  If the operand is a zero, then Decimal('-Infinity') is
returned and the DivisionByZero condition is raised. If the operand is
an infinity then Decimal('Infinity') is returned."""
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
        """Maximum of self and other.  If one operand is a quiet NaN and the other is
numeric, the numeric operand is returned."""
        ...
    def max_mag(self, /, other, context = ...):
        """Similar to the max() method, but the comparison is done using the absolute
values of the operands."""
        ...
    def min(self, /, other, context = ...):
        """Minimum of self and other. If one operand is a quiet NaN and the other is
numeric, the numeric operand is returned."""
        ...
    def min_mag(self, /, other, context = ...):
        """Similar to the min() method, but the comparison is done using the absolute
values of the operands."""
        ...
    def next_minus(self, /, context = ...):
        """Return the largest number representable in the given context (or in the
current default context if no context is given) that is smaller than the
given operand."""
        ...
    def next_plus(self, /, context = ...):
        """Return the smallest number representable in the given context (or in the
current default context if no context is given) that is larger than the
given operand."""
        ...
    def next_toward(self, /, other, context = ...):
        """If the two operands are unequal, return the number closest to the first
operand in the direction of the second operand.  If both operands are
numerically equal, return a copy of the first operand with the sign set
to be the same as the sign of the second operand."""
        ...
    def normalize(self, /, context = ...):
        """Normalize the number by stripping the rightmost trailing zeros and
converting any result equal to Decimal('0') to Decimal('0e0').  Used
for producing canonical values for members of an equivalence class.
For example, Decimal('32.100') and Decimal('0.321000e+2') both normalize
to the equivalent value Decimal('32.1')."""
        ...
    def number_class(self, /, context = ...):
        """Return a string describing the class of the operand.  The returned value
is one of the following ten strings:"""
        ...
    def quantize(self, /, exp, rounding = ..., context = ...):
        """Return a value equal to the first operand after rounding and having the
exponent of the second operand."""
        ...
    def radix(self, /):
        """Return Decimal(10), the radix (base) in which the Decimal class does
all its arithmetic. Included for compatibility with the specification."""
        ...
    real: object
    def remainder_near(self, /, other, context = ...):
        """Return the remainder from dividing self by other.  This differs from
self % other in that the sign of the remainder is chosen so as to minimize
its absolute value. More precisely, the return value is self - n * other
where n is the integer nearest to the exact value of self / other, and
if two integers are equally near then the even one is chosen."""
        ...
    def rotate(self, /, other, context = ...):
        """Return the result of rotating the digits of the first operand by an amount
specified by the second operand.  The second operand must be an integer in
the range -precision through precision. The absolute value of the second
operand gives the number of places to rotate. If the second operand is
positive then rotation is to the left; otherwise rotation is to..."""
        ...
    def same_quantum(self, /, other, context = ...):
        """Test whether self and other have the same exponent or whether both are NaN."""
        ...
    def scaleb(self, /, other, context = ...):
        """Return the first operand with the exponent adjusted the second.  Equivalently,
return the first operand multiplied by 10**other. The second operand must be
an integer."""
        ...
    def shift(self, /, other, context = ...):
        """Return the result of shifting the digits of the first operand by an amount
specified by the second operand.  The second operand must be an integer in
the range -precision through precision. The absolute value of the second
operand gives the number of places to shift. If the second operand is
positive, then the shift is to the left; otherwise the shift is..."""
        ...
    def sqrt(self, /, context = ...):
        """Return the square root of the argument to full precision. The result is
correctly rounded using the ROUND_HALF_EVEN rounding mode."""
        ...
    def to_eng_string(self, /, context = ...):
        """Convert to an engineering-type string.  Engineering notation has an exponent
which is a multiple of 3, so there are up to 3 digits left of the decimal
place. For example, Decimal('123E+1') is converted to Decimal('1.23E+3')."""
        ...
    def to_integral(self, /, rounding = ..., context = ...):
        """Identical to the to_integral_value() method.  The to_integral() name has been
kept for compatibility with older versions."""
        ...
    def to_integral_exact(self, /, rounding = ..., context = ...):
        """Round to the nearest integer, signaling Inexact or Rounded as appropriate if
rounding occurs.  The rounding mode is determined by the rounding parameter
if given, else by the given context. If neither parameter is given, then the
rounding mode of the current default context is used."""
        ...
    def to_integral_value(self, /, rounding = ..., context = ...):
        """Round to the nearest integer without signaling Inexact or Rounded.  The
rounding mode is determined by the rounding parameter if given, else by
the given context. If neither parameter is given, then the rounding mode
of the current default context is used."""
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
    """Return a context object initialized to the proper values for one of the
IEEE interchange formats.  The argument must be a multiple of 32 and less
than IEEE_CONTEXT_MAX_BITS."""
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
    """Return a context manager that will set the default context to a copy of ctx
on entry to the with-statement and restore the previous default context when
exiting the with-statement. If no context is specified, a copy of the current
default context is used."""
    ...

def setcontext(context, /):
    """Set a new default context."""
    ...
