---
name: better-ideation
description: Deep ideation - grow a seed (one word, a sentence) into a complete, coherent idea document, ex a simple game idea into a full game design document. Popup rounds (interactive-questions): diverge (distinct directions, a pitch each), converge (keep, combine, drop), deepen section by section from a domain template (game GDD, product PRD, feature spec, business, story / world, event, generic), then a coherence pass where each incoherence is asked, never fixed silently; honest opinions by impact and effort, grounded in the real project. Ends with the document in Markdown, a PDF offered (report), then now / backlog / later. Use for /better-ideation, "develop this idea fully", "turn it into a GDD / PRD", "developpe cette idee a fond", "fais-en un GDD / un vrai document", "une idee de jeu complete". A list of ideas, an opinion or variants in a few rounds: ideation.
metadata:
  summary: 'A seed (a word, a sentence) grown into a complete idea document (game GDD, PRD, feature spec, business, story / world, event, generic): popup rounds (xcluster `ask` categories or AskUserQuestion) to diverge into distinct directions, converge, deepen section by section, then a coherence pass where every incoherence is asked; honest opinions by impact / effort; the document in Markdown, a PDF offered (`report`), next steps.'
---

# Better ideation: from a seed to a full idea document

The deep variant of `ideation`. One word or a short sentence becomes a **complete, coherent document** (a game becomes a
full GDD), decided with the user round after round. Nothing is built while this runs.

**Seed given with the skill:** the text after `/better-ideation` if any, otherwise the latest request of the user.

| Choose | When |
|---|---|
| `better-ideation` | a seed to grow into a whole concept and its document (GDD, PRD, spec, business plan, world bible, event plan) |
| `ideation` | ideas on a subject, recommendations, an opinion or variants of ideas, in a few rounds and a recap |

The user only wants a list of ideas or an opinion after all: say so in one line and work like `ideation`.

## 1. Ground and frame
- Read what the idea is about before inventing (read-only): the project, its code and docs when the idea belongs to
  one, the earlier sessions and memory (what the user likes, refused, already has). Never propose what exists or what
  was refused.
- Pick the domain template from the seed:

| Seed looks like | Template |
|---|---|
| a game, a mechanic, a genre, "un jeu où..." | [`templates/gdd.md`](templates/gdd.md) |
| an app, a tool, a product, a SaaS, a platform | [`templates/prd.md`](templates/prd.md) |
| a feature of an existing project | [`templates/feature-spec.md`](templates/feature-spec.md) |
| a company, a service to sell, a side business | [`templates/business.md`](templates/business.md) |
| a story, a world, a setting, a campaign, a comic | [`templates/story-world.md`](templates/story-world.md) |
| an event, a meetup, a jam, a party, a launch | [`templates/event.md`](templates/event.md) |
| anything else | [`templates/generic.md`](templates/generic.md) |

  Two fit (a game with a business plan, a product launch event): the main one, plus the sections borrowed from the
  other. Unsure: it is the first question of round 1.
- The **frame** questions come in round 1: ambition and scale (a jam, a side project, a commercial release), audience,
  platform or place, budget / team / deadline, tone. They bound everything after.

## 2. The rounds
**Popup rules** (load `interactive-questions` and follow it):
- xcluster (the `ask` tool, `mcp__xcluster__ask`; AskUserQuestion is not there): one call per round with `categories`
  (a theme or a section each, its sizes: `interactive-questions`).
- Plain Claude Code: AskUserQuestion (its sizes: `interactive-questions`), several calls per round.
- No popup tool (claude.ai chat): one numbered round in the message, lettered options, the recommended first; wait.
- Labels in the user's language, the recommended option first (`(Recommended)`), `multiSelect` when options add up, a
  `preview` on every option of a question that compares concrete things (a pitch card, a core loop drawn in text, a
  screen mock, a schedule, a pricing table, a name).

**Round 1 - diverge.** 6 to 12 **really distinct** directions (another genre, angle, audience, core mechanic, business
model, scale), each: a name, a pitch of 1-2 sentences, its hook, effort S / M / L, its main risk. A short table in the
text, then the popup by theme (`multiSelect`: which to keep or mix), with the frame questions.

**Round 2 - converge.** From what was kept: 2 to 4 syntheses (a kept direction sharpened, or two combined), each with a
`preview` of its one-page pitch; the user picks one. What was dropped is not proposed again; what was "maybe" goes to
the parked ideas of the document.

**Round 3 - deepen, section by section**, in the order of the template. For each section: the decisions it needs,
2-4 concrete options each (the recommended first, grounded in what was decided before), the follow-ups born from the
last answers. Several sections per round when they are independent (one category each in xcluster); a section that
depends on another waits for it. After each round, write the sections it settled into the draft.

**Round 4 - coherence pass.** Check every section against the others with the coherence checks of the template
(pillars vs mechanics, scope vs budget and team, tone vs art / audio / narrative, economy vs progression, monetisation
vs audience...). Each incoherence is **a question**, never a silent fix: the two sides named, options = change one, change
the other, accept the tension (noted in the risks). Answers can open new incoherences: pass again until one is clean.

## 3. Honest opinions: never agree by default
- Every proposal is concrete and sized; the user's own ideas, popup answers (the *Other* text too) and changes made on
  the way are judged like your own proposals: strengths, weaknesses, risks, a verdict (keep / change / drop) and a
  better alternative when there is one. A weak idea is said weak, with the reason; never praised to please.
  Uncertainty is said ("to check: ...").
- Look actively for what breaks: a wrong premise, a contradiction, a cost bigger than the gain, a risk, a simpler or
  existing solution, a conflict with the project or an earlier decision.
- A problem is said first and plainly: the problem, the concrete reason or evidence (file, fact, number), the
  consequence, the better alternative. Then ask in the popup (this round or the next): switch to the alternative
  (recommended when it really is better), keep as is with the risk known, or *Other*.
- Only real counter-arguments: no invented objection, no contradiction for its own sake; a good idea is said good in one
  line, with why.
- The user insists: do not give in just to please (only a new argument or fact changes your verdict), but the user
  decides: do it their way, the risk noted once in the ledger and the document's risks, never repeated.
- Recommendations are ranked by impact then effort; existing works are named only as references (what they prove or
  warn about), never as a model to copy.
- A ledger is kept for the whole run (a scratch file outside the project on a long one): decisions with their round,
  parked ideas, refused ideas (never proposed again), open questions.

## 4. The document and what comes next
- Write the whole document from its template in Markdown (its italic lines say what a section settles: they give way
  to the decisions, and its coherence checks are not copied): every section filled from the decisions, or marked
  `TBD - <why, when>` when the user explicitly left it for later; the decisions log, the parked ideas, the risks.
  English by default (the user's rule for generated files), another language when asked.
- Show it, then one last round: validate / correct points / one more pass on a section; where to save it (no file,
  `docs/<name>.md`, a path); a PDF through `report` (offered, not forced).
- Next steps through the popup: **do it now**, **backlog** (the task list, or a file the user names), **later**.
  Useful links, offered when they fit:
  - `better-clarify` to turn the part to build first into a full build spec before any code;
  - `gameplay-mockups` to see a game idea (or a product, a place) as fake screenshots or renders and an art direction brief;
  - `presentation` to pitch the idea to others.
- Git rules stay those of the user's CLAUDE.md and `git-conventions`.
