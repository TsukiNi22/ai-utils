---
name: clarify
description: Before doing a request, find all unclear, ambiguous, missing, contradictory or multi-reading points in it (scope, target, names, behavior, language, format, risky or irreversible actions, "etc.") and ask user what is really wanted via built-in questions popup (interactive-questions), in several rounds if not fitting in one, before changing anything. Use whenever user summons it (/clarify, "clarify first", "ask me before", "make sure you understood", "clarifie", "pose-moi des questions avant", "si c'est pas clair demande", "verifie que t'as bien compris") or when request has real doubts that change what must be done. Short prompt to turn into full written spec -> better-clarify.
metadata:
  summary: 'Summoned before a request: lists everything unclear (scope, ambiguous words, missing details, several approaches, contradictions, risky actions), asks it through `interactive-questions` in as many rounds as needed (structuring questions first), then acts on the answers; critical: a problem is raised with a better alternative, never accepted by default; no popup when nothing is ambiguous or wrong.'
---

# Clarify the request before acting

Request **not** done yet: first ensure it's understood. All unclear points -> ask user w/ `interactive-questions` (questions popup, never a list in text), then start work on answers.

**Request given w/ skill:** text after `/clarify` if any, else user's latest request.

Project/feature given in one line needing whole written spec (every dimension, coherence checks, spec to validate) -> `better-clarify`, deep variant.

## 1. Read the request and look
- Read request as written, then context that can answer by itself (code, `\git status`, README, conversation, memory): **never ask what can be found/decided from them**; harmless default taken & stated in one line.
- Quick read-only look only (files, grep, `git`): no change, no build, no commit during this step.

## 2. List the doubts
Go through request; keep only points whose answer **changes what will be done**:
- **Target / scope**: which files, modules, projects, repos, branches; how far (only this | everything similar); what must not be touched.
- **Ambiguous words**: "this", "it", "the repo", "etc.", "clean", "update", "like before", two possible meanings.
- **Missing details**: name, version, format, language, output (file / text / PDF), limits, deadline, defaults.
- **Several valid approaches** w/ different cost, risk or result (choice = user's).
- **Contradictions** between parts of request, or w/ code / earlier instructions / conventions.
- **Risky or irreversible actions** (delete, overwrite, force-push, publish, release, send, system change): what exactly is allowed.
- **Order & dependencies** between several tasks, what first, what to skip.
- **Assumptions** you'd otherwise make silently & could be wrong.

No real doubt & no problem left -> say so in 1 line ("Rien d'ambigu : je fais ...") & do task, no popup.

### Be critical: never accept by default
Request, every popup answer (*Other* text too) & every change made on the way = judged, not just recorded.
- Actively look for what breaks: wrong premise, contradiction, cost > gain, risk, simpler/existing solution, conflict w/ project or earlier decision.
- Problem = doubt even when request clear. Say it first & plainly: problem, concrete reason/evidence (file, fact, number), consequence, better alternative. Then ask in popup: switch to alternative (recommended when really better), keep as asked w/ risk known, or *Other*.
- Only real counter-arguments: no invented objection, no contradiction for its own sake; doubt said as doubt; good choice said good in 1 line, w/ why.
- User insists: don't give in just to please (only new argument/fact changes verdict), but user decides: do it their way, risk noted once in recap, never repeated.

## 3. Ask (skill `interactive-questions`, load it)
- Group doubts by theme (scope, approach, details, risks), ask in questions popup within its tool sizes (`interactive-questions`: xcluster ask w/ categories, or AskUserQuestion), French labels, recommended option first, multi choice when options add up, previews to compare concrete things.
- More doubts than one call holds, or doubt depending on earlier answer -> **several rounds**, blocking/structuring questions first (scope, approach), details after, each round using prior answers.
- Each question answerable w/o reading anything else: state the doubt & what each option changes. Never ask same thing twice, never ask what user already stated.
- "Explique plus" / free text opening new doubt -> answer it & ask again (see `interactive-questions`).

## 4. Confirm and act
- Read answers exactly (*Other* text & notes often change the option).
- Say in few lines what will be done now (scope, approach, details chosen). Ask once more only when an answer has a problem (*Be critical*: contradiction, risk...); else **do task at once**, w/ fitting skills (`/dev` routing, user's style & git skills...).
- Choice that must last (preference, convention, name) -> memory / CLAUDE.md / project config only when user wants it.
- Git rules stay those of user's CLAUDE.md & `git-conventions` (nothing committed/pushed unless asked in current request or allowed by repo).
