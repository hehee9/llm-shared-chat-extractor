"""
Minimal Python library usage example.

Run from the repository root:

    $env:PYTHONPATH = "src"
    python examples/python_usage.py "https://chatgpt.com/share/..."
"""

from __future__ import annotations

import sys

from llm_shared_chat import extract_share


def main() -> int:
    if len(sys.argv) != 2:
        print("usage: python examples/python_usage.py <share-url>", file=sys.stderr)
        return 1

    conversation = extract_share(sys.argv[1])
    print(f"{conversation['service']}: {conversation['title']}")
    print(f"messages: {len(conversation['messages'])}")
    for message in conversation["messages"]:
        first_line = (message["content"] or "").splitlines()[0] if message.get("content") else ""
        print(f"- {message['role']}: {first_line[:100]}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
