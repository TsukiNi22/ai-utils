#!/usr/bin/env python3
"""
PreToolUse hook on Bash: `rtk hook claude`, plus the commands written `\\cmd` (alias bypassed) that rtk skips.

Usage: ~/.claude/hooks/rtk-rewrite.py < hook-input.json    (installed by ./setup.sh context install)

The alias rules of this setup make the agent write `\\git status`, `\\grep -rn`, `\\ls`: rtk rewrites `command git` but
not `\\git`, so these outputs were never compacted. A `\\name` at the start of a command (start of the line, after ; && ||
| ( `$(`, outside quotes, before any heredoc body) becomes `command name` (the same alias bypass), then rtk decides. The
rewrite is kept only when rtk made one; otherwise the command runs as it was written. No rtk: nothing happens.
"""

import json
import re
import shutil
import subprocess
import sys

PREFIXED = re.compile(r"(^|[;&|(\n]\s*|\$\(\s*|\b(?:then|do|else)\s+)\\([A-Za-z][\w.+-]*)(?=\s|$)")
TIMEOUT = 10

def outside_quotes(text: str, at: int) -> bool:
    """True when position at is not inside a '...' or "..." string (a rough count, enough for a command line)."""
    before = re.sub(r"\\.", "", text[:at])
    return before.count("'") % 2 == 0 and before.count('"') % 2 == 0

def unprefix(command: str) -> str:
    """`\\name` at a command position -> `command name`, in the part before the first heredoc body."""
    match = re.search(r"<<-?\s*['\"]?\w+['\"]?[^\n]*\n", command)
    head, body = (command[:match.end()], command[match.end():]) if match else (command, "")
    def swap(found: re.Match[str]) -> str:
        return found.group(1) + "command " + found.group(2) if outside_quotes(head, found.start(2)) else found.group(0)
    return PREFIXED.sub(swap, head) + body

def main() -> int:
    if len(sys.argv) > 1 and sys.argv[1] in ("-h", "--help"):
        sys.stdout.write(__doc__.strip() + "\n")
        return 0
    raw = sys.stdin.read()
    rtk = shutil.which("rtk")
    if not rtk:
        return 0
    try:
        event = json.loads(raw)
        command = str(event["tool_input"]["command"])
    except (ValueError, KeyError, TypeError):
        return 0
    event["tool_input"]["command"] = unprefix(command)
    try:
        done = subprocess.run([rtk, "hook", "claude"], input=json.dumps(event), capture_output=True, text=True, timeout=TIMEOUT, check=False)
    except (OSError, subprocess.TimeoutExpired):
        return 0
    out = done.stdout.strip()
    try:
        rewritten = json.loads(out)["hookSpecificOutput"]["updatedInput"]["command"] if out else ""
    except (ValueError, KeyError, TypeError):
        rewritten = ""
    if rewritten and rewritten != command:
        sys.stdout.write(out + "\n")
    return 0

if __name__ == "__main__":
    sys.exit(main())
