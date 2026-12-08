"""Application service using Greeter."""
from app.models import Greeter


def welcome(name: str) -> str:
    greeter = Greeter("Welcome")
    text = greeter.greet(name)
    return text.upper()
