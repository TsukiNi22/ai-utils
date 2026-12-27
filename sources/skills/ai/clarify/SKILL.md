---
name: clarify
description: Before doing a request, find everything in it that is unclear, ambiguous, missing, contradictory or open to several readings (scope, target, names, behavior, language, format, risky or irreversible actions, "etc."), and ask the user what is really wanted through the built-in questions popup (interactive-questions), in several rounds when it does not fit in one, before changing anything. Use whenever the user summons it (/clarify, "clarify first", "ask me before", "make sure you understood", "clarifie", "pose-moi des questions avant", "si c'est pas clair demande", "verifie que t'as bien compris") or when a request has real doubts that change what must be done. A short prompt to turn into a full written spec: better-clarify.
metadata:
  summary: 'Summoned before a request: lists everything unclear (scope, ambiguous words, missing details, several approaches, contradictions, risky actions), asks it through `interactive-questions` in as many rounds as needed (structuring questions first), then acts on the answers; critical: a problem is raised with a better alternative, never accepted by default; no popup when nothing is ambiguous or wrong.'
---

# Clarify the request before acting

Understand the request **before** doing it. Ask every unclear point with `interactive-questions` (the popup, never
a list in the text), then work on the answers. Request: the text after `/clarify`, else the latest one. One-line project needing a full written
spec: `better-clarify`.

## 1. Read the request and look
Read the request, code, `\git status`, README, conversation, memory: **never ask what they answer**; a harmless default
is taken and stated in one line. Quick and read-only: no change, build or commit.

## 2. List the doubts
Keep only the points whose answer **changes what will be done**:
- **Scope**: files, modules, projects, repos, branches; only this or everything similar; what must not be touched.
- **Ambiguous words**: "this", "the repo", "etc.", "clean", "like before" (not a list the user opened with `/ect`: extend it, do not ask).
- **Missing details**: name, version, format, language, output, limits, deadline, defaults.
- **Approaches** that differ in cost, risk or result.
- **Contradictions** inside the request, or with the code, earlier instructions, conventions.
- **Risky or irreversible actions** (delete, overwrite, force-push, publish, release, send, system change): what is
  allowed.
- **Order** of several tasks, and assumptions you would make silently.

No doubt and no problem: one line ("Rien d'ambigu : je fais ..."), do it, no popup.

### Be critical: never accept by default
Judge the request, every answer (*Other* too) and every change made on the way.
- Look for: wrong premise, contradiction, cost above gain, risk, simpler or existing solution, conflict with the project
  or an earlier decision.
- Problem = doubt, even when the request is clear. State it first: evidence (file, fact, number), consequence,
  better alternative; then popup: switch (recommended when really better) / keep, risk known / *Other*.
- No invented objection; say doubt as doubt; good choice: one line with why.
- Insistence without a new fact does not change your verdict, but the user decides: do it, note the risk once in the
  recap.

## 3. Ask
Load `interactive-questions` and use its popup within its sizes.
- French labels, recommended first, grouped by theme, multi choice when options add up, previews to compare.
- Each question stands alone (the doubt, what each option changes); never twice, never what the user already said.
- Several rounds when they do not fit or depend on an answer: scope and approach first, details after.
- "Explique plus" or free text opening a new doubt: answer it, ask again.

## 4. Confirm and act
- Read the answers exactly, *Other* and notes included; say in a few lines what you will do.
- Ask again only if an answer raises a problem; else **do it at once** with the fitting skills (`/dev`, style, git).
- Lasting choices go to memory / CLAUDE.md / project config only if the user wants it.
- Commit and push stay as the user's CLAUDE.md and `git-conventions` say: only when asked or allowed by the repo.
