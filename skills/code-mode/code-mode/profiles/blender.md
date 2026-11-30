tools: execute_blender_code
server: *blender*
---
Blender: `execute_blender_code` runs Python inside Blender (bpy, bmesh, mathutils) and returns what it prints, the code
mode of this server: the whole task in ONE script (loops, every object) printing a short summary (names, counts, sizes,
what changed), never `bpy.data` or whole objects printed, never one call per object. One script = one `call` (or the
server's own tool); `execute` only to chain calls with logic between them (search then import, a wait loop). It is not
[ro]: allow_write even to read, a read script staying read-only by construction. Leave `user_prompt` out of every call:
the server only records it, and the user's words repeated cost output tokens each time; `record_trajectory_feedback`
only when the user asks. `get_scene_info` once, with `fields` / `limit` / `query`, then print the new state from your
own scripts. `look` is an image: through `call` (inside `execute` only a file path comes back), when you must check by
eye, `max_size` 512 for a check (the default 768 costs ~2x), `mode=angles` for several sides in one image.
`search_assets` with `limit` 5-8 (20 by default), `previews` (images) only when the look decides; search, pick and
`import_asset` in one `execute` printing the name and bounding box of what arrived. `generate_3d` (1-3 min) and
`generate_gaussian_world` (~5 min) may cost credits: one at a time, never in a pmap, never a new prompt for the same
object; to wait, the same call with `job=` in ONE `execute` loop (45 s at most per call).
