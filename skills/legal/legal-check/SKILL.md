---
name: legal-check
description: Deep legal compliance check of project or website, global (any project handling data) or web scope - GDPR / RGPD (bases, consent, notices, rights, records, DPAs, DPIA, retention, security, breaches, transfers), cookies (ePrivacy, CNIL), legal notice (LCEN), terms (CGU / CGV), consumer law, marketing emails, accessibility (RGAA, EAA), language (loi Toubon), licenses & credits of every dependency / font / asset / model, mandatory mentions, DSA, AI Act, CRA, NIS2, Data Act, UK / Swiss / US laws - each finding w/ its article, evidence in project & fix, dates checked on primary texts, delivered as report. Use whenever user asks if project / site is legal or compliant ("is it legal", "compliance audit", "est-ce légal", "c'est legal ?", "audit légal", "conformite"), a RGPD / GDPR / cookies / CGU / mentions légales / RGAA / privacy / AI Act / licenses check.
metadata:
  summary: 'Deep legal compliance check, global (any project handling data) or web (a site / web app, on top): GDPR (bases, consent, notices, rights incl. erasure, records, DPAs, DPIA, retention, security, breaches, transfers), cookies (ePrivacy / CNIL), legal notice (LCEN), terms, consumer law, accessibility (RGAA, EAA), language (loi Toubon), licenses and credits of every dependency / font / asset, mandatory mentions, DSA, AI Act, CRA, NIS2, Data Act, UK / Swiss / US laws; each finding with its article, the evidence in the project and the fix; dates checked on the primary texts; a report.'
---

# Legal check (compliance audit)

Find **everything legal that can cause a problem** in project, prove it from project itself, say how to fix. Read only: nothing changed (fixes: `legal-setup`). Not legal advice: said once in report; anything binding (contract, sanction risk, sensitive processing) flagged "to verify with a lawyer / DPO".

**Request given w/ skill:** text after `/legal-check` if any (scope, project, site URL).

## 1. Scope (skill `interactive-questions`, one round, only what the project does not tell)
- **Scope**: global (any project handling data: `references/global.md`) · **web** (site / web app: `global.md` + `references/web.md`) · both. Project w/ web front: both, recommended.
- Facts checklist needs & code can't give: users' countries (EU / France, UK, Switzerland, US states, others), B2C or B2B, organisation (company / individual / public body, size: micro, < 250 staff, turnover > €250 M), role (controller / processor), sector (health, finance, minors, public, AI), live URL to test.
- Unknown answers -> `to verify` items, never guesses.

## 2. Inventory (read the project, the live site when given)
- **Personal data**: models / schemas / migrations, forms, API payloads, logs, analytics events, uploaded files, emails, backups, caches, search indexes, AI prompts. Table: data · where stored · why · who receives · kept how long.
- **Third parties / recipients**: every SDK, script, API key, env var, infra file (docker-compose, Terraform, CI secrets), DNS / CDN, email provider, payment, error tracking, AI API, fonts, embeds - w/ their country.
- **Web**: load site w/ empty browser profile (or `\curl -I` + HTML when no browser): cookies / storage set before any consent, third-party requests, banner & its buttons, footer links (legal notice, privacy, cookies, terms, accessibility), forms & their notices, HTTPS / headers.
- **Documents present**: privacy policy, legal notice, terms, cookie policy, accessibility statement, records, DPAs, retention policy, breach procedure, security.txt / SECURITY.md, LICENSE / NOTICE.

## 3. Check (every applicable item of the references, none skipped)
- Go through `references/global.md` (+ `web.md` for web scope) **in order**; each item gets status: `ok` · `missing` · `partial` · `n/a` (+ why) · `to verify`.
- Each non-ok item: **legal basis** (article), **evidence** (file:line, URL, cookie name, screenshot / request seen), **risk** (who can sanction, order of fines: GDPR up to 4 % / €20 M, LCEN, DGCCRF, CNIL decisions), **fix** (what to add / change / remove) & its **effort** (S / M / L).
- **Dates & statuses marked ⏱**: check vs `references/sources.md` (EUR-Lex, Légifrance, CNIL, Legislative Observatory...) w/ web search / fetch before writing; blog alone never settles a date; conflicting sources: state both & mark `to verify`. Update `sources.md` when status changed (said in report).
- Licenses of dependencies & content: use `audit-deps` / `license`, include their result.
- Look past checklist: anything else in project a regulator, user or rights holder could object to (dark pattern, misleading claim, scraping, data sold, staff monitoring, sensitive field) -> added.

## 4. Report (skill `report`, format asked: Markdown and / or PDF)
- Summary: scope, laws that apply & why, counts by severity, 5 most urgent fixes.
- Findings table sorted by severity: **blocking** (illegal now: trackers before consent, no legal notice, no lawful basis, data never deleted, plaintext passwords...) · **high** · **medium** · **low** · then `to verify` & `ok`.
- Inventory tables (data, recipients, documents present / missing), `n/a` items w/ reason, sources checked w/ date, "not legal advice" line.
- Saved in `audit/` at repo root (`audit/<YYYY-MM-DD>-legal.md` / `.pdf`, naming of `report`).
- Last: offer `legal-setup` for fixes (via popup: all / blocking ones / a choice / later).
