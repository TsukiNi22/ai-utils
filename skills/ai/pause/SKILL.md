---
name: pause
description: Stop everything cleanly mid-task so it can go on later - no new step started, step under way brought to consistent state (never file half edited or build left broken), every background job / monitor / subagent / workflow / build / loop / scheduled wake-up started for task stopped, nothing committed or pushed that user's rules don't allow, then checkpoint written (goal, rules, done, interrupted, exact next steps, what was stopped & how to restart it, files changed, decisions) and one short message - work resumes at next "continue" (continue-work). Use whenever user says /pause, "pause the work", "stop cleanly", "we'll continue later", "stop tout proprement", "arrete-toi proprement", "met en pause", "on reprendra plus tard", "stop et reprends au prochain continue".
metadata:
  summary: 'Stops the task cleanly to resume it later: no new step, the current one left consistent, every background job / monitor / agent / build / loop it started stopped, nothing committed beyond the rules, then a checkpoint (done, interrupted, exact next steps, what to restart) and one short message; the next `continue` resumes it (`continue-work`).'
---

# Pause: stop cleanly, resume at the next "continue"

`SKILL_DIR` = dir of this file. User wants work **stopped now, cleanly**, resumed later by plain `continue` (`continue-work` skill), this session or later one, w/o re-explaining anything. != handover to another machine/model (that = `export`), != end of task.

## 1. Stop starting things
- From now: **no new step**: no new edit, command, build, agent, question.
- Step under way -> **nearest consistent state**, shortest way:
  - file edit in progress: finish so file valid (syntax, matching blocks), or restore file to pre-step state; never leave file half written;
  - change spread over several files (rename, API change): finish if few edits, else revert this step's part & note in checkpoint as not started;
  - long command (build, test run, download): stop it (below) rather than wait, unless ends within 1 min.
- No question to user (popup incl.): anything needing answer -> checkpoint.

## 2. Stop what runs for the task
Only what this session started for task, never a user process:
- background shell commands & monitors: `TaskStop` each still running;
- subagents, forks, workflows: `TaskStop` (workflow keeps run id: note it, resumable);
- `/loop` running: `ScheduleWakeup` w/ `stop: true`; crons created for task: `CronDelete`;
- processes launched outside task tools (server, build in another folder): stop by exact command line (`\pgrep -fa` to check first), never broad `pkill`;
- temp branch/worktree it made: leave it, write its path in checkpoint (never delete work).
For each: note how to restart (command), or that no longer needed.

## 3. Leave the repository as the rules say
- Commit/push **only** what user's rules already allow for this repo (project rule granting commits after each batch: commit finished part, never half step). Else nothing committed: changes stay in working tree & listed in checkpoint.
- Nothing destructive to "clean up" (no `\git reset`, no deleted file user didn't ask to delete).

## 4. Write the checkpoint
```bash
\bash SKILL_DIR/scripts/checkpoint.sh path      # the file of this project (~/.claude/pauses/<project>.md)
```
Fill `templates/checkpoint.md` into that file (1 per project, new pause replaces old), terse like `rtk` (facts, 1/line, no prose), every path & command exact:
- goal in user's words, applicable rules (git, language, style, what needs confirmation);
- **done** (verified how), **interrupted** (exact state), **next** in order - 1st item = what `continue` runs first;
- what was stopped & how to restart, files changed & uncommitted, temp files, decisions, open points.
Never write a secret (token, key, password: say where it comes from instead).

## 5. Answer and stop
One short message in user's language, then **no more tool call**:
- `En pause.` + what was stopped (1 line), state of step under way, checkpoint location;
- `Dis « continue » pour reprendre à : <next step>.`
Other checkpoints waiting on this computer: `checkpoint.sh list`.
