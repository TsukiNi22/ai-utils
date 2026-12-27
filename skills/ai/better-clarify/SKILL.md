---
name: better-clarify
description: Deep clarification - short prompt (few words, one sentence) -> full, coherent, written spec w/ no blind spot. Reads project & earlier sessions first, walks coverage map of every dimension (goal, scope, users, behavior, inputs / outputs, edge cases, data, security, UX, naming, integration, tests, docs, rollout, risky actions, done), hunts ambiguities, contradictions, hidden assumptions & open lists, asks in popup rounds (interactive-questions) w/ each answer checked vs others, then shows spec for last check, saved, executed or handed off. Use for /better-clarify, "make a real spec", "ask me everything", "no blind spot", "fais une vraie spec", "transforme ca en spec complete", "pose-moi toutes les questions", "aucun angle mort", project or feature given in one line. Only few doubts to settle before acting -> clarify.
metadata:
  summary: 'A short prompt turned into a full written spec: reads the project and earlier sessions first, walks a coverage map of every dimension (goal, scope, behavior, edge cases, constraints, data, security, UX, integration, tests, rollout, done), hunts ambiguities / contradictions / hidden assumptions, asks in popup rounds (xcluster `ask` categories or AskUserQuestion) with each answer checked against the others, then the spec for a last check, saved, executed or handed off.'
---

# Better clarify: from a short prompt to a full spec

Deep variant of `clarify`. Prompt of few words / one sentence -> **written, detailed, coherent spec** w/ every dimension settled, before anything built. Nothing changed in project while this runs.

**Request given w/ skill:** text after `/better-clarify` if any, else user's latest request.

| Choose | When |
|---|---|
| `better-clarify` | new project, tool, feature or doc given in one line; user wants every question asked, a spec, no blind spot |
| `clarify` | precise request w/ few real doubts: 1-2 quick rounds, then act at once |

Request turns out small (one file, 1-2 doubts) -> say so in one line & work like `clarify`.

## 1. Read before asking
Every option offered must come from real project, never generic list. Read-only, in parallel:
- Project: README, CLAUDE.md / rules files, tree, files & modules prompt names + neighbours, conventions (naming, style skills, layout), build & tests, `\git status` & recent log, open tasks / TODOs.
- Earlier sessions when prompt points at past work ("comme avant", "the thing we said", unknown name): memory, handover files (`export`, `pause` checkpoints), & `setup-context` when installed for transcripts.
- Outside facts spec depends on (format, API, tool version): checked, not guessed.

What context answers = **settled from context** (w/ source), never asked. Note what it contradicts.

## 2. Coverage map
Keep ledger of every dimension of [`reference/coverage.md`](reference/coverage.md) (its probes say what each must settle), one line each:

```text
| # | Dimension        | Status          | Value                          | Source              |
| 3 | Target / users   | answered R1     | the CLI users of xstyle        | round 1             |
| 7 | Edge cases       | open            | empty input? huge file?        |                     |
| 9 | Data             | from context    | JSON config in ~/.config/x     | src/config.py:40    |
| 12| Naming           | left to agent   | snake_case like the repo       | default, said R2    |
| 15| Rollout          | n/a             | local script, nothing deployed | why                 |
```

Statuses: `open`, `answered Rn`, `from context`, `left to agent` (w/ default chosen), `n/a` (w/ why). Long run -> keep ledger in scratch file outside project, so context compaction doesn't lose it.

## 3. Hunt the problems on purpose: never accept by default
Go through the prompt, the context and (after each round) the answers (the *Other* text and the changes made on the way
too), looking for each kind of problem of
`reference/coverage.md` § Problem hunt: ambiguous words and several readings, vague quantities ("fast", "simple", "a
few"), open lists ("etc.", "ou autre", "..."; one opened with `/ect` is extended, not asked), undefined terms, hidden assumptions, missing pieces, contradictions
**inside the prompt, between the prompt and the code, and between two answers**. Each one becomes a question whose
options resolve it; none is resolved silently.

Clear but **bad** point = problem too, `open` in ledger until settled:
- State it first & plainly: problem, concrete reason/evidence (file, fact, number), consequence, better alternative. Then ask: switch to alternative (recommended when really better), keep it w/ risk known, or *Other*.
- Only real counter-arguments: no invented objection, no contradiction for its own sake; doubt said as doubt; good choice said good in 1 line, w/ why.
- User insists: don't give in just to please (only new argument/fact changes verdict), but user decides: do it their way, risk noted once in ledger & spec, never repeated.

## 4. Ask in rounds
Which tool:
- xcluster (`ask` tool, `mcp__xcluster__ask`; no AskUserQuestion): one call/round w/ `categories` (one category per group of dimensions, sizes: `interactive-questions`); user answers in any order & sends all at once.
- Plain Claude Code: AskUserQuestion (sizes: `interactive-questions`), several calls/round.
- No popup tool (claude.ai chat): one numbered round in message, lettered options, recommended first; wait.

**How** (load `interactive-questions` & follow it): labels in user's language, recommended option first (`(Recommended)`), `multiSelect` when options add up, `preview` on every option of question comparing concrete things (output, CLI usage, config, file tree, message wording, API signature). Each question says what's open & what each option changes; answerable w/o reading anything else. Low-importance dimension -> option "Décide pour moi" whose description states default it means.

**Order:** structuring dimensions first (goal, scope, target, approach), then behavior / data / integration, then constraints / UX / wording / naming, then tests / docs / rollout / risky actions / priorities / done. Each round asks only what's still `open` + follow-ups born from last answers (export to CSV -> separator, encoding, header). Never ask twice, never ask what's settled.

After each round:
- Read answers exactly (*Other* text & notes often change the option) & update ledger.
- Check every new answer vs prompt, code & earlier answers. Conflict -> asked again next round as conflict question naming both sides ("R1: X, R3: Y - which wins?": keep first / keep second / reconciliation proposed).
- Add new problems answers opened, then continue.

**Stop** only when every ledger line = `answered`, `from context`, `left to agent` or `n/a`. Then say in one line: "Spec complete: N answered, M from the context, K left to me (defaults listed)". User says "assez" / "décide le reste" -> every open line -> `left to agent` w/ default, spec next.

## 5. The spec and the last check
- Write spec from [`templates/spec.md`](templates/spec.md), every section filled from ledger: numbered requirements, checkable acceptance criteria, decisions log, what was left to agent w/ defaults. English by default (user's rule for generated files), other language when asked.
- Show it whole, then one last round: validate / correct points (*Other*) / one more pass on a part; where to save (no file, `docs/specs/<name>.md`, a path); what next (execute now, hand off, later).
- Correction: apply it, run §4 coherence check on what it touches, show what changed, ask again only about that.

## 6. Execute or hand off
- Execute: start at once w/ fitting skills (`/dev` routing), spec = source of truth; point not in spec arising while building -> asked, not invented.
- Hand off: spec saved + `export` handover pointing at it, or kept for later (task list or file).
- Choices that must last (convention, name, preference) -> memory / CLAUDE.md only when user wants it.
- Git rules stay those of user's CLAUDE.md & `git-conventions`.
