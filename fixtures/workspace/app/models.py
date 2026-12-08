"""Domain models for the integration fixture."""


class Greeter:
    """Builds greetings for users."""

    def __init__(self, prefix: str = "Hello") -> None:
        self.prefix: str = prefix

    def greet(self, name: str) -> str:
        """Return a formatted greeting.

        Args:
            name: The person to greet.

        Returns:
            A greeting string.
        """
        return f"{self.prefix}, {name}!"
