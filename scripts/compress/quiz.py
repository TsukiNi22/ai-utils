#!/usr/bin/env python3
"""
The zero-loss tests of a compressed text against its source (used by `compress.py test`).

Usage: python3 quiz.py --help    (the tests are run by compress.py)

- read: a strong model writes strict questions from the source, a reader answers them from the compressed text only, a
  local grader wants the exact strings; a miss is asked again on the source: a loss only when the source gets it right;
- audit: a model compares the two texts and lists every fact, condition or negation that is lost, added or changed;
- route: requests written from the source descriptions, the reader picks the skill in the two listings;
- instr: the instruction tasks of the configuration (a question, the regexes the answer must match or not).
Every call is cached (claude_cli.py). Standard library only.
"""

import json
import math
import re
import sys
from typing import Any

import claude_cli
from claude_cli import text_block

READ_SYSTEM = ("Answer from the given document only, in English. Answer each question on its own line as `N. answer`, short, with "
               "names, paths, identifiers and numbers written exactly. If the document does not give the answer, write `N. unknown`.")
JSON_SYSTEM = "You write strict test data for a reading-comprehension benchmark. Output JSON only."
QUESTIONS = ("Write {n} questions about the text above that test understanding, not only look-up: about a third facts (a number, name, "
             "path), a third rules or constraints (what must or must not be done, under which condition, the exceptions), the others "
             "combining two parts of the text. Every answer must be checkable by short key strings that any correct English answer "
             "contains verbatim (case-insensitive): numbers, identifiers, file names, distinctive words; never a phrase that can be "
             "paraphrased. Output a JSON list only: [{{\"q\": \"...\", \"expect\": [\"...\"], \"any\": [], \"kind\": "
             "\"fact|constraint|multi\"}}]; every `expect` string is required; `any` (optional) lists synonyms of which one is required.")
AUDIT_SYSTEM = ("You check that a compressed instruction text gives an AI agent exactly the same instructions as its source. Telegraphic "
                "wording, symbols, abbreviations, dropped emphasis and dropped rationale words that change nothing are fine. Output JSON only.")
AUDIT = ("List every point where an agent reading only <compressed> would act differently, or would not know something <source> states: a "
         "lost or changed fact, condition, exception, negation, name, number, scope, priority, or an ambiguity that flips a meaning. Nothing "
         "about style. Output a JSON list only, empty when nothing is lost: [{\"source\": \"the exact words of the source\", "
         "\"compressed\": \"the exact words of the compressed text, or empty\", \"why\": \"one line\"}].")
REQUESTS = ("For each skill of the list above, write 2 requests a user could type that this skill must handle and no other one of the list: "
            "one in English, one in French, natural, short, never copying a quoted phrase of the description nor naming the skill. Output a "
            "JSON list only: [{\"skill\": \"name\", \"request\": \"...\"}].")
ROUTE_SYSTEM = "You pick the skill an AI agent must load for each request. Output one line per request: `N. skill-name`."
ROUTE = "For each request, the one skill of the list to load:\n{0}"
NUM = re.compile(r"-?\d+(?:\.\d+)?")

# ===== Grading =====
def _norm(text: str) -> str:
    text = text.lower().replace(" ", " ").replace(" ", " ")
    return re.sub(r"(?<=\d)[ ,](?=\d{3}\b)", "", text).replace("$", "").replace("`", "")

def _token_ok(expect: str, answer: str) -> bool:
    expect = _norm(expect)
    if NUM.fullmatch(expect):
        value = float(expect)
        return any(math.isclose(float(raw), value, abs_tol=1e-9) for raw in NUM.findall(answer))
    return expect in answer

def grade(answer: str, question: dict[str, Any]) -> bool:
    answer = _norm(answer)
    if "unknown" in answer and not any("unknown" in expect for expect in question["expect"]):
        return False
    if not all(_token_ok(expect, answer) for expect in question["expect"]):
        return False
    return not question["any"] or any(_token_ok(word, answer) for word in question["any"])

def split_answers(text: str, size: int) -> list[str]:
    found: dict[int, str] = {}
    for line in text.split("\n"):
        match = re.match(r"\s*\**(\d+)[.)]\**\s*(.*)", line)
        if match and 1 <= int(match.group(1)) <= size:
            found.setdefault(int(match.group(1)), match.group(2))
    return [found.get(i + 1, "") for i in range(size)]

def json_list(text: str) -> list[dict[str, Any]]:
    """The JSON list of an answer; ValueError when there is none."""
    value = json.loads(text[text.find("["):text.rfind("]") + 1])
    return [item for item in value if isinstance(item, dict)]

# ===== Tests =====
def questions(source: str, model: str) -> list[dict[str, Any]]:
    size = min(14, 6 + len(source) // 5000)
    raw = claude_cli.ask([text_block(source)], QUESTIONS.format(n=size), model, JSON_SYSTEM, "low")["answer"]
    return [{"q": str(q["q"]), "expect": [str(e) for e in q.get("expect", [])], "any": [str(a) for a in q.get("any", [])]}
            for q in json_list(raw) if q.get("q")]

def read(source: str, text: str, maker: str, reader: str) -> dict[str, Any]:
    """The questions of the source answered on the compressed text: {total, lost: [...], noise}."""
    asked = questions(source, maker)
    def answers(document: str, some: list[dict[str, Any]]) -> list[str]:
        prompt = "\n".join(f"{n}. {q['q']}" for n, q in enumerate(some, 1))
        return split_answers(claude_cli.ask([text_block(document)], prompt, reader, READ_SYSTEM)["answer"], len(some))
    missed = [(q, a) for q, a in zip(asked, answers(text, asked)) if not grade(a, q)]
    if not missed:
        return {"total": len(asked), "lost": [], "noise": 0}
    again = answers(source, [q for q, _ in missed])
    lost = [{"q": q["q"], "expect": q["expect"] + q["any"], "answer": a, "source_answer": b}
            for (q, a), b in zip(missed, again) if grade(b, q)]
    return {"total": len(asked), "lost": lost, "noise": len(missed) - len(lost)}

def audit(source: str, text: str, model: str, effort: str = "low") -> list[dict[str, Any]]:
    blocks = [text_block(f"<source>\n{source}\n</source>"), text_block(f"<compressed>\n{text}\n</compressed>")]
    return json_list(claude_cli.ask(blocks, AUDIT, model, AUDIT_SYSTEM, effort)["answer"])

def route(source: dict[str, str], text: dict[str, str], maker: str, reader: str) -> dict[str, Any]:
    """name -> description, twice: the requests of the source routed with each listing."""
    def listing(table: dict[str, str]) -> str:
        return "\n".join(f"- {name}: {about}" for name, about in sorted(table.items()))
    asked = [r for r in json_list(claude_cli.ask([text_block(listing(source))], REQUESTS, maker, JSON_SYSTEM, "low")["answer"])
             if r.get("skill") in source]
    prompt = ROUTE.format("\n".join(f"{n}. {r['request']}" for n, r in enumerate(asked, 1)))
    def picks(table: dict[str, str]) -> list[str]:
        raw = claude_cli.ask([text_block(listing(table))], prompt, reader, ROUTE_SYSTEM)["answer"]
        return [a.strip(" `*") for a in split_answers(raw, len(asked))]
    before, after = picks(source), picks(text)
    return {"total": len(asked), "source_ok": sum(p == r["skill"] for p, r in zip(before, asked)),
            "ok": sum(p == r["skill"] for p, r in zip(after, asked)),
            "lost": [{"request": r["request"], "expect": r["skill"], "picked": a} for r, b, a in zip(asked, before, after)
                     if b == r["skill"] != a]}

def instr(system: str, tasks: list[dict[str, Any]], reader: str) -> list[dict[str, Any]]:
    """The tasks whose answer breaks a rule: `match` regexes all found, `never` ones absent."""
    failed = []
    for task in tasks:
        answer = claude_cli.ask([], task["ask"], reader, system)["answer"]
        if not all(re.search(p, answer, re.M) for p in task.get("match", [])) or any(re.search(p, answer, re.M) for p in task.get("never", [])):
            failed.append({"task": task["name"], "answer": answer[:400]})
    return failed

def main(argv: list[str]) -> int:
    sys.stdout.write(__doc__.strip() + "\n")
    return 0 if argv[1:2] in ([], ["-h"], ["--help"]) else 2

if __name__ == "__main__":
    sys.exit(main(sys.argv))
