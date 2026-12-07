---
name: interactive-questions
description: Ask the user through the questions popup (a QCM / Q&A with options: the xcluster ask tool, else AskUserQuestion) instead of a list in the text - questions, proposals, ideas, choices, rounds of ideas, a decision between approaches, what to do next - in Tsukini's way (French labels, the sizes of the tool, the recommended one first, multi choice when they add up, previews to compare, the answers read and followed exactly). Use whenever the user says "ask me", "let me choose", "give me options", "propose en qcm", "qcm", "q&a", "demande-moi", "pose-moi des questions", "propose plusieurs choix / idees", "laisse-moi choisir", or when several options exist and the choice is really theirs.
metadata:
  summary: 'Asks through the QCM / Q&A popup (the xcluster ask tool or AskUserQuestion, with their sizes) instead of a list in the text: questions, proposals, ideas, choices, rounds of ideas; French labels, the recommended one first, multi choice, previews to compare, the answers (and their notes) followed exactly. Works in xcluster too (its popups, the voice, *Global answers*).'
---

# Interactive questions (QCM / Q&A)

When the user has to choose, ask with the **questions popup** (options, *Other* typed, multi choice, previews), never
with a numbered list in the answer. In xcluster the popup of a sub-session shows there (terminal, window, web page,
phone, the voice), and *Global answers* lets its global session answer it.

## Which tool
The sizes come from the tool of the session; the other skills say "the questions popup" and follow this table.

| Where | Tool | Sizes per call |
|---|---|---|
| xcluster (AskUserQuestion taken away) | `mcp__xcluster__ask` (load it with ToolSearch when deferred) | 8 questions × 12 options; or up to 8 `categories` of 8 questions each |
| Claude Code | AskUserQuestion | 1-4 questions × 2-4 options |
| No popup (claude.ai, a script) | a short numbered list in the text, the recommended one first | - |

- A big set (a clarification, an audit, a survey) in xcluster: one call with `categories` (one per theme, a one-line
  `description` each) instead of several rounds.
- The limits of the tool are the only ones: never cut a set to 4 when the tool takes more.

## When
- The user asks for it: "propose en qcm / q&a", "demande-moi", "pose-moi des questions", "propose plusieurs idées /
  rendus / choix", "laisse-moi choisir", "si tu as d'autres idées propose-les".
- A real decision of theirs: several valid approaches with different costs, a name, a visual style, what to keep,
  the scope of a change, which ideas of a brainstorm go in the backlog.
- Not for what can be decided from the request, the code or a sensible default (pick it, say it in one line), nor to
  ask "should I go on?" / "is it OK?" (do it; a plan is confirmed by its own mechanism).

## How
- One call per theme (related questions in the same popup), within the sizes of the tool (table above), at least 2
  options each; *Other* is added by the tool: never write an "Other" option.
- Text in **the language of the user** (French here): `question` ends with `?`, `header` ≤ 12 characters (a chip:
  "Nom", "Style", "Portée"), `label` 1-5 words, `description` = what it means, its trade-off (cost, risk, time).
- The **recommended** option first, its label ending with `(Recommended)`; at most one per question.
- `multiSelect: true` when the options add up (ideas to keep, features, files, notifications...); false when they
  exclude each other.
- `preview` to compare concrete things side by side (AskUserQuestion: single choice only): ASCII mockups of a UI,
  code, a config, a diff, a diagram, an icon / logo drawn in text; on every option once one has it.
- A whole ideation (new ideas on a subject, recommendations, an opinion, variants of ideas): the `ideation` skill; a seed grown into a full idea document: `better-ideation`; a short
  prompt turned into a full spec: `better-clarify`.
- Many ideas: grouped by theme ("Claude Code", "Confort", "Contrôles"...), in categories (xcluster) or several rounds
  (AskUserQuestion), then a short recap of what was kept (and stored as tasks / backlog when asked).
- A question whose answer needs explaining first: explain in a few lines, then ask. "Explique plus" / "clarifie" as an
  answer: detail each option (what happens, an example, its risks), then ask again with the same options refined.

## The answers
- Read them **exactly**: a free text (*Other*) or the notes often change the option (a constraint, "mais...", "et
  aussi...", a mix of two): follow what is written, not the label alone.
- No answer to a question (skipped): don't guess what matters; ask it again alone, or take the recommended one only
  when it is harmless and say so.
- Remember them for the rest of the conversation (never ask the same thing twice); a choice that must last
  (preferences, style, a name) goes where it lasts (memory, CLAUDE.md, the project config) when the user wants it.
- Then act at once on the choices, and say in one line what was chosen.

## Example
```json
{"questions": [
  {"question": "Quel nom pour le skill ?", "header": "Nom", "multiSelect": false, "options": [
    {"label": "ask-choices (Recommended)", "description": "Court et explicite"},
    {"label": "qcm", "description": "Le mot que tu utilises, moins parlant en anglais"}]},
  {"question": "Quelles idées garder ?", "header": "Idées", "multiSelect": true, "options": [
    {"label": "Rewind", "description": "Revenir à un point de la conversation"},
    {"label": "Revue du plan", "description": "Valider un plan avant qu'il soit exécuté"}]}
]}
```
