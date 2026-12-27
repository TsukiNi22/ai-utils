---
name: ect
description: Use whenever prompt holds `/ect` (with slash; anywhere, mid-sentence too, next to a list) or says "use ect", only then - "ect..." or "etc." w/o slash = ordinary user writing, not a call. Marks a list as only a start - extend w/ what belongs to same theme or touches the thing, found in real project.
metadata:
  summary: 'Called as `/ect`, also mid-prompt: the list it marks (or the whole request) is not exhaustive - the other cases of the same theme are looked for in the real project and done, with 1-2 lines on what was added; inside the scope of the request, risky or costly additions asked first. A plain "ect..." or "etc." is not a call.'
---

# ect: the list is only a start

`/ect` marks adjacent list (before/after/around), or whole request if none, as **not exhaustive**.
- Extend: same theme, or touching the thing. Find other cases in real project (files, `grep`, UI, docs), not from memory.
- Do them like listed ones, then say in 1-2 lines what was added, & what left out + why.
- Stay inside subject & scope of request: no new feature/refactor elsewhere.
- Risky/irreversible/costly addition (delete, publish, big rewrite, paid calls) -> ask first (`interactive-questions`); do rest meanwhile.
- "What else is in the list?" = never a question to ask: this call answers it.
