---
name: doc
description: Router for documentation tasks of the user - README and Markdown docs, GitHub wiki, CHANGELOG / release notes, HTML documentation (user guide, technical doc, project graph), explanation pages (simple + technical), protocol / wire format docs, HTML style, reports, code comments - loads readme-style, wiki-style, html-doc, better-html-doc, explain-doc, better-explain-doc, protocol-doc, better-protocol-doc, html-style, better-html-style, report, docs-update, git-conventions or cpp-comments depending on what is documented. Invoke manually with /doc.
disable-model-invocation: true
metadata:
  summary: 'Loads `readme-style`, `html-doc`, `html-style`, `explain-doc`, `protocol-doc`, `better-html-doc`, `better-html-style`, `better-explain-doc`, `better-protocol-doc`, `xsuite-style`, `report`, `docs-update`, `git-conventions` (CHANGELOG), `comments`, `cpp-comments`.'
---

# Documentation router

**Request given with `/doc`:** $ARGUMENTS

Load the skills with the Skill tool (never the other routers: they are manual-only), then write. The request is the text given with `/doc` (or the latest
request; if none, inspect `README.md`, `CHANGELOG.md`, `docs/` and propose what is missing or outdated).

## Context
- Existing docs: `README.md`, `CHANGELOG.md`, `docs/*.html`, wiki (`<repo>.wiki`), `Doxyfile`.
- What changed since the docs were written: `\git log --oneline -- . ':!docs' | head`, version in `CMakeLists.txt`.
- Audience: users (non-technical) or developers.

## Skills
| Situation | Skills |
|---|---|
| README, Markdown guide | `readme-style` |
| GitHub wiki (`<repo>.wiki`: Home, sidebar, section pages) | `wiki-style` (+ `readme-style` for the Markdown rules, `libutils` for a libutils based project) |
| HTML documentation, `docs/` site, GitHub Pages, project graph | `html-doc` (+ `readme-style` for the README link) |
| a documentation **site** with search, several pages / sections, EN / FR, "like the xcluster docs", "better" docs | `better-html-doc` (+ `better-html-style`; explanations in it: `better-explain-doc`, protocol pages: `better-protocol-doc`) |
| explain how something works (concept, algorithm, protocol, math) with diagrams / animations / interactive examples, simple + technical | `explain-doc` (+ `html-style`) |
| specify / document a protocol, a wire or message format, a handshake, the commands of a client / server, a storage format (the reference of the frames, codes and commands) | `protocol-doc` (it asks the output: Markdown, PDF via `report`, HTML sections via `html-doc`) |
| any other HTML page, a palette / color / font / theme to define | `html-style` (`better-html-style` for the xcluster docs look with search) |
| the look of xsuite (green and black, its apps) for any target: web, Qt 6, terminal, tokens | `xsuite-style` |
| CHANGELOG, release notes, PR description | `git-conventions` |
| comments / documentation inside the code (any language), file headers | `comments` (+ `cpp-comments` for C++, `python-comments` for Python) |
| a result / report / study delivered as PDF | `report` |
| doc of a libutils based project | also `libutils` (exact APIs) |
| update **all** the docs after changes / a new version (README, CHANGELOG, HTML site, gh-pages, wiki, packages / manifests, install scripts, help texts) | `docs-update` (it loads the others by surface: `readme-style`, `wiki-style`, `html-doc`, `git-conventions`) |
| full documentation pass | `docs-update` |

## Always
- An audit / summary of the docs is delivered through `report` (format asked once, English, `audit/` at the repository root).
- Check every name/command/API against the code before writing it; mark planned vs implemented.
- Start the answer with one line listing the loaded skills.
