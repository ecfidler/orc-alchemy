---
type: Convention
title: Spec format
description: The format of a spec in docs/design/ - rule names, scenarios, one home for a shared rule - and the spec changes and the short proposal of an issue.
tags: [conventions, design, specs, workflow]
status: stable
generated: { by: claude-code/agent, at: 2027-01-02T03:42:00Z }
resource: https://linear.app/orc-alchemy/issue/ORC-535/borrow-three-openspec-ideas-into-the-spec-and-build-workflow
sources:
  - id: openspec-report
    resource: https://claude.ai/artifact/WduoaFc4txrG1PjNVLChYg
    title: OpenSpec and the Orc Alchemy workflow
  - id: openspec
    resource: https://github.com/Fission-AI/OpenSpec
    title: OpenSpec 2.4.1
---

# Summary

A spec in `docs/design/` is the record of how the app behaves. Each
change to the app that changes a behaviour changes its spec in the same
PR. This document gives four rules that keep a spec correct while many
issues change it:

1. Each rule of a spec has a name.
2. A rule that a test can check has a scenario.
3. An issue states its **spec changes** before the code.
4. A mid-size issue that no spec covers gets a **short proposal** first.

The rules come from OpenSpec (ORC-535).[^openspec] We use the ideas, not
the tool. The specs stay in `docs/design/`, and Linear stays the
tracker.[^openspec-report]

The rules apply to a new spec, and to each rule that a change touches in
a spec that exists. Do not rewrite a spec only to apply them.

# The name of a rule

A rule is a section of a spec, and its heading is its name. Refer to a
rule by its file and heading, as a link:
[`features-and-traits.md` § The count](../design/features-and-traits.md#the-count).

* Give one rule one section. When a section holds two rules that change
  apart, split it.
* When you change a rule, keep its heading. An issue, a test name and a
  PR link to the heading.

# Scenarios

A scenario is one case of a rule, written so that a test can check it.
Give a scenario to each rule that a test can check. A rule of look only
(a colour, a size, a font) needs none: `theme.md` and the screenshots
check it.

Put the scenarios at the end of the section of the rule, as a list:

```markdown
Scenarios:

* **When** the user clicks a full use bubble, **then** the bubble
  empties and the toast says "Rage: 1 use spent, 2 left."
* **When** no use is left, **then** the bubbles are disabled with the
  reason "No uses left."
```

* One scenario is one **When** and one **Then**. When the case needs a
  start state, add **Given** at the start.
* Give the exact text that the user reads, in quotes.
* Write a scenario for each branch that changes what the user sees: the
  common case, the empty case, the limit, the error.

The proof check of `project-workflow` (section "Check the Build") matches
each scenario to a test. A scenario with no test is a gap in the report.

# One home for a shared rule

A rule that applies on more than one page has one home:
`docs/design/page-rules.md`, or `theme.md` for a rule of look. A spec
links to that rule and does not copy it. For an exception, see
[Page rules § Purpose](../design/page-rules.md#purpose).

When a change finds the same rule in two specs, file a follow-up issue
in the upkeep project. That issue moves the rule to `page-rules.md`, and
its spec changes list the move: Added for `page-rules.md`, Removed for
each spec.

# Spec changes

An issue that changes what a spec says states the change before the code,
in a section **Spec changes**. Each line names one rule:

```markdown
## Spec changes

* Added: `inventory.md` § The weight line - the box shows "96 / 135 lb."
  and the mark "Over capacity".
* Changed: `features-and-traits.md` § The count - the count shows the
  uses that are left, not the uses that are spent.
* Removed: `theme.md` § The footer link - "+ Add item" is the add chip.
```

* **Added**: a new section or a new scenario.
* **Changed**: the rule that the issue changes, in a few words before and
  after.
* **Removed**: the rule that goes, and why.
* **None**: the issue builds or restores what the spec already says. Name
  the section, for example "None: builds § The tab row as written".
  When the issue changes no behaviour (a refactor, CI, docs), write
  "None: no behaviour changes".

Where the section goes:

| Work | Where |
|---|---|
| A build issue of a project | The plan comment of the issue. "None" when the issue builds its spec section as written. |
| A follow-up or upkeep issue | The issue description, or the plan comment when the description has none. |
| A note of the owner on a finished feature | Under the note, in the numbered list of the issue that records the notes. |
| A PR | The PR description, near the top: the spec changes of each issue in the PR. |

The commit of the issue makes the spec edits that the list names, and
only those. The spec reviewer checks that the two agree. When the build
shows that the list is wrong, change the list first, and say so in the
hand-over.

# Short proposal

An issue gets a short proposal when two things are true:

* It changes what the user sees or does.
* No section of a spec and no decision of a map covers the change.

Examples: an upkeep issue that adds a control, a large note of the
owner that moves to its own issue, a follow-up of a page pass. An issue
that fixes code to match a spec needs no proposal. An issue that changes
no behaviour needs none.

The proposal is part of the plan comment of `linear-issue-workflow`. It
is about half a page:

```markdown
## Proposal

**Why:** the problem, in the words of the issue.
**What changes:** what the user sees or does after the change.
**Spec changes:** the list of the section above.
**Out of scope:** what this issue does not do.
**Questions:** each choice that no rule answers, or "None".
```

Each question goes to the owner with the `decision-rounds` skill.

[^openspec]: OpenSpec 2.4.1, https://github.com/Fission-AI/OpenSpec
[^openspec-report]: OpenSpec and the Orc Alchemy workflow, a report of 2026-12-17, https://claude.ai/artifact/WduoaFc4txrG1PjNVLChYg
