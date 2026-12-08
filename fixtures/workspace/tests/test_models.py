"""Tests for app.models."""
from app.models import Greeter


def test_greeter_default() -> None:
    g = Greeter()
    assert g.greet("World") == "Hello, World!"


class TestGreeterCustom:
    def test_custom_prefix(self) -> None:
        g = Greeter("Hi")
        assert g.greet("Ada") == "Hi, Ada!"
