# Generated from CPython 3.14.10 (PSF License).
"""Random variable generators."""

class Random(Random):
    """Random number generator base class used by bound module functions."""
    VERSION: int
    def __init__(self, x = ...):
        """Initialize an instance."""
        ...
    def betavariate(self, alpha, beta):
        """Beta distribution."""
        ...
    def binomialvariate(self, n = ..., p = ...):
        """Binomial random variable."""
        ...
    def choice(self, seq):
        """Choose a random element from a non-empty sequence."""
        ...
    def choices(self, population, weights = ..., *, cum_weights = ..., k = ...):
        """Return a k sized list of population elements chosen with replacement."""
        ...
    def expovariate(self, lambd = ...):
        """Exponential distribution."""
        ...
    def gammavariate(self, alpha, beta):
        """Gamma distribution.  Not the gamma function!"""
        ...
    def gauss(self, mu = ..., sigma = ...):
        """Gaussian distribution."""
        ...
    def getstate(self):
        """Return internal state; can be passed to setstate() later."""
        ...
    def lognormvariate(self, mu, sigma):
        """Log normal distribution."""
        ...
    def normalvariate(self, mu = ..., sigma = ...):
        """Normal distribution."""
        ...
    def paretovariate(self, alpha):
        """Pareto distribution.  alpha is the shape parameter."""
        ...
    def randbytes(self, n):
        """Generate n random bytes."""
        ...
    def randint(self, a, b):
        """Return random integer in range [a, b], including both end points."""
        ...
    def randrange(self, start, stop = ..., step = ...):
        """Choose a random item from range(stop) or range(start, stop[, step])."""
        ...
    def sample(self, population, k, *, counts = ...):
        """Chooses k unique random elements from a population sequence."""
        ...
    def seed(self, a = ..., version = ...):
        """Initialize internal state from a seed."""
        ...
    def setstate(self, state):
        """Restore internal state from object returned by getstate()."""
        ...
    def shuffle(self, x):
        """Shuffle list x in place, and return None."""
        ...
    def triangular(self, low = ..., high = ..., mode = ...):
        """Triangular distribution."""
        ...
    def uniform(self, a, b):
        """Get a random number in the range [a, b) or [a, b] depending on rounding."""
        ...
    def vonmisesvariate(self, mu, kappa):
        """Circular data distribution."""
        ...
    def weibullvariate(self, alpha, beta):
        """Weibull distribution."""
        ...

class SystemRandom(Random):
    """Alternate random number generator using sources provided
by the operating system (such as /dev/urandom on Unix or
CryptGenRandom on Windows)."""
    def getrandbits(self, k):
        """getrandbits(k) -> x.  Generates an int with k random bits."""
        ...
    def getstate(self, *args, **kwds):
        """Method should not be called for a system random number generator."""
        ...
    def randbytes(self, n):
        """Generate n random bytes."""
        ...
    def random(self):
        """Get the next random number in the range 0.0 <= X < 1.0."""
        ...
    def seed(self, *args, **kwds):
        """Stub method.  Not used for a system random number generator."""
        ...
    def setstate(self, *args, **kwds):
        """Method should not be called for a system random number generator."""
        ...

def betavariate(alpha, beta):
    """Beta distribution."""
    ...

def binomialvariate(n = ..., p = ...):
    """Binomial random variable."""
    ...

def choice(seq):
    """Choose a random element from a non-empty sequence."""
    ...

def choices(population, weights = ..., *, cum_weights = ..., k = ...):
    """Return a k sized list of population elements chosen with replacement."""
    ...

def expovariate(lambd = ...):
    """Exponential distribution."""
    ...

def gammavariate(alpha, beta):
    """Gamma distribution.  Not the gamma function!"""
    ...

def gauss(mu = ..., sigma = ...):
    """Gaussian distribution."""
    ...

def getrandbits(k, /):
    """getrandbits(k) -> x.  Generates an int with k random bits."""
    ...

def getstate():
    """Return internal state; can be passed to setstate() later."""
    ...

def lognormvariate(mu, sigma):
    """Log normal distribution."""
    ...

def normalvariate(mu = ..., sigma = ...):
    """Normal distribution."""
    ...

def paretovariate(alpha):
    """Pareto distribution.  alpha is the shape parameter."""
    ...

def randbytes(n):
    """Generate n random bytes."""
    ...

def randint(a, b):
    """Return random integer in range [a, b], including both end points."""
    ...

def random():
    """random() -> x in the interval [0, 1)."""
    ...

def randrange(start, stop = ..., step = ...):
    """Choose a random item from range(stop) or range(start, stop[, step])."""
    ...

def sample(population, k, *, counts = ...):
    """Chooses k unique random elements from a population sequence."""
    ...

def seed(a = ..., version = ...):
    """Initialize internal state from a seed."""
    ...

def setstate(state):
    """Restore internal state from object returned by getstate()."""
    ...

def shuffle(x):
    """Shuffle list x in place, and return None."""
    ...

def triangular(low = ..., high = ..., mode = ...):
    """Triangular distribution."""
    ...

def uniform(a, b):
    """Get a random number in the range [a, b) or [a, b] depending on rounding."""
    ...

def vonmisesvariate(mu, kappa):
    """Circular data distribution."""
    ...

def weibullvariate(alpha, beta):
    """Weibull distribution."""
    ...
