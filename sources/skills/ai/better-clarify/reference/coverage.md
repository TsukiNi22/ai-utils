# Coverage map and problem hunt

The dimensions every spec settles, with what to look at first and the probes that find what is open. A dimension is
`n/a` only with a reason ("nothing is stored: no data section").

## Dimensions

| # | Dimension | Settle | Look first in | Probes |
|---|---|---|---|---|
| 1 | Goal and why | the problem solved, for whom, why now, what changes when it is done | prompt, issues, TODOs, memory | what happens today without it? what is the real need behind the words? |
| 2 | Scope in / out | what is included, what is explicitly not, how far "similar cases" go | prompt, tree, modules named | only this or everything like it? what must not be touched? |
| 3 | Target and users | who runs / reads / uses it, their level, the machines or projects aimed at | README, packaging, CI | one user or many? technical or not? local or shared? |
| 4 | Behavior | the main flow step by step, modes, options, defaults | similar features of the code | what happens first, then? what is automatic, what is asked? |
| 5 | Inputs / outputs | what comes in (args, files, events, prompts), what goes out (files, messages, exit codes, side effects) | existing CLIs, formats | which format, encoding, size, where written, overwritten or not? |
| 6 | Edge cases and errors | empty, huge, missing, duplicated, concurrent, interrupted, invalid; what the user sees on error | error handling of the code | what if it fails half way? retried, rolled back, reported? |
| 7 | Constraints | performance, platforms, versions, dependencies allowed, budget, time, offline | build files, CI matrix | how fast, how big, which OS, may it add a dependency? |
| 8 | Data | what is stored, where, its schema, lifetime, migration of existing data | config, storage code | kept between runs? migrated? backed up? |
| 9 | Security / privacy | secrets, permissions, untrusted input, personal data, what leaves the machine | auth code, rules files | who may run it? what is logged? what is sent outside? |
| 10 | UX / wording | messages, prompts, help text, look, tone, accessibility | existing messages, style skills | exact wording? interactive or not? colors, verbosity? |
| 11 | Language | of the UI, the docs, the code and comments, the generated files | CLAUDE.md, existing docs | which languages, which by default? |
| 12 | Format of the deliverable | code, script, document, PDF, page, package; its structure | prompt | one file or several? where does it go? |
| 13 | Naming | names of files, commands, options, identifiers, the thing itself | conventions of the repo | short or explicit? matches what exists? |
| 14 | Integration | the files / modules touched, the APIs used, what calls it, what it replaces | the code around | new module or inside an existing one? breaking change? |
| 15 | Tests / acceptance | how it is proven to work: test cases, manual checks, criteria a third person can verify | test suite, CI | which cases must pass? measured how? |
| 16 | Docs | README, help, changelog, site, comments to update | docs of the repo | which docs change? examples needed? |
| 17 | Rollout | install, migration, feature flag, release, announcement, order of the steps | setup / release scripts | all at once or in steps? who must act? |
| 18 | Risky / irreversible actions | deletes, overwrites, force-push, publish, send, system changes: what is allowed | the prompt, CLAUDE.md | allowed without asking? backup first? |
| 19 | Priorities | must / should / could, what is cut first when time is short | prompt, deadline | what matters most? what can wait? |
| 20 | Definition of done | the exact state that ends the work | everything above | when do we stop? what is the user checking at the end? |

Add the dimensions specific to the subject when they matter (pricing for a product, levels for a game, the schedule of an
event, the hardware of an embedded tool): one more line in the ledger each.

## Problem hunt

| Problem | Looks like | Ask |
|---|---|---|
| Ambiguous word | "this", "it", "the repo", "clean", "update", "sync", "like before" | which one / which meaning, the readings as options |
| Several readings | a sentence that two developers would build differently | the readings side by side, a `preview` of each result |
| Vague quantity | "fast", "simple", "a few", "big", "often", "secure" | a number or a level, options with real values |
| Open list | "etc.", "ou autre", "...", "and so on", "things like" (not one opened with `/ect`: extend it) | the full list proposed (`multiSelect`), what else is in |
| Undefined term | a name of the user's world, an acronym, a project you do not know | what it is, after looking in the context first |
| Hidden assumption | what you would otherwise decide silently (OS, version, language, default, who runs it) | the assumption stated, confirm or change |
| Missing piece | a step, an input, an error path, a permission the prompt does not mention | how it should work, the sensible default first |
| Wrong premise | the prompt takes as true what is not (a feature, a limit, a cause) | the fact with its source, then what is wanted given it |
| Cost vs gain, risk | a lot of work or danger for little effect | the cheaper or safer alternative, or keep it knowing the price |
| Simpler or existing solution | the project, a tool or a library already does it | reuse it, or why build it again |
| Contradiction in the prompt | two parts that cannot both hold | which wins, or a reconciliation |
| Prompt vs code | the prompt assumes what the code does not do (or the reverse) | change the code, follow the code, or both, with the cost |
| Answer vs answer | a later answer breaks an earlier one | the two named, which wins, or a reconciliation |
| Scope creep | an answer that grows the work far past the prompt | keep it, cut it, or a later step |
| Irreversible step | a delete, an overwrite, a publication, a send | allowed? with a backup? asked each time? |
