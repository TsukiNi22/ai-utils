---
name: git-commit
description: Make local commit(s) of diff currently in repo, Tsukini's way in his repos - pending changes grouped in logical commits, each message = title only (type(scope): message, one short line, no body, no Co-Authored-By unless repo's CLAUDE.md allows it), local only (never pushed). Use whenever user asks to commit current changes / the diff: "commit the changes", "commit everything", "fais le commit", "fait les commits", "commit tout", "commit les modifs locales".
metadata:
  summary: 'Commits the diff that exists right now, locally: reads the changes, groups them in logical commits (CHANGELOG last), stages by path, one title-only message each (`type(scope): message`, no body, no co-author, per `git-conventions`), never pushes; the ai-utils repository keeps its own trailer.'
---

# Commit the current diff (local)

Request to run this skill **is** the explicit request to commit (global "never commit unprompted" rule satisfied); **not** a request to push, tag, release or open PR.

Load `git-conventions` first (msg format, types, scopes, CI keywords): source of truth; `/git` routes here.

## 1. Look at the diff
```bash
\git status --short
\git diff --stat            # unstaged
\git diff --cached --stat   # already staged
\git log --oneline -10      # the style of the repository, scopes already used
```
- Read real diff (`\git diff`, `\git diff --cached`) of what's not obvious; untracked files read too.
- Never stage what must not be versioned: build trees, logs, caches, `.env` / keys / tokens, big binaries, scratch folders (ex: `.claude-cluster*`). Looks like noise & not in `.gitignore` -> **ask** (or leave out & say so); never add to `.gitignore` on own.
- Nothing to commit -> say it and stop.

## 2. Group
- **One logical change per commit** (`git-conventions`): split by purpose, not file count - fix, feature, its docs, tests, pure rename / reformat = separate commits when they can stand alone.
- CHANGELOG update = own commit (`docs(CHANGELOG): ...`), last.
- Change only making sense together stays together. File mixing 2 purposes -> split w/ `\git add -p` only if hunks clean; else commit w/ dominant purpose.
- Order commits so each builds (deps first, docs / changelog last).
- Very large/ambiguous diff: show planned commits (title + files) in one short list & go on unless split really ambiguous (then ask once).

## 3. Commit
Per group: stage **by path** (never `\git add -A` / `.`), check staged, commit:
```bash
\git add -- <paths>
\git diff --cached --stat
\git commit -m "<type>(<scope>): <message>"
```
- Message = **title only**: one short line, English, global recap of group, style of recent log. No body, no description, no bullet list, no 2nd `-m`.
- **No `Co-Authored-By`, no "Generated with", no AI mention.** Only exception: repo whose `CLAUDE.md` allows/requires trailer (ex: ai-utils, xsuite repos) -> exactly that trailer, nothing else.
- CI keyword (`[build]` / `[release]` / `[ignore]`) only when repo's workflows use them & user asked.
- Failing hook (xstyle pre-commit, formatter): fix cause, restage, commit again (**new** commit, no `--amend` of failed commit). Never `--no-verify`.
- Never amend, rebase, reset or rewrite existing commit unless asked.

## 4. Report
`\git log --oneline -<n>` of new commits + `\git status --short` (what's left uncommitted & why). Then push cmd as suggestion only (`\git push`), never run.
