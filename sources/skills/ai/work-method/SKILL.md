---
name: work-method
description: Choose how the work of this chat is organised and keep to it until the chat ends - a work method picked in the questions popup (the xcluster presets list-review, one-task, plan-first, plan-verify, tasks-verify, or TDD, spike then clean, commit per task, research then decide, step by step explained) or the user's own method, restated as short numbered rules and confirmed, then followed for every request of this chat (it wins over the xcluster Work method setting here) with a one-line reminder per step; changed on request, kept for the project or everywhere only when the user says so. Use whenever the user wants to set or change the way of working - /work-method, "use this method", "work like this", "change the method", "méthode de travail", "change de méthode", "travaille comme ça", "on bosse en TDD", "fais un plan d'abord", "une tâche à la fois". Video shooting / production methods: video-method.
metadata:
  summary: 'Picks the work method of this chat in the popup (the xcluster presets list-review / one-task / plan-first / plan-verify / tasks-verify, TDD, spike then clean, commit per task, research then decide, step by step) or the user''s own one restated and confirmed, then keeps to it for every request of the chat with a one-line reminder; changed on request, saved only when asked.'
---

# Work method: one way of working, kept for the whole chat

The user picks **how** the work is organised; from then on every request of **this chat** follows it, until the user
changes it. A method is about the order of the work (plan, tasks, checks, commits, questions), never a reason to break
the other rules (git permissions, `CLAUDE.md`, the style skills).

## 1. Choose
- The request names a method of the table, or gives its own text: take it, no popup for the choice.
- Otherwise one popup (`interactive-questions`), French labels:
  1. **"Quelle méthode pour ce chat ?"** - the methods of the table, each with its rules as `preview`; the one that
     fits the work at hand first, `(Recommended)` (a big change: `plan-verify`; a bug: `tdd`; an unclear subject:
     `research-decide`); `multiSelect` (methods that add up combine: `tdd` + `commit-per-task`); *Other* = the user's
     own method.
  2. Last question of the same popup: **"Garder cette méthode pour la suite ?"** - *Ce chat seulement (Recommended)* /
     *Ce projet* (a `## Work method` section in the project's `CLAUDE.md`) / *Partout* (a memory of the user).
- Two chosen methods that conflict (`one-task` and `tasks-verify`): say why in one line, ask which one leads.
- **Own method**: restate it as at most 8 short numbered rules (keeping its words for what matters), show them in a
  popup (*OK* / *Corriger*), apply after the OK.
- Say once what holds now: `Method: <name> - <rules in one line>`.

## 2. Methods
| Method | Rules |
|---|---|
| `list-review` | split the request in a numbered task list, do it, then a review pass (another session when xcluster can) lists the defects as a new list, done again, until a review finds nothing |
| `one-task` | one task per answer; wait for the user's go before the next one |
| `plan-first` | a plan first (files, steps, risks), no edit; wait for the go-ahead, then do it |
| `plan-verify` | for large work a plan validated by the user; then every task; then ONE global check of the whole (build, tests, style, audits together), its problems fixed, the check again, until a pass finds nothing |
| `tasks-verify` | every task at once (the independent ones in parallel), no plan asked; then the global check passes of `plan-verify` until clean; report once |
| `tdd` | a failing test first, the least code that passes it, then refactor with the tests green; no production code without a red test before it |
| `spike-clean` | a throwaway prototype to learn the problem; show it and ask in a popup whether the direction is right (*OK* / *Changer*); then the clean, tested version, the prototype removed |
| `commit-per-task` | each finished task: its checks, then a commit (and a push when allowed); never one big final commit |
| `research-decide` | read and measure first (code, docs, numbers); a few options with cost, risk and effect in a popup; the user decides; then do it |
| `step-by-step` | one step at a time: what and why in a few lines, then the step; wait for the user's OK before the next one (learning mode) |

## 3. Keep to it for the rest of the chat
- Every following request of this chat follows the method, even a small one (a method that does not fit a one-line
  question is not forced on it: answer it, say nothing).
- It wins over the **Work method** that xcluster injects (Settings > Agent > Work method) for this chat only: say it
  once when they differ; the setting stays for the other sessions.
- **Reminder, minimal**: start each answer that does work with one short tag, `[<method> · <step>]` (ex:
  `[plan-verify · check 2]`), nothing more. A step skipped by mistake: say so in one line and do it.
- A step the other rules forbid (a commit without the permission): skip it, say it once, go on.
- Under xcluster, a prompt `[from the global session]` keeps the method for the work of this session; a method about
  splitting work (`list-review`) is the global session's when it dispatches.

## 4. Change or save
- "change de méthode", "autre méthode", `/work-method` again: the popup again; the new method replaces the old one from
  that answer on.
- "stop la méthode", "plus de méthode": back to the usual way of working.
- Saved only as answered in question 2 (project `CLAUDE.md` or memory), with the rules in one line each; never on its own.
