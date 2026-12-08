# Generated from CPython 3.15.2 (PSF License).
"""Define names for built-in types that aren't directly accessible as a builtin."""

class AsyncGeneratorType:
    def aclose(self, /):
        """aclose() -> raise GeneratorExit inside generator."""
        ...
    ag_await: object
    ag_code: object
    ag_frame: object
    ag_running: object
    ag_state: object
    ag_suspended: object
    def asend(self, object, /):
        """asend(v) -> send 'v' in generator."""
        ...
    def athrow(self, *args, **kwargs):
        """athrow(value)
athrow(type[,value[,tb]])"""
        ...

class BuiltinFunctionType:
    def __call__(self, /, *args, **kwargs):
        """Call self as a function."""
        ...

class BuiltinMethodType:
    def __call__(self, /, *args, **kwargs):
        """Call self as a function."""
        ...

class CapsuleType:
    """Capsule objects let you wrap a C "void *" pointer in a Python
object.  They're a way of passing data through the Python interpreter
without creating your own custom type."""
    ...

class CellType:
    """Create a new cell object."""
    cell_contents: object

class ClassMethodDescriptorType:
    def __call__(self, /, *args, **kwargs):
        """Call self as a function."""
        ...

class CodeType:
    """Create a code object.  Not for the faint of heart."""
    co_argcount: object
    def co_branches(self, /): ...
    co_cellvars: object
    co_code: object
    co_consts: object
    co_exceptiontable: object
    co_filename: object
    co_firstlineno: object
    co_flags: object
    co_freevars: object
    co_kwonlyargcount: object
    def co_lines(self, /): ...
    co_linetable: object
    co_name: object
    co_names: object
    co_nlocals: object
    def co_positions(self, /): ...
    co_posonlyargcount: object
    co_qualname: object
    co_stacksize: object
    co_varnames: object
    def replace(self, /, **changes):
        """Return a copy of the code object with new values for the specified fields."""
        ...

class CoroutineType:
    def close(self, /):
        """close() -> raise GeneratorExit inside coroutine."""
        ...
    cr_await: object
    cr_code: object
    cr_frame: object
    cr_origin: object
    cr_running: object
    cr_state: object
    cr_suspended: object
    def send(self, object, /):
        """send(arg) -> send 'arg' into coroutine,
return next iterated value or raise StopIteration."""
        ...
    def throw(self, *args, **kwargs):
        """throw(value)
throw(type[,value[,traceback]])"""
        ...

class DynamicClassAttribute:
    """Route attribute access on a class to __getattr__."""
    def __init__(self, fget = ..., fset = ..., fdel = ..., doc = ...):
        """Initialize self.  See help(type(self)) for accurate signature."""
        ...
    def deleter(self, fdel): ...
    def getter(self, fget): ...
    def setter(self, fset): ...

class EllipsisType:
    """The type of the Ellipsis singleton."""
    ...

class FrameLocalsProxyType:
    """Create a write-through view of the locals dictionary for a frame."""
    def __getitem__(self, object, /): ...
    def __iter__(self, /):
        """Implement iter(self)."""
        ...
    def __len__(self, /):
        """Return len(self)."""
        ...
    def copy(self, /): ...
    def get(self, *args, **kwargs): ...
    def items(self, /): ...
    def keys(self, /): ...
    def pop(self, *args, **kwargs): ...
    def setdefault(self, *args, **kwargs): ...
    def update(self, object, /): ...
    def values(self, /): ...

class FrameType:
    def clear(self, /):
        """Clear all references held by the frame."""
        ...
    f_back: object
    f_builtins: object
    f_code: object
    f_generator: object
    f_globals: object
    f_lasti: object
    f_lineno: object
    f_locals: object
    f_trace: object
    f_trace_lines: object
    f_trace_opcodes: object

class FunctionType:
    """Create a function object."""
    def __call__(self, /, *args, **kwargs):
        """Call self as a function."""
        ...

class GeneratorType:
    def __iter__(self, /):
        """Implement iter(self)."""
        ...
    def __next__(self, /):
        """Implement next(self)."""
        ...
    def close(self, /):
        """close() -> raise GeneratorExit inside generator."""
        ...
    gi_code: object
    gi_frame: object
    gi_running: object
    gi_state: object
    gi_suspended: object
    gi_yieldfrom: object
    def send(self, object, /):
        """send(value) -> send 'value' into generator,
return next yielded value or raise StopIteration."""
        ...
    def throw(self, *args, **kwargs):
        """throw(value)
throw(type[,value[,tb]])"""
        ...

class GenericAlias:
    """Represent a PEP 585 generic type"""
    def __call__(self, /, *args, **kwargs):
        """Call self as a function."""
        ...
    def __getitem__(self, key, /):
        """Return self[key]."""
        ...
    def __iter__(self, /):
        """Implement iter(self)."""
        ...

class GetSetDescriptorType:
    ...

class LambdaType:
    """Create a function object."""
    def __call__(self, /, *args, **kwargs):
        """Call self as a function."""
        ...

class LazyImportType:
    """Represents a lazy import that will be resolved on first use."""
    def resolve(self, /):
        """Resolve the lazy import and return the imported object."""
        ...

class MappingProxyType:
    """Read-only proxy of a mapping."""
    def __getitem__(self, key, /):
        """Return self[key]."""
        ...
    def __iter__(self, /):
        """Implement iter(self)."""
        ...
    def __len__(self, /):
        """Return len(self)."""
        ...
    def copy(self, /):
        """D.copy() -> a shallow copy of D"""
        ...
    def get(self, key, default = ..., /):
        """Return the value for key if key is in the mapping, else default."""
        ...
    def items(self, /):
        """D.items() -> a set-like object providing a view on D's items"""
        ...
    def keys(self, /):
        """D.keys() -> a set-like object providing a view on D's keys"""
        ...
    def values(self, /):
        """D.values() -> an object providing a view on D's values"""
        ...

class MemberDescriptorType:
    ...

class MethodDescriptorType:
    def __call__(self, /, *args, **kwargs):
        """Call self as a function."""
        ...

class MethodType:
    """Create a bound instance method object."""
    def __call__(self, /, *args, **kwargs):
        """Call self as a function."""
        ...

class MethodWrapperType:
    def __call__(self, /, *args, **kwargs):
        """Call self as a function."""
        ...

class ModuleType:
    """Create a module object."""
    def __init__(self, /, *args, **kwargs):
        """Initialize self.  See help(type(self)) for accurate signature."""
        ...

class NoneType:
    """The type of the None singleton."""
    ...

class NotImplementedType:
    """The type of the NotImplemented singleton."""
    ...

class SimpleNamespace:
    """A simple attribute-based namespace."""
    def __init__(self, /, *args, **kwargs):
        """Initialize self.  See help(type(self)) for accurate signature."""
        ...

class TracebackType:
    """Create a new traceback object."""
    tb_frame: object
    tb_lasti: object
    tb_lineno: object
    tb_next: object

class UnionType:
    """Represent a union type"""
    def __getitem__(self, key, /):
        """Return self[key]."""
        ...

class WrapperDescriptorType:
    def __call__(self, /, *args, **kwargs):
        """Call self as a function."""
        ...

def coroutine(func):
    """Convert regular generator function to a coroutine."""
    ...

def get_original_bases(cls, /):
    """Return the class's "original" bases prior to modification by `__mro_entries__`."""
    ...

def new_class(name, bases = ..., kwds = ..., exec_body = ...):
    """Create a class object dynamically using the appropriate metaclass."""
    ...

def prepare_class(name, bases = ..., kwds = ...):
    """Call the __prepare__ method of the appropriate metaclass."""
    ...

def resolve_bases(bases):
    """Resolve MRO entries dynamically as specified by PEP 560."""
    ...
