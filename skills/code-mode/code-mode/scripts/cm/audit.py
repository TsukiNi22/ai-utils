"""The audit journal (what ran, which tools, how much went where) and the statistics computed from it.

One JSON line per execute, single call, search, job poll and direct MCP call seen by the Claude Code hook. The file is
rotated at `audit.max_bytes` (one older file kept). Nothing leaves the computer.
`codemode.py stats` reads it: what code mode kept out of the context and what it cost, in total and by kind of call,
server, tool, profile, failure, day or session; over this session, the last 1 / 7 / 30 days or everything; as compact
text (for the model), Markdown tables (to show), JSON (charts) or a self-contained HTML page (assets/stats.html).
"""
from __future__ import annotations

import json
import os
import time
from collections import Counter, defaultdict
from collections.abc import Callable, Iterator
from pathlib import Path
from typing import Any

from .paths import CHARS_PER_TOKEN, VERSION, stamp, sub

PERIODS = {"session": 0.0, "1d": 86400.0, "7d": 7 * 86400.0, "30d": 30 * 86400.0, "all": 0.0}
SCOPES = {"session": "this session", "1d": "the last 24 hours", "7d": "the last 7 days", "30d": "the last 30 days", "all": "everything recorded"}
VIEWS = ("kind", "server", "tool", "profile", "failure", "day", "session")
FORMATS = ("text", "md", "json", "html")
KINDS = ("script", "python", "call", "direct", "search", "poll")
KEPT_USD = 10.0  # $ a million tokens kept out of the context: written to the cache once (2x input) then read ~10 turns (0.05x)
WRITTEN_USD = 30.0  # $ a million tokens the model writes: output (5x input), then in the context like the rest
DAYS_SHOWN = 90  # days at most in a series: a chart of everything stays readable
TEMPLATE = Path(__file__).resolve().parent.parent.parent / "assets" / "stats.html"
CHARS = ("raw", "sent", "code", "returned", "python_code", "python_returned", "single_raw", "single_out", "direct_chars", "cut_chars",
         "unreached_chars", "search_chars", "poll_chars")
COUNTS = ("runs", "recipes", "errors", "calls", "failed", "retried", "python", "single", "single_failed", "direct", "direct_failed",
          "cut", "unreached", "searches", "polls")

def path() -> Path:
    return sub("audit") / "audit.jsonl"

def log(entry: dict, config: dict) -> None:
    """Append one record; rotate the journal when it is too big."""
    file_path = path()
    try:
        if file_path.is_file() and file_path.stat().st_size > int(config.get("audit", {}).get("max_bytes", 10000000)):
            os.replace(file_path, file_path.with_name("audit.1.jsonl"))
        with open(file_path, "a", encoding="utf-8") as file:
            file.write(json.dumps({"t": round(time.time(), 1), **entry}, ensure_ascii=False, default=str) + "\n")
        try:
            file_path.chmod(0o600)
        except OSError:
            pass  # no modes on this filesystem
    except OSError:
        pass  # the journal never fails the work it records

def records() -> Iterator[dict]:
    """Every record kept, oldest first."""
    for file_path in (path().with_name("audit.1.jsonl"), path()):
        try:
            with open(file_path, "r", encoding="utf-8") as file:
                for line in file:
                    try:
                        entry = json.loads(line)
                    except ValueError:
                        continue
                    if isinstance(entry, dict):
                        yield entry
        except OSError:
            continue

# ---------- Numbers ----------

def tok(chars: float) -> int:
    """Characters as estimated tokens, signed: a negative saving stays negative."""
    return int(round(chars / CHARS_PER_TOKEN))

def label(tokens: float) -> str:
    """~12.3k, ~840, -~1.2k."""
    sign, size = ("-" if tokens < 0 else ""), abs(tokens)
    return f"{sign}~{size / 1000:.1f}k" if size >= 1000 else f"{sign}~{size:.0f}"

def plural(count: int, word: str) -> str:
    """3 runs, 1 run; a word ending in s or h takes es (searches)."""
    return f"{count} {word}" + ("" if count == 1 else "es" if word.endswith(("s", "h")) else "s")

def day_of(when: float) -> str:
    return time.strftime("%Y-%m-%d", time.localtime(when))

def figures(counter: Counter) -> dict:
    """The numbers of one slice: its counts, its sizes in tokens, and what code mode saved there.

    saved = results kept out of the context (raw - returned, call results cut by pick, results cut by the compressor) plus
    the arguments the model did not write, less the code it wrote instead; share = saved / all the MCP traffic of the slice
    as it would have been without code mode. Python-only runs, searches and job polls are shown, never counted as saved.
    """
    kept = counter["raw"] - counter["returned"] + counter["single_raw"] - counter["single_out"] + counter["cut_chars"]
    written = counter["sent"] - counter["code"]
    base = counter["raw"] + counter["sent"] + counter["single_raw"] + counter["direct_chars"]
    context = (counter["code"] + counter["returned"] + counter["single_out"] + counter["direct_chars"] - counter["cut_chars"]
               + counter["python_code"] + counter["python_returned"] + counter["search_chars"])
    numbers: dict[str, int | float] = {name: int(counter[name]) for name in COUNTS}
    numbers.update({name: tok(counter[name]) for name in CHARS})
    numbers.update({"saved": tok(kept + written), "share": round(100 * (kept + written) / base, 1) if base > 0 else 0.0,
                    "usd": round(tok(kept) * KEPT_USD / 1e6 + tok(written) * WRITTEN_USD / 1e6, 4), "context": tok(context),
                    "results": tok(counter["raw"] + counter["single_raw"] + counter["direct_chars"]),
                    "failures": int(counter["failed"] + counter["single_failed"] + counter["direct_failed"] + counter["errors"]),
                    "all_calls": int(counter["calls"] + counter["single"] + counter["direct"]), "ms": int(counter["ms"])})
    return numbers

# ---------- Sums ----------

def profiles_of(entries: list[dict]) -> dict[str, str]:
    """The profile of each server seen (by its tools, then its name); "-" for none."""
    from . import profiles
    tools: dict[str, set[str]] = defaultdict(set)
    for entry in entries:
        if entry.get("op") == "execute":
            for call in entry.get("calls") or []:
                if isinstance(call, list) and len(call) >= 2:
                    tools[str(call[0])].add(str(call[1]))
        elif entry.get("server"):
            tools[str(entry["server"])].add(str(entry.get("tool") or ""))
    known = profiles.load()
    return {server: next((profile["name"] for profile in known if profiles.applies(profile, server, sorted(names))), "-")
            for server, names in tools.items()}

class Tally:
    """The sums of a list of records: everything, and one Counter per row of each view."""

    def __init__(self, profile_of: dict[str, str]) -> None:
        self.total: Counter = Counter()
        self.views: dict[str, dict[str, Counter]] = {view: defaultdict(Counter) for view in VIEWS}
        self.where: dict[str, Counter] = defaultdict(Counter)  # failure kind -> the servers it happened on
        self.spans: dict[str, list[float]] = {}  # session -> [first, last]
        self.profile_of = profile_of

    def add(self, rows: list[Counter], **values: float) -> None:
        for row in rows:
            row.update(values)

    def of(self, server: str, tool: str) -> list[Counter]:
        """The rows of one tool: its server, itself, its profile."""
        return [self.views["server"][server], self.views["tool"][f"{server}.{tool}"], self.views["profile"][self.profile_of.get(server, "-")]]

    def fail(self, kind: str, server: str) -> None:
        self.views["failure"][kind]["failed"] += 1
        self.where[kind][server] += 1

    def record(self, entry: dict) -> None:
        when = float(entry.get("t") or 0)
        session = str(entry.get("session") or "-")
        span = self.spans.setdefault(session, [when, when])
        span[1] = max(span[1], when)
        rows = [self.total, self.views["day"][day_of(when)], self.views["session"][session]]
        op = entry.get("op")
        server, tool = str(entry.get("server") or ""), str(entry.get("tool") or "")
        if op == "execute":
            self.run(entry, rows)
        elif op == "call":
            values = {"single": 1, "single_raw": float(entry.get("raw") or 0), "single_out": float(entry.get("out") or 0)}
            if not entry.get("ok"):
                values["single_failed"] = 1
                self.fail(str(entry.get("kind") or "tool_error"), server)
            self.add(rows + [self.views["kind"]["call"]] + self.of(server, tool), **values)
        elif op in ("direct", "cut"):
            cut = float(entry.get("cut") or 0)
            values = {"cut": 1 if cut else 0, "cut_chars": cut}
            if op == "direct":
                values.update({"direct": 1, "direct_chars": float(entry.get("chars") or 0)})
                if entry.get("reach") is False:  # a server codemode cannot call (claude.ai connector, plugin): no other way
                    values.update({"unreached": 1, "unreached_chars": values["direct_chars"]})
                if entry.get("failed"):
                    values["direct_failed"] = 1
                    self.fail("direct_error", server)
            self.add(rows + [self.views["kind"]["direct"]] + self.of(server, tool), **values)
        elif op == "search":
            self.add(rows + [self.views["kind"]["search"]], searches=1, search_chars=float(entry.get("chars") or 0))
        elif op == "poll":
            self.add(rows + [self.views["kind"]["poll"]], polls=1, poll_chars=float(entry.get("chars") or 0))

    def run(self, entry: dict, rows: list[Counter]) -> None:
        """An execute: its code and what came back shared between its tool calls by the size of their results."""
        calls = [call for call in entry.get("calls") or [] if isinstance(call, list) and len(call) >= 8]
        code = float(entry.get("code_chars") or 0)
        back = float(entry["returned"] if "returned" in entry else entry.get("out") or 0)
        if entry.get("error"):
            self.add(rows, errors=1)
            self.fail("script_error", "(script)")
        if not calls:  # Python alone: nothing to compare with a direct call, shown apart
            self.add(rows + [self.views["kind"]["python"]], python=1, python_code=code, python_returned=back)
            return
        self.add(rows + [self.views["kind"]["script"]], runs=1, recipes=1 if entry.get("recipe") else 0, ms=float(entry.get("ms") or 0))
        raw = sum(float(call[5] or 0) for call in calls)
        for server, tool, success, kind, sent, out, _, attempts in (call[:8] for call in calls):
            share = float(out or 0) / raw if raw else 1 / len(calls)
            values = {"calls": 1, "raw": float(out or 0), "sent": float(sent or 0), "code": code * share, "returned": back * share}
            if not success:
                values["failed"] = 1
                self.fail(str(kind or "tool_error"), str(server))
            elif int(attempts or 0) > 1:
                values["retried"] = 1
            self.add(rows + [self.views["kind"]["script"]] + self.of(str(server), str(tool)), **values)

# ---------- Report ----------

def options(args: dict, session: str) -> dict:
    """What a stats request asks: the records (period, session), one view or all, the format, a file to write."""
    known = session not in ("", "default") and not session.startswith("standalone-")
    period = str(args.get("period") or ("all" if args.get("all") or not known else "session"))
    view, form = str(args.get("by") or ""), str(args.get("format") or "text")
    if period not in PERIODS:
        raise ValueError(f"period {period}: one of {', '.join(PERIODS)}")
    if view and view not in VIEWS:
        raise ValueError(f"by {view}: one of {', '.join(VIEWS)}")
    if form not in FORMATS:
        raise ValueError(f"format {form}: one of {', '.join(FORMATS)}")
    return {"session": session, "known": known, "period": period, "asked": bool(args.get("period") or args.get("all")), "by": view,
            "format": form, "out": str(args.get("out") or ""), "top": max(1, int(args.get("top") or 8)), "now": time.time()}

def build(entries: list[dict], opts: dict, period: str, top: int) -> dict:
    """The statistics of one period: the total and the rows of every view, in tokens."""
    since = opts["now"] - PERIODS[period] if PERIODS[period] else 0.0
    picked = [entry for entry in entries if float(entry.get("t") or 0) >= since
              and (period != "session" or entry.get("session") == opts["session"])]
    tally = Tally(profiles_of(picked))
    for entry in picked:
        tally.record(entry)
    times = [float(entry.get("t") or 0) for entry in picked]
    scope = f"this session ({opts['session'][:8]})" if period == "session" else SCOPES[period]
    data = {"version": VERSION, "period": period, "scope": scope, "session": opts["session"], "records": len(picked),
            "from": min(times) if times else 0, "to": max(times) if times else 0, "generated": opts["now"],
            "assumptions": {"chars_per_token": CHARS_PER_TOKEN, "kept_usd_per_mtok": KEPT_USD, "written_usd_per_mtok": WRITTEN_USD},
            "total": figures(tally.total), "by": {}}
    by = data["by"]

    def ranked(view: str, key: Callable[[dict], Any]) -> list[dict]:
        rows = [{"name": name, **figures(counter)} for name, counter in tally.views[view].items()]
        return sorted(rows, key=key)[:top]

    by["kind"] = [{"name": kind, **figures(tally.views["kind"][kind])} for kind in KINDS if kind in tally.views["kind"]]
    for view in ("server", "tool", "profile"):
        by[view] = ranked(view, lambda row: (-row["saved"], -row["all_calls"], row["name"]))
    for row in by["server"]:
        row["profile"] = tally.profile_of.get(row["name"], "-")
    by["failure"] = sorted(({"name": kind, "failed": sum(servers.values()), "servers": servers.most_common(5)}
                              for kind, servers in tally.where.items()), key=lambda row: (-row["failed"], row["name"]))[:top]
    by["session"] = ranked("session", lambda row: -tally.spans.get(row["name"], [0, 0])[1])
    for row in by["session"]:
        row["first"], row["last"] = tally.spans.get(row["name"], [0, 0])
    by["day"] = days(tally, since or (min(times) if times else opts["now"]), opts["now"] if since else (max(times) if times else opts["now"]))
    return data

def days(tally: Tally, start: float, end: float) -> list[dict]:
    """One row per day from start to end, the days without a record at zero (at most the last DAYS_SHOWN)."""
    names, when = [], end
    while day_of(when) >= day_of(start) and len(names) < DAYS_SHOWN:
        names.append(day_of(when))
        when -= 86400
    return [{"name": name, **figures(tally.views["day"].get(name, Counter()))} for name in reversed(names)]

def report(opts: dict) -> str:
    """The statistics in the format asked; written to opts["out"] when given (always for html)."""
    entries = list(records())
    if opts["format"] == "html":
        return page(entries, opts)
    data = build(entries, opts, opts["period"], opts["top"])
    if opts["format"] == "json":
        text = json.dumps(data, ensure_ascii=False, separators=(",", ":"))
    else:
        text = (markdown if opts["format"] == "md" else plain)(data, opts["by"])
    if not opts["out"]:
        return text
    target = Path(opts["out"]).expanduser()
    target.write_text(text + "\n", encoding="utf-8")
    return f"codemode stats ({opts['format']}, {data['scope']}) written to {target}"

def page(entries: list[dict], opts: dict) -> str:
    """The HTML page: every period computed here, switched in the page, with charts and tables."""
    try:
        template = TEMPLATE.read_text(encoding="utf-8")
    except OSError:
        raise ValueError(f"the page template is missing ({TEMPLATE}): reinstall the code-mode skill") from None
    periods = {period: build(entries, opts, period, max(opts["top"], 30)) for period in PERIODS if period != "session" or opts["known"]}
    filled = [period for period in ("session", "7d", "30d", "all") if periods.get(period, {}).get("records")]
    selected = opts["period"] if opts["asked"] and opts["period"] in periods else (filled or ["all"])[0]
    payload = {"selected": selected, "labels": SCOPES, "periods": periods}
    data = json.dumps(payload, ensure_ascii=False, separators=(",", ":")).replace("</", "<\\/")
    target = Path(opts["out"]).expanduser() if opts["out"] else sub("stats") / "stats.html"
    target.write_text(template.replace("@CODEMODE_DATA@", data), encoding="utf-8")
    return f"codemode stats page written to {target} (open it in a browser: periods, charts and tables in it)"

# ---------- Text and Markdown ----------

def columns(view: str) -> list[tuple[str, Callable[[dict], str]]]:
    """The columns of one view: a header and how to write the cell."""
    size: Callable[[str], Callable[[dict], str]] = lambda key: lambda row: label(row[key])
    if view == "failure":
        return [("kind", lambda row: row["name"]), ("count", lambda row: str(row["failed"])),
                ("servers", lambda row: ", ".join(f"{server} {count}" for server, count in row["servers"]))]
    if view == "kind":
        count = {"script": lambda row: f"{plural(row['runs'], 'run')}, {plural(row['calls'], 'call')}", "python": lambda row: plural(row["python"], "run"),
                 "call": lambda row: str(row["single"]), "direct": lambda row: str(row["direct"]),
                 "search": lambda row: str(row["searches"]), "poll": lambda row: str(row["polls"])}
        return [("kind", lambda row: row["name"]), ("count", lambda row: count[row["name"]](row)), ("in the context", size("context")),
                ("saved", lambda row: label(row["saved"]) if row["name"] in ("script", "call", "direct") else "-")]
    first: list[tuple[str, Callable[[dict], str]]] = [(view, lambda row: row["name"][:8] if view == "session" else
                                                       "none" if view == "profile" and row["name"] == "-" else row["name"])]
    if view == "server":
        first.append(("profile", lambda row: "none" if row.get("profile", "-") == "-" else row["profile"]))
    if view == "session":
        first.append(("last", lambda row: stamp(row["last"])[5:16]))
    return first + [("script", lambda row: str(row["calls"])), ("call", lambda row: str(row["single"])),
                    ("direct", lambda row: str(row["direct"])), ("failed", lambda row: str(row["failures"])), ("results", size("results")),
                    ("context", size("context")), ("saved", size("saved")), ("%", lambda row: f"{row['share']:.0f}")]

def rows_of(data: dict, view: str) -> list[dict]:
    rows = data["by"][view]
    return [row for row in rows if row["all_calls"] or row["runs"] or row["python"] or row["searches"]] if view == "day" else rows

def grid(data: dict, view: str) -> str:
    """One view as aligned text columns."""
    heads = columns(view)
    cells = [[header for header, _ in heads]] + [[write(row) for _, write in heads] for row in rows_of(data, view)]
    widths = [max(len(line[index]) for line in cells) for index in range(len(heads))]
    return "\n".join("  ".join(cell.ljust(width) for cell, width in zip(line, widths)).rstrip() for line in cells)

def plain(data: dict, view: str) -> str:
    """Compact text, for the model: a few lines, or one view as a table."""
    head = f"codemode stats - {data['scope']}"
    if not data["records"]:
        return f"{head}: nothing recorded" + ("" if data["period"] == "all" else " (--all: every session, --period 7d: the last week)")
    head += f", {stamp(data['from'])[:16]} -> {stamp(data['to'])[:16]}, {data['records']} records"
    if view:
        return f"{head}\nby {view}:\n{grid(data, view)}" if rows_of(data, view) else f"{head}\nby {view}: nothing"
    total = data["total"]
    lines = [head, f"saved {label(total['saved'])} tok ({total['share']:.0f}% of the MCP traffic), ~${total['usd']:.2f} at API prices"]
    if total["runs"]:
        base, cost = total["raw"] + total["sent"], total["code"] + total["returned"]
        lines.append(f"scripts: {plural(total['runs'], 'run')} ({total['recipes']} from a recipe), {plural(total['calls'], 'tool call')} "
                     f"({total['failed']} failed, {total['retried']} ok after a retry): {label(cost)} tok in the context (code {label(total['code'])}, output "
                     f"{label(total['returned'])}) instead of {label(base)} direct" + (f" ({100 * (cost - base) / base:+.0f}%)" if base else ""))
    if total["single"]:
        lines.append(f"call: {total['single']} ({total['single_failed']} failed), results of {label(total['single_raw'])} tok returned as "
                     f"{label(total['single_out'])}")
    if total["direct"]:
        reach = (f" ({total['direct'] - total['unreached']} on servers codemode reaches, {label(total['direct_chars'] - total['unreached_chars'])})"
                 if total["unreached"] else "")
        cut = f"; compressor: {plural(total['cut'], 'result')} cut by {label(total['cut_chars'])}" if total["cut"] else ""
        lines.append(f"direct MCP calls: {total['direct']}, {label(total['direct_chars'])} tok{reach}{cut}")
    apart = [f"{plural(total['python'], 'Python-only run')} ({label(total['python_code'] + total['python_returned'])})" if total["python"] else "",
             f"{plural(total['searches'], 'search')} ({label(total['search_chars'])})" if total["searches"] else "",
             plural(total["polls"], "job wait") if total["polls"] else ""]
    if any(apart):
        lines.append("not counted as saved: " + ", ".join(part for part in apart if part))
    if data["by"]["server"]:
        lines.append("servers: " + ", ".join(f"{row['name']} {label(row['saved'])} ({row['all_calls']} calls)" for row in data["by"]["server"][:5]))
    if data["by"]["failure"]:
        lines.append("failures: " + ", ".join(f"{row['name']} {row['failed']}" for row in data["by"]["failure"][:5]))
    lines.append(f"(~{CHARS_PER_TOKEN} chars a token; $: kept out ${KEPT_USD:.0f}, written ${WRITTEN_USD:.0f} a million tokens; "
                 "--by kind|server|tool|profile|failure|day|session, --format md|json|html)")
    return "\n".join(lines)

def markdown(data: dict, view: str) -> str:
    """Markdown tables, to show the user as they are."""
    def table(of: str) -> str:
        heads = columns(of)
        lines = ["| " + " | ".join(header.capitalize() for header, _ in heads) + " |", "|" + "---|" * len(heads)]
        lines += ["| " + " | ".join(write(row).replace("|", "/") for _, write in heads) + " |" for row in rows_of(data, of)]
        return "\n".join(lines)

    when = f"{stamp(data['from'])[:16]} → {stamp(data['to'])[:16]}" if data["records"] else "nothing recorded"
    head = f"### codemode stats — {data['scope']} · {when}"
    if not data["records"]:
        return head
    if view:
        return f"{head}\n\n{table(view)}" if rows_of(data, view) else f"{head}\n\nNothing by {view}."
    total = data["total"]
    base, cost = total["raw"] + total["sent"], total["code"] + total["returned"]
    summary = [("Tokens saved", f"**{label(total['saved'])}** ({total['share']:.0f}% of the MCP traffic)"),
               ("At API prices", f"**${total['usd']:.2f}**"),
               ("Scripts", f"{plural(total['runs'], 'run')}, {plural(total['calls'], 'tool call')}: {label(cost)} in the context instead of {label(base)}"),
               ("Single calls", f"{total['single']}: {label(total['single_raw'])} of results returned as {label(total['single_out'])}"),
               ("Direct MCP calls", f"{total['direct']}: {label(total['direct_chars'])}, {label(total['cut_chars'])} cut by the compressor"),
               ("Failures", f"{total['failures']} ({total['retried']} calls ok after a retry)")]
    parts = [head, "", "| Total | Value |", "|---|---|"] + [f"| {name} | {value} |" for name, value in summary]
    for of in ("kind", "server", "failure"):
        if rows_of(data, of):
            parts += ["", table(of)]
    parts += ["", f"*Tokens estimated at {CHARS_PER_TOKEN} chars a token; $: {KEPT_USD:.0f} a million tokens kept out of the context, "
                  f"{WRITTEN_USD:.0f} a million written (Opus 5.5 prices).*"]
    return "\n".join(parts)
