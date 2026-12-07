# One-liners and their alignment (cpp-style)

Read before writing an empty constructor / destructor / operator in its class or a group of one-liner functions
(setters, getters, overloads). `xstyle` checks them (`CPP-INIT-COLON`, `CPP-EMPTY-BODY`, `CPP-ONELINER-ALIGN`) and
fixes the alignment (`--fix CPP-ONELINER-ALIGN`).

- One-liners: no space inside the braces and a `;` after: `{return this->_fd;};`, `{this->_help = false;};`.
- **An empty constructor / destructor / operator defined in its class is one line**, never a `{` / `/* Nothing */` /
  `};` block on several lines: its signature, its init list on the same line, `{ /* Nothing */ };` (a space inside
  the braces: a comment, not a statement), then its trailing comment; an operator that only returns: `{return *this;};`.
  The `:` of an init list on the line of its constructor is **glued to the `)`** (like `class A: public B`), never
  `) :`: `HybridMemory(const std::size_t size, const MemoryMode mode = MemoryMode::Auto): HybridMemory(mode) {this->allocate_(size);}; // ...`
  (`xstyle` rule `CPP-INIT-COLON`).
  The declarations keep their blank line between them (`xstyle` rule `CPP-EMPTY-BODY`, auto fix):
  ```cpp
  HybridMemory& operator=(HybridMemory&& other) noexcept {return *this;}; // take the memory and the handler of other

  // ---------- Constructor --------- //
  HybridMemory(const utils::system::MemoryMode mode = utils::system::MemoryMode::Auto): _requested{mode} { /* Nothing */ }; // select the backend

  HybridMemory(const std::size_t size, std::shared_ptr<utils::system::IGpu> gpu): _requested{utils::system::MemoryMode::Custom}, _gpu{gpu} { /* Nothing */ }; // a user handler

  HybridMemory(HybridMemory&& other) noexcept { /* Nothing */ }; // take the memory and the handler of other

  // ----------- Destructor --------- //
  ~HybridMemory() noexcept { /* Nothing */ }; // release the memory
  ```
  Not (the multi-line form):
  ```cpp
  HybridMemory(HybridMemory&& other) noexcept // take the memory and the handler of other
  {
      /* Nothing */
  };
  ```
- Consecutive similar lines of **one group** share a column (overloads, the setters, the getters, `using`, `case`):
  ```cpp
  _hot _nodiscard bool hasAcceptOverload(void) const override {return false;};
  _hot _nodiscard bool hasRecvOverload(void) const override   {return false;};
  ```
- One-liner functions of a group are aligned **tight**: the `{` of every body sits on the column right
  after the longest signature of the group + **one space**, never a wider fixed column:
  ```cpp
  _cold _nodiscard bool hasWindow(void) const              {return this->_window != nullptr;};
  _cold _nodiscard rtype::engine::IWindow& getWindow(void) {return *this->_window;};
  _cold _nodiscard rtype::engine::Layout& getRoot(void)    {return this->_root;};
  ```
  - **Every line of the group on that column**: no line of the group left further right or left (a group whose
    setters sit on one column and two of its getters on another is wrong).
  - A group is a run of consecutive lines of the **same category** (`/* setter */`, `/* getter */`, the overloads
    of one name, one `enum`'s `case`s): a blank line or a `/* label */` starts a new column; the setters are never
    aligned on the getters.
  - **Count it, never guess it**: the column is the length of the longest signature (its indent included) + 1;
    every other line gets exactly `column - its length` spaces. A space too many or too few is wrong (two spaces
    before `{` on the longest line, a shorter line padded past the column, a group left on an old column after a
    line was added or renamed). xstyle checks it (`CPP-ONELINER-ALIGN`) and fixes it (`--fix CPP-ONELINER-ALIGN`).
  - **Lengths far apart: levels.** When the signatures of the lines to align fall in clearly separate lengths
    (a jump of more than ~12 columns between them), align by **level** instead of one column for all: the short
    ones together on their own tight column, the long ones together on theirs, the levels one after the other
    (short first) with no blank line between them, even if that mixes setters and getters:
    ```cpp
    _cold inline void setToggle(const bool toggle)    {this->_toggle = toggle;};
    _cold _nodiscard inline bool isToggle(void) const {return this->_toggle;};
    _cold inline void setRepeat(const std::chrono::milliseconds delay)      {this->_repeat = delay;};
    _cold _nodiscard inline std::chrono::milliseconds getRepeat(void) const {return this->_repeat;};
    ```
    A level needs **two lines or more**: a single short (or long) one never stands alone, it joins the closest
    level and takes its column:
    ```cpp
    _cold _nodiscard inline bool isToggle(void) const                       {return this->_toggle;};
    _cold inline void setRepeat(const std::chrono::milliseconds delay)      {this->_repeat = delay;};
    _cold _nodiscard inline std::chrono::milliseconds getRepeat(void) const {return this->_repeat;};
    ```
    Lengths close together (the usual `/* setter */` and `/* getter */` groups): one column per group, as above.
    No space is ever "for later".
  - The trailing comment of a one-liner is **glued**: one space after `};`, never a second column of comments:
    `_cold inline void seed(const brain::IType seed) {this->_seed = seed;}; // seed of the random generator`.
  Include comments keep their own alignment (see `cpp-comments`), this rule is only for functions.
