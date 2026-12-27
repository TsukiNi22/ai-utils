---
name: ect
description: The list in the prompt is only a start - extend it with what belongs to the same theme or touches the thing, found in the real project, do it all and say what was added. Only when called by name, `/ect` anywhere in the prompt or "use ect"; a plain "etc." or "ect..." in a sentence is not a call.
metadata:
  summary: 'Called as `/ect`, also mid-prompt: the list it marks (or the whole request) is not exhaustive - the other cases of the same theme are looked for in the real project and done, with 1-2 lines on what was added; inside the scope of the request, risky or costly additions asked first. A plain "etc." is not a call.'
---

# ect: the list is only a start

`/ect` marks the list next to it (before, after or around), or the whole request when there is none, as **not
exhaustive**.
- Extend it: same theme, or touching the thing. Look for the other cases in the real project (files, `grep`, UI, docs),
  not from memory.
- Do them like the listed ones, then say in 1-2 lines what was added, and what was left out and why.
- Stay inside the subject and scope of the request: no new feature or refactor elsewhere.
- A risky, irreversible or costly addition (delete, publish, big rewrite, paid calls) is asked first
  (`interactive-questions`); do the rest meanwhile.
- "What else is in the list?" is never a question to ask: this call answers it.
