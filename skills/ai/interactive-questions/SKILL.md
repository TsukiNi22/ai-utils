---
name: interactive-questions
description: Ask user via questions popup (QCM / Q&A w/ options: xcluster ask tool, else AskUserQuestion) instead of list in text - questions, proposals, ideas, choices, rounds of ideas, decision between approaches, what to do next - TsukiNi's way (French labels, tool sizes, recommended first, multi choice when they add up, previews to compare, answers read & followed exactly). Use whenever user says "ask me", "let me choose", "give me options", "propose en qcm", "qcm", "q&a", "demande-moi", "pose-moi des questions", "propose plusieurs choix / idees", "laisse-moi choisir", or when several options exist & choice is really theirs.
metadata:
  summary: 'Asks through the QCM / Q&A popup (the xcluster ask tool or AskUserQuestion, with their sizes) instead of a list in the text: questions, proposals, ideas, choices, rounds of ideas; French labels, the recommended one first, multi choice, previews to compare, the answers (and their notes) followed exactly. Works in xcluster too (its popups, the voice, *Global answers*).'
---

# Interactive questions (QCM / Q&A)

User must choose -> ask w/ **questions popup** (options, *Other* typed, multi choice, previews), never numbered list in answer. xcluster: sub-session popup shows there (terminal, window, web page, phone, voice); *Global answers* lets its global session answer it.

## Which tool
Sizes from session's tool; other skills say "the questions popup" & follow this table.

|Where|Tool|Sizes/call|
|xcluster (AskUserQuestion removed)|`mcp__xcluster__ask` (load w/ ToolSearch when deferred)|8 questions × 12 options; or ≤8 `categories` of 8 questions each|
|Claude Code|AskUserQuestion|1-4 questions × 2-4 options|
|No popup (claude.ai, script)|short numbered list in text, recommended first|-|

- Big set (clarification, audit, survey) in xcluster: 1 call w/ `categories` (1/theme, one-line `description` each) instead of several rounds.
- Tool limits only limits: never cut set to 4 when tool takes more.

## When
- User asks: "propose en qcm / q&a", "demande-moi", "pose-moi des questions", "propose plusieurs idées / rendus / choix", "laisse-moi choisir", "si tu as d'autres idées propose-les".
- Real decision of theirs: several valid approaches w/ diff costs, name, visual style, what to keep, change scope, which brainstorm ideas go in backlog.
- Not for what's decidable from request, code or sensible default (pick it, say in 1 line), nor asking "should I go on?" / "is it OK?" (do it; plan confirmed by its own mechanism).

## How
- 1 call/theme (related questions same popup), within tool sizes (table above), ≥2 options each; *Other* added by tool: never write "Other" option.
- Text in **user's language** (French here): `question` ends w/ `?`, `header` ≤12 chars (chip: "Nom", "Style", "Portée"), `label` 1-5 words, `description` = meaning + trade-off (cost, risk, time).
- **Recommended** option first, label ending `(Recommended)`; ≤1/question.
- `multiSelect: true` when options add up (ideas to keep, features, files, notifications...); false when mutually exclusive.
- `preview` to compare concrete things side by side (AskUserQuestion: single choice only): ASCII UI mockups, code, config, diff, diagram, icon / logo drawn in text; on every option once one has it.
- Whole ideation (new ideas on subject, recommendations, opinion, idea variants): `ideation` skill; seed -> full idea doc: `better-ideation`; short prompt -> full spec: `better-clarify`.
- Many ideas: grouped by theme ("Claude Code", "Confort", "Contrôles"...), in categories (xcluster) or several rounds (AskUserQuestion), then short recap of what kept (+ stored as tasks / backlog when asked).
- Question needing explanation first: explain in few lines, then ask. "Explique plus" / "clarifie" as answer: detail each option (what happens, example, risks), then re-ask w/ same options refined.

## The answers
- Read **exactly**: free text (*Other*) or notes often change option (constraint, "mais...", "et aussi...", mix of two): follow what's written, not label alone.
- No answer (skipped): don't guess what matters; re-ask it alone, or take recommended only when harmless & say so.
- Remember for rest of conversation (never ask same thing twice); lasting choice (preferences, style, name) -> where it lasts (memory, CLAUDE.md, project config) when user wants.
- Then act at once on choices, say in 1 line what chosen.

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
