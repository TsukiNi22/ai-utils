---
name: continue-work
description: Resume task stopped w/ pause skill at user's next "continue" - reads project checkpoint (~/.claude/pauses, checkpoint.sh of pause), checks it vs real state (git status & diff, files, what still runs) & trusts real state when they differ (user may have changed things meanwhile), restarts what was stopped & still needed, redoes interrupted step from its start, then goes on w/ next steps in order w/o redoing done work & w/o recap; closes checkpoint when task over. No checkpoint -> simply continues current task of conversation. Use whenever user says "continue", "go on", "resume", "pick up where you left", "continu", "reprends", "reprend", "on reprend", "vas-y continue", /continue-work after a pause, or opens session in project w/ checkpoint waiting.
metadata:
  summary: 'Resumes at the next `continue` what `pause` stopped: reads the checkpoint of the project, checks it against the real state (git, files, what runs, the real state wins), restarts what is still needed, redoes the interrupted step, goes on with the next steps without redoing or recapping, closes the checkpoint at the end.'
---

# Continue: resume a paused task

`<name>` (a skill) = the folder of that skill: `~/.claude/skills/<name>` (setup.sh) or `${CLAUDE_SKILL_DIR}/../../*/<name>` (plugin of the marketplace).

User says `continue` (or "reprends"...) -> go on w/ task where it stopped, at once, w/o asking what to do & w/o retelling whole story.

## 1. Find where it stopped
```bash
\bash <pause>/scripts/checkpoint.sh show       # the checkpoint of the current project, exit 1 when there is none
```
- Checkpoint exists -> it = plan. Several projects paused & current folder != any: `checkpoint.sh list`, take one conversation is about, else ask which (`interactive-questions`).
- No checkpoint -> plain `continue` of current task. Go on from last step of conversation (its todo list, last msg); nothing else of this skill applies.

## 2. Check it against what is there now
Checkpoint may be old: user may have edited/committed/pulled/run things since.
- `\git status`, `\git log -3 --oneline`, `\git diff --stat`: compare w/ *State of the files* & commit noted.
- Files of *Interrupted* & of first *Next* steps: read before editing.
- What was stopped: still stopped? (`\pgrep -fa <command>`), workflow run id to resume.
- Difference -> **real state wins**. Step user did meanwhile = done; their change kept (never overwritten, never reverted); plan no longer fitting -> adapted, said in 1 line. Contradiction changing what to do (goal itself moved, decision undone) -> ask once, briefly (`interactive-questions`).

## 3. Resume
- Restart what was stopped & still needed (commands of *Stopped*, workflow w/ its run id).
- **Interrupted** step: redo from its start (half-done part was finished or reverted by pause).
- Then **next** steps in order, same rules (git, language, style, confirmations) as before pause.
- Max 1 line at start (`Reprise : <step>.`), no recap of what was done.
- New `pause` during work -> `pause` skill again (checkpoint replaced).

## 4. Close
Task over (last step done & verified): `\bash <pause>/scripts/checkpoint.sh done` (moved to `~/.claude/pauses/done/`, kept), then usual final report of task.
