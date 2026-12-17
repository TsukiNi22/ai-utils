# One-liners and their alignment (cpp-style)

Read before writing empty ctor/dtor/operator in its class | group of one-liner fns (setters, getters, overloads). `xstyle` checks them (`CPP-INIT-COLON`, `CPP-EMPTY-BODY`, `CPP-ONELINER-ALIGN`) & fixes alignment (`--fix CPP-ONELINER-ALIGN`).

- One-liners: no space inside braces + `;` after: `{return this->_fd;};`, `{this->_help = false;};`.
- **Empty ctor/dtor/operator defined in its class = one line**, never `{` / `/* Nothing */` / `};` multi-line block: signature, init list on same line, `{ /* Nothing */ };` (space inside braces: comment, not statement), then trailing comment; operator that only returns: `{return *this;};`. `:` of init list on ctor's line **glued to `)`** (like `class A: public B`), never `) :`: `HybridMemory(const std::size_t size, const MemoryMode mode = MemoryMode::Auto): HybridMemory(mode) {this->allocate_(size);}; // ...` (`xstyle` rule `CPP-INIT-COLON`).
  Declarations keep blank line between them (`xstyle` rule `CPP-EMPTY-BODY`, auto fix):
  ```cpp
  HybridMemory& operator=(HybridMemory&& other) noexcept {return *this;}; // take the memory and the handler of other

  // ---------- Constructor --------- //
  HybridMemory(const utils::system::MemoryMode mode = utils::system::MemoryMode::Auto): _requested{mode} { /* Nothing */ }; // select the backend

  HybridMemory(const std::size_t size, std::shared_ptr<utils::system::IGpu> gpu): _requested{utils::system::MemoryMode::Custom}, _gpu{gpu} { /* Nothing */ }; // a user handler

  HybridMemory(HybridMemory&& other) noexcept { /* Nothing */ }; // take the memory and the handler of other

  // ----------- Destructor --------- //
  ~HybridMemory() noexcept { /* Nothing */ }; // release the memory
  ```
  Not (multi-line form):
  ```cpp
  HybridMemory(HybridMemory&& other) noexcept // take the memory and the handler of other
  {
      /* Nothing */
  };
  ```
- Consecutive similar lines of **one group** share a column (overloads, setters, getters, `using`, `case`):
  ```cpp
  _hot _nodiscard bool hasAcceptOverload(void) const override {return false;};
  _hot _nodiscard bool hasRecvOverload(void) const override   {return false;};
  ```
- One-liner fns of a group aligned **tight**: `{` of every body on column right after longest signature of group + **one space**, never wider fixed column:
  ```cpp
  _cold _nodiscard bool hasWindow(void) const              {return this->_window != nullptr;};
  _cold _nodiscard rtype::engine::IWindow& getWindow(void) {return *this->_window;};
  _cold _nodiscard rtype::engine::Layout& getRoot(void)    {return this->_root;};
  ```
  - **Every line of group on that column**: no line left further right/left (group w/ setters on one column & two getters on another = wrong).
  - Group = run of consecutive lines of **same category** (`/* setter */`, `/* getter */`, overloads of one name, one `enum`'s `case`s): blank line | `/* label */` starts new column; setters never aligned on getters.
  - **Count it, never guess**: column = len of longest signature (indent incl.) + 1; every other line gets exactly `column - its length` spaces. Space too many/few = wrong (two spaces before `{` on longest line, shorter line padded past column, group left on old column after line added/renamed). xstyle checks (`CPP-ONELINER-ALIGN`) & fixes (`--fix CPP-ONELINER-ALIGN`).
  - **Lengths far apart: levels.** When signatures fall in clearly separate lengths (jump > ~12 columns), align by **level** not one column for all: short ones together on own tight column, long ones on theirs, levels consecutive (short first) w/o blank line between, even if mixing setters & getters:
    ```cpp
    _cold inline void setToggle(const bool toggle)    {this->_toggle = toggle;};
    _cold _nodiscard inline bool isToggle(void) const {return this->_toggle;};
    _cold inline void setRepeat(const std::chrono::milliseconds delay)      {this->_repeat = delay;};
    _cold _nodiscard inline std::chrono::milliseconds getRepeat(void) const {return this->_repeat;};
    ```
    Level needs **>=2 lines**: single short (or long) one never alone, joins closest level & takes its column:
    ```cpp
    _cold _nodiscard inline bool isToggle(void) const                       {return this->_toggle;};
    _cold inline void setRepeat(const std::chrono::milliseconds delay)      {this->_repeat = delay;};
    _cold _nodiscard inline std::chrono::milliseconds getRepeat(void) const {return this->_repeat;};
    ```
    Lengths close (usual `/* setter */` & `/* getter */` groups): one column per group, as above. No space ever "for later".
  - Trailing comment of one-liner **glued**: one space after `};`, never second comment column: `_cold inline void seed(const brain::IType seed) {this->_seed = seed;}; // seed of the random generator`.
  Include comments keep own alignment (see `cpp-comments`); rule only for fns.
