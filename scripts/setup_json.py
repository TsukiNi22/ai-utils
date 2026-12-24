#!/usr/bin/env python3
"""
Turn the records of setup.sh and context/setup.sh (--json) into one JSON object.

Usage: <records> | python3 scripts/setup_json.py

One record per line, tab separated: a section, then key=value fields. Section "." is the object itself, any other
section appends one object to that list. A dot in a key nests it (rtk.installed), key:json holds a JSON value and
key:words a list of words separated by spaces.
"""

import argparse
import json
import sys

def field(target: dict, text: str) -> None:
    """Put one key=value field in the object, at the place its key says."""
    key, _, value = text.partition("=")
    key, _, kind = key.partition(":")
    *parents, name = key.split(".")
    for parent in parents:
        target = target.setdefault(parent, {})
    if kind == "json":
        target[name] = json.loads(value)
    elif kind == "words":
        target[name] = value.split()
    else:
        target[name] = value

def build(lines: list[str]) -> dict:
    """The object the records describe."""
    data: dict = {}
    for line in lines:
        section, *fields = line.split("\t")
        if not section:
            continue
        target: dict = data
        if section != ".":
            target = {}
            data.setdefault(section, []).append(target)
        for text in fields:
            field(target, text)
    return data

def main() -> int:
    argparse.ArgumentParser(description="Records of the setup scripts (stdin) to one JSON object (stdout)").parse_args()
    lines = sys.stdin.buffer.read().decode("utf-8", errors="replace").split("\n")  # utf-8 whatever the locale is
    sys.stdout.buffer.write((json.dumps(build(lines), ensure_ascii=False) + "\n").encode("utf-8"))
    return 0

if __name__ == "__main__":
    sys.exit(main())
