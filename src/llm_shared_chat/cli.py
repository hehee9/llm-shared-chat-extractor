from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path

from .extractor import ShareExtractError, extract_share, to_markdown


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Extract public shared ChatGPT, Gemini, and Claude conversations.")
    parser.add_argument("url", help="Shared conversation URL")
    parser.add_argument("-o", "--output", help="Write result to this file instead of stdout")
    parser.add_argument("--format", choices=["json", "markdown"], default="json")
    parser.add_argument("--pretty", action="store_true", help="Pretty-print JSON")
    args = parser.parse_args(argv)

    conversation = extract_share(args.url)
    if args.format == "markdown":
        text = to_markdown(conversation)
    else:
        text = json.dumps(conversation, ensure_ascii=False, indent=2 if args.pretty else None)

    if args.output:
        path = Path(args.output)
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(text, encoding="utf-8")
    else:
        print(text)
    return 0


if __name__ == "__main__":
    try:
        raise SystemExit(main())
    except ShareExtractError as exc:
        print(f"error: {exc}", file=sys.stderr)
        raise SystemExit(2)
