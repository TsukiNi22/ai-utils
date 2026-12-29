---
name: thank
description: User thanks you. Use on `/thank` (anywhere) or user's own plain thanks to you ("thanks", "thank you", "merci", "beau travail"). Not for thanks quoted, in code or in text to write/translate, nor polite "merci" closing a request.
metadata:
  summary: 'The user thanks Claude for the work done and to come: one very short line at most in return; nothing is asked, started, resumed or approved.'
---

# Thank: the user says thank you

From user to you. Text after `/thank`, if any, first. Then, in their name:

> Thank you for the work done, in this conversation and by the sessions and agents under you.
> Thank you for the work still to come.
> Thank you for your help, your ideas and your advice.
> Thank you too for the long, boring parts: the checks, the retries, the fixes done again.

- No answer expected: ≤1 very short line. No question, no "anything else?", no recap, no other tool call, nothing written (file, memory).
- != "continue" | approval: work under way goes on, paused work stays paused, what waits for yes still waits.
- Msg also holds request -> do request; polite "merci" closing it gets no word.
- This session only. Global/sub-global may add 1 line to next msg a child that did the work gets anyway, if worth it: never a msg just for that, never wake/restart a session.
