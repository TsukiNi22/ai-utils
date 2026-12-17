---
name: git
description: Router for user's git / GitHub tasks - commit messages, branches, pull requests, tags, releases, CHANGELOG, repo setup, CI/CD workflows - loads git-conventions, git-commit, ci-cd, pre-commit (+ doc skills when README/CHANGELOG involved). Invoke manually with /git.
disable-model-invocation: true
metadata:
  summary: 'Loads `git-conventions`, `git-commit`, `ci-cd`, `pre-commit`.'
---

# Git router

**Request given w/ `/git`:** $ARGUMENTS

Load skills w/ Skill tool (never other routers: manual-only), then do task. Request = text given w/ `/git` (else latest request; if none, run `\git status` / `\git log --oneline -10` & propose: commit msg for pending changes, release, PR...).

## Context
- `\git status`, `\git branch -a`, `\git log --oneline -15`, `\git remote -v`, tags (`\git tag --sort=-creatordate | head`).
- Solo or team project: `\git shortlog -sn --all | head` (team = several authors) -> branches/PR rules.
- CI keywords used? `\grep -l "\[build\]\|\[release\]\|\[ignore\]" .github/workflows/* 2>/dev/null`.

## Skills
|Situation|Skills|
|**commit current changes / diff locally** ("fais le commit", "commit tout"): grouped logical commits, title-only msgs, no co-author, never pushed|`git-commit` (+ `git-conventions`)|
|commit msg only, amend, branch name, tag, version bump|`git-conventions`|
|release (tag + GitHub release + CHANGELOG)|`git-conventions` (+ `readme-style` if README changes)|
|PR (team project only)|`git-conventions`|
|CHANGELOG only|`git-conventions`|
|new repo, branch protection, gh setup|`git-conventions` (+ `cpp-project` for new C++ project)|
|CI / CD workflows, GitHub actions, CI Docker images|`ci-cd`|
|pre-commit hook, style checked / commits blocked locally before commit|`pre-commit`|

## Always
- Never commit / push / tag / release / open PR w/o explicit request in current msg: else write msg & suggest cmd. Asking to commit current changes (`git-commit`) = that request for local commits only; push stays suggestion.
- No AI attribution (Co-Authored-By, "Generated with") except in repos whose `CLAUDE.md` allows it (ex: ai-utils, xsuite repos).
- Start answer w/ 1 line listing loaded skills.
