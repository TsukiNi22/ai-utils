---
name: multilingual-website
description: Make website/web app multilingual - on top of common rules of multilingual-project (languages asked, catalogs, placeholders, plurals, Intl formats, RTL, review flags) - the web part; framework's i18n lib (i18next, next-intl, vue-i18n, Angular, SvelteKit, Astro, Django, Rails, Laravel, plain JS), URLs per language (/fr/ prefix, subdomains or domains), translated slugs, hreflang + x-default, sitemaps, html lang & dir, accessible language switcher (names in own language, no flags), first choice from Accept-Language w/o forced redirects, choice remembered, SEO & social meta per language, emails in user's language, server rendering & caching (Vary), lazy-loaded catalogs, legal pages in each language. Use whenever a site/web app must exist in several languages; "translate the website", "site multilingue", "traduire le site", "traduit le site", hreflang, a language switcher.
metadata:
  summary: 'The web part of `multilingual-project`: the framework''s library, `/fr/` URLs and translated slugs, hreflang + x-default, sitemaps, `lang` / `dir`, a switcher with the languages written in themselves (no flags), Accept-Language suggested never forced, SEO meta, emails in the user''s language, legal pages per language.'
---

# i18n-web - a website / web app in several languages

Load **`multilingual-project` first** (its questions & common rules apply as-is); this skill adds web.

## 1. Ask (with the questions of `multilingual-project`, same round when possible)
- **URL strategy**: path prefix per language `/fr/...` (recommended: 1 domain, easy SEO), subdomains `fr.example.com`, or domains per country `example.fr` (when offer differs per country); default language at root or prefixed too; **translated slugs** or not.
- Framework already used (detected from project; ask only if several possible).

## 2. Build it
- **Stack's lib**: Next.js (`next-intl`, App Router `[locale]` segment + middleware), React (`react-i18next` / `react-intl`), Vue/Nuxt (`vue-i18n` / `@nuxtjs/i18n`), Angular (`@angular/localize` | `ngx-translate`), SvelteKit (`paraglide` / `svelte-i18n`), Astro (built-in i18n routing), Django (`gettext` + `LocaleMiddleware` + `i18n_patterns`), Flask (`Flask-Babel`), Rails (`I18n`), Laravel (`lang/`), static sites (1 folder per language or generator's i18n). Plain JS: JSON catalogs + `Intl.MessageFormat`-style formatting + `Intl.DateTimeFormat`, `Intl.NumberFormat`, `Intl.PluralRules`, `Intl.RelativeTimeFormat`, `Intl.ListFormat`, `Intl.Collator`.
- **Every page**: `<html lang="fr">` (+ `dir="rtl"` for RTL), `lang` on passages in another language (RGAA 8.3 / 8.7), translated `<title>` / meta description / Open Graph / Twitter tags, `og:locale` + `og:locale:alternate`.
- **SEO**: `<link rel="alternate" hreflang="xx" href="...">` for **every** language of page, itself incl., + `hreflang="x-default"`; same in sitemap (`xhtml:link`) or 1 sitemap per language; canonical URLs per language (never all -> 1 language); no content hidden behind script-only switch.
- **First visit**: suggest language from `Accept-Language` (dismissible banner or one-time redirect from root only) - **never force** by IP/geolocation, never trap user or crawler in a language; every URL serves its language whatever browser says.
- **Remember choice**: `lang` cookie / localStorage (preference cookie user asked for: consent-exempt under CNIL rules) + account's language on server for emails.
- **Switcher**: in header/footer of every page, each language **written in itself** (Deutsch, Français, 日本語), `lang` & `hreflang` on each link, keyboard & screen-reader friendly, keeps same page (its translated URL); **no flags** for languages (flag = country).
- **Layout**: CSS logical props (`margin-inline-start`, `padding-inline`, `inset-inline-end`, `text-align: start`) so RTL works, `:dir(rtl)` for mirrored icons, fonts per script (`unicode-range` / `font-family` stacks, self-hosted).
- **Longer language stays readable & inside its box** (German, Finnish, French: +30-50 %, short label up to 3x): no fixed `width`/`height` around text (`min-height`, padding, `max-width`), button/tab/badge/table head/menu grows or wraps; a row of them `flex-wrap`; `overflow-wrap: break-word` on text column, `hyphens: auto` w/ right `lang` on running text only (`p`, `li`: in table or button it squeezes columns & cuts words); no `white-space: nowrap` on sentence, no `overflow: hidden` w/o `text-overflow`; top bar holds its controls at 375px in longest language (brand gives way first); tables scroll in own box, never page.
- **Not reached by translation switch**: attributes (`title`, `aria-label`, `placeholder`, `alt`, button `value`), `<title>`; `<option>` holds text only (1 per language, or filled by script); in SVG, 1 `<text lang="...">` per language w/ longest checked inside its box, never HTML element (`<span>` in `<text>`: browser leaves drawing there, all after falls out of it).
- **Server & cache**: SSR per language, `Vary: Accept-Language` only where response depends on it (better: language in URL), CDN cache keys per language, catalogs split & lazy-loaded per route/language, default language bundled.
- **Forms & data**: validation msgs translated, addresses/phone numbers/names in intl formats (no "first name + last name" assumption), user's time zones, currencies & prices per market (taxes).
- **Emails, notifications, PDFs**: in user's saved language, not browser's current one.
- **Legal pages** in each language of market (`legal-setup`; France: French mandatory for consumers), cookie banner translated.

## 3. Check
- Every route reachable in every language, no key/blank shown (fallback chain), hreflang validated (reciprocal, `x-default`), `lang`/`dir` right, RTL screens checked, switcher keeps page, Lighthouse SEO + accessibility pass on 2 languages, CI check of `multilingual-project` (missing/unused keys, placeholders).
- What's really drawn per language: `html-style/scripts/check_render.py <page.html> [--shots DIR]`, 0 error (text past its box, page scrolling sideways, a word per line, at 1280, 768 & 375px, both themes): 1 file per language passed together (`check_render.py en/page.html de/page.html`; w/ `--shots` 1 run & 1 folder per language, screenshot named after its file), page w/ EN/FR switch of `html-style` measured in both by itself; longest language viewed on phone, pseudo-locale of `multilingual-project` when translation not there yet.
- Recap as in `multilingual-project` + URL map per language.
