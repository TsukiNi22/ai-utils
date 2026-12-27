---
name: repeat-until-perfect
description: Do not trust work said to be finished (by yourself, a child session or a subagent) - review it again as an outsider (client, boss) who never touched it, list every problem, fix it or send it back, then start a new full pass, until a whole pass finds nothing. Use on /repeat-until-perfect, "repeat until perfect", "continue until it is perfect", "do more passes", "review it as an intern's work", "refais des passes", "continue tant que c'est pas parfait", "jusqu'à ce que ce soit nickel". A bare "continue" after a pause is continue-work; a whole-project audit is audit-*.
metadata:
  summary: 'Reviews finished work (own, child session, subagent) again as an outsider who never touched it: every problem listed (bugs, code, tests, visual, UX, too generic, missing), fixed or sent back with a proof each, then a new full pass, until one finds nothing; nothing invented, no bar lowered, a repeated or user-owned point is asked.'
---

# Repeat until perfect: pass after pass, seen by an outsider

The work: what the user names, else the last one said finished - your own, a child session's or a subagent's. Its scope
only, not the whole repository. Called with a task not done yet: do it first, then the passes.

## 1. Outsider stance
- Review as the client or boss who never touched it: the author is a stranger, maybe not competent (an intern's work),
  even when it was you.
- Judge the real result, not the memory of having done it: run it, open it, render or screenshot it, read the diff, use
  it as its user would, from a clean state.
- The standard is the request: reread every ask of the user; each one is met and shown to be.

## 2. A pass: list every problem
A start, not a limit: bugs and edge cases, unhandled errors; unclean, duplicated, dead, not modular or too generic code;
missing or failing tests; visual and render defects; UX / UI; slowness; stale docs, bad wording; missing parts; anything
ugly, odd or that simply seems off to you (say what would be better).
- Finish the list before fixing. A ledger per pass: finding, where, action, proof; in a file when long (it survives a
  compaction).
- Heavy checks (build, test suite, render) grouped, once per pass.

## 3. Fix or send back
- Your work: fix every finding.
- A child's work: send it the list (finding, evidence, expected result); its "done" is not a proof, verify it. It cannot
  be reached: fix it when that is in your scope, else report the list.
- Each fix is proven (output, test, screenshot), never declared.

## 4. Next pass, from zero
- New full pass over everything, not only the fixes (a fix breaks things).
- Stop only when a whole pass finds nothing and the outsider would accept the work as it is. A clean pass says what it
  looked at and how.
- A fresh reviewer (subagent, other session) only when the user asks or approves it.

## Honest loop
- No invented problem to keep looping, no lowered bar to stop.
- A finding back a second time, or needing a choice of the user (design, scope, cost, risk): ask it in the popup
  (`interactive-questions`), do not loop on it; under `ask-at-end`, noted and asked at the end.
- Outside the scope: reported, not fixed. Cannot be checked (no display, no hardware): said, never called clean.
- Git, destructive actions and installs keep their usual rules.
- Under `work-method` (`list-review`, `plan-verify`, `tasks-verify`), these passes are its check passes, not a second
  loop on top.
- Report: number of passes, found / fixed per pass, what is left and why.
