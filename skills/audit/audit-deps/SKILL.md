---
name: audit-deps
description: Check project deps (direct+transitive - CMake pkgs, pkg-config, FetchContent, submodules, vendored code, prebuilt binaries, includes, pip/npm/cargo) for licenses - what must be credited, copyleft constraints, non-commercial / source-available / paid / proprietary terms, deps w/o license or of unknown origin - generate third-party notices, check known vulns / compromised versions; result = PDF report. Use whenever user asks what deps allow, what to credit, if a dep is legal / paid / restrictive, a THIRD_PARTY_NOTICES file or a dep security check: "check the deps licenses", "what must I credit", "verifie les licences des dependances", "qu'est-ce que je dois crediter", "les deps sont payantes ?", "audit des deps".
metadata:
  summary: 'Dependencies (direct + transitive): licenses to credit, copyleft / non-commercial / paid / unknown ones, THIRD_PARTY_NOTICES generation, and known vulnerabilities / compromised versions (OSV, dnf, GitHub advisories), as a PDF report.'
---

# Dependencies: licenses, obligations, vulnerabilities

`SKILL_DIR` = dir of this file. Never remove/replace a dep yourself: report + propose.
Not legal advice: say once in report.

## 1. Inventory + licenses
```bash
\python3 SKILL_DIR/scripts/deps.py <root> --transitive --json /tmp/deps.json --md /tmp/deps.md
```
- Finds deps (CMake `find_package` / `pkg_check_modules` / `FetchContent` / `ExternalProject`, `.gitmodules`, vendored dirs `third_party/ vendor/ external/ libs/ cmake/libs/`, prebuilt `.a/.so`, non-std `#include <...>`, `requirements*.txt`, `package.json` + lock, `Cargo.toml` + lock) & resolves each -> owning system pkg (`\rpm -qf` / `dpkg -S`) for version + license, or reads its `LICENSE` file.
- `--transitive`: lib pkgs required by system ones (2 levels) + lockfile entries; transitive dep inherits parent scope (`test` when only used by tests).
- Category & obligation per dep:

|Category|Means for project|
|`public-domain`|nothing required|
|`permissive`|credit: copyright + license text w/ distributed product|
|`permissive-notice`|credit + `NOTICE` (Apache-2.0), state changes|
|`weak-copyleft`|lib changes stay open; LGPL: allow relinking (dynamic linking, or provide objects when static)|
|`strong-copyleft`|distributed product must be GPL-compatible & ship sources|
|`network-copyleft`|AGPL: sources also owed to network users (SaaS)|
|`non-commercial`|**no commercial use**|
|`source-available`|not open source (BUSL, SSPL, Elastic, Commons Clause...): production / SaaS / competition limits|
|`proprietary`|paid / EULA / redistribution limits: read terms|
|`unknown`|**no license found = all rights reserved**: not usable until clarified|
|`system-runtime`|glibc / libgcc / libstdc++: runtime exceptions, nothing to do|

## 2. Review (the script is a first pass)
- Check by hand every `unknown`, `proprietary`, `source-available`, `non-commercial`, copyleft entry: upstream repo license file (`\gh api repos/<o>/<r>/license`), pkg metadata, source headers.
- Compound exprs (`A AND B`, `A OR B`): `AND` = all apply, `OR` = choose one (prefer most permissive).
- Linking matters: static (user's libs are `.a`) vs dynamic for LGPL; headers-only = code in binary. Test-only deps not distributed.
- Compat w/ project license (`license` skill, its compat table): e.g. GPL dep in distributed MIT product = conflict.
- "Illegal" / risky: no license, unclear origin (copied code, prebuilt binary w/o source/license), cracked/pirated components, assets (fonts, images, models) w/o rights, export-controlled crypto when relevant, paid SDKs used w/o license (CUDA/NVIDIA EULA, Qt commercial, FMOD...).

## 3. Credits
`\python3 SKILL_DIR/scripts/deps.py <root> --notices THIRD_PARTY_NOTICES.md` writes attributions (name, version, license, home, license texts from `/usr/share/licenses`) -> review & ship w/ product (+ mention in README, `readme-style`). Only on request: creates file in project.

## 4. Vulnerabilities (also used by the audits)
```bash
\python3 SKILL_DIR/scripts/vulns.py <root> --json /tmp/vulns.json --md /tmp/vulns.md [--recent-days 90]
```
OSV (PyPI / npm / crates.io / pinned git commits, malicious pkgs `MAL-*` incl.), pending Fedora security advisories of installed pkgs (`\dnf updateinfo`), GitHub security advisories of upstream repos vs installed version (`gh`). Advisories published in last 90 days flagged **recent**. Per finding: affected version, fixed version, project usage (vulnerable feature used? grep it), action (update pkg, bump requirement, pin/replace). Debian/Ubuntu: also `debsecan` if installed.

## 5. Report
Via `report` skill: ask `report` output format (`Markdown + PDF` recommended, PDF only, Markdown only), location `audit/` at repo root (or current dir outside repo), never `docs/` unless asked (`audit/<YYYY-MM-DD>-dependencies.{md,pdf}`), English unless asked. Sections: **Summary** (counts per category, blocking points first), **Method** (commit, tools, date, limits), **Licenses** (table per dep: version, license, category, scope, obligation), **Obligations** (what to credit & where), **Blocking / to clarify**, **Vulnerabilities** (table by severity, recent first, fixed version, action), **Sources**. Then give path(s).
