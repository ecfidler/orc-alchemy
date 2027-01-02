---
type: Reference
title: Character builder spec
description: The settled design of the character builder of Alchemy 5e - ten steps on a step rail, marks for the picks that are left, the summary card, the control for each kind of selection, the Name, Class, Background, Race, Ability scores and Proficiencies steps, the question before a change removes picks, what a 2024 builder changes, and the run order of the build tickets.
tags: [design, builder]
status: stable
generated: { by: claude-code/agent, at: 2027-01-02T04:20:00Z }
resource: https://linear.app/orc-alchemy/issue/ORC-327/map-character-creation
sources:
  - id: orc-327
    resource: https://linear.app/orc-alchemy/issue/ORC-327/map-character-creation
    title: "Map: Character creation (the decisions index)"
---

# Purpose

This document is the spec for the project "Character creation" of
Alchemy 5e. The build tickets in Linear build what it describes. It
collects the decisions of the map
[Map: Character creation](https://linear.app/orc-alchemy/issue/ORC-327/map-character-creation).[^orc-327]
Each decision is in full in the resolution comment of its Linear ticket.
This document gives the rules that the build tickets need.

The builder of today is a row of step buttons, one grid of option cards
for each selection, and the full sheet beside them. This project makes
the builder a stepper in a new order. It uses the controls and the rules
of the [Homebrew forms spec](homebrew-forms.md). No part of the page
moves when a pick changes.

The look comes from the [Theme spec](theme.md).

When this document and a prototype disagree, this document wins. When this
document says nothing, use the prototype.

## Prototypes

The prototypes are throwaway HTML. Use them as the visual reference for
sizes, spacing and CSS.

| Prototype | File | Artifact | Use this view |
|---|---|---|---|
| Stepper | [orc-330-stepper-prototype.html](prototypes/orc-330-stepper-prototype.html) | [Stepper](https://claude.ai/artifact/S7XmF7v6eDW6p4ajEr6v9Y) | Variant D, which opens |
| Ability scores | [orc-331-ability-scores-prototype.html](prototypes/orc-331-ability-scores-prototype.html) | [Ability Scores](https://claude.ai/artifact/7yMJdHoN2zGcvSNkuWxhEn) | Variant C, which opens |
| Class step | [orc-336-class-step-prototype.html](prototypes/orc-336-class-step-prototype.html) | [Class Step](https://claude.ai/artifact/Vks5RhidhXGkAwNgTDvqE6) | Variant D, which opens, with "After a pick, the row stays open" |
| Race and Background | [orc-338-list-panel-prototype.html](prototypes/orc-338-list-panel-prototype.html) | [Race and Background List](https://claude.ai/artifact/Nffs7tRwhjH4Z9J3wQERBT) | Variant B, which opens |

The Artifacts need a claude.ai sign-in. The copies here do not.

Do not copy these parts of the prototypes:

* The stepper prototype is older than the Proficiencies step. It shows
  nine steps, and its summary card has fewer lines than
  [The summary card](#the-summary-card).
* The "Add a class" dialog of the Class step prototype shows the detail
  of a class in a panel beside the cards. See
  [A second class](#a-second-class).
* The rules data of each prototype is a small sample. The races and the
  backgrounds of "Vale of Ash" are invented.
* The prototypes draw the pixel icons from a copy of the data. Use
  `PixelIcon` of `packages/ui`.

# Terms

`GLOSSARY.md` at the repository root defines the terms of this document:
**Step**, **Step rail**, **Left mark**, **Summary card**, **Detail
panel**, **Class block** and **Choice row**. It also defines **Picker**,
**Token** and **Stuck note**.

In this document:

* A **selection** is one choice that the engine offers, with its options
  and its minimum and maximum number of picks.
* A **pick** is one option that the player took in a selection.
* The **main pick** of the Class, Background and Race steps is the
  class, the background or the race.
* A **modal** shows the detail of one option at the center of the page,
  over the page. A **dialog** holds controls: a list, the class cards or
  a question. The two are the ui `Dialog`.
* A **source** is the class, the background, the race or the feat that
  gives a selection.

# Scope

* This document is for a 2014 character, which `packages/engine` builds
  ([2014 engine spec](2014-engine.md)). [What a 2024 builder changes](#what-a-2024-builder-changes)
  lists the parts that a later 2024 builder replaces.
* The rules are in the engine. The builder shows what the engine offers
  and asks before a change removes picks.
* The route stays `/build/{id}`.
* The Customize dialog and the Custom Origin dialog of the
  [Homebrew forms spec](homebrew-forms.md#customize) do not change. Only
  the buttons that open them move.
* The Level up popup, which adds one level to a class, has its own spec:
  the [Level up spec](level-up.md). This document has only its button in
  the class block.

# General rules

The [Page rules](page-rules.md) give the rules that each page shares
(ORC-515). This section gives the detail for this page.

## No layout shift

A pick must not move the other parts of the page.[^orc-328]

* A mark, a count or a hint has a fixed place. The place is there before
  the mark shows.
* A list, a detail panel and the strip of the ability score control keep
  their size when their content changes.
* A dialog shows the detail of an option, the options of a long
  selection and each question. A dialog is over the page and takes no
  space in it.
* A text that comes and goes shows in the status toast of the
  [Sheet interactivity spec](sheet-interactivity.md#the-status-toast).
  The builder page gets the same toast.
* A control that cannot be used stays in its place, disabled.
* A part that the player opens can grow the page below the part. The
  open of a choice row and the "By level" hit points are such parts.
* The main pick of the Background and Race steps is the one exception.
  After the pick, a block takes the place of the list and the panel.

Each build ticket checks this with a test that measures the part before
and after the change.

## Marks, not sentences

The builder does not say in a sentence how many picks are left.[^orc-330]

* The "Still to do" list and the line "Every choice is made." go.
* A **left mark** is a yellow inline note that says what to do and how
  many: "Choose 2". Until ORC-572 it said "2 left", which a user who is
  new to the 5e rules could not read.[^orc-572] It shows on the step in
  the rail as the number only, and at the right of the heading of each
  selection.
* A selection with too many picks has a red mark, "Remove 1". The step
  in the rail shows the red mark too.
* A selection with no pick left shows a check icon and "Done".
* The three marks have the same fixed place at the right of the heading.
* A selection heading with a mark does not show the name of its step
  again. On the Class, Background and Race steps, the heading of the
  main selection shows only the mark. The name stays in the heading for a screen
  reader: "Race, Choose 1".[^orc-429]
* The rail counts each pick one time, on the step where the player
  makes the pick.

## Text

* An option shows only its name where the player picks it. The full
  text of an option is in a detail panel or in a dialog.[^orc-332]
* Do not add text that repeats what the page shows beside it.
* A heading names the source when two sections of a step have the same
  name: "Skills: Fighter", "Skills: Half-Elf".

## A change that removes picks

A change that removes picks asks first.[^orc-333] [^orc-335]

* The question is the ui `AlertDialog`. Its title names the change:
  "Replace Half-Elf with Dwarf?", "Lower Fighter to level 3?", "Remove
  Rogue?".
* The body is the line "This removes these picks:" and a list. Each row has the
  step or the level at the left, and the selection and the pick at the
  right: "Proficiencies", "Skills: Perception, Stealth".
* The buttons are Cancel and the action. The table below gives the
  action of each change.
* A change that removes no pick asks nothing.
* The engine removes those picks as a part of the change, and the
  question lists what it removed. The step that had a removed pick shows
  its new count.
* There is no undo and no toast for the change.

These changes ask:

| Change | Picks that go | Title | Action |
|---|---|---|---|
| A different class in the place of a class, at each level | Each pick of the class on each step | "Replace Fighter with Rogue?" | Replace |
| A lower level | The picks of the levels that go | "Lower Fighter to level 3?" | Remove |
| Remove a class | Each pick of the class on each step | "Remove Rogue?" | Remove |
| Remove or replace an option that has picks of its own, such as Book of Ancient Secrets with its rituals, or a feat with a skill (ORC-594) | The picks of the option, on each step | "Remove Book of Ancient Secrets?", "Replace Book of Ancient Secrets with Beast Speech?" | Remove, Replace |
| A different background or race | Each pick of the old one on each step | "Replace Half-Elf with Dwarf?" | Replace |
| A background or a race that gives a skill, a language or a tool that the player picked for a different source | Those picks | "Change to Acolyte?" | Change |
| A different starting equipment pick, or a click that removes the pick, when the item of the old pick has a change from the Inventory | The changes of the item | "Change Weapon to Warhammer?", "Remove Mace?" | Change, Remove |

When one change is in two rows, the dialog lists the picks of the two
rows, and the action is Replace.

The engine keeps some picks in a selection at the top of the
character, such as the languages at `languages` or the Expertise at
`skill-expertise`. The option that opens the selection, such as the
High Elf or the Rogue, does not hold these picks. One rule finds the
picks that the old option accounts for:[^orc-354]

* After the change, a selection keeps as many picks as its max. The last
  picks over the max go, but only as many as the change adds over the
  max. A pick of a language or a proficiency that the character also has
  as fixed goes before the others.
* A pick that the selection did not offer before the change, such as a
  spell of a pack that is off, stays.
* A selection that the change closes, because no source of it stays,
  loses each of its picks, also when it had more picks than its max
  before the change. The engine then does not give the selection, or
  gives it with a max of 0, as the selection at `feats`.[^orc-353]
* Thus a shared selection that gets smaller asks only about the picks
  that cannot stay. A High Elf acolyte with two of its three languages
  picked keeps the two when the subrace changes, and the question asks
  nothing.
* A new option that opens the same top-level selection keeps the picks
  of the old option, and the question does not list them. A High Elf
  that becomes a Human keeps its extra language: the Human gives one
  language pick too, so the selection has a max of 1 and 1 pick. The
  engine does not record the source of a pick, so the builder cannot
  tell the two picks apart. This is the accepted behaviour.[^orc-353]
* An Expertise row names the skills, such as "Expertise: Stealth,
  Perception", not the option "Two Skills". The row names the option
  only when no skill of the option is picked.

The row of a background or a race that gives what the player already
picked is the way out of the dead end of the research:[^orc-329]
a Cleric that has Insight and Religion, and then takes Acolyte. The
engine takes the new pick, and removes each pick that repeats a fixed
proficiency of the new option in the same change. The builder makes the
change on the side, and asks with the picks that went. A pick that
repeated a fixed proficiency before the change stays.

Scenarios of an option with its own picks:[^orc-594]

* **Given** Book of Ancient Secrets with two rituals, **when** the user
  clicks "Remove Book of Ancient Secrets", **then** the question lists the
  rituals, and Cancel keeps the invocation and the rituals.
* **When** the user removes an invocation with no picks of its own, **then**
  it goes with no question.
* **Given** a feat with a skill picked on the Proficiencies step, **when**
  the user clicks Remove on its block, **then** the question lists the
  skill.

## A pick that the character cannot take

* The builder reads the prerequisites of each option. An option that the
  character cannot take shows as not available, with the reason.[^orc-332]
* An option that gives only what the character already has shows as not
  available. The reason names the source: "From Acolyte".
* On an option card, the name is dimmed and the reason is small text
  below the name. In a list or a picker, the row has the lock icon, the
  name is dimmed and the reason is small text at the right. In a detail
  panel, the reason is beside the disabled Choose button: "Not
  available. It needs the class Paladin."
* A refusal of the engine that still occurs shows in the status toast,
  as an error: on a red note, with an X to dismiss it.[^orc-372] The
  refusals of a class level are errors too.
* The "Custom" option of the engine does not show. If an imported
  character has it, it shows, with its lists in pickers.

## A pick that is on its way

A pick must show in less than 100 ms on a desktop (ORC-369). Some picks
can take more time on a slow device, so the button of the pick shows
the pick at once.

* The button that the user clicked shows the pressed look and is
  `aria-busy` at once: an option card, a row of a list or a picker, the X
  of a token, or the Choose or Change button of a list that closes on
  the pick. The pressed look is the solid fill and a move of 1px down. It
  moves no other part of the page.
* While a pick from a picker list is on its way, the add button of the
  picker is busy too, so the busy look stays when the list closes first.
* The builder makes the pick after the next paint. The pick and the end
  of the busy state show in one render.
* A second click on the same option while its pick is on its way does
  nothing.
* The box of a spell in the "Add spells" popup is busy in the same way
  (ORC-376). A busy box has a solid fill in the muted ink, and the box
  in the spell view is busy with it. A box whose pick is on its way
  counts toward the maximum, so a fast click on one more box cannot go
  over it.
* The plus and the minus of an ability score increase are busy in the same
  way (ORC-615). A point that is on its way counts toward the maximum, so
  each other plus is disabled at once after the last point.
* A pick that asks first when it removes picks (the race, the subrace,
  the background, the subclass and a class choice of one pick) is busy
  too (ORC-376). The builder plans the change after the next paint. The
  button is busy until the question shows, or until the pick shows when
  there is no question. For the subclass, whose dialog closes on the
  pick, the Choose or Change button of the row is busy.
* The Replace button of the question has no busy look: the pick after
  it took 112 ms at most.
* A control with no busy look picks at once: the Alignment select. Its
  pick took 96 ms.
* The times of ORC-376, on a production build in Chromium on a desktop,
  from the click to the next paint: a spell box 192 ms to 408 ms on a
  caster of four classes; the plan of a race change 144 ms to 304 ms on
  a level 20 Fighter and on that caster; 64 ms to 88 ms for a pick of a
  new level 1 character. The spell box is faster since ORC-615
  ([Speed](level-up.md#speed) of the Level up popup).

Scenarios:

* **When** the user clicks the plus of Strength, **then** that plus is
  busy until the point shows in the box.
* **Given** one point left, **when** the user clicks a plus, **then** each
  other plus is disabled at once.

# The page

From the top, the builder page has the action row, the step rail, and
two columns: the open step at the left and the summary card at the
right.

* **Phone taps.** When the page is narrower than 720px, each button,
  select and combobox of the builder, of its dialogs and of the sheet
  panel is 40px tall or more, as the buttons of the action row are. The X of a row is 40px
  square. A checkbox keeps its 14px look and has a hit area 40px
  tall.[^orc-488]

## The action row

The action row stays as the [Theme spec](theme.md#action-row) gives it:
Back to List, the save status, Save and Done.

## The step rail

The step rail is a row across the top with one button for each
step.[^orc-330]

| # | Step | Holds |
|---|---|---|
| 1 | Name | The character name |
| 2 | Class | The classes, their levels, the choices of the levels, the hit points |
| 3 | Background | The background |
| 4 | Race | The race and its choices |
| 5 | Ability scores | The ability scores |
| 6 | Proficiencies | Skills, expertise, languages and tools from each source |
| 7 | Feats | The feats |
| 8 | Spells | The spell selections and the prepared spells |
| 9 | Equipment | The starting equipment and the inventory |
| 10 | Description | Alignment and the other description fields |

* Each button shows the number and the name of the step. The open step
  has a strong underline and `aria-current="step"`. The rail is a `<nav>`
  with a list.
* The stepper is free. Each step opens at any time, and no step is
  locked.
* A step with picks left shows its left mark after its name.
* A step with no selection for this character stays in the rail,
  dimmed. It opens, and it shows one line: "This character has no feat
  to pick." or "This character has no spell to pick."
* A dimmed step is a control, so its text keeps a contrast of 4.5 : 1:
  the muted color mixed 86 percent with the paper. Only the color
  changes, so the row does not move. Under the pointer, the step has
  the panel fill and the full muted color. The step number is 11px in the muted color, with no
  opacity.[^orc-488]
* Each step has the place of its mark, the width of a one-digit count,
  also with no mark. So a new mark does not move the other
  steps.[^orc-488]
* The Spells step is not such a step when a class of the character
  prepares spells. The step then has spells to prepare.
* A spell to prepare is a pick left. The mark of the Spells step, the
  name of its button and its button in the row of the last step count
  the picks left of the spell selections and the spells to prepare of
  each class with a known limit. A class over its limit adds to the red
  mark. A class with no known limit adds nothing.[^orc-504]
* The spells to prepare of a class are the smaller of two numbers: the
  limit minus the prepared spells, and the spells of the class that the
  user can change and has not prepared. A wizard with 1 spell in the
  spellbook and a limit of 3 has 1 to prepare. The heading mark of the
  Prepared spells section shows the same number.[^orc-504]
* The rail does not wrap. When it is wider than the page, it scrolls
  sideways, and the open step scrolls into view. The rail then has the
  scroll cue of the [Theme spec](theme.md#controls) ("Scroll cue") on
  each side that has more steps. The shade is under the text of the
  steps. When the ten steps fit, no shade shows.[^orc-504]
* The rail scrolls only sideways, never up and down. So in a browser
  that always shows scrollbars, it has no scrollbar when the ten steps
  fit, and only the one along its bottom when they do not. While
  each mark is a one-digit count, the ten steps fit a window 1280px
  wide, also when the page has a scrollbar of 15px. A wider mark, such
  as "Remove 1", can make the rail scroll.[^orc-595]
* The step title is an `<h2>` with "Step 4 of 10" at its right.
* Back and Next are below the step. Next names the step that follows:
  "Next: Background". The Name step has no Back. The Description step
  has "Go to the sheet" in the place of Next.
* Next skips a dimmed step and names the step after it: on Proficiencies
  of a character with no feat, "Next: Spells". The dimmed step stays in
  the rail and still opens from there. Back does not skip.[^orc-488]
* On the last step, a row of buttons above Back and "Go to the sheet"
  names each step that still has picks, with its mark: "Proficiencies
  2", "Equipment 7". A click opens that step. The name of a button has
  the mark in words, as the rail: "Equipment, choose 7". With no
  pick left, the row does not show.[^orc-488]
* Alignment is an optional field. It is not a pick left: it puts no
  mark on the Description step, and the step does not open first for
  it.[^orc-488]
* The step is the hash of the URL: the step name in lower case, with a
  hyphen for each space, for example `/build/{id}#ability-scores`. Each
  step change adds an entry to the browser history, so the Back and
  Forward buttons of the browser move between the steps. A reload opens
  the same step. The link of the Spells panel opens `#spells`. An old
  `?step=Spells` link still opens its step.[^orc-434]
* The step that opens when the URL has no step takes the place of that
  URL in the history, so Back does not come back to it.[^orc-434]
* Until ORC-434, step 5 was "Abilities".[^orc-434]

The step that opens:[^orc-333]

* A new character opens on Name.
* The Edit button of a sheet opens the first step with a left mark or a
  red mark. If no step has a mark, it opens Class.
* A spell to prepare does not count for the Edit button. So the Edit
  button does not open Spells because of the spells to
  prepare.[^orc-504]

Scenarios of the spells to prepare:[^orc-504]

* **Given** a Life cleric 9 with 8 of 12 spells prepared, **when** the
  builder shows, **then** the Prepared spells heading says "Choose 4" and
  the Spells button of the rail has the name "Spells, choose 4".
* **Given** the same cleric, **when** the user opens Description,
  **then** the row "Steps with picks left" has the button "Spells,
  choose 4".
* **Given** a wizard with 1 spell in the spellbook and a limit of 3,
  **when** the Spells step counts, **then** it has 1 pick left. **When**
  the wizard prepares the spell, **then** it has 0.
* **Given** a class 1 spell over its limit, **when** the Spells step
  counts, **then** it has 1 pick to remove.
* **Given** a class with no known limit, **when** the Spells step
  counts, **then** the class adds nothing.
* **Given** spells to prepare and no other pick left, **when** the user
  clicks Edit on the sheet, **then** the builder opens Class.

Scenarios of the scroll cue:[^orc-504]

* **Given** a page 390px wide, **when** the rail shows its first steps,
  **then** the shade is at the right side only.
* **When** the user scrolls the rail to the middle, **then** the shade
  is at both sides.
* **When** the user scrolls the rail to its end, **then** the shade is
  at the left side only.
* **Given** a page 1280px wide, **when** the ten steps fit, **then** no
  shade shows.

Scenarios of the scrollbar:[^orc-595]

* **Given** a browser that shows scrollbars and a page 1280px wide,
  **when** the ten steps fit, **then** the rail has no scrollbar.
* **Given** a page 390px wide, **when** the user scrolls the rail,
  **then** it moves sideways and not up or down.

## The summary card

A summary card takes the place of the sheet preview.[^orc-330] It is a
narrow column, 250px wide, at the right of the step. It stays in view
when the step scrolls.

The card has the same lines on each step:

| Line | Value |
|---|---|
| Name | The character name, large |
| Class | Each class with its level: "Fighter 3, Rogue 1" |
| Level | The character level |
| Background | The name |
| Race | The name, with the subrace |
| Hit points | The maximum |
| Armor Class | The value |
| Speed | The value |
| The six abilities | The total and the modifier of each, three in a row, under the 10.5px label of the ability[^orc-488] |

* A line with no value keeps its place and shows nothing at the right.
* When the character has no name, the Name line shows "Unnamed
  character", muted.
* When a value is too long for its line, the line cuts it with "…" and
  stays on one line. The `title` of the value has the full text.
* The Name line and the Class line have a fixed place of two lines. A
  long name, or the class line of a character with two classes, takes
  the two lines, and then cuts with "…". The class line names a pack
  class without its pack: "Fighter 2, Artificer (Alternate) 1".[^orc-488]
* When the character has no race, the Speed line is empty.
* When the character has no class, the Level line and the Hit points
  line are empty.
* The card has no control but the button below it.
* The button "Open the full sheet" is below the card. It opens the
  sheet in a panel at the right side, over the builder. The panel shows
  the sheet as the preview of today does: the play controls cannot
  change. The panel has a Close button, and Escape and a click outside
  close it.
* When the page is narrower than 860px, the card does not show. A Sheet
  button is between Back and Next, and it opens the same panel. Under
  720px the panel has the full width.[^orc-353]
* The bound comes from a measure. Beside the app rail and the card, the
  step is 522px narrower than the page. The controls of a step need
  323px: the ability score boxes are three in a row from that width. At
  860px the step is 338px wide. From 720px to 859px, with no card, the
  step is 476px to 615px wide.[^orc-353]

# The control for each kind of selection

One rule gives the control of a selection.[^orc-332]

| The selection | Control |
|---|---|
| The class | Class cards and a modal. See [The Class step](#the-class-step). |
| The background, the race | A list with a detail panel. See [The Background and Race steps](#the-background-and-race-steps). |
| The subclass | A dialog with a list and a detail panel |
| A choice of a class whose options have a text, such as Metamagic, Fighting Style or Pact Boon | The list with the texts. See [The text of each option](#the-text-of-each-option). |
| Eldritch Invocations | A button that opens the list with the texts in a dialog. See [Eldritch Invocations](#eldritch-invocations). |
| 6 options or fewer | Option cards |
| 7 options or more, more than one pick | The ui `Picker`, with the picks as tokens |
| 7 options or more, one pick | A Choose button that opens the ui `ListModal` with the mark "Choose". After the pick, the row shows the pick and a Change button. |
| A spell selection | Its picks by level and an "Add spells" button that opens a popup with the parts of the Spells panel. See [The Spells and Equipment steps](#the-spells-and-equipment-steps). |
| An inventory list | The Inventory part. See [The Inventory part](#the-inventory-part). |
| The prepared spells | As today |

* An option card shows only the name. It is a toggle, as today.
* In a selection of one pick, a click on another option card changes the
  pick. In a selection of more than one pick that has its maximum, each
  option card that is not picked is disabled, with the reason "Remove a
  choice first." below the name. A click on a picked card removes it,
  and enables the other cards again.[^orc-442]
* A picker and a list have a search field above 20 options, as in the
  homebrew forms.
* In a picker, the add button is right under the heading of the
  selection, and the tokens of the picks are under the button. The line
  of the tokens keeps the place of the most picks, so a pick does not
  move the page below.[^orc-371]
* A picker whose selection has its maximum takes no more picks. Its add
  button is disabled but keeps the focus, and it shows "Remove a choice
  first." in place of the count, also as its description and tooltip.
  In its list, each option that is not picked is locked with the same
  reason, as the boxes of the "Add spells" popup. The tokens keep their
  X, and a remove enables the button again.[^orc-370]
* The pick that gives a picker its maximum closes the list. The focus
  goes back to the add button.[^orc-429]
* The selections that a pick opens are flat sections below the main
  pick. Each has its own heading and its own mark. Do not nest a block
  in a block, and do not use a rule at the left.
* A selection keeps its control when the number of its options changes
  while the step is open.

## The text of each option

A new player does not know the options by name, so a choice of a class
shows the text of each option where the player picks it.[^orc-594] The
control is that of the
[Level up popup](level-up.md#class-choices), and the two share its code.

* The control is the list with a detail panel: the names at the left,
  the text of the current one at the right, and "Choose Careful Spell"
  under the text. The list shows its pick, or its first option, when the
  row opens. The focus stays where it is.
* In a choice of more than one pick, a picked option has "Remove Careful
  Spell" in the place of Choose. At the maximum, each other option is
  locked with the reason "Remove a choice first.". In a choice of one
  pick, the picked option has the text "Chosen", and Choose on another
  option changes the pick. When an imported character has too many picks
  in such a choice, each picked option has the Remove button.
* Where a text comes from is in
  [The text of an option](level-up.md#the-text-of-an-option). An option of
  a homebrew pack shows the text of its record.
* A choice in which no option has a text, such as a favored enemy, a
  favored terrain or a dragon ancestor, keeps the control of the table
  above. The row "Ability Score Improvement or Feat" keeps its two cards.
* On a part narrower than 560px, a click on a name opens the text in a
  modal, with Choose in it.

Scenarios:

* **Given** a sorcerer 3, **when** the Class step opens, **then** the row
  Metamagic shows the eight names and the text of Careful Spell.
* **When** the user clicks Quickened Spell, **then** its text shows beside
  the list.
* **Given** two Metamagic options picked, **when** the user clicks another
  one, **then** its text shows with the reason "Remove a choice first."
* **Given** a homebrew subclass with a choice, **when** the user clicks an
  option of that choice, **then** the text from the pack shows.
* **Given** an imported fighter 1 with two fighting styles, **when** the
  user opens one of them, **then** it has a Remove button.
* **Given** a Draconic Bloodline, **when** the Class step opens, **then**
  the dragon ancestors keep their Choose button.

# The Name step

The Name step has one field, the character name.[^orc-333]

* The field is a ui `TextInput` with the label "Character name".
* For a new character, the field has the focus. Enter goes to the Class
  step.
* The name is optional. An empty name has no mark.
* The Description step has no name field.

# The Class step

The player picks the class, sets the level, and makes the choices of
the levels.[^orc-335] [^orc-336] All of the Class step of today is
replaced.

## A character with no class

A new character has no class.[^orc-333] The standard scores stay. It has
no class equipment.

* The Class step shows the left mark "Choose 1" and the class cards.
* The sheet, the summary card and the full sheet panel must show a
  character with no class. The class line is empty, the level is empty,
  and the hit points are empty.
* On the sheet, the Hit points box and the Hit dice box of a character
  with no class show no number and open no popup.
* The engine accepts a character with no class.[^orc-329]

## The class cards

* The cards use the full width of the step: 6 in a row, and 3 in a row
  when the part is narrower than 560px.
* A card shows the class icon at 32px and the name. The
  [Theme spec](theme.md#controls) has the icon of each SRD class. A class
  with no icon, for example a homebrew class, shows the name only, at
  the same card size.
* A click on a card opens the class in a modal at the center of the
  page. A click does not pick the class.
* The modal shows the description, the hit die, the saving throws, the
  armor and weapons, the number of skill picks, the subclass with its
  level, and the features table. The table has the column headings
  "Level" and "Features".
* The modal has the button "Choose {class}" with the check icon. It
  makes the pick and closes the modal.
* The content of the modal scrolls. The button is in a row at the bottom
  of the modal that does not scroll, so it stays in view. On a page wider
  than 600px the modal has the height of the window from the open, so
  the features table, which shows a moment later, does not move the
  button.[^orc-488] The modals of
  Change and "Add a class" have the same row.[^orc-367]
* The width of the part counts, not the width of the page, as for the
  list with a detail panel. Each card has the same size, also a card with
  no icon.[^orc-349]
* The name of a pack class has its pack at the end: "Rune Knight
  (Class Pack)". The card shows the name without the pack, and the pack
  as small text under it. A long name makes its card higher, and all the
  cards of its row get that height. No text goes out of a card.[^orc-429]
* The pack shows once, as small text under the name, also in the block
  and in the modal. The block shows the name without the pack on more
  lines, not cut. The modal title is the name without the pack, and the
  line "From {pack}" is under it. The buttons name the class without the
  pack: "Choose Rune Knight", "Add Artificer (Alternate)".[^orc-488]
* The facts and the features table come from the record of the class in
  the engine. The same rules thus give the text of an SRD class and of a
  pack class. The table shows the choices and the features of each level,
  "Spellcasting" or "Pact Magic" at the first level with spell slots, and
  "Extra Attack" when the number of attacks goes up. It does not show
  the spells known of each level. The table shows with the
  facts.[^orc-349]
* The description of a pack class is the description of its record. The
  engine has no description of an SRD class, so the app has one sentence
  for each.[^orc-349]
* The facts are "Hit die", "Saving throws", "Armor, weapons", "Skills"
  and "Subclass". Skills gives the number and the options: "Two of
  Athletics, History", or "Three of your choice" when the class has all
  the skills.[^orc-349]

## The class block

After the pick, each class is a **class block**.

* The header has the icon, the name, the level control, and the ghost
  buttons Level up, About and Change.
* Level up opens the Level up popup with this class picked. The
  [Level up spec](level-up.md#in-the-builder) gives the button and the
  popup.[^orc-585] The plus button of the level control does not open it:
  it raises the class at once, and the new choices wait on their steps.
* About opens the modal of the class, with no Choose button.
* Change opens the class cards in a dialog. A click on a card opens the
  modal of that class, with the button "Change to {class}". The new
  class starts at level 1. See
  [A change that removes picks](#a-change-that-removes-picks).
* The level control is a minus button, a number field and a plus
  button. The field takes 1 to 20. The buttons have an `aria-label`.
* The body has three sections, in this order: Choices, Hit points,
  "You gain these choices in other steps".
* The dialog of Change does not show the classes of the character. After
  a change, the focus goes to the Change button of the block. After
  Cancel of the question, the focus goes to the Change button of the old
  class.[^orc-349]
* A typed level counts at Enter and when the field loses the focus.
  After Enter the focus stays in the field. Up and Down in the field are
  the plus and the minus button. A number below 1 or above 20 changes
  nothing, and the status toast says "A class level is from 1 to 20."
  A higher level that the engine refuses shows its reason in the status
  toast.[^orc-349]
* Up and Down set the level from the level of the class. A typed level
  that did not count yet does not count after Up or Down, and the field
  shows the new level.[^orc-350]
* After a lower level makes the class level 1, the focus goes to the
  level field, because the minus button is then disabled. After Remove of
  a class, the focus goes to the Change button of the next block, or of
  the block before it for the last block. After Cancel of the question,
  the focus goes back to the button that asked.[^orc-350]
* The header does not move when the level or the class changes. On a
  narrow part, the level control, Level up, About and Change go below
  the name, on a phone in two rows.[^orc-349] With two or more classes, the
  header has more buttons, and they can go below the name on a wide page
  too.[^orc-585]
* The buttons of the header have the height of the level buttons,
  34px. Level up is beside the level control. About and Change are one group. Remove and the button that
  closes the block are a second group, apart from Change.[^orc-488]
* A class of a pack that is not loaded has no block, and the step does
  not count it as one of its classes: with one other class, that block
  has no Remove. Its levels do not count for the character level, so
  they do not count for the limit of 20. Its choices stay stored, and
  its block comes back when the pack is loaded. With no other class, the
  step shows only "Add a class".[^orc-613]

## Choices

* Each choice of the class is a **choice row**. The rows are in groups
  by level, with "Level 3" at the left of the group. Only a level with a
  choice shows. On a part narrower than 480px, "Level 3" is above the
  rows of its group, so the rows have the full width.[^orc-488]
* A row shows the name of the choice at the left. At the right it shows
  the pick, or the left mark.
* A click on the head of a row opens or closes the row. A row with
  picks left is open when the step opens. A row with its picks made is
  closed when the step opens.
* A row stays open after a pick, until the player closes it.[^orc-336]
  The subclass row is the exception: it closes on the pick in its
  dialog, because its head shows the pick. The head then has the
  focus.[^orc-488]
* An open row shows the control of
  [The control for each kind of selection](#the-control-for-each-kind-of-selection):
  for a choice whose options have a text, the list with
  [the text of each option](#the-text-of-each-option).[^orc-594]
* The subclass row has a Choose button. It opens a dialog with the
  names in a list at the left and the detail of the selected subclass at
  the right, with the button "Choose {subclass}".
* The features with no choice are not in the rows. They are in the modal
  of the class.
* A class with no choice at its levels shows one row with the text "No
  choice at this level."
* The choices of the class itself, such as the Fighting Style of a
  fighter, are at level 1. The choices that a pick in a row opens on this
  step, such as the Dragon Ancestor of a Draconic Bloodline, are rows
  after that row, at its level. A choice that two sources share, such as
  the Fighting Style of a fighter and of a Champion, is one row, at the
  first place where it shows. The hit points of a level are not a choice
  row.[^orc-350]
* The head of a row is a heading with one button in it, with
  `aria-expanded`. The focus stays on the head when the row opens or
  closes. The head shows the names of the picks only when the row has no
  pick to make or to remove; else it shows the left mark. At the right of
  the head, a small "▴" or "▾" in muted text shows if the row is open.
  It is a text, not an icon. When the part is narrower than 480px, the
  pick or the mark is on a second line of the head, at the right, and
  that line has a fixed height.[^orc-350]
* A row gets its open or closed state when it first shows: at the open
  of the step, and also when a pick or a new level adds a row while the
  step is open. After that, only a click on its head changes it.[^orc-350]
* A pick in a choice of one pick of a class, such as the subclass or
  "Ability Score Improvement or Feat", asks first when it removes picks.
  See [A change that removes picks](#a-change-that-removes-picks).[^orc-350]
* The subclass dialog shows the pick, or else the first subclass, when it
  opens. The detail of a subclass is its description, a features
  table with the column headings "Level" and "Features", and below the
  table each feature with its level and its full text.[^orc-594] The
  table of an SRD subclass has the feature names of the SRD text. The
  table of a pack subclass has the features and the choices of the
  subclass at each level, from its record. The description of a pack subclass is the description
  of its record. The engine has no description of an SRD subclass, so the
  app has one sentence for each. The panel of the picked subclass shows
  "The subclass of this character". After "Choose {subclass}", the focus
  goes to the Change button of the row.[^orc-350]
* The subclass dialog uses the list with a detail panel. When the dialog
  is narrower than 560px, the list fills the dialog, and a click on a name
  opens the detail in a modal over it, with "Choose {subclass}".[^orc-350]

Scenarios of the subclass dialog:[^orc-594]

* **When** the user opens the Martial Archetype of a fighter 3, **then**
  the features table is at the top, and below it "Improved Critical" shows
  with "Level 3" and its full text.
* **Given** a homebrew subclass, **when** the user clicks its name, **then**
  the text of each of its features shows from the pack.

**Ability Score Improvement or Feat.** The row has two option cards,
"Ability Score Improvement" and "Feat". After the pick, the row shows
one line with a button to the step that has the pick: "Place 2 points on
the Ability scores step" or "Pick the feat on the Feats step". The line shows
the left mark of that pick, or the pick. The points are placed in the
boxes of [The Ability scores step](#the-ability-scores-step). The feat is picked
on [The Feats step](#the-feats-step).

* The line is one button. The place of the line, of a fixed height, is
  there before the pick, so that the pick does not move the rows below.
  A long text wraps to two lines in that place.[^orc-350]
* The pick of the points is the points that the player placed: "+1
  Strength, +1 Dexterity". The engine has one selection for the feats of
  all sources, so the line of a feat shows the picks and the left mark of
  that one selection.[^orc-350] When that selection has more than one pick
  in all, the line says "Pick the feats on the Feats step".[^orc-351]

## Hit points

Each class block has one Hit points section.

* A segmented toggle sets the method for all levels of the class:
  Average (the default) or By level.
* At the right, the label "Total" and the hit points of the class. The
  hit die is a separate text: "Hit die d10, and +1 from Constitution at
  each level".
* By level shows one number field for each level, with a roll button
  with the dice icon, and a "Roll all" button. Level 1 of the first
  class is the maximum of the die, and it cannot change.
* The method is not stored. The engine keeps the hit points of each
  level: the average, a roll or a typed number. The method of a class is
  Average when each level that can change has the average, and else By
  level. Average writes the average at each level. By level starts each
  field at the average, and the total does not change.[^orc-351]
* While the step is open, the block keeps the By level numbers of the
  class from before a change to Average. A change back to By level puts
  back each rolled or typed number. A level that is new since then
  starts at the average.[^orc-351]
* A new class and a new level of a class with the method Average get the
  average. A new level of a class with the method By level has an empty
  field. A level with no hit points, also of an imported character,
  shows an empty field, and the class is By level.[^orc-351]
* The left mark at the right of the title "Hit points" counts the
  levels with no hit points. It shows with By level, or when a level has
  no hit points.[^orc-351]
* A typed number counts when it is from 1 to the die. Another number
  changes nothing. Level 1 of the first class shows "max die" in the place
  of the roll button.[^orc-351]
* The total of a class is the hit points of its levels, and at each
  level the Constitution modifier and the other bonuses of each level,
  such as the feat Tough. A bonus that is not for each level is in the
  total of the first class. The totals of the classes add up to the hit
  points of the sheet. With a bonus of each level other than
  Constitution, the text is "Hit die d10, +1 from Constitution and +1
  from other bonuses at each level".[^orc-351]
* The fields of By level show below the toggle, and the toggle can grow
  the page below the section. A roll or a typed number moves nothing: the
  total keeps its place at the right.[^orc-351]

## You gain these choices in other steps

Each class block has a list "You gain these choices in other steps".
Until ORC-368 its heading was "Picked on other steps", and until
ORC-433 it was "Also choose".[^orc-368] [^orc-433]

* The list has one line for each kind that the class gives: Skills,
  Expertise, Tools, Cantrip, Spells, Starting equipment. A class that
  picks cantrips, such as the Wizard, has a Cantrip line and a Spells
  line, as a race with a cantrip has a Cantrip line.[^orc-351]
* A line shows the kind, then the picks made so far, then the name of
  the step. A line has no left mark, and it does not open its step: it
  is text. In a user test, users clicked the lines and left the
  step-by-step flow. The step rail shows the picks left on each
  step.[^orc-433]
* The Class step shows that the class gives Expertise. The pick is on
  the Proficiencies step.[^orc-333]
* A class that gives no pick on another step shows the line "This class
  gives no pick on another step."
* The lines of a block are the selections under its class. The points
  or the feat of an "Ability Score Improvement or Feat" row are not a
  line: the row has its own line to that step. A spell shows its name
  without its level.[^orc-351]

## A second class

* "Add a class" is a full-width dashed button below the class blocks,
  with the plus icon.
* It opens the class cards in a dialog. The cards do not show a class
  that the character has.
* A class that the character cannot take is dimmed and shows what it
  needs below its name: "Needs Str 13".
* A click on a card opens the modal of the class, with the button "Add
  {class}". This is the same modal as for the first class. The dialog
  has no panel beside the cards.
* With two or more classes, the header of each block also has Remove
  and a button that closes or opens the block. A closed block shows its
  left mark in its header.
* What a class needs is the prerequisite of the engine, with the short
  names of the abilities and with no "or higher": "Needs Wis 13 and Dex
  13". The modal of the class shows "Not available. It needs Wis 13 and
  Dex 13." beside the disabled button "Add {class}".[^orc-351]
* A class with two prerequisites joins them with "and": "Needs Str 13
  and Dex 13". A prerequisite that does not start with "Requires" shows
  its own text after them, on the card and in the modal.[^orc-351]
* A new class starts at level 1, with the method Average. After "Add
  {class}", the focus goes to the Change button of its block.[^orc-351]
* At character level 20, and when the character has each class, "Add a
  class" is disabled. The engine checks only the level of each class,
  not the character level. So the builder refuses a level that makes
  the character level more than 20: at character level 20 the plus
  button of each block is disabled, and the Up key or a typed level
  shows "A character has 20 levels at most." in the status toast and
  changes nothing. A lower level is always possible.[^orc-351]
* The button that closes or opens a block shows "▴" or "▾". It has
  `aria-expanded` and the name "Close Fighter" or "Open Fighter". Each
  block keeps its state while the step is open. With one class, the
  block is open. The left mark of a closed block counts the picks left
  in its Choices and its hit points, or shows "Done".[^orc-351]
* Remove asks first when it removes picks. See
  [A change that removes picks](#a-change-that-removes-picks). When the
  first class goes, the engine makes the next class the first class, at
  level 1: the question lists the picks of its levels that go, with the
  name of the class before the level: "Wizard level 2". Its level 1 then
  has the maximum of the die.[^orc-351]

# The Background and Race steps

The main pick of each step is a list with a detail panel.[^orc-332]
[^orc-338]

## The list and the panel

* The list is at the left, 250px wide. The **detail panel** is at the
  right. The two have the same fixed height, 440px.
* The list shows the names in the order of the alphabet. An option from
  a content pack shows the name of the pack as small text under the
  name. The name has the full width of the row.[^orc-429]
* A list of more than 20 options has a search field at its top. The
  placeholder gives the count: "Search 42 backgrounds". A search with no
  result shows one line in the list.
* A click on a name shows the option in the panel. It does not pick the
  option. The row has `aria-current`.
* The panel shows the name, the pack, the description, the facts in a
  definition list, and the traits or the feature. For a race, the facts
  are the ability scores, the size and speed, and the languages. For a
  background, the facts are the skills, the languages or tools, and the
  equipment. The content of the panel scrolls. The row of the button
  stays at the bottom.
* The button "Choose {name}", with the check icon, makes the pick.
* When it opens with no pick, the panel shows the first option of the
  list. The focus does not move to its row. "Choose {name}" is still a
  click. The row that the panel shows has a tint and an ink bar, not the
  ink fill, so it does not look picked.[^orc-488]
* A race with one subrace has no Subrace choice. The panel shows the
  subrace as one of the facts. A race with more than one subrace gets a
  Subrace row in Choices.
* The panel of a race with more than one subrace has the table
  "Subraces" after the facts, so the player sees the subraces before the
  pick. The columns are Subrace, Ability scores and Traits. Traits has
  the names of the traits, "Hit Points" for hit points that no trait
  names, and "Spells: …" for the spells that no trait names. The rows are
  in the order of the names, as the cards of the Subrace row. A column
  that no row has a value for does not show.[^orc-435]
* After the pick of a subrace, the full text of the subrace shows below
  the cards of the Subrace row: its ability scores, speed and darkvision
  as facts, then its traits with their text. The cards show only the
  names.[^orc-435]
* The list and the panel are side by side only when the part is 560px
  wide or more. A narrower part is narrow, as in
  [A narrow page](#a-narrow-page). The width of the part counts, not the
  width of the page: on a page from 860px to about 1080px, the summary
  card takes space, and the step is narrower than 560px.[^orc-347]
  [^orc-353]
* The facts of a background are Skills, Languages, Tools and Equipment,
  each only when the background gives it. A choice of the player shows
  as "Two of your choice".[^orc-347]
* A row of an option that is not available has the lock icon and a
  dimmed name. The pack stays under the name. The reason is the
  description of the row, and the panel shows it beside the disabled
  Choose button. A click on the row shows the option in the
  panel.[^orc-347]
* Above the list, the heading of the selection has the left mark:
  "Background" and "Choose 1".[^orc-347]
* The facts of a race are Ability scores, "Size, speed", Languages,
  Skills, Tools, Weapons, Cantrip, Spells and Subrace, each only when the
  race gives it. Cantrip is a cantrip choice, such as that of the High
  Elf, and Spells is another spell choice.[^orc-355] A
  choice of the player shows after the fixed part: "Charisma +2; +1 to
  two of your choice". When one ability can take +2, it names each
  split: "+2 and +1, or three +1, of your choice". Above +2, it is "5
  points of your choice, up to +3 on one ability".[^orc-623] The
  ability scores show the largest first.
  Darkvision is the first trait.[^orc-348] [^orc-355]
* The pick of a race with one subrace also picks the subrace. The engine's
  Custom subrace does not count. The Subrace fact shows the name of the
  subrace with its ability scores: "Hill Dwarf: Wisdom +1". The choices,
  the proficiencies and the traits of the subrace are those of the race
  in the panel: the traits of the subrace follow those of the race. A
  character that has the race and not its one subrace, such as a
  character from before this rule, keeps the Subrace row in Choices until
  the player picks the subrace.[^orc-348] [^orc-355]
* The panel shows the record of the engine, for an SRD race and for a
  pack race. The one subrace of a race counts with the race.[^orc-355]
  * The description and the traits of an SRD race have the SRD text, in
    full sentences: "You have advantage on saving throws against being
    charmed, and magic can't put you to sleep." So do the traits of its
    one subrace and the Darkvision trait. A pack race has the text of its
    record.[^orc-503]
  * A breath weapon has our own text. For the Dragonborn, the text names
    the choice that gives the area, because the SRD text needs the table
    of the Draconic Ancestry: "Your Draconic Ancestry gives the area, the
    saving throw and the damage type." The text ends with the use: "The
    Breath Weapon takes an action. You can use it again after a short or
    long rest."
  * "Damage Resistance" shows for a choice of the race whose each option
    gives a damage resistance, such as the Draconic Ancestry, and for a
    damage type that no trait names. A trait names the resistance when
    its text has the damage type and "resist".
  * "Hit Points" shows for the hit points for each level of a pack race,
    when no trait says "hit point maximum".
  * A spell that comes after level 1 adds its level to the trait that
    names it, unless the text says the level: "You get Entangle at level
    3." A spell that no trait names goes in a "Spells" trait. A trait
    names a spell when its text has the spell name as a whole word, in
    any case.
  * The skills, the tools and the weapons are facts.

## After the pick

After the pick, the list and the panel close. A block takes their place,
with the look of the class block.

* The header has the name, with the pack as small text, the left mark
  of the step, and the ghost buttons About, Customize and Change.
* A race with one subrace has the name of the subrace as small text on a
  line under the race name, because Choices has no Subrace row for
  it.[^orc-488]
* About opens the content of the detail panel in a modal.
* Customize opens the Customize dialog. The button text follows the
  [Homebrew forms spec](homebrew-forms.md#customize): Customize, Edit
  custom, or Edit custom origin. The line under the option cards of
  today goes.
* Change opens the list and the panel again, in the place of the block.
  The picked option has a check icon in the list and is bold. A Cancel
  button puts the block back.
* The body has the section Choices, when the option has a choice on
  this step, and the section "You gain these choices in other steps".
* Choices has one part for each selection, for example Subrace or
  Draconic Ancestry, with the control of
  [The control for each kind of selection](#the-control-for-each-kind-of-selection).
* "You gain these choices in other steps" has one line for each kind:
  Ability scores to Ability scores, Skills, Languages and Tools to
  Proficiencies, Cantrip to Spells, Feat to Feats, Starting equipment to
  Equipment. An option that
  gives no pick on another step shows one line that says so.
* A line shows the picks made so far and the name of the step, as on
  the class block. It has no left mark and is not a link.[^orc-433]
  The Languages selection that a race and a background share is one
  selection, so its line shows the picks of all its sources. Other
  kinds of line are Expertise and Other proficiencies to Proficiencies,
  and Spells to Spells.[^orc-347]
* In the list that Change opens, the heading is "Background: Acolyte",
  with the left mark of the step and Cancel. The picked option has the
  focus. Its panel has the check icon and "The background of this
  character" in the place of the Choose button. After Cancel, the focus
  goes to the Change button.[^orc-347]
* The name in the header of the block is an `<h3>`. The titles Choices
  and "You gain these choices in other steps" are `<h4>`. The modal of
  About has a Close button and no Choose button.[^orc-347]

## Custom Origin

* "Custom Origin" is a fixed last row of the Race list, with the plus
  icon. It does not scroll with the list.
* The text of its panel is one line: "A custom origin is not saved to
  your homebrew content." The button "Start a custom origin" opens the
  Custom Origin dialog, whose note says what a custom origin
  is.[^orc-348]
* The Background list has no such row.
* The panel of the row has the name "Custom Origin" as its heading. The
  row has the `plus` icon of theme.md because it makes a new record. The
  button "Start a custom origin" has no icon, as in the prototype. After
  the save, the block shows "{Race} (Custom Origin)" with the button
  "Edit custom origin", and the focus goes to that button.[^orc-348]

## The size for the capacity

The race step has one more field after the pick: "Size you count as
for carrying capacity" (the owner's text, 2026-12-21), a select of the six SRD sizes (ORC-528, ORC-531). It starts at the size
of the race, and the record keeps a change. A race with a trait such as
Powerful Build: the user sets it one step larger. The field is under the
pick block, with the label style of each other builder field. See
[Inventory § The size for the capacity](inventory.md#the-size-for-the-capacity).

## A narrow page

When the part of the step is narrower than 560px, the list has the full
width and a height of 400px. A tap on a name opens the detail in a modal,
with the Choose button. The modal closes when the pick is made, and the
focus goes where it goes on a wide page. See
[The list and the panel](#the-list-and-the-panel).

The page of the builder is narrow below 860px.[^orc-353]

* The summary card does not show, and the Sheet button between Back and
  Next opens the full sheet panel. See [The summary card](#the-summary-card).
* So the step keeps the width that its controls need. From 720px to
  859px, the app rail is at the left, and the step is 476px to 615px
  wide. At 680px and below, the app rail is a strip at the top.
* At 390px each step fits in the page: no control goes past the step, the
  rail scrolls sideways, the ability score boxes and the class cards are
  three in a row, and each modal and dialog fits in the window.

The page is a phone page below 720px.[^orc-508]

* Back, Sheet and Next are a bar fixed at the foot of the window, on the
  paper color with a rule above it. The bar is above the safe area of the
  phone, and its sides keep out of the safe areas at the left and the
  right. Its buttons are taps of 40px, in one row, and their labels stay
  on one line, so the bar is always 57px tall.
* After the step, a place of the bar's height keeps the last part of the
  step above the bar.
* The summary line has the parts that have a value: a character with no
  class has "No class", and with no race it has no speed.
* A summary line of 36px stays at the top of the window, under the rail:
  the class line, "HP", "AC" and the speed, with "·" between them. It
  replaces the summary card, which shows from 860px. From 720px to 859px
  the line also shows, and Back and Next are at the end of the step, as
  on a wide page.

# The Ability scores step

The ability score control is six boxes, one for each ability.[^orc-331]
They are six in a row on a wide control, and three in a row on a
narrower one. The last bullet of the list below gives the widths.

* The four methods are a segmented toggle above the boxes: Standard
  Scores, Standard Roll, Point Buy, Manual Entry.
* Under the toggle, a strip of fixed height holds the points that are
  left with a meter (Point Buy), a hint and the Re-roll button (Standard
  Roll), or a hint (the two others). The text of each method but Manual
  Entry first says what the method is: "Six set scores: 15, 14, 13, 12,
  10 and 8.", "Each score is 4d6 without the lowest die." and "Each
  score from 8 to 15 costs points."[^orc-488]
* With Standard Scores and Standard Roll, the strip also has the button
  "Arrange for {class}" before Re-roll. It puts the set in a good order
  for the first class of the character: the highest score to the key
  ability, the next to the second ability of the class, and so
  on.[^orc-505] Point Buy and Manual Entry have no such button.
  * Each SRD class has its order. The key ability is first.
    Constitution is second, except for a Bard (Dexterity), a Monk and a
    Ranger (Wisdom) and a Paladin (Charisma). Then Dexterity, or
    Strength for a Cleric, for heavy armor. For example, a Cleric gets Wisdom 15, Constitution 14,
    Strength 13, Dexterity 12, Charisma 10 and Intelligence 8.
  * A pack class has its spellcasting ability first, from its record
    when it casts from a later level. With no spellcasting, its first
    saving throw that is not Constitution is first. Then come
    Constitution, Dexterity, its other saving throws, and the rest from
    Strength to Charisma. The saving throws come from the record of the
    class, not from the sheet, which also has those of a race or a
    feat.
  * The button is disabled when the scores are in that order. The name
    of a long pack class is cut with "…" in the button. A screen reader
    hears the new scores: "Arranged for Cleric: Wisdom 15, Constitution
    14, …".
  * The strip has one height for each method, so the boxes do not move.
    On a control narrower than 600px, it has two lines of text over a
    row of buttons, 96px in all. The row stays empty for Point Buy and
    Manual Entry. From 600px, the text and the buttons are on one line,
    48px tall.
* Each box reads from the top:
  1. The ability name, 13.5px, weight 600, in the ink color.
  2. The base score.
  3. The increases from other sources, as source tags (see the
     [Theme spec](theme.md)): "+2 Race", "+1 Subrace", "+2 Improvement".
     The box of the key ability of the first class has the tag "Main
     ability" first (ORC-573), with an ink border, in one of the two places of
     the tag area. The key ability of an SRD class is the first ability
     of its order for the "Arrange for {class}" button: its
     spellcasting ability, or Strength for a Barbarian, a Fighter or a
     Paladin, Dexterity for a Monk, a Ranger or a Rogue.[^orc-505] The
     key ability of a pack class is its spellcasting ability. A pack
     class with no spellcasting ability has no tag. The `title`
     of the tag area and the text for a screen reader say "Cleric: main
     ability".[^orc-488]
  4. The total and the modifier, large, on a shaded band at the bottom.
* The boxes do not move and do not change their size when the method or
  a score changes.
* The tag area of a box holds two source tags. With more sources, the
  second tag is the sum of the others, "+3 more". The full list is in
  the box for a screen reader.[^orc-345]
* The boxes are six in a row only when the control is 728px wide or
  more. Then each box has space for the point-buy buttons and for a
  "+2 Improvement" tag. So on a page narrower than about 1250px, where
  the summary card takes space, they are three in a row too.[^orc-345]
* The boxes are three in a row only when the control is 323px wide or
  more, so that each box has space for the point-buy buttons. A
  narrower control has two boxes in a row, and under 212px one box in a
  row. The points from other sources use the same widths. The summary
  card shows only on a page 860px wide or more, so the control is 323px
  wide or more on each page from 390px.[^orc-345] [^orc-353]

The base score for each method:

| Method | Control |
|---|---|
| Standard Scores, Standard Roll | A chip with a drag handle at its left. The player drags it to a different box, and the two scores swap. A click on one chip and then on a second chip does the same, for a phone and for the keyboard. The chip that the player picked up is yellow. |
| Point Buy | A minus button and a plus button around the score, with the cost of the next point below: "next: 2 pt". The limits are as today. |
| Manual Entry | A number field |

**Points from other sources.** A choice of ability score increases, for
example the two +1 of a Half-Elf or an Ability Score Improvement of a
class level, is placed on this step. Each such choice is a section below
the boxes, with the source in its heading and the left mark. The player
places a point with plus and minus buttons in the section. The point
then shows as a token in the box.
The heading of such a section is "Ability Score Improvement: Fighter 4"
for a class level, and "Ability Score Increase: Half-Elf" for a race, a
subrace or a feat.[^orc-345]

# The Proficiencies step

The Proficiencies step holds each pick of a skill, a language or a
tool.[^orc-332] [^orc-333] The Class, Background and Race steps do not
show these selections. They show a line in
"You gain these choices in other steps".

* The step has three groups, each with a heading: Skills, Languages,
  Tools. A fourth group, "Other proficiencies", after Tools, shows only
  for a selection that gives no skill, language or tool, such as the
  armor and weapon selections of the "Custom" options. A selection that
  gives tools and languages, such as "Tool / Language Proficiencies" of
  the "Custom" background, is in Tools. A group with no selection for
  this character does not show.[^orc-346]
* A group has one section for each source, with the source in the
  heading and the left mark: "Skills: Fighter", "Languages: Acolyte".
  The sections are in the order of the steps: class, background, race,
  feat.
* Expertise is a section of the Skills group, after the skill sections:
  "Expertise: Rogue". It offers the skills in which the character is
  proficient.
* A section uses the control of
  [The control for each kind of selection](#the-control-for-each-kind-of-selection).
* Under the heading of a group, one line shows what the character has
  from fixed sources, with the source: "Insight (Acolyte)". It has the
  label "Already has". Each entry is a Source tag, with the look that
  the [Theme spec](theme.md#controls) gives ("Source tag"): no X and no
  action. It does not look like a Token.[^orc-504]
* A skill, a language or a tool that the character has from a different
  source shows as not available, with the source as the reason.
* The engine merges the Languages selections of the race and the
  background into one selection. The step shows one section for the
  merged selection, with each source in the heading: "Languages:
  Acolyte, Half-Elf".
* Each section names its source, also when no other section has its
  name. Two classes are in the order of the character, and the sections
  of one class are in the order of the levels. An Expertise section of a
  class level has the level: "Expertise: Rogue 6".[^orc-346]
* A section that a pick opens is after the section of the pick. Its
  heading has its own name, then the source: the "Two Skills" of
  "Expertise: Rogue" opens "Skill Expertise: Rogue".[^orc-366]
* The group heading is an `<h3>`, and the section headings are
  `<h4>`.[^orc-346]
* The Source tags of "Already has" are in the order of the names. The
  engine gives no source for a language, and for some fixed skills and
  tools. Then the source is the race, the background or the class
  without which the character does not have the item. A Source tag with
  no source found shows the name only. An item that the character
  picked shows only when a fixed source gives it too, for example the
  Perception of a rogue who picked it and then became an elf.[^orc-346]
  [^orc-504]

Scenarios of "Already has":[^orc-504]

* **Given** a half-elf acolyte, **when** the step opens, **then** the
  Skills group shows "Already has" with the Source tags "Insight
  (Acolyte)" and "Religion (Acolyte)", and the Languages group shows
  "Common (Half-Elf)" and "Elvish (Half-Elf)".
* **When** the user clicks a Source tag, **then** nothing happens: it
  has no X and is not a button.
* **When** the user picks "Perception" for the half-elf, **then** the
  Source tags of Skills do not change.

# The Feats step

* The step holds each feat selection of the character: from a class
  level, from a race, and from other sources.
* Each selection is a section with the source in its heading and the
  left mark. The feat selection works as the Background step: the list
  with a detail panel of [The list and the panel](#the-list-and-the-panel),
  whatever the number of feats.[^orc-435]
* Each picked feat is a block above the list, with the look of the
  background block: the name with the pack, the left mark of its own
  choices, and the ghost buttons About, Customize and Remove. The body
  has Choices, when the feat has a choice on this step, and "You gain
  these choices in other steps". The list and the panel show below the
  blocks until the character has each feat. A pick from the list moves
  the focus to About of the new block. Remove moves it to the heading of
  the section.[^orc-435]
* The panel of a feat shows the prerequisite and the ability score
  increase as facts, then the text: the description of a pack feat, or
  the SRD text of the Compendium.[^orc-435]
* A feat that the character cannot take shows as not available, with
  the reason.
* The selections that a feat opens on this step are in the Choices of
  its block. A skill, a language or a tool is on the Proficiencies step.
  An ability score is on the Ability scores step.[^orc-435]
* The engine has one feat selection for all sources. Its heading names
  each source, also when no other section has its name, in the order
  class, background, race, feat: "Feats: Fighter, Variant Human". A feat
  selection with no source keeps the name "Feats".[^orc-352]

# The Spells and Equipment steps

The spell selections of the Spells step have the "Add spells"
popup.[^orc-357] The Equipment step has the starting equipment and the
Inventory part (ORC-533, see the
[Inventory spec](inventory.md#the-equipment-step-of-the-builder)). The
prepared spells stay as today.

* The steps get the step title, the marks and the rules of this
  document.
* The empty option of a starting equipment selection shows "None", not
  the "<none>" of the engine. It is the last card.[^orc-488]
* The section "Equipped Items" and its selects of the hands go. The app
  has no weapon hands (ORC-523).
* The Spells step does not show the paragraph of the old app
  "Except for cantrips, Clerics do not need to select known
  spells...". The Prepared spells section of each class shows the
  rule.[^orc-488]
* The heading of the Prepared spells section of a class has the prepare
  count as the left mark at its right, as each other selection:
  "Choose 1", "Done" or "Remove 1". A class with no known limit shows its
  count as text under the heading: "8 prepared".[^orc-488]
* The Random character prepares spells. After the autofill, each class
  that prepares spells has spells prepared up to its limit, or each
  spell that it can change when those are fewer. A spell is stored as
  the Spells panel stores it: in the prepared spells of its
  class.[^orc-504]
* A class can have a feature with the name "Spellcasting" or "Pact
  Magic" and no spell data: no caster entry on the sheet and no spell
  selection. A pack class with a trait of text only is an example. For
  each such class at or above the level of the feature, the Spells step
  shows one line, with the look of the empty line: "Artificer
  (Alternate) has a Spellcasting feature, but its pack gives the class
  no spells. To add them, turn on Spellcasting for the class in My
  Content." The line has the class name without its pack. On an empty
  step it comes after "This character has no spell to pick.". On a step
  with the spell selections of another class it is at the start of the
  step.[^orc-504]
* A spell selection shows its heading with the left mark, the names of
  its picks, and an "Add spells" button with the `sparkles`
  icon.[^orc-357] The name of the button has the selection: "Add spells:
  Wizard Cantrips Known".
* The names of the picks are by level, A to Z in a level, in a comma
  separated list that wraps as text: "Mage Armor, Magic Missile,
  Shield". The form is the same at all widths. When the options of the
  selection have two levels or more, each level starts a line, with its
  level label in the label style in front of its names, for example
  "1ST LEVEL Alarm, Shield". The commas are not in the accessibility
  tree. With no pick, the list shows a muted "None".[^orc-357]
* The space of the names is there before the first pick, so a pick does
  not move the button and the page below. A hidden copy of text in the
  same place sets the space: the longest names of the options, as many
  as the most picks. With levels, the copy also has a line for each level
  that the picks can fill, because each level starts a line. The most
  picks are the maximum of the selection. A selection with no maximum
  keeps the space of the picks to make, and grows when the picks are
  more. The copy uses the count of characters to find the longest names,
  so the space is an estimate, and it can be some lines taller than the
  picks need.
* A name is a button that opens the popup at its spell, as a spell name on
  the sheet opens the Spells panel.
* The button opens a popup for the selection. The popup is a wide `Dialog`
  with the parts of the [Spells panel](spells-panel.md): the search, the
  list by level, the spell view, the keyboard rules and the two views of a
  narrow page. The parts are shared code, not a copy.
  * The title is the heading of the selection. The count is at its right,
    as the left mark: "Choose 2", "Remove 1", or a green "Done" when
    nothing is left to pick. A selection with no maximum shows the green
    "Done" when it has its minimum.
  * The list has only the options of the selection, by level, A to Z in a
    level.
  * Each row has a box at its left. The box adds the spell to the
    selection or removes it, at once, with no Save button. Space on a row
    changes its box. The name of the box is "Chosen: Fire Bolt", and the
    name of the row ends with "chosen" or "not chosen".
  * At the maximum, the box of each spell that is not picked is disabled.
    Its description is "Remove a spell first.". A selection with no
    maximum does not disable a box. In a selection of one pick that is not
    a multiselect, for example Mystic Arcanum, a box replaces the pick,
    and the box of the pick cannot change. Its description is "Pick
    another spell in its place.".
  * A spell that the character cannot take has the lock in the place of
    the box, a dimmed name, and the reason as its description. Its spell
    view says "Not available." and the reason. A refusal of the engine
    shows in the status toast.
  * The spell view has a box line under the name: "Chosen" or "Not
    chosen".
  * The footer has one "Done" button. Done, the X and Escape close the
    popup, and the focus goes back to the control that opened it.
  * A change of the count is in a polite live region: "Wizard Cantrips
    Known: Choose 2".
* The selections that a picked spell opens are flat sections after the
  selection, with their own headings and marks.
* The step has no option cards, no level filter and no search for a spell
  selection.
* Eldritch Invocations stays on the Spells step. Its options are not
  spells, so it has no "Add spells" popup. It has its own list: see
  [Eldritch Invocations](#eldritch-invocations). A selection is a spell selection
  when each of its options has a spell record. The step shows its
  selections when the spell records load.
* A starting equipment selection gets the control of
  [The control for each kind of selection](#the-control-for-each-kind-of-selection).

Scenarios of the Random character and the class with no spells:[^orc-504]

* **When** the user makes a Random character of a class that prepares
  spells, **then** the class has no spell to prepare and none to
  remove.
* **Given** the pack `duplicate-external-b` and an Artificer
  (Alternate) 1, **when** the Spells step shows, **then** it says "This
  character has no spell to pick." and then "Artificer (Alternate) has
  a Spellcasting feature, but its pack gives the class no spells. To add
  them, turn on Spellcasting for the class in My Content."
* **Given** a wizard 1 and an Artificer (Alternate) 1, **when** the
  Spells step shows, **then** the line of the artificer is at the start
  of the step, and "This character has no spell to pick." does not
  show.
* **Given** a wizard 1 only, **when** the Spells step shows, **then**
  no such line shows.

## Eldritch Invocations

The selection shows the names of its picks and the button "Add
invocations", with the `sparkles` icon. The button opens a wide dialog
with the list, and the prerequisite and the text of each invocation. The
control is that of the [Level up popup](level-up.md#spells), and the two
share its code.[^orc-594]

* The title of the dialog is the heading of the selection, with the left
  mark at its right. Choose and Remove work as in
  [The text of each option](#the-text-of-each-option). Done, the X and
  Escape close the dialog, and the focus goes back to the button.
* An invocation that the character cannot take shows its text too, with
  the reason beside the disabled Choose button.
* The names keep the space of the longest names, as many as the most
  picks, so a pick does not move the page below.
* An invocation of a pack shows the text of its record. Its record has no
  prerequisite.
* Remove of an invocation that has picks of its own asks first. See
  [A change that removes picks](#a-change-that-removes-picks).

Scenarios:

* **Given** a warlock 2, **when** the user opens the list and clicks
  Ascendant Step, **then** the prerequisite "9th level" and the text show.
* **When** the user removes an invocation and clicks Done, **then** the
  button "Add invocations" has not moved.

## The starting equipment

The starting equipment selections of the classes and the background are
one group above the inventory lists, as the groups of the Proficiencies
step.[^orc-506]

* The group has the heading "Starting equipment", an `<h3>` with the
  rule of a group heading. Each selection is a section with an `<h4>`.
* The heading of a section leaves out "Starting Equipment: ", which the
  group heading says: "Armor", "Holy Symbol: Acolyte". It keeps the
  source when two sections have the same name, and the left mark.
* The option cards of a section are as wide as their names, in a line
  that wraps, so most sections have one line of cards.
* A selection and the sections that its pick opens, such as the weapon
  of "Simple Weapon", are one cell. When the group is 640px wide or
  more, the cells are two in a row. A pick that opens a section makes
  its cell taller, so the rows below it move down. The cells above it
  and the cell beside it do not move.
* **The mark "Removed"** (ORC-533). A picked option card gets the mark
  "Removed" under its name when the Inventory has none of its item: the
  user removed it, or set its quantity to 0. Each card of the group keeps
  the line of the mark, so the mark moves nothing. A pick of a list has
  the mark beside its Change button, and a pick of a picker has the line
  "Removed: Mace" under the picks.
* **Ask first** (the owner's note, ORC-533). A new pick, or a click that
  removes a pick, asks first when the item of the old pick has a change
  from the Inventory that the new pick loses: the quantity, the equipped
  state, the removal, uses by hand, or spent uses. The question is the
  `AlertDialog` of [A change that removes picks](#a-change-that-removes-picks):
  the title "Change Weapon to Warhammer?", the line "These changes will
  be lost:" and one row for each item with what the user changed ("Mace",
  "Quantity 2, not equipped"), Cancel solid with the focus, and Change as
  a ghost button. A click that removes a pick has the title "Remove
  Mace?" and the button Remove. A pick whose item has no such change
  changes at once, as today. The notes are not
  lost and are not in the list: they stay in the record under the
  identity of the item, so they show again when the item comes back
  ([Inventory § An item from a starting equipment pick](inventory.md#an-item-from-a-starting-equipment-pick)).
* **A replace of the first class or the background** keeps the engine
  rule: the fixed starting items of the old one go with their facts. The
  question lists them under "Equipment", beside the picks. When no pick
  goes, a fixed item opens the question only when the user changed it, its
  notes too, because the notes of a fixed item go with it. An item whose
  quantity the user changed has lost its starting flag and stays.
* The step mark counts only the starting picks. The Inventory adds no
  pick. The summary card does not change.

Scenarios:

* **Given** a Cleric whose Mace of the pick "Cleric Weapon" has the
  quantity 2, **when** the user picks Warhammer, **then** the question "Change
  Weapon to Warhammer?" lists the Mace, and Cancel keeps the Mace.
* **Given** a Cleric whose Mace has no change, **when** the user picks
  Warhammer, **then** the pick changes with no question.
* **Given** a pick whose item the user removed in the Inventory, **when**
  the step shows, **then** the card of the pick has the mark "Removed".

## The Inventory part

The Equipment step shows the Inventory part below the group Starting
equipment (ORC-533). The part is the Inventory popup with no dialog, at
the height of the popup. The
[Inventory spec](inventory.md#the-inventory) gives its rules. This
section gives what differs in the builder.

* The heading "Inventory", an `<h3>` with the rule of a group heading,
  is above the part.
* The part has the header boxes Weight, Attuned and Gold, the search and
  "+ Add item", the list and the item panel. The step opens with the
  first item in the panel. On a phone, and when the part is less than
  560px wide, the list and the item are two views in the same box, and
  the step opens with the list.
* "+ Add item" opens the list to add from of the Inventory, with "A
  custom item" first. The "Add items" `ListModal`, the "Add custom item"
  buttons, the tables, the Carried and Attuned columns, the Starting tag
  and the line "Total weight" go.[^orc-373][^orc-374][^orc-506]
* Each item of a starting pack is its own row in Gear. The fold of a pack
  into one row goes.[^orc-510]
* Equip and Attune are the box of the item panel.
* The item panel shows the uses and "Change interactivity", with no control that
  spends a use and no Use button.
* The switch "Variant encumbrance" is under the part. It is off at the
  start ([Inventory § The mark](inventory.md#the-mark)).
* At 390px the part fits the page with no side scroll.

Scenarios:

* **When** the Equipment step opens, **then** the Inventory part shows
  the first item in its panel, and the step has no table and no "Add
  items" button.
* **Given** an Explorer's Pack from a pick, **when** the part shows,
  **then** each item of the pack is its own row in Gear.
* **Given** a Staff of Fire in the part, **when** the panel shows it,
  **then** it shows the count and "Change interactivity", and no cost button and
  no Use button.

# The Description step

* Alignment moves here from the Background step. It is a ui `Select`
  with the label "Alignment", and it is the first field.[^orc-332]
* The step has no name field.
* The other 18 fields stay. They use the ui `TextInput` and `TextArea`,
  with the label above the field.
* Experience Points is a `TextInput` that keeps only a whole number. At
  the blur, "12.9" becomes "12", and a text that is not a number
  removes the value. The URL fields are `TextInput`s too.[^orc-352]
* The step has "Go to the sheet" in the place of Next.
* Alignment is optional, so it has no left mark. Its label is
  "Alignment".[^orc-488]
* The one-line fields are three in a row on a step 600px wide or more,
  and one on a narrower step, as on a phone. The width of the step
  counts, not the width of the page. A text area and a URL field have the
  full width.[^orc-352] This rule applies in each group.[^orc-504]
* The fields are in five groups, each with a heading, in this
  order:[^orc-504][^orc-651]

  | Group | Fields, in order |
  |---|---|
  | Alignment and player | Alignment, Player Name, Experience Points |
  | Appearance | Age, Sex, Height, Weight, Hair Color, Eye Color, Skin Color, Image URL |
  | Sheet style | Tape pattern, Accent color, Sticker icon, and a sample of the sheet ([Notebook look spec](notebook.md#sheet-style-in-the-builder)) |
  | Personality | Personality Trait 1, Personality Trait 2, Ideals, Bonds, Flaws |
  | Backstory | Description/Backstory, Faction Name, Faction Image URL |

* The heading of a group is an `<h3>`, with the look of the group
  headings of the Proficiencies step. The heading is the name of the
  group for a screen reader. Each group stays open: no control closes
  it.[^orc-504]

Scenarios of the groups:[^orc-504]

* **When** the step opens, **then** it shows the headings "Alignment and
  player", "Appearance", "Sheet style", "Personality" and "Backstory", in
  this order.
  The first group was "Details" before ORC-573.[^orc-573]
* **When** the step opens, **then** the group "Alignment and player" holds
  "Alignment", "Player Name" and "Experience Points", in this order, and
  each other group holds the fields of the table, in its order.
* **When** a screen reader reads a field of the group "Appearance",
  **then** the name of its group is "Appearance".
* **When** the step opens, **then** no group has a control that closes
  it.

# Keyboard and screen reader

* The rail is a list of buttons in a `<nav>` with the label "Steps".
  The left mark of a step is part of the name of its button: "Class,
  choose 2".
* A left mark at a heading is in the heading text for a screen reader.
* A swap of two scores works with the keyboard: Enter or Space on a
  chip picks it up, and Enter or Space on a second chip swaps the two.
  Escape puts the chip down. A live region says the result: "Strength
  14, Dexterity 15".
* A dialog and a modal get the focus at the open. At the close, the
  focus goes back to the control that opened them.
* After a pick closes the list of the Background or Race step, the
  focus goes to the Change button of the block.
* After Next or Back, and after the Back or Forward button of the
  browser, the focus goes to the step title. After a click on the rail,
  the focus stays on the rail.[^orc-434]
* After the step title, the step has the button "Skip to Next". It is
  the first Tab stop of the step after the title. It shows only while it
  has the focus, with the look of the skip button of the shell
  ([Theme spec](theme.md#app-shell), "Skip button"). It is a button and
  not a link. It puts the focus on Next. On the Description step the
  text is "Skip to Go to the sheet", and the focus goes to "Go to the
  sheet". The button is out of the flow, so the title row does not move
  when it shows. It is under the start of the title row, with its left
  edge at the left edge of the row and its top just below the rule
  under the row.[^orc-504]

Scenarios of the skip button:[^orc-504]

* **When** the user presses Tab after the title of the Class step,
  **then** the focus is on the button "Skip to Next".
* **When** the user presses "Skip to Next", **then** the focus is on
  "Next: Background".
* **Given** the Description step, **when** the user presses "Skip to Go
  to the sheet", **then** the focus is on the link "Go to the sheet".

# What a 2024 builder changes

A builder for a 2024 character is a later project. This design avoids
parts that it could not use. A 2024 builder changes these parts:

* The Race step becomes Species. The species gives no ability score.
* The background gives the ability score increases and an origin feat.
  "You gain these choices in other steps" of the background then has a
  line to Ability scores and a line to Feats.
* The Proficiencies step has no change. The background gives two fixed
  skills and a tool.
* The classes have Weapon Mastery choices. They are choice rows.
* The class cards and the modal use the 2024 class records. The twelve
  class icons stay.
* The subclass is at level 3 for each class.
* The Ability Score Improvement is a feat. The row "Ability Score
  Improvement or Feat" becomes one line to the Feats step.
* The steps, the rail, the marks, the summary card, the control rule
  and the question before a change removes picks stay.

# Changes to other specs

The changes are in the same pull request as this document.

**[Theme spec](theme.md)**

* **Controls:** the builder step bar becomes the step rail.
* **Icons:** the class icons are in the class cards, the modal of a
  class and the header of a class block.
* **Stuck note:** the inline notes of the builder are the left marks of
  this document.
* **Small screens:** the builder has no preview beside the steps. It
  has the summary card and the full sheet panel, and the rules of the
  builder preview apply to the panel.

**[Homebrew forms spec](homebrew-forms.md):** the Customize button of a
background and a race is in the header of the block of the Background
and Race steps. The Custom Origin entry is the last row of the Race
list.

**`GLOSSARY.md`:** the new terms.

# Build order

This is the order in which the build tickets were filed. They are in the
Linear project "Character creation", milestone "Build". Linear holds the
tickets, their blocking relations and their status. When this list and
Linear disagree, Linear wins.

1. The ten steps and the step of each selection, in the builder model
   (ORC-339).
2. The step rail, Back and Next, and the left marks (ORC-340).
3. The summary card and the full sheet panel (ORC-341).
4. The Name step, and a new character with no class (ORC-342).
5. The control rule for a selection: cards, picker or list, and an
   option that is not available (ORC-343).
6. The question before a change removes picks (ORC-344).
7. The ability score control (ORC-345).
8. The Proficiencies step (ORC-346).
9. The list with a detail panel, and the Background step (ORC-347).
10. The Race step, with Custom Origin (ORC-348).
11. Class step: the class cards, the modal and the class block
    (ORC-349).
12. Class step: the choice rows, the subclass dialog and the
    improvement or feat row (ORC-350).
13. Class step: hit points, the picks on other steps and a second class
    (ORC-351).
14. The Feats, Spells, Equipment and Description steps in the new frame
    (ORC-352).
15. The end-to-end pass, the narrow page and the docs (ORC-353).

Tickets 1 to 6 are the frame. Tickets 7 to 14 are the steps, and each
one depends only on parts of the frame.

# Out of scope

* **The Level up popup.** The [Level up spec](level-up.md) has it.
* **A builder for 2024 characters.**
* **A redesign of the inside of the Spells and Equipment steps**, other
  than the "Add spells" popup, the "Add items" list modal and the
  inventory tables.
* **Fewer or other ability score methods.**
* **Changes to the engine**, which was Pubdoor-clj (`@pubdoor/dmv`) then.
* **Changes to the Customize dialog and the Custom Origin dialog.**

[^orc-327]: Map: Character creation, <https://linear.app/orc-alchemy/issue/ORC-327/map-character-creation>
[^orc-328]: What the builder shows today, and where it shifts, <https://linear.app/orc-alchemy/issue/ORC-328/what-the-builder-shows-today-and-where-it-shifts>
[^orc-329]: What the new step order and the Name step touch, <https://linear.app/orc-alchemy/issue/ORC-329/what-the-new-step-order-and-the-name-step-touch>
[^orc-330]: The stepper and the place for picks that are left, <https://linear.app/orc-alchemy/issue/ORC-330/the-stepper-and-the-place-for-picks-that-are-left>
[^orc-331]: The ability score control, <https://linear.app/orc-alchemy/issue/ORC-331/the-ability-score-control>
[^orc-332]: The control for each kind of selection, <https://linear.app/orc-alchemy/issue/ORC-332/the-control-for-each-kind-of-selection>
[^orc-333]: The Name step and the start of a new character, <https://linear.app/orc-alchemy/issue/ORC-333/the-name-step-and-the-start-of-a-new-character>
[^orc-335]: What the new Class step does, <https://linear.app/orc-alchemy/issue/ORC-335/what-the-new-class-step-does>
[^orc-336]: The new Class step, <https://linear.app/orc-alchemy/issue/ORC-336/the-new-class-step>
[^orc-338]: The list with a detail panel for Race and Background, <https://linear.app/orc-alchemy/issue/ORC-338/the-list-with-a-detail-panel-for-race-and-background>
[^orc-345]: The ability score control, <https://linear.app/orc-alchemy/issue/ORC-345/the-ability-score-control>
[^orc-346]: The Proficiencies step, <https://linear.app/orc-alchemy/issue/ORC-346/the-proficiencies-step>
[^orc-347]: The list with a detail panel, and the Background step, <https://linear.app/orc-alchemy/issue/ORC-347/the-list-with-a-detail-panel-and-the-background-step>
[^orc-348]: The Race step, with Custom Origin, <https://linear.app/orc-alchemy/issue/ORC-348/the-race-step-with-custom-origin>
[^orc-349]: Class step: the class cards, the modal and the class block, <https://linear.app/orc-alchemy/issue/ORC-349/class-step-the-class-cards-the-modal-and-the-class-block>
[^orc-350]: Class step: the choice rows, the subclass dialog and the improvement or feat row, <https://linear.app/orc-alchemy/issue/ORC-350/class-step-the-choice-rows-the-subclass-dialog-and-the-improvement-or>
[^orc-351]: Class step: hit points, the picks on other steps and a second class, <https://linear.app/orc-alchemy/issue/ORC-351/class-step-hit-points-the-picks-on-other-steps-and-a-second-class>
[^orc-352]: The Feats, Spells, Equipment and Description steps in the new frame, <https://linear.app/orc-alchemy/issue/ORC-352/the-feats-spells-equipment-and-description-steps-in-the-new-frame>
[^orc-353]: Builder: the end-to-end pass, the narrow page and the docs, <https://linear.app/orc-alchemy/issue/ORC-353>
[^orc-354]: The question before a change removes picks: the picks in a top-level selection stay, <https://linear.app/orc-alchemy/issue/ORC-354/the-question-before-a-change-removes-picks-the-picks-in-a-top-level>
[^orc-355]: The race panel shows the traits that the engine gives, <https://linear.app/orc-alchemy/issue/ORC-355>
[^orc-357]: Spells step: an "Add spells" popup like the Spells panel of the sheet, <https://linear.app/orc-alchemy/issue/ORC-357>
[^orc-366]: Proficiencies step: the section that an Expertise pick opens names its source, <https://linear.app/orc-alchemy/issue/ORC-366>
[^orc-367]: Class step: the content of the class modal scrolls, and the Choose button stays in view, <https://linear.app/orc-alchemy/issue/ORC-367/class-step-the-content-of-the-class-modal-scrolls-and-the-choose>
[^orc-368]: Replace the heading "Picked on other steps", <https://linear.app/orc-alchemy/issue/ORC-368/replace-the-heading-picked-on-other-steps>
[^orc-370]: Proficiencies step: show that a selection is full before the user tries another pick, <https://linear.app/orc-alchemy/issue/ORC-370>
[^orc-371]: Proficiencies step: less space between a selection heading and its control, <https://linear.app/orc-alchemy/issue/ORC-371>
[^orc-372]: Status toast: a red look for errors, a dismiss button and a minimum width, <https://linear.app/orc-alchemy/issue/ORC-372>
[^orc-373]: Equipment step: add items with the Picker of the homebrew forms, <https://linear.app/orc-alchemy/issue/ORC-373>
[^orc-374]: Equipment step: show the inventory lists as tables, <https://linear.app/orc-alchemy/issue/ORC-374>
[^orc-429]: Builder: long class, background and race names fit in their cards and rows, <https://linear.app/orc-alchemy/issue/ORC-429>
[^orc-433]: "Also choose" in the builder lists the choices of other steps, with no links and no marks, <https://linear.app/orc-alchemy/issue/ORC-433>
[^orc-434]: Builder: rename Abilities to Ability scores, and the browser Back and Forward move between steps, <https://linear.app/orc-alchemy/issue/ORC-434>
[^orc-435]: Builder: show subraces before the race pick, subrace option text, and a feat list with a detail panel, <https://linear.app/orc-alchemy/issue/ORC-435>
[^orc-594]: Builder: show the text of each option where the user picks it, <https://linear.app/orc-alchemy/issue/ORC-594>
[^orc-442]: Builder option cards: a one-pick choice swaps on click, a full choice disables the other cards, <https://linear.app/orc-alchemy/issue/ORC-442>
[^orc-488]: Builder: an Impeccable critique of the whole flow, and the fixes, <https://linear.app/orc-alchemy/issue/ORC-488>
[^orc-503]: Builder: the SRD text of the Compendium for the race traits in the race panel, <https://linear.app/orc-alchemy/issue/ORC-503>
[^orc-504]: Builder: the small findings of the flow critique that wait, <https://linear.app/orc-alchemy/issue/ORC-504>
[^orc-505]: Builder: an "Arrange for {class}" button on the Ability scores step, <https://linear.app/orc-alchemy/issue/ORC-505>
[^orc-506]: Builder: starting equipment as rows of the inventory tables, <https://linear.app/orc-alchemy/issue/ORC-506>
[^orc-508]: Builder: a bar of Back, Sheet and Next at the foot of a phone page, and a summary line, <https://linear.app/orc-alchemy/issue/ORC-508>
[^orc-510]: Builder: a starting pack as one row of the Equipment table, <https://linear.app/orc-alchemy/issue/ORC-510>
[^orc-585]: Where the Level up button is, and how it works beside the plus button of the builder, <https://linear.app/orc-alchemy/issue/ORC-585>
[^orc-572]: Builder: make the count labels specific ("Choose 2", "15 options"), <https://linear.app/orc-alchemy/issue/ORC-572>
[^orc-573]: Make vague labels specific on each page of the site, <https://linear.app/orc-alchemy/issue/ORC-573>
[^orc-613]: The Class step crashes for a character with a class from a pack that is not loaded, <https://linear.app/orc-alchemy/issue/ORC-613>
[^orc-651]: Sheet style in the Description step: tape pattern, accent color and sticker icon, <https://linear.app/orc-alchemy/issue/ORC-651>
[^orc-623]: Let a homebrew race offer an ability score choice, and read ##NaN in a pack file, <https://linear.app/orc-alchemy/issue/ORC-623>
[^orc-595]: The step rail of the builder shows a vertical scrollbar when the browser shows scrollbars, <https://linear.app/orc-alchemy/issue/ORC-595>
