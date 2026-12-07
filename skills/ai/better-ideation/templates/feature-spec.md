# {{NAME}} - Feature Spec

> {{ONE_SENTENCE}}

Seed: *"{{SEED}}"* - project {{PROJECT}}, {{ROUNDS}} rounds, {{DATE}}.

## 1. Context
*What exists today in the project (files, modules, behavior), the gap, who asked and why.*

## 2. Goal
*What the user can do once it ships; what stays the same.*

## 3. Behavior
*The flow step by step, options and defaults, what is automatic, what is asked; drawn in text when it helps.*

## 4. Interface
*UI, commands and flags, API signatures, config keys, messages: their exact wording.*

## 5. Design
*Where it lives in the code, the modules touched, data model and storage, the main algorithm, alternatives rejected.*

## 6. Edge cases and errors
| Case | Behavior | Message |
|---|---|---|

## 7. Compatibility and rollout
*Breaking changes, migration of existing data / configs, flag or progressive rollout, docs to update.*

## 8. Tests and acceptance
- [ ] *Checkable criteria: input, action, expected result.*

## 9. Effort and risks
*Size (S / M / L), the riskiest part, what to prototype first.*

## 10. Decisions log
| # | Decision | Round | Why |
|---|---|---|---|

## 11. Parked ideas

---

## Coherence checks (round 4)
- The behavior matches the conventions of the project (naming, style, existing similar features).
- The interface covers every behavior; every edge case has a message.
- The design touches only what the scope allows; migrations cover every existing data format.
- Every acceptance criterion maps to a behavior; the effort fits the priority.
