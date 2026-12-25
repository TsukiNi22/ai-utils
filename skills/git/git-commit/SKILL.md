---
name: git-commit
description: Make local commit(s) of diff currently in repo, Tsukini's way in his repos - pending changes grouped in logical commits, each message = title only (type(scope): message, one short line, no body, no Co-Authored-By unless repo's CLAUDE.md allows it), local only (never pushed). Use whenever user asks to commit current changes / the diff: "commit the changes", "commit everything", "fais le commit", "fait les commits", "commit tout", "commit les modifs locales".
metadata:
  summary: 'Commits the diff that exists right now, locally: reads the changes, groups them in logical commits (CHANGELOG last), stages by path, one title-only message each (`type(scope): message`, no body, no co-author, per `git-conventions`), never pushes; the ai-utils repository keeps its own trailer.'
---

# Commit the current diff (local)

Running this skill is explicit request to commit, not to push, tag, release or open PR. Load
`git-conventions` first (format, types, scopes, CI keywords): source of truth; `/git` routes here.

## 1. Look at the diff
```bash
\git status --short
\git diff --stat
\git diff --cached --stat
\git log --oneline -10      # style and scopes of the repository
```
- Read real diff of what is not obvious, untracked files too.
- Never stage build trees, logs, caches, `.env` / keys / tokens, big binaries, scratch folders (`.claude-cluster*`). Noise
  not in `.gitignore`: ask, or leave out and say so; never edit `.gitignore` on your own.
- Nothing to commit: say it, stop.

## 2. Group
- One logical change per commit, split by purpose: fix, feature, docs, tests, pure rename / reformat apart when they
  stand alone; what only makes sense together stays together.
- CHANGELOG commit is LAST one: alone (`docs(CHANGELOG): ...`), after every other commit.
- File with two purposes: `\git add -p` if hunks are clean, else dominant purpose.
- Order so that each commit builds (dependencies first, docs, then CHANGELOG).
- Large or ambiguous diff: list planned commits (title + files) and go on; ask once only if split is ambiguous.

## 3. Commit
Per group: stage by path (never `\git add -A` / `.`), check what is staged, commit:
```bash
\git add -- <paths>
\git diff --cached --stat
\git commit -m "<type>(<scope>): <message>"
```
- Title only: one short English line recapping group, in style of log; no body, bullets or second `-m`.
- No `Co-Authored-By`, "Generated with" or AI mention, except exact trailer repo's `CLAUDE.md` allows or
  requires (ai-utils, xsuite repos).
- CI keyword (`[build]` / `[release]` / `[ignore]`) only if workflows use them and user asked.
- Failing hook: fix cause, restage, new commit (no `--amend`), never `--no-verify`.
- Never amend, rebase, reset or rewrite commit unless asked.

## 4. Report
`\git log --oneline -<n>` of new commits and `\git status --short` (what is left, why). `\git push` only suggested.
