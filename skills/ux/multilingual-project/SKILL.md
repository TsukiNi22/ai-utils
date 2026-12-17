---
name: multilingual-project
description: Make any project multilingual, not only websites (desktop / terminal / mobile apps, CLIs, libraries, services; Qt Linguist, gettext, Babel, Fluent, Android / iOS, Electron) - languages asked first via interactive questions (a few, main European, most spoken, as many as possible, RTL or not), every user string in standard catalogs w/ named placeholders, plurals & gender, locale formats (dates, numbers, currencies, sorting), language setting then system locale w/ fallbacks, text expansion, RTL & fonts handled, translations drafted & marked for review, missing / unused keys checked in CI, docs & legal texts in the languages. Use whenever user wants project translated, several languages, i18n / l10n, a language setting; "translate the app", "porter en plusieurs langues", "traduire l'app", "multi langue"; for website / web app use multilingual-website (builds on this one).
metadata:
  summary: 'Any project in several languages: the languages asked (a few, Europe, the most spoken, as many as possible, RTL), every user string in standard catalogs (Qt `.ts`, gettext `.po`, Fluent, Android / iOS, ICU JSON) with named placeholders, plurals, locale formats, RTL and fonts, the language setting + system locale + fallbacks, AI-drafted translations marked for review, missing / unused keys checked in the CI.'
---

# i18n - a project in several languages

**Request given w/ skill:** text after `/multilingual-project` if any. Website / web app -> load `multilingual-website` too (its web part: URLs, hreflang, SEO...); this skill = common rules.

## 1. Ask (skill `interactive-questions`, one or two rounds)
- **Languages** (multi choice + Other): existing ones kept; proposals by sets - a few (English + French), main European (en, fr, de, es, it, pt, nl, pl), most spoken worldwide (en, zh-Hans, hi, es, fr, ar, bn, pt-BR, ru, ja, de, ko, tr, vi, id), **as many as possible** (30+: sets above + sv, da, nb, fi, cs, el, he, uk, ro, hu, th, ms, fa...). RTL (ar, he, fa, ur) asked explicitly: changes layout.
- **Source language** of strings (English recommended for keys / code) & **default** for users.
- **Who translates**: drafted here by AI & marked "to review" (recommended to start), translator / platform (Weblate, Crowdin, Transifex, POEditor: catalog format follows it), community.
- **Regional variants** (fr-FR / fr-CA, pt-PT / pt-BR, en-US / en-GB, zh-Hans / zh-Hant) & what's localised besides text (dates, numbers, currency, units, sort order, images w/ text, legal pages).

## 2. Internationalise the code (once, before any translation)
- **Every user-visible string** -> catalog: UI, messages, errors shown to users, notifications, emails, help, generated files user reads. **Not**: dev logs, identifiers, config keys, CLI flags, protocol values, file formats (say so in recap).
- Stack's standard tool: Qt `tr()` / `QT_TR_NOOP` + `.ts` (lupdate / lrelease) · gettext `_()` + `.po` (xgettext, msgfmt; C++: libintl or boost.locale) · Python `gettext` / Babel (`pybabel extract / update / compile`) · Rust Fluent (`.ftl`) or `rust-i18n` · Android `res/values-xx/strings.xml` · iOS String Catalogs (`.xcstrings`) · JS / Electron: i18next / ICU MessageFormat JSON · Java `ResourceBundle` · Go `x/text` / go-i18n.
- **No concatenation** of translated pieces: one message w/ **named placeholders** (`{count} files in {folder}`), order may change per language. Placeholders documented for translators (comments / context: `pgettext`, `QCoreApplication::translate` disambiguation, ICU `description`).
- **Plurals** w/ each language's plural rules (gettext `ngettext` + `Plural-Forms`, ICU `plural`, Qt `%n`): Polish / Russian / Arabic have 3-6 forms; **gender / select** where it changes words.
- **Formats from locale**, never by hand: dates & times (& time zones), numbers (decimal / thousands separators), currencies (symbol position), percentages, units, list joining ("a, b and c"), sorting / collation (ICU, `std::locale`, `Intl.Collator`, `locale.strxfrm`), case changes (Turkish dotted i).
- **Layout**: room for +30-50 % longer texts (German, Finnish), no fixed widths around text, wrapping allowed; RTL: mirrored layout & directional icons, logical start / end not left / right (Qt `setLayoutDirection`, Android `start` / `end`, `supportsRtl`), bidi text isolated.
- **Fonts** covering every chosen script (Noto families: CJK, Arabic, Devanagari, Thai, Hebrew...), fallbacks set.
- **Encoding**: UTF-8 everywhere (files, terminals, DB, APIs); CJK / emoji width in terminals (wcwidth).
- **Choosing language**: setting (persisted) > system / user locale (`LANG`, `QLocale::system()`, Android per-app language, `Accept-Language` on server) > default; **fallback chain** (fr-CA → fr → en) so missing string never shows key or blank; switch w/o restart when toolkit allows.
- Pseudo-localisation for tests (accents, +40 % length, brackets: `[Ŝéţţîñĝš ___]`) to find hard-coded / clipped text.

## 3. Translate
- Translations drafted per language from source strings, w/ context comments, **glossary** of product terms (consistent, product names not translated), tone per language (tu / vous, du / Sie), each entry marked fuzzy / "needs review" when AI-drafted (gettext `#, fuzzy`, Qt `type="unfinished"`, i18next review flag in platform). Say clearly which languages need native review before release.
- Never machine-translate legal texts silently: legal pages in market languages = `legal-setup` matter (France: French mandatory for consumers - loi Toubon).

## 4. Check and keep it alive
- Check in tests / CI (`ci-cd`): no missing key per language, no unused key, placeholders identical in every translation, catalogs compiled, no untranslated string left in code (grep / extractor's report).
- Docs: README states languages & how to add one (catalog location, extract / compile commands, review flow); user guide in the languages when asked.
- Recap: languages added (reviewed / drafted), what's not translated & why, how to add a language, commands.
