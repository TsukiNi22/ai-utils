#!/usr/bin/env python3
"""
Compress the instruction files a model loads at every run (skills, references, CLAUDE.md, prompts), without any loss: a
readable English source is kept and edited, the compressed file is generated under the name that is loaded.

Usage: python3 compress.py [--config FILE] COMMAND [options] [PATH or GROUP ...]

Commands (no PATH / GROUP: everything):
  adopt      copy the files of the groups that have no source yet into the source tree (then: convert)
  estimate   tokens and dollars of the first pass and of the tests, no conversion
  convert    the model pass (form `mix`) on the units a model never converted: --model, --effort, --all (every unit again)
  build      write the files from their sources, no model: a changed unit gets the `tele-local` rules, the others keep theirs
  accept     keep a hand fix of a generated file (each unit kept to its number of lines): the lock takes it
  check      exit 1 when a source and its file are out of sync (for a CI), no model
  test       the zero-loss tests: --only read,audit,route,instr --maker --reader --auditor; exit 1 on a loss
  measure    tokens before / after per group
  status     units per form and per group

Edit a source, then `build`; after a big edit, `convert` gives the changed units their model form.
The configuration (JSON, `$COMPRESS_CONFIG`, else sources/compress.json, compress.json in the current folder):
  root      the folder of the generated files, relative to the configuration (default "..")
  source    the folder of the sources, same tree as the root (default "." = next to the configuration)
  groups    {"name": ["glob", ...]}: the files, relative to the root; a group is also the unit of the tests
  exclude   ["glob", ...]
  keep      ["regex", ...]: lines copied as they are (a line a script looks for, an @import)
  instr     {"system": ["file", ...], "head": "...", "tasks": [{"name", "ask", "match": [], "never": []}]}
The lock (compress.lock.json, next to the configuration, versioned) holds for each file the hash of each unit of the source,
its number of lines in the generated file and its form (m: model, t: rules, k: copied), and the hash of that file.
Standard library only; the model calls go through `claude -p` (claude_cli.py).
"""

import argparse
import concurrent.futures
import fnmatch
import json
import os
import re
import sys
import time
from pathlib import Path
from typing import Any

import claude_cli
import forms
import quiz
import units

PRICES = {"opus": (4.0, 5.0, 20.0), "sonnet": (2.0, 2.5, 10.0), "haiku": (0.1, 0.125, 0.5)}  # $ / Mtok: input, cache write, output
MODEL = "claude-opus-5-5"
OVERHEAD = 1100  # tokens of the prompts around a file
THINKING = 1.35  # output with the thinking / output alone, at a low effort
WORKERS = 4

class Config:
    def __init__(self, path: Path) -> None:
        data = json.loads(path.read_text(encoding="utf-8"))
        self.path = path
        self.root = (path.parent / data.get("root", "..")).resolve()
        self.source = (path.parent / data.get("source", ".")).resolve()
        self.groups: dict[str, list[str]] = data["groups"]
        self.exclude: list[str] = data.get("exclude", [])
        self.keep: list[str] = data.get("keep", [])
        self.instr: dict[str, Any] = data.get("instr", {})
        self.lock_path = path.with_name(path.stem + ".lock.json")
        self.lock: dict[str, dict[str, Any]] = json.loads(self.lock_path.read_text()) if self.lock_path.is_file() else {}

    def files(self, base: Path, wanted: list[str]) -> dict[str, str]:
        """path (relative) -> group, of the files of a tree; wanted: groups, files or folders."""
        out: dict[str, str] = {}
        for group, globs in self.groups.items():
            for pattern in globs:
                for path in sorted(base.glob(pattern)):
                    name = path.relative_to(base).as_posix()
                    if path.is_file() and not any(fnmatch.fnmatch(name, bad) for bad in self.exclude):
                        out.setdefault(name, group)
        if wanted:
            out = {n: g for n, g in out.items() if any(w in (g, n) or n.startswith(w.rstrip("/") + "/") for w in wanted)}
        return out

    def save(self) -> None:
        rows = [f"  {json.dumps(name)}: {json.dumps(self.lock[name])}" for name in sorted(self.lock)]  # a line per file: short diffs
        self.lock_path.write_text("{\n" + ",\n".join(rows) + "\n}\n", encoding="utf-8")

def find_config(given: str) -> Path:
    for name in [given or os.environ.get("COMPRESS_CONFIG", ""), "sources/compress.json", "compress.json"]:
        if name and Path(name).is_file():
            return Path(name).resolve()
    sys.exit("no configuration: --config FILE, $COMPRESS_CONFIG or sources/compress.json")

# ===== Source <-> generated =====
def known(config: Config, name: str, edited: bool = False) -> dict[str, tuple[str, str]]:
    """source unit hash -> (form, text) of what the generated file holds; empty when it was changed by hand
    (edited: read it anyway, by the line counts of the lock, empty when they no longer add up)."""
    lock, path = config.lock.get(name), config.root / name
    if not lock or not path.is_file():
        return {}
    text = path.read_text(encoding="utf-8")
    if units.digest(text) != lock["out"] and not edited:
        return {}
    lines, out, at = text.split("\n"), {}, 0
    entries = [entry.partition("/") for entry in lock["units"].split()]
    if sum(int(size) for _, _, size in entries) != len(lines):
        return {}
    for mark, _, size in entries:
        out[mark[1:]] = (mark[0], "\n".join(lines[at:at + int(size)]))
        at += int(size)
    return out

def ending(text: str, source: str) -> str:
    """A unit with the trailing new lines of its source unit: a model answer or the rules may drop them (the last unit
    of a file can hold the final new line)."""
    return text.rstrip("\n") + "\n" * (len(source) - len(source.rstrip("\n")))

def assemble(config: Config, name: str, converted: dict[int, str] | None = None) -> tuple[str, dict[str, Any], int]:
    """The generated text of a source, its lock entry, and how many units the rules wrote now."""
    memory, changed, texts, marks = known(config, name), 0, [], []
    source = (config.source / name).read_text(encoding="utf-8")
    for i, unit in enumerate(units.split(source, config.keep)):
        if unit.kind in ("blank", "keep"):
            form, text = "k", unit.text
        elif converted and i in converted:
            form, text = "m", converted[i]
        elif unit.hash in memory and memory[unit.hash][0] != "k":
            form, text = memory[unit.hash]
        else:
            form, text = "t", forms.local_unit(unit)
            changed += 1
        if form != "k":
            text = ending(text, unit.text)
        texts.append(text)
        marks.append(f"{form}{unit.hash}/{text.count(chr(10)) + 1}")
    out = units.join(texts)
    return out, {"out": units.digest(out), "units": " ".join(marks)}, changed

def problems(config: Config, wanted: list[str]) -> list[str]:
    """Every file out of sync, one line each."""
    out = []
    sources = config.files(config.source, wanted)
    for name in sorted(set(config.files(config.root, wanted)) - set(sources)):
        out.append(f"{name}: no source (compress.py adopt, then convert)")
    for name in sources:
        lock, path = config.lock.get(name), config.root / name
        if not path.is_file() or not lock:
            out.append(f"{name}: not generated (compress.py build)")
            continue
        text = path.read_text(encoding="utf-8")
        if units.digest(text) != lock["out"]:
            out.append(f"{name}: changed by hand (edit its source {os.path.relpath(config.source / name, config.root)}, then compress.py build)")
            continue
        now = [u.hash for u in units.split((config.source / name).read_text(encoding="utf-8"), config.keep)]
        if now != [entry.partition("/")[0][1:] for entry in lock["units"].split()]:
            out.append(f"{name}: its source changed (compress.py build)")
    if not wanted:
        out += [f"{name}: in the lock, its source is gone (compress.py build)" for name in sorted(set(config.lock) - set(sources))]
    return out

# ===== Commands =====
def adopt(config: Config, args: argparse.Namespace) -> int:
    done = 0
    for name in config.files(config.root, args.paths):
        dest = config.source / name
        if not dest.exists():
            dest.parent.mkdir(parents=True, exist_ok=True)
            dest.write_bytes((config.root / name).read_bytes())
            done += 1
    print(f"adopt: {done} sources written in {config.source}")
    return 0

def build(config: Config, args: argparse.Namespace) -> int:
    written = 0
    for name in config.files(config.source, args.paths):
        path = config.root / name
        lock = config.lock.get(name)
        if lock and path.is_file() and units.digest(path.read_text(encoding="utf-8")) != lock["out"] and not args.force:
            print(f"{name}: changed by hand, not written (put the change in its source, then build --force)")
            return 1
        memory_lost = bool(lock and args.force and not known(config, name))
        text, entry, changed = assemble(config, name)
        if not path.is_file() or path.read_text(encoding="utf-8") != text or lock != entry:
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_text(text, encoding="utf-8")
            config.lock[name] = entry
            written += 1
            print(f"{name}: {changed} unit(s) by the rules" + (" (the model form is lost: git checkout it first to keep it)" if memory_lost else ""))
    if not args.paths:
        present = config.files(config.source, [])
        config.lock = {name: entry for name, entry in config.lock.items() if name in present}
    config.save()
    print(f"build: {written} file(s) written")
    return 0

def accept(config: Config, args: argparse.Namespace) -> int:
    """Keep the hand fixes of generated files that kept the line count of each unit: the lock takes them."""
    if not args.paths:
        print("accept: give the generated file(s) fixed by hand")
        return 1
    for name in config.files(config.source, args.paths):
        lock, path = config.lock.get(name), config.root / name
        if not lock or not path.is_file() or units.digest(path.read_text(encoding="utf-8")) == lock["out"]:
            continue
        memory = known(config, name, edited=True)
        if not memory:
            print(f"{name}: the line count of a unit changed, not accepted (fix it in place, or edit its source and build --force)")
            return 1
        config.lock[name] = {"out": units.digest(path.read_text(encoding="utf-8")),
                             "units": " ".join(f"{memory[mark[1:]][0]}{mark[1:]}/{size}" for mark, _, size
                                               in (e.partition("/") for e in lock["units"].split()))}
        print(f"{name}: hand fix accepted")
    config.save()
    return 0

def check(config: Config, args: argparse.Namespace) -> int:
    found = problems(config, args.paths)
    for line in found:
        print(line)
    print(f"check: {len(config.files(config.source, args.paths))} files, {len(found)} out of sync")
    return 1 if found else 0

def convert(config: Config, args: argparse.Namespace) -> int:
    start, total = time.time(), 0.0
    def one(name: str) -> tuple[str, dict[int, str], list[str], float, str]:
        todo = units.split((config.source / name).read_text(encoding="utf-8"), config.keep)
        memory = known(config, name)
        wanted = {i for i, u in enumerate(todo) if args.all or memory.get(u.hash, ("t", ""))[0] != "m"}
        try:
            return name, *forms.model_units(todo, wanted, args.model, args.effort), ""
        except (RuntimeError, OSError, ValueError) as error:
            return name, {}, [], 0.0, str(error)[:300]
    failed = 0
    with concurrent.futures.ThreadPoolExecutor(args.workers) as pool:
        for name, done, notes, cost, error in pool.map(one, config.files(config.source, args.paths)):
            total += cost
            if error:
                failed += 1
                print(f"{name}: FAILED {error}", flush=True)
                continue
            text, entry, _ = assemble(config, name, done)
            path = config.root / name
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_text(text, encoding="utf-8")
            config.lock[name] = entry
            config.save()
            print(f"{name}: {len(done)} unit(s), ${cost:.3f}", *(f"\n  {note}" for note in notes), flush=True)
    print(f"convert: ${total:.2f}, {failed} failed, {time.time() - start:.0f} s")
    return 1 if failed else 0

def pairs(config: Config, wanted: list[str]) -> dict[str, list[tuple[str, str, str]]]:
    """group -> [(file, source text, generated text)]."""
    out: dict[str, list[tuple[str, str, str]]] = {}
    for name, group in config.files(config.source, wanted).items():
        path = config.root / name
        source = (config.source / name).read_text(encoding="utf-8")
        out.setdefault(group, []).append((name, source, path.read_text(encoding="utf-8") if path.is_file() else source))
    return out

def estimate(config: Config, args: argparse.Namespace) -> int:
    rows, model = pairs(config, args.paths), next((m for m in PRICES if m in args.model), "opus")
    full = output = files = 0
    with concurrent.futures.ThreadPoolExecutor(WORKERS) as pool:
        for group, items in rows.items():
            size = sum(pool.map(claude_cli.count, [source for _, source, _ in items]))
            prose = sum(len(u.text) for _, s, _ in items for u in units.split(s, config.keep) if u.kind in ("text", "desc"))
            chars = sum(len(s) for _, s, _ in items)
            full, output, files = full + size, output + int(size * prose / chars * 0.95), files + len(items)
            print(f"{group}: {len(items)} files, {size} tokens, {100 * prose / chars:.0f}% to convert")
    _, write, out = PRICES[model]
    first = ((full + files * OVERHEAD) * write + output * THINKING * out) / 1e6
    asked = ((full + files * 600) * PRICES["opus"][1] + files * 900 * PRICES["opus"][2]) / 1e6
    reading = ((full + files * 900) * PRICES["sonnet"][1] + files * 500 * PRICES["sonnet"][2]) / 1e6
    audits = ((2 * full + files * 500) * PRICES["opus"][1] + files * 1200 * PRICES["opus"][2]) / 1e6
    print(f"total: {files} files, {full} tokens; {args.model} pass ~${first:.2f}; tests ~${asked + reading + audits:.2f} "
          f"(questions {asked:.2f}, reading {reading:.2f}, audit {audits:.2f})")
    return 0

def descriptions(items: list[tuple[str, str, str]], which: int) -> dict[str, str]:
    out = {}
    for item in items:
        name = re.search(r"^name: *(.+)$", item[which], re.M)
        about = re.search(r"^description: *(.+)$", item[which], re.M)
        if name and about and item[which].startswith("---\n"):
            out[name.group(1).strip()] = about.group(1)
    return out

def test(config: Config, args: argparse.Namespace) -> int:
    only = set(args.only.split(","))
    rows, report, lost = pairs(config, args.paths), [], 0
    def one(item: tuple[str, str, str]) -> dict[str, Any]:
        name, source, text = item
        row: dict[str, Any] = {"file": name}
        try:
            if "read" in only:
                row["read"] = quiz.read(source, text, args.maker, args.reader)
            if "audit" in only:
                row["audit"] = quiz.audit(source, text, args.auditor)
        except (RuntimeError, OSError, ValueError) as error:
            row["error"] = str(error)[:300]
        return row
    for group, items in rows.items():
        with concurrent.futures.ThreadPoolExecutor(args.workers) as pool:
            done = list(pool.map(one, items))
        asked = sum(r["read"]["total"] for r in done if "read" in r)
        missed = sum(len(r["read"]["lost"]) for r in done if "read" in r)
        points = sum(len(r.get("audit", [])) for r in done)
        errors = sum("error" in r for r in done)
        lost += missed + points + errors
        print(f"{group}: {len(items)} files, reading {asked - missed}/{asked}, audit {points} point(s), {errors} error(s)", flush=True)
        report += [{"group": group, **r} for r in done]
    everything = [item for items in rows.values() for item in items]
    if "route" in only and len(descriptions(everything, 1)) > 1:
        result = quiz.route(descriptions(everything, 1), descriptions(everything, 2), args.maker, args.reader)
        lost += len(result["lost"])
        report.append({"group": "route", **result})
        print(f"route: {result['ok']}/{result['total']} (source {result['source_ok']}), {len(result['lost'])} lost")
    if "instr" in only and config.instr:
        for side, base in (("source", config.source), ("compressed", config.root)):
            system = config.instr.get("head", "") + "\n\n".join((base / name).read_text(encoding="utf-8") for name in config.instr["system"])
            failed = quiz.instr(system, config.instr["tasks"], args.reader)
            lost += len(failed) if side == "compressed" else 0
            report.append({"group": "instr", "side": side, "failed": failed})
            print(f"instr ({side}): {len(config.instr['tasks']) - len(failed)}/{len(config.instr['tasks'])}")
    if args.report:
        Path(args.report).write_text(json.dumps(report, ensure_ascii=False, indent=1), encoding="utf-8")
    print(f"test: {lost} loss(es) or doubt(s)")
    return 1 if lost else 0

def measure(config: Config, args: argparse.Namespace) -> int:
    before = after = 0
    with concurrent.futures.ThreadPoolExecutor(WORKERS) as pool:
        for group, items in pairs(config, args.paths).items():
            old, new = (sum(pool.map(claude_cli.count, [item[side] for item in items])) for side in (1, 2))
            before, after = before + old, after + new
            print(f"{group}: {len(items)} files, {old} -> {new} tokens ({new / max(old, 1):.3f})")
    print(f"total: {before} -> {after} tokens ({after / max(before, 1):.3f})")
    return 0

def status(config: Config, args: argparse.Namespace) -> int:
    table: dict[str, dict[str, int]] = {}
    for name, group in config.files(config.source, args.paths).items():
        row = table.setdefault(group, {"files": 0, "m": 0, "t": 0, "k": 0})
        row["files"] += 1
        for entry in config.lock.get(name, {"units": ""})["units"].split():
            row[entry[0]] += 1
    for group, row in table.items():
        print(f"{group}: {row['files']} files, units: {row['m']} model, {row['t']} rules, {row['k']} copied")
    return 0

COMMANDS = {"adopt": adopt, "estimate": estimate, "convert": convert, "build": build, "accept": accept, "check": check, "test": test,
            "measure": measure, "status": status}

def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--config", default="")
    parser.add_argument("command", choices=list(COMMANDS))
    parser.add_argument("paths", nargs="*")
    parser.add_argument("--model", default=MODEL)
    parser.add_argument("--effort", default="low")
    parser.add_argument("--workers", type=int, default=WORKERS)
    parser.add_argument("--all", action="store_true")
    parser.add_argument("--force", action="store_true")
    parser.add_argument("--only", default="read,audit,route,instr")
    parser.add_argument("--maker", default=MODEL)
    parser.add_argument("--reader", default="sonnet")
    parser.add_argument("--auditor", default=MODEL)
    parser.add_argument("--report", default="")
    args = parser.parse_intermixed_args()
    return COMMANDS[args.command](Config(find_config(args.config)), args)

if __name__ == "__main__":
    sys.exit(main())
