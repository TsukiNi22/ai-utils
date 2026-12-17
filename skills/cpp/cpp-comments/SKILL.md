---
name: cpp-comments
description: How Tsukini writes comments in C++ (from libutils) - section separators, /* group */ labels, trailing comments on declarations & includes, short English block comments, no Doxygen. Use whenever adding, rewriting or reviewing comments in C/C++ code for user, or when generating C++ code needing comments: "comment this code", "commente le code", "ajoute des commentaires", "commentaire c++".
metadata:
  summary: 'How I comment C++ code: section separators, `/* group */` labels, aligned trailing comments, no Doxygen.'
---

# Tsukini comment style (C++)

Always **English**, short, no final period, never Doxygen (`@brief`/`@param`/`///` never used; only `@` tags = `@date`/`@author`/`@file` of file header).
Comment **why** & non-obvious behavior, never paraphrase code.

## 1. Structure comments (exact strings)
Section separator (64 `-`), then section title upper case:
```cpp
    //----------------------------------------------------------------//
    /* INCLUDE */
```
Titles: `INCLUDE`, `DEFINE`, `MACRO`, `TYPEDEF`, `ENUM`, `STRUCT`, `PROTOTYPE`, `CLASS`, `MIGRATION` (`TYPE` = old name of `TYPEDEF`: rename when editing file). `TYPEDEF` holds `using` / `typedef` aliases, `STRUCT` the `struct` / `union` (forward decls included), never mixed (`cpp-class` `reference/layout.md`).
Indent 4 inside include guard (INCLUDE/DEFINE), col 0 after `namespace x {` (& for types declared at col 0 before it).

Class blocks (exact strings, aligned so):
```cpp
        // ---------- Pre-Function -------- //
        // ------------ Function ---------- //
        // ------------ Operator ---------- //
        // ---------- Constructor --------- //
        // ----------- Destructor --------- //
```
Section separator / class block only written when something linked to it: never leave one empty.
Blocks say what they hold (`xstyle` rule `CPP-CLASS-BLOCK`): `Pre-Function` = decls only (body in .cpp), `Function` = defined in header, `Constructor` / `Destructor` = theirs, data members above blocks; `Operator` free (hint, never error). Details: `reference/layout.md` of `cpp-class`.

Group labels, lower case, `/* ... */`, own line above group:
`/* type */`, `/* setup */`, `/* setter */`, `/* getter */`, `/* raw */`, `/* parsing */`, `/* tools */`, `/* limits */`, `/* sub parsing */`, `/* hook handling */`, `/* destruction */`...
Sub-group in `.cpp` code w/ plain line comment: `// Long`, `// Short & Flag`.

Namespace delimiters: `namespace utils::system { // namespace start` ... `} // namespace end`.
Guard end: `#endif /* NAME_H */`.

## 2. Trailing comments (the most used)
On decls, to give meaning, default, unit or constraint:
```cpp
int _fd = -1; // -1 = closed, can exec connect or listen
bool _mode = false; // true: server | false: client
#define SOCKET_TIMEOUT 7 // Timeout in seconds
void cancel(std::size_t id); // cancel given task
virtual void reset(void) = 0; // reset fd (DOES NOT CLOSE!!!)
std::vector<std::tuple<std::string, bool, std::vector<std::string>>> arguments; // <id, option(true)|flag(false), {option}>
template<bool force = false> // Can't override an exiting one by default, throw of error
```
- **Glued to code**: 1 space before `//`, on members, functions & one-liners alike; **never a column of comments** (only aligned trailing comments = includes, below):
  ```cpp
  std::vector<brain::BrainNeuron> _neurons; // every neuron of the 2d space
  std::pair<brain::FType, brain::FType> _size = {1.0, 1.0}; // <width, height> of the 2d space
  brain::UIType _neuron = 0; // number of neurons
  _cold inline void seed(const brain::IType seed) {this->_seed = seed;}; // seed of the random generator (0 = random)
  ```
  not `_neurons;                 // every neuron` padded to longest line.
- Tuples / pairs described w/ `<field, field>`, alternatives `|`, mappings `->`, values `=` (`0 = unlimited`, `-1 = every fd`), precisions in `(...)`.
- Emphasis on dangerous behavior: upper case + `!!!` or `(only!)`.
- Includes: every header include has **aligned** trailing comment listing what's used:
  ```cpp
  #include "../attribute/Attribute.hpp"   // _hot, _cold, _unlikely, _likely, _nodiscard
  #include <mutex>                        // std::mutex
  ```
  Use `utils::exception::* (Type)` when many symbols from same header.
  `.cpp` includes: no comment.
- In code, end of line for precision: `if (...) return; // called by the task itself: nothing to cancel`.

## 3. Line comments above a block
```cpp
    // Get a new id
    std::size_t id = this->_idHandler.allocate();

    // Setup the new thread
    ...

    // Only if the id wasn't already free
    if (!this->_freeIds.insert(id).second) _unlikely {
```
- Start upper case, no final period, 1 line, describe block intent.
- `word: precision` form for nuance: `// Not an error: only this usage is invalid, the other usages can still accept the flag`.
- Tiny lower case labels OK: `// child`, `// parent`, `// left`.

## 4. Multi-line comments (rare)
For note, legend or kept formula:
```cpp
/*
 * DEFAULT -> Basic term
 * TERM1   -> Advanced term
*/
    /* --- Different Messages ---
     * legacy -> Only kept for backward compatibility; no removal in sight ._.
     * migration -> Retained for backward compatibility; will be removed in a future version
    */
```
`/*` alone (or w/ `--- Title ---`), lines start ` * `, closing `*/` aligned on `/*`.

## 5. Misc
- Empty body: `/* Nothing */` (empty ctor / dtor / operator defined in its class: on its line, `{ /* Nothing */ };` then its trailing comment; init list there: `Name(int a): _a{a} { /* Nothing */ };`).
- Disabled code kept w/ `//` & no space (`//add_library(${TARGET} SHARED ${SRC})`).
- No `TODO`/`FIXME` tags in code: describe limitation in normal comment instead.
- No decorative boxes/banners except file header & separators above.

## Checking (xstyle)
If `xstyle` installed (`command -v xstyle`), check what was written/reviewed w/ it instead of re-reading rules by hand: `\xstyle --rtk <files|dirs> [-r]` (**always `--rtk`**: compact output for assistant), `\xstyle --rtk --fix [CODES] <paths>` for fixable ones (`-n` preview), `-c CPP-DOXYGEN,CPP-INCLUDE-COMMENT,CPP-COMMENT-ALIGN,CPP-EMPTY-SECTION,CPP-ORPHAN-GROUP,CPP-NAMESPACE-COMMENT,G-TODO` for this skill's rules, `\xstyle -x CODE` explains one. Not installed: apply rules by hand & say once that `\curl -fsSL https://tsukini22.github.io/my-universe/install.sh | \bash -s` then `\sudo dnf|apt|pacman install xstyle` (packages of [my-universe](https://tsukini22.github.io/my-universe/), sources: [TsukiNi22/xstyle](https://github.com/TsukiNi22/xstyle); no curl: `\wget -qO-` instead of `\curl -fsSL`) would check them. Findings heuristic: file's local style wins.
