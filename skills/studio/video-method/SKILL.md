---
name: video-method
description: Choose video shoot/production method & keep it until chat ends - method picked in questions popup (classic pre-production / shoot / post, vertical short, interview or talking head, tutorial or screen capture, documentary / run and gun, trailer or gameplay promo, animation / motion design, AI-generated video) or user's own method, restated as short numbered rules & confirmed, then followed step by step writing each step's documents (brief, script, shot list, storyboard, shooting plan, checklists) + one-line reminder; changed on request, saved only when asked. Use whenever user plans, shoots or directs a video - /video-method, "plan a video shoot", "how do I shoot this", "video production method", "méthode de tournage", "organise le tournage", "réalisation vidéo", "prépare le tournage", "fais le découpage", "shot list". Agent work methods -> work-method.
metadata:
  summary: 'Picks the method of a video shoot / production in the popup (classic 3 phases, vertical short, interview, tutorial / screen capture, documentary, trailer / gameplay, animation, AI-generated) or the user''s own one restated and confirmed, then follows it step by step for the chat, writing the documents of each step (brief, script, shot list, storyboard, shooting plan, checklists) with a one-line reminder.'
---

# Video method: one way of shooting, kept for the whole chat

`SKILL_DIR` = dir of this file. User picks **how** video is made; from then chat follows that method step by step & writes docs each step needs, until user changes it. Standalone: needs no other skill to plan, shoot or finish video.

## 1. Choose
- Request names a method (table name, "un short", "une interview") or gives own text -> take it.
- Else one popup (`interactive-questions`), French labels, skip each question the request answers:
  1. **"Quelle méthode de tournage ?"** - table methods, each w/ phases as `preview`, best fit for request first `(Recommended)`; *Other* = user's own method.
  2. Brief: goal & audience, length, platform & ratio (16:9, 9:16, 1:1), gear (camera, phone, screen capture, none: animation / AI), deadline; options w/ sensible default first.
  3. Last question of same popup: **"Garder cette méthode pour la suite ?"** - *Ce chat seulement (Recommended)* / *Ce projet* (`## Video method` section in project's `CLAUDE.md`) / *Partout* (user memory).
- **Own method**: restate as <=8 short numbered steps (keep its words for what matters), show in popup (*OK* / *Corriger*), apply after OK.
- State once what holds now: `Method: <name> - <phases in one line>`.

## 2. Methods
Phases, docs & checks per method: [`reference/methods.md`](reference/methods.md) (read only chosen method's section).

| Method | For | Core |
|---|---|---|
| `classic` | film, clip, ad, anything planned | pre-production (intention, script, shot list, storyboard, shooting plan) → shoot (coverage, slate, named rushes, backup) → post (logging, edit, colour, sound, export) |
| `short` | TikTok / Reels / Shorts | hook in first 1-3 s, one idea, cuts on sound beats, burned captions, 9:16 safe zones, loop |
| `interview` | interview, talking head, testimony | prepared questions, A & B angles, 3-point light, lavalier sound, B-roll to cover cuts |
| `tutorial` | screen capture, demo, course | step script, one recording/sequence, voice-over redone clean, cursor zooms, chapters |
| `documentary` | documentary, event, run and gun | little planning, wide capture, story built in edit (logging, paper edit) |
| `trailer` | game/product promo, gameplay | music beats first, gameplay shots listed & captured, text cards, call to action |
| `animation` | animation, motion design, explainer | script → animatic (timed storyboard) approved first → animation → sound; nothing animated before animatic |
| `ai-video` | AI-generated video | prompt board/shot, generations, selection, character & light consistency, compositing, edit |

## 3. Documents
- One Markdown file/doc in project `video/` folder (or folder user gives), numbered in method order: `01-brief.md`, `02-script.md`, `03-shot-list.md`...
- Skeletons: [`templates/documents.md`](templates/documents.md); only chosen method's docs, filled from brief & answers, nothing invented: missing fact -> ask or mark `TBD`.
- Doc shown in few lines (content, path), not pasted whole; user validates step's docs before next step.

## 4. Keep to it for the rest of the chat
- Every later chat request goes through method: no step skipped nor merged w/ next unless user says so.
- **Reminder, minimal**: start each answer working on video w/ one short tag `[<method> · <step>]` (ex: `[classic · shot list]`), nothing more. Step skipped by mistake -> say so in one line & do it.
- Practical advice (light, sound, framing, export settings) stays within current step & brief's gear.

## 5. Change or save
- "change de méthode", "autre méthode", `/video-method` again -> popup again; already-written docs stay, new method takes over from step where it starts.
- Saved only per question 3 answer (project `CLAUDE.md` or memory), phases in one line; never on its own.
