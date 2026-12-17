# Legal checklist - any project that handles data (software, SaaS, app, API, tool, data pipeline, AI)

Item: **requirement** · *legal basis* · when applies · what to look for in project · usual fix.
Report status: `ok` · `missing` · `partial` · `n/a` (say why) · `to verify` (fact or lawyer needed).
⏱ dates move: check vs primary sources (`sources.md`) each audit.

## 0. Applicability first (decide which blocks apply)
- Any personal data processed (any data re identifiable person: name, email, IP, device id, account id, logs, cookies, location, photos, voice, free text)? → GDPR blocks (§1-§6). *GDPR art. 2-4.*
- Where users/customers? EU/EEA (GDPR art. 3(2): targeting/monitoring EU people, even from outside), UK (UK GDPR + DPA 2018, amended by Data (Use and Access) Act 2025 ⏱), Switzerland (nFADP / nLPD, since 1 Sept 2023), US states (§9), Canada (PIPEDA, Québec Law 25), Brazil (LGPD), others named by user.
- Who decides purposes: **controller** (art. 4(7)) or **processor** for client (art. 4(8), art. 28)? Both common.
- B2C or B2B only? Consumer law (§8) applies to B2C.
- Website / web app? → also `web.md`. AI system/model? → §10. Product w/ digital elements sold in EU (software, firmware, app, library put on market)? → §11 CRA. Critical/important sector? → §12 NIS2.
- Purely household/personal use (GDPR art. 2(2)(c)) or no personal data: say so & skip blocks, w/ reason.

## 1. Principles and lawful basis (GDPR art. 5-11)
- **Lawful basis per purpose** (art. 6(1): consent, contract, legal obligation, vital interest, public task, legitimate interest + its balancing test). Look: every purpose in code (accounts, analytics, emails, logs, AI training, sharing). Fix: purposes/bases table in records (§4) & privacy notice.
- **Consent** when used: freely given, specific, informed, unambiguous, as easy to withdraw as give, proof kept (art. 4(11), 7). No pre-ticked boxes (CJEU Planet49, C-673/17), no consent bundled w/ contract.
- **Children**: info society services offered to child on consent → parental consent <16 (art. 8; member states may lower to 13: **France 15**, loi Informatique et Libertés art. 45). Age gate/verification when service targets/attracts minors.
- **Special categories** (health, biometrics, religion, politics, sexual life, union, genetic, ethnic origin; art. 9) & criminal data (art. 10): forbidden unless art. 9(2) exception; DPIA likely. Look: health fields, face/voice recognition, free-text fields collecting them.
- **Minimisation, purpose limitation, accuracy, storage limitation, integrity** (art. 5(1)): unneeded fields, data kept forever, data reused for other purpose. Fix: drop fields, retention periods (§5), purpose list.

## 2. Transparency and information (art. 12-14)
- **Privacy notice** at collection (art. 13) or within 1 month when collected elsewhere (art. 14): controller identity+contact, DPO contact if any, purposes+bases, legitimate interests, recipients, transfers outside EEA + safeguards, retention periods, rights (§3) + how, right to withdraw consent, right to complain to authority (CNIL in France), whether providing data required & consequences, automated decisions/profiling (art. 22) & their logic. Concise, plain language, easy to reach (art. 12).
- Look: privacy page/screen in app/docs, forms (short notice next to each), emails sent.

## 3. Rights of the people (art. 15-22) - answered within **one month** (art. 12(3), +2 months if complex, told)
- **Access** (art. 15): copy of their data + art. 15(1) info. **Rectification** (art. 16).
- **Erasure / right to be forgotten** (art. 17): delete w/o undue delay when no longer needed, consent withdrawn, objection, unlawful processing...; tell recipients (art. 19); exceptions (legal obligation, claims, archiving). Look: account/data deletion path that really deletes (cascade to related tables, files, caches, search index, third-party processors, analytics, email lists), backups expiry documented, soft-delete never left forever.
- **Restriction** (art. 18), **portability** (art. 20: structured, machine-readable export of what they provided, for consent/contract bases), **objection** (art. 21: always for direct marketing), **automated decisions** (art. 22: human review on request when decisions w/ legal/similar effect).
- Proportionate identity check (art. 12(6)); free; log of requests & answers kept.
- Look: export endpoint/button, delete endpoint/button, admin procedure, working contact address.

## 4. Accountability (art. 24-31)
- **Records of processing activities** (art. 30): purposes, categories of people & data, recipients, transfers, retention, security measures; for controller & (lighter) processor. <250 employees exemption doesn't cover regular processing → in practice keep one.
- **Privacy by design & by default** (art. 25): least data collected by default, privacy-friendly defaults.
- **Processors** (art. 28): written contract (DPA) w/ each processor (host, email, analytics, payment, AI API, error tracking, support desk) w/ art. 28(3) clauses; sub-processors listed. Look: every external service in code/infra (SDKs, API keys, env vars, Terraform, docker-compose) - each = recipient to list.
- **DPO** (art. 37): mandatory for public bodies, large-scale regular monitoring or large-scale special data.
- **DPIA** (art. 35): before high-risk processing (CNIL list: large-scale profiling, biometrics, health, location tracking, vulnerable people, innovative tech e.g. AI on personal data, employee surveillance...).
- **Joint controllers** (art. 26) when purposes decided together (social plugins, shared analytics).
- **EU representative** (art. 27) for non-EU controller targeting EU people.

## 5. Retention
- **Period per data category** (art. 5(1)(e), 13(2)(a)), then deletion or real anonymisation (not pseudonymisation). Look: TTLs, cron/purge jobs, log rotation, DB tables growing forever, old accounts never purged.
- France reference durations (CNIL référentiels, ⏱): prospects 3 years after last contact; customers: contract + legal limitation periods; accounting 10 years (Code de commerce L123-22); host connection logs 1 year (LCEN art. 6 + décret 2021-1362) - only for those who host/give access; cookies 13 months max (`web.md`).

## 6. Security and breaches (art. 32-34)
- **Appropriate security** (art. 32): encryption in transit (TLS) & at rest where relevant, password hashing (bcrypt/scrypt/argon2, never plain/MD5/SHA1), access control, least privilege, secrets out of repo, updates, backups + restore tests, logging access to personal data, pseudonymisation where possible. France: CNIL password recommendation (2022, ⏱) & its security guide. Look: `grep` secrets, hash functions, TLS config, default admin accounts, debug endpoints, CORS, deps w/ CVEs (`audit-deps`).
- **Breaches**: notify authority within **72 h** (art. 33) unless unlikely risk; tell people when high risk (art. 34); breach register kept always (art. 33(5)). Fix: written procedure + who to call.

## 7. Transfers outside the EEA (art. 44-49)
- Each recipient outside EEA (US cloud, AI API, analytics, email, CDN): adequacy decision (e.g. EU-US Data Privacy Framework since 10 July 2023 - only **certified** US companies, ⏱ watch challenges), else SCCs (2021/914) + transfer impact assessment, or art. 49 derogation (narrow). Look: region of each service, its DPA, its DPF entry.

## 8. Consumers, contracts, marketing (B2C, EU / France)
- **Terms** (CGU / CGV): who provides service, what it does, price, duration, termination, liability (unfair terms void: directive 93/13, Code de la consommation L212-1), applicable law; accepted explicitly.
- **Distance selling** (directive 2011/83, Code de la consommation L221-1 s.): pre-contract info (L111-1, L221-5), **14-day withdrawal** (L221-18) & its form, exceptions (digital content started w/ express consent & acknowledgement of losing right, L221-28), order confirmation on durable medium, "order with obligation to pay" button (L221-14).
- **Digital content/services** (directive 2019/770, Code de la consommation L224-25-1 s.): conformity, updates, remedies.
- **Mediation**: consumer mediator named & reachable (L612-1, L616-1). EU ODR platform **closed 20 July 2025** (regulation 2024/3228): its link must be **removed**, not added.
- **Subscriptions**: easy termination ("résiliation en trois clics", L215-1-1, since June 2023), renewal reminders (L215-1).
- **Prices**: total price incl. taxes, reductions shown vs lowest price of last 30 days (L112-1-1 / directive 2019/2161).
- **Dark patterns / unfair practices**: directive 2005/29 (UCPD), DSA art. 25 for platforms.
- **Marketing emails/SMS**: prior opt-in for consumers (ePrivacy art. 13; Code des postes et communications électroniques L34-5), soft opt-in for similar products of existing customers, unsubscribe link in each message; B2B: info + opt-out. Phone canvassing: Bloctel, & in France opt-in regime voted 2025 ⏱.

## 9. Outside the EU (when users are there)
- **UK**: UK GDPR + DPA 2018, amended by Data (Use and Access) Act 2025 (staged commencement ⏱); PECR for cookies & marketing; ICO registration fee for most controllers.
- **Switzerland**: nFADP (in force 1 Sept 2023): info duty, records (unless <250 staff & low risk), breach notification to FDPIC, transfers.
- **US**: no federal law; ~20 state comprehensive laws in force 2026 ⏱ (California CCPA/CPRA w/ its "Do Not Sell or Share" link & Global Privacy Control, Virginia, Colorado, Connecticut, Texas, Oregon...), each w/ own thresholds (some as low as 35,000 consumers, Nebraska/Texas almost none): check each user state. Children: COPPA (<13, verifiable parental consent). Health: HIPAA only for covered entities; Washington My Health My Data Act for consumer health data.
- **Canada**: PIPEDA + Québec Law 25 (privacy officer, PIA, consent, portability). **Brazil**: LGPD (DPO, bases, ANPD).

## 10. AI (Regulation (EU) 2024/1689, AI Act - amended by the Digital Omnibus on AI, in force 27 July 2026 ⏱)
- **Prohibited practices** (art. 5, since 2 Feb 2025): manipulation, social scoring, emotion recognition at work/school, untargeted face scraping, some biometric categorisation & predictive policing.
- **AI literacy** of staff using AI (art. 4, since 2 Feb 2025).
- **Transparency** (art. 50, from **2 Aug 2026**): tell people they interact w/ AI (chatbots), mark AI-generated/manipulated content (machine-readable marking; grace period for marking pushed to 2 Dec 2026 ⏱), disclose deepfakes & AI text published to inform public.
- **General-purpose AI models** (art. 53-55, since 2 Aug 2025): only for providers of model itself.
- **High-risk systems** (Annex III: hiring, credit, education, essential services, law enforcement...): obligations **delayed to 2 Dec 2027** (stand-alone) & **2 Aug 2028** (embedded in regulated products) by Omnibus ⏱.
- Personal data in prompts/training: GDPR applies on top (basis, info, DPIA, transfers to AI provider).

## 11. Products with digital elements (Regulation (EU) 2024/2847, Cyber Resilience Act)
- Applies to software/hardware **made available on EU market** in commercial activity (open source outside any commercial activity out; "open-source stewards" light regime).
- **Reporting** actively exploited vulns & severe incidents to CSIRT/ENISA single platform from **11 Sept 2026** (early warning 24 h, notification 72 h, final report 14 days / 1 month) - date for stewards disputed between sources ⏱.
- **Full requirements from 11 Dec 2027**: secure by design/default, vuln handling, SBOM, security updates for support period, CE marking, technical documentation.
- Look: `SECURITY.md` / security.txt contact, vuln handling process, SBOM, signed releases, update path.

## 12. Cybersecurity of entities (Directive (EU) 2022/2555, NIS2)
- Essential/important entities of listed sectors (energy, transport, health, digital infrastructure, cloud, managed services, digital providers: marketplaces, search engines, social networks...) above size thresholds.
- **France: not transposed yet Oct 2026** ("projet de loi Résilience" still before Assemblée nationale ⏱; Commission referred France to CJEU July 2026). Prepare: risk mgmt, incident reporting, governance.

## 13. Data access and sharing (Regulation (EU) 2023/2854, Data Act - applies since 12 Sept 2025)
- Connected products/related services: users' access to data they generate, sharing w/ third parties on request, design obligations for products placed on market from 12 Sept 2026 ⏱.
- **Cloud / data processing services**: switching & portability (contract terms, exit, egress charges ended by 12 Jan 2027 ⏱), international government access safeguards.

## 14. Licenses, attributions and intellectual property (run `license` and `audit-deps`, include their result)
- **Project's own license**: `LICENSE` file, license in package manifests (CMake / CPack, `package.json`, `pyproject.toml`, `Cargo.toml`), SPDX ids, copyright headers where license requires, year & holder correct. No license = all rights reserved (say so when project meant to be open).
- **Each dependency** (direct & transitive, vendored, static/dynamic, bundled in binary / JS bundle / container image): license compatible w/ project license & its distribution mode, & **what it requires when distributed**:
  - MIT / BSD / ISC / zlib: keep copyright notice & license text w/ binary/bundle ("About" / "Open-source licenses" screen or `THIRD_PARTY_NOTICES` file shipped w/ it).
  - Apache-2.0: license + **NOTICE file** contents (§4(d)), changes marked, no use of their trademarks.
  - GPL-2.0 / 3.0: whole program under GPL when combined/distributed, **source offer** (or source w/ it), license text; GPL-3.0 also installation info for user products ("anti-tivoisation").
  - LGPL: dynamic link or means to relink, notice, modified library's source.
  - **AGPL-3.0**: source offered to **network users** of modified version (SaaS incl.).
  - MPL-2.0 / EPL: file-level copyleft, modified files' source.
  - "Source-available" / non-commercial / BUSL / SSPL / Commons Clause / custom licenses: what's forbidden (commercial use, SaaS, competitors) - often blocking finding for commercial project.
  - No license or unknown origin: not usable → replace or get written permission.
- **Fonts** (OFL: no sale alone, license w/ it; commercial fonts: web/app/desktop license bought), **icons & images** (CC-BY: attribution where shown; CC-BY-SA / ND / NC limits; stock photos' license terms; screenshots of others' products), **sounds, videos, texts** quoted (short quotation right, source named).
- **Datasets & AI models**: their license (ODbL share-alike, CC-BY, CC-BY-NC, "research only"), model licenses & acceptable use policies (Llama, Gemma, Mistral, OpenRAIL...), terms of AI API used for outputs; scraped data (sites' terms, text & data mining opt-out of DSM directive art. 4).
- **Mandatory credits** shown in product: "About / Licenses / Credits" page/screen listing every third-party component, its license & copyright (generated: `audit-deps` THIRD_PARTY_NOTICES), map/tile providers' attribution (OpenStreetMap "© OpenStreetMap contributors", Mapbox, Google), APIs requiring their logo/mention.
- **Trademarks**: product name/logo not infringing (EUIPO, INPI, USPTO, WIPO search for commercial name), ®/™ used correctly, others' marks only to refer to them (no implied endorsement), app store/platform brand rules.
- **Contributors**: CLA / DCO when outside contributions accepted; employees' work owned by employer (software: Code de la propriété intellectuelle L113-9), freelancers: written assignment of rights.

## 15. Mandatory mentions and language
- **Language** (France: loi Toubon 94-665): French mandatory for offer, description, instructions, warranty terms, invoices & receipts of goods/services offered to consumers in France, for terms & docs given to employees; translation may accompany, never replace. Québec: Charter of the French language as amended by Bill 96 (French first in commerce, contracts, product info, websites; staged dates ⏱). Other countries: consumer info in market language (often required by consumer law).
- **Language accessibility**: language of each doc/page declared (RGAA 8.3, 8.4, 8.7: `lang` of page & of passages in other language), plain-language texts for public services.
- **Prices**: all taxes incl., unit price when required, currency; "free" only when really free.
- **Advertising**: identified as such ("publicité", sponsored), influencers (loi 2023-451 ⏱), comparative advertising rules; health/financial/alcohol/gambling messages & their legal warnings.
- **Products sold online** (General Product Safety Regulation (EU) 2023/988, since 13 Dec 2024): on each product listing manufacturer (name, address, electronic contact), EU responsible person when maker outside EU, product id, warnings & safety info in consumer's language; recalls process. Electrical/electronic goods: WEEE take-back & eco-participation shown (France), Triman logo, repairability/durability index (France, ⏱).
- **Invoices** (France): mandatory invoice mentions (Code général des impôts 242 nonies A) & e-invoicing schedule (receiving from Sept 2026, issuing by size from 2026-2027 ⏱).
- **Professional identity** on every commercial doc/email: name, legal form, registration, address (& regulated profession's mentions).

## 16. Sector / special cases to ask about
Health data (France: hébergement HDS, Code de la santé publique L1111-8), payments (PSD2 / PCI DSS via payment provider), employee monitoring (Code du travail, CNIL référentiel RH), video surveillance, biometrics, staff geolocation, public sector (RGAA mandatory, open data, RGS), gambling, financial services (DORA), education (minors), crypto export control (EU dual-use regulation 2021/821) for some encryption products.
