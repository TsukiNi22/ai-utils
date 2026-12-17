---
name: benchmark
description: Benchmark & profile current program (C/C++ first, also Rust & Python) w/ available tools (perf stat/record/report, hyperfine, valgrind callgrind/massif, heaptrack, flame graphs), asking before installing missing tool - optimized build w/ symbols in a copy, wall time, hardware counters, hot functions (self & inclusive), hot lines, memory - then analysis of what is slow & why, each finding classified as quick win or complex change w/ estimated gain, delivered as PDF/Markdown report (report skill), optionally the optimizations w/ before/after comparison. Use whenever user asks for benchmark, profiling, performance analysis, what is slow, which function takes the time or how to optimize a program, e.g. "benchmark it", "profile this", "why is it slow", "fais un benchmark", "profile le programme", "qu'est-ce qui est lent", "pourquoi c'est lent", "optimise les perfs".
metadata:
  summary: 'Profiling of the current program (perf stat / record, hyperfine, callgrind, heaptrack, flame graph; missing tools installed only after a yes): hot functions, why they are slow, quick wins vs complex changes with their gain, PDF report, optional before / after.'
---

# Benchmark & profiling

`SKILL_DIR` = dir of this file. Scripts: `scripts/tools.sh` (tools available / install cmds), `scripts/profile.sh` (build + measures), `scripts/hotspots.py` (tables for report). Reports: `report` skill. Nothing committed; outputs stay in `/tmp/benchmark-*` unless user asks.

## 1. Ask (one call of the questions popup, French) - only what the request doesn't say
- **Scénario mesuré**: cmd(s) + inputs, representative of real use (big input, test suite, benchmark target...); propose obvious one from project (`./<binary> <typical args>`, GTest binary).
- **Ce qui compte**: temps CPU / latence, mémoire, les deux.
- **Profondeur**: `Rapide (perf + temps) (Recommandé)` · `Complète (+ callgrind + mémoire, plus lent)`. Report format asked by `report` skill (once).

## 2. Tools
```bash
\bash SKILL_DIR/scripts/tools.sh
```
Lists `perf`, `hyperfine`, `valgrind`, `heaptrack`, `flamegraph`, `/usr/bin/time`, `py-spy` w/ OS install cmd + `perf_event_paranoid` level. Tool **useful for chosen depth** missing -> ask (questions popup): `Installer (je lance la commande)` · `Tu les installes (commande donnée)` · `Continuer sans`. Never install w/o yes. Root cmds via env sudo method (this computer: `SUDO_ASKPASS=~/.local/bin/sudo-askpass sudo -A <command>`, see global instructions). `perf_event_paranoid` > 2 -> same question for `\sudo sysctl kernel.perf_event_paranoid=2` (until next reboot). W/o perf: wall time + callgrind still work; w/o anything: `/usr/bin/time` only, say so in report.

## 3. Measure
```bash
\bash SKILL_DIR/scripts/profile.sh --project <root> --cmd "<binary> <args>" [--cwd <inputs dir>] [--runs 10] \
    [--callgrind] [--memory] --out /tmp/benchmark-<name>
\python3 SKILL_DIR/scripts/hotspots.py /tmp/benchmark-<name> --md /tmp/benchmark-<name>/hotspots.md --json /tmp/benchmark-<name>/hotspots.json
```
- CMake project: rebuilt in `/tmp` copy (uncommitted changes incl.) in `Optimized` mode of user's CMake (else `Release`) w/ `-g -fno-omit-frame-pointer`; copy's binaries first in `PATH` while cmd runs. **Never profile Debug / Asan build.** Already built program: `--no-build`.
- Measures: wall time (hyperfine, else `/usr/bin/time` w/ max RSS), `\perf stat` (user space counters: IPC, branch & cache misses), `\perf record` (cpu-clock samples w/ call graphs: one stream on hybrid CPUs), self/inclusive reports, flame graph (`flame.svg`) when FlameGraph scripts exist, callgrind (exact instr counts, use **small** input: 20-50x slower) & heaptrack/massif w/ `--memory`.
- Variance: stddev > 5 % of mean -> more `--runs`, close heavy programs, say so in report.
- **Rust**: `cargo build --release` w/ `[profile.release] debug = true` (or `CARGO_PROFILE_RELEASE_DEBUG=true`), then `profile.sh --no-build --cmd "target/release/<bin> ..."`. **Python**: `py-spy record -o /tmp/py.svg -- python3 x.py` (flame graph) & `\python3 -m cProfile -s cumtime x.py | \head -40`.

## 4. Analyse (the real work: the tables only say where, the code says why)
Each hot spot (top 10 self + top program functions in inclusive table):
- callers: `\perf report -i <out>/perf.data --no-children -S '<symbol>' -G --stdio | \head -60`;
- lines: `\perf annotate -i <out>/perf.data '<symbol>' --stdio | \head -80` (or `callgrind_annotate --auto=yes`);
- read code, find cause, estimate gain (time share x expected speedup) & risk. Classify each finding:
- **Quick win** (local change, low risk): regex compiled per call / `std::regex` in loop (hand-written scan, compiled once, or faster engine), by-value copies of big objects, allocs in hot loop (`reserve`, reuse buffers), 2 lookups instead of 1 (`find` + `[]`), `std::endl` flushes, `std::map` where `unordered_map` / sorted vector fits, `std::function` / virtual calls in innermost loop, string concat in loop, exceptions as control flow, logging / verbose formatting done even when disabled, unbuffered I/O, lock taken per item.
- **Complex** (design change): algo complexity (O(n^2) on big inputs), data layout (AoS -> SoA, cache misses), parallelism (threads, `utils::pool::Cluster`), I/O strategy (mmap, batching), caching/memoization, external lib (SIMD, regex engine). Counters help: IPC < 1 -> memory bound (cache misses, layout); high branch misses -> unpredictable branches; high `sys` time -> syscalls (`strace -c`).

## 5. Report (report skill)
Location `audit/<YYYY-MM-DD>-benchmark.md|pdf` at repo root. Structure:
1. **Summary**: table `Point | Conclusion` (scenario, wall time mean +- stddev, IPC, 3 hottest spots w/ share, best expected gains).
2. **Measures**: env (`info.txt`: CPU, kernel, build type, cmd), wall time & counters tables (`hotspots.md`).
3. **Hot spots**: self & program tables of `hotspots.md`, flame graph (`![](flame.svg)` when exists).
4. **Findings**: numbered, `1. **Finding.** cause (file:line), share of the time, fix, expected gain, risk`, split in `### Quick wins` & `### Complex changes`.
5. **Recommendations**: table ordered by gain/effort (`Change | Gain | Effort | Risk`).
6. **Reproduce**: exact `profile.sh` cmd, output dir.

## 6. Optimize (only if the user asks, after the report)
Ask which findings to apply (multiSelect). Apply one by one, keep behavior (run tests), re-run **same** `profile.sh` cmd (same inputs, same runs) & add `Before | After | Gain` table to report. Change gaining ≤ variance -> reverted & said so.
