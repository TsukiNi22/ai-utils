---
name: cpp-style
description: Tsukini's personal C++ coding style (from libutils) - naming (PascalCase types, camelCase methods, _member, snake_case tools, UPPER macros), 4-space indentation, brace placement, spacing, one-liners, loops, switch, lambdas, const correctness, casts, attributes. Use whenever writing, editing, refactoring or reviewing C++ code (.cpp/.hpp) for the user, so the code looks like theirs: "in my C++ style", "clean this C++", "respecte mon style c++", "mets au style", "code c++ propre".
metadata:
  summary: 'My C++ coding style: naming, indentation, braces, spacing, loops, switch, lambdas, const correctness, attributes.'
---

# Tsukini C++ coding style

Extracted from the recent libutils code (C++20, clang++, `-W -Wall -Wextra -Wpedantic -Wshadow`).
When editing an existing file, its local style wins over this document.
File/class layout (header, sections, blocks): the `cpp-class` skill. Comments: the `cpp-comments` skill.

## Naming
| Element | Style | Examples |
|---|---|---|
| class / struct / enum / alias | PascalCase | `IdHandler`, `ParsedUsage`, `ParsedUsages` |
| interface / abstract | `I` / `A` prefix | `ISocket`, `ASocket` -> `TCPSocket` |
| method | camelCase, verb first | `setPayloadSeparator`, `getFd`, `hasRecvOverload`, `resetUsages` |
| private / protected / internal function (wrapper impl included) | `<name>(<Name>)*_`: camelCase + trailing `_` | `allocate_`, `cancel_`, `computeHash_`, `readChunkHeader_` |
| free tool function | snake_case | `is_ip`, `resolve_hostname`, `rotate_point_3D` |
| hook / callback function | camelCase | `defaultHelpHook`, `defaultInt32ParsingHook` |
| member | `_camelCase` | `_usedIds`, `_helpHook`, `_fd` |
| local variable / parameter | camelCase (bool included), short names fine in small scopes (`i`, `j`, `f`, `it`, `e`, `s`) | `alreadyFailed`, `equalFound`, `argOrigin` |
| special bool parameter (a mode / switch with a default value) | snake_case, **only** for these | `const bool safe_mode = true`, `const bool ignore_case = false`, `failsafe` |
| macro / define | UPPER_SNAKE | `SOCKET_CHUNK_SIZE`, `OVERFLOW_LIMIT` |
| attribute macro (libutils) | `_lower` | `_hot`, `_nodiscard`, `_migration(4, 0, 0)` |
| enum value | PascalCase, trailing comma | `Status::Up`, `InternalCode::UnknownId` |
| template parameter | `T`, `Fn`, `<Name>T` | `template<typename T>`, `ByteT` |
| namespace | lowercase, nested with `::` | `utils::network`, `utils::system` |
| file | class name, or lowercase for a free-function module | `IdHandler.hpp`, `format.hpp` |

Getters `getX(void) const`, setters `setX(...)`, boolean queries `isX` / `hasX`, removal `removeX`,
`resetX` to restore the default. Plural for collections (`_options`, `removeFlags`).

## Indentation & braces
- 4 spaces, never tabs. No trailing whitespace. Lines can be long (no hard limit), but split
  conditions/arguments that become unreadable.
- `public:`/`private:`/`protected:` indented by 4 inside the class, members by 8.
- Out-of-line function / method / constructor: opening brace **on its own line**.
- Class, struct, enum, namespace, `if`, `else`, `for`, `while`, `switch`, `do`, lambda: brace **on the same line**.
- `} else {` / `} else if (...) {` on the closing brace line.
- Namespace content is **not** indented.
- **Preprocessor conditionals** (`#if` ... `#endif`): the directive at the indentation of the code around it, its
  content one level (4 spaces) more; the include guard, one conditional per section, platform functions and
  multi-line macros: `reference/preprocessor.md` (read it before writing a conditional).

## Spacing
- `if (`, `for (`, `while (`, `switch (`: space after the keyword; no space inside the parentheses.
- Binary operators surrounded by spaces, no space for unary (`!x`, `++i`, `*it`).
- `for (const std::string& x: list)`, `class A: public B`, `enum class E: std::size_t`: **no space before `:`**.
- Init list on its own line, `: ` at column 0: `: _binary{binary}, _description{description}` (an out-of-line
  constructor; an empty one defined in its class keeps it on its line, see below).
- `&`/`*` glued to the type: `const std::string& name`, `char* buf`, `auto &[a, b]` for structured bindings.
- `template<typename T>` without space. `(void)` for an empty parameter list, always.
- One-liners: no space inside the braces and a `;` after: `{return this->_fd;};`, `{this->_help = false;};`.
- **An empty constructor / destructor / operator defined in its class is one line**: `{ /* Nothing */ };` (a space
  inside: a comment, not a statement), its init list on the same line with the `:` glued to the `)`, a blank line
  between the declarations (`xstyle` `CPP-INIT-COLON`, `CPP-EMPTY-BODY`).
- The one-liners of **one group** (setters, getters, the overloads of a name, the `case`s of a switch) are aligned
  **tight**: every `{` on the column of the longest signature + one space, counted, never guessed; levels when the
  lengths are far apart; the trailing comment glued, one space after `};` (`xstyle` `CPP-ONELINER-ALIGN`, auto fix).
  Rules and examples: `reference/one-liners.md` (read it before writing or aligning such a group).
- Trailing comments of members and declarations are glued to the code too (one space before `//`, no column):
  `brain::UIType _neuron = 0; // number of neurons` right under
  `std::vector<brain::BrainNeuron> _neurons; // every neuron of the 2d space`.
- **A function whose body is a single statement goes in the header**, never in the .cpp: a definition that would
  fit in 2 lines in the .cpp (signature, then `{return ...;}`) is written as a one-liner in the `Function` block of
  the `.hpp`, with `inline` after the attributes (not on a `virtual` / `override` method, defined there without
  `inline`), and its declaration is removed from the Pre-Function block:
  ```cpp
  _hot _nodiscard inline std::size_t byteLength(void) const {return (this->bitLength() + 7) / 8;};
  ```
  Same when editing / reviewing existing code: such a .cpp definition is moved to the header. It stays in the
  .cpp only when the header would need an include it doesn't have otherwise (cycle, heavy dependency).
- **Each declaration in its class block** (`reference/layout.md` of `cpp-class`, `xstyle` rule `CPP-CLASS-BLOCK`):
  `Pre-Function` = declared only (body in the .cpp), `Function` = defined in the header (`{...};`, templates),
  `Constructor` / `Destructor` = theirs (never mixed), data members before the blocks. Moving a function from the
  .cpp to the header (or the other way) moves it between `Pre-Function` and `Function`. `Operator` is free: an
  operator placed elsewhere is only worth a hint in a review, never a style error.
- One empty line between functions and between logical blocks; never two.

## Statements
- `this->` on **every** member access (members and methods).
- Short `if`/`else`/loop with one statement: on the same line or on the next indented line without braces:
  ```cpp
  if (safe_mode) lock.lock();
  else (void)lock.try_lock();

  for (const std::string& id: ids)
      this->removeUsage(id);
  ```
  Several statements on one line inside braces are fine for tiny cases: `{ids.push_back(fid); unknown = false; break;}`.
- Early return for trivial cases: `if (this->_finished.empty()) return;`.
- Loops:
  - range-for first, with the explicit type (`for (const std::string& id: ids)`),
    structured bindings `for (const auto &[fid, flag]: this->_flags)` (the only syntax possible) with `_` for unused parts;
  - index loops `for (std::size_t i = 0; i < n; ++i)` (prefer `++i`, `std::size_t` for indexes);
  - `while (true)` + `break` with a comment per exit condition;
  - `do { ... } while (cond);` when the first iteration is mandatory;
  - empty-body search loop is accepted: `for (index = 0; index < n && cond; ++index);`.
- `switch`: one line per `case` with `break` aligned when short:
  ```cpp
  switch (cb & 0b11) {
      case 0: event.button = utils::iomanip::MouseButton::Left;     break;
      case 1: event.button = utils::iomanip::MouseButton::Middle;   break;
      default: event.button = utils::iomanip::MouseButton::Unknown; break;
  }
  ```
- Lambdas: `[&](const std::pair<std::string, bool>& p) {return p.first == id;}` (explicit parameter types), captures listed explicitly when stored
  (`[this, id, delay, fn](std::stop_token stoken) {`).
- Ternaries for short choices, parenthesized when nested.
- Discarded return values are cast: `(void)lock.try_lock();`.

## Includes
Always this order, groups one after the other (no empty line between them):
1. the `#define` needed by the **personal libraries** (the user's own libraries: libutils `_Section` lines...);
2. the **personal libraries** (`<utils/utils.hpp>`, `"..."` or `<...>`);
3. the **project** headers in `"..."`, each one with the `#define` it needs on the line just before it;
4. the **external and standard** libraries in `<...>`, each one with the `#define` it needs on the line just before it.

Inside each group: the **longest name first**, down to the shortest (name = what is between the quotes / angle
brackets, path included); between names of the same length, the most complex / specialized header first, the
simplest last. A `#define` stays glued above its include and moves with it.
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
- In a header: indented by 4 spaces (inside the guard), each include with an aligned trailing comment listing what
  is used (`cpp-comments`); in a .cpp: no comments. The project headers: relative path in a header
  (`"../EngineType.hpp"`), path from `include/` in a .cpp (`cpp-class`).
- Inside a personal library itself (libutils), its own headers are project headers (group 3).
- Only what the file uses; an include that becomes unused is removed.

## Types & C++ usage
- Fully qualified names, never `using namespace` (`std::size_t`, `utils::exception::ErrorException`).
- **No `auto`**: always write the type, even when it is long. Allowed only for an iterator
  (`auto it = this->_tasks.find(id);`), the structured bindings (`const auto &[a, b]`, mandatory syntax), or when
  the user explicitly asks for it.
- **No `using`** except to name a **custom type** of the project (`using Payloads = std::vector<utils::network::Payload>;`,
  `using ParsedUsages = ...;`, migration aliases), or when the user explicitly asks for it. In a header, every
  `using` / `typedef` alias goes in a `/* TYPEDEF */` section and every `struct` / `union` (forward declarations
  included) in a `/* STRUCT */` section (`cpp-class` `reference/layout.md`). Never `using std::...;`,
  never a `using` to shorten a standard type in the code.
- `const` everywhere it applies: by-value parameters too (`const bool safe_mode`, `const std::size_t i`),
  `const&` for objects, `const` methods, `mutable` for the mutex.
- Default values at the declaration (`int _fd = -1;`, `std::string _description = "...";`), `"[None]"` as
  default text.
- `nullptr` (never `NULL`), `static_cast` (never C casts except `(void)`), `std::size_t` for sizes.
- Modern C++20: `contains`, `starts_with`, `std::erase`, `std::jthread` + `std::stop_token`,
  structured bindings, `if constexpr`, `static_assert` + type traits / concepts, `std::optional`, `enum class`.
- Return `std::optional<std::string>` from check hooks: `std::nullopt` = valid, the string = error message.
- Templates with a `bool` non-type parameter for behavior switches: `template<bool force = false>`.
- `noexcept` on `close`, destructors and functions that must not throw. `final`/`override` on every override.
- Locks: `std::lock_guard lock(this->_lock);`, `std::unique_lock<std::mutex> lock(this->_lock, std::defer_lock);`.
- Rule of five explicit (`= default` / `= delete`), copy/move deleted by default.

## Errors
- With libutils: `throw utils::exception::ErrorException(utils::exception::InternalCode::X, "info");`
  (`FatalException` unrecoverable, `WarningException(...).formated()` printed on `std::cerr` for warnings,
  `failsafe` parameter to switch between warning and throw).
- Without libutils: standard exceptions (`std::runtime_error`, `std::invalid_argument`...) or the project ones.
- Re-throw hook/callback errors wrapped with context:
  `catch (const std::exception& e) {throw utils::exception::ErrorException(InternalCode::ArgParserHook, e.what());}`.

## Attributes
With libutils (`cpp-class/scripts/detect_libutils.sh`), every attribute, alignment and hint goes through its macros
(`_hot`, `_cold`, `_nodiscard`, `_unused`, `_likely` / `_unlikely`, `_alignas(n)`...), never a bare `[[...]]` or
`alignas(...)`; without libutils, the standard form. The lookup order and the whole table (macro -> standard):
`reference/attributes.md`, read before writing an attribute that is not one of those.

- Placement: before the return type (`_cold _nodiscard int getFd(void) const`), `_likely`/`_unlikely`
  after the condition (`if (id == 0) _unlikely {`, `} else _likely {`), `_unused` before the parameter type.
- `_hot` on hot paths (alloc, send, parse, compute), `_cold` on setup/setters/getters/cancel,
  `_nodiscard` on every getter and function whose result matters.

## Checking
`xstyle` ([TsukiNi22/xstyle](https://github.com/TsukiNi22/xstyle), installed by `\curl -fsSL https://tsukini22.github.io/my-universe/install.sh | \bash -s` then `\sudo dnf|apt|pacman install xstyle` (packages of [my-universe](https://tsukini22.github.io/my-universe/), sources: [TsukiNi22/xstyle](https://github.com/TsukiNi22/xstyle); no curl: `\wget -qO-` instead of `\curl -fsSL`)) checks this style,
`cpp-comments` / `cpp-class` layout points and the libutils usage (`LU-*` rules), with a severity per rule and the fix
proposed. When it is installed (`command -v xstyle`), run it on the files written or reviewed and fix what it
reports: `\xstyle --rtk <files|dirs> -r`, `\xstyle --rtk --fix [CODES] <paths>` (preview with `-n`), `\xstyle -x CODE` explains a
rule, `// xstyle: ignore CODE` for a justified exception. Its findings are heuristic: a rule that contradicts the
local style of the file loses (local style wins).
