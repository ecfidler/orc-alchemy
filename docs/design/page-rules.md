---
type: Reference
title: Page rules
description: The design rules that apply to each page of Alchemy 5e - no layout shift, text that comes and goes, repeated text, a control that cannot act, one form for one job, a removal, where a value is kept, hover, and the rules that the sheet applies - each with the decisions of the owner that it comes from.
tags: [design, rules]
status: stable
generated: { by: claude-code/agent, at: 2026-12-31T21:40:20Z }
resource: https://linear.app/orc-alchemy/issue/ORC-515/write-the-rules-that-the-repeated-decisions-give
---

# Purpose

The owner gave the same answer to the same kind of question in many
decision rounds (ORC-515). Each rule of this document is such an answer,
stated one time. A spec, a critique or a round applies a rule and does
not ask the question again. The `decision-rounds` skill says how a new
rule gets here.

The rules for the look of a control are in the
[Theme spec](theme.md): [Button weight](theme.md#button-weight), the tap
area on a phone ([Small screens and motion](theme.md#small-screens-and-motion))
and the one small text size ([Type and texture](theme.md#type-and-texture)).

The rules for labels and other user-facing text are in the
[UI text rules](ui-text.md).

When a rule of this document and the spec of a page disagree, the spec
of the page wins for that page, if it names the exception. If it does
not, the rule wins.

# The rules

## No layout shift

A change of state does not move the other parts of a page or change the
size of a dialog.

* A mark, a count, a tag or a hint has a fixed place. The place is there
  before the mark shows.
* A list, a panel and a dialog keep their size when their content
  changes.
* A part that the user opens can grow the page below that part.

The [Character builder spec](character-builder.md#no-layout-shift) and
the [Sheet interactivity spec](sheet-interactivity.md#no-layout-shift)
give the detail and the exceptions of their pages.

## A text that comes and goes

A text that comes and goes shows in
[the status toast](sheet-interactivity.md#the-status-toast). No space is
kept for it. Examples: what the last action did, a refusal, the note of
a wrong entry (ORC-326, ORC-332, ORC-456, ORC-486).

## No text that repeats

Do not add a text that repeats what the page shows beside it. A list has
no sentence that explains the list. A total does not repeat a row. An
option below the heading of its group does not say the name of the group
again (ORC-388, ORC-451, ORC-486, ORC-489).

A caption, a note or a mark that explains a state is a different case.
It is a question for the owner.

## A control that cannot act

* A control that cannot act now stays in its place, disabled. The
  reason is on the page or in the name of the control: a cost button
  when the resource has less than the cost, an option that the character
  cannot take (ORC-332, ORC-450).
* A control that never changes something does not show (ORC-266,
  ORC-302).
* The button that saves a form is the exception. It is always on. A
  save with problems does not save: it lists the problems beside the
  button (ORC-489).
* A disabled Level up button is a second exception. Its reason is a
  tooltip and not a line on the page
  ([Level up spec](level-up.md#when-the-character-cannot-level-up),
  ORC-590).
* A control of a cast that is disabled because of the form of the
  character is a third exception, with a tooltip as well
  ([Wild Shape spec](wild-shape.md#casting), ORC-640). So is the button
  of an item that gives a form, also at 0 hit points
  ([Wild Shape spec](wild-shape.md#the-cloak-of-the-bat), ORC-666).

## One form for one job

* A part has the same form at each width. A second form for a phone
  needs a reason of space (the Attacks table, ORC-485).
* Two pages that do the same job use the same control and the same
  rule. Examples: circles for 8 or fewer and a number for more, for uses
  and for resources (ORC-456); a picker from 7 options, in the forms and
  in the builder (ORC-332); the bar with Save at the foot of the window
  (ORC-489, ORC-508).
* A rule that the owner decided for one page applies to each page with
  the same case, unless the round says that it does not.

## A removal

* One row or one small value goes at once. A note with Undo shows
  (ORC-489).
* A removal that takes picks or text of the user with it asks first.
  The dialog lists what goes. Examples: a class with picks, a level with
  picks, a tab with entries, a feature with text, the layout of the user
  (ORC-333, ORC-335, ORC-455).
* An empty thing goes with no question (ORC-455).
* A change to the play state has no undo. A second click reverses it
  (ORC-265). A cast is the exception, because it has more than one
  effect: its toast has an Undo button (ORC-487). A new level has an
  Undo for the same reason, on a note with no timer (ORC-587). The
  start and the end of a form have an Undo too. Only the note of a form
  that ends by itself has no timer (ORC-635).
* The app does not remove data of the user by itself (ORC-266).

## Where a value is kept

* A fact about the character is in the character record, and goes with
  an export: the worn armor, the size for the capacity, the tabs and the
  order that the user made (ORC-304, ORC-455, ORC-528).
* A view is kept on the device, and the record does not change: the tab
  that was open last, the fold of a block (ORC-454).

## Hover is never the only way

* What a hover shows also shows on keyboard focus, and after a tap or a
  click (ORC-304).
* On a touch screen, a control that looks like text or like a plain box
  has a mark ([Touch marks](theme.md#touch-marks), ORC-485).
* A drag has buttons that do the same move, for the keyboard and for a
  phone (ORC-463).

## Rules that the sheet applies

The sheet applies a rule of the SRD when the rule is certain and has no
roll in it: temporary hit points first, concentration ends at 0 hit
points, a half rounds down (ORC-303, ORC-486). The user can change each
value by hand after that. A rule with a roll, or a rule that the table
decides, stays text.

# A new rule

A rule gets into this document, or into the Theme spec, in three ways:

* A round of the owner decides a general rule, and the PR of that round
  adds it here.
* The step "A new rule" of the `decision-rounds` skill makes a rule
  from answers that repeat.
* A follow-up issue moves a rule that two specs already hold
  (`docs/conventions/spec-format.md`, section "One home for a shared
  rule").

Each rule names the issues of the answers that it comes from.
