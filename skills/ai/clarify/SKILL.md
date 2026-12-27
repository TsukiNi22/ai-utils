---
name: clarify
description: Before doing a request, find all unclear, ambiguous, missing, contradictory or multi-reading points in it (scope, target, names, behavior, language, format, risky or irreversible actions, "etc.") and ask user what is really wanted via built-in questions popup (interactive-questions), in several rounds if not fitting in one, before changing anything. Use whenever user summons it (/clarify, "clarify first", "ask me before", "make sure you understood", "clarifie", "pose-moi des questions avant", "si c'est pas clair demande", "verifie que t'as bien compris") or when request has real doubts that change what must be done. Short prompt to turn into full written spec -> better-clarify.
metadata:
  summary: 'Summoned before a request: lists everything unclear (scope, ambiguous words, missing details, several approaches, contradictions, risky actions), asks it through `interactive-questions` in as many rounds as needed (structuring questions first), then acts on the answers; critical: a problem is raised with a better alternative, never accepted by default; no popup when nothing is ambiguous or wrong.'
---

# Clarify the request before acting

Understand request before doing it. Ask every unclear point with `interactive-questions` (popup, never
list in text), then work on answers. Request: text after `/clarify`, else latest one. One-line project needing full written
spec: `better-clarify`.

## 1. Read the request and look
Read request, code, `\git status`, README, conversation, memory: never ask what they answer; harmless default
is taken and stated in one line. Quick and read-only: no change, build or commit.

## 2. List the doubts
Keep only points whose answer changes what will be done:
- Scope: files, modules, projects, repos, branches; only this or everything similar; what must not be touched.
- Ambiguous words: "this", "the repo", "etc.", "clean", "like before" (not list user opened with `/ect`: extend it, do not ask).
- Missing details: name, version, format, language, output, limits, deadline, defaults.
- Approaches that differ in cost, risk or result.
- Contradictions inside request, or with code, earlier instructions, conventions.
- Risky or irreversible actions (delete, overwrite, force-push, publish, release, send, system change): what is
  allowed.
- Order of several tasks, and assumptions you would make silently.

No doubt and no problem: one line ("Rien d'ambigu : je fais ..."), do it, no popup.

### Be critical: never accept by default
Judge request, every answer (*Other* too) and every change made on way.
- Look for: wrong premise, contradiction, cost above gain, risk, simpler or existing solution, conflict with project
  or earlier decision.
- Problem = doubt, even when request is clear. State it first: evidence (file, fact, number), consequence,
  better alternative; then popup: switch (recommended when really better) / keep, risk known / *Other*.
- No invented objection; say doubt as doubt; good choice: one line with why.
- Insistence without new fact does not change your verdict, but user decides: do it, note risk once in recap.

## 3. Ask
Load `interactive-questions` and use its popup within its sizes.
- French labels, recommended first, grouped by theme, multi choice when options add up, previews to compare.
- Each question stands alone (doubt, what each option changes); never twice, never what user already said.
- Several rounds when they do not fit or depend on answer: scope and approach first, details after.
- "Explique plus" or free text opening new doubt: answer it, ask again.

## 4. Confirm and act
- Read answers exactly, *Other* and notes included; say in few lines what you will do.
- Ask again only if answer raises problem; else do it at once with fitting skills (`/dev`, style, git).
- Lasting choices go to memory / CLAUDE.md / project config only if user wants it.
- Commit and push stay as user's CLAUDE.md and `git-conventions` say: only when asked or allowed by repo.
