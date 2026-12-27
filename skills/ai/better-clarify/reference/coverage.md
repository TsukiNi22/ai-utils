# Coverage map and problem hunt

Dimensions every spec settles + where to look first + probes finding what's open. Dimension=`n/a` only w/ reason ("nothing is stored: no data section").

## Dimensions

|#|Dimension|Settle|Look first in|Probes|
|1|Goal & why|problem solved, for whom, why now, what changes when done|prompt, issues, TODOs, memory|what happens today w/o it? real need behind the words?|
|2|Scope in/out|what's included, what explicitly not, how far "similar cases" go|prompt, tree, modules named|only this or everything like it? what must not be touched?|
|3|Target & users|who runs/reads/uses it, their level, machines/projects aimed at|README, packaging, CI|one user or many? technical or not? local or shared?|
|4|Behavior|main flow step by step, modes, options, defaults|similar features of code|what happens first, then? what automatic, what asked?|
|5|Inputs/outputs|in (args, files, events, prompts), out (files, messages, exit codes, side effects)|existing CLIs, formats|format, encoding, size, where written, overwritten or not?|
|6|Edge cases & errors|empty, huge, missing, duplicated, concurrent, interrupted, invalid; what user sees on error|error handling of code|fails half way? retried, rolled back, reported?|
|7|Constraints|perf, platforms, versions, deps allowed, budget, time, offline|build files, CI matrix|how fast, how big, which OS, may add dep?|
|8|Data|what stored, where, schema, lifetime, migration of existing data|config, storage code|kept between runs? migrated? backed up?|
|9|Security/privacy|secrets, permissions, untrusted input, personal data, what leaves machine|auth code, rules files|who may run it? what logged? what sent outside?|
|10|UX/wording|messages, prompts, help text, look, tone, accessibility|existing messages, style skills|exact wording? interactive or not? colors, verbosity?|
|11|Language|of UI, docs, code & comments, generated files|CLAUDE.md, existing docs|which languages, which default?|
|12|Format of deliverable|code, script, document, PDF, page, package; its structure|prompt|one file or several? where does it go?|
|13|Naming|names of files, commands, options, identifiers, the thing itself|repo conventions|short or explicit? matches existing?|
|14|Integration|files/modules touched, APIs used, what calls it, what it replaces|surrounding code|new module or inside existing? breaking change?|
|15|Tests/acceptance|how proven to work: test cases, manual checks, criteria a 3rd person can verify|test suite, CI|which cases must pass? measured how?|
|16|Docs|README, help, changelog, site, comments to update|repo docs|which docs change? examples needed?|
|17|Rollout|install, migration, feature flag, release, announcement, step order|setup/release scripts|all at once or in steps? who must act?|
|18|Risky/irreversible actions|deletes, overwrites, force-push, publish, send, system changes: what allowed|prompt, CLAUDE.md|allowed w/o asking? backup first?|
|19|Priorities|must/should/could, what cut first when time short|prompt, deadline|what matters most? what can wait?|
|20|Definition of done|exact state ending the work|everything above|when stop? what user checks at end?|

Add subject-specific dimensions when they matter (pricing for product, levels for game, event schedule, hardware of embedded tool): +1 ledger line each.

## Problem hunt

|Problem|Looks like|Ask |
|Ambiguous word|"this", "it", "the repo", "clean", "update", "sync", "like before"|which one / which meaning, readings as options |
|Several readings|sentence that two developers would build differently|readings side by side, `preview` of each result |
|Vague quantity|"fast", "simple", "a few", "big", "often", "secure"|number or level, options with real values |
|Open list|"etc.", "ou autre", "...", "and so on", "things like" (not one opened with `/ect`: extend it)|full list proposed (`multiSelect`), what else is in |
|Undefined term|name of user's world, acronym, project you do not know|what it is, after looking in context first |
|Hidden assumption|what you would otherwise decide silently (OS, version, language, default, who runs it)|assumption stated, confirm or change |
|Missing piece|step, input, error path, permission prompt does not mention|how it should work, sensible default first |
|Wrong premise|prompt takes as true what is not (feature, limit, cause)|fact with its source, then what is wanted given it |
|Cost vs gain, risk|lot of work or danger for little effect|cheaper or safer alternative, or keep it knowing price |
|Simpler or existing solution|project, tool or library already does it|reuse it, or why build it again |
|Contradiction in prompt|two parts that cannot both hold|which wins, or reconciliation |
|Prompt vs code|prompt assumes what code does not do (or reverse)|change code, follow code, or both, with cost |
|Answer vs answer|later answer breaks earlier one|two named, which wins, or reconciliation |
|Scope creep|answer that grows work far past prompt|keep it, cut it, or later step |
|Irreversible step|delete, overwrite, publication, send|allowed? with backup? asked each time? |
