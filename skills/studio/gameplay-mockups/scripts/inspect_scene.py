#!/usr/bin/env python3
"""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""

 ██╗  ██╗ █████╗ ██████╗ ████████╗ █████╗ ███╗   ██╗██╗ █████╗
 ╚██╗██╔╝██╔══██╗██╔══██╗╚══██╔══╝██╔══██╗████╗  ██║██║██╔══██╗
  ╚███╔╝ ███████║██████╔╝   ██║   ███████║██╔██╗ ██║██║███████║
  ██╔██╗ ██╔══██║██╔══██╗   ██║   ██╔══██║██║╚██╗██║██║██╔══██║
 ██╔╝ ██╗██║  ██║██║  ██║   ██║   ██║  ██║██║ ╚████║██║██║  ██║
 ╚═╝  ╚═╝╚═╝  ╚═╝╚═╝  ╚═╝   ╚═╝   ╚═╝  ╚═╝╚═╝  ╚═══╝╚═╝╚═╝  ╚═╝

Edition:
##  04/12/2026 by MaxPeix

File Name:
##  inspect_scene.py

File Description:
##  Finds the mistakes of a scene before it is rendered, in node, without a browser: objects that fly, sink, overlap or flicker,
##  errors of the code, unknown names. One line per problem, the worst first, with the place in the picture and the fix.
##  The checks are in templates/inspect.js (rules and levels: reference/inspect.md); shoot.py runs them before each render
"""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""
from __future__ import annotations # Used for the type hints
import json # Used for the lines of node, the cache file
import os # Used for cpu_count
import pathlib # Used for Path
import re # Used for search
import shutil # Used for which
import subprocess # Used for Popen
import sys # Used for argv, exit, stderr
import time # Used for monotonic
from concurrent.futures import ThreadPoolExecutor # Used to run 3 node processes at once
from shoot import SCENE_KEY, cache_key, scene_sources # Same scenes and same hash as the renders

USAGE = """usage: inspect_scene.py <game folder> [scene...] [options]
  finds the mistakes of the scenes without rendering them (node, no browser); exit 1 when there is an error
  --all          the small ones too (info), and what the picture hides
  --pair a,b     only the overlap between two objects, with the smallest move that parts them (one name: with all the others)
  --list         the objects: name, class, size, place, rectangle in the picture, visible part, nearest other object
  --json         one JSON line per scene
  --force        ignore the results kept in out/.inspect.json
  --budget MS    stops the slow checks of a scene after MS milliseconds and says which ones were left out
"""
ENGINE = pathlib.Path(__file__).resolve().parent.parent / "templates" / "inspect.js" # for a game folder made before it
LIMIT = 180 # seconds, for one node process
ALONE = 60 # seconds, for a scene tried again alone
SHARE = 8 # scenes for one node process, at most 3 processes

# ========== node ==========
def script_of(folder: pathlib.Path) -> pathlib.Path:
    """inspect.js of the game folder, else the one of the skill."""
    own = folder / "inspect.js"
    return own if own.exists() else ENGINE

def real_error(text: str) -> str:
    """The error in what a stopped node wrote, with its file and line; its last line is only the version of node."""
    lines = [line.strip() for line in text.splitlines() if line.strip() and not line.startswith("Node.js v")]
    if not lines:
        return "node stopped without a word"
    what = next((line for line in lines if re.match(r"(Uncaught )?\w*Error\b|FATAL ERROR", line)), lines[-1])
    place = re.search(r"([\w.-]+\.js:\d+)", "\n".join(line for line in lines if line != what))
    return what[:200] + (f" ({place[1]})" if place and place[1] not in what else "")

def run_once(command: list[str], limit: int) -> tuple[dict[str, dict], str]:
    """One node process: the line of each scene, and why it stopped when it did."""
    try:
        run = subprocess.run(command, stdin=subprocess.DEVNULL, capture_output=True, text=True, encoding="utf-8", timeout=limit, check=False)
        text, problem = run.stdout, real_error(run.stderr) if run.returncode else ""
    except subprocess.TimeoutExpired as err:
        text = (err.stdout or b"").decode("utf-8", "replace") if not isinstance(err.stdout, str) else err.stdout
        problem = f"stopped after {limit} s: endless loop, or too many triangles"
    entries = [json.loads(line) for line in text.splitlines() if line.startswith("{") and line.endswith("}")]
    return {entry["scene"]: entry for entry in entries}, problem

def run_node(folder: pathlib.Path, scenes: list[str], options: list[str]) -> dict[str, dict]:
    """Runs inspect.js on the scenes, in up to 3 processes; returns its line of each scene ('*': the files do not load).
    A scene that stops node does not take the others with it: those left are tried alone, and the one that fails says why."""
    node = shutil.which("node")
    if node is None:
        raise FileNotFoundError("node not found")
    command = [node, "--max-semi-space-size=32", str(script_of(folder)), str(folder)]
    most = max(1, min(3, (os.cpu_count() or 1) // 2))
    count = min(most, -(-len(scenes) // SHARE))
    found: dict[str, dict] = {}
    why: dict[str, str] = {}
    with ThreadPoolExecutor(most) as pool:
        groups = [scenes[i::count] for i in range(count)]
        for group, (entries, problem) in zip(groups, pool.map(lambda group: run_once([*command, *group, *options], LIMIT), groups)):
            found.update(entries)
            why.update({scene: problem for scene in group if scene not in entries})
        again = [] if "*" in found else [scene for scene in why if len(scenes) > 1]
        for scene, (entries, problem) in zip(again, pool.map(lambda scene: run_once([*command, scene, *options], ALONE), again)):
            found.update(entries)
            why[scene] = problem
    if "*" in found:
        return found
    for scene in scenes:
        if scene not in found:
            line = f"warning {scene} engine: not checked: {why.get(scene) or 'no answer of node'}"
            found[scene] = {"scene": scene, "failed": True, "finds": [{"level": "warning", "code": "engine", "object": "", "line": line}]}
    return found

# ========== medium x subject: the table of gallery.py ==========
def medium_finds(scene: str, entry: dict, media: list[str]) -> list[dict]:
    """A medium that does not suit the subject of the scene; nothing when the subject or the medium is unknown."""
    try:
        import gallery # pylint: disable=import-outside-toplevel
    except ImportError: # a game folder without the gallery
        return []
    subject = gallery.SCENE_SUBJECT.get(scene) or entry.get("kind")
    model = scene if scene in gallery.SCENE_SUBJECT else next((name for name, kind in gallery.SCENE_SUBJECT.items() if kind == subject), None)
    if model is None:
        return []
    out = []
    for medium in dict.fromkeys(name for name in [entry.get("medium"), *media] if name):
        if gallery.media_fit(medium, model) == "avoid" or scene in gallery.MEDIUM_SKIP.get(medium, []):
            best = [name for name in gallery.MEDIA_FIT.get(subject, {}).get("best", []) if scene not in gallery.MEDIUM_SKIP.get(name, [])][:3]
            out.append({"level": "warning", "code": "medium", "object": medium,
                        "line": f"warning {scene} medium: {medium} does not suit this subject ({subject}) -> {', '.join(best)}"})
    return out

# ========== results, kept for each scene ==========
def check(folder: pathlib.Path, scenes: list[str], force: bool = False, every: bool = False, budget: int = 0,
          media: list[str] | None = None) -> dict[str, dict]:
    """The result of each scene, from out/.inspect.json when neither its code nor a file it uses changed.
    budget: ms for a scene, 0 = all the checks (a whole result that is kept serves both); media: those asked on top of P.medium."""
    path = folder / "out" / ".inspect.json"
    try:
        kept = json.loads(path.read_text(encoding="utf-8")) if not force else {}
    except (OSError, ValueError):
        kept = {}
    sources = scene_sources((folder / "scenes.js").read_text(encoding="utf-8"))
    script = script_of(folder).read_text(encoding="utf-8")
    keys = {scene: cache_key(folder, sources.get(scene, "") + script, {"inspect": 2 if every else 1}) for scene in dict.fromkeys(scenes)}
    todo = [scene for scene, key in keys.items() if kept.get(scene, {}).get("key") not in ([key, f"{key}/{budget}"] if budget else [key])]
    if todo:
        found = run_node(folder, todo, (["--all"] if every else []) + (["--budget", str(budget)] if budget else []))
        if "*" in found: # a file that does not load: every scene has this error, nothing to keep
            return {scene: found["*"] for scene in keys}
        for scene in todo:
            kept[scene] = {**found[scene], "key": f"{keys[scene]}/{budget}" if found[scene].get("left") else keys[scene]}
        path.parent.mkdir(exist_ok=True)
        new = path.with_suffix(".tmp")
        new.write_text(json.dumps({scene: entry for scene, entry in kept.items() if not entry.get("failed")}), encoding="utf-8")
        new.replace(path)
    return {scene: {**kept[scene], "finds": kept[scene]["finds"] + medium_finds(scene, kept[scene], media or [])} for scene in keys}

def left_line(scene: str, entry: dict) -> list[str]:
    """What the budget left out, in one line (none: everything was checked)."""
    return [f"info {scene}: not checked in time: {', '.join(entry['left'])}"] if entry.get("left") else []

def lines_of(entry: dict, every: bool = False) -> list[str]:
    """The lines of a scene, the worst first; the info ones only with every."""
    return [find["line"] for find in entry["finds"] if every or find["level"] != "info"]

def has_error(entry: dict) -> bool:
    """True when the scene must not be rendered as it is."""
    return any(find["level"] == "error" for find in entry["finds"])

def once(found: dict[str, dict], every: bool = False) -> list[str]:
    """The lines of all the scenes; a loose piece of a model is told once, with the other scenes that show it."""
    lines, models = [], {}
    for scene, entry in found.items():
        for line in lines_of(entry, every):
            model = re.search(r" loose: .* in (\w+)\(\) that touches", line)
            if model and model[1] in models:
                models[model[1]][1].append(scene)
                continue
            if model:
                models[model[1]] = (len(lines), [])
            if line not in lines:
                lines.append(line)
    for place, scenes in models.values():
        lines[place] += f" [also in {', '.join(scenes)}]" if scenes else ""
    return lines

# ========== command line ==========
def show_pairs(found: dict[str, dict]) -> None:
    """Prints what --pair found."""
    for scene, entry in found.items():
        for pair in entry.get("pair", []):
            move = ", ".join(f"{value:.3f}" for value in pair["move"])
            place = ", ".join(f"{value:.2f}" for value in pair["at"])
            print(f"{scene}: {pair['a']} goes {pair['depth'] * 100:.1f} cm into {pair['b']} at [{place}] -> move {pair['a']} by [{move}]")
        if "pair" in entry and not entry["pair"]:
            print(f"{scene}: no overlap")
        for find in entry.get("finds", []):
            print(find["line"])

def main() -> int:
    args = sys.argv[1:]
    if "-h" in args or "--help" in args:
        print(USAGE, end="")
        return 0
    pair = None
    if "--pair" in args:
        i = args.index("--pair")
        pair = args[i + 1] if i + 1 < len(args) and not args[i + 1].startswith("--") else ""
        del args[i:i + 2]
    budget = "0"
    if "--budget" in args:
        i = args.index("--budget")
        budget = args[i + 1] if i + 1 < len(args) else ""
        del args[i:i + 2]
    flags = {flag: flag in args for flag in ("--all", "--list", "--json", "--force")}
    args = [arg for arg in args if arg not in flags]
    if not args or pair == "" or not budget.isdigit() or any(arg.startswith("--") for arg in args):
        sys.stderr.write(USAGE)
        return 2
    folder = pathlib.Path(args[0]).resolve()
    try:
        text = (folder / "scenes.js").read_text(encoding="utf-8")
        scenes = args[1:] or [key or name for key, name in SCENE_KEY.findall(text)]
        if pair or flags["--list"]:
            found = run_node(folder, scenes, ["--pair", pair] if pair else ["--list"])
        else:
            start = time.monotonic()
            found = check(folder, scenes, flags["--force"], flags["--all"], int(budget))
    except (OSError, RuntimeError) as err:
        sys.stderr.write(f"{err}\n")
        return 2
    if flags["--json"]:
        print("\n".join(json.dumps({key: value for key, value in entry.items() if key != "key"}) for entry in found.values()))
    elif pair:
        show_pairs(found)
    elif flags["--list"]:
        for scene, entry in found.items():
            print("\n".join(f"{scene}: {line}" for line in entry.get("list", []) + lines_of(entry | {"finds": entry.get("finds", [])})))
    if pair or flags["--list"]:
        return 1 if any(has_error(entry | {"finds": entry.get("finds", [])}) for entry in found.values()) else 0
    if not flags["--json"]:
        lines = once(found, flags["--all"])
        count = {level: sum(line.startswith(level) for line in lines) for level in ("error", "warning")}
        lines += [line for scene, entry in found.items() for line in left_line(scene, entry)]
        print("\n".join([*lines, f"{len(found)} scenes: {count['error']} errors, {count['warning']} warnings, "
                         f"{time.monotonic() - start:.1f}s"]))
    return 1 if any(has_error(entry) for entry in found.values()) else 0

if __name__ == "__main__":
    sys.exit(main())
