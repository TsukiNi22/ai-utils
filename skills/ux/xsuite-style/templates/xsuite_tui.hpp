/**************************************************************\

 ██╗  ██╗ █████╗ ██████╗ ████████╗ █████╗ ███╗   ██╗██╗ █████╗
 ╚██╗██╔╝██╔══██╗██╔══██╗╚══██╔══╝██╔══██╗████╗  ██║██║██╔══██╗
  ╚███╔╝ ███████║██████╔╝   ██║   ███████║██╔██╗ ██║██║███████║
  ██╔██╗ ██╔══██║██╔══██╗   ██║   ██╔══██║██║╚██╗██║██║██╔══██║
 ██╔╝ ██╗██║  ██║██║  ██║   ██║   ██║  ██║██║ ╚████║██║██║  ██║
 ╚═╝  ╚═╝╚═╝  ╚═╝╚═╝  ╚═╝   ╚═╝   ╚═╝  ╚═╝╚═╝  ╚═══╝╚═╝╚═╝  ╚═╝

Edition:
##  @date 23/12/2026 by @author TsukiNi

File Name:
##  @file xsuite_tui.hpp

File Description:
##  xsuite style for a terminal: true color, 256, 16 or no color
\**************************************************************/

#ifndef XSUITE_TUI_H
    #define XSUITE_TUI_H
    //----------------------------------------------------------------//
    /* INCLUDE */
    #include "xsuite_tokens.hpp" // xsuite::Palette, Color
    #include <string_view>       // std::string_view
    #include <cstdlib>           // std::getenv
    #include <string>            // std::string

namespace xsuite::tui { // namespace start
//----------------------------------------------------------------//
/* ENUM */
enum class Depth { None, Ansi16, Ansi256, TrueColor };
enum class Tone { Normal, Muted, Accent, Ok, Warn, Danger };

//----------------------------------------------------------------//
/* FUNCTION */
inline std::string_view variable(const char* name)
{
    const char* value = std::getenv(name);

    return value ? std::string_view(value) : std::string_view();
}

// Colors of the terminal from the environment: the caller gives Depth::None when the output is not a terminal
inline Depth detect_depth(void)
{
    const std::string_view term = variable("TERM");
    const std::string_view color_term = variable("COLORTERM");

    if (!variable("NO_COLOR").empty() || term == "dumb")
        return Depth::None;
    if (color_term == "truecolor" || color_term == "24bit" || term.find("direct") != std::string_view::npos)
        return Depth::TrueColor;
    if (term.find("256") != std::string_view::npos)
        return Depth::Ansi256;
    return term.empty() ? Depth::None : Depth::Ansi16;
}

// Escape sequence of a color, empty without colors
inline std::string escape(const xsuite::Color& color, const Depth depth, const bool background = false)
{
    const std::string plane = background ? "48" : "38";

    if (depth == Depth::None)
        return "";
    if (depth == Depth::TrueColor)
        return "\x1b[" + plane + ";2;" + std::to_string((color.rgb >> 16) & 0xff) + ";"
            + std::to_string((color.rgb >> 8) & 0xff) + ";" + std::to_string(color.rgb & 0xff) + "m";
    if (depth == Depth::Ansi256)
        return "\x1b[" + plane + ";5;" + std::to_string(color.ansi256) + "m";
    if (color.ansi16 < 0)
        return background ? "\x1b[49m" : "\x1b[39m";
    return "\x1b[" + std::to_string((color.ansi16 < 8 ? 30 : 82) + color.ansi16 + (background ? 10 : 0)) + "m";
}

//----------------------------------------------------------------//
/* STRUCT */
struct Theme {
    const xsuite::Palette& palette = xsuite::DARK; // LIGHT when the application knows the terminal is light
    Depth depth = detect_depth();

    const xsuite::Color& color_of(const Tone tone) const
    {
        switch (tone) {
            case Tone::Muted: return this->palette.muted;
            case Tone::Accent: return this->palette.accent;
            case Tone::Ok: return this->palette.ok;
            case Tone::Warn: return this->palette.warn;
            case Tone::Danger: return this->palette.danger;
            default: return this->palette.text;
        }
    }

    std::string paint(const Tone tone, const std::string& text) const
    {
        if (this->depth == Depth::None)
            return text;
        return escape(this->color_of(tone), this->depth) + text + "\x1b[0m";
    }

    // The chosen row of a list, the active tab: accent on accent-soft, inverted when the colors can't show it
    std::string selected(const std::string& text) const
    {
        if (this->depth == Depth::None || this->depth == Depth::Ansi16)
            return "\x1b[7;1m" + text + "\x1b[0m";
        return escape(this->palette.accent, this->depth) + escape(this->palette.accent_soft, this->depth, true)
            + "\x1b[1m" + text + "\x1b[0m";
    }

    // Main button: a plate of accent, brackets without colors
    std::string primary(const std::string& label) const
    {
        if (this->depth == Depth::None)
            return "[" + label + "]";
        if (this->depth == Depth::Ansi16)
            return "\x1b[7;32;1m " + label + " \x1b[0m";
        return escape(this->palette.accent_text, this->depth) + escape(this->palette.accent, this->depth, true)
            + "\x1b[1m " + label + " \x1b[0m";
    }

    // State in words and color, never the color alone
    std::string badge(const Tone tone, const std::string& word) const
    {
        const std::string framed = "[" + word + "]";

        return this->paint(tone, framed);
    }
};
} // namespace end

#endif /* XSUITE_TUI_H */
