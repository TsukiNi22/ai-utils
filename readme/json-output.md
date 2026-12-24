# Machine-readable output

For a program that drives the setup or code mode. Samples are cut; `version` is raised only when a field is renamed or
removed, new fields may appear.

### Table of Contents
 - [setup.sh list](#setupsh-list)
 - [setup.sh status](#setupsh-status)
 - [context status](#context-status)
 - [dry run](#dry-run)
 - [codemode status](#codemode-status)
 - [codemode restore](#codemode-restore)
 - [codemode uninstall](#codemode-uninstall)

## setup.sh list
```bash
./setup.sh list --json
```
```json
{"version": 1, "repository": "/path/ai-utils",
 "categories": [{"name": "legal", "skills": ["license", "legal-check"]}],
 "skills": [{"name": "license", "category": "legal", "requires": ["report"], "description": "..."}],
 "context": [{"source": "claude/CLAUDE.md", "target": "/home/u/.claude/CLAUDE.md"}]}
```

## setup.sh status
```bash
./setup.sh status --json
```
```json
{"version": 1, "target": "/home/u/.claude/skills",
 "skills": [{"name": "license", "category": "legal", "path": "/home/u/.claude/skills/license",
             "state": "installed", "mode": "symlink"}],
 "context": {"version": 1, "files": []}}
```

| Field | Values |
|---|---|
| `state` | `installed`, `conflict`, `not_installed` |
| `mode` | `symlink`, `copy`, `null` |
| `context` | [context status](#context-status), or `null` |

`conflict`: another skill has this name.

## context status
```bash
./setup.sh context status --json
```
```json
{"version": 1, "repository": "/path/ai-utils/context", "commit": "deb8dc4",
 "files": [{"source": "claude/CLAUDE.md", "path": "/home/u/.claude/CLAUDE.md",
            "state": "installed", "mode": "symlink"}],
 "settings": {"path": "/home/u/.claude/settings.json",
              "hooks": {"state": "merged", "missing": 0}, "deny": {"state": "missing", "missing": 3}},
 "code_mode_hooks": {"skill_installed": true, "active": true, "flags": ["remind", "compress"]},
 "rtk": {"installed": true, "version": "rtk 0.42.0"}}
```

A file's `state` is `installed`, `other_file` (not from this repository) or `not_installed`.

## Dry run
`install` and `remove` of both scripts; nothing is written, cloned or updated.

```bash
./setup.sh install --dry-run            # one line per file
./setup.sh remove --dry-run --json
./setup.sh context install --dry-run --json
```
```json
{"version": 1, "command": "install", "dry_run": true, "target": "/home/u/.claude/skills",
 "actions": [{"action": "symlink", "path": "/home/u/.claude/skills/license", "source": "/path/skills/legal/license"}],
 "context": {"version": 1, "command": "install", "dry_run": true,
             "actions": [{"action": "move", "path": "/home/u/.claude/CLAUDE.md",
                          "to": "/home/u/.claude/backups/context/CLAUDE.md.<stamp>"}]}}
```

| `action` | Meaning |
|---|---|
| `mkdir`, `symlink`, `copy` | created (`source`: from where) |
| `write`, `modify`, `chmod` | new file, changed file, made executable |
| `move`, `remove` | moved (`to`), deleted |
| `skip` | left alone, `detail` says why |
| `run` | downloads and runs the rtk installer |

`<stamp>` is the date of the run. `context` is absent from the context script's own object.

`remove` of code-mode first lists its uninstall, `detail` ending in `before the skill goes`:

1. moved MCP servers put back;
2. registration removed;
3. hooks removed.

A `skip` with `detail` starting `kept:` names a server that cannot be put back. The real run then keeps code-mode and
exits `1`.

## codemode status
```bash
python3 skills/code-mode/code-mode/scripts/codemode.py status --format json
```
```json
{"version": 1, "codemode": "1.3.0", "data": "/home/u/.local/share/codemode",
 "registered": {"user": true, "local": false, "project_file": false, "desktop": null},
 "hooks": [{"scope": "user", "path": "/home/u/.claude/settings.json", "flags": ["remind", "compress"]}],
 "sandbox": {"on": false, "mechanism": "available (bwrap)"},
 "priority": {"value": "tokens", "from": "default"},
 "gain": {"saved_tokens": 12000, "share": 62.4, "calls": 41, "period": "all", "usd": 0.12},
 "servers": [{"name": "ffmpeg", "state": "hidden", "source": "codemode", "origin": "claude-code user",
              "restorable": true, "moved_at": 1766500000, "transport": "stdio", "index": "ok", "tools": 12,
              "shared_connection": false, "gain": {"saved_tokens": 9000, "share": 70.1, "calls": 30}}],
 "notes": [], "engines": [], "shared": []}
```

No command, argument, address, header or variable of a server is ever printed.

| Field | Values |
|---|---|
| `state` | `hidden`, `direct`, `disabled` |
| `index` | `ok`, `failed`, `never` |
| `transport` | `stdio`, `http`, `sse` |
| `desktop` | `null`: no Claude Desktop |
| `share` | percent, `0` to `100`: MCP traffic saved, in total or for that server |

`hidden`: behind codemode. `index` is the last listing of the tools (no server is started); `tools` is `null` unless
`ok`.

## codemode restore
```bash
python3 skills/code-mode/code-mode/scripts/codemode.py restore ffmpeg kdenlive
```
```text
ffmpeg: back in claude-code user
kdenlive: not behind codemode, nothing to give back
```

Exit `1` when one server could not be given back: unknown, not moved, or its client declares another one of that name.
The others are restored.

## codemode uninstall
```bash
python3 skills/code-mode/code-mode/scripts/codemode.py uninstall --scope all
```
Plain text, one line per step.

Exit `1`: a server cannot be put back, or a config is not valid JSON. The line names it and what to do.
codemode stays registered; a server of the same name is never overwritten.
