---
name: repeat-until-perfect
description: Don't trust work said finished (own, child session, subagent) - re-review as outsider (client, boss) who never touched it, list every problem, fix or send back, then new full pass, until a whole pass finds nothing. Use on /repeat-until-perfect, "repeat until perfect", "continue until it is perfect", "do more passes", "review it as an intern's work", "refais des passes", "continue tant que c'est pas parfait", "jusqu'à ce que ce soit nickel". Bare "continue" after pause = continue-work; whole-project audit = audit-*.
metadata:
  summary: 'Reviews finished work (own, child session, subagent) again as an outsider who never touched it: every problem listed (bugs, code, tests, visual, UX, too generic, missing), fixed or sent back with a proof each, then a new full pass, until one finds nothing; nothing invented, no bar lowered, a repeated or user-owned point is asked.'
---

# Repeat until perfect: pass after pass, seen by an outsider

Work = what user names, else last one said finished - own, child session's or subagent's. Its scope only, not whole repo. Called w/ task not done yet: do it first, then passes.

## 1. Outsider stance
- Review as client/boss who never touched it: author = stranger, maybe incompetent (intern's work), even when it was you.
- Judge real result, not memory of doing it: run, open, render/screenshot, read diff, use as its user would, from clean state.
- Standard = request: reread every user ask; each met & shown met.

## 2. A pass: list every problem
Start, not limit: bugs & edge cases, unhandled errors; unclean/duplicated/dead/non-modular/too generic code; missing|failing tests; visual & render defects; UX/UI; slowness; stale docs, bad wording; missing parts; anything ugly, odd or seeming off to you (say what'd be better).
- Finish list before fixing. Ledger per pass: finding, where, action, proof; in file when long (survives compaction).
- Heavy checks (build, test suite, render) grouped, once/pass.

## 3. Fix or send back
- Your work: fix every finding.
- Child's work: send it list (finding, evidence, expected result); its "done" != proof, verify. Unreachable: fix if in your scope, else report list.
- Each fix proven (output, test, screenshot), never declared.

## 4. Next pass, from zero
- New full pass over everything, not only fixes (fix breaks things).
- Stop only when whole pass finds nothing & outsider would accept work as is. Clean pass states what it looked at & how.
- Fresh reviewer (subagent, other session) only if user asks/approves.

## Honest loop
- No invented problem to keep looping, no lowered bar to stop.
- Finding back 2nd time, or needing user choice (design, scope, cost, risk): ask in popup (`interactive-questions`), don't loop on it; under `ask-at-end` -> noted & asked at end.
- Out of scope: reported, not fixed. Uncheckable (no display, no hardware): say so, never call clean.
- Git, destructive actions & installs keep usual rules.
- Under `work-method` (`list-review`, `plan-verify`, `tasks-verify`): these passes = its check passes, not 2nd loop on top.
- Report: # passes, found/fixed per pass, what's left & why.
