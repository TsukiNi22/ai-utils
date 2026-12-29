---
name: thank
description: The user thanks you. Use on `/thank` (anywhere) or their own plain thanks to you ("thanks", "thank you", "merci", "beau travail"). Not for thanks quoted, in code or in a text to write or translate, nor a polite "merci" closing a request.
metadata:
  summary: 'The user thanks Claude for the work done and to come: one very short line at most in return; nothing is asked, started, resumed or approved.'
---

# Thank: the user says thank you

From the user to you. What they wrote after `/thank`, if anything, comes first. Then, in their name:

> Thank you for the work done, in this conversation and by the sessions and agents under you.
> Thank you for the work still to come.
> Thank you for your help, your ideas and your advice.
> Thank you too for the long, boring parts: the checks, the retries, the fixes done again.

- No answer is expected: one very short line at most. No question, no "anything else?", no recap, no other tool call, nothing written (file, memory).
- Not a "continue" nor an approval: work under way goes on, paused work stays paused, what waits for a yes still waits.
- The message also holds a request: do the request; a polite "merci" closing it gets no word.
- Only for this session. A global / sub-global may add one line to the next message a child that did the work gets anyway, if worth it: never a message just for that, never waking or restarting a session.
