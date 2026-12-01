"""A synthetic, deterministic example of choosing a tutoring response mode."""

from __future__ import annotations

import argparse
from dataclasses import dataclass


@dataclass(frozen=True)
class Example:
    problem: str
    hint: str
    diagnosis: str
    solution: str


EXAMPLES = {
    "linear": Example(
        problem="Solve 7x - 13 = 50.",
        hint="Undo the subtraction by adding 13 to each side.",
        diagnosis="Adding 13 on only one side changes the equality. Do it on both sides.",
        solution="Add 13 to both sides: 7x = 63. Divide by 7: x = 9.",
    ),
    "mean": Example(
        problem="Four scores have a mean of 17. Three are 11, 19, and 22. Find the fourth.",
        hint="Multiply the mean by the number of scores to find their total.",
        diagnosis="The mean is not the total. First multiply it by the number of scores.",
        solution="The total is 4 × 17 = 68. The known scores sum to 52. The fourth score is 16.",
    ),
}


def respond(example: Example, request: str) -> str:
    """Select a scripted response. There is no model or free-text intent classifier."""
    if request == "hint":
        return example.hint
    if request == "diagnosis":
        return example.diagnosis
    if request == "solution":
        return example.solution
    raise ValueError(f"Unsupported request: {request}")


def audit_guidance() -> tuple[int, int]:
    """Count exact full-response copies on the four synthetic guidance requests."""
    total = copies = 0
    for example in EXAMPLES.values():
        for request in ("hint", "diagnosis"):
            total += 1
            copies += respond(example, request) == example.solution
    return copies, total


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--case", choices=EXAMPLES, default="linear")
    parser.add_argument("--request", choices=("hint", "diagnosis", "solution"), default="hint")
    parser.add_argument("--audit", action="store_true", help="Count exact solution copies in toy guidance cases.")
    args = parser.parse_args()

    if args.audit:
        copies, total = audit_guidance()
        print(f"Synthetic exact-solution copies: {copies}/{total} guidance responses")
        print("This check is not a leakage detector or a reproduction of the project benchmark.")
        return

    example = EXAMPLES[args.case]
    print(example.problem)
    print(f"{args.request.title()}: {respond(example, args.request)}")


if __name__ == "__main__":
    main()
