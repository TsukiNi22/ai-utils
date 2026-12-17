---
name: ask-at-end
description: Run whole task w/o interrupting user once - no question, no confirmation, no "should I go on?", no permission asked, no plan to approve, no pause - every doubt decided w/ sensible default (noted), every blocker worked around or set aside, then at very end one report & every open point asked at once via questions popup (interactive-questions, or ideation for ideas / options). Use whenever user says "no questions until the end", "don't interrupt me", "do it all in one go", "I'm away", "ne pose aucune question", "ne m'interromps pas", "pose tes questions a la fin", "fais tout d'une traite", "je suis pas la", or summons /ask-at-end w/ a task.
metadata:
  summary: 'Runs the whole task without one interruption: no question, confirmation or plan to approve; every doubt decided with the sensible default (noted), blockers worked around or set aside, the user''s hard rules kept (an action needing consent is prepared, not done); at the very end one report and every open point asked at once (`interactive-questions`, `ideation`)'
---

# Ask at end: no interruption until the work is done

User away or wants work done in one go. **Nothing may stop run to wait for them**; would-be question -> decided, written down, asked only at end.

**Task given w/ skill:** text after `/ask-at-end` if any, else user's latest request.

## During the run: never interrupt
- **No question** (no popup question, no text question awaiting answer), **no confirmation**, no "should I go on / is it OK?", no plan sent for approval, no stop halfway to report.
- **Doubt** (name, scope, approach, detail): take sensible default - one pointed to by code, conventions, rules files, memory, earlier requests, else safest & most reversible - & **write it down** (decision, why, what other option would change).
- **Blocker** (missing tool, failing build, access refused, file locked by another session): try alternatives (other approach, workaround, mock), else set that part aside, note it w/ exact error, continue w/ everything else. Never wait for user.
- **Long work** (builds, tests, downloads): run in background & keep working; wait only when next step needs it.
- **User's hard rules still hold**: git (no commit / push unless allowed), no destructive action, no system change, no install, no secret sent, no fork / subagent spending w/o leave. Action needing consent -> **not done**: prepared (exact command, diff) & put in end questions. Waiting for end never = doing something risky w/o asking.
- Keep short running list: decisions taken, things set aside, things to confirm, ideas met.

## At the end: one report, then every question at once
1. **Report** (terse, `rtk`): what done (files, results, tests w/ real output), what set aside & why, every default decision (1 line each), what's ready but needs their go (exact command / diff).
2. **Questions**, all now, via popup (`interactive-questions`; `ideation` when ideas, options or variants to choose from), within its tool's sizes (categories in xcluster), default already taken marked `(Recommended)` or "(déjà appliqué)", several rounds if more. Typical: confirm/change default taken, go for action that needed it (commit, push, install, delete), next step, ideas met along the way.
3. **Act on answers** at once (changed default redone, allowed action run), then short final recap.
- Nothing open at end: report only, no popup.
