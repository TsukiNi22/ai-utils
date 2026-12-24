#!/bin/bash
# Install / remove / update the global Claude Code context (CLAUDE.md, RTK.md, hooks, helpers).
#
# Usage: ./setup.sh <command> [options]
#        curl -fsSL https://raw.githubusercontent.com/TsukiNi22/ai-utils/main/setup.sh | bash -s -- context <command> ...
#        ./setup.sh context <command> ...   (from the root of the repository)
#
# Commands:
#   install    link (or copy) the files into ~/.claude and ~/.local/bin, merge the hooks and the denied tools in
#              settings.json, turn on the code-mode hooks when the skill is installed, install rtk if it is missing
#   remove     remove what was installed (restore the backups of the replaced files, unmerge the hooks and the
#              denied tools it added, the code-mode hooks as they were before)
#   update     pull the last version (the symlinks follow)
#   status     show what is installed (--json)
#   list       list the files (repo file:installed path)
#
# Options:
#   --copy       copy the files instead of symlinks (default: symlink, edits are live and versioned)
#   --no-rtk     don't install rtk (the RTK.md instructions and the rtk hook need it)
#   --no-hooks   don't merge the hooks in ~/.claude/settings.json (nor the code-mode ones)
#   --no-deny    don't merge the denied tools (permissions.deny) in ~/.claude/settings.json
#   --dry-run    install / remove: write nothing, list every file that would be touched (<stamp>: the date of the run)
#   --json       status and --dry-run: one JSON object with "version": 1 (needs python3); fields: ../readme/json-output.md
#   -h, --help   show this help
#
# Replaced files are saved in ~/.claude/backups/context/ and restored by remove.

set -euo pipefail

RTK_INSTALL="https://raw.githubusercontent.com/rtk-ai/rtk/refs/heads/master/install.sh"

SELF="${BASH_SOURCE[0]}"
REPO="$(cd "$(dirname "$SELF")" && pwd)"
BACKUP="$HOME/.claude/backups/context"
SETTINGS="$HOME/.claude/settings.json"
CODEMODE="$HOME/.claude/skills/code-mode/scripts/codemode.py"
CODEMODE_HOOKS="remind,compress,cap,images" # MCP reminder and compressor, Bash pass (lossless, TSV, cap), images downscaled
MODE="link"; RTK=true; HOOKS=true; DENY=true
COMMAND=""
DRY=false; JSON=false
PLAN=""             # the records of a --dry-run --json
PLANNED=" "         # the folders a dry run already creates

# repo file -> installed path
FILES=(
    "claude/CLAUDE.md:$HOME/.claude/CLAUDE.md"
    "claude/RTK.md:$HOME/.claude/RTK.md"
    "claude/hooks/session-aliases.sh:$HOME/.claude/hooks/session-aliases.sh"
    "claude/hooks/rtk-rewrite.py:$HOME/.claude/hooks/rtk-rewrite.py"
    "bin/sudo-askpass:$HOME/.local/bin/sudo-askpass"
)

usage() { sed -n '2,/^$/p' "$REPO/setup.sh" | sed '$d' | sed 's/^# \{0,1\}//'; exit "${1:-0}"; }

while [[ $# -gt 0 ]]; do
    case "$1" in
        install|remove|update|status|list) COMMAND="$1" ;;
        --copy) MODE="copy" ;;
        --no-rtk) RTK=false ;;
        --no-hooks) HOOKS=false ;;
        --no-deny) DENY=false ;;
        --dry-run) DRY=true ;;
        --json) JSON=true ;;
        -h|--help) usage 0 ;;
        *) echo "Error: unknown argument '$1'" >&2; usage 1 ;;
    esac
    shift
done
[[ -z "$COMMAND" ]] && usage 1
if $DRY && [[ "$COMMAND" != "install" ]] && [[ "$COMMAND" != "remove" ]]; then
    echo "Error: --dry-run is for install and remove" >&2; exit 1
fi
if $JSON; then
    $DRY || [[ "$COMMAND" = "status" ]] || { echo "Error: --json is for status and --dry-run" >&2; exit 1; }
    command -v python3 > /dev/null 2>&1 || { echo "Error: --json needs python3" >&2; exit 1; }
fi

# =========================
# Helpers
# =========================
# The code-mode hooks of the user scope (the skill's own setup writes them): set|restore|check
codemode_hooks() {
    local before="$BACKUP/codemode-hooks.before" flags
    if [[ ! -f "$CODEMODE" ]]; then
        [[ "$1" != "restore" ]] || rm -f "$before"  # nothing to put back: the hooks went with the skill
        echo "code-mode hooks: skill not installed"
        return 0
    fi
    case "$1" in
        set)
            command mkdir -p "$BACKUP"
            [[ -f "$before" ]] || python3 "$CODEMODE" hooks --scope user | sed 's/^.*: //' > "$before"
            echo "code-mode $(python3 "$CODEMODE" hooks --scope user --set "$CODEMODE_HOOKS" | sed "s#^$HOME#~#")" ;;
        restore)
            [[ -f "$before" ]] || return 0
            flags="$(cat "$before")"
            if [[ "$flags" = "no codemode hook" ]]; then python3 "$CODEMODE" hooks --scope user --off > /dev/null
            else python3 "$CODEMODE" hooks --scope user --set "$(echo "$flags" | sed 's/sizes only//; s/ /,/g')" > /dev/null; fi
            rm -f "$before"
            echo "code-mode hooks put back as before: $flags" ;;
        check) python3 "$CODEMODE" hooks --scope user | sed 's/^.*: //' ;;
    esac
}

# Absolute path with its symlinks resolved (readlink -f is missing on the BSD / macOS tools before 12.3)
real_path() {
    local path="$1" link
    while [[ -L "$path" ]]; do
        link="$(readlink "$path")"
        case "$link" in
            /*) path="$link" ;;
            *) path="$(dirname "$path")/$link" ;;
        esac
    done
    if [[ -d "$path" ]]; then (cd -P "$path" && pwd)
    else echo "$(cd -P "$(dirname "$path")" && pwd)/$(basename "$path")"
    fi
}

is_ours() { # <repo file> <target>
    local src="$REPO/$1" dst="$2"
    if [[ -L "$dst" ]]; then [[ "$(real_path "$dst")" = "$(real_path "$src")" ]]
    else [[ -f "$dst" ]] && [[ -f "$dst.context-installed" ]]; fi
}

# Merge (or remove) a fragment of settings (claude/settings.*.json) in ~/.claude/settings.json, never touching the
# other keys: "hooks" (groups added / removed as a whole) and "permissions" lists (entries added; remove takes back
# only the entries this script added, kept in $BACKUP/settings-added.json, never one the user had already)
settings() { # merge|unmerge|check <fragment file>
    python3 - "$1" "$REPO/claude/$2" "$SETTINGS" "$BACKUP/settings-added.json" <<'PY'
import json, os, sys
action, frag_path, path, record_path = sys.argv[1:5]
dry = action.startswith("plan-")  # plan-merge / plan-unmerge: what would be written, nothing written
action = action.replace("plan-", "")
frag = json.load(open(frag_path))
data = json.load(open(path, encoding="utf-8")) if os.path.exists(path) and os.path.getsize(path) else {}
record = json.load(open(record_path)) if os.path.exists(record_path) else {}
def key(h): return json.dumps(h, sort_keys=True)
changed, missing, what = False, 0, []
hooks = data.setdefault("hooks", {})
for event, groups in frag.get("replaces", {}).items():  # older forms of our hooks (the bare rtk hook): out on merge
    current = hooks.get(event, [])
    if action == "merge" and any(key(g) == key(c) for g in groups for c in current):
        current[:] = [c for c in current if all(key(g) != key(c) for g in groups)]; changed = True
for event, groups in frag.get("hooks", {}).items():
    what = what or ["hooks"]
    current = hooks.setdefault(event, [])
    for g in groups:
        present = any(key(g) == key(c) for c in current)
        if action == "merge" and not present: current.append(g); changed = True
        if action == "unmerge" and present: current[:] = [c for c in current if key(c) != key(g)]; changed = True
        if action == "check" and not present: missing += 1
    if not current: del hooks[event]
if not hooks: data.pop("hooks", None)
perms = data.setdefault("permissions", {})
for kind, entries in frag.get("permissions", {}).items():
    what.append(f"permissions.{kind}")
    current = perms.setdefault(kind, [])
    added = record.setdefault(kind, [])
    for entry in entries:
        if action == "merge" and entry not in current: current.append(entry); added.append(entry); changed = True
        if action == "unmerge" and entry in added:
            if entry in current: current.remove(entry); changed = True
            added.remove(entry)
        if action == "check" and entry not in current: missing += 1
    if not current: del perms[kind]
    if not added: del record[kind]
if not perms: data.pop("permissions", None)
label = " + ".join(what) or "nothing"
if action == "check":
    print("merged" if not missing else f"{missing} missing"); sys.exit(0)
if dry:
    def plan(file, detail): print("modify" if os.path.exists(file) else "write", file, detail, sep="\t")
    if changed: plan(path, f"{action} {label}")
    if "permissions" in frag:
        if record: plan(record_path, "the denied tools added by this script")
        elif os.path.exists(record_path): print("remove", record_path, "no entry left", sep="\t")
    sys.exit(0)
if changed:
    os.makedirs(os.path.dirname(path), exist_ok=True)
    json.dump(data, open(path, "w", encoding="utf-8"), indent=2, ensure_ascii=False); open(path, "a").write("\n")
if "permissions" in frag:
    if record: os.makedirs(os.path.dirname(record_path), exist_ok=True); json.dump(record, open(record_path, "w"), indent=2)
    elif os.path.exists(record_path): os.remove(record_path)
done = ("merged into " if action == "merge" else "removed from ") + path
print(f"{label} {done}" if changed else f"{label} already " + ("merged" if action == "merge" else "removed"))
PY
}

# One record of scripts/setup_json.py: a section and its key=value fields, tab separated
record() {
    local field line="$1"
    shift
    for field in "$@"; do
        field="${field//$'\t'/ }"
        line="$line"$'\t'"${field//$'\n'/ }"
    done
    printf '%s\n' "$line"
}

to_json() { python3 "$REPO/../scripts/setup_json.py"; }

# =========================
# Dry run: what install / remove would touch, nothing written
# =========================
# <action> <path> [source=.. | to=.. | detail=..]
plan() {
    local action="$1" path="$2" field suffix=""
    shift 2
    if $JSON; then
        PLAN="$PLAN$(record actions "action=$action" "path=$path" "$@")"$'\n'
        return
    fi
    for field in "$@"; do
        case "$field" in
            source=*) suffix="$suffix <- ${field#source=}" ;;
            to=*) suffix="$suffix -> ${field#to=}" ;;
            detail=*) suffix="$suffix (${field#detail=})" ;;
        esac
    done
    printf '  %-7s %s%s\n' "$action" "$path" "$suffix"
}

plan_mkdir() {
    [[ -d "$1" ]] || [[ "$PLANNED" == *" $1 "* ]] && return 0
    PLANNED="$PLANNED$1 "
    plan mkdir "$1"
}

plan_settings() { # plan-merge|plan-unmerge <fragment file>
    local action path detail lines
    lines="$(settings "$1" "$2")"
    while IFS=$'\t' read -r action path detail; do
        [[ -z "$action" ]] || plan "$action" "$path" "detail=$detail"
    done <<< "$lines"
}

# The code-mode hooks: the files the skill says it would write (the script of the repository: an installed copy may be older)
plan_codemode() { # set|restore
    local script="$REPO/../skills/code-mode/code-mode/scripts/codemode.py" before="$BACKUP/codemode-hooks.before"
    local flags action path lines args
    [[ "$1" = "set" ]] || [[ -f "$before" ]] || return 0
    if [[ "${SETUP_PLAN_CODEMODE:-}" != "installed" ]] && { [[ "${SETUP_PLAN_CODEMODE:-}" = "removed" ]] || [[ ! -f "$CODEMODE" ]]; }; then
        [[ "$1" = "set" ]] || plan remove "$before" "detail=nothing to put back: the hooks go with the skill"
        return 0
    fi
    if [[ "$1" = "set" ]]; then
        [[ -f "$before" ]] || { plan_mkdir "$BACKUP"; plan write "$before"; }
        args=(--set "$CODEMODE_HOOKS")
    else
        flags="$(cat "$before")"
        if [[ "$flags" = "no codemode hook" ]]; then args=(--off)
        else args=(--set "$(echo "$flags" | sed 's/sizes only//; s/ /,/g')"); fi
    fi
    lines="$(PYTHONDONTWRITEBYTECODE=1 python3 "$script" hooks --scope user "${args[@]}" --dry-run)"
    while read -r action path; do
        case "$action" in
            mkdir|write|modify|remove) plan "$action" "$path" "detail=code-mode hooks" ;;
        esac
    done <<< "$lines"
    [[ "$1" = "set" ]] || plan remove "$before"
}

plan_install() {
    local f src dst
    for f in "${FILES[@]}"; do
        src="${f%%:*}"; dst="${f#*:}"
        plan_mkdir "$(dirname "$dst")"
        if is_ours "$src" "$dst"; then
            plan remove "$dst"
            [[ -f "$dst.context-installed" ]] && plan remove "$dst.context-installed"
        elif [[ -e "$dst" ]] || [[ -L "$dst" ]]; then
            plan_mkdir "$BACKUP"
            plan move "$dst" "to=$BACKUP/$(basename "$dst").<stamp>"
        fi
        if [[ "$MODE" = "link" ]]; then plan symlink "$dst" "source=$REPO/$src"
        else plan copy "$dst" "source=$REPO/$src"; plan write "$dst.context-installed"; fi
    done
    if { $HOOKS || $DENY; } && [[ -f "$SETTINGS" ]]; then
        plan_mkdir "$BACKUP"
        plan copy "$BACKUP/settings.json.<stamp>" "source=$SETTINGS"
    fi
    if $HOOKS; then plan_settings plan-merge settings.hooks.json; fi
    if $DENY; then plan_settings plan-merge settings.deny.json; fi
    if $HOOKS; then plan_codemode set; fi
    if $RTK && ! command -v rtk > /dev/null 2>&1; then
        plan run "$HOME/.local/bin/rtk" "source=$RTK_INSTALL" "detail=downloads and runs the rtk installer"
    fi
}

plan_uninstall() {
    local f src dst last
    for f in "${FILES[@]}"; do
        src="${f%%:*}"; dst="${f#*:}"
        is_ours "$src" "$dst" || continue
        plan remove "$dst"
        [[ -f "$dst.context-installed" ]] && plan remove "$dst.context-installed"
        last="$(ls -1 "$BACKUP/$(basename "$dst")."* 2>/dev/null | sort | tail -1 || true)"
        [[ -n "$last" ]] && plan move "$last" "to=$dst" "detail=restores the replaced file"
    done
    if $HOOKS; then plan_settings plan-unmerge settings.hooks.json; fi
    if $DENY; then plan_settings plan-unmerge settings.deny.json; fi
    if $HOOKS; then plan_codemode restore; fi
}

status_json() {
    local f src dst kind state missing flags installed=false active=false
    {
        record . version:json=1 "repository=$REPO" "commit=$(git -C "$REPO" rev-parse --short HEAD 2>/dev/null || echo '?')" \
            "files:json=[]" "settings.path=$SETTINGS"
        for f in "${FILES[@]}"; do
            src="${f%%:*}"; dst="${f#*:}"
            if is_ours "$src" "$dst"; then
                if [[ -L "$dst" ]]; then kind=symlink; else kind=copy; fi
                set -- state=installed "mode=$kind"
            elif [[ -e "$dst" ]]; then set -- state=other_file mode:json=null
            else set -- state=not_installed mode:json=null; fi
            record files "source=$src" "path=$dst" "$@"
        done
        for kind in hooks deny; do
            state="$(settings check "settings.$kind.json")"
            missing=0
            if [[ "$state" != "merged" ]]; then missing="${state%% *}"; state=missing; fi
            record . "settings.$kind.state=$state" "settings.$kind.missing:json=$missing"
        done
        flags=""
        if [[ -f "$CODEMODE" ]]; then
            installed=true
            flags="$(codemode_hooks check)"
            if [[ "$flags" != "no codemode hook" ]]; then active=true; fi
            case "$flags" in "no codemode hook"|"sizes only") flags="" ;; esac
        fi
        record . "code_mode_hooks.skill_installed:json=$installed" "code_mode_hooks.active:json=$active" \
            "code_mode_hooks.flags:words=$flags"
        if command -v rtk > /dev/null 2>&1; then record . rtk.installed:json=true "rtk.version=$(rtk --version)"
        else record . rtk.installed:json=false rtk.version:json=null; fi
    } | to_json
}

# =========================
# Commands
# =========================
if $DRY; then
    if ! $JSON && [[ -z "${SETUP_NESTED:-}" ]]; then echo "Dry run: nothing is written"; fi
    if [[ "$COMMAND" = "install" ]]; then plan_install; else plan_uninstall; fi
    if $JSON; then
        {
            record . version:json=1 "command=$COMMAND" dry_run:json=true "actions:json=[]"
            printf '%s' "$PLAN"
        } | to_json
    fi
    exit 0
fi
if $JSON; then
    status_json
    exit 0
fi

case "$COMMAND" in
    update)
        git -C "$REPO" pull --ff-only
        ;;

    list)
        printf '%s\n' "${FILES[@]}" | sed "s#$HOME#~#"
        printf '%s\n' "claude/settings.hooks.json:~/.claude/settings.json (hooks merged)"
        printf '%s\n' "claude/settings.deny.json:~/.claude/settings.json (permissions.deny merged)"
        ;;

    status)
        echo "Repository: $REPO ($(git -C "$REPO" rev-parse --short HEAD 2>/dev/null || echo '?'))"
        for f in "${FILES[@]}"; do
            src="${f%%:*}"; dst="${f#*:}"
            if is_ours "$src" "$dst"; then state="installed ($([ -L "$dst" ] && echo symlink || echo copy))"
            elif [[ -e "$dst" ]]; then state="other file (not from this repo)"
            else state="not installed"; fi
            printf "  %-34s %s\n" "${dst/#$HOME/\~}" "$state"
        done
        # shellcheck disable=SC2088 # a label shown to the user, not a path
        printf "  %-34s %s\n" "~/.claude/settings.json (hooks)" "$(settings check settings.hooks.json)"
        # shellcheck disable=SC2088 # a label shown to the user, not a path
        printf "  %-34s %s\n" "~/.claude/settings.json (deny)" "$(settings check settings.deny.json)"
        printf "  %-34s %s\n" "code-mode hooks" "$(codemode_hooks check)"
        printf "  %-34s %s\n" "rtk" "$(command -v rtk > /dev/null && rtk --version || echo 'not installed')"
        ;;

    install)
        stamp="$(date +%Y%m%d-%H%M%S)"
        for f in "${FILES[@]}"; do
            src="${f%%:*}"; dst="${f#*:}"
            command mkdir -p "$(dirname "$dst")"
            if is_ours "$src" "$dst"; then rm -f "$dst" "$dst.context-installed"
            elif [[ -e "$dst" ]] || [[ -L "$dst" ]]; then
                command mkdir -p "$BACKUP"
                mv "$dst" "$BACKUP/$(basename "$dst").$stamp"
                echo "  backup: ${dst/#$HOME/\~} -> ${BACKUP/#$HOME/\~}/$(basename "$dst").$stamp"
            fi
            if [[ "$MODE" = "link" ]]; then ln -s "$REPO/$src" "$dst"
            else cp "$REPO/$src" "$dst"; touch "$dst.context-installed"; fi
            echo "  installed ${dst/#$HOME/\~} ($MODE)"
        done
        if { $HOOKS || $DENY; } && [[ -f "$SETTINGS" ]]; then
            command mkdir -p "$BACKUP"
            cp "$SETTINGS" "$BACKUP/settings.json.$stamp"
            echo "  backup: ~/.claude/settings.json -> ${BACKUP/#$HOME/\~}/settings.json.$stamp"
        fi
        if $HOOKS; then echo "  $(settings merge settings.hooks.json)"; fi
        if $DENY; then echo "  $(settings merge settings.deny.json)"; fi
        if $HOOKS; then echo "  $(codemode_hooks set)"; fi
        if $RTK && ! command -v rtk > /dev/null 2>&1; then
            echo "  installing rtk ($RTK_INSTALL)"
            curl -fsSL "$RTK_INSTALL" | sh
        fi
        command -v rtk > /dev/null 2>&1 || echo "  warning: rtk is not installed, the rtk hook changes nothing (install it for compact outputs)"
        ;;

    remove)
        for f in "${FILES[@]}"; do
            src="${f%%:*}"; dst="${f#*:}"
            if is_ours "$src" "$dst"; then
                rm -f "$dst" "$dst.context-installed"
                last="$(ls -1 "$BACKUP/$(basename "$dst")."* 2>/dev/null | sort | tail -1 || true)"
                if [[ -n "$last" ]]; then mv "$last" "$dst"; echo "  restored ${dst/#$HOME/\~} from the backup"
                else echo "  removed ${dst/#$HOME/\~}"; fi
            fi
        done
        if $HOOKS; then echo "  $(settings unmerge settings.hooks.json)"; fi
        if $DENY; then echo "  $(settings unmerge settings.deny.json)"; fi
        if $HOOKS; then echo "  $(codemode_hooks restore)"; fi
        echo "  rtk is kept (remove it with: rm ~/.local/bin/rtk)"
        ;;
esac
