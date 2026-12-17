#!/usr/bin/env python3
"""
Self test of compress.py without any model call: a source tree in a temporary folder, the model answers given by hand.

Usage: python3 scripts/compress/selftest.py

Checks: a line opening with inline code is not a fence (it swallowed the rest of a file); the units join back into the source; the final new line of a file stays when its last unit holds it and the model
answer drops it (build, then the lock hash and `check` stay stable, a second build writes nothing); the rules keep it
too; `accept` takes a hand fix that keeps the line counts and refuses one that does not. Exit 1 on a failure.
"""

import argparse
import contextlib
import io
import sys
import tempfile
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))

import compress  # noqa: E402
import units  # noqa: E402

# The last unit holds the final new line: a list item with a fence opened under it and never closed
SOURCE = ("# Title\n\nA first paragraph that is long enough to be converted by the model in the test.\n\n"
          "- an item of the list, long enough to be converted by the model in the test\n"
          "  ```text\n  a fence under the item, never closed\n  and its last line, several blocks rather than one huge.\n")
# An indented line opening with inline code (xcluster rendering.md): not a fence, the item ends before the next block
INLINE = ("- **Code blocks**: a fenced block with its language\n  ```` ```cpp ```` is drawn in a box.\n\n"
          "## Next heading\n\nA paragraph after it.\n")
CONFIG = '{"root": "..", "source": ".", "groups": {"all": ["doc.md"]}}'

# ===== Helpers =====
failures: list[str] = []

def ok(what: str, good: bool) -> None:
    print(f"{'ok  ' if good else 'FAIL'} {what}")
    if not good:
        failures.append(what)

def run(config_path: Path, command: str, *paths: str) -> tuple[int, str]:
    """One compress.py command in this process; its exit code and its output."""
    args = argparse.Namespace(command=command, paths=list(paths), force=False, all=False)
    out = io.StringIO()
    with contextlib.redirect_stdout(out):
        code = compress.COMMANDS[command](compress.Config(config_path), args)
    return code, out.getvalue()

# ===== Tests =====
def test_final_newline(root: Path) -> None:
    config_path = root / "sources" / "compress.json"
    config = compress.Config(config_path)
    parts = units.split(SOURCE)
    ok("units join back into the source", units.join(u.text for u in parts) == SOURCE)
    last = max(i for i, u in enumerate(parts) if u.kind == "text")
    ok("the last text unit holds the final new line (the case of the bug)", parts[last].text.endswith("\n"))
    answers = {i: u.text.rstrip("\n").replace("long enough", "long") for i, u in enumerate(parts) if u.kind == "text"}
    text, entry, _ = compress.assemble(config, "doc.md", answers)
    ok("a model answer without the final new line: the file keeps it", text.endswith("\n") and not text.endswith("\n\n"))
    ok("the lock hash is the hash of the file", entry["out"] == units.digest(text))
    (root / "doc.md").write_text(text, encoding="utf-8")
    config.lock["doc.md"] = entry
    config.save()
    code, out = run(config_path, "check")
    ok("check: in sync after the model pass", code == 0)
    code, out = run(config_path, "build")
    ok("build again: nothing written, the model form kept", code == 0 and "0 file(s) written" in out
       and (root / "doc.md").read_text(encoding="utf-8") == text)
    rules, _, _ = compress.assemble(compress.Config(config_path), "doc.md", None)
    ok("the rules alone keep the final new line", rules.endswith("\n"))

def test_inline_fence() -> None:
    parts = units.split(INLINE)
    ok("inline code at the start of a line is not a fence", [u.kind for u in parts] == ["text", "blank", "keep", "blank", "text", "blank"])
    ok("only the blank unit holds the final new line", not any(u.text.endswith("\n") for u in parts if u.kind != "blank"))
    ok("a real fence under an item still belongs to it", units.split("- item\n  ```text\n  x\n  ```\n")[0].text.count("\n") == 3)

def test_accept(root: Path) -> None:
    config_path = root / "sources" / "compress.json"
    path = root / "doc.md"
    text = path.read_text(encoding="utf-8")
    path.write_text(text.replace("A first paragraph", "A 1st paragraph"), encoding="utf-8")
    code, _ = run(config_path, "check")
    ok("check: a hand fix is out of sync", code == 1)
    code, out = run(config_path, "accept", "doc.md")
    ok("accept: a fix keeping the line counts is taken", code == 0 and "accepted" in out)
    ok("check: in sync after accept", run(config_path, "check")[0] == 0)
    path.write_text(path.read_text(encoding="utf-8").replace("A 1st paragraph", "A 1st\nparagraph"), encoding="utf-8")
    code, out = run(config_path, "accept", "doc.md")
    ok("accept: a fix changing a line count is refused", code == 1)

def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.parse_args()
    with tempfile.TemporaryDirectory(prefix="compress-selftest-") as folder:
        root = Path(folder)
        (root / "sources").mkdir()
        (root / "sources" / "compress.json").write_text(CONFIG, encoding="utf-8")
        (root / "sources" / "doc.md").write_text(SOURCE, encoding="utf-8")
        test_inline_fence()
        test_final_newline(root)
        test_accept(root)
    print(f"selftest: {len(failures)} failure(s)")
    return 1 if failures else 0

if __name__ == "__main__":
    sys.exit(main())
