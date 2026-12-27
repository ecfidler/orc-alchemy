---
type: Reference
title: Level up spec
description: The settled design of Level up - the button on the sheet and in each class block of the builder, the popup with a page for each kind of choice, hit points, the replacement of a known spell or an invocation, the Summary with everything that changes on the sheet, the note with Undo, what 2024 needs, and the run order of the build tickets.
tags: [design, sheet, builder, play-state]
status: stable
generated: { by: claude-code/agent, at: 2026-12-25T09:12:00Z }
resource: https://linear.app/orc-alchemy/issue/ORC-581/map-level-up-wizard
sources:
  - id: orc-581
    resource: https://linear.app/orc-alchemy/issue/ORC-581/map-level-up-wizard
    title: "Map: Level up wizard (the decisions index)"
  - id: orc-591
    resource: https://linear.app/orc-alchemy/issue/ORC-591/write-the-level-up-spec-and-make-the-build-tickets
    title: "Write the Level up spec and make the build tickets"
---

# Purpose

This document is the spec for the project "Level up wizard" of Alchemy
5e. It collects the decisions of the map
[Map: Level up wizard](https://linear.app/orc-alchemy/issue/ORC-581/map-level-up-wizard),[^orc-581]
and the build tickets in Linear build what it describes. Each decision is
in full in the resolution comment of its ticket.

The problem, from the owner: a player whose character gains a level has to
open the builder and go through many of its steps again. A "Level up"
button on the sheet opens a popup instead. The popup walks the player
through one new level, lets them make its choices, and shows what will
change on the sheet.

The look comes from the [Theme spec](theme.md). The rules that each page
shares are in the [Page rules](page-rules.md), and the rules for texts are
in the [UI text rules](ui-text.md). The controls of the choices are those
of the [Character builder spec](character-builder.md). The play state and
the status toast are in the
[Sheet interactivity spec](sheet-interactivity.md).

When this document and the prototype disagree, this document wins. When
this document says nothing, use the prototype.

## Prototype

[Level up popup](https://claude.ai/artifact/W9Qv4vox9W76oQb8J9HALS)
(ORC-590)[^orc-590] has the approved form and texts, on the real engine.
Use Frame A, "steps on top", and the default form of each page. The page
needs a claude.ai sign-in. Its source is in the project files, in
`level-up/prototypes/orc-590/`.

Do not copy these parts of the prototype:

* Frames B and C, and the variants under "Other forms". The owner did not
  pick them.
* The way it holds the draft. It puts the draft in the store of the open
  character, with no id so that nothing saves. The build keeps the two
  apart ([The draft](#the-draft)).
* The rise of the current hit points under exhaustion, and the spent
  slots other than pact slots. The prototype handles neither
  ([What happens in play](#what-happens-in-play)).
* The missing page Spells of a wizard. The list of a wizard has no maximum,
  and the prototype skips such a list
  ([Only the choices of the new level](#only-the-choices-of-the-new-level)).
* The changes that its list does not have: the special attacks, such as
  Martial Arts, and the damage of a cantrip ([Numbers](#numbers)).
* "scores increased" on the lines for attacks and damage
  ([Numbers](#numbers)).
* Text for SRD options only. The build also shows the text of an option
  from a pack ([The text of an option](#the-text-of-an-option)).

# Terms

`GLOSSARY.md` at the repository root defines **Level up**, **Replacement**
and **Summary**. It also defines **Class block**, **Step rail**, **Left
mark**, **Play state** and **Sheet change**.

In this document, the **popup** is the Level up popup, and a **page** is
one page of the popup. The **draft** is the character with the new level
and the picks made so far. The **new level** is the level that the popup
adds. The **engine** is `@pubdoor/dmv`, which makes the draft and its
choices. The **port** is the 2014 rules port in `packages/engine`, which
builds the sheets that the Summary compares. Its spec is the
[2014 engine spec](2014-engine.md).

# Scope

* The popup adds one level to a 2014 character that has a class.
  [What 2024 needs](#what-2024-needs) lists what a 2024 character needs.
* Homebrew classes and subclasses work as the SRD ones do.
* The builder keeps its level control as it is. It stays the place to
  lower a level, to change an old choice, and to make a character that
  starts above level 1. Its plus button still raises the class at once
  and leaves the choices to the steps.
* The engine does not change. The port replaces it while this project
  runs, so the build uses the engine layer of the app
  (`packages/app/src/engine`) and not the package directly.

# General rules

* **One level for each run.** The popup has no "Level up again" button. A
  player who gains two levels clicks Level up twice.[^orc-586]
* **The character changes at the end.** Nothing on the sheet or in the
  record changes until the player clicks Level up on the last page.
* **Only the choices of the new level.** A choice that an earlier level
  left open stays in the builder.
* **The controls of the builder.** Each choice uses the control that the
  builder gives that selection, with the additions of this document. The
  shared parts are shared code, not a copy.
* **The words.** The app says "Level up". It does not say "wizard", which
  a player reads as the class.

# The Level up button

## On the sheet

The action row of the sheet has a ghost button "Level up" with the `up`
icon, between Rest and Edit.[^orc-585]

* Narrower than 720px, the button shows its label only, as the other
  buttons of the row do.
* On a phone, the row then takes two lines. This is an exception to the
  rule of the [Theme spec](theme.md#action-row) that the row stays on one
  line at 390px. The button needs 91px and the row has 35px free. The
  second line moves the sheet down by 52px.
* The button opens the popup on the page Class.
* The first opening after a page load takes a moment ([Speed](#speed)).
  The button shows the busy state until the popup is there. The button of
  a class block does the same.
* The button is always there. The app does not track experience points.
* The read-only sheet panel of the builder has no Level up button.

Scenarios:

* **When** the user opens the sheet panel of the builder, **then** it has
  no Level up button.
* **When** the sheet of a Bard 2 opens, **then** the action row has Rest,
  Level up, Edit and Export, in this order.
* **When** the user clicks Level up on the sheet, **then** the popup opens
  on the page "Class".
* **When** the user clicks Level up, **then** the button is busy, and it
  stops being busy when the popup shows.

## In the builder

The header of each class block has a ghost button "Level up" beside the
level control, with no icon.[^orc-585]

* The button opens the popup with the class of the block picked, on the
  page Hit points.
* Its name for a screen reader is "Level up Fighter", because two blocks
  have the same label.
* With two or more classes, the header can take a second line.
* No text explains the button beside the plus button of the level control.
* After the popup closes, the same step of the builder is open, and the
  step rail marks each choice that is left.

Scenarios:

* **Given** a Fighter 3 / Rogue 2, **when** the user clicks Level up in
  the block of the Rogue, **then** the popup opens with the title "Level
  up: Rogue 3" on the page "Hit points".
* **Given** a new level with one skill left to pick, **when** the popup
  closes in the builder, **then** the step that was open is still open and
  the step Proficiencies of the rail has the mark 1.

## When the character cannot level up

The button stays in its place, disabled, and a tooltip gives the
reason.[^orc-590]

| Case | Where | Reason |
|---|---|---|
| Character level 20 or more | The sheet and each class block | "You cannot level up: level 20 is the highest level." |
| No class | The sheet. The builder has no class block then. | "You cannot level up: choose a class in the character builder first." |

The rule [A control that cannot act](page-rules.md#a-control-that-cannot-act)
wants the reason on the page or in the name of the control. The owner chose
a tooltip here, so this is an exception to that rule.

Scenarios:

* **Given** a character at level 20, **when** the pointer is on Level up,
  **then** the tooltip says "You cannot level up: level 20 is the highest
  level." and a click opens nothing.
* **Given** a character with no class, **when** the user taps Level up on
  a phone, **then** the tooltip says "You cannot level up: choose a class
  in the character builder first."

## The tooltip of a disabled button

The tooltip is a new part of `packages/ui`. It has no game words: the app
gives the button and the reason.

* The button is disabled but keeps its place in the Tab order. The reason
  is its description for a screen reader.
* The tooltip shows while the pointer is on the button or the button has
  the keyboard focus. On a touch screen it shows after a tap, and a tap
  elsewhere hides it
  ([Hover is never the only way](page-rules.md#hover-is-never-the-only-way)).
  Escape hides it.
* It is under the button, on top of the page, and moves nothing. It is an
  ink box with paper-colored text, Inter 13px, at most 260px wide, and it
  stays inside the window.

Scenarios:

* **When** the disabled button gets the keyboard focus, **then** the
  tooltip shows, and Escape hides it.

# The popup

## The frame

The popup is a `Dialog` of 720px with a fixed height.[^orc-590]

* When the popup opens, the status toast of the page hides its text and
  its Undo, on the sheet and in the builder. The popup shows its own
  refusals.
* The title names the class and the new level: "Level up: Bard 3". For a
  class that the character does not have, it is "Level up: Wizard 1, a new
  class".
* Under the title, a `StepRail` has one step for each page. The step of a
  page with choices left has the left mark with their number. The page Hit
  points with nothing set counts as one. No step is faded: a page with
  nothing to do does not show at all. The rail of the builder fades such a
  step ([Theme spec](theme.md#controls)).
* The page under the rail scrolls. The rail and the row of buttons do not.
  The popup has the same size on each page.
* Each page starts with its name as the heading.
* The row of buttons has Back, a ghost button, and the solid button. The
  solid button is "Next: Spells", with the name of the next page. On the
  last page it is "Level up", with the check icon.
* Back is disabled on the first page. From a class block, Back on the page
  Hit points opens the page Class.
* Each page opens at any time from the rail. The picks stay when the user
  moves between pages.
* On a phone the popup fills the screen, the rail scrolls sideways, and
  the solid button says "Next". Its name for a screen reader still has the
  name of the page.

Scenarios:

* **Given** the popup for a Bard 3 with no pick made, **when** it is on
  the page "Hit points", **then** the solid button says "Next: Class
  choices".
* **When** the user opens the page "Spells" from the rail and goes back to
  "Class choices", **then** the picks of both pages are still there.
* **When** the popup moves from the longest page to the shortest one,
  **then** its size stays the same.

## The pages

The popup has these pages, in this order.[^orc-586] A page shows only when
it has something to do.

| Page | When it shows | What it has |
|---|---|---|
| Class | The popup opened from the sheet, or the user went back to it from a class block | The class that gets the level |
| Hit points | Always | The hit points of the new level |
| Class choices | The level gives a choice of the class: a subclass, a fighting style, a Metamagic option, a favored enemy | Those choices |
| ASI or Feat | The level gives an Ability Score Improvement | The improvement or the feat |
| Proficiencies | The level gives a skill, an Expertise, a tool or a language to pick | Those choices |
| Spells | The level gives a cantrip, a spell or an invocation to pick, or a [replacement](#replacing-a-spell-or-an-invocation) is possible | Those choices |
| Summary | Always | [The Summary](#the-summary) |

* The page of a choice is the page for the builder step of its selection.
  An improvement or a feat always goes on ASI or Feat.
* A pick can add a page, and its removal takes the page away. The Circle of
  the Land gives a cantrip, so it adds Spells for a Druid 2. A page that a
  pick adds takes its place in the order.
* More spells to prepare are not a choice. They are a line in the Summary,
  and the player prepares them in the Spells panel of the
  sheet.[^orc-586]
* A starting equipment choice does not come with a level, so the popup has
  no page for equipment.

Scenarios:

* **When** a Barbarian 4 levels up from the sheet, **then** the pages are
  "Class", "Hit points" and "Summary".
* **Given** the popup for a Druid 2 with no page "Spells", **when** the
  user picks the Circle of the Land, **then** "Spells" shows in the rail
  with the mark 1.
* **Given** the popup for a Bard 3 with the mark 2 on "Proficiencies",
  **when** the user picks the College of Lore, **then** the mark is 5.
* **When** a Cleric 5 levels up to 6, **then** no page "Spells" shows, and
  the Summary has the line "Spells you can prepare".

## Only the choices of the new level

The record does not store the level of a pick. The app finds the new
choices by a comparison of the builder selections before and after the
level.[^orc-582]

* A selection that was not there before shows in full.
* A selection whose maximum rises shows only the difference. A Bard 3 who
  learns a sixth spell sees "Choose 1".
* The spellbook of a wizard has a minimum that rises and no maximum. Its
  new part is the rise of the minimum: two spells at each level. The popup
  takes no more than that. A spell that the wizard copied from a scroll is
  for the builder.
* The old picks of that selection do not show in it as picks. They are not
  options either, because the character has them. A pick that a replacement
  takes away is the exception ([The control](#the-control)).
* Older choices that are still open do not count. The Summary has one line
  about them ([Choices that are left](#choices-that-are-left)).
* Known limit: the first Custom subclass gives free picks, such as feats
  with no maximum. Those of a second Custom subclass do not show in the
  popup, because their lists had no maximum before the level. The builder
  has them.

Scenarios:

* **Given** a Bard 2 with one known spell not picked, **when** the popup
  opens for Bard 3, **then** the page "Spells" says "Choose 1", not
  "Choose 2".
* **Given** a Wizard 2 with 9 spells in the spellbook, one more than its
  minimum, **when** the popup opens for Wizard 3, **then** the page
  "Spells" says "Choose 2".

## The draft

The draft is a full character that is apart from the open character.

* The popup makes the draft from the open character when it opens, with
  the new level in it.
* Each control of the popup reads the draft and changes only the draft.
  The sheet and the builder behind the popup keep showing the open
  character.
* Nothing of the draft is saved, also not in the autosave draft of the
  browser. A reload or a move to another page drops it.
* The draft has the custom content of the record too, because Customize in
  a list of options makes a custom copy.
* A refusal of the engine in the popup shows in the status toast, on a red
  note.
* The controls of the builder get the character they work on from one
  place. On a builder step that is the open character, and in the popup it
  is the draft. No control has a second version for the popup.

Scenarios:

* **Given** the popup with a College of Lore pick, **when** the page
  reloads, **then** the character is a Bard 2 with no subclass.
* **Given** a pick in the popup, **when** 10 seconds go by, **then** the
  record and the autosave draft of the character have not changed.

## Closing the popup

The X, Escape and a click outside close the popup.[^orc-590]

* With no pick made, the popup closes at once. Hit points alone, the
  choice of a class, or one half of a replacement are not picks here.
* With a pick made, a question comes first. Its title is "Stop leveling
  up? Wren Calloway stays at level 2." The level in it is the character
  level, and not the level of the class. Its body is "These picks will not
  be saved:" and the list of the picks, for example "Bard College: College
  of Lore". A replacement is in the list as "Replaced: Sleep with Shatter".
* The buttons are "Stop leveling up", a ghost button, and "Continue", the
  solid button with the focus
  ([Button weight](theme.md#button-weight)).
* A character with no name is "Unnamed character" in this text, as in the
  list of characters.
* The focus goes back to the Level up button that opened the popup.

Scenarios:

* **Given** no pick, **when** the user presses Escape, **then** the popup
  closes with no question.
* **Given** the pick College of Lore, **when** the user clicks the X,
  **then** the question "Stop leveling up? Wren Calloway stays at level
  2." shows with "Continue" focused.
* **Given** that question, **when** the user clicks "Continue", **then**
  the popup is as it was.
* **Given** a Fighter 3 / Rogue 2 and a pick for Rogue 3, **when** the user
  presses Escape, **then** the question says "stays at level 5."

## The end

A click on Level up on the Summary makes the change.

* The popup closes, and the open character gets the draft, with the play
  state of [What happens in play](#what-happens-in-play). This is one
  change. On the sheet it saves as a
  [sheet change](spells-panel.md#how-a-sheet-change-saves), and in the
  builder as a builder change.
* The button works also with choices left. The builder then marks them as
  it marks each open choice.
* [The note with Undo](#the-note-with-undo) shows.
* No mark stays on the sheet to show what is new.[^orc-589]

Scenarios:

* **Given** a Bard 3 with one spell left to pick, **when** the user clicks
  Level up, **then** the character is a Bard 3 and the step Spells of the
  builder has the mark 1.

# The pages of a level

## Class

* The page has one card for each class of the character: its name, its icon
  and "Level 2 to 3". The class with the highest level is picked. With
  equal levels, the first of them is.
* The button "Multiclass", a ghost button with the plus icon, opens the
  other classes under the heading "Or start a new class". They are the
  class cards of "Add a class" in the
  [builder](character-builder.md#a-second-class), with the same modal and
  "Needs Int 13" for a class that the character cannot take. The button of
  the modal is "Choose Wizard" and not "Add Wizard": it picks the class for
  this level, and nothing is added before the end.
* A new class that is picked gets a card beside the others: its name and
  "New class, level 1".
* When the character has each class, the button "Multiclass" does not
  show.
* A click on another class after a pick asks first. The title is "Change
  the class? This removes the choices you made for this level.", and the
  body is the list of picks of [Closing the popup](#closing-the-popup).
  The buttons are "Change the class", a ghost button, and "Cancel", the
  solid button. With no pick, the class changes at once.
* A change of the class starts the level again: the hit points go too.
  The card of the new class is busy until then
  ([A pick that is on its way](character-builder.md#a-pick-that-is-on-its-way)).
  After a question, the card is busy from the answer. While it is busy, a
  click on another class does nothing.

Scenarios:

* **Given** a Fighter 3 / Rogue 5, **when** the popup opens from the
  sheet, **then** the Rogue is picked and its card says "Level 5 to 6".
* **Given** a Bard with Intelligence 10, **when** the user clicks
  "Multiclass", **then** the Wizard is dimmed with "Needs Int 13".
* **Given** a Bard 2, **when** the user chooses the new class Rogue,
  **then** the title is "Level up: Rogue 1, a new class".
* **Given** a College of Lore pick, **when** the user clicks the card of
  the Rogue, **then** the question "Change the class? This removes the
  choices you made for this level." shows.
* **Given** no pick, **when** the user clicks the card of the Rogue,
  **then** the class changes with no question.
* **When** the user picks another class, **then** its card is busy until
  the title names the class.
* **Given** the question about a College of Lore pick, **when** the user
  clicks "Change the class", **then** the card of the new class is busy
  until the title names the class.
* **Given** the card of a class that is busy, **when** the user clicks
  another class, **then** the class of the first click gets the level.
* **Given** a character with each class, **when** the page opens, **then**
  it has no button "Multiclass".

## Hit points

The page sets the hit points of the new level only.[^orc-587]

* A segmented toggle has "Average" and "Roll or type".
* When each earlier level of the class has the average, "Average" is
  picked. Level 1 of the first class does not count, because it is the
  maximum of the die. "Average" is also picked when no level is left to
  look at: a new class, or level 2 of the first class.
* When an earlier level was rolled or typed, or has no hit points, nothing
  is picked, and the page waits. The builder calls such a class By level.
* Beside the toggle are the button "Roll a d8", with the dice icon, and a
  number field for a number from 1 to the die. A roll can be repeated. Both
  are disabled while "Average" is picked. "Roll or type" starts at the
  average.
* A typed number outside 1 to the die changes nothing, as in the
  [builder](character-builder.md#hit-points).
* Under them, two rows give the parts of the level: "From the d8" and
  "Constitution". The second row is "Constitution and other bonuses" when a
  feature or a feat adds hit points at each level.
* Then "Hit point maximum" shows the old and the new maximum of the
  character, "15 → 21". It is the maximum with the picks made so far, so a
  higher Constitution on a later page changes it.
* The player can finish with no hit points set. The level then gives only
  the Constitution modifier, and the builder shows the missing number.
* `raiseLevel` with the method "average" fills each empty level of the
  class. The popup must not do that: an older level with no hit points
  stays as it is.

Scenarios:

* **Given** a Bard 1, **when** the page opens for level 2, **then**
  "Average" is picked.
* **Given** a Bard 2 whose level 2 has the average, **when** the page
  opens, **then** "Average" is picked and the row "From the d8" says 5.
* **Given** a Bard 2 whose level 2 was rolled, **when** the page opens,
  **then** nothing is picked and the step "Hit points" has the mark 1.
* **When** the user types 9 for a d8, **then** the hit points of the level
  do not change.
* **Given** a Fighter 4 whose level 3 has no hit points, **when** the
  player picks "Average" for level 5 and ends the popup, **then** level 3
  still has none.
* **Given** a Bard 2 with Constitution 14 whose level 3 has no hit points
  set, **when** the player ends the popup, **then** the maximum rises by 2
  and the builder marks the level as open.
* **Given** a Fighter 3 with Constitution 15, **when** the player puts one
  point in Constitution at level 4, **then** the maximum rises by 4 more,
  one for each level.

## Class choices

Each choice has its heading with the left mark, then the control of the
builder. When the options have a text, the control is a `ListPanel`: the
options at the left, the text of the current one at the right, and the
button "Choose Archery" under the text ([The text of an
option](#the-text-of-an-option)). In a choice of more than one pick, a
picked option has "Remove Quickened Spell" in its place. In a choice of
one pick, the picked option has the text "Chosen" there.

When the page opens, each list shows the text of its pick, or of its
first option when it has none. The focus stays on the heading of the page.

On a phone the list is narrow, as in the
[builder](character-builder.md#a-narrow-page): a tap on an option opens its
text in a dialog. Remove closes the dialog too. When the pick asks a
question first, the dialog stays open until the answer is yes.

A choice whose options have no text keeps the control of the builder.
These are Favored Enemy, Favored Terrain and the dragon ancestors.

A pick that opens another choice of the class shows it on this page, under
the first one. A new pick that takes other picks with it asks first, as in
[A change that removes picks](character-builder.md#a-change-that-removes-picks).

Scenarios:

* **When** a Sorcerer 2 levels up to 3, **then** the page has Metamagic
  with "Choose 2", and the text of Careful Spell shows beside the list.
* **When** a Ranger 1 levels up to 2, **then** Fighting Style shows as a
  list with the text of each style.
* **Given** the text of Careful Spell open on a phone, **when** the user
  taps "Choose Careful Spell", **then** the text closes and Careful Spell
  has the check in the list.
* **Given** the text of an option open on a phone and a pick that asks a
  question, **when** the user clicks Cancel, **then** the text stays open.
* **Given** the same question, **when** the user agrees, **then** the text
  closes.

## The text of an option

New players do not know the options by name, so each option shows its text
where the player picks it.[^orc-590]

| Option | Text |
|---|---|
| A subclass | Its sentence, a table of its features by level, then each feature with its level and full text |
| A Metamagic option, a fighting style, a pact boon, a Hunter pick, another option with a text in the feature of its class | That text |
| An invocation | Its prerequisite and its text |
| A spell | The spell view of the Spells panel |
| A feat | The detail panel of the [Feats step](character-builder.md#the-feats-step) |
| An option of a pack | The text of its record |

* The table of a subclass has the feature names of the SRD text. The
  engine names some features differently, for example "Skill Proficiency"
  for Bonus Proficiencies.
* The table of a pack subclass is that of the subclass dialog in the
  builder, because its record does not list its choices as features.
* An option with no text of its own shows only its name.
* When a text file cannot load, the choice gets the control of the
  builder, so the player can still pick. The lists of a replacement then
  show the names of the invocations with no text.

Scenarios:

* **When** the user clicks College of Lore in the list, **then** the panel
  shows its sentence, the table with the levels 3, 6 and 14, and "Bonus
  Proficiencies" with "Level 3" and its full text.
* **Given** a pack subclass, **when** the user clicks it, **then** the
  panel shows the text from the pack.
* **When** the user clicks an invocation with a prerequisite in its list,
  **then** the panel shows the prerequisite and the text.
* **Given** a text file that does not load, **when** the page opens, **then**
  the choice has the control of the builder and a pick works.

## ASI or Feat

The whole choice is on one page.[^orc-586]

* At the top are the two cards "Ability Score Improvement" and "Feat".
* The first card shows the ability boxes with plus and minus for the 2
  points, as "Points from other sources" of the
  [Ability scores step](character-builder.md#the-ability-scores-step). A
  score stops at 20.
* The second card shows the list of feats with the detail panel of the
  Feats step. An ability point that the feat gives is placed on this page
  too.
* A feat that gives a skill or a spell to pick adds the page
  Proficiencies or Spells.
* The left mark of the page counts the first choice, then the points or
  the feat.

Scenarios:

* **Given** the card "Ability Score Improvement", **when** the user adds
  one point to Charisma, **then** the page says "Choose 1".
* **Given** Charisma 20, **when** the page shows the ability boxes, **then**
  the plus button of Charisma is disabled.
* **Given** the card "Feat", **when** the user picks a homebrew feat that
  gives one ability point and a skill, **then** the point is placed on this
  page, and "Proficiencies" shows in the rail with the mark 1.

## Proficiencies

The page has the skill, Expertise, tool and language choices of the new
level, with the controls of the
[Proficiencies step](character-builder.md#the-proficiencies-step). The list
"Already has" of that step does not show here.

Scenarios:

* **When** a Rogue 5 levels up to 6, **then** the page has the two new
  Expertise picks, and the two from level 1 are not options.
* **When** a Ranger 5 picks giants as the favored enemy of level 6,
  **then** the page shows with one language to pick.

## Spells

* Each list of new spells has its heading with the left mark, the names of
  the new picks, and the button "Add new spell", or "Add new spells" when
  the level gives more than one. The builder keeps "Add spells".[^orc-590]
* The button opens the "Add spells" popup of the
  [builder](character-builder.md#the-spells-and-equipment-steps) on top.
  Its count is that of the new level. The old picks of the list are not in
  it. The one exception is the spell that a replacement takes away, which
  shows locked ([The control](#the-control)). A spell that the character
  knows from another list, for example in Magical Secrets, shows locked
  with the reason of the builder.
* New invocations have the same form: their names, and "Add new
  invocation" or "Add new invocations". The button opens a wide dialog
  with the list, the prerequisite and the text of each invocation, and
  "Done".
* Below the list that it belongs to is the optional replacement. The
  rituals of a new Book of Ancient Secrets come below that.

Scenarios:

* **When** a Wizard 2 levels up to 3, **then** the button says "Add new
  spells" and the heading says "Choose 2".
* **When** a Bard 2 levels up to 3, **then** the button says "Add new
  spell".

# Replacing a spell or an invocation

At a new level, a player can replace one spell that the character knows
with another, and a warlock can also replace one invocation (SRD 5.1). It
is an optional part of the page Spells.[^orc-588]

## When a replacement is possible

* The class that gets the level has a list of known spells, and the list
  has a pick from before the level. For the SRD classes this starts at
  bard 2, sorcerer 2, warlock 2 and ranger 3. For invocations it starts at
  warlock 3.
* A homebrew class or subclass with a list of known spells gets it too.
* The first level of a new class has no replacement.
* A list with more picks than its maximum, as an import can have, has no
  replacement. The new pick would have no room.
* The limit is one spell for each level, and for a warlock also one
  invocation. The engine allows any number, so the popup holds the limit.
* Cantrips, Metamagic options and the spells of Magical Secrets have no
  replacement.
* The page Spells shows also when the replacement is the only thing on it,
  as for Ranger 6. That is so at 22 of the 75 levels of the four classes
  that have it. The page then has no mark in the rail, and one click on
  Next skips it.

Scenarios:

* **When** a Ranger 5 levels up to 6, **then** the page "Spells" shows
  with only "Replace a spell".
* **When** a Bard 1 is the new class of a Fighter, **then** the page
  "Spells" has no "Replace a spell".

## The control

* The heading is "Replace a spell" with the muted word "Optional" at its
  right.
* Under it are two boxes with an arrow between them: "Spell to replace"
  and "New spell". Each has the name of its pick, or "None", and a button
  "Choose", or "Change" after a pick. For a screen reader, the name of the
  button has its box: "Choose: Spell to replace", "Change: New spell".
* A button opens the list with the text of each spell. "Spell to replace"
  has the known spells from before the level, not a new pick of the same
  level. "New spell" has the options of the list at the new level, so the
  engine limits them to the spell levels of the class.
* Nothing changes until both sides have a pick. Then the old name is
  struck out. The button "Keep the old spell" under the boxes takes the
  replacement back, and it is disabled while both boxes say "None".
* In the list for "New spell", a spell that cannot be the new one has a
  lock and a reason: "You know this spell already." or "This is the spell
  you replace." A spell that the character cannot take has the reason of
  the builder.
* The user can pick the new spell first. If they then learn that same
  spell from "Add new spell", "New spell" goes back to "None".
* The spell that goes also cannot come back as a new pick of the same
  level. In the list of "Add new spell" it has the lock and "This is the
  spell you replace."
* The part for an invocation is the same, with these texts: "Replace an
  invocation", "Invocation to replace", "New invocation", "Keep the old
  invocation", "You know this invocation already." and "This is the
  invocation you replace."
* In the engine, a replacement is `deselect` and then `select`. A full
  list refuses the other order.
* A class can have two lists of known spells, but only with a homebrew
  subclass. The part then shows below each list. After a pick in one part,
  the buttons "Choose" of the other are disabled, and that part says "You
  can replace only one spell at each level." "Keep the old spell" in the
  first part enables them again.

Scenarios:

* **Given** Sleep picked under "Spell to replace" and nothing under "New
  spell", **when** the user opens the Summary, **then** it has no
  "Replaced spell".
* **Given** Sleep and Shatter, **when** the user clicks Level up, **then**
  the character knows Shatter and not Sleep, and the number of known
  spells is that of the level.
* **Given** Sleep and Shatter, **when** the user clicks "Keep the old
  spell", **then** both boxes say "None" and the character keeps Sleep.
* **Given** Sleep under "Spell to replace", **when** the user opens "Add
  new spell", **then** Sleep has a lock and "This is the spell you
  replace."
* **Given** a Bard who knows Charm Person, **when** the user opens the list
  for "New spell", **then** Charm Person has a lock and "You know this
  spell already."
* **Given** a Warlock with Agonizing Blast, **when** the user replaces it
  with Devil's Sight and ends the popup, **then** the character has Devil's
  Sight and not Agonizing Blast.
* **Given** a homebrew subclass with a list of known spells and picks from
  before, **when** its class gains a level, **then** "Replace a spell"
  shows for that list.
* **Given** a homebrew subclass with two lists of known spells, **when** the
  user picks a "Spell to replace" for one list, **then** the buttons of the
  other list are disabled, with "You can replace only one spell at each
  level."

## An invocation with its own picks

Book of Ancient Secrets has two rituals of its own. When the second side
of such a replacement is picked, the app asks first, by
[A removal](page-rules.md#a-removal). The question has the form of the
builder: the title "Replace Book of Ancient Secrets with Devil's Sight?",
the line "This removes these picks:" with the rituals, and the buttons
Cancel and Replace.

The new invocation can also be Book of Ancient Secrets, with rituals that
the user has already chosen for it. The same question comes when the user
then changes one of the two sides, or clicks "Keep the old invocation".

Scenarios:

* **Given** Book of Ancient Secrets with the ritual Alarm, **when** the
  user picks Devil's Sight as the new invocation, **then** the question
  lists Alarm.
* **Given** that question, **when** the user clicks Cancel, **then** "New
  invocation" says "None".
* **Given** Book of Ancient Secrets as the new invocation, with the ritual
  Alarm, **when** the user clicks "Keep the old invocation", **then** the
  question lists Alarm.

# What happens in play

The SRD says that a level raises the hit point maximum. It does not say
what happens to damage or to what is spent.[^orc-584] These are the rules
of the app.[^orc-587]

## Current hit points

* The current hit points rise by the same number as the maximum. The rise
  has each part: the die, the Constitution modifier, and a higher
  modifier on the older levels.
* A character with full hit points stays full.
* A character at 0 hit points stays at 0 and keeps the death saves. A level
  is not healing.
* The maximum does not fall. A level with no hit points set counts the
  average of the die, and a level gives at least 1 hit point, also with a
  negative Constitution modifier.
* With exhaustion 4 or 5, the sheet shows half the maximum. The current
  hit points rise by the rise of that halved number.
* The plus button of the builder does not change the current hit points.
  Only the popup does.

Scenarios:

* **Given** a Cleric 5 at 28 of 38 hit points, **when** level 6 raises the
  maximum to 45, **then** the character has 35 of 45.
* **Given** a character with full hit points, **when** the level is done,
  **then** it has the new maximum.
* **Given** a character at 0 hit points with one failed death save,
  **when** the level is done, **then** it is at 0 with one failed death
  save.
* **Given** exhaustion 4 and 15 of 19 hit points, a halved maximum of 38,
  **when** the maximum rises to 45, **then** the character has 18 of 22.

## Spent slots, uses and hit dice

* What is spent stays spent. What the level adds is ready to use: a new
  slot, a new use, the new hit die.
* Each spent slot keeps its kind. Spent pact slots stay spent pact slots
  when Pact Magic moves to a higher slot level, and when a second class
  brings other slots. The popup reads the spent count of each slot group
  before the level, and writes the same counts with the groups of the new
  level. A count never goes above the slots of its group.
* Known limit: after a lower level in the builder, the record can have more
  spent uses or hit dice than the character has. The new use or hit die is
  then spent too, as in the builder.
* The builder keeps the small error of
  [When the number of slots changes](spells-panel.md#the-record)
  until the port, which stores pact slots apart.

Scenarios:

* **Given** a Warlock 4 with both pact slots spent, **when** the level is
  done, **then** the Warlock 5 has two 3rd-level pact slots, both spent.
* **Given** a Warlock 2 with one of two pact slots spent, **when** the
  character takes Wizard 1, **then** it has one pact slot spent and each
  1st-level Wizard slot free.
* **Given** a Monk 4 with 3 of 4 ki points spent, **when** the level is
  done, **then** it has 3 of 5 spent.

## What does not change

Temporary hit points, conditions, exhaustion, inspiration, prepared spells
and concentration do not change. The concentration mark stays also when a
replacement takes its spell away, as the
[Sheet interactivity spec](sheet-interactivity.md#concentration) says for
a spell that is no longer known.

Scenarios:

* **Given** a concentration on Faerie Fire, **when** the level replaces
  Faerie Fire with Shatter, **then** the mark on Faerie Fire stays.
* **Given** 5 temporary hit points, the condition Poisoned and inspiration,
  **when** the level is done, **then** the character still has them.

# The Summary

The last page lists everything that changes on the sheet. It is the only
place with this list.[^orc-589]

The list compares the sheet of the open character with the sheet of the
draft, after the rules of [What happens in play](#what-happens-in-play).
It does not say why a value moves. Nothing is in it twice. It is one
column with these groups, in this order. A group with nothing in it does
not show:

1. New features
2. Features that scale
3. Spells and slots
4. Numbers
5. Proficiencies

Scenarios:

* **When** the Summary of a Barbarian 5 opens, **then** the groups are "New
  features" and "Numbers", and no other heading shows.

## Choices that are left

Above the list, a box with one or two lines shows when a choice is open.

* For the new level: "Still to choose: Spells. You can also choose later
  in the character builder." Each page name in it opens its page. Hit
  points that are not set count.
* For earlier levels: "Choices from earlier levels are still open. Open
  the character builder". The last sentence is a link to the first step of
  the builder with an open choice. It closes the popup, so it asks first
  when there are picks to lose.
* The choices of the Equipment and Description steps do not count.

Scenarios:

* **Given** no spell and no hit points picked, **when** the Summary opens,
  **then** the line says
  "Still to choose: Hit points, Spells. You can also choose later in the
  character builder."
* **Given** each choice of the level made and none open before, **when**
  the Summary opens, **then** no box shows.
* **Given** each choice of the level made and one skill open from level 1,
  **when** the Summary opens, **then** the box has only the line about
  earlier levels.
* **Given** only a starting equipment choice open, **when** the Summary
  opens, **then** no box shows.
* **Given** a College of Lore pick, **when** the user clicks "Open the
  character builder", **then** the question "Stop leveling up?" shows
  first.

## New features

* Each new feature has its name and its full text, open. The names and the
  texts are those of the SRD.
* A long text is cut, with "Show all" under it, as on the sheet
  ([The text of a feature](features-and-traits.md#the-text-of-a-feature)).
* The picks of the player are here: a subclass with its sentence, a feat,
  a fighting style, an invocation.
* A gain that has no entry on the sheet is here too, by its name in the
  class text at that level, for example Extra Attack, Unarmored Movement,
  Purity of Body, Slippery Mind, Primal Champion and Improved Critical. A
  homebrew class has no such text, so only the number that changes shows.
* A feature that is only the choice itself does not show: Ability Score
  Improvement, Expertise, Magical Secrets, Additional Magical Secrets,
  Bonus Proficiencies, Mystic Arcanum, Bonus Cantrip, Additional Fighting
  Style, the line that names the subclass choice, and a feature with the
  name of a choice of the level, such as Fighting Style or Metamagic. What
  the player picked shows in its place.
* The features are in the order of the class text, then those of the
  subclass. A feature that is not in these texts comes last.

The app finds the full text in this order:

1. The feature of the class or subclass with the same name. A curly and a
   straight apostrophe are the same. This finds 122 of the 143 SRD
   features of the engine.
2. For a pick with its own name, the file of invocations or of feats, or
   the part of the parent feature that names it, such as Archery in
   Fighting Style. The sheet also has features that are such a part, for
   example Flurry of Blows in Ki. Ki then leaves that part out. Where the
   SRD text has no such parts, as for the two uses of Empty Body, the one
   SRD feature shows in their place.
3. For a homebrew feature, and for each other feature, the text that the
   sheet has.

When the text file does not load, each feature shows the text of the
sheet.

Scenarios:

* **When** a Fighter 4 levels up to 5, **then** "New features" has "Extra
  Attack" with its full text.
* **Given** a homebrew feature, **when** the Summary opens, **then** the
  text of the sheet shows under its name.
* **Given** a text of 900 characters, **when** the Summary opens, **then**
  the text ends with "…" and "Show all" is under it.
* **Given** a class text file that does not load, **when** the Summary
  opens, **then** each new feature has the text of the sheet.
* **When** a Paladin 1 levels up to 2 and picks Protection, **then** "New
  features" has Protection, Spellcasting and Divine Smite, in this order.
* **When** a Fighter 2 levels up to 3 and picks Champion, **then** "New
  features" has Champion with its sentence, and then Improved Critical.
* **When** a Monk 1 levels up to 2, **then** Ki and Flurry of Blows each
  have their own text, and the text of Ki does not have that of Flurry of
  Blows.

## Features that scale

A feature that the character has and whose facts change shows each fact
that changes. The old value is struck out, and the new one is bold after
it: "Extra damage ~~2d6~~ **3d6**". A screen reader reads "from 2d6 to
3d6", so the change does not depend on the look.

* The app compares the
  [facts of the feature](features-and-traits.md#the-facts-of-a-feature)
  before and after the level (ORC-543). The text of a feature does not
  change with the level. A homebrew feature has no facts, so it does not
  show here.
* A fact that the level adds to a feature shows only its value.
* A fact whose change is a line in [Numbers](#numbers) is not here: the
  attacks, the speed, the hit point maximum, the damage of an Unarmed
  Strike, and a save DC that changes with the save DC of the class.
* A feature whose change is a count is not here. Its count is a line in
  [Numbers](#numbers). That is also true for a feature that a resource
  replaces on the sheet (`resources.replaced`).

Scenarios:

* **When** a Rogue 4 levels up to 5, **then** Sneak Attack has the fact
  "Extra damage" with 2d6 struck out and 3d6 in bold.
* **When** a Fighter 10 levels up to 11, **then** the attacks are in
  "Numbers", and Extra Attack is not in "Features that scale".
* **When** a Monk 4 levels up to 5, **then** "Ki points" is in "Numbers"
  as 4 → 5 and not in "Features that scale".

## Spells and slots

One line for each of these, when it changes:

* "New cantrip" or "New cantrips", and "New spell" or "New spells", with
  the names.
* "Replaced spell" and "Replaced invocation", with the old name and the new
  name: "Sleep → Shatter". The new invocation is then not also a new
  feature.
* "Always prepared", with the names.
* "3rd-level spells to prepare from", for a class that prepares from its
  whole list. The line has the number of spells, "17 spells", and opens to
  the names. The spells that are always prepared do not count: they have
  their own line.
* "Spells you can prepare", with the old and the new number.
* "3rd-level slots", with the old and the new number.
* "Pact slots", for example "2 of 2nd level → 2 of 3rd level".

Scenarios:

* **When** a Life Cleric 4 levels up to 5, **then** "Always prepared" has
  Beacon of Hope and Revivify, the line "3rd-level spells to prepare from"
  says "17 spells", and a click shows their names.
* **Given** Sleep replaced by Shatter, **when** the Summary opens, **then**
  "Replaced spell" says "Sleep → Shatter", and Shatter is not in "New
  spell".

## Numbers

One line for each kind of number that changes:

* Hit point maximum, current hit points, hit dice, proficiency bonus,
  attacks with the Attack action, ability scores, saving throws, skills,
  tools, passive Perception, initiative, Armor Class, each speed, attack
  bonuses, damage, spell save DC and spell attack bonus.
* Each resource by its name, "Ki points: 4 → 5", and the count of each
  other feature, "Uses of Indomitable: 1 → 2". A count that the sheet
  shows as a pool has only the name of its feature, "Lay on Hands: 5 →
  10".
* "Damage" has the weapons, the Unarmed Strike of a monk, the special
  attacks such as Breath Weapon, and the cantrips that attack, which grow at character
  levels 5, 11 and 17. The sheet shows each of them in Attacks.
* Each other value of a resource that changes, with the name of the
  resource first: "Bardic Inspiration die", "Wild Shape max CR", "Rage
  damage".
* The rest rules of a resource, when they change, in the words of the tag
  on the sheet: "Bardic Inspiration recharge: Long rest → Short rest, Long
  rest".
* A speed that is not the only one has its name on the sheet: "Speed
  (unarmored)", "Speed (Hide armor)".

A kind with one change shows the old and the new value in its line. A kind
with more changes shows how many, and opens to each value:

| The values | The line |
|---|---|
| Ability scores, saving throws, skills, tools and spell numbers that rise | "18 scores increased" |
| Attack bonuses or damage that rise | "3 attacks increased" |
| One or more of them go down, or are new | "3 values changed" |

A new value with nothing before it shows alone, with no arrow.

Scenarios:

* **When** a Bard 8 levels up to 9, **then** the line "Skills" says "18
  scores increased", and a click shows 18 skills with their old and new
  bonus.
* **When** a Monk 4 levels up to 5, **then** "Damage" has the Unarmed
  Strike with 1d4 changed to 1d6.
* **When** only Charisma rises, **then** the line "Ability scores" says
  "Charisma 16 (+3) → 18 (+4)".
* **Given** a Wizard 4 with one spell save DC, **when** Cleric 1 raises it
  and adds a second one, **then** the line "Spell save DC" says "2 values
  changed".
* **When** a Paladin 5 levels up to 6, **then** the line "Lay on Hands"
  says "25 → 30".
* **When** a Druid 3 levels up to 4, **then** the line "Wild Shape max CR"
  says "1/4 → 1/2".
* **When** a Bard 4 levels up to 5, **then** the line "Bardic Inspiration
  recharge" says "Long rest → Short rest, Long rest".

## Proficiencies

A line each for new skills, Expertise, saving throws, tools, languages,
weapons and armor, and for new resistances and immunities. Each has the
names.

Scenarios:

* **When** a Rogue 5 levels up to 6 and picks Expertise in Thieves' Tools,
  **then** the line "Expertise" has Thieves' Tools, and "Numbers" has no
  line "Tools".
* **Given** a Wizard who takes Fighter 1, **when** the Summary opens,
  **then** the group has "Weapons" and "Armor" with what a second class
  gets, and no saving throws.

# The note with Undo

After the end, a yellow note at the place of the
[status toast](sheet-interactivity.md#the-status-toast) says "Wren
Calloway is now level 3." The level is the character level. The note has an
Undo button and an X. It shows on the sheet and in the builder, where the
level was made.[^orc-587]

* **Undo** puts back the whole character from before the level: its
  choices, its play state and its custom content. A level that is lowered
  in the builder cannot do this, because it does not bring back a replaced
  spell. Undo is one change and saves as one.
* After Undo, the status toast says "Level up undone." A popup that opens
  after that starts empty.
* **The note has no timer.** It stays until the next change to the
  character, its X, or a move to another page. A step of the builder is
  not another page.
* A change is each write to the record that the user asks for: damage, a
  spent slot, a prepared spell, a pick in the builder, a new order in
  Features & traits. To read is not a change. To open or close a feature
  does not end the note, although the record keeps which features are
  closed.
* An action that leaves the character the same, such as damage of 0, does
  not end the note.
* A dialog that opens leaves the note in its place. When it closes with no
  change, the note is still there. While the Level up popup is open, the
  note hides. It shows again when the popup closes with no new level.
* A new level replaces the note and its Undo. Only the last level has one.
* The note uses the place of the concentration note. A level is the next
  action, so it takes a concentration note away. The next damage ends the
  note of the level, and the concentration note can show.
* The copy for Undo is in memory. A reload ends the note.
* The name of Undo for a screen reader is "Undo the level", and the name
  of the X is "Dismiss the level up note".

The status toast hides after 6 seconds, and the note does not. A cast is
quick to do again, and a level is not.

Scenarios:

* **Given** the note, **when** one minute goes by and the user opens a
  feature, **then** the note is still there.
* **Given** the note, **when** the user prepares a spell, **then** the note
  goes away.
* **Given** the note, **when** the user takes damage of 0, **then** the note
  is still there.
* **Given** the note, **when** the user opens the Short rest dialog and
  cancels it, **then** the note is still there.
* **Given** a level with Sleep replaced by Shatter, **when** the user
  clicks Undo, **then** the character is a Bard 2 who knows Sleep, with
  the hit points and the spent slots from before, and the toast says
  "Level up undone."
* **Given** the note on the sheet, **when** the user goes to the builder
  and back, **then** the note is gone.
* **Given** a level that made a Fighter 3 / Rogue 2 a Rogue 3, **when** the
  popup closes, **then** the note says "level 6."
* **Given** a feat that the player customized in the popup, **when** the
  user clicks Undo, **then** the custom copy is gone from the character.
* **Given** the note, **when** the user opens the Level up popup and closes
  it with Escape, **then** the note hides and shows again.
* **Given** the note of level 3, **when** the user levels up to 4, **then**
  the note says "level 4." and its Undo gives level 3.
* **Given** the concentration note, **when** a level is done, **then** the
  note of the level is in its place.
* **When** the user clicks the X of the note, **then** the note goes away
  and the character keeps the level.

# Keyboard and screen reader

* The popup is a dialog, and its title is its name. When it opens, the
  focus goes to the heading of the page.
* After Next, Back or a step of the rail, the page is at its top and the
  focus is on its heading.
* The rail is a navigation with the name "Pages". The mark of a step is in
  its name: "Spells, choose 1".
* A card of the page Class is a toggle button with a pressed state.
* After Choose or Remove on the page Class choices, the focus goes to the
  button that takes its place, or to the text "Chosen". On a phone, where
  the text of the option closes, it goes to the option in the list.
* A line of the Summary that opens is a button with `aria-expanded`.
* An arrow between two values reads "to".
* "Show all" reads "Show all of Cutting Words".
* The note is in a polite live region. Undo and the X are outside it.
* After the end, the focus goes to the Level up button that opened the
  popup. At level 20 the button is disabled and still takes the focus.
* After Undo or the X of the note, the focus goes back to where it was
  before it went into the note, as in
  [Undo a cast](sheet-interactivity.md#undo-a-cast). When that element is
  gone, for example in the block of a class that Undo removes, it goes to
  the heading of the page or of the step.
* Each control is 40px high or more on a phone.

Scenarios:

* **When** the user clicks Next, **then** the focus is on the heading of the
  next page and the page is at its top.
* **When** the user chooses Careful Spell, **then** the focus is on
  "Remove Careful Spell".
* **When** a screen reader reads the rail step of a page with one spell
  left, **then** it says "Spells, choose 1".
* **Given** the popup from the sheet, **when** the level is done, **then**
  the focus is on Level up.

# Speed

The popup builds the draft again after each pick. A pick shows the busy
state of
[A pick that is on its way](character-builder.md#a-pick-that-is-on-its-way),
and so does the Level up button until the popup is there. The app builds
the list of the Summary only when that page opens.

These are the times from the click to the frame that shows the result
(ORC-611; ORC-615 measured the spell pick and the list of new spells
again). Each is a median, from the production build in headless Chromium
in a cloud container. The two phone columns are the same machine with the
processor slowed down 4 and 6 times, not a real phone.

| Step | Desktop | Phone, 4 times slower | Phone, 6 times slower |
|---|---|---|---|
| Open the popup, the first time after a page load | 0.4 s | 1.4 s | 2.1 s |
| Open the popup again | 0.05 s | 0.2 s | 0.3 s |
| Pick another class | 0.1 s | 0.5 s | 1.1 s |
| Pick a subclass | 0.1 s | 0.7 s | 0.8 s |
| Pick a spell | 0.1 s | 0.5 s | 0.6 s |
| Raise an ability score | 0.1 s | 0.3 s | 0.4 s |
| Open the list of new spells of a replacement | 0.1 s | 0.3 s | 0.4 s |
| Open the Summary | 0.02 s | 0.1 s | 0.1 s |
| End the level | 0.05 s | 0.2 s | 0.3 s |
| Undo | 0.04 s | 0.1 s | 0.1 s |

* The first opening is slow because the engine builds its options for the
  character one time after a page load.
* After the pick of a spell, the popup checks which of the other spells the
  character can still take. It asks the engine only about the spells that
  the character already knows, because the engine refuses no other spell.
  Before ORC-615 it asked about each spell of the list. In the same test,
  a Wizard 6 then took 0.3 s, 1.6 s and 2.5 s. A Wizard 12 has a longer
  list: 0.8 s, 4.2 s and 8.2 s before, and 0.1 s, 0.5 s and 0.8 s now. The
  Spells step of the builder and the list of new spells of a replacement
  have the same check.

# What 2024 needs

A 2024 character has no Level up button from this project. The pages, the
draft, the Summary and Undo fit both editions. These parts are for later:

* **Hit points.** A level gives at least 1 hit point (SRD 5.2.1 p. 23).
  SRD 5.1 has no such minimum.
* **The subclass** is at level 3 for each class.
* **ASI or Feat.** The Ability Score Improvement is a feat. The page
  becomes one list of feats. Level 19 gives an Epic Boon feat, which can
  take a score to 30.
* **Weapon Mastery** is a class choice. A long rest can change it, and a
  level does not.
* **A replacement is a kind of pick**, with its own limit and its own list
  of options. Build it that way now, and not as two fixed fields for a
  spell and an invocation. In 2024 the kinds are a cantrip, a prepared
  spell, an invocation, a Metamagic option, a Mystic Arcanum spell of the
  same level, the Fighting Style feat of a fighter, and a spell of Magic
  Initiate at any new level.
* **Prepared spells.** A 2024 bard, sorcerer or warlock chooses its
  prepared spells when it gains a level. The rise is then a pick on the
  page Spells, and not only a line in the Summary.
* **Two limits of a replacement.** An invocation cannot go while another
  invocation needs it (p. 71). A bard from level 10 can take the new spell
  from the cleric, druid and wizard lists too (p. 33).
* **Features that scale.** The text of a 2024 feature does not change with
  the level. The Sneak Attack dice, the Bardic Inspiration die and the
  Rage damage are only in the class table (`table[].columns`), so the
  Summary must read them from there.
* **Special attacks.** The app reads the attack bonus, the save DC and the
  damage of a special attack from the text that it writes for a 2014 one.
  The 2024 text has another form, so its changes do not show in
  [Numbers](#numbers) yet.
* **Casters with the same name.** A paladin can have two casters named
  "Paladin" in the sheet data. The Summary must compare them by more than
  the name.
* **Play state.** A 2024 character has none in the app yet, so the rules
  of [What happens in play](#what-happens-in-play) wait for it.

# The 2014 port

The port replaces the engine of the app while this project runs. These
parts change at its cutover:

* The full text of a feature and its level come from the content of the
  engine. The port deletes `compendium/srd-text.ts` and
  `compendium/srd/*.json`. Read the texts through one module, so that only
  that module changes.
* `setClassLevel` takes a level and its hit point method, and
  `previewChange` gives the picks that a change removes.
* The play state stores pact slots apart, so the rule for the kind of a
  spent slot needs no work.

# Changes to other specs

These changes are in the same pull request as this document:

**[Character builder spec](character-builder.md)**

* § Scope and § Out of scope: "The Level up wizard" is no longer a later
  project.
* § The class block: the header has the Level up button.

**[Sheet interactivity spec](sheet-interactivity.md)**

* § The status toast: the note of a level, which has no timer.
* § Undo a cast: the Undo of a level, which puts back the whole character.
* § The Rest button: Level up is between Rest and Edit, and the row takes
  two lines on a phone.

**[Spells panel spec](spells-panel.md)**

* § How a sheet change saves: a level has an Undo too.
* § The record, under Spent spell slots: the popup keeps the kind of each
  spent slot, and the builder does not.

**[Page rules](page-rules.md)**

* § A control that cannot act: the tooltip of the Level up button.
* § A removal: the Undo of a level.

**`GLOSSARY.md`:** the terms Level up, Replacement and Summary.

The [Theme spec](theme.md) changes with the code, in the build tickets of
the button and of the popup. Its derived files follow each change of it, so
the change comes when the parts exist:

* § Action row: Level up between Rest and Edit, and two lines on a phone.
* § Controls: the tooltip of a disabled button, and a Dialog with a step
  rail and a fixed height.
* § Controls, the icon table: `up` is also the icon of the Level up button
  on the sheet.

# Build order

The build tickets are in the milestone Build of the Linear project "Level
up wizard". Linear holds the blockers. When Linear and this list disagree
about the order, Linear wins.

1. **The rules.** A module for one level with no UI: the new choices of the
   level, the pages, the hit points, the replacement, and the character at
   the end with its play state. A second module for the comparison of two
   sheets.
2. **The draft.** The controls of the builder take their character from one
   place, so that they work on a draft. The builder does not change for the
   user.
3. **The popup.** The frame with its rail, the buttons on the sheet and in
   the class block, the tooltip, the pages Class and Hit points, the
   Summary with the lines of numbers, the questions, and the end. A level
   with no choice then works from start to end.
4. **The choices.** Class choices with the text of each option. ASI or
   Feat, and Proficiencies. Spells and invocations. The replacement.
5. **The Summary in full.** New features with their full text, features
   that scale, spells and slots, proficiencies.
6. **The note with Undo**, on the sheet and in the builder.
7. **The last pass.** The phone layout, the keyboard, an end-to-end test,
   and the docs.

The button ships in step 3. Until step 4 is done, a level with choices can
end with them open, and the builder shows them, as after the plus button.

# Choices that no round asked

The PR of this document points the owner to this list. Each is the
smallest choice that agrees with the written rules. The owner chose
the new texts "Level up undone.", "3 attacks increased" and "3 values
changed" on two cards of ORC-591 (2026-12-23).

1. The reason in the tooltip also for a character with no class and in the
   class block, and after a tap on a phone. The owner chose the tooltip
   for level 20 on the sheet.
2. The `up` icon on the sheet button, as in the prototype. Its first
   meaning is the sort mark of a table.
3. The class with the highest level is picked first.
4. "Multiclass" does not show when the character has each class.
5. The question before an invocation with its own picks goes, in the words
   of the builder.
6. A rolled number alone does not make the popup ask before it closes.
7. "Open the character builder" goes to the first step with an open
   choice. It closes the popup, so it asks first when there are picks.
8. The note of a level hides while the Level up popup is open, and stays
   while another dialog is open.
9. A closed or opened feature does not end the note. A new order of the
   features does.
10. The note of a level takes the place of the concentration note.
11. The picked invocation shows as a new feature in the Summary.
12. A resource whose die or damage changes has a line for it in Numbers.
13. An older level with no hit points makes the page Hit points wait, as a
    rolled level does.
14. "Unnamed character" in the texts for a character with no name.
15. After Undo, the focus goes back to where it was before the note.
16. The damage of special attacks and of cantrips is in the line "Damage".
17. The popup gives a wizard two new spells for the level, also when the
    spellbook has more than its minimum.
18. The changes to the Theme spec go with the build tickets.

# Out of scope

* More than one level in one run.
* Experience points, and a mark on the button when they are enough.
* A Level down button on the sheet. The builder lowers a level.
* A level for a 2024 character.
* The replacement of a Magical Secrets spell. The SRD counts such a spell
  as a bard spell, so a bard could replace it. The engine keeps it in a
  list of its own.
* The texts of options in the builder. The builder still shows only the
  names of invocations and Metamagic options.
* The critical range of the Champion on the sheet
  ([ORC-593](https://linear.app/orc-alchemy/issue/ORC-593)).
* Channel Divinity on a character whose second class is Paladin 1
  ([ORC-592](https://linear.app/orc-alchemy/issue/ORC-592)).
* Backward compatibility with the old app.

[^orc-581]: Map: Level up wizard, <https://linear.app/orc-alchemy/issue/ORC-581/map-level-up-wizard>
[^orc-582]: Which choices each new level opens, and how the app can tell them from the old ones, <https://linear.app/orc-alchemy/issue/ORC-582>
[^orc-584]: What the rules say about gaining a level, and what happens to hit points, slots and uses in play, <https://linear.app/orc-alchemy/issue/ORC-584>
[^orc-585]: Where the Level up button is, and how it works beside the plus button of the builder, <https://linear.app/orc-alchemy/issue/ORC-585>
[^orc-586]: The pages of the popup: their order, and what happens with choices that are left, <https://linear.app/orc-alchemy/issue/ORC-586>
[^orc-587]: Hit points at a level up, and what happens to damage, spent slots and spent uses, <https://linear.app/orc-alchemy/issue/ORC-587>
[^orc-588]: Replacing a known spell or an invocation at a level, <https://linear.app/orc-alchemy/issue/ORC-588>
[^orc-589]: The list of changes: what it holds, how it groups, and when the player sees it, <https://linear.app/orc-alchemy/issue/ORC-589>
[^orc-590]: Prototype the Level up popup, <https://linear.app/orc-alchemy/issue/ORC-590>
