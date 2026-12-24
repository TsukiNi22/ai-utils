#!/usr/bin/env python3
"""
Self test of sync_nav.py on pages made in a temporary folder: which page is reported as having no French version.

Usage:
    selftest.py
"""

import subprocess
import sys
import tempfile
from pathlib import Path

SYNC = Path(__file__).resolve().parent / "sync_nav.py"
SELECTOR = '<style>:root[lang="en"] [data-lang="fr"] { display: none; }</style>'
SWITCH = '<div class="lang-switch"><button data-set-lang="fr">FR</button></div>'
TABLE = '<script>\nwindow.DOC_FR = {\n  "Graph": "Graphe"\n};\n</script>'
CASES = [  # name, kind, body, reported
    ("graph translated by its table", "graph", SELECTOR + TABLE, False),
    ("graph with an empty table", "graph", SELECTOR + "<script>window.DOC_FR = {};</script>", True),
    ("graph without table", "graph", SELECTOR + "<script>var FR = window.DOC_FR || {};</script>", True),
    ("explanation with the table of the UI words only", "explain", SELECTOR + TABLE, True),
    ("explanation with French blocks", "explain", '<p data-lang="fr">Bonjour</p>', False),
]

def page(kind: str, body: str) -> str:
    return f'<html lang="en" data-page="{kind}"><title>{kind}</title><div class="top-actions"></div>{body}</html>'

def main() -> int:
    if len(sys.argv) > 1:
        print(__doc__.strip())
        return 0 if sys.argv[1] in ("-h", "--help") else 2
    failed = 0
    for name, kind, body, reported in CASES:
        with tempfile.TemporaryDirectory() as folder:
            Path(folder, "guide.html").write_text(page("guide", SWITCH + '<p data-lang="fr">Bonjour</p>'), encoding="utf-8")
            Path(folder, "tested.html").write_text(page(kind, body), encoding="utf-8")
            done = subprocess.run([sys.executable, str(SYNC), folder], capture_output=True, text=True, check=False)
        ok = done.returncode == 0 and ("warning: tested.html" in done.stdout) is reported and "warning: guide.html" not in done.stdout
        failed += not ok
        print(f"{'ok  ' if ok else 'FAIL'} {name}" + ("" if ok else f": {done.stdout}{done.stderr}"))
    print(f"selftest: {len(CASES) - failed} of {len(CASES)} checks passed")
    return 1 if failed else 0

if __name__ == "__main__":
    sys.exit(main())
