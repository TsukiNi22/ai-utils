# Legal checklist - websites and web apps (on top of `global.md`)

Same format: **requirement** · *basis* · when · what to look for · fix. ⏱: check date/status each audit.

## 1. Cookies and other trackers (ePrivacy directive 2002/58 art. 5(3); France: loi Informatique et Libertés art. 82;
## CNIL guidelines and recommendation of 17 Sept 2020, amended, with a CNIL Q&A of 29 April 2026 ⏱)
- **Consent before** any non-essential cookie/local storage/pixel/fingerprinting/SDK reads|writes on device. Exempt only what's strictly necessary for service asked (session, cart, load balancing, security, consent choice itself) & **audience measurement configured under CNIL exemption conditions** (first-party, strictly audience measurement, no cross-site tracking or combination, IP truncated, cookie ≤ 13 months w/o automatic extension, data ≤ 25 months, user informed & able to object; e.g. Matomo set up for it).
- Banner: **"Refuse all" as easy & visible as "Accept all"** (same level, same effort; CNIL sanctions 2021-2022), no pre-ticked box, purposes listed & granular, list of trackers + their partners, way to **withdraw** anytime as easily (persistent link "Cookies" / "Gérer mes cookies"), refusal remembered (CNIL: ask again after ~6 months, not each visit), consent proof kept (date, version, choices).
- Continuing to browse/scrolling = **not** consent. Cookie walls: only under strict conditions (real alternative).
- Look: open site w/ empty profile + devtools (Application › Cookies / Storage, Network): what's set **before** any click; scripts in HTML (Google Analytics / Tag Manager, Meta Pixel, Hotjar, LinkedIn Insight, TikTok, YouTube / Vimeo embeds, Google Maps, reCAPTCHA, Intercom / Crisp chat, Stripe.js, Sentry, fonts). In code: `document.cookie`, `localStorage`, `gtag(`, `fbq(`, `_ga`, third-party `<script src>` / `<iframe>`.
- **Embeds** (YouTube, maps, social buttons): load only after consent or via click-to-load placeholder (use youtube-nocookie + no autoplay; social buttons as plain links).
- **Fonts/CDNs**: Google Fonts loaded from Google send IP to US (LG München, 20 Jan 2022) -> self-host fonts; prefer self-hosted scripts.
- Pending: Digital Omnibus would move cookie rules into GDPR (art. 88a / 88b) - **still a proposal** ⏱.

## 2. Legal notice ("mentions légales", France: LCEN 2004-575 art. 6-III and 1-1 ⏱)
- **Professionals**: company name, legal form, address, share capital, RCS/RM number, intra-EU VAT number, phone & email, publication director, **host** (name, address, phone). Regulated professions: their order, rules, title.
- **Individuals (non professional)**: may stay anonymous to public but must give identity to host; host's details still shown.
- Reachable from every page (footer). Penalty: up to 1 year & €75,000 (individual) / €375,000 (company).
- Other EU countries: e-commerce directive 2000/31 art. 5 information (Impressum in Germany, TMG/DDG §5).

## 3. Privacy notice and user rights on the site
- Privacy page (`global.md` §2) linked from every page & from **each form** (short notice under form: who, why, basis, link). Forms collect only what's needed; optional fields marked; no pre-ticked newsletter box.
- **Account deletion from inside account** (+ data export) when accounts exist; right to erasure works for visitors w/o account via contact/form (`global.md` §3).
- Contact forms/newsletter: double opt-in recommended; consent proof stored; unsubscribe link in each email.
- Logs (server, CDN, WAF, analytics): IPs = personal data -> retention period, truncation, documented.
- Captcha: reCAPTCHA = Google tracker (consent / alternative e.g. self-hosted or privacy-friendly captcha).

## 4. Accessibility
- **France - public sector & companies w/ turnover > €250 M** (loi 2005-102 art. 47, décret 2019-768 ⏱): RGAA (4.1.2, French reference for WCAG 2.1 AA), **accessibility statement** ("déclaration d'accessibilité": compliance level, non-compliant content, derogations, feedback contact, Défenseur des droits as remedy), multi-year plan (schéma pluriannuel, 3 years) + yearly action plans, mention "Accessibilité : non / partiellement / totalement conforme" on home page. Penalty up to €50,000 per service (renewable).
- **European Accessibility Act** (directive 2019/882; France: loi 2023-171 art. 16, décret 2023-931, arrêtés of 9 Oct 2023), **since 28 June 2025** for consumer services incl. **e-commerce**, banking, e-books, electronic communications, transport ticketing: service accessible (EN 301 549 / WCAG 2.1 AA in practice), info on how it meets requirements (in terms or site), feedback channel. **Micro-enterprises providing services exempt** (< 10 staff & ≤ €2 M turnover or balance sheet). Disproportionate burden (art. 14) only w/ documented assessment, renewed when service changes. Control: DGCCRF (services) ⏱.
- **Language of pages**: `<html lang="..">` right on every page (RGAA 8.3 / 8.4), `lang` on passages in another language (8.7), language switcher accessible & labelled in each language; legal pages + consumer info in market's language (France: loi Toubon, `global.md` §15).
- Look: run automatic check (axe-core / Lighthouse / pa11y) **and** manual pass: keyboard only, focus visible, alt texts, contrasts (4.5:1), labels on fields, headings order, page language, zoom 200 %, no info by colour alone, captions on videos, error messages tied to fields, skip link, ARIA only when needed.

## 5. Terms, e-commerce, platforms
- **Terms of use** (CGU) when accounts/user content; **terms of sale** (CGV) when selling (`global.md` §8): accepted by active tick/click, archived version kept, changes notified.
- E-commerce: pre-contract info on order page, total price, delivery, withdrawal form, "order with obligation to pay" button, confirmation email, invoices; ODR link removed (platform closed 20 July 2025).
- **User-generated content/hosting** (Digital Services Act, regulation 2022/2065, fully applicable since 17 Feb 2024): single point of contact (art. 11-12), terms explaining moderation (art. 14), **notice-and-action** to report illegal content (art. 16), statement of reasons per moderation decision (art. 17); online platforms: complaint system (art. 20), no dark patterns (art. 25), ads transparency (art. 26), no profiling ads to minors (art. 28). Micro/small enterprises exempt from part of platform obligations (art. 19). France: LCEN host liability + "loi SREN" 2024 ⏱.
- Reviews shown: how they're checked (Code de la consommation L111-7-2, directive 2019/2161).
- Influencers/sponsored content: "loi influenceurs" 2023-451 ⏱ (clear "publicité" mention).

## 6. Security of the site (GDPR art. 32 applied)
- HTTPS everywhere, HSTS, secure cookies (`Secure`, `HttpOnly`, `SameSite`), CSP, no mixed content, passwords hashed, rate limiting on login, no personal data in URLs/logs/analytics, backups, admin behind 2FA, dependencies updated.
- `/.well-known/security.txt` (RFC 9116) w/ contact - + CRA reporting duty for products (`global.md` §11).

## 7. Emails sent by the site
- Transactional emails: no marketing inside w/o consent; sender identified; processor (SendGrid, Brevo, SES...) under DPA & its transfers covered.
- Marketing: opt-in, one-click unsubscribe (also Gmail / Yahoo bulk sender rules since 2024: List-Unsubscribe, SPF / DKIM / DMARC).

## 8. Credits and open-source notices on the site
- **"Credits / Open-source licenses"** page (or legal notice section) listing libraries bundled in front (JS/CSS bundle keeps their license comments or ships `licenses.txt`: bundlers strip them unless told, e.g. `license-webpack-plugin`, `rollup-plugin-license`, Vite `build.rollupOptions` + generated notices file), fonts (OFL text), icons (CC-BY attribution, Font Awesome free terms), images, maps ("© OpenStreetMap contributors"), + AGPL source link when AGPL component runs on server (`global.md` §14).

## 9. Domain, brand, content
- Domain holder's details at registrar (accurate, privacy proxy allowed), no trademark infringement in domain/name; images, fonts, icons, videos, texts licensed (`global.md` §14); stock photos' licenses kept.
- Links to other sites: no hosting of illegal content; embeds respect rights holder's terms.
