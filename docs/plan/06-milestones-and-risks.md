---
type: Plan
title: "06: Milestones, decisions, and risks"
description: "The milestone sequence, the decision record, and the definition of done. Linear has the status and the risk register."
tags: [plan, milestones, decisions]
status: stable
generated: { by: claude-code/agent, at: 2026-12-25T21:16:00Z }
---

# 06: Milestones, decisions, and risks

> Status and sequencing are in Linear, workspace *Orc Alchemy*. Milestones
> M0, M1, and the engine half of M3 were on project Pubdoor-clj. M2 to M8 were on
> project Alchemy 5e. From 2026-11-20, each milestone of this
> document is a Linear project, and a product is an initiative: see
> [Issue tracker](../agents/issue-tracker.md), section "Products, projects
> and milestones". The M8 spec is [Theme spec](../design/theme.md).
> Every milestone's issues carry their acceptance criteria. The *Risk register*, *Plan overview*, and *Compatibility
> contract* are team documents there. This file keeps what an agent working
> in this repository needs without opening Linear: the sequence on one
> screen, the decision record, and the definition of done.

## Milestone sequence

| # | Milestone | Project | Proof |
|---|-----------|---------|-------|
| M0 | Reference and fixtures | Pubdoor-clj | Fixture set committed under `fixtures/`. Done (PR #4) |
| M1 | Engine package 0.1 | Pubdoor-clj | Golden characters evaluate identically in TypeScript tests, and `@pubdoor/dmv` is installable |
| M2 | Local-first viewer | Alchemy 5e | Read-only sheet from `evaluate`, with a Playwright smoke test |
| M3 | Homebrew, engine path and in the app | Both | Lossless and old-spec-acceptance tests green, and homebrew golden characters match |
| M4 | Builder | Alchemy 5e | Golden characters rebuilt from scratch round-trip identically |
| M5 | Import tooling and homebrew UI | Alchemy 5e | A real user's `all-content.orcbrew` and bookmarklet bundle import cleanly |
| M6 | Backend | Alchemy 5e | Multi-device use |
| M7 | The rest | Alchemy 5e | Parity checklist |
| M8 | Theme | Alchemy 5e | All pages use role tokens and package controls, both modes pass AA, and the sheet matches layout F |

A usable standalone app exists after M4. User migration is complete after
M5. Multi-device use arrives after M6. Relative sizes are on the Linear
milestones.

2024 rules support is not in this sequence. It starts after M5 in Linear
project *2024 engine* (ORC-95 to ORC-97). See the decision record below.

## Decision record

- **Why Option 2A over a from-scratch engine.** The investigation showed
  that the rules are about 110 lazy attributes plus about 100 modifier
  constructors with level gating inside macro bodies, and the shipped
  content is 12 classes, 9 races, 319 spells, 337 magic items, and more.
  The magic items become 805 in the content list, which lists each magic
  weapon and armor once per base item. The fork's
  `engine-js/test/content.test.ts` asserts these counts. Re-expressing that
  as data and re-authoring it is a 6 to 9 month critical path on its own.
  Compiling it is weeks. Content identity (contract C3) also becomes
  automatic.
- **Why build the engine in this fork rather than vendor it** (doc 00). The
  fork already has the Clojure toolchain and the running old app. The new
  app needs five small engine patches, which are ordinary commits here. And
  the app repo then never carries Leiningen, shadow-cljs, or the re-frame
  UI.
- **Why the strict entity is the native format.** The engine consumes it,
  it is small, and it makes old-character import a normalization step.
- **Why no PDF.** The user dropped it as a feature. That removes
  `pdf_spec`, `pdf.clj`, the 28 templates, fonts, and image handling from
  scope.
- **Why local-first before the backend.** It is the fastest path to
  something a user can evaluate, it makes the whole app testable without
  infrastructure, and it leaves the backend design unconstrained.
- **Why 2024 support is a later TypeScript engine (option E).** Decided on
  2026-09-23 (ORC-94) from [`docs/reports/2024-rules-support.md`](../reports/2024-rules-support.md). Building a
  dual-edition engine first would put the 6 to 9 month re-authoring back
  on the critical path. Writing 2024 in ClojureScript would grow a
  codebase the owner wants to leave. So the compiled engine serves 2014,
  and a new TypeScript engine adds 2024 after M5 with its own content
  format. 2014 moves onto that engine last, and its acceptance bar is a
  difference report, not identical values. A 2024 character uses only 2024
  content, and 2014 characters are never converted. Until then, every
  document the new app writes carries `"rules": "2014"`, and `evaluate`
  takes a `rules` option.

## Definition of done

- All three contracts in doc 01 have green CI suites.
- Zero unresolved content keys across every golden character and fixture
  pack, except the keys that four fixtures record (doc 01 §C3).
- A user of the old app can follow the published guide to export
  `all-content.orcbrew`, run the exporter bookmarklet, import both into the
  new app, and see every character evaluate to the same sheet values. The
  exception is a character whose homebrew patch D5 rewrites on import
  (doc 01 §Mechanics fidelity).

The same sheet values were required while `@pubdoor/dmv` evaluated 2014
characters. The TypeScript engine took over 2014 (ORC-97), and the bar is now
[the accepted difference report](../reports/2014-engine-differences.md).

## Risks

The risk register is the *Risk register* document in Linear, extended with
what M0 found: JS-only semantics that the JVM oracle had to shim, and real
exports messier than the drift list. Review it at each milestone close, and
add a row when a risk appears in a new form.
