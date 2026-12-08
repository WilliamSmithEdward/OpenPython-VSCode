# Generated from CPython 3.14.10 (PSF License).
"""Basic statistics module."""

class NormalDist:
    """Normal distribution of a random variable"""
    def __init__(self, mu = ..., sigma = ...):
        """NormalDist where mu is the mean and sigma is the standard deviation."""
        ...
    def cdf(self, x):
        """Cumulative distribution function.  P(X <= x)"""
        ...
    @classmethod
    def from_samples(cls, data):
        """Make a normal distribution instance from sample data."""
        ...
    def inv_cdf(self, p):
        """Inverse cumulative distribution function.  x : P(X <= x) = p"""
        ...
    @property
    def mean(self):
        """Arithmetic mean of the normal distribution."""
        ...
    @property
    def median(self):
        """Return the median of the normal distribution"""
        ...
    @property
    def mode(self):
        """Return the mode of the normal distribution"""
        ...
    def overlap(self, other):
        """Compute the overlapping coefficient (OVL) between two normal distributions."""
        ...
    def pdf(self, x):
        """Probability density function.  P(x <= X < x+dx) / dx"""
        ...
    def quantiles(self, n = ...):
        """Divide into *n* continuous intervals with equal probability."""
        ...
    def samples(self, n, *, seed = ...):
        """Generate *n* samples for a given mean and standard deviation."""
        ...
    @property
    def stdev(self):
        """Standard deviation of the normal distribution."""
        ...
    @property
    def variance(self):
        """Square of the standard deviation."""
        ...
    def zscore(self, x):
        """Compute the Standard Score.  (x - mean) / stdev"""
        ...

class StatisticsError(ValueError):
    """Inappropriate argument value (of correct type)."""
    ...

def correlation(x, y, /, *, method = ...):
    """Pearson's correlation coefficient"""
    ...

def covariance(x, y, /):
    """Covariance"""
    ...

def fmean(data, weights = ...):
    """Convert data to floats and compute the arithmetic mean."""
    ...

def geometric_mean(data):
    """Convert data to floats and compute the geometric mean."""
    ...

def harmonic_mean(data, weights = ...):
    """Return the harmonic mean of data."""
    ...

def kde(data, h, kernel = ..., *, cumulative = ...):
    """Kernel Density Estimation:  Create a continuous probability density
function or cumulative distribution function from discrete samples."""
    ...

def kde_random(data, h, kernel = ..., *, seed = ...):
    """Return a function that makes a random selection from the estimated
probability density function created by kde(data, h, kernel)."""
    ...

def linear_regression(x, y, /, *, proportional = ...):
    """Slope and intercept for simple linear regression."""
    ...

def mean(data):
    """Return the sample arithmetic mean of data."""
    ...

def median(data):
    """Return the median (middle value) of numeric data."""
    ...

def median_grouped(data, interval = ...):
    """Estimates the median for numeric data binned around the midpoints
of consecutive, fixed-width intervals."""
    ...

def median_high(data):
    """Return the high median of data."""
    ...

def median_low(data):
    """Return the low median of numeric data."""
    ...

def mode(data):
    """Return the most common data point from discrete or nominal data."""
    ...

def multimode(data):
    """Return a list of the most frequently occurring values."""
    ...

def pstdev(data, mu = ...):
    """Return the square root of the population variance."""
    ...

def pvariance(data, mu = ...):
    """Return the population variance of ``data``."""
    ...

def quantiles(data, *, n = ..., method = ...):
    """Divide *data* into *n* continuous intervals with equal probability."""
    ...

def stdev(data, xbar = ...):
    """Return the square root of the sample variance."""
    ...

def variance(data, xbar = ...):
    """Return the sample variance of data."""
    ...
