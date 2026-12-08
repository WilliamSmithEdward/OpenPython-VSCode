# Generated from CPython 3.15.2 (PSF License).
"""Python unit testing framework, based on Erich Gamma's JUnit and Kent Beck's
Smalltalk testing framework (used with permission)."""

class FunctionTestCase(TestCase):
    """A test case that wraps a test function."""
    def __init__(self, testFunc, setUp = ..., tearDown = ..., description = ...):
        """Create an instance of the class that will use the named test
method when executed. Raises a ValueError if the instance does
not have a method with the specified name."""
        ...
    def id(self): ...
    def runTest(self): ...
    def setUp(self):
        """Hook method for setting up the test fixture before exercising it."""
        ...
    def shortDescription(self):
        """Returns a one-line description of the test, or None if no
description has been provided."""
        ...
    def tearDown(self):
        """Hook method for deconstructing the test fixture after testing it."""
        ...

class IsolatedAsyncioTestCase(TestCase):
    """A class whose instances are single test cases."""
    def __init__(self, methodName = ...):
        """Create an instance of the class that will use the named test
method when executed. Raises a ValueError if the instance does
not have a method with the specified name."""
        ...
    def addAsyncCleanup(self, func, /, *args, **kwargs): ...
    async def asyncSetUp(self): ...
    async def asyncTearDown(self): ...
    def debug(self):
        """Run the test without collecting errors in a TestResult"""
        ...
    async def enterAsyncContext(self, cm):
        """Enters the supplied asynchronous context manager."""
        ...
    loop_factory: object
    def run(self, result = ...): ...

class SkipTest(Exception):
    """Raise this exception in a test to skip it."""
    ...

class TestCase:
    """A class whose instances are single test cases."""
    def __call__(self, *args, **kwds):
        """Call self as a function."""
        ...
    def __init__(self, methodName = ...):
        """Create an instance of the class that will use the named test
method when executed. Raises a ValueError if the instance does
not have a method with the specified name."""
        ...
    @classmethod
    def addClassCleanup(cls, function, /, *args, **kwargs):
        """Same as addCleanup, except the cleanup items are called even if
setUpClass fails (unlike tearDownClass)."""
        ...
    def addCleanup(self, function, /, *args, **kwargs):
        """Add a function, with arguments, to be called when the test is
completed. Functions added are called on a LIFO basis and are
called after tearDown on test failure or success."""
        ...
    def addTypeEqualityFunc(self, typeobj, function):
        """Add a type specific assertEqual style function to compare a type."""
        ...
    def assertAlmostEqual(self, first, second, places = ..., msg = ..., delta = ...):
        """Fail if the two objects are unequal as determined by their
difference rounded to the given number of decimal places
(default 7) and comparing to zero, or by comparing that the
difference between the two objects is more than the given
delta."""
        ...
    def assertCountEqual(self, first, second, msg = ...):
        """Asserts that two iterables have the same elements, the same number of
times, without regard to order."""
        ...
    def assertDictEqual(self, d1, d2, msg = ...): ...
    def assertEndsWith(self, s, suffix, msg = ...): ...
    def assertEqual(self, first, second, msg = ...):
        """Fail if the two objects are unequal as determined by the '=='
operator."""
        ...
    def assertFalse(self, expr, msg = ...):
        """Check that the expression is false."""
        ...
    def assertGreater(self, a, b, msg = ...):
        """Just like self.assertTrue(a > b), but with a nicer default message."""
        ...
    def assertGreaterEqual(self, a, b, msg = ...):
        """Just like self.assertTrue(a >= b), but with a nicer default message."""
        ...
    def assertHasAttr(self, obj, name, msg = ...): ...
    def assertIn(self, member, container, msg = ...):
        """Just like self.assertTrue(a in b), but with a nicer default message."""
        ...
    def assertIs(self, expr1, expr2, msg = ...):
        """Just like self.assertTrue(a is b), but with a nicer default message."""
        ...
    def assertIsInstance(self, obj, cls, msg = ...):
        """Same as self.assertTrue(isinstance(obj, cls)), with a nicer
default message."""
        ...
    def assertIsNone(self, obj, msg = ...):
        """Same as self.assertTrue(obj is None), with a nicer default message."""
        ...
    def assertIsNot(self, expr1, expr2, msg = ...):
        """Just like self.assertTrue(a is not b), but with a nicer default message."""
        ...
    def assertIsNotNone(self, obj, msg = ...):
        """Included for symmetry with assertIsNone."""
        ...
    def assertIsSubclass(self, cls, superclass, msg = ...): ...
    def assertLess(self, a, b, msg = ...):
        """Just like self.assertTrue(a < b), but with a nicer default message."""
        ...
    def assertLessEqual(self, a, b, msg = ...):
        """Just like self.assertTrue(a <= b), but with a nicer default message."""
        ...
    def assertListEqual(self, list1, list2, msg = ...):
        """A list-specific equality assertion."""
        ...
    def assertLogs(self, logger = ..., level = ..., formatter = ...):
        """Fail unless a log message of level *level* or higher is emitted
on *logger_name* or its children.  If omitted, *level* defaults to
INFO and *logger* defaults to the root logger."""
        ...
    def assertMultiLineEqual(self, first, second, msg = ...):
        """Assert that two multi-line strings are equal."""
        ...
    def assertNoLogs(self, logger = ..., level = ...):
        """Fail unless no log messages of level *level* or higher are emitted
on *logger_name* or its children."""
        ...
    def assertNotAlmostEqual(self, first, second, places = ..., msg = ..., delta = ...):
        """Fail if the two objects are equal as determined by their
difference rounded to the given number of decimal places
(default 7) and comparing to zero, or by comparing that the
difference between the two objects is less than the given delta."""
        ...
    def assertNotEndsWith(self, s, suffix, msg = ...): ...
    def assertNotEqual(self, first, second, msg = ...):
        """Fail if the two objects are equal as determined by the '!='
operator."""
        ...
    def assertNotHasAttr(self, obj, name, msg = ...): ...
    def assertNotIn(self, member, container, msg = ...):
        """Just like self.assertTrue(a not in b), but with a nicer default message."""
        ...
    def assertNotIsInstance(self, obj, cls, msg = ...):
        """Included for symmetry with assertIsInstance."""
        ...
    def assertNotIsSubclass(self, cls, superclass, msg = ...): ...
    def assertNotRegex(self, text, unexpected_regex, msg = ...):
        """Fail the test if the text matches the regular expression."""
        ...
    def assertNotStartsWith(self, s, prefix, msg = ...): ...
    def assertRaises(self, expected_exception, *args, **kwargs):
        """Fail unless an exception of class expected_exception is raised
by the callable when invoked with specified positional and
keyword arguments. If a different type of exception is
raised, it will not be caught, and the test case will be
deemed to have suffered an error, exactly as for an
unexpected exception."""
        ...
    def assertRaisesRegex(self, expected_exception, expected_regex, *args, **kwargs):
        """Asserts that the message in a raised exception matches a regex."""
        ...
    def assertRegex(self, text, expected_regex, msg = ...):
        """Fail the test unless the text matches the regular expression."""
        ...
    def assertSequenceEqual(self, seq1, seq2, msg = ..., seq_type = ...):
        """An equality assertion for ordered sequences (like lists and tuples)."""
        ...
    def assertSetEqual(self, set1, set2, msg = ...):
        """A set-specific equality assertion."""
        ...
    def assertStartsWith(self, s, prefix, msg = ...): ...
    def assertTrue(self, expr, msg = ...):
        """Check that the expression is true."""
        ...
    def assertTupleEqual(self, tuple1, tuple2, msg = ...):
        """A tuple-specific equality assertion."""
        ...
    def assertWarns(self, expected_warning, *args, **kwargs):
        """Fail unless a warning of class warnClass is triggered
by the callable when invoked with specified positional and
keyword arguments.  If a different type of warning is
triggered, it will not be handled: depending on the other
warning filtering rules in effect, it might be silenced, printed
out, or raised as an exception."""
        ...
    def assertWarnsRegex(self, expected_warning, expected_regex, *args, **kwargs):
        """Asserts that the message in a triggered warning matches a regexp.
Basic functioning is similar to assertWarns() with the addition
that only warnings whose messages also match the regular expression
are considered successful matches."""
        ...
    def countTestCases(self): ...
    def debug(self):
        """Run the test without collecting errors in a TestResult"""
        ...
    def defaultTestResult(self): ...
    @classmethod
    def doClassCleanups(cls):
        """Execute all class cleanup functions. Normally called for you after
tearDownClass."""
        ...
    def doCleanups(self):
        """Execute all cleanup functions. Normally called for you after
tearDown."""
        ...
    @classmethod
    def enterClassContext(cls, cm):
        """Same as enterContext, but class-wide."""
        ...
    def enterContext(self, cm):
        """Enters the supplied context manager."""
        ...
    def fail(self, msg = ...):
        """Fail immediately, with the given message."""
        ...
    failureException: object
    def id(self): ...
    longMessage: bool
    maxDiff: int
    def run(self, result = ...): ...
    def setUp(self):
        """Hook method for setting up the test fixture before exercising it."""
        ...
    @classmethod
    def setUpClass(cls):
        """Hook method for setting up class fixture before running tests in the class."""
        ...
    def shortDescription(self):
        """Returns a one-line description of the test, or None if no
description has been provided."""
        ...
    def skipTest(self, reason):
        """Skip this test."""
        ...
    def subTest(self, msg = ..., **params):
        """Return a context manager that will return the enclosed block
of code in a subtest identified by the optional message and
keyword parameters.  A failure in the subtest marks the test
case as failed but resumes execution at the end of the enclosed
block, allowing further test code to be executed."""
        ...
    def tearDown(self):
        """Hook method for deconstructing the test fixture after testing it."""
        ...
    @classmethod
    def tearDownClass(cls):
        """Hook method for deconstructing the class fixture after running all tests in the class."""
        ...

class TestLoader:
    """This class is responsible for loading tests according to various criteria
and returning them wrapped in a TestSuite"""
    def __init__(self):
        """Initialize self.  See help(type(self)) for accurate signature."""
        ...
    def discover(self, start_dir, pattern = ..., top_level_dir = ...):
        """Find and return all test modules from the specified start
directory, recursing into subdirectories to find them and return all
tests found within them. Only test files that match the pattern will
be loaded. (Using shell style pattern matching.)"""
        ...
    def getTestCaseNames(self, testCaseClass):
        """Return a sorted sequence of method names found within testCaseClass"""
        ...
    def loadTestsFromModule(self, module, *, pattern = ...):
        """Return a suite of all test cases contained in the given module"""
        ...
    def loadTestsFromName(self, name, module = ...):
        """Return a suite of all test cases given a string specifier."""
        ...
    def loadTestsFromNames(self, names, module = ...):
        """Return a suite of all test cases found using the given sequence
of string specifiers. See 'loadTestsFromName()'."""
        ...
    def loadTestsFromTestCase(self, testCaseClass):
        """Return a suite of all test cases contained in testCaseClass"""
        ...
    @staticmethod
    def sortTestMethodsUsing(x, y):
        """Return -1 if x < y, 0 if x == y and 1 if x > y"""
        ...
    suiteClass: object
    testMethodPrefix: str
    testNamePatterns: object

class TestResult:
    """Holder for test result information."""
    def __init__(self, stream = ..., descriptions = ..., verbosity = ...):
        """Initialize self.  See help(type(self)) for accurate signature."""
        ...
    def addDuration(self, test, elapsed):
        """Called when a test finished to run, regardless of its outcome.
*test* is the test case corresponding to the test method.
*elapsed* is the time represented in seconds, and it includes the
execution of cleanup functions."""
        ...
    def addError(self, test, err):
        """Called when an error has occurred. 'err' is a tuple of values as
returned by sys.exc_info()."""
        ...
    def addExpectedFailure(self, test, err):
        """Called when an expected failure/error occurred."""
        ...
    def addFailure(self, test, err):
        """Called when an error has occurred. 'err' is a tuple of values as
returned by sys.exc_info()."""
        ...
    def addSkip(self, test, reason):
        """Called when a test is skipped."""
        ...
    def addSubTest(self, test, subtest, err):
        """Called at the end of a subtest.
'err' is None if the subtest ended successfully, otherwise it's a
tuple of values as returned by sys.exc_info()."""
        ...
    def addSuccess(self, test):
        """Called when a test has completed successfully"""
        ...
    def addUnexpectedSuccess(self, test):
        """Called when a test was expected to fail, but succeed."""
        ...
    def printErrors(self):
        """Called by TestRunner after test run"""
        ...
    def startTest(self, test):
        """Called when the given test is about to be run"""
        ...
    def startTestRun(self):
        """Called once before any tests are executed."""
        ...
    def stop(self):
        """Indicates that the tests should be aborted."""
        ...
    def stopTest(self, test):
        """Called when the given test has been run"""
        ...
    def stopTestRun(self):
        """Called once after all tests are executed."""
        ...
    def wasSuccessful(self):
        """Tells whether or not this result was a success."""
        ...

class TestSuite(BaseTestSuite):
    """A test suite is a composite test consisting of a number of TestCases."""
    def debug(self):
        """Run the tests without collecting errors in a TestResult"""
        ...
    def run(self, result, debug = ...): ...

class TextTestResult(TestResult):
    """A test result class that can print formatted text results to a stream."""
    def __init__(self, stream, descriptions, verbosity, *, durations = ...):
        """Construct a TextTestResult. Subclasses should accept **kwargs
to ensure compatibility as the interface changes."""
        ...
    def addError(self, test, err):
        """Called when an error has occurred. 'err' is a tuple of values as
returned by sys.exc_info()."""
        ...
    def addExpectedFailure(self, test, err):
        """Called when an expected failure/error occurred."""
        ...
    def addFailure(self, test, err):
        """Called when an error has occurred. 'err' is a tuple of values as
returned by sys.exc_info()."""
        ...
    def addSkip(self, test, reason):
        """Called when a test is skipped."""
        ...
    def addSubTest(self, test, subtest, err):
        """Called at the end of a subtest.
'err' is None if the subtest ended successfully, otherwise it's a
tuple of values as returned by sys.exc_info()."""
        ...
    def addSuccess(self, test):
        """Called when a test has completed successfully"""
        ...
    def addUnexpectedSuccess(self, test):
        """Called when a test was expected to fail, but succeed."""
        ...
    def getDescription(self, test): ...
    def printErrorList(self, flavour, errors): ...
    def printErrors(self):
        """Called by TestRunner after test run"""
        ...
    separator1: str
    separator2: str
    def startTest(self, test):
        """Called when the given test is about to be run"""
        ...

class TextTestRunner:
    """A test runner class that displays results in textual form."""
    def __init__(self, stream = ..., descriptions = ..., verbosity = ..., failfast = ..., buffer = ..., resultclass = ..., warnings = ..., *, tb_locals = ..., durations = ...):
        """Construct a TextTestRunner."""
        ...
    resultclass: object
    def run(self, test):
        """Run the given test case or test suite."""
        ...

def addModuleCleanup(function, /, *args, **kwargs):
    """Same as addCleanup, except the cleanup items are called even if
setUpModule fails (unlike tearDownModule)."""
    ...

defaultTestLoader: object
def doModuleCleanups():
    """Execute all module cleanup functions. Normally called for you after
tearDownModule."""
    ...

def enterModuleContext(cm):
    """Same as enterContext, but module-wide."""
    ...

def expectedFailure(test_item): ...

def installHandler(): ...

class main:
    """A command-line program that runs a set of tests; this is primarily
for making test modules conveniently executable."""
    def __init__(self, module = ..., defaultTest = ..., argv = ..., testRunner = ..., testLoader = ..., exit = ..., verbosity = ..., failfast = ..., catchbreak = ..., buffer = ..., warnings = ..., *, tb_locals = ..., durations = ...):
        """Initialize self.  See help(type(self)) for accurate signature."""
        ...
    buffer: object
    catchbreak: object
    def createTests(self, from_discovery = ..., Loader = ...): ...
    failfast: object
    module: object
    def parseArgs(self, argv): ...
    progName: object
    def runTests(self): ...
    testNamePatterns: object
    verbosity: int
    warnings: object

def registerResult(result): ...

def removeHandler(method = ...): ...

def removeResult(result): ...

def skip(reason):
    """Unconditionally skip a test."""
    ...

def skipIf(condition, reason):
    """Skip a test if the condition is true."""
    ...

def skipUnless(condition, reason):
    """Skip a test unless the condition is true."""
    ...
