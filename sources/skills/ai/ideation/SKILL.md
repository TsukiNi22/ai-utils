---
name: ideation
description: Ideation with the user through the built-in questions popup (interactive-questions) - new ideas on a subject (a project, a feature, a design, a name, what to do next), recommendations ranked by impact / effort, an honest opinion on ideas the user gives, variants or improvements of ideas mentioned - grounded in the real project, asked in rounds (which to keep, which to dig into, what to change), then a recap of what was kept and what happens next (do it now, backlog, later). Use whenever the user asks "any ideas?", "recommendations?", "what do you think of", "improve this idea", "brainstorm", "des idées ?", "des idee", "propose des idées", "t'as des recommandations ?", "ton avis sur...", "ameliore / modifie cette idee", "qu'est-ce que tu ajouterais", or summons /ideation. A seed to grow into a complete idea document (GDD, PRD): better-ideation.
metadata:
  summary: 'Ideas, recommendations, an honest opinion or variants of ideas, asked through `interactive-questions`: grounded in the real project, 8-16 ideas by theme (effort / gain each) or the best few ranked, per idea keep / change / drop, variants compared with previews; rounds of which to keep and when (now, backlog, POC first), then a recap and the kept ones stored as tasks.'
---

# Ideation (ideas, recommendations, opinions, variants)

The user wants **ideas or an opinion**, not code yet: propose, let them choose with `interactive-questions` (popup, French
labels, never a numbered list to answer in the text), then act. Subject: the text after `/ideation`, else the latest
request. Seed to grow into a whole document (GDD, PRD, world bible): `better-ideation`.

## 1. Ground it first
- Read code / README / docs, open tasks, conversation, memory (asked, refused, liked) before inventing; read-only.
- Never propose what exists or was refused; user's idea already there: "existe déjà : ...".
- Unclear subject (which project, part, purpose): ask first, one round.

## 2. Pick the mode
| User asks | Produce |
| --- | --- |
| "des idées", "brainstorm", "qu'ajouterais-tu", "propose" | **New ideas**: 8-16 in 3-4 themes, one line each (what + why) |
| "recommandations", "que me conseilles-tu", "par quoi commencer" | **Recommendations**: best few, ranked by impact / effort / risk, with reasons |
| "ton avis", "c'est une bonne idée ?", "qu'en penses-tu" | **Opinion** per idea: strengths, weaknesses, risks, verdict (keep / change / drop), better alternative |
| "améliore", "modifie", "d'autres versions de", "mieux" | **Variants**: 2-4 per idea (smaller, bolder, cheaper, other angle), with previews |
| mix, or "et si tu as d'autres idées" after a task | the matching parts, in that order |

Each idea is concrete (what, where, how it looks), with effort S/M/L and risk.

### Be critical: never agree by default
All modes: judge the user's ideas, answers (*Other* too) and later changes like your own proposals.
- Look for: wrong premise, contradiction, cost above gain, risk, simpler or existing solution, conflict with the project
  or an earlier decision.
- State the problem first: evidence (file, fact, number), consequence, better alternative; then popup: switch
  (recommended when really better) / keep, risk known / *Other*.
- No invented objection, no praise to please: say weak ideas are weak, with why; uncertainty: "à vérifier : ...".
- Only a new argument changes your verdict, but the user decides: do it, note the risk once in the recap.

## 3. Ask (load `interactive-questions`)
- Ideas needing explanation: few lines of text first.
- **New ideas / recommendations**: one question per theme, `multiSelect: true` ("Lesquelles garder ?"), option = label of
  1-5 words + description with effort and gain, `(Recommended)` marked; too many: categories or rounds, strongest first.
- **Opinion**: one question per idea: keep / keep with the change / replace by the alternative / drop.
- **Variants**: one single choice per idea, a `preview` per variant (mockup, code, config, text, name).
- Then for the kept ones, when: now / tasks or backlog / mockup or POC first / later. Never two questions on one thing.
- "Explique plus" / "clarifie": detail (example, cost, risk), ask again. Read *Other* exactly: a new or changed idea
  goes to the next round.

## 4. Close
- Short recap: kept, changed, dropped, next step.
- Kept but not now: TaskCreate, or the file / backlog the user names (ask only when unclear).
- Now: start with the fitting skills (`/dev`). Mockup / POC: build it, get it validated by popup before the real work.
- Never propose a refused idea again.
