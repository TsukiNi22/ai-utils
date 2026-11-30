tools: execute_luau, list_roblox_studios, run_script_in_play_mode, insert_model
server: *roblox*, *rbx*
connection: shared
---
Roblox Studio: `execute_luau` (legacy server: `run_code`) runs Luau inside Studio, the code mode of this server: the
whole task in ONE Luau (loops, edits) returning a short summary (counts by ClassName, a few paths, what changed), never
a `GetDescendants()` dump, one call per instance or a whole variable printed. Every built-in tool takes `studio_id`
(`list_roblox_studios`: name, studio id, place id), `execute_luau` also `datamodel_type` (Edit, Client, Server). First
run: the ids and the helpers you will repeat (a `lu(code)` calling `execute_luau` with the id, the Luau starting with
`if game.PlaceId ~= <id> then return "WRONG PLACE" end`, the result decoded; a paged read): they persist, so a later
run is a line or two, never a prelude sent again (across sessions: a helpers file of the project, loaded with
`exec(open(path).read())`). Several Studio open: the place the user named, by name, never the first of the list.
Results: JSON comes back decoded (a dict or list: never `json.loads` it; a str may still hold JSON); the server cuts a
result at 100,000 chars, so big reads (sources, trees) go in pages of ~80 KB, each with its total and index. One
`execute_luau` alone: `call` when its result is small, `execute` when it is big (over ~500 chars) and you print a
digest. It is not [ro]: allow_write even to read, a read staying read-only by construction (no property set, Destroy,
reparent). Narrow reads first: `script_grep` (50 matches) or `script_search` (10), `script_read` with a line range,
`search_game_tree` with filters and a depth, `inspect_instance` for one instance; several script edits: one
`multi_edit`. `get_console_output` is the whole log: keep its errors and warnings since your action. Play test:
`start_stop_play` (~7 s), then `get_studio_state` / `get_console_output` / `user_mouse_input` / `user_keyboard_input`
in ONE `execute` loop with a sleep (legacy: one `run_script_in_play_mode`). `screen_capture` is an image: `call` it only
to check by eye. `generate_*` / `upload_image` are slow jobs (`wait_job_finished`): one at a time, never in a pmap.
Another session may edit the same place: read, check and change in ONE `execute_luau` (legacy server: one Studio at a
time). `save_place` and `submit_feedback` only when the user asks.
