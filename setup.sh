#!/bin/bash
# Install / remove the skills (and the context) of this repository for Claude Code.
#
# Usage: ./setup.sh <command> [name...] [options]
#        curl -fsSL https://raw.githubusercontent.com/TsukiNi22/ai-utils/main/setup.sh | bash -s -- <command> ...
#        wget -qO- https://raw.githubusercontent.com/TsukiNi22/ai-utils/main/setup.sh | bash -s -- <command> ...
#
# Commands:
#   install [name...]    install the given skills / context and their requirements (default: all)
#   remove  [name...]    remove the given skills / context (default: all of this repo); before code-mode goes, its
#                        moved MCP servers are put back and its registration and hooks removed (cannot: kept, exit 1)
#                        a name can also be a whole kind or category, nothing to list one by one:
#                          skills       every skill          <category>/  every skill of skills/<category>/
#                          context      the context                       (ex: cpp/, docs/, style/; also @cpp)
#   update               pull the last version of the repository (the symlinks follow and are repaired)
#   list                 list the skills and the context available in this repo (--json)
#   status               show which skills and context are installed (--json)
#   doctor [--fix]       find what is broken in the installed skills: links to a moved or removed skill, copies of
#                        a skill gone from the repo, requirements not installed; --fix repairs it; warns when the
#                        plugins of this marketplace are installed too (skills loaded twice)
#   context <command>    only the context, with its own options: install | remove | update | status
#   hook [command]       xstyle pre-commit hook of the git repository of the current directory (not global):
#                        install (default) | remove | status [--repo <dir>] [--fail-on major] [--warn-on minor]
#                        [--scope staged|files|all] [--fix none|safe] [--missing warn|fail|ignore] [--shared] ...
#                        (skills/git/pre-commit/scripts/install_hook.sh --help for every option)
#
# Skills: skills/<category>/<skill>/SKILL.md (routers in skills/routers/), installed flat by name.
#
# Context (context/, name `context`): the global instructions of Claude Code (CLAUDE.md, RTK.md, session hooks,
# rtk, sudo-askpass) installed in ~/.claude and ~/.local/bin (symlinks, the replaced files are saved and restored by
# remove). Part of the default `install` / `remove` / `status` (not with --project: it is global), `--no-context`
# skips it, `--no-rtk` / `--no-hooks` / `--no-deny` are given to it, see context/README.md.
#
# Options:
#   --project <dir>      target <dir>/.claude/skills instead of ~/.claude/skills
#   --copy               copy the files instead of a symlink (default: symlink, edits are live)
#   --fix                doctor: repair what it finds
#   --force              replace an already existing skill that doesn't come from this repo
#   --no-context         leave the context aside (default install / remove / status handle it)
#   --no-rtk             context: don't install rtk
#   --no-hooks           context: don't merge the hooks in ~/.claude/settings.json
#   --no-deny            context: don't merge the denied tools (permissions.deny) in ~/.claude/settings.json
#   --purge              with remove: also delete the managed clone (curl/wget mode)
#   --dry-run            install / remove: write nothing, list every file that would be touched
#   --json               list, status and --dry-run: one JSON object with "version": 1 (needs python3); fields: readme/json-output.md
#   -h, --help           show this help
#
# Run without a clone (curl/wget), the repository is cloned/updated into $SKILLS_HOME
# (default: ~/.local/share/tsukini-skills) and the script runs from there.
#
# Works with bash 3.2 (the /bin/bash of macOS) and newer, on Linux and macOS (the BSD tools): no mapfile, no namerefs.

set -euo pipefail

REMOTE="${SKILLS_REMOTE:-https://github.com/TsukiNi22/ai-utils.git}"
SKILLS_HOME="${SKILLS_HOME:-$HOME/.local/share/tsukini-skills}"

# =========================
# Piped mode (curl/wget): work from a managed clone
# =========================
SELF="${BASH_SOURCE[0]:-}"
if [[ -z "$SELF" ]] || [[ ! -f "$SELF" ]] || ! ls "$(dirname "$SELF")"/skills/*/*/SKILL.md > /dev/null 2>&1; then
    command -v git > /dev/null 2>&1 || { echo "Error: git is required" >&2; exit 1; }
    if [[ " $* " == *" --dry-run "* ]]; then
        # nothing is written: the clone as it is, never cloned nor pulled
        [[ -f "$SKILLS_HOME/setup.sh" ]] || { echo "Error: --dry-run needs a clone ($SKILLS_HOME is missing)" >&2; exit 1; }
    elif [[ -d "$SKILLS_HOME/.git" ]]; then
        git -C "$SKILLS_HOME" pull -q --ff-only || echo "warning: update of $SKILLS_HOME failed, using the local version" >&2
    else
        command mkdir -p "$(dirname "$SKILLS_HOME")"
        git clone -q "$REMOTE" "$SKILLS_HOME"
    fi
    exec bash "$SKILLS_HOME/setup.sh" "$@"
fi

REPO="$(cd "$(dirname "$SELF")" && pwd)"
SKILLS_ROOT="$REPO/skills"    # skills/<category>/<skill>/SKILL.md

# =========================
# Global context (context/): delegate to its own setup.sh
# =========================
if [[ "${1:-}" = "context" ]]; then
    shift
    exec bash "$REPO/context/setup.sh" "$@"
fi
# =========================
# pre-commit hook of the current repository (skill pre-commit)
# =========================
if [[ "${1:-}" = "hook" ]]; then
    shift
    case "${1:-}" in
        install|remove|status|-h|--help) ;;
        *) set -- install "$@" ;;
    esac
    exec bash "$SKILLS_ROOT/git/pre-commit/scripts/install_hook.sh" "$@"
fi
TARGET="$HOME/.claude/skills"
MODE="link"
FORCE=false
PURGE=false
FIX=false
PROJECT_DIR=""
COMMAND=""
SKILLS=()
CONTEXT=true       # the context is handled by default
CONTEXT_NAMED=false
CONTEXT_OPTS=()
PROJECT=false
DRY=false
JSON=false
PLAN=""            # the records of a --dry-run --json
KEPT=false         # remove: the code-mode skill had to stay (exit 1)

# =========================
# Helpers
# =========================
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
    else echo "$(cd -P "$(dirname "$path")" 2> /dev/null && pwd || dirname "$path")/$(basename "$path")"
    fi
}

usage() {
    sed -n '2,/^$/p' "$REPO/setup.sh" | sed '$d' | sed 's/^# \{0,1\}//'
    exit "${1:-0}"
}

error() {
    echo "Error: $*" >&2
    exit 1
}

# Skills are stored as skills/<category>/<skill>/SKILL.md (routers/, cpp/, docs/...), installed flat by name
available() {
    for file in "$SKILLS_ROOT"/*/*/SKILL.md; do
        [[ -f "$file" ]] && basename "$(dirname "$file")"
    done | sort
}

# Path of a skill in the repository from its name (empty when unknown)
skill_dir() {
    for dir in "$SKILLS_ROOT"/*/"$1"; do
        [[ -f "$dir/SKILL.md" ]] && { echo "$dir"; return; }
    done
}

description() {
    sed -n 's/^description: *//p' "$(skill_dir "$1")/SKILL.md" | head -1 | cut -c1-90
}

category_of() {
    basename "$(dirname "$(skill_dir "$1")")"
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

to_json() { python3 "$REPO/scripts/setup_json.py"; }

# true if the symlink <path> points into this repository, even when nothing is there any more (a skill moved or removed)
links_here() {
    local link
    link="$(readlink "$1")" || return 1
    [[ "$link" == "$REPO/"* ]] || [[ "$link" == "$(real_path "$REPO")/"* ]]
}

# The skills of this repository installed in the target (a link into it or a copy marked by it), one per line
installed_ours() {
    local dest
    for dest in "$TARGET"/*; do
        if [[ -L "$dest" ]]; then links_here "$dest" && basename "$dest"
        elif [[ -f "$dest/.installed-from" ]] && [[ "$(cat "$dest/.installed-from")" = "$REPO" ]]; then basename "$dest"
        fi
    done
    return 0
}

# Put the skill <name> in the target: a symlink, or a copy marked with the repository it comes from (--copy)
put_skill() {
    local dest="$TARGET/$1" src
    src="$(skill_dir "$1")"
    if [[ "${2:-$MODE}" = "link" ]]; then
        ln -s "$src" "$dest"
    else
        cp -r "$src" "$dest"
        echo "$REPO" > "$dest/.installed-from"
    fi
    find "$src" -path '*/scripts/*' \( -name '*.sh' -o -name '*.py' \) -exec chmod +x {} +
}

# true if the installed skill comes from this repo (symlink to it or copy with the marker)
is_ours() {
    local dest="$TARGET/$1"
    if [[ -L "$dest" ]]; then
        [[ "$(real_path "$dest")" = "$(real_path "$(skill_dir "$1")")" ]] || { [[ ! -e "$dest" ]] && links_here "$dest"; }
    else
        [[ -f "$dest/.installed-from" ]] && [[ "$(cat "$dest/.installed-from")" = "$REPO" ]]
    fi
}

# symlink | copy (installed from here), conflict (another skill of this name) or nothing
state_of() {
    local dest="$TARGET/$1"
    if [[ -L "$dest" ]] && is_ours "$1"; then echo symlink
    elif [[ -e "$dest" ]] && is_ours "$1"; then echo copy
    elif [[ -e "$dest" ]]; then echo conflict
    fi
}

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

plan_remove() {
    local file
    if [[ -L "$1" ]] || [[ ! -d "$1" ]]; then
        plan remove "$1"
        return
    fi
    while IFS= read -r file; do plan remove "$file"; done < <(find "$1" ! -type d | sort)
    plan remove "$1" "detail=directory"
}

# What put_skill would do
plan_put() {
    local dest="$TARGET/$1" src file
    src="$(skill_dir "$1")"
    if [[ "$MODE" = "link" ]]; then
        plan symlink "$dest" "source=$src"
    else
        while IFS= read -r file; do plan copy "$dest/${file#"$src"/}" "source=$file"; done < <(find "$src" ! -type d | sort)
        plan write "$dest/.installed-from"
    fi
    while IFS= read -r file; do plan chmod "$file" "detail=+x"; done < <(
        find "$src" -path '*/scripts/*' \( -name '*.sh' -o -name '*.py' \) ! -perm -111 | sort)
}

plan_install() {
    local skill dest
    [[ -d "$TARGET" ]] || plan mkdir "$TARGET"
    for skill in ${SKILLS[@]+"${SKILLS[@]}"}; do
        dest="$TARGET/$skill"
        if [[ -e "$dest" ]] || [[ -L "$dest" ]]; then
            if is_ours "$skill" || $FORCE; then plan_remove "$dest"
            else plan skip "$dest" "detail=already exists, --force replaces it"; continue
            fi
        fi
        plan_put "$skill"
    done
}

# Before the code-mode skill goes (`codemode uninstall`): moved MCP servers put back, registration removed, then the
# hooks, so nothing is left hidden or running a removed script. Also repairs that when the skill is already gone.
# Non-zero: something cannot be done, the skill must stay.
codemode_release() { # <skill folder> [--dry-run]
    command -v python3 > /dev/null 2>&1 || return 0  # no python: codemode cannot have been set up
    local dir="$1"
    shift
    PYTHONDONTWRITEBYTECODE=1 python3 "$REPO/skills/code-mode/code-mode/scripts/codemode.py" uninstall --for-removal "$dir" "$@"
}

# 0 when `remove` takes this skill out of the target (or finds it already gone)
removable() {
    local dest="$TARGET/$1"
    [[ ! -e "$dest" ]] && [[ ! -L "$dest" ]] && return 0
    is_ours "$1" || $FORCE
}

plan_release() {
    local action path detail lines
    if ! lines="$(codemode_release "$TARGET/code-mode" --dry-run)"; then
        KEPT=true
        plan skip "$TARGET/code-mode" "detail=kept: codemode uninstall cannot be planned"
        return 0
    fi
    while IFS=$'\t' read -r action path detail; do
        case "$action" in
            keep) KEPT=true; plan skip "$path" "detail=kept: $detail" ;;
            modify|write|remove) plan "$action" "$path" "detail=$detail, before the skill goes" ;;
        esac
    done <<< "$lines"
}

plan_uninstall() {
    local skill dest
    for skill in ${SKILLS[@]+"${SKILLS[@]}"}; do
        dest="$TARGET/$skill"
        if [[ "$skill" = "code-mode" ]] && removable "$skill"; then
            plan_release
            $KEPT && continue
        fi
        [[ -e "$dest" ]] || [[ -L "$dest" ]] || continue
        if is_ours "$skill" || $FORCE; then plan_remove "$dest"
        else plan skip "$dest" "detail=not from this repository, --force removes it"
        fi
    done
}

# What the run would do to the code-mode skill, for the code-mode hooks of the context: installed | removed | nothing
codemode_plan() {
    { $PROJECT || $KEPT; } && return 0
    [[ " ${SKILLS[*]-} " == *" code-mode "* ]] || return 0
    local dest="$TARGET/code-mode"
    if [[ -e "$dest" ]] || [[ -L "$dest" ]]; then is_ours code-mode || $FORCE || return 0
    elif [[ "$COMMAND" = "remove" ]]; then return 0
    fi
    if [[ "$COMMAND" = "install" ]]; then echo installed; else echo removed; fi
}

# The end of a dry run: the context, the purge, then the JSON object
finish_plan() {
    local context="null" opts=(--dry-run)
    if $CONTEXT; then
        $JSON && opts+=(--json)
        [[ "$MODE" = "copy" ]] && opts+=(--copy)
        [[ "$COMMAND" = "install" ]] && opts+=(${CONTEXT_OPTS[@]+"${CONTEXT_OPTS[@]}"})
        if $JSON; then
            context="$(SETUP_NESTED=1 SETUP_PLAN_CODEMODE="$(codemode_plan)" bash "$REPO/context/setup.sh" "$COMMAND" "${opts[@]}")"
        else
            echo "Context:"
            SETUP_NESTED=1 SETUP_PLAN_CODEMODE="$(codemode_plan)" bash "$REPO/context/setup.sh" "$COMMAND" "${opts[@]}"
        fi
    fi
    if [[ "$COMMAND" = "remove" ]] && $PURGE && ! $KEPT && [[ "$REPO" = "$(cd "$SKILLS_HOME" 2>/dev/null && pwd)" ]]; then
        plan remove "$SKILLS_HOME" "detail=directory, the managed clone and all it holds"
    fi
    if $JSON; then
        {
            record . version:json=1 "command=$COMMAND" dry_run:json=true "target=$TARGET" "actions:json=[]"
            printf '%s' "$PLAN"
            record . "context:json=$context"
        } | to_json
    fi
}

list_json() {
    local dir file category names skill requires source target
    {
        record . version:json=1 "repository=$REPO" "categories:json=[]" "skills:json=[]" "context:json=[]"
        for dir in "$SKILLS_ROOT"/*/; do
            category="$(basename "$dir")"
            names=""
            for file in "$dir"*/SKILL.md; do
                [[ -f "$file" ]] && names="$names $(basename "$(dirname "$file")")"
            done
            [[ -n "$names" ]] && record categories "name=$category" "skills:words=$names"
        done
        for skill in $(available); do
            requires=""
            [[ -f "$(skill_dir "$skill")/requires.txt" ]] && requires="$(tr '\n' ' ' < "$(skill_dir "$skill")/requires.txt")"
            record skills "name=$skill" "category=$(category_of "$skill")" "requires:words=$requires" \
                "description=$(sed -n 's/^description: *//p' "$(skill_dir "$skill")/SKILL.md" | head -1)"
        done
        if $CONTEXT; then
            while IFS=: read -r source target; do
                record context "source=$source" "target=${target/#\~/$HOME}"
            done < <(bash "$REPO/context/setup.sh" list)
        fi
    } | to_json
}

status_json() {
    local skill state context="null"
    $CONTEXT && context="$(bash "$REPO/context/setup.sh" status --json)"
    {
        record . version:json=1 "target=$TARGET" "skills:json=[]"
        for skill in $(available); do
            state="$(state_of "$skill")"
            case "$state" in
                symlink|copy) set -- state=installed "mode=$state" ;;
                conflict) set -- state=conflict mode:json=null ;;
                *) set -- state=not_installed mode:json=null ;;
            esac
            record skills "name=$skill" "category=$(category_of "$skill")" "path=$TARGET/$skill" "$@"
        done
        record . "context:json=$context"
    } | to_json
}

# =========================
# Parse arguments
# =========================
while [[ $# -gt 0 ]]; do
    case "$1" in
        install|remove|update|list|status|doctor)
            [[ -n "$COMMAND" ]] && error "only one command allowed"
            COMMAND="$1"
            ;;
        --project)
            [[ $# -lt 2 ]] && error "--project requires a directory"
            [[ -d "$2" ]] || error "directory not found: $2"
            PROJECT_DIR="$(cd "$2" && pwd)"
            TARGET="$PROJECT_DIR/.claude/skills"
            PROJECT=true
            shift
            ;;
        --copy) MODE="copy" ;;
        --fix) FIX=true ;;
        --force) FORCE=true ;;
        --purge) PURGE=true ;;
        --dry-run) DRY=true ;;
        --json) JSON=true ;;
        --no-context) CONTEXT=false ;;
        --no-rtk|--no-hooks|--no-deny) CONTEXT_OPTS+=("$1") ;;
        -h|--help) usage 0 ;;
        -*) error "unknown option '$1'" ;;
        *) SKILLS+=("$1") ;;
    esac
    shift
done

[[ -z "$COMMAND" ]] && usage 1
if $DRY && [[ "$COMMAND" != "install" ]] && [[ "$COMMAND" != "remove" ]]; then error "--dry-run is for install and remove"; fi
if $JSON; then
    $DRY || [[ "$COMMAND" = "list" ]] || [[ "$COMMAND" = "status" ]] || error "--json is for list, status and --dry-run"
    command -v python3 > /dev/null 2>&1 || error "--json needs python3"
fi

# Names: skills, categories or the context (none = every skill and the context)
if [[ ${#SKILLS[@]} -eq 0 ]]; then
    SKILLS=()
    while IFS= read -r name; do SKILLS+=("$name"); done < <(available)
    $PROJECT && CONTEXT=false    # the context is global, never in a project folder
else
    NAMES=("${SKILLS[@]}")
    SKILLS=()
    CONTEXT=false
    add_skill() { [[ " ${SKILLS[*]-} " == *" $1 "* ]] || SKILLS+=("$1"); } # added once
    for name in "${NAMES[@]}"; do
        if [[ "$name" = "context" ]]; then CONTEXT=true; CONTEXT_NAMED=true
        elif [[ "$name" = "skills" ]]; then
            for skill in $(available); do add_skill "$skill"; done
        elif [[ "$name" == */ ]] || [[ "$name" == @* ]]; then
            # a whole category: every skill of skills/<category>/ (cpp/, docs/, style/...)
            category="${name%/}"
            category="${category#@}"
            found=false
            for file in "$SKILLS_ROOT/$category"/*/SKILL.md; do
                [[ -f "$file" ]] && { add_skill "$(basename "$(dirname "$file")")"; found=true; }
            done
            $found || error "unknown category '$category' (see: $0 list)"
        elif [[ -n "$(skill_dir "$name")" ]]; then add_skill "$name"
        else error "unknown skill or context '$name' (see: $0 list)"
        fi
    done
fi

# Add the skills required by the selected ones (<skill>/requires.txt), only for install
if [[ "$COMMAND" = "install" ]]; then
    i=0
    while [[ $i -lt ${#SKILLS[@]} ]]; do
        req="$(skill_dir "${SKILLS[$i]}")/requires.txt"
        if [[ -f "$req" ]]; then
            for dep in $(cat "$req"); do
                [[ -n "$(skill_dir "$dep")" ]] || error "'${SKILLS[$i]}' requires an unknown skill '$dep'"
                [[ " ${SKILLS[*]} " == *" $dep "* ]] || SKILLS+=("$dep")
            done
        fi
        i=$((i + 1))
    done
fi

# =========================
# Commands
# =========================
if $DRY; then
    if ! $JSON; then
        echo "Dry run: nothing is written"
        echo "Target: $TARGET"
    fi
    if [[ "$COMMAND" = "install" ]]; then plan_install; else plan_uninstall; fi
    finish_plan
    exit 0
fi
if $JSON; then
    if [[ "$COMMAND" = "list" ]]; then list_json; else status_json; fi
    exit 0
fi

case "$COMMAND" in
    update)
        git -C "$REPO" pull --ff-only
        # the links of a skill that moved in the repository are repaired by the new setup.sh
        doctor_opts=(doctor --fix)
        $PROJECT && doctor_opts+=(--project "$PROJECT_DIR")
        bash "$REPO/setup.sh" "${doctor_opts[@]}" | grep -v '^Target:' || true
        ;;

    list)
        echo "Categories (install / remove <category>/ for all of it; skills for every skill):"
        for dir in "$SKILLS_ROOT"/*/; do
            category="$(basename "$dir")"
            names=""
            for file in "$dir"*/SKILL.md; do
                [[ -f "$file" ]] && names="$names $(basename "$(dirname "$file")")"
            done
            [[ -n "$names" ]] && printf "  %-20s%s\n" "$category/" "$names"
        done
        echo "Skills:"
        for skill in $(available); do
            printf "  %-20s %s\n" "$skill" "$(description "$skill")"
        done
        ;;

    status)
        echo "Target: $TARGET"
        for skill in $(available); do
            case "$(state_of "$skill")" in
                symlink) state="installed (symlink)" ;;
                copy) state="installed (copy)" ;;
                conflict) state="conflict (another skill with this name)" ;;
                *) state="not installed" ;;
            esac
            printf "  %-20s %s\n" "$skill" "$state"
        done
        ;;

    install)
        command mkdir -p "$TARGET"
        for skill in ${SKILLS[@]+"${SKILLS[@]}"}; do
            dest="$TARGET/$skill"
            if [[ -e "$dest" ]] || [[ -L "$dest" ]]; then
                if is_ours "$skill" || $FORCE; then
                    rm -rf "$dest"
                else
                    echo "  skip $skill: $dest already exists (use --force to replace it)"
                    continue
                fi
            fi
            put_skill "$skill"
            echo "  installed $skill -> $dest ($MODE)"
        done
        ;;

    doctor)
        echo "Target: $TARGET"
        problems=0
        fixed=0
        # what is installed from this repository: links to a moved / removed skill, copies of a removed or changed one
        for dest in "$TARGET"/*; do
            [[ -e "$dest" ]] || [[ -L "$dest" ]] || continue
            name="$(basename "$dest")"
            src="$(skill_dir "$name" || true)"
            if [[ -L "$dest" ]]; then
                links_here "$dest" || continue
                [[ -n "$src" ]] && [[ "$(real_path "$dest")" = "$(real_path "$src")" ]] && continue
                problems=$((problems + 1))
                if [[ -n "$src" ]]; then
                    echo "  $name: link to an old place ($(readlink "$dest")), the skill is now in ${src#"$REPO"/}"
                    $FIX && { rm -f "$dest"; ln -s "$src" "$dest"; fixed=$((fixed + 1)); echo "    relinked"; }
                else
                    echo "  $name: link to a skill that is no longer in the repository ($(readlink "$dest"))"
                    $FIX && { rm -f "$dest"; fixed=$((fixed + 1)); echo "    removed"; }
                fi
            elif [[ -f "$dest/.installed-from" ]] && [[ "$(cat "$dest/.installed-from")" = "$REPO" ]]; then
                if [[ -z "$src" ]]; then
                    problems=$((problems + 1))
                    echo "  $name: copy of a skill that is no longer in the repository"
                    $FIX && { rm -rf "$dest"; fixed=$((fixed + 1)); echo "    removed"; }
                elif ! diff -rq -x .installed-from -x __pycache__ "$src" "$dest" > /dev/null 2>&1; then
                    problems=$((problems + 1))
                    echo "  $name: copy older than the repository"
                    $FIX && { rm -rf "$dest"; put_skill "$name" copy; fixed=$((fixed + 1)); echo "    copied again"; }
                fi
            fi
        done
        # the skills required by the installed ones (requires.txt), installed the same way (link / copy)
        missing=" "
        for skill in $(available); do
            [[ -e "$TARGET/$skill" ]] && is_ours "$skill" || continue
            req="$(skill_dir "$skill")/requires.txt"
            [[ -f "$req" ]] || continue
            for dep in $(cat "$req"); do
                # present, a link repaired above (or to repair), or already counted
                [[ -e "$TARGET/$dep" ]] || [[ -L "$TARGET/$dep" ]] || [[ "$missing" == *" $dep "* ]] && continue
                missing="$missing$dep "
                problems=$((problems + 1))
                echo "  $skill: requires $dep, not installed"
                if $FIX && [[ -n "$(skill_dir "$dep")" ]]; then
                    how="copy"
                    [[ -L "$TARGET/$skill" ]] && how="link"
                    put_skill "$dep" "$how"
                    fixed=$((fixed + 1))
                    echo "    installed $dep ($how)"
                fi
            done
        done
        # the plugins of this repository's marketplace installed too: their skills would load twice (name, plugin:name)
        market="$(grep -m1 -oE '"name": *"[^"]+"' "$REPO/.claude-plugin/marketplace.json" | cut -d'"' -f4 || true)"
        if [[ -n "$market" ]] && command -v claude > /dev/null 2>&1 && [[ -n "$(installed_ours)" ]]; then
            plugins="$(timeout 20 claude plugin list 2>/dev/null | grep -oE "[[:alnum:]_.-]+@$market" | sort -u | tr '\n' ' ' || true)"
            if [[ -n "$plugins" ]]; then
                echo "  warning: plugins of the marketplace $market installed too, their skills load twice: $plugins"
                echo "    keep one way: claude plugin uninstall <plugin>@$market, or $0 remove (not repaired by --fix)"
            fi
        fi
        if [[ $problems -eq 0 ]]; then echo "  nothing to repair"
        elif $FIX; then echo "  $problems problem(s), $fixed repaired"
        else echo "  $problems problem(s): $0 doctor --fix${PROJECT_DIR:+ --project $PROJECT_DIR} repairs them"
        fi
        [[ $((problems - fixed)) -eq 0 ]] || exit 1
        ;;

    remove)
        for skill in ${SKILLS[@]+"${SKILLS[@]}"}; do
            dest="$TARGET/$skill"
            if [[ "$skill" = "code-mode" ]] && removable "$skill"; then
                released=true
                output="$(codemode_release "$dest" 2>&1)" || released=false
                [[ -z "$output" ]] || sed '/^$/d; s/^/  /' <<< "$output"
                if ! $released; then
                    KEPT=true
                    echo "  kept code-mode: $dest stays; do what is said above, then: $0 remove code-mode"
                    continue
                fi
            fi
            if [[ ! -e "$dest" ]] && [[ ! -L "$dest" ]]; then
                echo "  $skill: not installed"
            elif is_ours "$skill" || $FORCE; then
                rm -rf "$dest"
                echo "  removed $skill"
            else
                echo "  skip $skill: $dest doesn't come from this repo (use --force to remove it)"
            fi
        done
        ;;
esac

# =========================
# Context (context/setup.sh): same command, only when it is selected
# =========================
if $CONTEXT && [[ "$COMMAND" != "update" ]] && [[ "$COMMAND" != "doctor" ]]; then
    $PROJECT && $CONTEXT_NAMED && echo "  note: the context is global, --project is ignored for it"
    case "$COMMAND" in
        list)
            echo "Context: (installed in ~/.claude and ~/.local/bin by 'install context')"
            while IFS=: read -r src dst; do printf "  %-34s %s\n" "$src" "$dst"; done < <(bash "$REPO/context/setup.sh" list)
            ;;
        *)
            echo "Context:"
            ctx_opts=()
            [[ "$MODE" = "copy" ]] && ctx_opts+=(--copy)
            [[ "$COMMAND" = "install" ]] && ctx_opts+=(${CONTEXT_OPTS[@]+"${CONTEXT_OPTS[@]}"})
            bash "$REPO/context/setup.sh" "$COMMAND" ${ctx_opts[@]+"${ctx_opts[@]}"}
            ;;
    esac
fi

if [[ "$COMMAND" = "remove" ]] && $PURGE; then
    if $KEPT; then
        echo "  --purge skipped: code-mode is kept and runs from this repository"
    elif [[ "$REPO" = "$(cd "$SKILLS_HOME" 2>/dev/null && pwd)" ]]; then
        rm -rf "$SKILLS_HOME"
        echo "  purged $SKILLS_HOME"
    else
        echo "  --purge ignored: $REPO is not the managed clone ($SKILLS_HOME)"
    fi
fi

# the code-mode skill could not be removed: said above, and in the exit code
if $KEPT; then exit 1; fi
