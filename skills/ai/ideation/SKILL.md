---
name: ideation
description: Ideation w/ user via built-in questions popup (interactive-questions) - new ideas on a subject (project, feature, design, name, what to do next), recommendations ranked by impact / effort, honest opinion on user's ideas, variants or improvements of mentioned ideas - grounded in real project, asked in rounds (which to keep, which to dig into, what to change), then recap of what was kept & what happens next (do it now, backlog, later). Use whenever user asks "any ideas?", "recommendations?", "what do you think of", "improve this idea", "brainstorm", "des idées ?", "des idee", "propose des idées", "t'as des recommandations ?", "ton avis sur...", "ameliore / modifie cette idee", "qu'est-ce que tu ajouterais", or summons /ideation. Seed to grow into complete idea doc (GDD, PRD) -> better-ideation.
metadata:
  summary: 'Ideas, recommendations, an honest opinion or variants of ideas, asked through `interactive-questions`: grounded in the real project, 8-16 ideas by theme (effort / gain each) or the best few ranked, per idea keep / change / drop, variants compared with previews; rounds of which to keep and when (now, backlog, POC first), then a recap and the kept ones stored as tasks.'
---

# Ideation (ideas, recommendations, opinions, variants)

User wants **ideas or opinion**, not code yet: think, propose, let them choose w/ `interactive-questions` (questions popup, French labels, never numbered list to answer in text), then act on what was chosen.

**Subject given w/ skill:** text after `/ideation` if any, else user's latest request (project, feature, text or ideas it talks about).

Seed to grow into whole coherent doc (game -> full GDD, app -> PRD, world bible...): `better-ideation`, deep variant.

## 1. Ground it first
- Read what ideas are about before inventing: project code / README / docs, its open tasks, conversation, memory (what user already asked for, refused or likes). Quick read-only look: no change yet.
- Never propose what already exists or user already refused; say so in 1 line when user's idea already exists ("existe déjà : ...").
- Unclear subject (which project, which part, what for): ask it first, 1 round (like `clarify`).

## 2. Pick the mode from the request
|User asks|Mode|Produce|
|"des idées", "brainstorm", "qu'ajouterais-tu", "propose"|**New ideas**|8-16 ideas grouped by theme (3-4 themes), each 1 line: what it does + why it helps|
|"recommandations", "que me conseilles-tu", "par quoi commencer"|**Recommendations**|best few, ranked by impact / effort / risk, each w/ reason|
|"ton avis", "c'est une bonne idée ?", "qu'en penses-tu"|**Opinion**|per idea: strengths, weaknesses, risks, honest verdict (keep / change / drop) & better alternative when one exists|
|"améliore", "modifie", "d'autres versions de", "mieux"|**Variants**|2-4 variants per idea (smaller, bolder, cheaper, different angle), compared w/ previews|
|mix, or "et si tu as d'autres idées" at end of task|mix|matching parts, in that order|

Each idea **concrete** (what, where, how it'd look), sized (effort S/M/L, risk) & honest.

### Be critical: never agree by default
All modes, not only *Opinion*: user's ideas, popup answers (*Other* text too) & changes made on the way judged like own proposals.
- Actively look for what breaks: wrong premise, contradiction, cost > gain, risk, simpler/existing solution, conflict w/ project or earlier decision.
- Problem stated first & plainly: problem, concrete reason/evidence (file, fact, number), consequence, better alternative. Then ask in popup: switch to alternative (recommended when really better), keep as is w/ risk known, or *Other*.
- Only real counter-arguments: no invented objection, no contradiction for its own sake; weak idea said weak w/ reason, never praised to please; good one said good in 1 line w/ why; uncertainty stated ("à vérifier : ...").
- User insists: don't give in to please (only new argument/fact changes verdict), but user decides: do it their way, risk noted once in recap, never repeated.

## 3. Ask (skill `interactive-questions`, load it)
- Few lines of text first when ideas need explaining (themes, trade-offs), then popup.
- **New ideas / recommendations**: 1 question per theme, `multiSelect: true` ("Lesquelles garder ?"), ideas as options within tool sizes (idea = label 1-5 words + description w/ effort & gain); more ideas than fit -> categories (xcluster) or several rounds, strongest first. Recommended ones marked `(Recommended)`.
- **Opinion**: 1 question per idea: keep as is / keep w/ proposed change / replace by alternative / drop.
- **Variants**: single choice per idea w/ `preview` per variant (ASCII mockup, code, config, text, name).
- Then, for kept ones, round on **how deep / when**: do it now, plan it (tasks / backlog), mockup or POC first, later. Never 2 questions asking same thing.
- "Explique plus" / "clarifie" as answer: detail options (example, cost, risk) & ask again; free text (*Other*) read exactly: often adds or changes an idea -> take it in next round.

## 4. Close
- Recap in few lines (or small table): kept, changed, dropped, & chosen next step.
- Kept ideas not done now go where they last: task list (TaskCreate) or file / backlog user names; ask only when place unclear.
- "Do it now": start work at once w/ fitting skills (`/dev` routing); mockup / POC asked -> build it, then ask its validation (again via popup) before real work.
- Answers remembered for rest of conversation: refused idea not proposed again.
