---
name: git
description: Router for git / GitHub tasks of the user - commit messages, branches, pull requests, tags, releases, CHANGELOG, repository setup, CI/CD workflows - loads git-conventions, git-commit, ci-cd, pre-commit (and the doc skills when a README/CHANGELOG is involved). Invoke manually with /git.
disable-model-invocation: true
metadata:
  summary: 'Loads `git-conventions`, `git-commit`, `ci-cd`, `pre-commit`.'
---

# Git router

**Request given with `/git`:** $ARGUMENTS

Load the skills with the Skill tool (never the other routers: they are manual-only), then do the task. The request is the text given with `/git` (or the latest
request; if none, run `\git status` / `\git log --oneline -10` and propose: commit message for the pending changes,
release, PR...).

## Context
- `\git status`, `\git branch -a`, `\git log --oneline -15`, `\git remote -v`, tags (`\git tag --sort=-creatordate | head`).
- Solo or team project: `\git shortlog -sn --all | head` (team = several authors) -> branches/PR rules.
- CI keywords used? `\grep -l "\[build\]\|\[release\]\|\[ignore\]" .github/workflows/* 2>/dev/null`.

## Skills
| Situation | Skills |
|---|---|
| **commit the current changes / diff locally** ("fais le commit", "commit tout"): grouped logical commits, title-only messages, no co-author, never pushed | `git-commit` (+ `git-conventions`) |
| commit message only, amend, branch name, tag, version bump | `git-conventions` |
| release (tag + GitHub release + CHANGELOG) | `git-conventions` (+ `readme-style` if the README changes) |
| pull request (team project only) | `git-conventions` |
| CHANGELOG only | `git-conventions` |
| new repository, branch protection, gh setup | `git-conventions` (+ `cpp-project` for a new C++ project) |
| CI / CD workflows, GitHub actions, the Docker images of the CI | `ci-cd` |
| pre-commit hook, style checked / commits blocked locally before the commit | `pre-commit` |

## Always
- Never commit / push / tag / release / open a PR without an explicit request in the current message: write the
  message and suggest the command otherwise. Asking to commit the current changes (`git-commit`) is that request for
  the local commits only; the push stays a suggestion.
- No AI attribution (Co-Authored-By, "Generated with") except in the repositories whose `CLAUDE.md` allows it (ex: ai-utils, the xsuite repositories).
- Start the answer with one line listing the loaded skills.
