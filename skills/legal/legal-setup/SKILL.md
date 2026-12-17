---
name: legal-setup
description: Set up legal compliance of project or website (global or web scope) - writes docs from real data flows (privacy policy, mentions légales, terms CGU / CGV, cookie policy, accessibility statement, records of processing, retention policy, rights & breach procedures, credits, security.txt) after asking every fact it can't know (identity, host, DPO, countries, languages - never invented), & implements code (CNIL-compliant consent banner, data export & real erasure, purge jobs, form notices, unsubscribe, AI disclosure, accessibility fixes, footer links). Use whenever user wants project / site made legal or compliant ("make my site legal", "rends le site legal", "met le site en conformite", "fais les mentions legales"), privacy policy, mentions légales, CGU / CGV, cookie banner, RGPD / GDPR setup, data deletion, accessibility statement, or fixes of a legal-check.
metadata:
  summary: 'Makes it compliant: writes the documents from the real data flows (privacy policy, mentions légales, cookie policy, CGU / CGV, accessibility statement, records of processing, retention, rights and breach procedures, credits, security.txt) after asking every fact it cannot know (never invented), and implements the code (consent banner blocking trackers until consent, refuse = accept, export and real erasure, purge jobs, form notices, unsubscribe, AI disclosure, accessibility fixes, footer links).'
---

# Legal setup (make it compliant)

Turn obligations into **docs & code** for this project. Checklist = `legal-check`'s (`../legal-check/references/global.md`, `web.md`, `sources.md`): read first. Not legal advice: binding texts (terms, DPAs, sensitive processing) = drafts to have lawyer-reviewed, said once.

**Request given w/ skill:** text after `/legal-setup` if any (what to set up, a legal-check report).

## 1. Start from the facts
- Recent `legal-check` report: take its findings (fixes to do). None: run its inventory steps (§2 of `legal-check`) first - docs describe real data flows, never generic template.
- Ask what only user knows (skill `interactive-questions`, in rounds or categories): scope (global / web / both); publisher identity (company name, legal form, address, RCS / SIREN, VAT, share capital, publication director, contact email / phone) or individual; host (name, address, phone); DPO / privacy contact; countries & **languages** of docs (users' language: French for French site); B2C / B2B; what's sold; mediator; retention wishes; analytics / marketing tools kept or dropped.
- **Never invent** identity, number, host, mediator or retention period: `{{PLACEHOLDER}}` stays, listed at end. Confirm before overwriting existing legal text (show diff).

## 2. Documents (templates in `templates/`, filled and adapted, written in the language chosen)
|Document|When|Template|
|Privacy policy (art. 13-14)|personal data|`privacy-policy.md`|
|Legal notice / mentions légales (LCEN art. 6-III)|website|`legal-notice.md`|
|Cookie policy + tracker list|site w/ any tracker|`cookie-policy.md`|
|Terms of use (CGU) / of sale (CGV)|accounts, user content / selling|`terms.md`|
|Accessibility statement (RGAA / EAA)|public sector, > €250 M, EAA services|`accessibility-statement.md`|
|Records of processing (art. 30)|personal data (always recommended)|`records-of-processing.md`|
|Retention policy + purge schedule|personal data|`retention-policy.md`|
|Data subject requests procedure (art. 12-22)|personal data|`rights-procedure.md`|
|Breach procedure + register (art. 33-34)|personal data|`breach-procedure.md`|
|Processors / sub-processors list + DPA checklist (art. 28)|any external service|in `records-of-processing.md`|
|security.txt (RFC 9116) / SECURITY.md (CRA vulnerability handling)|site / product|`security.txt`|
|Credits / open-source licenses (THIRD_PARTY_NOTICES, NOTICE contents, fonts, icons, images, maps)|anything distributed|`audit-deps` output|
|Project's LICENSE, SPDX ids, copyright headers|always|`license`|
Placed where project keeps them (site pages / routes, `docs/legal/`, `legal/`), linked from footer / app menu / README; each page dated w/ version, old versions kept (terms).

## 3. Code (the stack of the project, its style skills)
- **Consent banner**: nothing non-essential runs before consent (scripts blocked: `type="text/plain"` + loaded on consent, or consent-mode loader); Accept all / **Refuse all** / Customize on first layer, same weight; purposes granular; choice stored ≤ 6 months then re-asked; proof logged (time, version, choices); "Cookies" link everywhere to change it; embeds behind click-to-load; fonts self-hosted. Prefer maintained open-source CMP (tarteaucitron, Klaro, Orejime) configured for this, or small own one when few trackers.
- **Audience measurement** w/o consent only in CNIL exempt config (first-party, IP truncated, 13 months / 25 months, opt-out offered) - else behind banner.
- **Rights**: data export (JSON / CSV, art. 20) & **deletion** (art. 17) from account & by request: cascade to every table, file, cache, index, processor (their deletion APIs), mailing list; backups' expiry documented; confirmation step; request log (w/o deleted data).
- **Retention**: purge / anonymisation jobs per data category (cron, scheduled task), log rotation, IP truncation.
- **Forms**: short notice under each (who, why, basis, link), only needed fields, no pre-ticked opt-in, double opt-in for newsletters, unsubscribe link & `List-Unsubscribe` in marketing emails.
- **Security basics** (art. 32): password hashing (argon2 / bcrypt), HTTPS + HSTS, secure cookies, CSP, secrets out of repo, rate limiting, admin 2FA.
- **AI** (AI Act art. 50, from 2 Aug 2026): visible "you are talking to an AI" for chatbots, AI-generated content labelled (+ machine-readable marking when generating media).
- **Accessibility**: fixes found (labels, alts, contrast, focus, keyboard, headings, lang), axe / pa11y check in CI when one exists (`ci-cd`), statement linked from footer.
- **E-commerce**: withdrawal info + form, "order with obligation to pay" button, ODR link removed, mediator shown, easy subscription termination.
- **Credits**: "About / Open-source licenses" screen or page generated from deps (license comments kept in bundles), NOTICE contents of Apache-2.0 parts, attributions (CC-BY, OpenStreetMap...), AGPL / GPL source offer when required.
- **Language & mandatory mentions** (`global.md` §15): docs & consumer info in market language (French in France), `lang` on pages & passages, prices w/ taxes, ads marked, product safety info on product listings.
- **Footer / menu**: Legal notice · Privacy · Cookies (manage) · Terms · Accessibility · Credits, on every page.

## 4. Check and hand over
- Run project's tests / build; for site, reload w/ empty profile: no tracker before consent, refuse works, links work, pages render on phone.
- Recap: what was written / changed (paths), placeholders still to fill, what needs lawyer / DPO review (terms, DPAs, DPIA), dates to watch (`sources.md` ⏱), next re-check (`legal-check`) recommended in 6-12 months.
- Commits: user's git rules & `git-conventions` (nothing committed unless asked / allowed).
