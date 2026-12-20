---
name: license
description: Choose, add, change, compare or check a project's license - matches user needs (commercial use, copyleft, patents, attribution, SaaS, no-sale...) vs known SPDX licenses w/ comparison matrix, proposes closest existing one, discusses the 2-3 differing points before any custom text, fetches official text (never from memory), identifies current LICENSE & asks before replacing it, updates README/CPack/package files, checks dependencies' licenses. Use whenever user asks about a license, a LICENSE/COPYING file, licensing terms or license compatibility: "add a license", "which license", "ajoute une licence", "quelle licence choisir", "change la license".
metadata:
  summary: 'Finds the license matching the needs (comparison matrix), negotiates the close ones, fetches the official text, replaces the current LICENSE only after confirmation, checks dependencies compatibility.'
---

# License

Not legal advice: say once in answer when choice has consequences (custom terms, commercial restrictions, relicensing, incompatible deps) & recommend lawyer for anything custom.
`SKILL_DIR` = dir of this file. Matrix: `reference/matrix.md` (read before proposing anything).

## 1. Current state
```bash
\python3 SKILL_DIR/scripts/license.py identify <LICENSE|COPYING|LICENSE.md>   # SPDX id + similarity + copyright notice
```
Also check where license declared: README (badge, `## License`), `CMakeLists.txt` (`CPACK_RPM_PACKAGE_LICENSE`, `CPACK_RESOURCE_FILE_LICENSE`, `install(FILES LICENSE ...)`), `package.json`, `pyproject.toml`, `Cargo.toml`, `debian/copyright`, `SPDX-License-Identifier:` headers in sources.
Deps: CMake `find_package`/`pkg_check_modules`/`FetchContent`, vendored folders, package manifests (their LICENSE files when present locally).

## 2. Needs
From request, then 1 call of questions popup (`interactive-questions`, French) for what's still unknown, among: commercial use by others, must modifications/derived works stay open (none / modified files / library / whole work / also SaaS), patent grant, attribution required, forbid selling or hosting, closed-source linking allowed, docs/assets (CC) vs code, compat w/ given dep or ecosystem. User's own projects use `MIT` (`Copyright (c) <year> TsukiNi`): good default when nothing required.

## 3. Match (matrix)
- **Exact match** -> propose it + 1-2 alternatives & why (1 line each).
- **Close match** (existing license differs on 2-3 points) -> show table "besoin / licence proposée / écart", then questions popup: accept existing license as is (Recommandé), pick another close one, or only if points really not negotiable, an addition. **Never** go straight to custom license.
- **Not negotiable** -> prefer, in order: another known license (incl. source-available: `BUSL-1.1`, `Elastic-2.0`, `PolyForm-*`), known license + official exception/clause (`license.py exception <ID>`, Commons Clause), dual licensing. Text from scratch = very last resort: warn clearly (unknown license = legal risk, not OSI/FSF approved, incompatible w/ most ecosystems, packagers & companies will avoid it, have lawyer review) & keep short, as additional terms on top of known base.
- Source-available licenses **not open source**: say so when proposing them.
- Check deps vs chosen license (matrix "Compatibility"); report blocking ones (ex: GPL dep in MIT project, Apache-2.0 w/ GPL-2.0-only).

## 4. Write it
```bash
\python3 SKILL_DIR/scripts/license.py info <SPDX-ID>                             # permissions / conditions / limitations
\python3 SKILL_DIR/scripts/license.py fetch <SPDX-ID> --holder "<name>" [--year YYYY] --out LICENSE [--force]
```
- Texts only from choosealicense.com / SPDX list (cached in `~/.cache/license-skill`); fills `[year]`, `[fullname]`, `<year>`, `<copyright holders>`; holder = existing notice, else `\git config user.name`, else ask.
- **Existing LICENSE**: show its identification & ask (questions popup) before replacing, w/ option to keep backup (`LICENSE.old`); `--force` only after confirmation. Relicensing code w/ other contributors needs their agreement: say so.
- Licenses w/ params: `BUSL-1.1` (Licensor, Licensed Work, Additional Use Grant, Change Date, Change License), `Apache-2.0` (`NOTICE` file when redistributing), GPL/LGPL/AGPL (copyright notice in README / file headers, LICENSE file = plain text; `-or-later` vs `-only` = notice choice, same text).
- Exceptions / clauses go in same LICENSE after base text (or `LICENSE.exception`), w/ sentence saying so.

## 5. Update the references
README (`readme-style`: badge `![License](https://img.shields.io/github/license/<owner>/<repo>)`, `## License` section naming SPDX id), `CPACK_RPM_PACKAGE_LICENSE "<SPDX>"`, manifests `license` fields, `SPDX-License-Identifier` headers when project already uses them. Report: chosen license (SPDX), why, files changed, open points.

Analysis delivered as summary (license comparison, deps compat, project state) -> via `report` (ask `report` output format (`Markdown + PDF` recommended, PDF only, Markdown only), English, `audit/` at repo root); simple LICENSE change -> just reported in chat.
