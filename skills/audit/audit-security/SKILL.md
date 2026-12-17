---
name: audit-security
description: Security & memory-safety audit of whole project in back-to-back passes - memory errors that can crash it or be exploited (overflows, use after free, client-triggerable leaks, races), injection (shell, SQL, path, format strings), authentication / authorization holes, secrets, crypto, network exposure, files & permissions, untrusted input, vulnerable dependencies - each finding verified w/ evidence & fixed at once, then new full pass while last one still found something; ends w/ PDF report (report) of everything found & fixed. Use whenever user asks for security audit, vulnerability / exploit hunt or memory-error audit fixed until clean: "security audit", "find vulnerabilities", "is it hackable", "audit de securite", "cherche les failles", "passe sur tout le projet pour les failles", "c'est piratable ?".
metadata:
  summary: 'Security / memory-safety audit of the whole project in passes back to back (sanitizers, dependencies, static tools, fuzzing, attacks on the running program, a review of memory, DoS, injection, auth, secrets, crypto, files, network), each finding verified and fixed at once, a new pass while the last one still found something; a PDF report of what was fixed.'
---

# Security audit (until a clean pass)

`<name>` (a skill) = the folder of that skill: `~/.claude/skills/<name>` (setup.sh) or `${CLAUDE_SKILL_DIR}/../../*/<name>` (plugin of the marketplace).

User wants: **whole project** gone through for every flaw that crashes it, leaks, or lets someone in, **fixed as found**, passes **restarted at once** while last one still found something - insist, not 1 pass + list. End: **PDF only** report of found & fixed.

## 1. Before the first pass
- Scope: whole repo (`\git rev-parse --show-toplevel`, or current folder), unless request names a part.
- What it is: languages, build system, how it runs (binary, server, library, web page, mobile app), **what reaches it from outside** (network ports, HTTP routes, sockets, files it reads, command line, env, IPC, plugins) = attack surface, written once & kept updated across passes.
- Its tests & how to build them: pass ends w/ build + tests green.
- Fixes are part of skill (user asked): no question per fix. Ask (1 call of questions popup, French) only when fix changes behaviour user relies on (protocol, option, default, data on disk) or needs architectural choice; rest fixed directly. Never commit/push (user's git rules), never delete data.
- Mode: 1 agent default. Parallel subagents (1 per attack-surface area) only when user asks/agrees (propose w/ agent count + why); never fork agent.

## 2. One pass (always the whole scope)
Pass covers everything, every time (fix can open new hole elsewhere): tooling -> review -> verification -> fixes.

### Tooling
- **Sanitizers** (C / C++): `\bash <audit-bugs>/scripts/sanitize_build.sh <project> all [--run "<cmd>"]` (copy in /tmp, ASan + UBSan then TSan, tests run): every report = lead.
- **Dependencies**: `\python3 <audit-deps>/scripts/vulns.py <project> --json /tmp/vulns.json --md /tmp/vulns.md` (known vulns, compromised versions, transitive too): finding when vulnerable code reachable.
- **Static tools** when installed (ask before installing): `clang-tidy` (`bugprone-*,cert-*,clang-analyzer-security*,
  concurrency-*`), `cppcheck --enable=all`, `semgrep --config auto`, `bandit` (Python), `shellcheck`, `gosec`, `cargo audit`, `\npm audit`, `gitleaks` / `trufflehog` (secrets in files + history). `\xstyle --rtk` when installed (rules that hide bugs: casts, unchecked returns, silent excepts).
- **Fuzz parsers** reading outside input when harness cheap (libFuzzer / AFL on C/C++ parser, short `hypothesis` run in Python): few min/parser, crashes = findings.
- **Run it**: start program (or its server) in isolated env (own config / data / port / socket) & try attacker moves: oversized inputs, malformed frames, path traversal (`../`), shell metacharacters, no auth, replayed/forged tokens, concurrent requests, client disconnecting mid-request.

### Review (read the code, every item searched explicitly)
|Category|Look for|
|Memory|buffer / heap / stack overflows, OOB reads (`[]`, `memcpy`, `strcpy`, `sprintf`, pointer arithmetic), use after free / move, double free, dangling refs & views, uninitialized reads, int overflow on sizes/lengths, signed/unsigned conversions, unbounded allocs from outsider-given length|
|Crash / DoS|unchecked syscalls & returns, exceptions escaping threads/callbacks (process ended), unbounded loops, input-controlled recursion/queues, resources never released (fds, threads, sockets), missing timeouts, lock held on slow call, panic/abort reachable from input|
|Injection|shell (`system`, `popen`, `\sh -c` w/ data), SQL, path traversal & symlink following, format strings, template / HTML / JS injection (XSS), header & log injection, deserialization of untrusted data, regex DoS|
|Auth & access|missing/bypassable authentication, authorization checked client-side only, default password/token, tokens predictable or never expiring, session fixation, CSRF, CORS / origin checks, privilege of what runs (root, setuid), local socket/file other users can open|
|Secrets & crypto|keys, tokens, passwords in code, logs, errors, URLs, crash dumps or git history; weak/home-made crypto, no TLS / certificate checks skipped, non-cryptographic RNG for secrets, non-constant-time comparisons|
|Files & system|world-readable/writable files & folders (`umask`, `chmod`), fixed-name temp files, TOCTOU, unsafe `PATH` lookups, env trusted blindly, untrusted downloads executed, update/install steps w/o verification|
|Network|listening on all interfaces when local enough, no rate limit, no size limits on requests/frames, trust in `Host` / `X-Forwarded-*`, open redirects, SSRF|
|Concurrency|data races on shared state, check-then-act on files/maps, signal handlers doing too much|
Other languages: same categories adapted (`eval`, `pickle`, `subprocess(shell=True)`, prototype pollution...).

### Verification (every finding, before fixing)
Prove it: reproduction (test, request, input, sanitizer report) or exact code path from outside input -> flaw. Finding w/o evidence dropped (in report as false positive + reason). Rank: critical (RCE, auth bypass, secrets leaked, crash from network), high, medium, low.

### Fixes (in the same pass)
- Root cause, minimal, project's style (`cpp-style`, `coding-style`, `comments`); never a check hiding symptom only.
- Regression test per fix when project has tests (reproduction becomes test).
- Then rebuild + run every test: fix breaking something reworked before pass ends.

## 3. Insist: the next pass at once
- After pass that **found & fixed anything**: next full pass right away, w/o asking (fixed code reread, what fixes changed in scope).
- Stop only after pass finding **nothing new** (tooling clean, review empty); then 1 last confirmation run of tests + sanitizers.
- Finding not fixable now (user choice, dependency w/o fixed version): listed open, doesn't keep loop going by itself.
- Safety cap: 10 passes; reaching it stated plainly in report w/ what still came up.
- Between passes: 1-line chat status (pass n: found x, fixed y), nothing more.

## 4. Report (PDF only)
Via `report` skill, format **PDF only** (no question): `audit/<YYYY-MM-DD>-security.pdf` at repo root (or current folder), never `docs/`; English unless asked otherwise (`md2pdf.py ... --format pdf`, Markdown source written in /tmp only).
- **Summary**: passes run (+ why stopped), findings per severity, fixed / open / false positives, commit audited.
- **Attack surface**: what reaches project from outside + how each entry now protected.
- **Fixed**: per finding (most severe first) - `file:line`, category, severity, what attacker could do, evidence / reproduction, fix, regression test, pass found in.
- **Open**: what not fixed + why, decision needed.
- **Tools**: what ran each pass, what missing (+ install command).
In chat: verdict (counts per severity, passes) + PDF path only.
