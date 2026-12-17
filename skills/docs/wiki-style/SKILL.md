---
name: wiki-style
description: Tsukini's style for GitHub wiki of a project (from libutils wiki) - wiki = own git repo (REPO.wiki.git, flat folder of Page-Name.md files, no H1 title, links w/o .md), Home w/ version stamp / wiki pages table / dependencies / badges, _Sidebar w/ Getting started / Sections / Miscellaneous groups, _Footer, guide pages (Installing, Usage, Workflow), overview page of every section & one page per section / class w/ opening callout (section, namespace, headers), Table of Contents, tables of members, Example & Errors - w/ templates & checker (check_wiki.py). Use whenever creating, completing, updating or reviewing wiki of one of user's repos, or page meant for GitHub wiki: "update the wiki", "write the wiki page", "mets a jour le wiki", "fais le wiki", "page de wiki" (README -> readme-style, HTML docs -> html-doc).
metadata:
  summary: 'GitHub wiki of a project, from the libutils wiki: the `<repo>.wiki.git` repository, `Home` (version stamp, pages, dependencies), `_Sidebar` / `_Footer`, guide pages, the `Sections` / `Tools-Preview` overviews and one page per section (opening callout, Table of Contents, tables of members, Example, Errors); templates and `scripts/check_wiki.py` (links, anchors, sidebar coverage, code fences, tables).'
---

# Wiki style (GitHub wiki)

`SKILL_DIR` = dir of this file. English (unless asked otherwise), direct, technical, no emoji. Same Markdown rules as `readme-style` (callouts, tables, bash / cpp blocks, backticks); this skill adds wiki layout. Reference = libutils wiki (https://github.com/TsukiNi22/libutils/wiki): read a page of it when unsure. libutils based project -> use `libutils` skill for exact names, never write API from memory.

## 1. The wiki repository
- Wiki = **another git repo**: `https://github.com/<owner>/<repo>.wiki.git` (clone next to project or in temp folder, never inside project). One flat folder of `.md` files, no sub-folders.
- File = page: `Page-Name.md` (title spaces -> `-`), `Exception-(usage).md` for "Exception (usage)", `Workflow-(CI‐CD).md` for "Workflow (CI/CD)" (GitHub writes `/` as hyphen `‐` U+2010).
- Special pages: `Home.md` (landing), `_Sidebar.md`, `_Footer.md`. Wiki must be enabled & have first page created from GitHub UI before `.wiki.git` repo exists.
- **No `# Title` at top**: GitHub shows file name as title. Page starts w/ callout (section pages) or `## Table of Contents` (guide pages).
- Links: `[Text](Page-Name)` (no `.md`, no path), `[Text](Page-Name#anchor)`, same page `[Text](#anchor)`; anchor = heading lowercase, punctuation removed, spaces -> `-` (`## Throw & catch` -> `#throw--catch`). Links to code: full URL (`https://github.com/<owner>/<repo>/blob/main/...`).
- Little text, as in `readme-style` (*Little text*): one idea per short sentence, table cells of few words, nothing said twice; check pages w/ `\python3 <readme-style>/scripts/check_text.py --sub *.md`.
- Commit in wiki repo w/ `git-conventions` (`docs(wiki): ...`); push publishes wiki: only when asked.

## 2. Pages
|Page|Role|Template|
|`Home`|landing: version stamp, what it is, doc link, pages table, dependencies, badges|`templates/Home.md`|
|`_Sidebar`|navigation on every page|`templates/_Sidebar.md`|
|`_Footer`|one line of links + license|`templates/_Footer.md`|
|`Installing`, `Usage`|guides (packages, quick setups, CMake / include), sub-pages of `Usage` = `Xxx-(usage)`|`templates/Guide.md`|
|`Sections`|overview of every section: define, namespace, content, then conventions common to all|`templates/Sections.md`|
|`Tools-Preview`|every class / tool of project at a glance, by section, each linking to its page|`templates/Tools-Preview.md`|
|one per section / class|reference of that section|`templates/Section.md`|
|`Workflow-(CI‐CD)`|workflows, pre-release, release, publication, notifications (`ci-cd` skill for content)|`templates/Workflow.md`|

### Home
1. `> [!WARNING]` **version stamp**: `This documentation is only up to date as of \`DD/MM/YYYY\`, using files from version \`vX.Y.Z\` [hash](commit url).` Always updated when wiki is (version from project, `\git rev-parse --short HEAD` of project).
2. `> [!NOTE]` what project is (language, build, distribution); `> [!TIP]` HTML docs if any.
3. `## Wiki Pages`: table `| Page | Content |` of top-level pages (Installing, Usage, Tools Preview, Sections, Workflow).
4. `## Dependencies`: `> [!CAUTION]` license disclaimer + table `| Name + Link | License | Status | Last Update |`.
5. `---` then shields badges (License, Status, Language).

### _Sidebar
3 groups as `# ` headings: `# Getting started` (Installing, Usage + numbered sub-pages), `# Sections/Tools` (`### [Overview](Sections)`, then `### Group` headings w/ one bullet per page, sub-pages as numbered list under parent), `# Miscellaneous` (Workflow). Top-level page = `- ### [Page](Page)` in Getting started & `- [Page](Page)` in sections; **every wiki page is in sidebar**. Ends w/ license badge.

### _Footer
`[Home](Home) · [Installing](Installing) · ...` (top-level pages), blank line, license sentence w/ link to `LICENSE` file (& other licenses of repo).

### Section page (the main kind)
````markdown
> [!NOTE]
> Section `_Name` (group `_Group`) · Namespace `ns::name` · Headers `path/to/headers/`

One or two sentences: what it does, the main idea, the limits.

## Table of Contents
 - [Part](#part)
 - [Example](#example)

## Part
| Name | Header | Description |     <- classes
| Method | Description |            <- methods / functions
| Flag | Effect |  |  | Macro | Usage |  |  | Code | Message |
...
## Example
```cpp
#define _Name
#include <utils/utils.hpp>
...
```
## Errors
````
- Opening callout: always `Section \`_X\` (group|from|in \`_Y\`) · Namespace \`...\` · Header(s) \`...\``; a sub-section says `from` / `in` its parent (`Section \`_Vector\` (from \`_CustomType\`)`).
- Table for every list of attributes, one row per item, **code in backticks** (types, methods w/ args `spawn(std::size_t n, args...)`, flags, macros, error codes), description = short sentence w/o final period; `->` for results (`Vector2<int> + Vector2<double>` -> `Vector2<double>`).
- Callouts in page: `> [!NOTE]` detail, `> [!IMPORTANT]` required behaviour (ex: `FatalException` aborts), `> [!WARNING]` pitfall, `> [!TIP]` shortcut; one idea each.
- `## Example`: short complete block (section `#define`, include, few commented lines); comments aligned right of code. Real code, tested or copied from project tests, never invented.
- `## Errors` (last): table `| Code | Raised when |` of section exceptions, or link to codes page.
- Table of Contents lists page `##` in order; page w/ single `##` can skip it.

### Guide pages
`## Table of Contents` first, then `## ` sections: `Packages` (`> [!NOTE]` about `-pre` packages + `| File Name | Content |`), `Quick Setup - 1 (all)` (`> Setup into \`/usr/local\``, clone + build blocks), `Quick Setup - 2 (Limited)` (`> Setup into \`/usr\``, `> [!WARNING]` restrictions, numbered steps, `wget -qO-` then `or with \`curl\`:`), `Manual Setup`. `Usage`: `## CMake` (`find_package` + table build type -> library -> package), `## Include`, `## Pages` (sub-pages table).

### Overview pages
`Sections`: `## Table of Contents`, one `## Group` per group w/ `> \`_Group\`` then table `| Section | Define | Namespace | Content |`, then `## Errors & conventions` (bullets valid for all sections). `Tools-Preview`: one `## Section` per section (alphabetical), `| Name | Description |` w/ each item linking to `Page#anchor`.

## 3. Workflow
1. Inspect: project (version, sections / modules, headers, tests, CI) & existing wiki (clone, `ls`, read `_Sidebar.md` & `Home.md`). Decide pages to create / update; ask user only when scope unclear.
2. Write each page from its template (`templates/`, placeholders `{{NAME}}`), reading headers / sources to fill tables; keep sidebar & overview pages order consistent w/ code layout.
3. Update `Home` (version stamp, table), `_Sidebar`, `_Footer`, `Sections`, `Tools-Preview` for every page added / removed.
4. Check: `\python3 SKILL_DIR/scripts/check_wiki.py <wiki-folder>` (links, anchors, sidebar coverage, code fences, tables, emoji, callouts, H1; `--strict` -> warnings fail). Fix everything reported.
5. Report pages created / changed; commit in wiki repo only when asked (`docs(wiki): ...`), push only when asked.
- Page rename = file, sidebar, footer & every link to it (checker finds broken ones).
