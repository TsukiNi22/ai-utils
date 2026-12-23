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
##  @file xsuite_qt.hpp

File Description:
##  xsuite style for a Qt 6 application (6.5+): palette and style sheet
\**************************************************************/

#ifndef XSUITE_QT_H
    #define XSUITE_QT_H
    //----------------------------------------------------------------//
    /* INCLUDE */
    #include "xsuite_tokens.hpp"      // xsuite::Palette, LIGHT, DARK
    #include <QtWidgets/QApplication> // QApplication
    #include <QtGui/QGuiApplication>  // QGuiApplication
    #include <QtGui/QStyleHints>      // QStyleHints, Qt::ColorScheme
    #include <QtGui/QPalette>         // QPalette
    #include <QtCore/QString>         // QString
    #include <QtGui/QColor>           // QColor
    #include <functional>             // std::function

namespace xsuite::qt { // namespace start
//----------------------------------------------------------------//
/* ENUM */
enum class Mode { System, Light, Dark };

//----------------------------------------------------------------//
/* FUNCTION */
inline QColor color(const xsuite::Color& value)
{
    return QColor::fromRgb(value.rgb);
}

inline const xsuite::Palette& palette_of(const Mode mode)
{
    if (mode == Mode::Light)
        return xsuite::LIGHT;
    if (mode == Mode::Dark)
        return xsuite::DARK;
    return QGuiApplication::styleHints()->colorScheme() == Qt::ColorScheme::Dark ? xsuite::DARK : xsuite::LIGHT;
}

inline QPalette qpalette(const xsuite::Palette& tokens)
{
    QPalette palette;

    palette.setColor(QPalette::Window, color(tokens.bg));
    palette.setColor(QPalette::WindowText, color(tokens.text));
    palette.setColor(QPalette::Base, color(tokens.code_bg));
    palette.setColor(QPalette::AlternateBase, color(tokens.surface));
    palette.setColor(QPalette::Text, color(tokens.text));
    palette.setColor(QPalette::Button, color(tokens.code_bg));
    palette.setColor(QPalette::ButtonText, color(tokens.text));
    palette.setColor(QPalette::Highlight, color(tokens.accent));
    palette.setColor(QPalette::HighlightedText, color(tokens.accent_text));
    palette.setColor(QPalette::ToolTipBase, color(tokens.surface));
    palette.setColor(QPalette::ToolTipText, color(tokens.text));
    palette.setColor(QPalette::PlaceholderText, color(tokens.muted));
    palette.setColor(QPalette::Link, color(tokens.accent));
    for (const QPalette::ColorRole role: {QPalette::Text, QPalette::ButtonText, QPalette::WindowText})
        palette.setColor(QPalette::Disabled, role, color(tokens.muted));
    return palette;
}

// Replace the @tokens of a style sheet: colors, sizes (in px) and @mono
inline QString expand(QString sheet, const xsuite::Palette& tokens)
{
    for (const xsuite::NamedColor& entry: xsuite::NAMED_COLORS)
        sheet.replace(QLatin1Char('@') + QLatin1String(entry.name), color(tokens.*(entry.member)).name());
    for (const xsuite::NamedSize& entry: xsuite::NAMED_SIZES)
        sheet.replace(QLatin1Char('@') + QLatin1String(entry.name), QString::number(entry.pixels) + QStringLiteral("px"));
    for (const char* family: xsuite::MONO_FAMILIES) {
        if (QLatin1String(family) == QLatin1String("monospace"))
            continue;
        sheet.replace(QStringLiteral("\"@mono\""), QStringLiteral("\"%1\", \"@mono\"").arg(QLatin1String(family)));
        break;
    }
    sheet.replace(QStringLiteral("\"@mono\""), QStringLiteral("monospace"));
    return sheet;
}

// Style the application with xsuite.qss (read by the caller, from a resource), Mode::System follows the system live
inline void apply(QApplication& app, const QString& sheet, const Mode mode = Mode::System)
{
    static QMetaObject::Connection follow;
    const std::function<void(void)> refresh = [&app, sheet, mode](void) {
        const xsuite::Palette& tokens = palette_of(mode);

        app.setPalette(qpalette(tokens));
        app.setStyleSheet(expand(sheet, tokens));
    };

    QObject::disconnect(follow);
    app.setStyle(QStringLiteral("Fusion"));
    refresh();
    if (mode == Mode::System)
        follow = QObject::connect(QGuiApplication::styleHints(), &QStyleHints::colorSchemeChanged, &app, [refresh]() { refresh(); });
}
} // namespace end

#endif /* XSUITE_QT_H */
