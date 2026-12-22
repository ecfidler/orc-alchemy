---
type: Reference
title: Homebrew forms spec
description: The settled design of the homebrew content forms for M9 - layout, the leave guard and the draft of a form, field styling, modifiers added from a list, pickers and tokens, feature uses with a sheet preview, the Resources section and the Cost control of the class forms, suggested interactivity for imported content, engine 0.4.0, and the Customize dialog of M5.1 for feats, backgrounds and races, with the guided Custom Origin dialog.
tags: [design, homebrew, forms]
status: stable
generated: { by: claude-code/agent, at: 2026-12-22T03:04:39Z }
resource: https://linear.app/orc-alchemy/issue/ORC-180/map-improve-the-homebrew-content-forms-and-feature-uses
sources:
  - id: orc-180
    resource: https://linear.app/orc-alchemy/issue/ORC-180/map-improve-the-homebrew-content-forms-and-feature-uses
    title: "Map: improve the homebrew content forms and feature uses (the decisions index)"
  - id: builder-notes
    resource: https://linear.app/orc-alchemy/document/notes-regarding-the-content-builder-pages-88f7f6f937ac
    title: Notes regarding the content builder pages (Ethan)
---

# Purpose

This document is the spec for M9 — Homebrew forms. The M9 build tickets in
Linear build what it describes. It collects the decisions of the map
[Map: improve the homebrew content forms and feature uses](https://linear.app/orc-alchemy/issue/ORC-180/map-improve-the-homebrew-content-forms-and-feature-uses).[^orc-180]
Each decision is in full in the resolution comment of its Linear ticket.
This document gives the rules that a builder needs.

The forms are the 13 files in `packages/app/src/components/builders/`. The
look comes from the [Theme spec](theme.md): theme tokens, fonts, controls
and notes. This document adds the layout of a form and the new controls.
The [Page rules](page-rules.md) give the rules that each page shares
(ORC-515).

When this document and a prototype disagree, this document wins. When this
document says nothing, use the prototype.

M5.1 opens these forms in a dialog in the character builder, to customize
an option for one character. See [Customize](#customize).

## Prototypes

The prototypes are throwaway HTML. Use them as the visual reference for
sizes, spacing and CSS. Copies are in [`prototypes/`](prototypes/). Open a
file in a browser.

| Prototype | File | Artifact | Use this view |
|---|---|---|---|
| Form layout | [orc-184-form-layout-prototype.html](prototypes/orc-184-form-layout-prototype.html) | [Homebrew Form Layouts](https://claude.ai/artifact/Kt417K71V82UgEMwnpQub7) | Layout D with boxed fields |
| Uses | [orc-186-uses-prototype.html](prototypes/orc-186-uses-prototype.html) | [Feature Uses Prototype](https://claude.ai/artifact/NdiRExpv2NHv2AZWSfwLqu) | Variant A |
| Pickers | [orc-190-picker-prototype.html](prototypes/orc-190-picker-prototype.html) | [Homebrew Form Pickers](https://claude.ai/artifact/SExwPCKBNyjijr9Rt8oYuT) | Variant D |
| Subclass spells | [orc-191-spells-table-prototype.html](prototypes/orc-191-spells-table-prototype.html) | [Subclass Spells Table](https://claude.ai/artifact/62HnpM69BkiBjAkSJygLii) | Variant B |

The Artifacts need a claude.ai sign-in. The copies here do not.

The layout prototype is older than the picker prototype. Where it shows a
grid of checkboxes with short names, the picker rules of this document
replace the grid.[^builder-notes]

# Terms

`GLOSSARY.md` at the repository root defines the terms of this document:
**Modifier**, **Common modifier**, **Picker**, **Token**, **Interactivity**,
**Uses** and **Suggested interactivity**.

In this document, a token is always a pick on a form. A color or size of
the theme is a "theme token". An "ability modifier" is the game value, not
a modifier of a form.

# What each form gets

| Form | Layout and styling | Add a modifier | New controls |
|---|---|---|---|
| Feat | Yes | Yes | Yes, with uses and a feature list |
| Race | Yes | Yes | Yes |
| Subrace | Yes | Yes | Yes |
| Background | Yes | No, all groups show | Yes |
| Class | Yes | No, all groups show | Yes |
| Subclass | Yes | Yes | Yes, with the spells table |
| Magic item | Yes | Yes | Yes |
| Monster | Yes | Yes | Yes |
| Spell | Yes | No | Class list picker only |
| Selection, language, invocation, boon | Yes | No | None. They have no checkboxes. |

A form must not change what it stores, except where this document says so.
A test for each form opens an imported item, saves it, and compares.

# Layout

* One column, about 720px wide.
* The order is: name, description, the base fields of the form (race: size
  and speed), then the modifiers, then Features.
* The label is above its field, in Inter caps.
* Each modifier is a section. Its title is in Inter caps on a section rule.
* Each form keeps the order of its groups of today. Features (monster:
  Actions / features) is always last. This order is the **form order**.

# The frame of a form

Added by the design pass of the forms (ORC-489). The frame is the part that
the 13 forms share: the Back link, the title, the pack field, the problems,
Save and Cancel. A change to the frame changes each form.

* **Back link:** a ghost link button above the title. Its text names the
  place that it goes to: "Back to My Content", "Back to the entry" for a
  form that a Compendium entry opened, or "Back to" and the name of the
  pack for a form that the page of a pack opened.
* **Title:** the `h1` is "New spell" for a new item. For a stored item it
  names the item: "Edit spell: Penumbral Ray". The name is the stored name,
  so it does not change while the user types. The title has the page title
  style of the [Theme spec](theme.md).
* **Sections:** the title of each section is also a heading of level 2.
  Thus a screen reader lists the sections of a long form. The titles in a
  [preview](#preview) are not headings.
* **Pack field:** "Pack to save in" is at most 26rem wide. A click
  opens the list of the stored packs, and so does a letter. A line under the field
  says: "The pack to save the spell in or the name of a new pack." When
  the name is not a stored pack, the line says: "This is a new pack that
  will be created on save."
* **A name that is taken:** when the pack already has an item of the type
  with the same key, and that item is not the one that the form opened, the
  name has a problem: "This pack already has a spell with this name." Thus
  a save cannot replace another item.
* **A field with a problem** has a red border (`--danger`) and its problem
  under it.
* **Save** is a solid button. **Cancel** is a ghost link to the place of
  the Back link. See [Save and the problems](#save-and-the-problems).
* **The bar:** Save, Cancel and the problem line are in a bar that stays at
  the foot of the window, at each width. The bar has the `--paper` fill
  and a `--rule-strong` line above it. At the end of the form it is in the
  flow, so it hides nothing. A control that gets the focus scrolls clear
  of the bar. A toast shows above the bar. A save that fails says why in
  the bar.
* **Enter** in a one-line field does not save. Save is the button. Enter
  in a text area starts a new line, and Enter on a button clicks it.
* **After a save**, the status toast of the app says what the save did:
  "Saved Penumbral Ray in My Spells." A type that is not in a pack has no
  pack name: "Saved Common.".
* **Focus:** after "Add a feature", the focus is in the name of the new
  feature. After a delete of a feature, the focus is on the X of the
  feature that took its place, or of the last feature, or on the add
  button when no feature is left. After the X of a token in the Spells
  table, the focus is on the add button of that slot.
* **A narrow page:** under 720px, each button, select, segment, add
  button and text field of a form is 40px tall, thus the labels of one row
  stay on one line. The X of a card and of a row is 40px square. The X of a token, a link on a section rule, a link in a note
  and the X of a note keep their size and get a tap area of 40px. The Customize dialog uses
  the forms, so it has the same sizes.
* **A card on a narrow page:** under 520px, the X of a card is in the
  top-right corner of the card. The first field, the name, has the first
  row to itself, and the other fields of the row start below it. From
  520px the X is at the end of the top row, also when the name is
  narrower than the row (ORC-512).

## Save and the problems

Changed by the design pass (ORC-489). Before it, Save was disabled while
the form had a problem, and a new form opened with "Name is required." in
red.

* The validator checks the form at each change. A new form opens with no
  problem on show.
* The problem of a field shows after the user changed the field and the
  focus left it. A field that the user did not change shows no problem
  before a Save.
* Save is always on, but while a save runs.
* A Save with problems saves nothing. It shows each problem under its
  field. It puts the focus in the first field that has a problem. A line
  beside Save lists the problems: "2 problems: Name is required. Add at
  least one class." Each problem in the line is a link that puts the
  focus in its field.
* After that Save, each problem shows and goes as the form changes, and
  the line follows.
* The [Customize](#customize) dialog has the same rule. Its line is at the
  left of the footer, and Cancel and Save stay at the right.

# Leaving a changed form

Added after M9 (ORC-211).

* A form is **changed** when its record is different from the saved
  record, or from the empty form for a new item. The order of the keys does not count. A text field that
  the user empties, a checkbox that the user clears, and a list with no
  picks are the same as a field that was not set. Thus a change that the
  user reverses is not a change.
* Navigation in the app from a changed form opens a dialog: "This feat has
  changes that are not saved. Leave anyway?" with **Stay** and **Leave**.
  Stay is the solid button and has the focus, because it keeps the work.
  Leave is a ghost button (ORC-489). The text names the type of the form. A link in the navigation, the
  browser Back button and the **Cancel** link all open it.
* A reload or a close of the tab from a changed form shows the warning of
  the browser only while a change is not in the draft yet: a write that
  waits, runs or failed (ORC-514). When the draft holds the changes, a
  reload asks nothing, and the form opens again with the changes. When
  the database is in memory, a reload loses the draft, thus the warning
  stays.
* **Leave** removes the draft of the form. **Stay** keeps it. See
  [The draft of a form](#the-draft-of-a-form).
* **Save** does not ask. A save that fails keeps the guard on.

# The draft of a form

Added by ORC-514. While a form has changes that are not saved, the
browser keeps them in a draft. Thus a reload, or a phone that discards
the tab, does not lose the changes.

## The store of a draft

* While a form is changed, the browser keeps a draft of it in the store
  `formDrafts` of the database `alchemy-5e`. A draft holds the record of
  the form, the saved record that the form started with (its base), and
  the time of the last write.
* The id of a draft names the item, not the address of the form:
  `new/<type>` for a new item, where `<type>` is the route name of the
  form; `pack/<pack>/<content type>/<key>` for an item of a pack; and
  `magicItems/<key>` for a custom magic item, the type stored outside
  packs, by the name of its store. The pack, the content type and the key
  are URI-encoded. Thus the draft of a new spell does not show on a new
  feat, nor on the edit form of a stored spell. A stored item with the
  key "new" does not share the draft of a new form.
* Each change writes the draft after a wait of 500 ms. A page that goes
  to the background writes it at once, because the phone can discard it.
* When the browser cannot write the draft, the form works as with no
  draft: a reload shows the warning of the browser. The alert "Saving to
  this browser failed" of the app does not show, because it is about the
  characters, and no character is lost.

Scenarios:

* **Given** a changed new form, **when** the wait of 500 ms ends,
  **then** the draft holds the change, and a reload asks nothing.
* **Given** a change that is not in the draft yet, **when** the user
  reloads the page, **then** the browser shows its warning.
* **Given** a change that is not in the draft yet, **when** the page goes
  to the background, **then** the draft holds the change before the wait
  ends.
* **Given** a browser that cannot write the draft, **when** the user
  changes the form, **then** the browser still warns at a reload, and
  the alert "Saving to this browser failed" does not show.
* **Given** a database in memory, **when** the draft holds the change,
  **then** the browser still warns at a reload.
* **Given** the draft of a new spell, **when** the user opens a new feat or
  the edit form of a stored spell, **then** the form opens with no change
  and no note.
* **Given** a stored item with the key "new", **when** its form has a
  draft, **then** the draft is not the draft of a new form.

## The draft note

* The page reads the draft before it shows the form, while it shows
  "Reading the stored homebrew…". A form with a draft opens with the
  changes in place. A draft that is the same as the saved item is no
  draft: the page removes it. When the browser cannot read the draft, the
  form opens as with no draft.
* Directly under the title, a blue note says: "This form has your changes
  from 18 Dec, 3:14 PM. They are not saved." with the link button
  **Discard changes**. The note stays while the user changes the form.
* The time is local, in the same format in each locale. It has the year
  after the month when it is not the current year: "18 Dec 2025, 3:14
  PM".
* When the base of the draft is not the same as the saved item, the saved
  item changed after the draft, for example by an import. The note then
  adds "The saved spell changed after that. A Save replaces it." The text
  names the type of the form. A draft of a new item does not add it.
* The X of the note hides it. It keeps the changes and the draft.
* A form that opens with a draft shows no problem under a field before the
  user changes that field or presses Save, as in
  [Save and the problems](#save-and-the-problems).
* **Exception to [No layout shift](page-rules.md#no-layout-shift):** when
  the user reverses each change by hand, the draft is removed and the
  note goes away, and the form moves up. The note would then say what is
  not true: the form has no changes.

Scenarios:

* **Given** a changed new form whose draft is written, **when** the user
  reloads the page, **then** the browser asks nothing, and the form opens
  with the changes and the note "This form has your changes from 18 Dec,
  3:14 PM. They are not saved."
* **Given** a changed edit form of a stored item, **when** the user reloads
  the page, **then** the form opens with the changes and the note.
* **Given** a draft from another year, **when** the form opens, **then**
  the time in the note has the year: "18 Dec 2025, 3:14 PM".
* **Given** a draft whose base is not the saved item, **when** the edit
  form opens, **then** the note adds "The saved spell changed after that.
  A Save replaces it."
* **Given** a draft of a new item with any base, **when** the form opens,
  **then** the note does not add that sentence.
* **Given** a draft that is the same as the saved item, **when** the form
  opens, **then** no note shows and the draft is removed.
* **Given** a form that opened with a draft, **when** the user clicks the
  X of the note, **then** the note goes away and the changes and the draft
  stay.
* **Given** a draft with a problem in the Name field, **when** the form
  opens and the user leaves another field, **then** Name shows no problem
  before a Save.
* **Given** a form that opened with a draft, **when** the user reverses
  each change, **then** the draft is removed and the note goes away.

## Discard changes

* **Discard changes** puts the saved item back in the form, removes the
  draft, and removes the note. The
  [status toast](sheet-interactivity.md#the-status-toast) says
  "Discarded the changes." with **Undo**, and the focus goes to Undo. The
  toast shows above the bar and takes no space, so nothing moves.
* **Undo** puts the changes, the draft and the note back, and the focus
  goes to Discard changes. The draft and the note get one time: the time
  of the last write of the draft, or the time of the click for a change
  that was not written yet. Thus a reload shows the time that the note
  shows.
* The next change of the form hides the toast and its Undo, because an
  Undo then would replace the new change.
* The X of the toast hides it. The changes stay discarded.
* **Exception to [A removal](page-rules.md#a-removal):** Discard changes
  takes text of the user, but it does not ask first, by the decision of
  the owner in ORC-514. Undo puts each change and the draft back.

Scenarios:

* **Given** a form that opened with a draft, **when** the user clicks
  Discard changes, **then** the form shows the saved item, the draft and
  the note are removed, and the toast says "Discarded the changes." with
  the focus on Undo.
* **Given** the toast "Discarded the changes.", **when** the user clicks
  Undo, **then** the changes, the draft with its old time and the note
  come back, with the focus on Discard changes.
* **Given** a change that is not in the draft yet, **when** the user
  clicks Discard changes and then Undo, **then** the note shows the time
  that the draft has.
* **Given** the toast "Discarded the changes.", **when** the user changes
  the form, **then** the toast and its Undo go away.
* **Given** the toast "Discarded the changes.", **when** the user clicks
  its X, **then** the toast goes away and the form keeps the saved item.

## The delete of a draft

* A Save that succeeds removes the draft, and so does Leave after the
  leave question. Stay keeps it. See
  [Leaving a changed form](#leaving-a-changed-form).
* The delete of an item on My Content removes the draft of the item. The
  delete of a pack, also of a pack that did not read, removes the draft
  of each item of the pack. The delete of a custom magic item removes the
  draft of its form.

Scenarios:

* **Given** a form with a draft, **when** a Save succeeds, **then** no
  draft is left.
* **Given** a form with a draft, **when** the user chooses Stay, **then**
  the draft stays.
* **Given** a form with a draft, **when** the user chooses Leave in the
  leave question, **then** no draft is left.
* **Given** an item of a pack with a draft, **when** the user deletes the
  item or its pack, **then** its draft is removed, and the drafts of the
  other items stay.
* **Given** a pack that did not read and a draft of one of its items,
  **when** the user deletes the pack, **then** the draft is removed.
* **Given** a custom magic item with a draft, **when** the user deletes
  the item, **then** its draft is removed.

# Field styling

* **Boxed fields:** an input or a select has a 1px ink border on
  `--paper-raised`. A text area is full width.
* **Widths of a text field** (ORC-512): a one-line text field is 26rem wide
  at most, the normal width of `TextInput`. The Name of a feature card, of
  a resource card and of an option of a selection has the same limit. The
  options of a selection are a row list, but this Name does not fill its
  column. Another field in a row list fills its column. A text area has
  the width of the column. A help line is 36rem wide at most.
* **Selects:** a select is as wide as its text. In a row list it fills its
  column. See [Row lists](#row-lists).
* **Words of a select** (ORC-489): an empty select reads "Choose a class",
  "Choose a spell", and not "<select class>". Each value starts with a
  capital, "Abjuration" and "Medium". The stored value does not change.
  A stored value that is not an option, such as a spell of a pack that is
  not loaded, shows as its key with a note: "Shape Water (not in your
  content)".
* **Add buttons:** an "Add x" button (add a spell, add a feature, add a
  modifier) is full width, with the normal button height and the text on the
  left.
* **Delete:** delete on a row or a feature card is an X button, not a text
  link.

## Row lists

A row list is a list of rows with the same kind of fields: the spells of a
race or a subrace, the level modifiers and the selections of a class or a
subclass, and the options of a selection. The rules are from the design
pass (ORC-489).

* **Columns:** from 720px, the rows of a list have the same columns, so
  the fields line up down the list. A column is as wide as its widest
  select. The labels show above the first row only. In the level
  modifiers, a row shows its labels again when its fields are not the
  fields of the row above. Each select keeps its accessible name. Under
  720px a row wraps and keeps each label.
* **Delete of a row:** the X removes the row at once. A blue info note
  above the add button says "Removed spell 2." with **Undo**, as the
  Remove of a modifier does. The focus goes to Undo. Undo puts the row
  back at its place. After Undo or Dismiss the focus is on the add
  button. The note is for the last removed row only.
* A feature keeps its question, because it holds the most text. A token
  goes at once. The level rows of an amount, and the die, the rest rules
  and the facts of a resource card, go at once with the same Undo note
  (ORC-512). The parts of a resource card share one note. Undo of the die
  puts back its value and its rows. A level is in one row only, so a
  changed From level or an added row takes away the note of a removed
  level row.
* **A row that is not complete** has a muted line under it: "Not complete.
  This row gives nothing." It is a spell row with no ability or no spell,
  a level modifier with no type or no value, or a selection row with no
  type. The line does not stop Save, so an imported pack with such a row
  still saves. A row with no level applies from level 1, and a selection
  with no amount gives one pick, so an empty Level or Amount is not a
  reason for the line.
* **Spell rows:** "At character level" shows "Level 3". The spell level shows
  Cantrip, 1st, 2nd, 3rd. Under 640px the Ability select and the spell
  select each go on a line of their own, under At character level, the spell level
  and the X.
* **Ability score increases (race, subrace):** six boxes. A click anywhere
  in a box opens its select. The width of the section sets the boxes in a
  row: six from about 41rem, three from about 20rem, else two. Thus each
  name, such as "Constitution", shows in full (ORC-512).

# Modifiers

A form always shows its common modifiers. The user adds the other modifiers
from a list.

## Add a modifier

* A full-width "+ Add a modifier" button is at the end of the modifiers.
  It is below a section heading, "Other modifiers", with the same rule as
  the other sections.
* The button shows examples after its label: the names of the first three
  modifiers that are not on the form, in form order, then the number of the
  others. Example: "Skill or Tool Proficiency, Languages, Weapon
  Proficiency and 11 other modifiers" (ORC-573). If three or fewer modifiers are left, it shows
  only their names.
* The examples are small muted text on the line of the label, and "…" cuts
  text that is too long. The button keeps the height of the other buttons.
  In a button that is narrower than 520px, the examples are on a second
  line and they wrap.
* The examples are the accessible description of the button.
* When no modifier is left to add, the form shows no button and no heading.
* The button opens a modal: a title, a close X, and one list that scrolls.
  The list has the modifiers that are not on the form, in form order.
* Each row has the name, a short example and an "Add" mark.
* A click adds the modifier and closes the modal. Esc or a click outside
  closes it. On a phone the modal fills the screen.
* The modal has no search, no groups, no counts, no footer and no
  multi-select.
* An added modifier goes to its place in the form order, not to the end.
  Thus a new item and an imported item look the same.
* The new section flashes yellow once. The flash has 10px of padding and
  rounded corners.

## Remove a modifier

An added modifier has a "Remove" link on its section rule. Remove clears
the values of the modifier and shows a blue info note with Undo. A common
modifier has no Remove link.

## Imported items

An item opens with every modifier that holds a value shown. A value is a
`true`, a number that is not zero, or a string, list or set that is not
empty. A map of only `false` values is not a value. The old app stores
`false` on a second click, so such maps are frequent.

## Level modifiers

The Level modifiers group of the class and subclass forms is a list of
rows. Each row has a type, a level and a value. It stays a row list, and
its types are not in the modal. Its title was "Modifiers" before the design
pass (ORC-489). The new title says what its button says, and "Other
modifiers" then has something to be other than.

* Its full-width button reads "+ Add a level modifier".
* The type select is in order of use: Spell, Armor Proficiency, Weapon
  Proficiency, Damage Resistance, then the other types.

# Controls

Use this table to choose the control for a group.

| The group stores | Control |
|---|---|
| Some items from a list of 7 or more | Picker, with the picks as tokens |
| One number from a short list | Number toggle |
| One text value | Select |
| Some levels | Chips with an add menu |
| Some items from a fixed list of 6 or fewer, with short names | Checkboxes in one row |
| One yes-or-no value | One checkbox |
| A choice ("choose 2 of these skills") | A "Choose n" select, then a picker for the options |

## Picker

* The add button is full width, under the tokens. The text is on the left
  ("+ Add a skill"). The number of options that remain is on the right
  ("15 options").
* The button opens a modal with the list of options.
* The modal stays open after a pick. The picked item leaves the list.
* Done, the X, Esc or a click outside closes the modal. The footer shows
  the number of picks on the form.
* A list with more than about 20 options has a search field: equipment,
  spells, weapons, tools, languages and attunement limits. Shorter lists
  have none: skills, damage types and conditions.
* A long list shows its groups as small headings.
* When a pick removes the only row that the search text matches, the search
  text clears and the focus goes back to the search field (ORC-489). Thus
  the user can type the next name at once.

The modifier modal is not a picker. It closes on a click and has no search.

The list of one slot, such as a language of [Custom Origin](#custom-origin),
is not a picker either. It closes on a click. Its rows have a "Choose"
mark, and a list of more than 20 options has a search field.

## Token

* A token is a small box with the name and an X. The X removes the pick.
* Tokens sit on one line that wraps.
* The tokens are in the order of the picker list, not in the order of the
  clicks.
* A long pick, for example a feat sentence, wraps inside its token.
* A stored key that is not an option, such as a class of a pack that is
  not loaded, shows the title of its key, then the muted note "not in your
  content", as the Spells table of a subclass does. The stored key does not
  change (ORC-512).
* A token can be a slot that holds one value, as in
  [Custom Origin](#custom-origin). Its name is a button that opens the
  list of the slot. A changed slot is marked, and its X puts the first
  value back.

## Number toggle

A segmented toggle: None / 1 / 2 / 3. Some groups have other numbers. Use
the numbers that the group has today.

## Chips with an add menu

Small chips, each with a number and an X, and a "+ Add" menu. The class
form already has this control for extra cantrips.

## Checkboxes that stay

* In one styled row: spell components, armor proficiency, class saving
  throws, the feat ability increase options, and the base weapon details.
* One checkbox: Ritual, Requires an attack roll, Requires attunement, and
  the feat's saving throw line.

# The forms

## Feat

Always shown: name, description, Prerequisites, Ability Increase Options,
Interactivity of the feat, Features. The other 14 groups are in the add list.

| Group | Control |
|---|---|
| Prerequisites and race prerequisites | One "+ Add a prerequisite" picker. The races are at the end of the list. It has search when the list has more than about 20 options. |
| Ability Increase Options | Checkbox row, with the saving throw line as one checkbox |
| Skill or Tool Proficiency, Languages, Weapon Proficiency Choice, Hit Points, Speed Bonuses, Initiative Bonuses | Number toggle |
| Armor Proficiency | Checkbox row |
| Weapon Proficiency (improvised), Medium Armor, Other benefits (was "Misc. Modifiers", with the add button "Add another benefit", ORC-573), Spellcasting | Picker. Each sentence is one token. |
| Damage Resistances | Picker |
| Skill Proficiency or Expertise, Tool Proficiency or Expertise | Picker |

The one prerequisite picker is always shown, because it holds the race
prerequisites, which are a common modifier. For "Interactivity of the
feat" and Features, see [Uses on a feat](#uses-on-a-feat).

## Race

Always shown: name, description, size, speed, Darkvision, Ability Score
Increases, Languages, Language Proficiency Choice, Damage Resistances,
Spells, Features.

Add list (11): Flying Speed, Swimming Speed, Armor Class, Weapon
Proficiencies, Armor Proficiency, Tool Proficiency, Damage Immunities,
Hit Points, Skill Proficiencies, Skill Proficiency Choice, Weapon
Proficiency Choice.

Hit Points is the number toggle of the subrace form (ORC-248). The engine
gives a race the hit points for each level, as it does for a subrace.

| Group | Control |
|---|---|
| Armor Class | Select: Normal / 13 + DEX / Always 17 |
| Languages | Picker with search |
| Weapon Proficiencies | Picker with search. "All simple" and "All martial" are first. |
| Armor Proficiency | Checkbox row |
| Tool Proficiency | Picker with search |
| Damage Resistances, Damage Immunities | Picker |
| Skill Proficiencies | Picker |
| Skill, Language and Weapon Proficiency Choice | "Choose n" select, then a picker |

## Subrace

Always shown: name, race, size, speed, darkvision (these three default to
the race), Ability Score Increases, Spells, Features.

Add list (10): Hit Points, Damage Resistances, Damage Immunities, Saving
Throw Advantage, Weapon Proficiencies, Armor Proficiency, Tool Proficiency,
Skill Proficiencies, Skill Proficiency Choice, Languages.

The controls are those of the race form. Hit Points is a number toggle.
Saving Throw Advantage is a picker (15 conditions).

## Background

The form has no "+ Add a modifier" button. An empty background shows five
headings, each with one control.

* **Skill proficiencies:** a picker with no search.
* **Languages:** the None / 1 / 2 / 3 toggle.
* **Tool proficiencies:** "+ Add a tool proficiency" opens a list of six
  sub-selections. A click adds one and closes the list, as the modifier
  list does.
  * "Any artisan's tool", "Any musical instrument" and "Any gaming set" are
    each a token with a 1 / 2 / 3 toggle in it.
  * "Artisan's tools" is a block with its own picker (17 options, no
    search).
  * "Vehicles" (2) and "Other tools" (6) are blocks with a checkbox row.
  * A block has a label and an X. The X removes the block and its picks,
    with no confirmation.
* **Starting equipment:** the Gold field, then one "+ Add equipment" picker
  with search. Its groups are Player's choice (any 1 artisan's tool, any 1
  musical instrument), Clothing, Artisan's tools, Other tools, Holy symbols
  and Other equipment.
  * A background can have an equipment choice whose name is not in the
    list. For example, a custom copy of the SRD Acolyte has "Holy Symbol".
    Such a choice shows as a token after the player's choices, with the
    text "Choice: " and its name, for example "Choice: Holy Symbol". The X
    removes the choice from the background. The form does not edit the
    items of the choice, and the list has no row that adds it again.
    Choices with the same name show as one token, and its X removes each
    of them, because the engine keys a choice by its name. A choice with
    no name does not show, and stays in the background.
* **Features:** the feature list.

If a background has a tool key that no list has, keep the key on save.

## Class

The form has no "+ Add a modifier" button. All groups show.

| Group | Control |
|---|---|
| Saving throws | Checkbox row |
| Ability increase levels | Chips with "+ Add a level". A new class starts with 4, 8, 12, 16 and 19. |
| Spell list | One picker for cantrips and one for each spell level, each with search |
| Skill Proficiency Choice, Skill Expertise Choice | "Choose n" select, then a picker |
| Level modifiers | The level modifier row list |

* The "Subclass title" and "Subclass description" fields have the label on
  its own line above the field.
* The Selections help names three examples: Martial Maneuvers, Fighting
  Style and Eldritch Invocations.
* The form has a Resources section, before Selections and Features. See
  [Resources](#resources).

## Subclass

Always shown: name, class, the Spells table (paladin, cleric and warlock
only), Casts wizard spells (fighter and rogue only), Level modifiers,
Resources, Features. The Resources section is before Selections and Features. See
[Resources](#resources).

Add list (3): Selections, Skill Proficiency Choice, Skill Expertise Choice.

**Spells table.** The section title is "Spells" for a paladin, "Domain
Spells" for a cleric and "Expanded Spells" for a warlock.

* The table has one row for each spell level, 1st to 5th.
* Each row has two spell columns, so the first and second spells line up
  down the table. The column headings carry the text; a slot has no label.
* A spell in a slot is a token.
* An empty slot shows a "+ Add a spell" button. The button opens the picker
  for that spell level, with search. The pick goes to the slot that the
  user clicked.
* The picker closes when the row has two spells. A picked spell leaves the
  list, so one spell cannot be in the two slots of a row.
* A first column shows the class level that gives the spells: paladin 3rd,
  5th, 9th, 13th, 17th; cleric 1st, 3rd, 5th, 7th, 9th. A warlock has no
  such column.
* One help sentence is under the section heading.
* Below about 520px the two slots of a row stack.
* The stored shape does not change: `{spell-level {index spell}}` in
  `:paladin-spells`, `:cleric-spells` or `:warlock-spells`. A row can hold
  zero, one or two spells.
* A spell that no loaded pack has shows its key as a name, "Tidal Wave" for
  `:tidal-wave`, with the muted note "not in your content" (ORC-489). The
  save keeps the key.
* The item keeps the spells of a class that is not the class of the form.
  A line under the Class field says so: "This subclass also holds 3 spells
  for a Cleric. They show when the class is Cleric." (ORC-489).

## Magic item

Always shown: name, type, rarity, description, base weapon or armor (when it
applies), base weapon properties (a new weapon only), Attunement, Item
properties, and Interactivity, the last section (ORC-532, ORC-547). See
[The Uses section of the magic item form](#the-uses-section-of-the-magic-item-form).

Add list (7): Ability scores, Saving throw bonus, Speed bonus, Damage
resistances, Damage vulnerabilities, Damage immunities, Condition
immunities.

| Group | Control |
|---|---|
| Base weapon, base armor | Select: Any / Specific / New weapon. "Specific" shows a picker. |
| Base weapon properties | Checkbox row |
| Requires attunement | One checkbox |
| Attunement limits | Picker with search. No picks means any creature. |
| Damage resistances, vulnerabilities and immunities; condition immunities | Picker |

## Monster

Always shown: the base fields of today (but not the four in the add list),
Saving throws, Skills, Damage
resistances, Damage immunities, Condition immunities, Languages, Actions /
features.

Add list (5): Damage vulnerabilities, Armor notes, Senses, Special traits,
Legendary actions.

The four damage and condition groups are pickers. Languages is a picker
with search.

Actions / features is the feature list, with the monster types (Other,
Action, Legendary Action). Other is no stored type: it holds the traits,
the reactions and the bonus actions of a monster, thus it is not
"Passive". The form stores the uses of a monster feature,
but nothing reads a scaled amount on a monster: the engine resolves a
scaled amount only for the features of a character.

## Spell

Layout and styling only, with one change: the class spell lists are one
picker, and a new spell starts with no class. Components, Ritual and
"Requires an attack roll" stay checkboxes. A spell with no class has the
problem "Add at least one class." (ORC-489).

* The Level select shows Cantrip, 1st, 2nd and so on, as the Spells table
  of the subclass form does (ORC-489). The words "1st-level" are only for a
  phrase, such as "Add a 1st-level spell".
* The Material component field shows only when Material is checked, or
  when the stored item has a text there (ORC-489).

# Features

The feature list is shared by the race, subrace, background, class,
subclass, feat and monster forms.

* A feature is a card with a name, a type (Action, Bonus Action, Reaction,
  Passive), text, and the Interactivity control. The type Passive is the
  stored `:other`; the form called it "Other" before ORC-573.[^orc-573]
* In the class and subclass forms, the card also has the Cost control,
  after the Interactivity control. See [Cost](#cost).
* "+ Add a feature" is a full-width add button.
* The X on a feature that has content opens a confirm dialog: "Delete
  "Hold Breath"?" with Cancel and Delete feature. Content is a name, text,
  uses, or a type other than Passive. An empty feature is deleted at once.
  The Delete feature button has the trash icon, not the check (ORC-489).
* **Order (ORC-511).** The order of the cards is the order of the
  features in the saved record, on the sheet and in the Compendium entry.
  Each card has three ghost buttons before its X: Move up and Move down,
  with the up and down icons, and Duplicate, with its text. A screen
  reader reads "Move feature 2 up", "Move feature 2 down" and "Duplicate
  feature 2". From 520px the buttons and the X are one group at the end
  of the top row. When the row is full, the group goes to the next line,
  at the right. Narrower, the X is at the top right corner and the three
  buttons wrap with the other fields of the row. Under 720px each button
  is at least 40px high and the arrows are 40px wide.
* Move up on the first card and Move down on the last card are disabled
  and keep their place, by the rule
  [A control that cannot act](page-rules.md#a-control-that-cannot-act).
  A list with one feature has the two disabled.
* After a move, the focus stays on the same button of the moved card. If
  the move disables that button, the focus goes to the other arrow of the
  card. A line that a screen reader reads gives the new place, in the
  form of the Organize mode of Features & traits: "Riptide moved up:
  place 2 of 3." A feature with no name is "The feature". The line is
  read again when a second move gives the same text.
* Duplicate puts a copy of the feature directly below its card. The copy
  has each field of the feature, also the same name, and the focus goes
  to its Name field. Two features with one name save. On the sheet they
  are one feature: they share one count of spent uses and one place in
  the order of the user, because the sheet knows a feature by its source
  and its name. The user gives the copy its own name.
* A move or a copy changes the form as an edit does. It has no toast and
  no Undo note: the other arrow reverses a move, and the X removes a
  copy.
* A card keeps its state when it moves: an open Preview stays open with
  its feature. The key of a card is not in the record.

Scenarios:

* **Given** three features, **when** the user clicks Move up on the third
  card, **then** it is the second card and the focus is on "Move feature
  2 up".
* **Given** three features, **when** the user clicks Move up on the third
  card, "Riptide", **then** a screen reader reads "Riptide moved up:
  place 2 of 3."
* **When** the user moves a feature with no name, **then** a screen
  reader reads "The feature moved up: place 1 of 2."
* **When** the user moves a card down to the last place, **then** its
  Move down is disabled and the focus goes to its Move up.
* **When** the user moves a card up to the first place, **then** its
  Move up is disabled and the focus goes to its Move down.
* **When** the form has one feature, **then** "Move feature 1 up" and
  "Move feature 1 down" are disabled.
* **When** the user clicks "Duplicate feature 1", **then** a copy with
  the same fields is the second card and the focus is in "Feature 2
  name".
* **Given** a copy of a feature, **when** the user changes the name of
  the copy, **then** the first feature keeps its name.
* **Given** an open Preview on a card, **when** the card moves, **then**
  the Preview stays open on the same feature.
* **Given** a feature that the user moved and a copy that the user made,
  **when** the user saves, **then** the saved record has the features in
  the order of the cards, with no new field.

# Uses

The form says "Interactivity" for the uses, the pool, the recharge and the
cost of a feature (ORC-547).[^orc-547] "Use" stays the unit of a count.

## Stored shape

Uses are the `:frequency` of a feature: `{:units <unit> :amount <amount>}`.

* The unit is always the full keyword, for example
  `:orcpub.dnd.e5.units/long-rest`.
* A fixed amount is a number.
* A scaled amount is a map with one base: an ability modifier, the
  proficiency bonus, or a level times a number. Each base takes an optional
  "+ n" and an optional minimum.
* For a class or subclass feature, the level is the level of that class. For
  any other feature, it is the character level.
* The engine reads no level table and no "proficiency bonus times n". The
  app stores these two amounts under a key of its own. See
  [Amounts that the app computes](#amounts-that-the-app-computes).

Engine 0.4.0 settles the key names of the map (ORC-192). The engine reads
the bases in this order: `:ability`, `:prof-bonus`, `:level`. A map with no
base gives the value of `:plus`, then applies `:min` if the map has it.

| Key | Value | Meaning |
|---|---|---|
| `:ability` | An ability key, bare or qualified: `:wis` or `:orcpub.dnd.e5.character/wis` | Base: the modifier of that ability |
| `:prof-bonus` | `true` | Base: the proficiency bonus |
| `:level` | `true` | Base: a level |
| `:times` | A number. The default is 1 | Multiplies the level. The engine ignores it for the other bases |
| `:plus` | A number. The default is 0 | The engine adds it to the base |
| `:min` | A number. No default | The lowest result. The engine applies it after `:plus`, and only when the map has it |

The engine turns a scaled amount into a number when it evaluates the
character. The sheet gets a plain number.

### Amounts that the app computes

Two amounts are not in the engine: the proficiency bonus times a number
above 1, and a table by level. The
[Features and traits spec](features-and-traits.md#the-new-amounts-of-a-plain-use)
has the stored shape and the rule of the sheet. The old app shows the
amount that the `:frequency` keeps.

## Uses control

A segmented toggle None / Fixed / Scaled / By level, under the label
"Interactivity".

* **Fixed:** an "Amount" select with 1 to 20, then 25, 30, 40, 50 and 100.
* **Scaled:**
  * "Equal to": Proficiency bonus, each ability modifier, and a level. The
    level reads "<Class> level × n" in a class or subclass form, and
    "Character level × n" in other forms.
  * "Times" (ORC-573): for a level and for the proficiency bonus.
    "Proficiency bonus × n" with n above 1 is an amount that the app computes.
  * "Plus": −3 to +5.
  * "Minimum": None, or 0 to 5. When the user picks an ability modifier, the
    form sets the minimum to 1. The user can change it.
* **By level:** a list of rows. A row has "From level" and "Amount". The
  button "Add a level" adds a row. An amount is a number or Unlimited.
  The rows are in the order of the levels, and a level is in one row
  only. In a class or subclass form, the level is the level of that
  class. In other forms, it is the character level.
* **Recharges:** a segmented toggle Short rest / Long rest / Dawn / Turn.
  "Dawn" is the name of the stored unit `day` (see the
  [Sheet interactivity spec](sheet-interactivity.md#feature-uses)).
  * "Short or long rest" is a short rest.
  * A pack from the old app can have another unit (rest, round, minute,
    hour). The toggle then shows that unit as one more option, "(from the
    pack)", and the form saves it with no change.
  * A pack can have a short unit, for example `:short-rest`. The toggle
    shows it as its rest. The form writes the full keyword only when the
    user changes the uses.

## Preview

* The preview is under the control, with the label "Preview".
* A feature with Uses None and Cost None shows nothing in its preview that
  its fields do not show. Its preview is one closed line, a chevron and
  "Preview", which the user can open (ORC-489). With uses or a cost, the
  preview is open and has no chevron.
* It draws the feature as the sheet does: a use bubble with circles for 8
  uses or fewer, a pool above 8, or plain text for no uses.
* It draws the feature in the sheet section that its type gives. The title
  of that section is not a heading in a preview, so the previews add
  nothing to the list of headings of the form (ORC-489).
* The user can click the circles and the pool. Nothing is saved.
* The example character has level 5 and 16 in the ability. The user can
  change both from the preview.
* The preview calls the same functions as the sheet to draw the feature
  and to choose its section, so the two cannot differ there.
* The app computes a scaled amount for the example character with the
  engine's rule. It does not run the engine, because one evaluation takes
  about 100 ms for each change. Two tests guard the rule: one compares it
  with the golden character of the fork, and one with an engine evaluation
  of the same feature.

For scaled uses only, one sentence is under the preview: "Uses equal 5 ×
your paladin level. A level 5 character gets 25." For an ability: "… with 16
Wisdom gets 3". No other sentence shows. The preview shows the rest, and
most users copy content from another source.

## The Uses section of the magic item form

The magic item form has a section "Interactivity" as its last section, after
Other modifiers. It always shows (ORC-532). The
[Inventory spec](inventory.md#the-uses-of-an-item) gives the shape of
the uses of an item and their source.

* The help line under the rule of the section: "A character with this
  item gains this ability on the sheet. It can be modified by hand in
  their inventory." (the owner's text).
* **The fields** are those of the interactivity form of the Inventory panel,
  built one time: "Uses" (an amount, or empty), "Unit name", "Recharges"
  (Short rest, Long rest, Dawn, Turn, None, Other), "When the uses come
  back" (the text of Other), "Regains" (All, A number, A roll), "Roll",
  "Consumable", and "Options". An option has a name, and "Cost", "Spend…"
  or "Own uses". "+ Add option" adds a row. The amount has no Scaled and
  no By level.
* An empty Uses field hides Unit name, Recharges and Regains. Consumable
  and Options stay, because an item can have only options. The form keeps
  the hidden values until Save. Recharges and Regains stay while an option
  has its own uses. The own uses of an option follow the two fields. When
  the stored values of an option differ from those of the item, the option
  keeps its values. When the item has no amount and no recharge, the fields
  start with the recharge of the first option that has its own uses.
* The X of an option removes the row. A note says "Removed the option
  Fireball." with Undo.
* One Interactivity section serves each base item of the magic item.
* The form has no Weight field and no Cost field. A magic weapon or
  armor has the weight of its base item.
* **Save** writes the uses into the item map of the record under the key
  `orc-alchemy.items/uses`, and Consumable under the key
  `orc-alchemy.items/consumed`. `validate.magicItem` keeps the keys.
  Export all characters and homebrew writes them. A change shows on each character that
  has the item. Uses by hand on a character stay. A spent count above
  the new amount shows as all spent. The stored count stays.
* Save is always on (page rules, a control that cannot act).

**The preview** is under the fields. It draws the line of the Equipment
box ("In the Equipment box") and the entry of the Items tab ("In the
Items tab"), one below the other. The user can click the circles and the
cost buttons. Nothing is saved. "Start again" resets the spent counts.

* An item with no uses: "An item with no uses shows its name only."
* While a field has a problem: "The preview shows the uses when the
  fields have no problem."

**The suggestion line.** When the item has no uses and its text gives a
suggestion, the yellow line of a feature card is under the Uses field,
with "Use this". The line also writes the options that the rules find.
The rules are `readItemUses` of the port (see
[Suggested uses](#suggested-uses)).

* A hint, with no button, shows when the text names uses but no clear
  amount.
* A potion or a scroll with no uses and Consumable off gets the line
  "Potions and scrolls are consumable. Suggested: Consumable. Use this".

Scenarios:

* **Given** a new magic item with the text "This wand has 7 charges",
  **when** the form opens, **then** the yellow line suggests 7 charges
  and "Use this" fills the fields.
* **When** the user clicks the X of the option Fireball, **then** the row
  goes and the note says "Removed the option Fireball." with Undo.
* **Given** a potion with no uses, **when** the form opens, **then** the
  line "Potions and scrolls are consumable. Suggested: Consumable. Use
  this" shows.

## Uses on a feat

* An "Interactivity of the feat" section has Type, the Interactivity
  control and the preview.
  It is for the feat's own entry on the sheet. The form writes `:type` and
  `:frequency` on the feat. It is not a modifier: it comes after "+ Add a
  modifier" and before Features.
* A Features section holds a feature list, for a feat with more than one
  part. The form writes `:traits` on the feat.
* A level amount on a feat counts the character level.

## On the sheet

* The engine puts every pack feature in `built.traits`. `engine/sheet-features.ts`
  sorts them by type: Action to Actions, Bonus Action to Bonus Actions,
  Reaction to Reactions. A feature with no type, or with Passive, stays in
  "Features, Traits, and Feats".
* A feature with 0 uses or fewer shows no bubble. It is a plain feature.
* A feature with a unit and no amount shows 1 use, as today.
* The sheet does not record spent uses. That is not part of M9.

# Resources

The class form and the subclass form have a Resources section. A resource
is a count with the options that spend from it, for example the ki
points of a monk. The [Features and traits spec](features-and-traits.md#resources)
has the rules of a resource and of the sheet. The stored keys are in its
section
[A resource in a pack](features-and-traits.md#a-resource-in-a-pack). The
look is in the prototype
[Resource section of the class forms](https://claude.ai/artifact/3uAaRzH2vUwkXNe14LK43V).[^orc-460]

## The resource card

* The section is before Selections and Features. "+ Add a resource" is a
  full-width add button.
* A resource is a card. It always has these fields:
  * **Name.**
  * **Unit name**, in two fields: "Unit name" and "Unit name, plural". The
    second field fills itself from the first until the user changes it.
  * **Level**: the class level that gives the resource.
  * **Description.**
  * **Amount**: the Interactivity control without None. See
    [Uses control](#uses-control).
  * **Recharges**: Short rest / Long rest / Dawn. A resource has no
    Turn. It is the first rest rule, and it gives back all.
* One **Add a die, rest rule or fact** button at the end of the card opens a list: Die,
  Rest rule, Fact by level. This is the pattern of "Add a modifier". A
  part that the user adds is a block with an X.
  * **Die:** a list of rows with "From level" and a die size.
  * **Rest rule:** a rest, All or a number, and a start level. A
    resource can have more than one.
  * **Fact by level:** a label, and a list of rows with "From level" and
    a short text.
* The first row of each table has the level of the resource.
* The card says how many options the resource has: "3 options". The
  options are not set on the card. See [Cost](#cost).
* The form makes the key of a resource from its first name. The key
  does not change when the name changes. When a resource of the same
  class has the key, the form adds a number. The resources of the same
  class are those of the class item and of each subclass of the class in
  the loaded packs, and the SRD resources of the class.
* The X on a resource asks first: "Delete "Focus"?" with Cancel and
  Delete resource. At Save, the form removes each cost that names a
  deleted resource.
* In a subclass form, each resource of the class shows above the cards
  of the subclass, as a card that the user cannot change, with its
  preview. For a subclass of an SRD class, this is the SRD resource, for
  example Ki in a monk subclass, with the text of the SRD feature that
  it replaces. That text shows three lines and a "Show all" link, which
  becomes "Show less" (ORC-489). The preview of a feature that has this
  resource as its cost shows the text in the same way. The user cannot
  change the text, and the Compendium has it in full.

## The preview of a resource

* The preview of a resource card draws the group as the sheet does: the
  resource control, and its options below it.
* The preview has an example level, which the user can change. The
  count, the die, the facts and the rest rules follow the level.
* The buttons spend from the count. Nothing is saved.
* When a selection gives the options, the preview shows three of its
  picks as examples.
* The preview calls the same functions as the sheet.

# Cost

A feature of a class or a subclass can spend from a resource or spend a
spell slot. A feature that names a resource is an option of that
resource. The forms have no Group field.

## The Cost control

* Each feature card of the class form and the subclass form has a
  **Cost** control, after Interactivity: None / A resource / A spell slot.
* **A resource** shows two selects.
  * "Resource": the resources of the form and those of its class. In a
    subclass of an SRD class, the list has the SRD resource of that
    class.
  * "Amount": No cost, 1 to 10, or "The player chooses".
* A feature with "No cost" is an option of the resource that spends
  nothing.
* **A spell slot** has no other field. The sheet lets the player choose
  the slot level.
* **Preview.** A feature with a cost shows the bubble of its resource
  with only that feature below it. A feature with no cost shows itself,
  as today.

## The cost of the picks of a selection

* Each selection that the form gives picks of gets a block below the
  Selections rows.
* The block has a "Resource" select, one "Amount" for all the picks of
  the selection, and a link that opens the list of its options.
* In the list, an option shows "As the others" until the user gives it
  its own amount.
* With no resource in the block ("No cost" in the select), the picks have no cost, and they are a
  group of their own on the sheet.
* At Save, the form removes the pick costs of each selection that no
  Selections row gives. During the edit it keeps them, so a row that
  changes its type and changes back keeps its costs.

# Suggested uses

Most imported features have no uses, because no form wrote them before M9.
The app reads the text of a feature and suggests uses and a type. It uses
fixed text rules in the browser, and no AI model. The app never saves a
suggestion without the user.

The text of a magic item has rules of its own, `readItemUses` of the
port (ORC-527). They read five sentence shapes:

* "has N charges": the amount and the unit name.
* "regains … charges" at dawn or at the end of a rest: Dawn, Short rest or
  Long rest. What comes back is all, a number or a roll.
* "can't be used again until the next dawn": Dawn, with 1 use or the number
  of uses that the sentence gives.
* "can't be used again until N days have passed": 1 use or the number of
  uses that the sentence gives, and the recharge Other with the text.
* "can't be used again until you finish a … rest": Short rest or Long rest,
  with 1 use or the number of uses that the sentence gives. "A short or long
  rest" is Short rest.

When the sentence of "can't be used again" gives no number, the sentence
directly before it can: "You can use this property three times. It can't
be used again until …" is 3 uses (ORC-570).

A quote of the text shows it without the marks of Markdown emphasis and
links (ORC-570).

A text with two different amounts of charges, or with charges that come
back at another time, gives a hint. The reader also gives the options
("fireball (3 charges)", "1 or more of its charges to cast the … spell"), a
hint for a text with no clear amount, and the place in the text. The port
tests the rules against the SRD records. See
[The Uses section of the magic item form](#the-uses-section-of-the-magic-item-form)
and [Review abilities: Magic items](#review-abilities-magic-items).

## Rules

| The text says | Suggestion |
|---|---|
| "can't use it again until you finish a long rest" | 1 / long rest |
| The same with "short or long rest" | 1 / short rest |
| "a number of times equal to your proficiency bonus … rest" | Proficiency bonus / that rest |
| "a number of times equal to your <ability> modifier … rest" | That ability modifier, minimum 1 / that rest |
| "once / twice / n times per day" | n / day |
| "use it once / twice / three times … rest" | n / that rest |

* The rules do not read "+ n" sums or a level times a number.
* A rest phrase alone gives no suggestion. The text must also say "can't
  use again", "number of times", or a count (once, twice, n times).
* "Once per turn" gives no suggestion. A bubble is for uses that a rest or
  another long wait restores. The user can still set Turn by hand.
* If the text matches two rules with different results, it gives a hint,
  not a suggestion.
* A **hint** is text that names uses with no clear amount, for example
  "regain all expended uses".
* **Type:** "as an action", "as a bonus action" and "use your reaction"
  suggest a type. If the text names two types, it gives no type suggestion.
* A "+ n" sum and a level amount after "a number of times equal to" give a
  hint. A "+ n" counts anywhere later in the sentence, but not in
  parentheses, so "(a minimum of once)" is not a sum. A "- n" and "times"
  after the amount count as a sum too.

The rules also read phrases with the same meaning as the table rows. The
text is read in lower case, and ’ is the same as '.

* **Can't use again:** "can't", "cannot" or "can not", then "use it",
  "use this feature", "do so" (or a similar object) "again until you finish
  a" or "complete a" rest. Also "you must finish a <rest> before you can
  use it again".
* **Rest:** "short or long rest" and "long or short rest" are a short rest.
  "Short rest" is a short rest, and "long rest" is a long rest.
* **Number of times:** the rest can be in the same sentence or in the next
  sentence.
* **Per day:** "once", "twice", "thrice", or "n times" (n as a number or as
  a word up to ten), then "per day", "a day" or "each day".
* **Use it n times:** "use it", "use this feature", "use your <name>" or
  a similar object,
  then a count, then a rest in the same or the next sentence. A count for a
  turn, a round or a day is not this rule.
* **Type:** "use your action" and "use an action" are an action. "Use your
  bonus action" and "use a bonus action" are a bonus action. "As a
  reaction" is a reaction. "Using your action", "using your bonus action"
  and "using your reaction" count as the same phrases. A bare "bonus
  action" or "reaction" counts as a second type only in a sentence that
  has a type phrase. Thus "as an action or a bonus action" gives no type.
  A type phrase before "Surge" is not a type: "use your Action Surge".
* **Hint phrases:** "regain" or "recover" "… uses", "expended uses", and
  "per day" or "each day" with no count. They give a hint only when no rule
  matches.

Test the rules with a small test pack that has one feature for each rule
and for each case that is not read. Keep the pack in the app's test files.
Do not put it under `fixtures/`, which is a copy of the fork. Do not use a
private pack in a test. The tests of the line in the form and of the Review
interactivity page use the same test pack.

### Rules that guard a wrong suggestion

A check of the suggestions for the packs of the owner found four shapes
that are not a use of the feature.[^orc-462] These rules remove three of
them. The fourth, a count inside an option that the player picks, has no
safe text rule. The user unchecks its row.

* **A limit for one target is not a use.** The thing of "can't use
  <thing> again" and of "use <thing> n times" cannot hold the words
  "on", "against" or "upon". "Can't use this feature on that creature
  again until …" gives no suggestion.
* **A count for a different feature is not a use.** When the thing is
  "your <name> feature" and the name is not the name of this feature,
  the match does not count. The reader thus takes the name of the
  feature.
* **Two matches of one rule are two counts.** When two matches of the
  same rule give the same uses, the result is a hint. Two different
  rules with the same uses stay a suggestion.
* **A resource wins.** When the text gives a resource (see
  [Rules for a resource and an option](#rules-for-a-resource-and-an-option)),
  an inner "can't … again" sentence gives no plain use, and the feature
  gets no type suggestion.

### More shapes of a plain use

These shapes also give a plain use.[^orc-453]

* Other verbs in "can't … again until you finish a rest": create, enter,
  capture and "be remade".
* The name of the feature as the thing: "can't use Song of Courage
  again until …".
* "Cast it once without a spell slot", then "regain the ability" on a
  rest.
* A sentence with a line break in it. The reader joins the lines.
* "You have n uses of this ability", then a rest.
* A bare "rest", with no "short" or "long". It is a short rest.
* The third person: "the <class name> can't use it again until …".
* "To use this feature again, you must finish a" rest.
* A count that grows by level: "twice … starting at 10th level". The
  suggestion is the amount By level.

"1d4 long rests", "roll n d20s" with one use of each roll, and "once per
rage" stay text.

### Rules for a resource and an option

The rules also suggest a resource and its options.[^orc-453] They read
the features and the selection picks of one class or subclass together.

* **A count with a unit is a resource.** The rules read "you have a
  pool of", "you have n <unit>" and phrases with the same meaning. They
  read the count,
  the unit name, the die, the steps of the count and of the die by
  level, and the rest. They also read a change in a different feature of
  the same class or subclass, for example "your <unit> become d10s".
  The user fills in what the rules cannot read.
* **A cost sentence makes an option.** The rules read "spend" or
  "expend", a number and a unit. The unit is a resource of the same class
  or subclass, a resource of its SRD class (ki point, sorcery point,
  Bardic Inspiration, Channel Divinity, Wild Shape), or a spell slot.
  * "Up to n" and "one or more" give the amount "The player chooses".
  * "Once per rest, unless you expend …" gives a plain use and a cost.
  * "Without expending a spell slot" is not a cost.
  * A cost in Hit Dice gives no suggestion.
* **A name prefix makes an option.** A name that starts with the name of
  a resource of the class and a colon, for example "Channel Divinity:
  Song of Courage", suggests an option that costs 1. The suggestion does
  not change the name of the feature. The sheet removes the prefix below
  the heading of the group.
* **"Use your <resource>" makes an option** that costs 1, for example
  "you can use your Channel Divinity to …". The word "feature" can
  follow the name of the resource. The words "when you use your
  <resource>" and "whenever you use your <resource>" are not a cost,
  also with the word "feature".
* A feature with a stored plain use gets a resource suggestion when its
  text gives a resource. In each other case, a feature with stored uses gets
  no suggestion.

## In the form

When a feature has no uses and its text gives a suggestion, a yellow line
is under the Interactivity control: The text says "…". Suggested: 1 use, short rest.
[Use this]. One click fills the control. The same line shows for a type,
when the type is Passive (on a monster: Other).

* The lines are under the Interactivity toggles and above the preview. Uses and type
  each have their own line and their own "Use this" button.
* For a hint, the line has no button: The text says "…" The text may
  describe interactivity, but gives no clear amount. Set it by hand.
* Passive is the stored `:other`. The monster's Other is no stored type,
  `""`.
* The lines show on the monster form too. A type line shows only when the
  type list of the form has that type, so a monster gets no line for a
  bonus action or a reaction.
* The line is the `NoteLine` part of `@orc-alchemy/ui`.
* **A resource.** In the class and subclass forms, the Resources section
  shows one yellow line for each feature whose text gives a resource: The
  text of "Focus" says "…". Suggested: a resource, 4 points, short rest.
  It has 3 options. [Use this].
  * **Use this** makes the resource from the name, the text and the
    level of the feature. The feature leaves the Features list.
  * The line names the options that the rules found. The same click
    sets the cost of each one.
  * After the click, a toast says what the form did: "Focus is a
    resource now, with 3 options." It is the `Toast` part of
    `@orc-alchemy/ui`.
* **A cost.** When the resource is there already, a feature whose text
  gives a cost shows its own yellow line below its Cost control, with
  "Use this".

## After an import

* When features of the packs of an imported file have suggested
  interactivity, the import log shows an offer: "N features have suggested
  interactivity".[^orc-424] [^orc-547] Its text says: "With interactivity,
  a feature has clickable usage trackers on the sheet".
  * A skipped feature is not counted. A feature whose text gives only a
    hint is not counted. The offer says how many such features need a
    look by hand: "Set N other features by hand on the Review page."
  * **Add interactivity to the N features** writes each suggestion to its feature,
    in each pack of the file. It writes what Save on the Review interactivity page
    writes for a row that the user did not change. It writes each plain
    use, each resource and each option. It also replaces a stored plain
    use when the text gives a resource.
  * When the suggestions have a resource or an option, the offer counts
    the three kinds: "3 get a use bubble. 2 are a resource, and 4 are an
    option of a resource." A selection row counts as one option. A
    selection with no row, whose costs the row of its resource writes,
    also counts as one option. The
    count N counts features, so it leaves out the selection rows. With
    only selection rows, the log shows no offer.
  * **Review each one first** opens the Review interactivity page of the pack. It
    shows when the features are in one pack. With more packs, the lines
    below the offer have a link for each pack.
  * **Not now** hides the offer and stores nothing. The lines below stay.
* After the add, the log says "Added interactivity to N features.". The lines
  below count the features that stay.
* The line after the add has an **Undo** button while the import log is
  open. Undo writes back the pack records as they were before the add.
  The button goes when the user leaves the page.
* The offer does not block the page, and the user can ignore it.
* With one feature, the texts are singular: "1 feature has suggested
  interactivity", "Add interactivity to the feature" and "Review it first".

## Review abilities: Magic items

The homebrew magic items have a page of their own (ORC-527, ORC-532).
They are in no pack, so the Review interactivity page of a pack does not list
them.

* My Content, in the section of the magic items, shows the line "3 magic
  items may have active abilities to track during play. Review them"
  when magic items with no uses have a suggestion. "Review them" opens
  the page. The import log of a dmv-export.json file with magic items shows
  the same line.
* The page title is "Review abilities: Magic items". The text under it:
  "The text of these magic items may give abilities. Check the abilities
  in each row, then save. Nothing changes until you save." (the owner's
  text).
* The page reads the `magicItems` store. It lists each magic item that
  has no uses and whose text gives a suggestion or a hint.
* A row has the rules of a feature row of the Review interactivity page: the
  item, the matched sentence, the suggestion in the uses fields of the
  form, and a checkbox. Save writes the checked rows, as the form does.
* The route is `/content/review-abilities`. The number in the line counts
  the magic items with a suggestion that are not skipped. A hint alone
  gives no line.
* The import result shows the line only when a magic item of the file has
  a suggestion. The number is of all stored magic items, as the page lists
  them.
* A magic item with Consumable on has no row.
* The skipped rows are in `localStorage` under a key of their own,
  `skipped-magic-items`, by item key. Delete and a rename forget the
  skipped row of the item.
* "Abilities" replaces "uses" in the texts of this page only. The field
  labels stay. In the other texts, ORC-547 changed the word to
  "Interactivity".

Scenarios:

* **Given** 3 homebrew magic items with no uses whose text gives a
  suggestion, **when** My Content opens, **then** it shows "3 magic items
  may have active abilities to track during play. Review them".
* **When** the user checks one row and clicks Save, **then** that item
  has the uses, and the other rows do not change.

## Review uses page

* The import log says "N features may have interactivity to set up.", with
  a **Review them** link ("1 feature may have interactivity to set up.
  Review it").[^orc-547] The page of a pack has the same line, and the row
  of the pack in the packs table of My Content has a "Review N features"
  link, named "Review interactivity in <pack>" for a screen reader.
* The link opens the Review interactivity page for that pack, with the
  title "Review interactivity: <pack>".
* The text under the title: "These features have no interactivity yet,
  but their text may describe some, such as a certain number of actions
  per rest. Check the rows to save, and change a suggestion where it is not
  right. An unchecked row with a suggestion is skipped."
* A row with only a hint says: "The text may describe interactivity, but
  gives no clear amount. Set it by hand." The line in the form says the
  same.
* The page lists each feature that has no uses and whose text gives a
  suggestion or a hint. A feat is listed too, and its uses go on the feat.
  A feature with stored uses is listed only when its text gives a
  resource (see the resource rows below).
* A row shows the feature under its item, the matched sentence with the
  phrase marked, and the suggestion in the Interactivity control of the form. The
  user can change the suggestion in the row.
* Each row has a checkbox. A row with a suggestion starts checked. A row
  with only a hint shows "No suggestion" and starts unchecked. It becomes
  checked when the user fills its control.
* One toggle checks all rows or unchecks all rows. Its box is mixed
  when some rows are checked, as the box in the In characters heading of the page
  of a pack.[^orc-491]
* **Save** writes `:frequency` (and `:type`) for the checked rows to the
  stored pack. This is the same save as the form, so the sheet shows the
  bubble and an export has the uses.
* After Save, an unchecked row with a suggestion is **skipped**. The app
  remembers a skipped row in this browser and does not export it. A "Show
  skipped" switch shows the skipped rows again.
* If the user imports the pack again, the key conflict choice of today
  applies. The page adds nothing to it.

The page also has rows for a resource and its options.[^orc-460]

* **A resource row** shows a summary sentence, for example "A resource:
  4 points, short rest", and a **Change** button that opens the fields of
  the resource card.
* **An option row** shows the Cost control. It is disabled until the row
  of its resource is checked, or the resource is stored.
* **A row that replaces a plain use.** A feature that has a stored plain
  use and a text that gives a resource gets a row. The row shows the
  stored use with a line through it, then the resource. Save replaces the
  plain use.
* **A selection row.** A selection whose options all give the same cost
  is one row. The page thus reads the selections of a class or subclass,
  and not only its `:traits`. A selection whose options give different
  costs gets no row: Save of the row of its resource writes the cost of
  each option, as "Use this" in the form does.
* The id of a skipped row holds the place of its feature. When a Save or
  an add takes features out of `:traits`, the app moves the skipped ids
  of the later features of that item to their new place.
* The Save button counts the checked rows: "Save 6 rows".
* The page has the frame of a form.[^orc-491]
  * The "Back to My Content" button is above the title, and the title is
    a page title.
  * "All rows" and "Show skipped" are in a row under the text of the
    page, on a rule.
  * Save is in a bar that stays at the foot of the window, as
    [the bar of a form](#the-frame-of-a-form). The count of the checked
    rows, "3 of 4 checked", is beside Save. A save that fails says why in
    the bar.
  * What a Save did, for example "Saved 13 rows. Skipped 1.", shows in
    [the status toast](sheet-interactivity.md#the-status-toast), so no
    row moves.
  * The tags of a row ("Option", "Skipped", "No suggestion") have one
    form, Inter caps.
  * Under 720px the page has the tap areas of a form
    ([The frame of a form](#the-frame-of-a-form), "A narrow page").
* The page computes the rows from the text each time. A pack from before
  this change thus gets the new rows with no new import. A skipped row
  stays skipped.

The build (ORC-207) settled these points, which the list above does not
state:

* The route is `/content/review-interactivity/<pack>`. The old route
  `/content/review-uses/<pack>` goes to it (ORC-547). A pack with no rows
  shows the message "No feature in this pack has interactivity to be reviewed.", and a
  pack that is not stored says so. Both have the
  frame of the [Not found page](theme.md#not-found-page), with the button
  "Back to My Content". A pack with no rows has no Save.
* The features are the `:traits` of a race, subrace, background, class,
  subclass, feat and monster, and the feat's own entry. A class or subclass
  feature is in `:traits`, with its level. A feature with only a type
  suggestion and no uses suggestion or hint gets no row.
* The rows are in the order of the content types on My Content, then by
  item key, then in the order of the features. The rows of one item are
  under its name. A row's controls are named "<Item> <Feature>", for
  example "Tidecaller Song of Courage amount". A feat's own row is
  "<Feat> Feat".
* A row shows the Type select only when the form would show a type line:
  the stored type is Other and the type list of the form has the type. It
  starts on the suggested type. The row has no preview, so a pack with
  hundreds of rows stays quick.
* Save stores the checked rows in one write, with the same build check as
  the form. An unchecked hint row is not skipped. It stays on the page.
* A row with no uses stores nothing, not even its type, and counts as
  unchecked at Save. Uses in the control check the row, and None unchecks
  it.
* A skipped row shows again with "Show skipped". It is marked "Skipped" and
  starts unchecked. If the user checks it and saves, it is not skipped
  any more.
* The skipped rows are in `localStorage` under the key `skipped-uses`, by
  pack name. A row is named by its content type, item key, the place of
  the feature and its name. Delete on My Content forgets the skipped rows
  of the pack. An import does not change them.
* The count "N features may have interactivity to set up" is of the rows that are not
  skipped, so the hint rows stay in it. In the import log, each pack of the
  file that has rows gets its own line.
* Nothing is stored before Save. When a shown row is not as it started
  (its checkbox, its type or its uses), a link, Back or "Back to My
  Content" asks "The interactivity on this page has changes that are not
  saved. Leave anyway?" with Stay and Leave. A reload then shows the warning of
  the browser (ORC-214).
* "Show skipped" is not a change. A change to a row that "Show skipped"
  hides does not count, because Save does not store it. Save does not
  leave the page, and after a Save the rows start again, so the page is
  not changed.

# Engine 0.4.0

The uses need `@pubdoor/dmv` 0.4.0, built in the fork `ecfidler/orcpub`
(ORC-192) and released by Ethan (ORC-193).

* The engine resolves a scaled amount in the path that reads pack features.
  SRD content does not use that path.
* A homebrew feat reads `:frequency` and `:type` for its own entry, and
  passes its `:traits` through the feature path. Before 0.4.0, a homebrew
  feat ignores `:traits`.
* The TypeScript types have the feature `type`. They also have
  `ScaledAmount` and `PackFrequency`, which describe the map form of
  `amount` in a pack. The built `frequency.amount` stays a number.
* The fork has a new fixture pack and a golden character with expected
  values.

A fixed amount works with engine 0.3.2 and needs no engine change. The old
Dungeon Master's Vault does not need to show the new content correctly. It
imports a scaled amount with no error, but its sheet shows the amount
incorrectly and can fail.

## Unknown weapons in a race's weapon choice

Added by ORC-310. Old packs can name a weapon that the engine does not
have in the weapon proficiency choice of a race, such as `:thunder-cannon`
from the UA Artificer of the old app. Engine 0.4.0 then cannot build the
template. Every save on a form or on the Review interactivity page then fails, and
a reload quarantines the pack.

* When the app imports a file, it removes each such key from the choice.
  The import log shows each removal under Text and key fixes.
* When the app loads the stored packs, it removes such keys and stores
  the changed packs again. It writes each removal only to the console.
* The known keys are the SRD weapons and the SRD magic weapons. These are
  the weapons that the build checks of the store use.
* The choice then asks for no more weapons than it has. When no weapon is
  left, the app removes the choice.

Engine 0.4.1 (orcpub PR #44) also skips unknown keys in this choice.

# Customize

Added in M5.1 (ORC-134). The builder lets the user make a copy of a
selected option for one character. The copy is stored in the character's
custom content (ORC-133), and other characters do not see it. ORC-134 does
this for feats, ORC-135 for the background, and ORC-136 for the race, with
the same parts. Where the background or the race is different, this
section says so.

## The line under the option cards

* An option card is a toggle, so it holds no other button.
* Under the cards of the selection, each selected option has one line: its
  name, then a small link button.
* The button is **Customize** for a pack item or an SRD option. It is
  **Edit custom** for a copy. For a Custom Origin copy, it is **Edit
  custom origin** (see [Custom Origin](#custom-origin)).
* The [Character builder spec](character-builder.md#after-the-pick)
  (ORC-334) moves the button of a background and a race. It is in the
  header of the block of the Background step and the Race step, and
  those steps have no line. A feat keeps the line.
* Before ORC-334, each place that picks the option shows the line. For a
  feat, that is the Feats step and the "Ability Score Improvement or
  Feat" choice of a class level. For a background, that is the Background
  step. For a race, that is the Race step. After ORC-334, only the Feats
  step shows the line, because a feat is picked only there.
* The copy shows in the list of cards by its name only, with no badge. The
  original stays in the list.

## The dialog

* The dialog is the ui `Dialog`. The title is "Customize {name}", or "Edit
  custom {type}" for a copy, for example "Edit custom background".
* The body is the type's form, the same form as on My Content. The form
  has no "Pack to save in" field.
* The footer has **Cancel** and **Save** only. There is no delete button.
* The validator checks the form at each change, as on My Content. The
  problems show in the same way, and a Save with problems saves nothing.
  See [Save and the problems](#save-and-the-problems).
* Cancel, Esc and a click outside close the dialog. If the form has
  changes, a dialog asks first: "This {type} has changes that are not
  saved. Close anyway?" with **Stay** and **Close**. Stay is the solid
  button (ORC-489). The rule for a change
  is the rule of [Leaving a changed form](#leaving-a-changed-form). A
  reload or a close of the tab shows the warning of the browser.
* For a race, a short note shows above the form. It names the optional
  rule "Customizing Your Origin" of *Tasha's Cauldron of Everything*, page
  8. It tells what the rule permits: move the race's ability score
  increases to other abilities, and change its languages and proficiencies
  for others. It also tells that the skill, weapon and tool proficiencies
  are in the "+ Add a modifier" list. The note is in our own words, because
  the book is not SRD content. It is `--ink-muted` text, because it needs
  no action. Only the race has this note.
* If a save of the copy removes picks of the character, a line above the
  form names them. See [The picks that Save removes](#the-picks-that-save-removes).
* The modals of the form open above the dialog, for example "+ Add a
  modifier", the pickers (for a background, also "+ Add equipment" with
  its search) and the delete confirmation. The focus comes back into the
  dialog when they close.

## The first values

* Customize on a pack item opens a copy of the pack item. Each modifier
  that holds a value shows.
* Customize on an SRD option opens with only its name and its description.
  The form shows only the common modifiers. The engine cannot give an SRD
  option as a pack item, so the other values are not copied.
* The description of an SRD feat is the text of the character's feature
  with the feat's name: its description, or else its summary. For
  Grappler this is only the summary, "Restrain a creature you are
  grappling". If the character has no such feature, the description is
  empty.
* An SRD background is different. Its feature has another name (Acolyte
  has "Shelter the Faithful"), so the character has no feature with the
  background's name. But the engine's content list,
  `@pubdoor/dmv/content/backgrounds.json`, has each SRD background with
  the fields of a pack background. Customize on an SRD background opens
  that record: the description (`:help`), skills, languages, tools,
  equipment, gold and features. The summary of a feature becomes its
  description, because the form edits the description.
* The content list does not have each equipment choice of the SRD
  background. For example, it has no holy symbol choice for Acolyte. The
  engine's template has the choice, with a name such as "Starting
  Equipment: Holy Symbol" and its items. The copy gets each such choice
  from the template, with the name after "Starting Equipment: ". The
  engine keys the choice by its name, so the character's pick under it
  stays. Thus a copy of Acolyte with no edits keeps the Amulet on the
  sheet.
* The form shows each equipment choice of an SRD background as a token
  with an X (see [Background](#background)). For Acolyte, they are
  "Choice: Prayer Book/Wheel" and "Choice: Holy Symbol". The form does not
  edit their items. A choice stays in the copy as it is until the user
  removes it.
* An SRD race is also in the engine's content list,
  `@pubdoor/dmv/content/races.json`, in a shape near that of a pack race.
  Customize on an SRD race opens that record in the race form: the
  description (`:help`), size, speed, darkvision, languages, weapon
  proficiencies and features. The summary of
  a feature becomes its description, as for a background.
* The list does not have all of an SRD race. The engine builds a new
  character of level 20 with the race, and the same character with no
  race. The new character has the engine's default class. The record
  gets what only the character with the race has (ORC-138, ORC-244,
  ORC-247):
  * The ability score increases. The record does not use those of the
    list.
  * The tool proficiencies, when the character has a pick that gives one.
  * The skill proficiencies. These are Perception for the Elf and
    Intimidation for the Half-Orc.
  * The damage resistances. These are poison for the Dwarf and fire for
    the Tiefling.
  * The spells, each with the character level that unlocks it. The
    Tiefling has Thaumaturgy at level 1, Hellish Rebuke at level 3 and
    Darkness at level 5. The unlock level is the first level at which the
    character knows the spell.
  * The features that the list does not have. These are Hellish Resistance
    and Infernal Legacy for the Tiefling. The text of a feature is its text
    at level 20, so Infernal Legacy names each of the three spells.

  Thus a copy of a Tiefling with no edits keeps the sheet.
* A pack race can hold a language choice and a skill choice. The record
  gets each such choice of the SRD race from the engine's template, with
  the number to choose and the options (ORC-247). These are the extra
  language of the Human, and the language and the two skills of the
  Half-Elf. The engine gives the choice of the copy the key of the SRD
  choice, so the character's picks stay.
* A pack race cannot hold the other choices of an SRD race. For these,
  Customize gives the copy what the character's picks give, as fixed
  values (ORC-247). The probe character gets the race as the character
  has it, with these picks, and the record gets what the probe has:
  * The tool of the Dwarf is a tool proficiency.
  * The two ability picks of the Half-Elf are +1 each.
  * The variant of the Human. The Standard Human gives +1 in each
    ability. The Variant Human gives its two +1 picks and its skill.
  * The ancestry of the Dragonborn gives its damage resistance and the
    Breath Weapon.
* A pack race has no attacks. Thus the Breath Weapon is a feature of the
  copy: an action with one use for each short rest. Its text has the
  area, the saving throw, the damage type and the damage by level, in our
  own words. The sheet shows it with the actions, not with the attacks.
* A choice of this kind with no pick gives the copy no value. For
  example, the copy of a Dragonborn without an ancestry has no Breath
  Weapon.
* The Human with no variant pick is the exception: its copy gets +1 in
  each of the six abilities, as the Standard Human. The copy has no
  variant choice, so without this rule the Human gets no increase.
* The feat of a Variant Human is a pick of the character's feat list, not
  of the race. Save does not remove it. The copy does not give the place
  for it, so the builder then shows one feat too many.
* The copy of an SRD race does not have the saving throw advantages and
  the immunity to magical sleep. The race form has no field for them.
  They stay as the text of a feature, for example Dwarven Resilience and
  Fey Ancestry.
* A copy of a race has no Subrace choice. The copy gets the values of the
  character's subrace as its own values (ORC-248):
  * An SRD subrace is a pick under the race, so the probe character gets
    it with the race, and with the picks under it. The record gets what
    the probe has. The Hill Dwarf gives +1 Wisdom and one hit point for
    each level. The High Elf gives +1 Intelligence, its four weapons and
    the cantrip that the character picked. The Rock Gnome gives +1
    Constitution, the tinker's tools and its two features. The Lightfoot
    Halfling gives +1 Charisma and Naturally Stealthy.
  * The probe for the weapons is a level 1 Wizard. The default class has
    each martial weapon, so its character does not show the weapons of a
    race.
  * The language of the High Elf is a pick of the character's language
    list. The copy gets a language choice for it, as for the Human, so
    the pick stays.
  * A pack subrace has a record. The copy gets its values with those of
    the race, for a pack race and for an SRD race. The size, the speed
    and the darkvision are those of the subrace when it has them. The
    ability score increases and the hit points for each level are sums.
    The proficiencies, the resistances, the spells and the features are
    those of the two together. A flying or swimming speed is that of the
    subrace. The skill choice of the race and that of the subrace become
    one choice. The engine offers no other choice of a pack subrace, so
    the copy gets no other.
  * The sum of the hit points for each level can be more than 2, the
    highest value of the Hit Points toggle. The record keeps the sum.
  * A skill pick under a pack subrace becomes a skill proficiency of the
    copy, and the skill choice of the copy has that many fewer skills to
    choose.
  * A no-edit copy of a Hill Dwarf, a High Elf, a Rock Gnome or a
    Lightfoot Halfling keeps the sheet. The sheet does not show the name
    of the subrace, and it shows the copy as the source of a spell.
  * The subrace of a Human gives no value. The copy holds the pick, and
    the name of the subrace goes from the sheet.
  * Custom Origin gets the subrace and the values of the picks in the
    same way (ORC-249). See [Custom Origin](#custom-origin).
* If the content list does not load, an alert under the lines says so,
  and the dialog does not open.
* The name is "{name} (Custom)". The user can change it.
* Edit custom opens the copy as it is stored.

## The name and the key

* The key of the copy is the key of its name, without a "-" at the start
  or the end. "Skill Expert (Custom)" gives `skill-expert-custom`.
* A background is different. The engine keys a background by the key of
  its name, and it ignores the stored key (ORC-130; quirk in
  `docs/plan/01-compatibility-contract.md`). Thus the key of a background
  copy is the key of its name, with its "-" at the start and the end
  kept. This is the key that the engine gives. "Sage (Custom)" gives
  `sage-custom-`. The copy is stored under this key, and the pick uses
  it.
* The engine keys a race by its stored key, as it keys a feat. Thus a
  race copy has the key of its name without the dashes: "Dwarf (Custom)"
  gives `dwarf-custom`.
* A name without a letter or a digit has no key. This is true for each
  type.
* The key must not be the key of another option in the character's list:
  the original, a pack item or another copy. If it is, the Name field
  shows a problem and Save saves nothing. Thus a save never replaces or
  collides with another option.
* A copy that the character no longer selects does not count. Autosave
  removes it. A save before then replaces it.

## Save

Save does these steps in one change of the character, so autosave stores
them together:

1. Write the copy into the character's custom content, under its content
   type, with its key and the reserved pack name.
2. Move the character's pick from the original to the copy. The choices
   under the pick stay, for example the skill of a feat or the artisan's
   tool of a background.
3. For an edit with a new key, remove the old copy, and move the pick
   again.
4. Remove each pick under the copy that does not resolve. An example is
   a choice that the user removed from the form. Otherwise the sheet
   tells the user to load content for it. This step also removes a pick
   that does not resolve only because its pack is turned off now.
   The engine keeps some picks in a selection at the top of the
   character, such as the languages. When the copy drops such a choice,
   this step also removes the picks that cannot stay in the selection,
   by the rule of
   [A change that removes picks](character-builder.md#a-change-that-removes-picks)
   (ORC-356).
5. For a background, compare the items and the gold of the copy with
   those that the dialog opened with. The equipment choices do not count,
   because the engine does not give them as starting equipment. If the
   items or the gold changed, replace the character's background starting
   equipment with that of the copy. A new pick of a background does the
   same. If they did not change, the inventory stays as it is.

After Save, the line shows Edit custom, and its button has the focus.

## The picks that Save removes

Step 4 removes each pick under the copy that does not resolve. Before
Save, the dialog tells the user which picks these are.

* The app does a test save of the form's record as it is now, with the
  same steps as Save. The picks that the test save removes show on a line
  above the form, in `--warning` text: "Save removes these picks of the
  character: Tool Proficiency: Artisans Tools (Smith's Tools)."
* The text gives no reason, because there are two: the copy does not offer
  the choice, or the pack of the pick is turned off now.
* The line does not name a pick whose value the copy has. For example,
  Save removes the tool pick of a Dwarf, and the copy gives that tool, so
  the character loses nothing. The subrace pick is such a pick too. A
  pick under such a pick shows if the copy does not have its value.
* The app finds these picks one time, when the dialog opens. If the user
  then deletes such a value from the form, the line does not name the
  pick. The user sees the change in the form.
* Each pick shows as the name of its choice and, in parentheses, the name
  of its option. A pick under a removed pick does not show.
* The line follows the form. When the dialog opens, the line is correct at
  once. After a change, the line changes when the form has not changed
  for 300 ms, so typing stays smooth. While the form has problems, the
  line stays as it was.
* The line also names a pick in a selection at the top of the character
  that cannot stay, such as "Languages (Draconic)" when the copy drops
  its language choice. When another source gives the selection too, only
  the last picks over the new max go (ORC-356).
* Customize and Edit custom both show the line. For example, if the user
  removes the artisan's tool choice of a background copy, the line names
  the character's pick of that choice, such as Smith's Tools.
* If the test save removes no pick, the line does not show.
* A race copy has no Subrace choice, so Save removes the subrace pick.
  An SRD race has its subraces in the engine. A pack subrace names its
  race by the race's key, and the copy has a new key. Customize gives
  the copy the values of the subrace, so the line does not name the pick
  (ORC-248). The line names the pick in two cases. The first is the
  engine's Custom subrace, because the copy does not get the values of
  its picks, such as a speed. The second is a Custom Origin copy whose
  base record does not have the character's subrace: the base race is
  another race, or the user chose another subrace or no subrace
  (ORC-249).
* The line is the same for each type. A feat or a background copy shows
  it when the copy does not offer a choice that the character picked.
* The line follows the form after a short delay. If Save comes before
  the line shows the picks that this save removes, the first Save only
  updates the line, and the dialog stays open. The next Save saves.

## A value that the character has from another pick

The Customize dialog of a race shows a sign when the form adds a language
or a proficiency that the character has from another pick (ORC-246). A
second source of the value makes the builder ask the user to remove a
selection.

* The sign is a line above the form, in `--warning` text: "The character
  has these from another pick also: Elvish, Insight. The builder can ask
  you to remove a selection." With one value, it starts "The character
  has this".
* The line names a language, and a skill, a tool or a weapon proficiency
  of the form's record. The app finds the values of the character as
  [Custom Origin](#custom-origin) finds them: it builds the character
  without its race.
* The engine builds the weapons of a class as "simple" and "martial".
  Thus "All martial weapons" gets a line for a Fighter, and one weapon of
  such a group gets no line.
* While the content lists load, the line does not show.
* The line names only a value that the form adds. A value that the race
  had when the dialog opened gets no line, because the builder shows that
  conflict before Customize.
* The line follows the form at each change. It stops no save.
* The form keeps its lists. It is also the homebrew form of My Content,
  which has no character. Custom Origin leaves these values out of its
  lists.
* A feat or a background copy has no such line.

## Custom Origin

Added in ORC-138. A guided dialog makes a race copy with the optional rule
"Customizing Your Origin" of *Tasha's Cauldron of Everything*. The dialog
uses our own words, because the book is not SRD content.

### The entry

* **Custom Origin** is the fixed last row of the Race list, with the
  plus icon (ORC-348). Its detail panel says what a custom origin is,
  and has the button **Start a custom origin**. See the
  [Character builder spec](character-builder.md#custom-origin).
* The button opens the dialog. It selects nothing until Save.
* After Save, the block of the Race step shows the copy, "{Base race}
  (Custom Origin)", and a button **Edit custom origin** in its header.
  The button opens the guided dialog again, with the earlier picks.
* A Custom Origin copy has only the guided dialog. The block does not
  offer the race form for it. To edit the copy as a race form, the user
  makes a Customize copy of a race instead.

### The dialog

The dialog is one page that scrolls, in the ui `Dialog`, with the title
"Custom Origin". From the top:

1. A note in `--ink-muted` text. It names the optional rule and its book,
   and tells the user to ask the DM first. It tells what the dialog
   changes.
2. The line of the picks that Save removes, as in
   [The picks that Save removes](#the-picks-that-save-removes). For a
   Human with a subrace who takes another base race, it names the
   subrace and the variant.
3. **Base race:** a select of the races of the race list that the content
   lists have: the nine SRD races and the races of enabled packs. A copy
   is not offered. A new base race resets the picks. Under the select, a
   muted line names the choices of the race that the copy does not keep,
   for example "Tool Proficiency" for the Dwarf. The line does not name a
   choice whose pick the base record holds as a value. The choices under
   the subrace of the base record are choices of the race too: a High
   Elf without a cantrip pick gives "High Elf Cantrips Known".
   **Subrace** (ORC-249): a race with one subrace gets that subrace with
   no question. A race with more than one subrace, such as the Human,
   shows a second select under Base race, with "No subrace" first. A new
   subrace resets the picks. The engine's Custom subrace is not offered.
4. **Ability bonuses:** one line for each positive bonus of the base
   race's record: the amount, a select of the abilities, then "{Race}
   gives {Ability}", or "moved from {Ability}" and a **Put back** link.
   The bonuses keep the race's amounts. The bonus of the subrace is a
   slot too: a Hill Dwarf offers +2 and +1. An ability that another bonus
   holds is
   not offered, so two bonuses never go on one ability. An ability that
   the record holds outside its bonuses, such as a negative bonus, is not
   offered either. When the race gives a bonus to
   each ability (the Human), a line says that there is nothing to move.
5. **Languages:** one token for each language of the race.
6. **Proficiencies:** one token for each skill, tool and weapon
   proficiency of the race, then a help line: a skill becomes another
   skill, and a tool another tool. A weapon can become another weapon or
   a tool.
   A section with nothing to swap says so.

A click on a token opens the list of its slot over the dialog, for one
pick. The list closes on a pick, and the focus goes back to the token.
An option that another slot holds is not offered, and nor is a value
that the record holds outside its slots. A language or a proficiency
that the character has without its race is not offered either (ORC-245):
a second source of the value makes the builder ask the user to remove a
selection. The app builds the character without its race to find these
values, so a value from the class, the background, a feat or the
Languages selection counts. The engine builds the weapons of a class as
"simple" and "martial", so one weapon of such a group is still offered.
A muted line under the sections says that the lists leave these values
out. The race's own value stays in its list, and
shows "{Race} gives this". A list of more than 20 options has a search
field. A changed token is marked, and its X, "Put back {value}", puts the
race's value back.

A choice that the race leaves to the user, such as the extra language of
the Human or the skills of the Half-Elf, is not a slot. The copy of an
SRD race keeps a language choice and a skill choice. It does not keep
another choice, such as the tool of the Dwarf. The line under Base race
names each choice that the copy does not keep.

The base record has the values of the subrace, as a Customize copy has
them (ORC-249). When the base race is the character's race, the subrace
is the character's subrace, and the base record also has the values of
the character's picks under the race: the tool of the Dwarf, the ability
picks of the Half-Elf, the variant of the Human, the ancestry of the
Dragonborn and the cantrip of the High Elf. Each such value that is a
bonus, a language or a proficiency is a slot. Save does not name these
picks. When the base race is another race, the base record is that of a
new character with only the race and its subrace.

The footer has **Cancel** and **Save**. Save is disabled until a base race
is set and one value differs from the race's. While nothing differs, a
muted line says so. Cancel, Esc and a click outside ask first when the
dialog has changes.

### What a save writes

* The copy is the base race's record with the picks in place of the
  race's values: the ability score increases, the languages, the skill
  and tool proficiencies in `:props` and `:profs`, and the weapons. A
  weapon that becomes a tool goes into the tools. The record of an SRD
  race comes from [The first values](#the-first-values); the record of a
  pack race is its pack item.
* The name is "{Base race} (Custom Origin)". The key follows
  [The name and the key](#the-name-and-the-key): "Half-Orc (Custom
  Origin)" gives `half-orc-custom-origin`.
* The copy has one more key, `:custom-origin`, with the key of the base
  race as a keyword, for example `:half-orc`. The validator, the engine
  and the character file keep it.
* The copy also holds the base record, at `:custom-origin-base`, and the
  picks whose values the base record has, at `:custom-origin-picks`
  (ORC-249). A pick is its path below the race, for example
  `[[:subrace :hill-dwarf] [:tool-proficiency :smiths-tools]]`. After the
  save, the character has the copy as its race, and no longer has these
  picks. Thus Edit reads the base record and the picks from the copy:
  the subrace of the Subrace select and the line of the choices that the
  copy does not keep stay the same.
* Save uses the steps of [Save](#save). The copy takes the place of the
  character's race. When the race is a copy, the copy goes, so a
  character has one copy. Without a race, Save first selects the base
  race. Thus a new base race in Edit gives a new name and key, and
  replaces the old copy.
* Edit does not store the picks of the dialog apart. It compares the
  copy with the base record that the copy holds. A copy from before
  ORC-249 holds no base record and no picks: Edit then uses the record
  of the base race with no subrace. A value of the race that the copy
  has, with the same bonus, stays on its slot. Each other slot takes the
  next value of the copy that no slot took and that it can take. That
  value can be one that another slot of the race gives. For example, a
  Half-Orc copy with +2 Constitution and +1 Strength shows both bonuses
  as moved. Thus the picks never go out of step with the copy.
* If the base race is not in the race list now, for example because its
  pack is turned off, Edit opens with no base race and a line that says
  so.

# Build order

This is the order in which the M9 build tickets were filed. Linear holds the
tickets, their blocking relations and their status. When this list and
Linear disagree, Linear wins.

1. Pin `@pubdoor/dmv` 0.4.0 and copy the fixtures (ORC-194).
2. Layout and field styling on all 13 forms (ORC-195).
3. The picker, token and number toggle controls (ORC-196).
4. Add a modifier on the feat and race forms (ORC-197).
5. Add a modifier on the subrace, subclass, magic item and monster forms
   (ORC-198).
6. New controls on the feat, race and subrace forms (ORC-199).
7. New controls on the background form (ORC-200).
8. New controls on the class and subclass forms, with the spells table
   (ORC-201).
9. New controls on the magic item, monster and spell forms (ORC-202).
10. Sheet: features by type, and no bubble for 0 uses (ORC-203).
11. The uses control, the preview and delete with confirmation (ORC-204).
12. Feat: uses of the feat and a feature list (ORC-205).
13. Suggested uses: the rules and the line in the form (ORC-206).
14. The Review uses page (ORC-207).

Tickets 2 to 9 do not need the new engine. If the engine release is late,
move the pin to a place before ticket 10.

**Review:** the screenshot rules are in `project-workflow`, section
"Screenshots": light mode at desktop width, with a dark or a 390 px
screenshot only for a ticket that changes theme colors or the phone
layout (ORC-359).

# Out of scope for M9

* Level tables for uses. The
  [Features and traits spec](features-and-traits.md) added them later, as
  the amount By level.
* Recording spent uses on the sheet. The
  [Sheet interactivity spec](sheet-interactivity.md) added it later.
* A suggestion from an AI model.
* Backward compatibility with the old app for content that has scaled uses.
* Magic items in the `.orcbrew` export. They stay out, as in M5.
* The Customize flow. M5.1 added it after M9, on these forms. See
  [Customize](#customize).

[^orc-180]: Map: improve the homebrew content forms and feature uses, <https://linear.app/orc-alchemy/issue/ORC-180/map-improve-the-homebrew-content-forms-and-feature-uses>
[^builder-notes]: Notes regarding the content builder pages, <https://linear.app/orc-alchemy/document/notes-regarding-the-content-builder-pages-88f7f6f937ac>
[^orc-424]: Import: offer to add the suggested uses of the imported packs, <https://linear.app/orc-alchemy/issue/ORC-424>
[^orc-453]: How a pack feature gets uses or a resource from its text, <https://linear.app/orc-alchemy/issue/ORC-453>
[^orc-460]: Prototype the Resource section of the class and subclass forms, <https://linear.app/orc-alchemy/issue/ORC-460>
[^orc-462]: Check the suggested uses of today against the packs, and list the rule fixes, <https://linear.app/orc-alchemy/issue/ORC-462>
[^orc-491]: My Content, the pack page and Review uses: an Impeccable polish, <https://linear.app/orc-alchemy/issue/ORC-491>
[^orc-573]: Make vague labels specific on each page of the site, <https://linear.app/orc-alchemy/issue/ORC-573>
[^orc-547]: Review the word "uses" in the texts that the user reads, <https://linear.app/orc-alchemy/issue/ORC-547>
