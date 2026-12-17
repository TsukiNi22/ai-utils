# Video methods: phases, documents, checks

Each section: the phases in order (each phase ends when its documents are validated), the documents written, the checks
before leaving the phase. Document names refer to `templates/documents.md`.

## classic
1. **Intention**: what the viewer must feel / know / do, audience, length, platform. Documents: brief.
2. **Script**: scenes, dialogue or voice-over, timing per scene (150 words a minute of voice). Documents: script.
3. **Breakdown**: each scene cut into shots (size, angle, movement, lens, duration), then the storyboard of the key
   shots. Documents: shot list, storyboard.
4. **Preparation**: places, people, gear, shooting order grouped by place and light (not the story order), backup
   plan for the weather. Documents: shooting plan, gear checklist.
5. **Shoot**: slate each take (scene / shot / take), 10 s of room tone per place, a master then closer shots, keep the
   axis (180° rule), a good take marked; rushes named `S<scene>_P<shot>_T<take>` and copied twice the same day.
   Documents: shooting log.
6. **Post**: logging (best takes), rough cut on the story, fine cut on the rhythm, colour (correct then grade), sound
   (dialogue clean, music, effects, -14 LUFS for the web), titles and captions, export. Documents: edit checklist,
   export checklist.
Checks: every scene of the script has its shots; every shot of the list was shot (or replaced, noted); the export
plays to the end on the target platform.

## short
1. **Hook and idea**: one idea, the hook of the first 1-3 s written first (a question, a surprise, the result shown
   first), the payoff, the loop back to the start. Documents: brief, script (beats).
2. **Sound**: the sound or song chosen before the shoot; its beats listed with their times. Documents: shot list (one
   shot per beat).
3. **Shoot**: 9:16, the subject in the centre, faces and text out of the platform zones (top 15%, bottom 20%, right
   strip), clean takes of 1-3 s, several of each.
4. **Edit**: a cut every 1-3 s on the beats, no dead frame at the start, burned captions (big, 2-4 words at a time),
   length 7-30 s unless the idea needs more, an end that loops. Documents: edit checklist.
5. **Export**: 1080x1920, 30 or 60 fps, H.264, a version without the music when the sound is added in the app.
   Documents: export checklist.
Checks: the hook is understood with the sound off; nothing important under the platform buttons; the loop is clean.

## interview
1. **Preparation**: the goal, the guest, 8-15 open questions in an order that builds, the facts to check. Documents:
   brief, questions (script).
2. **Set**: A angle (medium shot, eyes on the third line) and B angle (closer, 30° apart); 3-point light (key 45°,
   fill, back light); a quiet place; lavalier + a backup microphone; the guest looks at the interviewer, not the lens
   (unless a face-to-camera piece). Documents: shooting plan, gear checklist.
3. **Shoot**: sound checked with headphones, questions asked so that the answer repeats the question, silences kept,
   B-roll of the place, hands, objects, the subject at work.
4. **Post**: transcript, selection of the best answers (paper edit), edit on the A/B angles and the B-roll over the cuts,
   lower third with name and title, captions. Documents: edit checklist, export checklist.
Checks: every key question has a usable answer; no cut without B-roll or an angle change; names spelled right.

## tutorial
1. **Steps**: the result shown first, then the steps, each one an action the viewer repeats. Documents: brief, script
   (step, action on screen, voice).
2. **Recording**: clean desktop, notifications off, a large font and cursor, one recording per step (OBS or the
   system recorder), 1080p or more, the voice recorded apart or redone after.
3. **Edit**: dead time cut, zooms on what is clicked, the cursor highlighted, chapters, a summary at the end, captions.
   Documents: edit checklist, export checklist.
Checks: the steps redone by someone else from the video alone give the result; every command shown is readable.

## documentary
1. **Subject**: the question the film asks, the people, the places, what may happen. Documents: brief.
2. **Capture**: wide coverage of each moment, sound always on, establishing shots of each place, interviews done as in
   `interview`, notes of what was shot. Documents: shooting log, gear checklist.
3. **Logging**: every rush described with its time codes; the strong moments marked.
4. **Paper edit**: the story written from the logged moments (beginning, conflict, change, end), then the edit follows
   it. Documents: script (paper edit), edit checklist, export checklist.
Checks: every claim of the film is backed by a rush; the rights of every person filmed and every music.

## trailer
1. **Message**: what is sold, to whom, the call to action (wishlist, download, play). Documents: brief.
2. **Music first**: the track chosen, its beats and drops listed with their times; the structure laid on it (hook,
   build, peak, title card, call to action). Documents: script (beats).
3. **Shots**: the gameplay or product moments for each beat listed, then captured (clean HUD or none, smooth camera,
   60 fps when possible). Documents: shot list.
4. **Edit**: cuts on the beats, text cards short (3-5 words), the logo and the call to action at the end, a short
   version and a vertical one when needed. Documents: edit checklist, export checklist.
Checks: the product is understood in the first 5 s; every shot is real footage of the product (or marked as not).

## animation
1. **Script and voice**: script timed, voice-over recorded first (scratch then final). Documents: brief, script.
2. **Style**: style frames (2-3 key images) approved. Documents: storyboard (style notes).
3. **Animatic**: the storyboard timed on the voice, approved before any animation. Documents: storyboard, shot list
   (timings).
4. **Animation**: shot by shot from the animatic, rough then clean, then the sound design and the music. Documents:
   edit checklist, export checklist.
Checks: no shot animated that is not in the approved animatic; the timing still matches the voice.

## ai-video
1. **Brief and look**: the story, the look (references, light, lens, colour), the characters described once and reused
   word for word. Documents: brief.
2. **Prompt board**: per shot a prompt (subject, action, camera, light, style, duration) and its reference images.
   Documents: shot list (prompts), storyboard.
3. **Generation**: several takes per shot, the best one kept, the seed and settings noted; a shot that keeps failing is
   rewritten, not regenerated forever. Documents: shooting log (generations).
4. **Assembly**: consistency checked (faces, clothes, light), compositing and fixes, edit, voice, music, sound, captions.
   Documents: edit checklist, export checklist.
Checks: the same character looks the same in every shot; the licence of the generator allows the use; the video says it
is AI-made when the platform asks it.
