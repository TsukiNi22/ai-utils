---
name: better-clarify
description: Deep clarification - turn a short prompt (a few words, one sentence) into a full, coherent, written spec with no blind spot. Reads the project and earlier sessions first so every option is grounded, walks a coverage map of every dimension (goal, scope, users, behavior, inputs / outputs, edge cases, constraints, data, security, UX / wording, language, format, naming, integration, tests, docs, rollout, risky actions, priorities, done), hunts ambiguities, contradictions, hidden assumptions and open lists, and asks in as many popup rounds as needed (xcluster ask categories or AskUserQuestion, interactive-questions), each answer checked against the earlier ones, until every point is answered or left to the agent; then the spec for a last check, saved, executed or handed off. Use for /better-clarify, "fais une vraie spec", "transforme ça en spec complète", "pose-moi toutes les questions", "aucun angle mort", a project or feature given in one line. Only a few doubts to settle before acting: clarify instead.
metadata:
  summary: 'A short prompt turned into a full written spec: reads the project and earlier sessions first, walks a coverage map of every dimension (goal, scope, behavior, edge cases, constraints, data, security, UX, integration, tests, rollout, done), hunts ambiguities / contradictions / hidden assumptions, asks in popup rounds (xcluster `ask` categories or AskUserQuestion) with each answer checked against the others, then the spec for a last check, saved, executed or handed off.'
---

# Better clarify: from a short prompt to a full spec

The deep variant of `clarify`. A prompt of a few words or one sentence becomes a **written, detailed, coherent spec**
with every dimension settled, before anything is built. Nothing is changed in the project while this runs.

**Request given with the skill:** the text after `/better-clarify` if any, otherwise the latest request of the user.

| Choose | When |
|---|---|
| `better-clarify` | a new project, tool, feature or document given in one line; the user wants every question asked, a spec, no blind spot |
| `clarify` | a precise request with a few real doubts: one or two quick rounds, then act at once |

The request turns out small (one file, one or two doubts): say so in one line and work like `clarify`.

## 1. Read before asking
Every option offered must come from the real project, never from a generic list. Read-only, in parallel:
- The project: README, CLAUDE.md / rules files, tree, the files and modules the prompt names and their neighbours,
  conventions (naming, style skills, layout), build and tests, `git status` and the recent log, open tasks / TODOs.
- The earlier sessions when the prompt points at past work ("comme avant", "the thing we said", a name you do not know):
  memory, handover files (`export`, `pause` checkpoints), and `setup-context` when installed for the transcripts.
- The outside facts the spec depends on (a format, an API, a tool version), checked rather than guessed.

What the context answers is **settled from context** (with its source), never asked. Note what it contradicts.

## 2. Coverage map
Keep a ledger of every dimension of [`reference/coverage.md`](reference/coverage.md) (its probes say what each one must
settle), one line each:

```text
| # | Dimension        | Status          | Value                          | Source              |
| 3 | Target / users   | answered R1     | the CLI users of xstyle        | round 1             |
| 7 | Edge cases       | open            | empty input? huge file?        |                     |
| 9 | Data             | from context    | JSON config in ~/.config/x     | src/config.py:40    |
| 12| Naming           | left to agent   | snake_case like the repo       | default, said R2    |
| 15| Rollout          | n/a             | local script, nothing deployed | why                 |
```

Statuses: `open`, `answered Rn`, `from context`, `left to agent` (with the default chosen), `n/a` (with why).
On a long run keep the ledger in a scratch file outside the project, so a context compaction does not lose it.

## 3. Hunt the problems on purpose
Go through the prompt, the context and (after each round) the answers, looking for each kind of problem of
`reference/coverage.md` § Problem hunt: ambiguous words and several readings, vague quantities ("fast", "simple", "a
few"), open lists ("etc.", "ou autre", "..."), undefined terms, hidden assumptions, missing pieces, contradictions
**inside the prompt, between the prompt and the code, and between two answers**. Each one becomes a question whose
options resolve it; none is resolved silently.

## 4. Ask in rounds
**Which tool:**
- xcluster (the `ask` tool, `mcp__xcluster__ask`; AskUserQuestion is not there): one call per round with
  `categories` (one category per group of dimensions, up to 8 categories × 8 questions × 12 options); the user answers
  them in the order they like and sends everything at once.
- Plain Claude Code: AskUserQuestion, 1-4 questions × 2-4 options per call, several calls per round.
- No popup tool (claude.ai chat): one numbered round in the message, lettered options, the recommended first; wait.

**How** (load `interactive-questions` and follow it): labels in the user's language, the recommended option first
(`(Recommended)`), `multiSelect` when the options add up, a `preview` on every option of a question that compares
concrete things (the output, a CLI usage, a config, a file tree, a message wording, an API signature). Each question
says what is open and what each option changes; it can be answered without reading anything else. A dimension that
does not matter much gets an option "Décide pour moi" whose description states the default it means.

**Order:** the structuring dimensions first (goal, scope, target, approach), then behavior / data / integration, then
constraints / UX / wording / naming, then tests / docs / rollout / risky actions / priorities / done. Each round asks
only what is still `open`, and the follow-up questions born from the last answers (an export to CSV opens separator,
encoding, header). Never ask twice, never ask what is settled.

**After each round:**
- Read the answers exactly (the *Other* text and the notes often change the option) and update the ledger.
- Check every new answer against the prompt, the code and the earlier answers. A conflict is asked again in the next
  round as a conflict question naming both sides ("R1: X, R3: Y - which wins?": keep the first / keep the second /
  a reconciliation proposed).
- Add the new problems the answers opened, then go on.

**Stop** only when every line of the ledger is `answered`, `from context`, `left to agent` or `n/a`. Then say it in one
line: "Spec complete: N answered, M from the context, K left to me (defaults listed)". The user says "assez" / "décide
le reste": every open line becomes `left to agent` with its default, and the spec comes next.

## 5. The spec and the last check
- Write the spec from [`templates/spec.md`](templates/spec.md), every section filled from the ledger: numbered
  requirements, checkable acceptance criteria, the decisions log, what was left to the agent with its defaults.
  English by default (the user's rule for generated files), another language when asked.
- Show it whole, then one last round: validate / correct points (*Other*) / one more pass on a part; where to save it
  (no file, `docs/specs/<name>.md`, a path); what next (execute now, hand off, later).
- A correction: apply it, run the coherence check of §4 on what it touches, show what changed, and ask again only
  about that.

## 6. Execute or hand off
- Execute: start at once with the skills that fit (`/dev` routing), the spec as the source of truth; a point not in
  the spec that comes up while building is asked, not invented.
- Hand off: the spec saved and an `export` handover pointing at it, or kept for later (the task list or the file).
- Choices that must last (a convention, a name, a preference) go to memory / CLAUDE.md only when the user wants it.
- Git rules stay those of the user's CLAUDE.md and `git-conventions`.
