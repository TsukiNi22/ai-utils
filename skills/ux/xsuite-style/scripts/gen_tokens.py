#!/usr/bin/env python3
"""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""

 ██╗  ██╗ █████╗ ██████╗ ████████╗ █████╗ ███╗   ██╗██╗ █████╗
 ╚██╗██╔╝██╔══██╗██╔══██╗╚══██╔══╝██╔══██╗████╗  ██║██║██╔══██╗
  ╚███╔╝ ███████║██████╔╝   ██║   ███████║██╔██╗ ██║██║███████║
  ██╔██╗ ██╔══██║██╔══██╗   ██║   ██╔══██║██║╚██╗██║██║██╔══██║
 ██╔╝ ██╗██║  ██║██║  ██║   ██║   ██║  ██║██║ ╚████║██║██║  ██║
 ╚═╝  ╚═╝╚═╝  ╚═╝╚═╝  ╚═╝   ╚═╝   ╚═╝  ╚═╝╚═╝  ╚═══╝╚═╝╚═╝  ╚═╝

Edition:
##  23/12/2026 by TsukiNi

File Name:
##  gen_tokens.py

File Description:
##  Regenerate the token files of the skill from libx/design:
##  gen_tokens.py [--design <libx/design>] [--check]
"""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""

##### Import #####
# Import that can't be in the try
from sys import exit, stderr

# Import that can be checked
try:
    from argparse import ArgumentParser, Namespace # Used to read the command line
    from subprocess import run # Used to get the commit of the values
    from pathlib import Path # Used to read & write files
    from os import environ # Used to find libx
    import json # Used to read the design & write the tokens
    import re # Used to mask the commit in the check
except ImportError as e:
    stderr.write(f"Import Error ({__file__}): {e}\n")
    exit(255)

# Check if the program is call and not imported
if __name__ != "__main__":
    stderr.write(f"The {__file__} can only be executed and not imported!\n")
    exit(255)

##### Const #####
TEMPLATES: Path = Path(__file__).resolve().parent.parent / "templates"
DEFAULT_LIBX: Path = Path.home() / "personal_delivery" / "xsuite" / "libx"
SOURCES: tuple[str, str] = ("colors.json", "metrics.json")
CONTRAST_MIN: float = 4.5
SCHEMES: tuple[str, str] = ("light", "dark")

# Role of each color and its index in a 16 colors terminal (light, dark), -1 = the default color of the terminal
ROLES: dict[str, tuple[str, int, int]] = {
    "bg": ("window / page background", -1, -1),
    "sidebar": ("side bar background", -1, -1),
    "surface": ("cards, top bar, menus, dialogs, toasts", -1, -1),
    "surface-head": ("card and table heads", -1, -1),
    "code-bg": ("code, inputs, buttons, chips", -1, -1),
    "border": ("borders, separators", 7, 8),
    "border-hover": ("border under the pointer, border of a dialog / toast", 8, 8),
    "line": ("strong line: scrollbar thumb, diagram edge, dim text of a terminal", 8, 8),
    "text": ("text", -1, -1),
    "muted": ("secondary text, labels, table heads", 8, 7),
    "accent": ("brand green: main action, selection, link, focus, active mark", 2, 2),
    "accent-hover": ("main action under the pointer", 10, 10),
    "accent-soft": ("background of the selected / active item", -1, -1),
    "accent-text": ("text on accent", 15, 0),
    "ok": ("success", 2, 2),
    "ok-soft": ("background of a success", -1, -1),
    "warn": ("warning", 3, 3),
    "warn-soft": ("background of a warning", -1, -1),
    "danger": ("error, destructive action", 1, 1),
    "danger-soft": ("background of an error", -1, -1),
    "danger-text": ("text on danger", 15, 0),
    "row-hover": ("row or item under the pointer", -1, -1),
    "stage": ("behind a screen, a video, a device preview (dark in both)", -1, -1),
    "terminal-bg": ("background of an embedded terminal", -1, -1),
    "terminal-fg": ("text of an embedded terminal", -1, -1),
}

# Text color -> the backgrounds it is written on
PAIRS: dict[str, tuple[str, ...]] = {
    "text": ("bg", "sidebar", "surface", "surface-head", "code-bg", "row-hover", "accent-soft"),
    "muted": ("bg", "sidebar", "surface", "surface-head", "code-bg", "row-hover"),
    "accent": ("bg", "surface", "code-bg"),
    "accent-text": ("accent", "accent-hover"),
    "ok": ("bg", "surface", "ok-soft"),
    "warn": ("bg", "surface", "warn-soft"),
    "danger": ("bg", "surface", "danger-soft"),
    "danger-text": ("danger",),
    "terminal-fg": ("terminal-bg",),
}

##### Tools #####
def fail(message: str) -> None:
    stderr.write(f"Error: {message}\n")
    exit(1)

def rgb(value: str) -> tuple[int, int, int]:
    return (int(value[1:3], 16), int(value[3:5], 16), int(value[5:7], 16))

# Closest of the 6x6x6 cube and of the grey ramp of the 256 colors (same choice as libx term/grid/Color.cpp)
def ansi256(value: str) -> int:
    color = rgb(value)
    levels = (0, 95, 135, 175, 215, 255)
    cube = [0 if v < 48 else 1 if v < 115 else (v - 35) // 40 for v in color]
    step = min(max((sum(color) // 3 - 3) // 10, 0), 23)
    in_cube = (16 + 36 * cube[0] + 6 * cube[1] + cube[2], [levels[c] for c in cube])
    in_grey = (232 + step, [8 + 10 * step] * 3)
    return min((in_cube, in_grey), key=lambda entry: sum((a - b) ** 2 for a, b in zip(entry[1], color)))[0]

def contrast(first: str, second: str) -> float:
    lights = []
    for value in (first, second):
        channels = [c / 255 for c in rgb(value)]
        linear = [c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4 for c in channels]
        lights.append(0.2126 * linear[0] + 0.7152 * linear[1] + 0.0722 * linear[2])
    return (max(lights) + 0.05) / (min(lights) + 0.05)

def git_output(folder: Path, *args: str) -> str:
    try:
        command = ["git", "--no-optional-locks", "-C", str(folder), *args] # Never writes in the repository read
        result = run(command, capture_output=True, text=True, check=False)
    except OSError:
        return ""
    return result.stdout.strip() if result.returncode == 0 else ""

def read_design(folder: Path) -> dict:
    design = {}
    for name in SOURCES:
        path = folder / name
        if not path.is_file():
            fail(f"no {name} in {folder} (give libx/design with --design or set LIBX_DIR)")
        try:
            with open(path, "r", encoding="utf-8") as f:
                design.update(json.load(f))
        except json.JSONDecodeError as e:
            fail(f"invalid JSON ({path}: {e})")
    unknown = sorted(set(design["colors"]) - set(ROLES))
    missing = sorted(set(ROLES) - set(design["colors"]))
    if unknown or missing:
        fail(f"colors changed in libx, update ROLES (new: {unknown}, gone: {missing})")
    commit = git_output(folder, "log", "-1", "--format=%h", "--", *SOURCES) or "unknown"
    if git_output(folder, "status", "--porcelain", "--", *SOURCES):
        commit += "+uncommitted"
    design["commit"] = commit
    return design

##### Renders #####
def origin(design: dict) -> str:
    return f"Generated by scripts/gen_tokens.py from libx/design (commit {design['commit']}), do not edit."

def render_json(design: dict) -> str:
    colors = {}
    for name, values in design["colors"].items():
        role, *indexes = ROLES[name]
        colors[name] = {"role": role}
        for scheme, index in zip(SCHEMES, indexes):
            value = values[scheme]
            colors[name][scheme] = {"hex": value, "rgb": list(rgb(value)), "ansi256": ansi256(value), "ansi16": index}
    tokens = {
        "note": origin(design),
        "commit": design["commit"],
        "colors": colors,
        "ansi": design["ansi"],
        "sizes": design["sizes"],
        "fonts": design["fonts"],
    }
    return json.dumps(tokens, indent=4) + "\n"

def css_block(selector: str, design: dict, scheme: str, indent: str = "") -> str:
    lines = [f"{indent}{selector} {{", f"{indent}    color-scheme: {scheme};"]
    lines += [f"{indent}    --{name}: {values[scheme]};" for name, values in design["colors"].items()]
    lines += [f"{indent}    --ansi-{i}: {value};" for i, value in enumerate(design["ansi"][scheme])]
    return "\n".join(lines + [f"{indent}}}"]) + "\n"

def css_family(family: str) -> str:
    return f"\"{family}\"" if " " in family else family

def render_css(design: dict) -> str:
    sizes = "".join(f"    --{name}: {value}px;\n" for name, value in design["sizes"].items())
    fonts = "".join(f"    --{name}: {', '.join(map(css_family, families))};\n" for name, families in design["fonts"].items())
    return (
        f"/* {origin(design)} */\n"
        f":root {{\n{sizes}{fonts}}}\n"
        + css_block(":root", design, "light")
        + "@media (prefers-color-scheme: dark) {\n"
        + css_block(":root:not([data-theme=\"light\"])", design, "dark", "    ")
        + "}\n"
        + css_block(":root[data-theme=\"dark\"]", design, "dark")
    )

def render_cpp(design: dict) -> str:
    names = list(design["colors"])
    members = [name.replace("-", "_") for name in names]
    palettes = ""
    for position, scheme in enumerate(SCHEMES):
        entries = []
        for name in names:
            value = design["colors"][name][scheme]
            entries.append(f"        {{0x{value[1:]}, {ansi256(value)}, {ROLES[name][position + 1]}}}, // {name}\n")
        palettes += f"    inline constexpr Palette {scheme.upper()} = {{\n{''.join(entries)}    }};\n"
    ansi = ""
    for scheme in SCHEMES:
        values = [f"0x{value[1:]}" for value in design["ansi"][scheme]]
        ansi += f"    inline constexpr std::uint32_t ANSI_{scheme.upper()}[16] = {{\n"
        ansi += f"        {', '.join(values[:8])},\n        {', '.join(values[8:])}\n    }};\n"

    # Longest names first, so "@accent-soft" is replaced before "@accent"
    ordered = sorted(zip(names, members), key=lambda entry: -len(entry[0]))
    named = "".join(f"        {{\"{name}\", &Palette::{member}}},\n" for name, member in ordered)
    sizes = sorted(design["sizes"].items(), key=lambda entry: -len(entry[0]))
    size_lines = "".join(f"        {{\"{name}\", {value}}},\n" for name, value in sizes)
    fonts = "".join(
        f"    inline constexpr const char* {name.upper()}_FAMILIES[] = {{{', '.join(json.dumps(f) for f in families)}}};\n"
        for name, families in design["fonts"].items()
    )
    return (
        f"// {origin(design)}\n"
        "// Colors, sizes and fonts of the xsuite style, C++17, no dependency\n"
        "#ifndef XSUITE_TOKENS_H\n"
        "    #define XSUITE_TOKENS_H\n"
        "    #include <cstdint> // std::uint32_t\n\n"
        "namespace xsuite { // namespace start\n\n"
        "    struct Color {\n"
        "        std::uint32_t rgb;    // 0xrrggbb\n"
        "        std::uint8_t ansi256; // index in a 256 colors terminal\n"
        "        std::int8_t ansi16;   // index in a 16 colors terminal, -1 = default color\n"
        "    };\n\n"
        "    struct Palette {\n"
        + "".join(f"        Color {member};\n" for member in members)
        + "    };\n\n"
        f"{palettes}\n{ansi}\n"
        "    struct NamedColor {\n        const char* name;\n        Color Palette::* member;\n    };\n\n"
        f"    inline constexpr NamedColor NAMED_COLORS[] = {{ // longest names first\n{named}    }};\n\n"
        "    struct NamedSize {\n        const char* name;\n        int pixels;\n    };\n\n"
        f"    inline constexpr NamedSize NAMED_SIZES[] = {{ // longest names first\n{size_lines}    }};\n\n"
        f"{fonts}"
        "} // namespace end\n\n"
        "#endif /* XSUITE_TOKENS_H */\n"
    )

def render_markdown(design: dict) -> str:
    lines = [
        "# xsuite palette", "",
        origin(design), "",
        "`256` / `16`: index in a terminal of that depth (light, dark); `-` = default color of the terminal.", "",
        "|Token|Role|Light|Dark|256|16|",
        "|---|---|---|---|---|---|",
    ]
    for name, values in design["colors"].items():
        role, *indexes = ROLES[name]
        short = " ".join("-" if i < 0 else str(i) for i in indexes)
        high = f"{ansi256(values['light'])} {ansi256(values['dark'])}"
        lines.append(f"|`{name}`|{role}|`{values['light']}`|`{values['dark']}`|{high}|{short}|")
    lines += ["", "## ANSI 16 (embedded terminals)", "", "|#|Light|Dark|", "|---|---|---|"]
    lines += [f"|{i}|`{a}`|`{b}`|" for i, (a, b) in enumerate(zip(design["ansi"]["light"], design["ansi"]["dark"]))]
    lines += ["", f"## Contrast (WCAG, every text pair >= {CONTRAST_MIN})", "", "|Text|On|Lowest light|Lowest dark|", "|---|---|---|---|"]
    for name, backgrounds in PAIRS.items():
        lowest = [min(contrast(design["colors"][name][s], design["colors"][b][s]) for b in backgrounds) for s in SCHEMES]
        on = ", ".join(f"`{b}`" for b in backgrounds)
        lines.append(f"|`{name}`|{on}|{lowest[0]:.1f}|{lowest[1]:.1f}|")
    lines += ["", "## Sizes (px) and fonts", "", "|Token|Value|", "|---|---|"]
    lines += [f"|`{name}`|{value}|" for name, value in design["sizes"].items()]
    lines += [f"|`{name}`|{', '.join(families)}|" for name, families in design["fonts"].items()]
    return "\n".join(lines) + "\n"

def low_contrasts(design: dict) -> list[str]:
    found = []
    for name, backgrounds in PAIRS.items():
        for background in backgrounds:
            for scheme in SCHEMES:
                ratio = contrast(design["colors"][name][scheme], design["colors"][background][scheme])
                if ratio < CONTRAST_MIN:
                    found.append(f"{name} on {background} ({scheme}): {ratio:.2f}")
    return found

# Text without the commit, so a new commit of libx with the same values is no difference
def without_commit(text: str) -> str:
    return re.sub(r"(commit\"?:? \"?)[0-9a-f]{7,}(\+uncommitted)?|(commit )unknown", r"\1\3?", text)

##### Program #####
def parse_arguments() -> Namespace:
    parser = ArgumentParser(description="Regenerate the token files of xsuite-style from libx/design.")
    default = Path(environ.get("LIBX_DIR", str(DEFAULT_LIBX))) / "design"
    parser.add_argument("--design", type=Path, default=default, help=f"libx/design folder (default: {default})")
    parser.add_argument("--check", action="store_true", help="write nothing, exit 1 when the files differ")
    return parser.parse_args()

args = parse_arguments()
design = read_design(args.design)
renders = {
    "tokens.json": render_json,
    "tokens.css": render_css,
    "xsuite_tokens.hpp": render_cpp,
    "palette.md": render_markdown,
}
differences = []

# Write the files, or only compare them
for name, render in renders.items():
    path = TEMPLATES / name
    text = render(design)
    old = path.read_text(encoding="utf-8") if path.is_file() else ""
    if args.check:
        if without_commit(old) != without_commit(text):
            differences.append(name)
    elif old != text:
        path.write_text(text, encoding="utf-8")
        print(f"written: {path}")

for entry in low_contrasts(design):
    print(f"low contrast: {entry}")
if args.check:
    print(f"differs: {', '.join(differences)}" if differences else f"same values as libx/design (commit {design['commit']})")
    exit(1 if differences else 0)
exit(0)
