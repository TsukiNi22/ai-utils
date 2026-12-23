---
name: better-ideation
description: Deep ideation - grow seed (one word, sentence) into complete coherent idea doc, ex simple game idea -> full game design document. Popup rounds (interactive-questions): diverge (distinct directions, pitch each), converge (keep, combine, drop), deepen section by section from domain template (game GDD, product PRD, feature spec, business, story / world, event, generic), then coherence pass where each incoherence asked, never fixed silently; honest opinions by impact and effort, grounded in real project. Ends with doc in Markdown, PDF offered (report), then now / backlog / later. Use for /better-ideation, "develop this idea fully", "turn it into a GDD / PRD", "developpe cette idee a fond", "fais-en un GDD / un vrai document", "une idee de jeu complete". Not for list of ideas, opinion or variants in few rounds -> ideation.
metadata:
  summary: 'A seed (a word, a sentence) grown into a complete idea document (game GDD, PRD, feature spec, business, story / world, event, generic): popup rounds (xcluster `ask` categories or AskUserQuestion) to diverge into distinct directions, converge, deepen section by section, then a coherence pass where every incoherence is asked; honest opinions by impact / effort; the document in Markdown, a PDF offered (`report`), next steps.'
---

# Better ideation: from a seed to a full idea document

Deep variant of `ideation`. 1 word | short sentence -> **complete, coherent doc** (game -> full GDD), decided w/ user round after round. Nothing built while this runs.

**Seed given w/ skill:** text after `/better-ideation` if any, else user's latest request.

| Choose | When |
|---|---|
| `better-ideation` | seed to grow into whole concept + its doc (GDD, PRD, spec, business plan, world bible, event plan) |
| `ideation` | ideas on subject, recommendations, opinion or idea variants, few rounds + recap |

User only wants list of ideas | opinion after all -> say so in 1 line, work like `ideation`.

## 1. Ground and frame
- Read what idea is about before inventing (read-only): project, its code + docs when idea belongs to one, earlier sessions + memory (what user likes, refused, already has). Never propose what exists | was refused.
- Pick domain template from seed:

| Seed looks like | Template |
|---|---|
| game, mechanic, genre, "un jeu où..." | [`templates/gdd.md`](templates/gdd.md) |
| app, tool, product, SaaS, platform | [`templates/prd.md`](templates/prd.md) |
| feature of existing project | [`templates/feature-spec.md`](templates/feature-spec.md) |
| company, service to sell, side business | [`templates/business.md`](templates/business.md) |
| story, world, setting, campaign, comic | [`templates/story-world.md`](templates/story-world.md) |
| event, meetup, jam, party, launch | [`templates/event.md`](templates/event.md) |
| anything else | [`templates/generic.md`](templates/generic.md) |

  2 fit (game w/ business plan, product launch event): main one + sections borrowed from other. Unsure -> first question of round 1.
- **Frame** questions in round 1: ambition + scale (jam, side project, commercial release), audience, platform | place, budget / team / deadline, tone. They bound everything after.

## 2. The rounds
**Popup rules** (load `interactive-questions` + follow it):
- xcluster (`ask` tool, `mcp__xcluster__ask`; AskUserQuestion absent): 1 call/round w/ `categories` (1 theme | section each, sizes: `interactive-questions`).
- Plain Claude Code: AskUserQuestion (sizes: `interactive-questions`), several calls/round.
- No popup tool (claude.ai chat): 1 numbered round in message, lettered options, recommended first; wait.
- Labels in user's language, recommended option first (`(Recommended)`), `multiSelect` when options add up, `preview` on every option of question comparing concrete things (pitch card, core loop drawn in text, screen mock, schedule, pricing table, name).

**Round 1 - diverge.** 6-12 **really distinct** directions (other genre, angle, audience, core mechanic, business model, scale), each: name, 1-2 sentence pitch, hook, effort S / M / L, main risk. Short table in text, then popup by theme (`multiSelect`: which to keep | mix), w/ frame questions.

**Round 2 - converge.** From kept: 2-4 syntheses (kept direction sharpened | 2 combined), each w/ `preview` of its one-page pitch; user picks 1. Dropped -> never proposed again; "maybe" -> doc's parked ideas.

**Round 3 - deepen, section by section**, in template order. Per section: decisions needed, 2-4 concrete options each (recommended first, grounded in prior decisions), follow-ups born from last answers. Several sections/round when independent (1 category each in xcluster); section depending on another waits for it. After each round, write settled sections into draft.

**Round 4 - coherence pass.** Check every section vs others w/ template's coherence checks (pillars vs mechanics, scope vs budget + team, tone vs art / audio / narrative, economy vs progression, monetisation vs audience...). Each incoherence = **a question**, never silent fix: both sides named, options = change one, change other, accept tension (noted in risks). Answers can open new incoherences: pass again until one clean.

## 3. Honest opinions: never agree by default
- Every proposal concrete+sized; user's own ideas, popup answers (*Other* text too) & changes on the way judged like own proposals: strengths, weaknesses, risks, verdict (keep / change / drop) + better alternative if any. Weak idea said weak w/ reason; never praised to please. Uncertainty said ("to check: ...").
- Actively look for what breaks: wrong premise, contradiction, cost > gain, risk, simpler/existing solution, conflict w/ project or earlier decision.
- Problem said first & plainly: problem, concrete reason/evidence (file, fact, number), consequence, better alternative. Then ask in popup (this round or next): switch to alternative (recommended when really better), keep as is w/ risk known, or *Other*.
- Only real counter-arguments: no invented objection, no contradiction for its own sake; good idea said good in 1 line, w/ why.
- User insists: don't give in just to please (only new argument/fact changes verdict), but user decides: do it their way, risk noted once in ledger + document's risks, never repeated.
- Recommendations ranked by impact then effort; existing works named only as references (what they prove | warn about), never as model to copy.
- Ledger kept whole run (scratch file outside project on long one): decisions w/ round, parked ideas, refused ideas (never proposed again), open questions.

## 4. The document and what comes next
- Write whole doc from template in Markdown (its italic lines say what section settles: they give way to decisions; its coherence checks not copied): every section filled from decisions, or marked `TBD - <why, when>` when user explicitly left it for later; decisions log, parked ideas, risks. English default (user's rule for generated files), other language when asked.
- Show it, then 1 last round: validate / correct points / 1 more pass on a section; where to save (no file, `docs/<name>.md`, a path); PDF via `report` (offered, not forced).
- Next steps via popup: **do it now**, **backlog** (task list | file user names), **later**. Useful links, offered when they fit:
  - `better-clarify` -> turn part to build first into full build spec before any code;
  - `gameplay-mockups` -> see game idea (| product, place) as fake screenshots | renders + art direction brief;
  - `presentation` -> pitch idea to others.
- Git rules stay those of user's CLAUDE.md + `git-conventions`.
