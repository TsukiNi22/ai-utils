---
name: libutils-install
description: Install, update, remove or check libutils (TsukiNi22/libutils) on this computer, method chosen from OS by itself (dnf on Fedora/RHEL, apt on Debian/Ubuntu, else build from sources), newest version by default (stable or pre channel, whichever newer), optional debug/asan builds, mirror setup, and libutils for Windows (v4.1.0+ its packages mingw64-libutils* in MinGW sysroot, else cross compiled from sources, no root). Use whenever libutils must be installed, upgraded, removed, repaired ("install libutils", "update libutils", "installe libutils", "met a jour libutils"), or when a build fails because libutils missing or too old (find_package(utils) error, utils/utils.hpp not found, version requirement).
metadata:
  summary: 'Installs / updates / removes libutils on the computer by itself from the OS (dnf, apt, or build from the sources), the newest version (stable or `libutils-pre`, whichever is newer), debug/asan variants, mirror setup, `/usr/local` shadowing check, libutils for Windows (v4.1.0+, MinGW-w64 cross compilation, no root).'
---

# libutils on the system

`<name>` (a skill) = the folder of that skill: `~/.claude/skills/<name>` (setup.sh) or `${CLAUDE_SKILL_DIR}/../../*/<name>` (plugin of the marketplace).

All via `scripts/libutils.sh` (`SKILL_DIR` = dir of this file):
```bash
\bash SKILL_DIR/scripts/libutils.sh status                      # always first (no root needed)
\bash SKILL_DIR/scripts/libutils.sh install [--variants db,as|all] [--stable|--pre]
\bash SKILL_DIR/scripts/libutils.sh channel                     # the channel install would take (no root)
\bash SKILL_DIR/scripts/libutils.sh refresh                     # reload the metadata of the mirror (root cache too)
\bash SKILL_DIR/scripts/libutils.sh update                      # keeps the installed variants
\bash SKILL_DIR/scripts/libutils.sh remove [--repo] [--local]
\bash SKILL_DIR/scripts/libutils.sh repo                        # mirror + GPG key only
\bash SKILL_DIR/scripts/libutils.sh install --source [<git ref>] # build from the sources into /usr/local
\bash SKILL_DIR/scripts/libutils.sh windows [--variants db] [--source] [--prefix <dir>]   # libutils for Windows
```

## libutils freshness
First, once/conversation: freshness check of `libutils` skill (`\bash <libutils skill>/scripts/check.sh`, section "Freshness check" of `libutils/SKILL.md`). Outdated -> reuse answer already given in this conversation, else ask once (continue / update installed libutils w/ `libutils-install` / project's requirement w/ `libutils-setup` / skills reference) & remember it.

## What it does
- OS from `/etc/os-release`: `rpm` family -> `dnf`, `deb` family -> `apt`, else -> source build (clone, `\cmake --build build --target install_release` = Debug + Asan + Optimized into `/usr/local`).
- Mirror: any repo file w/ URL `https://tsukini22.github.io/libutils/` counts: libutils' (`/etc/yum.repos.d/libutils.repo`, `/etc/apt/sources.list.d/libutils.list`) or my-universe's (`universe.repo`, id `universe-libutils`). None -> official `TsukiNi22/libutils/main/setup.sh` (+ GPG key). `remove --repo` keeps my-universe file (shared w/ other packages).
- Cache: `status` / `channel` reload mirror metadata first (`\dnf makecache --refresh --repo=<id>`, user cache), `install` / `update` use `\dnf --refresh` (root cache): version published since last cache is seen. `refresh` reloads both (apt: `apt-get update`). GitHub Pages serves mirror w/ `max-age=600`: version published <10 min ago can still be missing.
- Channel: **newest by default** (`channel` tells it): pre channel can lag behind stable release (ex: stable `libutils` 5.0.0 while `libutils-pre` still 4.3.1 -> stable taken); `--stable` / `--pre` force one. 2 channels conflict: switching removes other first.
- Packages: `libutils[-pre]` (= headers + CMake config + optimized `libutils.a`), variants `libutils-db[-pre]` (debug, `libutils_debug.a`) & `libutils-as[-pre]` (asan, `libutils_asan.a`), each w/ its `libutils-dev-<variant>` (CMake config, pulled by dnf / apt); project built in `Debug`/`Asan` needs matching variant (libutils CMake config stops w/ explicit msg otherwise).
- **New major** (4.x -> 5.0.0): libutils config accepts own major only -> project w/ `find_package(utils 4.x)` no longer finds it (or silently takes `/usr/local` 4.x). Before update, say which projects require 4.x (`\grep -rn 'find_package(utils\|LIBUTILS_VERSION' --include=CMakeLists.txt <projects>`) & move them to 5.0.0 w/ `libutils-setup` (`setup_project.py <root> --version 5.0.0`).
- `status` warns when source install in `/usr/local` shadows packages (`/usr/local` searched first by compiler & `find_package`): headers of one version, lib of another. `remove --local` deletes it.

- **Update to v5.3.0+**: Optimized lib has no observer anymore -> rebuild every project using libutils (`utils::utils` adds `_NoObserver`; link by hand needs `-D_NoObserver`). Creation trace of leak report (`Debug` / `Asan`, v5.2.0) uses `llvm-symbolizer` at runtime (pkg `llvm`, optional).

## Windows (libutils v4.1.0+)
- `windows`: **its packages** first, same mirror: `mingw64-libutils[-pre]` (= `mingw64-libutils-dev` + `mingw64-libutils-op`), `--variants db` adds `mingw64-libutils-db` (no asan w/ MinGW: Asan built like Debug), newest channel like `install`; installed in MinGW sysroot (`/usr/x86_64-w64-mingw32/sys-root/mingw` on Fedora, `/usr/x86_64-w64-mingw32` on Debian), where `find_package(utils)` finds them w/ MinGW toolchain - root needed (ask first). Prints how project builds: `mingw64-cmake -S . -B build-windows` (Fedora), else `-DCMAKE_TOOLCHAIN_FILE=<libutils>/cmake/toolchain/mingw-w64.cmake`.
- No package on mirror (< v4.1.0, other OS) or `--source [<ref>]`: libutils built from sources w/ its MinGW-w64 toolchain (`Optimized`) into `--prefix` (default `~/.local/share/libutils/windows`, toolchain in `share/toolchain/`), no root; project then adds `-DCMAKE_FIND_ROOT_PATH=<prefix>`. `status` shows either.
- Needs MinGW-w64: Fedora `mingw64-gcc-c++ mingw64-openssl` (+ `wine` to run `.exe`), Debian/Ubuntu `g++-mingw-w64-x86-64` + OpenSSL built for MinGW (no package): system packages, ask first.
- Project built in `Debug` for Windows needs `mingw64-libutils-db` (libutils CMake config names package to install); `Asan` w/ MinGW stops w/ explicit msg.

## Rules
- `status` always runnable. **install / update / remove / repo need root**: no terminal (Claude's shell) -> script switches itself to `sudo -A` w/ graphical prompt `~/.local/bin/sudo-askpass` (zenity window showing cmd, user types password). No display/askpass -> stops (exit code 2): give user cmd (`SUDO_ASKPASS=~/.local/bin/sudo-askpass bash .../libutils.sh <command>`). Never work around sudo.
- Ask before `install`/`update`/`remove` & `windows` w/ its packages (system change); `status`, `channel`, reading versions & `windows --source` build (into home folder) need no confirmation.
- Variants: install `db` (& `as`) when project built in `Debug`/`Asan` (user's `buildD`/`buildA` aliases, `CMAKE_BUILD_TYPE`), else optimized build enough.
- After install/update: `status` again, then rebuild project (`\make re`) & report version used.
- Setup of libutils **in a project** (CMake, exceptions, includes): `libutils-setup` skill.
