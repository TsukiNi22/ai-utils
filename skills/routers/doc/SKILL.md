---
name: doc
description: Router for documentation tasks of the user - README & Markdown docs, GitHub wiki, CHANGELOG / release notes, HTML documentation (user guide, technical doc, project graph), explanation pages (simple + technical), protocol / wire format docs, HTML style, reports, code comments - loads readme-style, wiki-style, html-doc, better-html-doc, explain-doc, better-explain-doc, protocol-doc, better-protocol-doc, html-style, better-html-style, report, docs-update, git-conventions or cpp-comments depending on what is documented. Invoke manually with /doc.
disable-model-invocation: true
metadata:
  summary: 'Loads `readme-style`, `html-doc`, `html-style`, `explain-doc`, `protocol-doc`, `better-html-doc`, `better-html-style`, `better-explain-doc`, `better-protocol-doc`, `xsuite-style`, `report`, `docs-update`, `git-conventions` (CHANGELOG), `comments`, `cpp-comments`.'
---

# Documentation router

**Request given w/ `/doc`:** $ARGUMENTS

Load skills w/ Skill tool (never other routers: manual-only), then write. Request = text given w/ `/doc` (or latest request; if none -> inspect `README.md`, `CHANGELOG.md`, `docs/` & propose what's missing/outdated).

## Context
- Existing docs: `README.md`, `CHANGELOG.md`, `docs/*.html`, wiki (`<repo>.wiki`), `Doxyfile`.
- Changes since docs written: `\git log --oneline -- . ':!docs' | head`, version in `CMakeLists.txt`.
- Audience: users (non-technical) | devs.

## Skills
|Situation|Skills |
|README, Markdown guide|`readme-style` |
|GitHub wiki (`<repo>.wiki`: Home, sidebar, section pages)|`wiki-style` (+ `readme-style` for Markdown rules, `libutils` for libutils based project) |
|HTML documentation, `docs/` site, GitHub Pages, project graph|`html-doc` (+ `readme-style` for README link) |
|documentation site with search, several pages / sections, EN / FR, "like the xcluster docs", "better" docs|`better-html-doc` (+ `better-html-style`; explanations in it: `better-explain-doc`, protocol pages: `better-protocol-doc`) |
|explain how something works (concept, algorithm, protocol, math) with diagrams / animations / interactive examples, simple + technical|`explain-doc` (+ `html-style`) |
|specify / document protocol, wire or message format, handshake, commands of client / server, storage format (reference of frames, codes and commands)|`protocol-doc` (it asks output: Markdown, PDF via `report`, HTML sections via `html-doc`) |
|any other HTML page, palette / color / font / theme to define|`html-style` (`better-html-style` for xcluster docs look with search) |
|look of xsuite (green and black, its apps) for any target: web, Qt 6, terminal, tokens|`xsuite-style` |
|CHANGELOG, release notes, PR description|`git-conventions` |
|comments / documentation inside code (any language), file headers|`comments` (+ `cpp-comments` for C++, `python-comments` for Python) |
|result / report / study delivered as PDF|`report` |
|doc of libutils based project|also `libutils` (exact APIs) |
|update all docs after changes / new version (README, CHANGELOG, HTML site, gh-pages, wiki, packages / manifests, install scripts, help texts)|`docs-update` (it loads others by surface: `readme-style`, `wiki-style`, `html-doc`, `git-conventions`) |
|full documentation pass|`docs-update` |

## Always
- Docs audit/summary delivered via `report` (format asked once, English, `audit/` at repo root).
- Check every name/command/API vs code before writing; mark planned vs implemented.
- Start answer w/ 1 line listing loaded skills.
