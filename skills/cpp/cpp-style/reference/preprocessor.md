# Preprocessor conditionals (cpp-style)

Read before writing/moving `#if` / `#ifdef` / `#ifndef` / `#elif` / `#else` / `#endif`.

- **Preprocessor conditionals** (`#if` / `#ifdef` / `#ifndef` / `#elif` / `#else` / `#endif`): directive at **indentation of surrounding code**; all contents (code & directives) indented **+1 level (4 spaces)**. Never directive at col 0 mid indented code; never content left at its directive's level:
  ```cpp
  _cold int utils::platform::close(int fd)
  {
      #ifdef UTILS_WINDOWS
          if (fd < 0) _unlikely {errno = EBADF; return -1;}
          return ::_close(fd);
      #else
          return ::close(fd);
      #endif
  }

  class SharedMemory {
      private:
          void* _ptr = nullptr;
          #ifdef UTILS_WINDOWS
              void* _handle = nullptr; // file mapping HANDLE
          #else
              int _fd = -1; // shm_open fd
          #endif
  };

  #ifdef UTILS_WINDOWS
      // Quote an argument for the command line (file level: the definitions are indented too)
      _cold static std::string quote(const std::string& arg)
      {
          /* ... */
      }
  #endif
  ```
  - Header: include guard != level for C++ code: `#ifndef X_H` at col 0, `#define X_H`, INCLUDE / DEFINE directives & their conditionals indented 4 (`    #ifdef A` + `        #include ...`); namespace, structs, classes & their conditionals stay col 0 (`#ifdef A` + `    struct ...`).
  - Conditional never spans multiple sections / mixes indent levels: close it & **open one per section** (one `#ifdef UTILS_WINDOWS` in DEFINE for macros, another in STRUCT for structs, another in TYPEDEF for aliases) rather than one block w/ content jumping between col 0 & 4.
  - Whole function existing on one platform only: prefer one `#ifdef` **inside** each function body (Unix / Windows impls side by side) over one big file-level block; file building on one platform only -> selected in CMake (`SRC_WINDOWS`), not wrapped in `#ifdef`.
  - Multi-line macros (`\`): continuation lines follow their `#define`, indented +1 level.
