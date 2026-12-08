"""Valid Python 3.8–3.14 constructs that must always parse with zero errors."""
from __future__ import annotations

type Matrix[T = float] = list[list[T]]


async def fetch_all[T](items: list[T], /, *, limit: int = 10) -> list[T]:
    results: list[T] = []
    if (n := len(items)) > limit:
        items = items[:limit]
    match n:
        case 0:
            return []
        case 1 | 2 as small if small > 0:
            results.extend(items)
        case _:
            results = [x for x in items if x is not None]
    return results


def try_groups() -> None:
    try:
        with (open("a.txt") as a, open("b.txt") as b):
            _ = (a, b)
    except* ValueError as eg:
        _ = eg
    finally:
        pass


class Demo:
    """Example class with decorators and f-strings."""

    VALUE: int = 42

    @property
    def label(self) -> str:
        name = "world"
        return f"Demo({name=}, {self.VALUE!r})"
