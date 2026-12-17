---
name: legal
description: Router for legal matters of user's projects - licenses (choose, compare, add, replace, check dep compatibility), dep licenses, & legal compliance of project/website (GDPR / RGPD, cookies, legal notice, terms, accessibility, language, mandatory mentions, AI Act, CRA...) - its check & setup. Invoke manually w/ /legal.
disable-model-invocation: true
metadata:
  summary: 'Loads `license`, `audit-deps`, `legal-check`, `legal-setup`.'
---

# Legal router

**Request via `/legal`:** $ARGUMENTS

Load skills w/ Skill tool (never other routers: manual-only), then do task. No request -> inspect project (`LICENSE*`, `COPYING`, `NOTICE`, README license section, CPack / package manifests `license` fields, deps) & report its legal state, change nothing.

## Skills
|Situation|Skills|
|choose/add/change/compare license, LICENSE file, "which license for...", relicensing|`license`|
|dep licenses: what to credit, restrictive/paid/unknown ones, THIRD_PARTY_NOTICES|`audit-deps` (+ `license` for compat w/ project license)|
|known vulns / compromised versions of deps|`audit-deps` (vulns part)|
|project/site legal? GDPR / RGPD, cookies, mentions légales, CGU / CGV, RGAA / accessibility, privacy, right to erasure, AI Act, CRA, mandatory mentions, licenses & credits|`legal-check` (global or web scope; uses `license` / `audit-deps`)|
|make compliant: privacy policy, legal notice, cookie banner, terms, accessibility statement, data export/deletion, retention, records, credits|`legal-setup` (after `legal-check`, or its inventory first)|
|other legal (CLA, trademarks, contract)|no skill: general info only, lawyer for anything binding|

## Always
- Reports (legal state, deps, comparisons) delivered via `report` (format asked once, English, `audit/` at repo root).
- Not legal advice: say once when answer has consequences (relicensing, commercial use).
- Never replace LICENSE or legal text w/o user's explicit confirmation.
- Start answer w/ 1 line listing loaded skills.
