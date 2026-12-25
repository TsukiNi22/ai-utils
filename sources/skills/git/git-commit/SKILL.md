---
name: git-commit
description: Make the local commit(s) of the diff that currently exists in the repository, the way Tsukini does it in his repositories - the pending changes grouped in logical commits, each message = its title only (type(scope): message, one short line, no body, no Co-Authored-By unless the repository's CLAUDE.md allows it), local only (never pushed). Use whenever the user asks to commit the current changes / the diff: "commit the changes", "commit everything", "fais le commit", "fait les commits", "commit tout", "commit les modifs locales".
metadata:
  summary: 'Commits the diff that exists right now, locally: reads the changes, groups them in logical commits (CHANGELOG last), stages by path, one title-only message each (`type(scope): message`, no body, no co-author, per `git-conventions`), never pushes; the ai-utils repository keeps its own trailer.'
---

# Commit the current diff (local)

Running this skill **is** the explicit request to commit, **not** to push, tag, release or open a PR. Load
`git-conventions` first (format, types, scopes, CI keywords): the source of truth; `/git` routes here.

## 1. Look at the diff
```bash
\git status --short
\git diff --stat
\git diff --cached --stat
\git log --oneline -10      # style and scopes of the repository
```
- Read the real diff of what is not obvious, untracked files too.
- Never stage build trees, logs, caches, `.env` / keys / tokens, big binaries, scratch folders (`.claude-cluster*`). Noise
  not in `.gitignore`: ask, or leave out and say so; never edit `.gitignore` on your own.
- Nothing to commit: say it, stop.

## 2. Group
- **One logical change per commit** (`git-conventions`): split by purpose, not by file count - a fix, a feature,
  its docs, the tests, a pure rename / reformat are separate commits when they can stand alone.
- The CHANGELOG update is its own commit (`docs(CHANGELOG): ...`) and comes last.
- A change that only makes sense together stays together. When a file mixes two purposes, split it with
  `\git add -p` only if the hunks are clean; otherwise commit it with the dominant purpose.
- Order the commits so each one builds (dependencies first, docs / changelog last).
- A very large or ambiguous diff: show the planned commits (title + files) in one short list and go on unless the
  split is really ambiguous (then ask once).

## 3. Commit
Per group: stage **by path** (never `\git add -A` / `.`), check what is staged, commit:
```bash
\git add -- <paths>
\git diff --cached --stat
\git commit -m "<type>(<scope>): <message>"
```
- **Title only**: one short English line recapping the group, in the style of the log; no body, bullets or second `-m`.
- **No `Co-Authored-By`, "Generated with" or AI mention**, except the exact trailer a repo's `CLAUDE.md` allows or
  requires (ai-utils, xsuite repos).
- CI keyword (`[build]` / `[release]` / `[ignore]`) only if the workflows use them and the user asked.
- Failing hook: fix the cause, restage, **new** commit (no `--amend`), never `--no-verify`.
- Never amend, rebase, reset or rewrite a commit unless asked.

## 4. Report
`\git log --oneline -<n>` of the new commits and `\git status --short` (what is left, why). `\git push` only suggested.
