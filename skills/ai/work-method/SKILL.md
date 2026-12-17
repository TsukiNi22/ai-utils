---
name: work-method
description: Choose how work of this chat is organised & keep to it until chat ends - a work method picked in questions popup (xcluster presets list-review, one-task, plan-first, plan-verify, tasks-verify, or TDD, spike then clean, commit per task, research then decide, step by step explained) or user's own method, restated as short numbered rules & confirmed, then followed for every request of this chat (wins over xcluster Work method setting here) w/ one-line reminder per step; changed on request, kept for project or everywhere only when user says so. Use whenever user wants to set or change way of working - /work-method, "use this method", "work like this", "change the method", "méthode de travail", "change de méthode", "travaille comme ça", "on bosse en TDD", "fais un plan d'abord", "une tâche à la fois". Not for video shooting / production methods -> video-method.
metadata:
  summary: 'Picks the work method of this chat in the popup (the xcluster presets list-review / one-task / plan-first / plan-verify / tasks-verify, TDD, spike then clean, commit per task, research then decide, step by step) or the user''s own one restated and confirmed, then keeps to it for every request of the chat with a one-line reminder; changed on request, saved only when asked.'
---

# Work method: one way of working, kept for the whole chat

User picks **how** work is organised; from then every request of **this chat** follows it, until user changes it. Method = order of work (plan, tasks, checks, commits, questions), never reason to break other rules (git permissions, `CLAUDE.md`, style skills).

## 1. Choose
- Request names table method or gives own text -> take it, no popup for choice.
- Else one popup (`interactive-questions`), French labels:
  1. **"Quelle méthode pour ce chat ?"** - table methods, each w/ its rules as `preview`; one fitting current work first, `(Recommended)` (big change: `plan-verify`; bug: `tdd`; unclear subject: `research-decide`); `multiSelect` (methods that add up combine: `tdd` + `commit-per-task`); *Other* = user's own method.
  2. Last question of same popup: **"Garder cette méthode pour la suite ?"** - *Ce chat seulement (Recommended)* / *Ce projet* (`## Work method` section in project's `CLAUDE.md`) / *Partout* (user memory).
- 2 chosen methods conflict (`one-task` & `tasks-verify`): say why in 1 line, ask which leads.
- **Own method**: restate as <=8 short numbered rules (keep its words for what matters), show in popup (*OK* / *Corriger*), apply after OK.
- Say once what holds now: `Method: <name> - <rules in one line>`.

## 2. Methods
|Method|Rules|
|`list-review`|split request into numbered task list, do it, then review pass (another session when xcluster can) lists defects as new list, done again, until a review finds nothing|
|`one-task`|1 task per answer; wait for user's go before next|
|`plan-first`|plan first (files, steps, risks), no edit; wait for go-ahead, then do it|
|`plan-verify`|large work: plan validated by user; then every task; then ONE global check of whole (build, tests, style, audits together), its problems fixed, check again, until a pass finds nothing|
|`tasks-verify`|every task at once (independent ones in parallel), no plan asked; then global check passes of `plan-verify` until clean; report once|
|`tdd`|failing test first, least code passing it, then refactor w/ tests green; no production code w/o red test before it|
|`spike-clean`|throwaway prototype to learn problem; show it & ask in popup whether direction right (*OK* / *Changer*); then clean tested version, prototype removed|
|`commit-per-task`|each finished task: its checks, then commit (+ push when allowed); never one big final commit|
|`research-decide`|read & measure first (code, docs, numbers); few options w/ cost, risk, effect in popup; user decides; then do it|
|`step-by-step`|1 step at a time: what & why in few lines, then step; wait for user's OK before next (learning mode)|

## 3. Keep to it for the rest of the chat
- Every following request of this chat follows method, even small one (method not fitting a one-line question not forced on it: answer it, say nothing).
- Wins over **Work method** xcluster injects (Settings > Agent > Work method) for this chat only: say once when they differ; setting stays for other sessions.
- **Reminder, minimal**: start each answer doing work w/ one short tag, `[<method> · <step>]` (ex: `[plan-verify · check 2]`), nothing more. Step skipped by mistake: say so in 1 line & do it.
- Step forbidden by other rules (commit w/o permission): skip, say once, go on.
- Under xcluster, prompt `[from the global session]` keeps method for this session's work; method about splitting work (`list-review`) = global session's when it dispatches.

## 4. Change or save
- "change de méthode", "autre méthode", `/work-method` again: popup again; new method replaces old from that answer on.
- "stop la méthode", "plus de méthode": back to usual way of working.
- Saved only as answered in question 2 (project `CLAUDE.md` or memory), rules 1 line each; never on its own.
