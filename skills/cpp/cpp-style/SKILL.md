---
name: cpp-style
description: Tsukini's personal C++ coding style (from libutils) - naming (PascalCase types, camelCase methods, _member, snake_case tools, UPPER macros), 4-space indent, brace placement, spacing, one-liners, loops, switch, lambdas, const correctness, casts, attributes. Use whenever writing, editing, refactoring or reviewing C++ code (.cpp/.hpp) for the user so code looks like theirs; "in my C++ style", "clean this C++", "respecte mon style c++", "mets au style", "code c++ propre".
metadata:
  summary: 'My C++ coding style: naming, indentation, braces, spacing, loops, switch, lambdas, const correctness, attributes.'
---

# Tsukini C++ coding style

From recent libutils code (C++20, clang++, `-W -Wall -Wextra -Wpedantic -Wshadow`).
Editing existing file -> its local style wins over this doc.
File/class layout (header, sections, blocks): `cpp-class` skill. Comments: `cpp-comments` skill.

## Naming
|Element|Style|Examples|
|class / struct / enum / alias|PascalCase|`IdHandler`, `ParsedUsage`, `ParsedUsages`|
|interface / abstract|`I` / `A` prefix|`ISocket`, `ASocket` -> `TCPSocket`|
|method|camelCase, verb first|`setPayloadSeparator`, `getFd`, `hasRecvOverload`, `resetUsages`|
|private/protected/internal fn (wrapper impl incl.)|`<name>(<Name>)*_`: camelCase + trailing `_`|`allocate_`, `cancel_`, `computeHash_`, `readChunkHeader_`|
|free tool fn|snake_case|`is_ip`, `resolve_hostname`, `rotate_point_3D`|
|hook / callback fn|camelCase|`defaultHelpHook`, `defaultInt32ParsingHook`|
|member|`_camelCase`|`_usedIds`, `_helpHook`, `_fd`|
|local var / param|camelCase (bool incl.), short names ok in small scopes (`i`, `j`, `f`, `it`, `e`, `s`)|`alreadyFailed`, `equalFound`, `argOrigin`|
|special bool param (mode/switch w/ default value)|snake_case, **only** for these|`const bool safe_mode = true`, `const bool ignore_case = false`, `failsafe`|
|macro / define|UPPER_SNAKE|`SOCKET_CHUNK_SIZE`, `OVERFLOW_LIMIT`|
|attribute macro (libutils)|`_lower`|`_hot`, `_nodiscard`, `_migration(4, 0, 0)`|
|enum value|PascalCase, trailing comma|`Status::Up`, `InternalCode::UnknownId`|
|template param|`T`, `Fn`, `<Name>T`|`template<typename T>`, `ByteT`|
|namespace|lowercase, nested w/ `::`|`utils::network`, `utils::system`|
|file|class name, or lowercase for free-fn module|`IdHandler.hpp`, `format.hpp`|

Getters `getX(void) const`, setters `setX(...)`, bool queries `isX`/`hasX`, removal `removeX`, `resetX` restores default. Plural for collections (`_options`, `removeFlags`).

## Indentation & braces
- 4 spaces, never tabs. No trailing whitespace. Lines may be long (no hard limit), but split unreadable conditions/args.
- `public:`/`private:`/`protected:` indented 4 inside class, members 8.
- Out-of-line fn/method/ctor: opening brace **on own line**.
- Class, struct, enum, namespace, `if`, `else`, `for`, `while`, `switch`, `do`, lambda: brace **same line**.
- `} else {` / `} else if (...) {` on closing brace line.
- Namespace content **not** indented.
- **Preprocessor conditionals** (`#if` ... `#endif`): directive at indent of surrounding code, content +1 level (4 spaces); include guard, one conditional per section, platform fns & multi-line macros: `reference/preprocessor.md` (read before writing a conditional).

## Spacing
- `if (`, `for (`, `while (`, `switch (`: space after keyword; no space inside parens.
- Binary ops surrounded by spaces, no space for unary (`!x`, `++i`, `*it`).
- `for (const std::string& x: list)`, `class A: public B`, `enum class E: std::size_t`: **no space before `:`**.
- Init list on own line, `: ` at col 0: `: _binary{binary}, _description{description}` (out-of-line ctor; empty one defined in its class keeps it on its line, see below).
- `&`/`*` glued to type: `const std::string& name`, `char* buf`, `auto &[a, b]` for structured bindings.
- `template<typename T>` no space. `(void)` for empty param list, always.
- One-liners: no space inside braces + `;` after: `{return this->_fd;};`, `{this->_help = false;};`.
- **Empty ctor/dtor/operator defined in its class = one line**: `{ /* Nothing */ };` (space inside: a comment, not a statement), its init list same line w/ `:` glued to `)`, blank line between declarations (`xstyle` `CPP-INIT-COLON`, `CPP-EMPTY-BODY`).
- One-liners of **one group** (setters, getters, overloads of a name, `case`s of a switch) aligned **tight**: every `{` at col of longest signature + 1 space, counted, never guessed; levels when lengths far apart; trailing comment glued, 1 space after `};` (`xstyle` `CPP-ONELINER-ALIGN`, auto fix). Rules & examples: `reference/one-liners.md` (read before writing/aligning such group).
- Trailing comments of members & declarations glued to code too (1 space before `//`, no column): `brain::UIType _neuron = 0; // number of neurons` right under `std::vector<brain::BrainNeuron> _neurons; // every neuron of the 2d space`.
- **Fn whose body = single statement goes in header**, never .cpp: a def that'd fit in 2 lines in .cpp (signature, then `{return ...;}`) -> one-liner in `Function` block of `.hpp`, `inline` after attributes (not on `virtual`/`override` method, defined there w/o `inline`), its declaration removed from Pre-Function block:
  ```cpp
  _hot _nodiscard inline std::size_t byteLength(void) const {return (this->bitLength() + 7) / 8;};
  ```
  Same when editing/reviewing existing code: such .cpp def moved to header. Stays in .cpp only if header would need an include it doesn't otherwise have (cycle, heavy dependency).
- **Each declaration in its class block** (`reference/layout.md` of `cpp-class`, `xstyle` rule `CPP-CLASS-BLOCK`): `Pre-Function` = declared only (body in .cpp), `Function` = defined in header (`{...};`, templates), `Constructor` / `Destructor` = theirs (never mixed), data members before blocks. Moving fn .cpp <-> header moves it between `Pre-Function` & `Function`. `Operator` free: operator placed elsewhere = only a hint in review, never style error.
- 1 empty line between fns & between logical blocks; never 2.

## Statements
- `this->` on **every** member access (members & methods).
- Short `if`/`else`/loop w/ one statement: same line or next indented line w/o braces:
  ```cpp
  if (safe_mode) lock.lock();
  else (void)lock.try_lock();

  for (const std::string& id: ids)
      this->removeUsage(id);
  ```
  Several statements on one line in braces ok for tiny cases: `{ids.push_back(fid); unknown = false; break;}`.
- Early return for trivial cases: `if (this->_finished.empty()) return;`.
- Loops:
  - range-for first, explicit type (`for (const std::string& id: ids)`), structured bindings `for (const auto &[fid, flag]: this->_flags)` (only syntax possible) w/ `_` for unused parts;
  - index loops `for (std::size_t i = 0; i < n; ++i)` (prefer `++i`, `std::size_t` for indexes);
  - `while (true)` + `break` w/ a comment per exit condition;
  - `do { ... } while (cond);` when 1st iteration mandatory;
  - empty-body search loop accepted: `for (index = 0; index < n && cond; ++index);`.
- `switch`: one line per `case` w/ `break` aligned when short:
  ```cpp
  switch (cb & 0b11) {
      case 0: event.button = utils::iomanip::MouseButton::Left;     break;
      case 1: event.button = utils::iomanip::MouseButton::Middle;   break;
      default: event.button = utils::iomanip::MouseButton::Unknown; break;
  }
  ```
- Lambdas: `[&](const std::pair<std::string, bool>& p) {return p.first == id;}` (explicit param types), captures listed explicitly when stored (`[this, id, delay, fn](std::stop_token stoken) {`).
- Ternaries for short choices, parenthesized when nested.
- Discarded return values cast: `(void)lock.try_lock();`.

## Includes
Always this order, groups consecutive (no empty line between):
1. `#define` needed by **personal libs** (user's own libs: libutils `_Section` lines...);
2. **personal libs** (`<utils/utils.hpp>`, `"..."` or `<...>`);
3. **project** headers in `"..."`, each w/ its needed `#define` on line just before;
4. **external & standard** libs in `<...>`, each w/ its needed `#define` on line just before.

In each group: **longest name first** -> shortest (name = between quotes/angle brackets, path incl.); same length -> most complex/specialized header first, simplest last. A `#define` stays glued above its include & moves w/ it.
```cpp
#define _Attribute
#define _System
#include <utils/utils.hpp>
#include "engine/EngineType.hpp"
#include "engine/Entity.hpp"
#define GLFW_INCLUDE_NONE
#include <GLFW/glfw3.h>
#include <unordered_map>
#include <memory>
#include <string>
```
- In header: indented 4 spaces (inside guard), each include w/ aligned trailing comment listing what's used (`cpp-comments`); in .cpp: no comments. Project headers: relative path in header (`"../EngineType.hpp"`), path from `include/` in .cpp (`cpp-class`).
- Inside a personal lib itself (libutils), its own headers = project headers (group 3).
- Only what file uses; include becoming unused -> removed.

## Types & C++ usage
- Fully qualified names, never `using namespace` (`std::size_t`, `utils::exception::ErrorException`).
- **No `auto`**: always write type, even long. Allowed only for iterator (`auto it = this->_tasks.find(id);`), structured bindings (`const auto &[a, b]`, mandatory syntax), or user explicitly asks.
- **No `using`** except to name a **custom type** of project (`using Payloads = std::vector<utils::network::Payload>;`, `using ParsedUsages = ...;`, migration aliases), or user explicitly asks. In header: every `using`/`typedef` alias in `/* TYPEDEF */` section, every `struct`/`union` (forward decls incl.) in `/* STRUCT */` section (`cpp-class` `reference/layout.md`). Never `using std::...;`, never `using` to shorten a std type in code.
- `const` everywhere applicable: by-value params too (`const bool safe_mode`, `const std::size_t i`), `const&` for objects, `const` methods, `mutable` for mutex.
- Default values at declaration (`int _fd = -1;`, `std::string _description = "...";`), `"[None]"` as default text.
- `nullptr` (never `NULL`), `static_cast` (never C casts except `(void)`), `std::size_t` for sizes.
- Modern C++20: `contains`, `starts_with`, `std::erase`, `std::jthread` + `std::stop_token`, structured bindings, `if constexpr`, `static_assert` + type traits/concepts, `std::optional`, `enum class`.
- Check hooks return `std::optional<std::string>`: `std::nullopt` = valid, string = error msg.
- Templates w/ `bool` non-type param for behavior switches: `template<bool force = false>`.
- `noexcept` on `close`, dtors & fns that must not throw. `final`/`override` on every override.
- Locks: `std::lock_guard lock(this->_lock);`, `std::unique_lock<std::mutex> lock(this->_lock, std::defer_lock);`.
- Rule of five explicit (`= default` / `= delete`), copy/move deleted by default.

## Errors
- w/ libutils: `throw utils::exception::ErrorException(utils::exception::InternalCode::X, "info");` (`FatalException` unrecoverable, `WarningException(...).formated()` printed on `std::cerr` for warnings, `failsafe` param switches warning vs throw).
- w/o libutils: std exceptions (`std::runtime_error`, `std::invalid_argument`...) or project ones.
- Re-throw hook/callback errors wrapped w/ context: `catch (const std::exception& e) {throw utils::exception::ErrorException(InternalCode::ArgParserHook, e.what());}`.

## Attributes
w/ libutils (`cpp-class/scripts/detect_libutils.sh`): every attribute, alignment & hint via its macros (`_hot`, `_cold`, `_nodiscard`, `_unused`, `_likely` / `_unlikely`, `_alignas(n)`...), never bare `[[...]]` or `alignas(...)`; w/o libutils: std form. Lookup order & full table (macro -> std): `reference/attributes.md`, read before writing an attribute not among those.

- Placement: before return type (`_cold _nodiscard int getFd(void) const`), `_likely`/`_unlikely` after condition (`if (id == 0) _unlikely {`, `} else _likely {`), `_unused` before param type.
- `_hot` on hot paths (alloc, send, parse, compute), `_cold` on setup/setters/getters/cancel, `_nodiscard` on every getter & fn whose result matters.

## Checking
`xstyle` ([TsukiNi22/xstyle](https://github.com/TsukiNi22/xstyle), install: `\curl -fsSL https://tsukini22.github.io/my-universe/install.sh | \bash -s` then `\sudo dnf|apt|pacman install xstyle` (pkgs of [my-universe](https://tsukini22.github.io/my-universe/), sources: [TsukiNi22/xstyle](https://github.com/TsukiNi22/xstyle); no curl: `\wget -qO-` instead of `\curl -fsSL`)) checks this style, `cpp-comments`/`cpp-class` layout points & libutils usage (`LU-*` rules), severity per rule + proposed fix. If installed (`command -v xstyle`): run on files written/reviewed & fix reports: `\xstyle --rtk <files|dirs> -r`, `\xstyle --rtk --fix [CODES] <paths>` (preview w/ `-n`), `\xstyle -x CODE` explains rule, `// xstyle: ignore CODE` for justified exception. Findings heuristic: rule contradicting file's local style loses (local style wins).
