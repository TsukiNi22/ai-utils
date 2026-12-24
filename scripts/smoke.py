#!/usr/bin/env python3
"""
Smoke test of the command line scripts of the repository: each one answers --help.

Usage: python3 scripts/smoke.py [--exclude TEXT]... [--list]

Every Python script with a main (or argparse) and every shell script handling --help, in scripts/, claude-ai/,
context/, setup.sh and the scripts/ folder of each skill (templates, the modules of a package and SKIP left aside), is
run with --help in an empty folder with an empty HOME: it must end with 0 and print its usage. Python runs without its
site-packages (-E -S), like the CI image: --help must not need a third-party module. Exit 1 when one fails.
"""

import argparse
import os
import subprocess
import sys
import tempfile
from pathlib import Path

REPO = Path(__file__).resolve().parents[1]
TIMEOUT = 30
SKIP = { # not a command line: run elsewhere or by another program
    "scripts/compress/selftest.py": "a self test, run on its own by the CI",
    "skills/code-mode/code-mode/scripts/fake_server.py": "the fake MCP server of the self test (stdio)",
    "skills/code-mode/code-mode/scripts/selftest.py": "a self test, run on its own by the CI",
    "skills/system/erase/scripts/selftest.py": "a self test, run on its own by the CI",
    "skills/docs/html-style/scripts/selftest.py": "a self test, run on its own by the CI",
    "skills/system/sliced-work/scripts/blender_tiles.py": "runs inside Blender (bpy)",
}

def candidates() -> list[Path]:
    """The scripts to run: the command line ones only (a module of a package has no main)."""
    found = [*REPO.glob("scripts/*.py"), *REPO.glob("claude-ai/*.py"), REPO / "setup.sh", REPO / "context" / "setup.sh",
             *REPO.glob("skills/*/*/scripts/*.py"), *REPO.glob("skills/*/*/scripts/*.sh")]
    scripts = []
    for path in sorted(set(found)):
        if str(path.relative_to(REPO)) in SKIP:
            continue
        text = path.read_text(encoding="utf-8", errors="ignore")
        if path.suffix == ".py" and ("__main__" in text or "argparse" in text):
            scripts.append(path)
        elif path.suffix == ".sh" and ("--help" in text or "-h)" in text):
            scripts.append(path)
    return scripts

def run_help(path: Path, home: str) -> str:
    """Run <path> --help; returns the problem, empty when it works."""
    command = [sys.executable, "-E", "-S", str(path), "--help"] if path.suffix == ".py" else ["bash", str(path), "--help"]
    env = {"PATH": os.environ.get("PATH", "/usr/bin:/bin"), "HOME": home, "LANG": "C.UTF-8", "PYTHONDONTWRITEBYTECODE": "1"}
    try:
        run = subprocess.run(command, cwd=home, env=env, stdin=subprocess.DEVNULL, capture_output=True, text=True,
                             timeout=TIMEOUT)
    except subprocess.TimeoutExpired:
        return f"no answer after {TIMEOUT} s"
    if run.returncode:
        last = (run.stderr or run.stdout).strip().splitlines()
        return f"exit {run.returncode}: {last[-1] if last else '(no output)'}"
    if not (run.stdout + run.stderr).strip():
        return "printed nothing"
    return ""

def main() -> int:
    parser = argparse.ArgumentParser(description="Run every command line script of the repository with --help.")
    parser.add_argument("--exclude", action="append", default=[], metavar="TEXT", help="skip the paths holding TEXT")
    parser.add_argument("--list", action="store_true", help="only list the scripts that would run")
    args = parser.parse_args()
    scripts = [path for path in candidates() if not any(text in str(path) for text in args.exclude)]
    if args.list:
        print("\n".join(str(path.relative_to(REPO)) for path in scripts))
        return 0
    failed = 0
    for path in scripts:
        with tempfile.TemporaryDirectory(prefix="smoke-") as home:
            problem = run_help(path, home)
        if problem:
            failed += 1
            print(f"FAIL {path.relative_to(REPO)}: {problem}")
    print(f"smoke: {len(scripts)} scripts, {failed} failed")
    return 1 if failed else 0

if __name__ == "__main__":
    sys.exit(main())
