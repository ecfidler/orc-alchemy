---
type: Reference
title: Spells panel spec
description: The settled design of the Spells panel on the character sheet - the popup with the spell list and the spell text, prepared spells, spent spell slots in the panel and on the sheet, Pact Magic slots, how a sheet change saves, the spell records, and the run order of the build tickets.
tags: [design, sheet, spells]
status: stable
generated: { by: claude-code/agent, at: 2026-12-25T09:00:00Z }
resource: https://linear.app/orc-alchemy/issue/ORC-262/map-the-spells-panel
sources:
  - id: orc-262
    resource: https://linear.app/orc-alchemy/issue/ORC-262/map-the-spells-panel
    title: "Map: the Spells panel (the decisions index)"
---

# Purpose

This document is the spec for the project "Spells panel" of Alchemy 5e. The
build tickets in Linear build what it describes. It collects the decisions
of the map
[Map: the Spells panel](https://linear.app/orc-alchemy/issue/ORC-262/map-the-spells-panel).[^orc-262]
Each decision is in full in the resolution comment of its Linear ticket.
This document gives the rules that the build tickets need.

The Spells panel is a popup that opens from the character sheet. It shows
the spells of the character with their text and the spellcasting numbers.
The user sets the prepared spells there and marks the spent spell slots.
This is the first project that lets the user change the character from the
sheet.

The look comes from the [Theme spec](theme.md): theme tokens, fonts,
controls and notes. This document adds the panel, and it changes the
Spellcasting section of the sheet.

When this document and a prototype disagree, this document wins. When this
document says nothing, use the prototype.

## Prototypes

The prototypes are throwaway HTML. Use them as the visual reference for
sizes, spacing and CSS.

| Prototype | File | Artifact | Use this view |
|---|---|---|---|
| Controls | [orc-269-spells-panel-controls-prototype.html](prototypes/orc-269-spells-panel-controls-prototype.html) | [Spells Panel Controls](https://claude.ai/artifact/QtmGErU1rVTfWoPaw8o6b1) | The view that opens: prepare control A, Pact slots 2, order A to Z |
| Form and layout | No copy | [Spells Panel Prototype](https://claude.ai/artifact/Hgs4V3kx3c59MA1tBmAMxy#d) | Variant D |

The Artifacts need a claude.ai sign-in. The copy here does not. The
controls prototype has the layout of variant D with the later decisions,
so it is the main reference.

The prototypes are older than the last decisions. They do not show the
search field, the source tags, the header for more than one source, or
the cast note. This document gives those rules in words.

# Terms

`GLOSSARY.md` at the repository root defines the terms of this document:
**Spells panel**, **Spellbook**, **Play state**, **Sheet change**,
**Spent slot**, **Prepare count**, **Always-prepared spell** and
**Cast note**.

In this document, a **source** is a class, race or feat that gives the
character spells. A **class that prepares** is a class such as the cleric
or the wizard, where the user chooses the prepared spells each day.

# How a sheet change saves

This rule is for each sheet change, which is each change to the play
state from the sheet. It is not only for the Spells panel. The later
projects (hit points, rests, equipment, feature uses) use the same
rule.[^orc-265]

* A sheet change goes through `sheetChange` of the open character
  (`useCharacter` in `packages/app/src/state/character.ts`). It uses the
  draft, the save and the save status of `update`, with no new storage
  work.
* A sheet change saves at once. The record saves about 500 ms after the
  last sheet change, so that quick clicks go in one save. The builder
  keeps its delay of 7.5 seconds (`AUTOSAVE_DELAY_MS`).
* If builder changes of the same character are pending, they go in the
  same save. A builder change after a sheet change does not delay the
  save of the sheet change.
* The save status in the action row stays "Saved" during a sheet change.
  The Save button shows only after a failed save. Since ORC-488, a
  builder change keeps the same status: its draft is written at once,
  and the record saves after the delay.
* The app has no undo for a sheet change, with some exceptions: a cast, a
  change of an item ([Inventory spec](inventory.md)) and a new level
  ([Level up spec](level-up.md#the-note-with-undo)). A cast has an Undo button in its status toast while the toast shows. The
  undo is one sheet change and saves as one. See
  [Casting a spell](sheet-interactivity.md#casting-a-spell).[^orc-502]
  A second click reverses a
  single change. A bulk action asks for confirmation before it runs. This
  project has no bulk action. A rest is a bulk action: see the
  [Sheet interactivity spec](sheet-interactivity.md#rests).
* A failed save keeps the change on the screen and in the draft. The
  alert note of today shows at the top of the app, the status is
  "Unsaved changes", and the Save button shows. See
  [A failed save](#a-failed-save) for the panel.
* Each save writes the full character. If the character is open in two
  tabs, the tab that saves last wins. This is a known limit. The sync of
  the Backend project covers it later.

# Spell records

The panel and the sheet show data from the spell record of each known
spell.[^orc-264] [^orc-275]

## The lookup

One module gives the record for a spell key. It has no knowledge of the
panel, so the Browse pages (ORC-87) can use it later.

* The SRD records are in `@pubdoor/dmv/content/spells.json`. The app loads
  that file as its own chunk. `packages/app/src/engine/spells.ts` loads it
  and keeps the full record of each spell.
* The homebrew records are in the packs (`packages/app/src/state/homebrew.ts`).
* If a key has more than one record, the lookup uses the engine rule. A
  pack wins over the SRD. If two enabled packs have the key, the last
  enabled pack wins.
* The result says which pack the record is from, or that it is from the
  SRD.
* A known spell can have no record, for example `tsunami`. The lookup
  then gives no record, and the caller uses the name that the app makes
  from the key.

The sheet loads the spell chunk when the character knows a spell. Until
the chunk loads, the Spellcasting section shows its levels and slots, and
no spell names. Thus a wrong name never shows.

## Spell names

The sheet and the panel take the name of a spell from its record. The
name that `sheet.ts` makes from the key is wrong for 48 SRD spells. It
shows only for a spell with no record. If the spell chunk does not load,
the sheet shows the names from the keys.

## The cast note

A known spell can have a **cast note**: the `qualifier` of the spell in
`built["spells-known"]`, for example "at will", "once per long rest" or
"ritual only". `KnownSpell` in the sheet model has it as `castNote`.

* The note "Domain" does not show, in the panel or on the sheet. The
  "Always prepared" label says the same.
* On the sheet, the cast note is in parentheses after the spell name:
  "Detect Magic (at will)".
* The panel rules are in [The list](#the-list) and
  [The spell view](#the-spell-view).

## Missing data

* The panel shows what there is. A field with no value has no line in the
  spell view.
* A spell with no record stays in the list, with the name from its key.
  Its spell view says "The app has no text for this spell." The user can
  still prepare it.
* The importer gives level 0 and the school "unknown" to a pack spell
  that has none. When the school is "unknown", the spell view shows only
  the level: "2nd level", or "Cantrip".
* The SRD data has 11 known errors. The PubDoor ticket
  [Correct 11 SRD spells in the engine data](https://linear.app/orc-alchemy/issue/ORC-277/correct-11-srd-spells-in-the-engine-data)
  corrects them. This project does not wait for it.

# The panel

The panel is a popup over the sheet, in two panes.[^orc-267] The list of
spells by level is on the left. The text of one spell is on the right.

## Ways in

* The Spellcasting section of the sheet has an "All spells" button at the
  end of its section rule, the label row at the bottom of the section. It
  opens the panel at the top of the list.
* Each spell name on the sheet is a button with the look of plain text.
  It opens the panel at that spell. This includes the cantrips and the
  line of a cantrip-only source.
* The panel is not in the URL. A reload shows the sheet.
* The builder preview has no panel. It has no "All spells" button, its
  spell names are plain text, and its slot circles cannot change.

## The frame

The panel is a `Dialog` of `@orc-alchemy/ui` with the new wide size (see
[Changes to the theme spec](#changes-to-the-theme-spec)).

* It is up to 1100px wide. The panel sets its height to the height of the
  window, less a margin of 16px at the top and at the bottom (the `fill`
  Dialog). At 600px and less it fills the screen.
* The header, the bar and the Spell slots block do not scroll. The list
  and the spell view are two panes that scroll apart. The list pane is
  240px to 340px wide.
* At 600px and less, the header and the bar are compact, and the Spell
  slots block starts folded (ORC-501). At 390x844 the first spell row
  then starts in the top third of the screen. At 320x640 the spell view
  shows the first lines of the spell text before a scroll. See
  [On a phone](#on-a-phone).
* It has a header, a prepare bar, and the two panes. It has no footer.
* The X, Esc and a click outside close it. The focus then goes back to
  the control that opened it.
* A close always ends prepare mode. On the sheet, the panel opens with
  prepare mode off. In the builder, it opens in prepare mode (see
  [The builder](#the-builder)).
* While the spell chunk loads, the list shows "Loading spells…". The
  spell view shows no spell, and on a phone it also says "Loading
  spells…". The focus is on the first control of the body: the prepare button
  ("Prepare spells", or "Close" in the builder) when the bar has it, else
  the builder link (on a touch
  screen, on the popup). When the spells show, the selected row gets the
  focus, if the focus is still on that control or the popup.

## The header

* The title is "Spells". Under it is the class and level of each class
  that gives spells, for example "Cleric 9" or "Cleric 5 / Warlock 3".
  The header has no character name.
* With one source, three framed boxes are on the right: Save DC, Attack
  and Ability. Each has more space above its value than the boxes of the
  sheet.
* At 600px and less, the three numbers have no frames (ORC-501). They are
  on one line beside the title, each with its short label above its value.
  The title is 22px there. The class line stays under the title.
* With two or more sources, the header has one line of numbers for each
  source, in place of the boxes. The line has the source name, the save
  DC, the attack bonus and the ability. A race or feat that gives only
  cantrips gets a line also. Two sources with the same numbers get a line
  each.
* The lines are in this order: the classes, in the order the character
  took them, then the races and the feats.
* The column labels "Save DC", "Attack" and "Ability" are above the lines.
  A screen reader does not read them.
* A source with no caster shows only its ability. It has no save DC and no
  attack bonus.
* The class and level line shows on a phone too.
* A screen reader reads each number with its full label, for example
  "Spell save DC 15", not one run of text.

No prototype shows the header for two or more sources. The build ticket
attaches screenshots of it for review.

## The prepare bar

The bar is under the header. It always shows.

* On the left is the prepare count of each class that prepares, then the
  button "Prepare spells". In prepare mode, the button is "Done". It is
  one button that changes its label. It has no pressed state. In the
  builder, the button is "Close", with no icon, because it closes the
  panel and is not a pick (ORC-488).
* On the right is the link "Edit spells in the builder" (ORC-487: a
  class that prepares has no known spells in the rules sense). It goes
  to the Spells step of the builder, `/build/{id}#spells` (ORC-434). When
  ORC-272 is merged, it gets the pencil icon of ORC-272 before its text.
* At 600px and less, the link shows the pencil and the short text
  "Edit" (ORC-501, ORC-573).[^orc-573] "Edit spells" is too wide: the bar
  then takes two lines. The accessible name stays "Edit spells in the
  builder", which starts with the shown word. The link is then beside the
  prepare button, and the bar is one line. A long prepare count, as over the limit, can still wrap.
* A character with no class that prepares has no count and no button. The
  bar then has only the link.

## The list

The list has one group for each spell level. Cantrips are the first
group. A group has a heading and one row for each spell, A to Z by name.

**Which spells show**

* Outside prepare mode, the list shows the spells that the character can
  cast now:
  * the cantrips;
  * the prepared spells of each class that prepares, the always-prepared
    spells included;
  * all known spells of each other source.
* In prepare mode, the list also shows the spells that a class that
  prepares can prepare and has not prepared.
* A level with slots and no spells to show keeps its heading.
* A spell that two sources give is two rows.

**A row**

* A click on the row selects the spell and shows its text, in the two
  modes. The selected row has the tint: the panel fill, an ink bar at its
  left and a bold name. In the builder, the ink fill means a pick, so the
  row being read does not have it (ORC-488).
* The spell name is first. A cast note follows it as muted text, in
  parentheses as on the sheet: "Detect Magic (at will)" (ORC-487).
* When the character has two or more sources, each row has a small
  source tag in words, for example "CLERIC", in Inter caps. The tag
  follows the name and the cast note.
* On the selected row, the cast note and the source tag are paper, as the
  boxes are.
* "Ritual" is a word in a box. Concentration is a "C" in a box. The "C"
  has the accessible name "Concentration", which is its tooltip
  too.[^orc-414] The boxes are at the right end
  of the row. On the selected row they are paper.
* The "C" of the spell with the concentration mark is filled: an ink box
  with a paper letter, or a paper box with an ink letter on the selected
  row. Its name and tooltip are "Concentrating" (ORC-487).
* The Inter caps of a row (the source tag, the box tags, "Known" and
  "Always prepared") are 10.5px, the label size of the theme (ORC-487).
  The box tags are one shared part, so the tags of the Compendium spells
  table are 10.5px too.
* A long name wraps inside its row.

**A level heading**

* The heading has the level name ("Cantrips", "1st level") and the slot
  circles of the level. The pact slots of the level are at the right end
  of the heading. See [Spent spell slots](#spent-spell-slots).
* The headings stick at the top of the list while their group scrolls.
* The heading stays on one line where it can. The circles and the pact
  part ("Pact" and the diamonds) do not wrap inside. When the heading is
  too narrow, the pact part goes on the next line as one piece. The
  scroll padding of the list is the height of its tallest heading, so a
  row that gets the focus is never under the heading.

**Search**

* One search field is above the list, in the scrolling part, with the
  label "Search spells".
* It filters the rows by name as the user types, in the two modes. A
  group with no rows that match does not show.
* With text in the field, a clear button (an X named "Clear the search")
  is at its right end. A click clears the field, and the focus stays in
  it. Escape in a field with text clears it and does not close the
  panel; a second Escape closes the panel (ORC-487). The field is not
  `type="search"`: the browser would add its own clear button beside
  this one.
* Down and Enter in the field move the focus to the first row that
  shows (ORC-487).
* If no row matches, the list says "No spells match."
* The search does not change the selected spell. The spell view keeps it
  when its row does not match.
* There are no other filters.

## The spell view

The spell view shows one spell. It is a shared part with no knowledge of
the panel, so the Browse pages (ORC-87) can use it later. The panel adds
the prepare line to it.

From top to bottom:

1. The spell name, in the serif font.
2. An italic line with the level and the school: "1st-level enchantment",
   or "Enchantment cantrip". The Ritual tag is in this line. There is no
   "(ritual)" word.
3. A small line "From {pack name}", when the record is from a pack. The
   prototype shows "Domain spell" in this place. Do not build that line:
   the prepare line says that the spell is always prepared.
4. The cast note, as a line, with a capital first letter: "At will".
5. The use bubble, for a spell with uses of its own. See
   [The uses of a spell](#the-uses-of-a-spell).
6. The prepare line. See [Preparing spells](#preparing-spells).
7. The facts in a grid of two columns: Casting time, Range, Duration and
   Components. Each label is in Inter caps above its value. A material
   text of more than 28 characters gives Components the full width.
   When three facts are left for the grid, as for a spell with a long
   material text, the grid has three columns where each can be 8.5rem
   wide, so no cell is empty. In a narrower box it has two.[^orc-414]
8. The description.

The owner can also give the view a control beside the spell name. The
panel gives the Cast control there, which the
[Sheet interactivity spec](sheet-interactivity.md#casting-a-spell)
describes.

The view is `packages/app/src/components/SpellView.tsx`, and its text
rules are in `packages/app/src/engine/spell-text.ts` (ORC-284).

**Duration.** The record has no concentration flag. If `duration` starts
with the word "concentration", without regard to case, the spell needs
concentration. The word then shows as a tag in a box, "CONCENTRATION",
and the other words of the duration follow it, without the comma after
the word, and with their case as the data has it: "up to 1 minute". There
is no other Concentration tag in the spell view.

**Components.** The line is the letters V, S and M of the spell, then the
material text in parentheses: "V, S, M (a sprinkling of holy water)".
The material text shows only with the M.

**Description.** The text is plain text with line breaks. Each line break
starts a new paragraph. The app does not read Markdown in it. A line
holds about 70 characters. The words "At Higher Levels" are in bold, and
that paragraph is set apart with a rule above it. The data has three
forms of those words:

* after a line break, with a full stop: "At Higher Levels. ";
* in the same line as the text before it, with a full stop;
* after a line break and four spaces, with a colon: "At Higher Levels: ".

The view shows the words as "At Higher Levels." in the three forms. If no
form matches, the text shows as it is. A paragraph that starts with "•"
hangs the bullet in the margin.

When no spell is selected, the pane says "Select a spell to read it." At
the open, the panel selects the first spell of the list, or the spell
that the user clicked on the sheet.

## The uses of a spell

A spell with uses of its own, such as a Mystic Arcanum or a race spell,
has the use bubble of the sheet in its spell view (ORC-543). The bubble
has the name of the uses, its circles and its rest tag.

* A click on a circle spends a use or gives it back, as on the sheet
  ([Feature uses](sheet-interactivity.md#feature-uses)). The Cast control
  spends the same use.
* Where the sheet does not save play, as in the builder, the spell view
  has no bubble.

Scenarios:

* **Given** a level 11 warlock with Circle of Death as Mystic Arcanum,
  **when** the user selects the spell, **then** the bubble "Mystic
  Arcanum" shows one circle and the tag "Long rest".
* **When** the user clicks the circle, **then** the use is spent, and Cast
  is disabled with "Mystic Arcanum has no use left."
* **When** the user clicks the spent circle, **then** the use is back.

## On a phone

At 600px and less:

* The panel fills the screen. The X is 44px or more. "Back to the list",
  the prepare button, the builder link, Cast and Concentrate are 40px
  tall, as the buttons of the sheet popups (ORC-486, ORC-487).
* The list and the spell view are two views. A tap on a row replaces the
  list with the spell view. The spell view has a "Back to the list"
  button with the look of a link at its top. After a tap on it, the list
  is at the same scroll position, and the focus goes to the row.
* A spell name on the sheet opens the spell view of that spell. The "All
  spells" button opens the list.
* In the spell view, the "Back to the list" button has the focus, because
  the row is hidden. This is also the focus at the open.
* When the spell view opens, also at the open, a polite live region says
  the spell name. The focus on the button does not read it.
* After an open in the spell view, "Back to the list" scrolls the row into
  view, because the list has no earlier position.
* In the list, the arrow keys move the focus and do not change the
  selected spell.
* The Spell slots block is at the top of the two views, because a user
  can cast a spell with a slot of a higher level. It starts folded, and
  its fold bar shows the slots left of each level on one line (ORC-501).
  This changes the decision of ORC-262 that the open block is always
  above the list: the block stays fixed, but folded it is only its fold
  bar, 40px tall.
  See [Where the circles are](#where-the-circles-are).
* The header has the three numbers with no frames on one line beside the
  title, and the bar is one line with the short builder link (ORC-501).
  See [The header](#the-header) and [The prepare bar](#the-prepare-bar).
* The panel does not scroll sideways at a width of 320px.

# Preparing spells

The rules are the same in the panel and in the Spells step of the
builder.[^orc-266] [^orc-269] One shared function answers "can the user
change this spell, and what is the count", and the two places use it.

## The prepare count

* Each class that prepares has a prepare count: "5 of 8 prepared". A
  character with two such classes has the class name first:
  "Cleric: 8 of 8 prepared".
* Always-prepared spells and cantrips are not in the count.
* A class with no known limit (`prepare-spell-count` has no value, as for
  some homebrew classes) prepares with no limit. Its line is "3 prepared",
  in plain text.
* The sheet does not show the count.

The color of the count gives its state:

| State | Outside prepare mode | In prepare mode |
|---|---|---|
| Under the limit | Yellow (`--note`) | Yellow |
| At the limit | Does not show | Green (`--success`) |
| Over the limit | Red (`--note-red`), with "Remove n spells." | The same |

## Over the limit

The user can prepare more spells than the limit. The app does not stop
the user, and it removes nothing by itself. The count is then red and
says how many spells to remove, for example "9 of 8 prepared. Remove 1
spell.

## The prepare control

* The control is a square box at the left of the row, the Checkbox of the
  theme. It shows only in prepare mode. Its tap area is 28px or more.
* A spell of a class that prepares has the box. A filled box is a
  prepared spell.
* An always-prepared spell has a filled box that cannot change, and the
  label "Always prepared" with a lock icon. The label shows only in
  prepare mode. The lock icon is a drawn icon (an SVG), as the pencil icon.
* A cantrip has no box. A known spell of a source that does not prepare
  has no box, and it has the label "Known" in prepare mode.
* A spell on the lists of two classes that prepare is two rows. The user
  prepares each apart.
* The spells keep the order A to Z while the user prepares. A prepared
  spell does not move.
* A selected spell that leaves the list stays in the spell view, as after
  a search. For example, the user stops preparing it in prepare mode and
  selects "Done", or stops preparing it with the prepare line outside
  prepare mode.

## The prepare line of the spell view

The prepare line is under the spell name, above the facts.

* For a spell that the user can prepare, it has the same box with
  "Prepared" or "Not prepared", then the prepare count of the class. The
  box works outside prepare mode too.
* For an always-prepared spell, it has the lock icon and "Always
  prepared. It does not count toward your prepared spells."
* A cantrip and a known spell have no prepare line.

## The write

`setPrepared` in `packages/app/src/engine/spells.ts` writes the prepared
spells. The panel uses it through `update`, so the change saves as a
sheet change.

## The builder

The Spells step of the builder has a prepare section for each class that
prepares. Since ORC-288, it has the same rules, and it uses the same shared
function and the same count as the panel. Since ORC-437, the section has no
boxes.[^orc-437] It shows:

* The prepare count of the class, as the left mark at the right of the
  heading: "Choose 1", "Done" or "Remove 1" (ORC-488, ORC-572). A class with no
  known limit shows its count as text: "8 prepared".
* The line "Prepared:" with the names of the prepared spells that count, or
  "None".
* The line "Always prepared:" with the names of the always-prepared spells,
  when the class has some.

After the sections, a "Prepare spells" button opens this panel in prepare
mode. The user prepares spells with the rules of the panel. The boxes are
not disabled at the limit. A class with no known limit prepares with no
limit. In the builder, the panel has these differences:

* It opens in prepare mode. "Close" closes it (ORC-488). It opens on the first spell
  whose box can change, not on a cantrip (ORC-487).
* It has no Spell slots block and no slots on the level headings. The
  builder changes nothing in the spent slots.
* It has no Cast control and no builder link.
* A change saves as a builder change, not as a sheet change.

The "Add spells" popup of a spell selection on the Spells step uses the
parts of the panel: the list, the spell view, the keyboard rules and the
two views on a phone.[^orc-357] The two panes are one shared part,
`packages/app/src/components/SpellPanes.tsx`. The box at the left of a row
is a row mark of the list: the prepare box in prepare mode, or the box that
adds the spell in the popup. The popup has no prepare bar, no Spell slots
block and no Cast control. The
[Character builder spec](character-builder.md#the-spells-and-equipment-steps)
gives its rules.

The sticky level heading of the list is above the boxes of the rows that
scroll under it.

# Spent spell slots

The user marks spent spell slots in the panel and on the
sheet.[^orc-263] [^orc-268] The two places are the same control on the
same state.

## The control

* A filled circle is a spent slot, as in the theme spec.
* The rule is "one more, one less". A click on an empty circle spends one
  slot: the first empty circle from the left fills. A click on a filled
  circle gives one slot back: the last filled circle clears.
* The spent slots of a group are always together on the left. The exact
  circle that the user clicks does not matter.
* With a mouse, the circle that will change shows a light fill before
  the click.
* A circle that can change has a 17px drawing. Its tap area is 28px or
  more. A circle that cannot change, as in the builder preview, has a
  15px drawing.
* There is no "Clear all" button, in the panel or on the sheet. The
  Rest button of the
  [Sheet interactivity spec](sheet-interactivity.md#rests) gives the
  slots back.
* A change saves as a sheet change.

## Where the circles are

* **On the sheet:** in the Slots column of the Spellcasting section, as
  today. The circles can now change. When the sheet is narrower than
  720px, the circles that can change keep their size and their tap
  areas. A level with four slots then shows them in two lines of two.
* **In the panel, the Spell slots block:** a shaded block with the label
  "Spell slots", fixed above the list. It does not scroll with the list.
  It has a `--rule` border, and the prepare bar has a `--rule` line at
  its bottom, so the two shaded areas have an edge in dark mode too
  (ORC-487).
  * With two or more entries and 5th-level slots or higher, the block has
    one column for each entry, with the 1st level on the left and the
    circles going down. Else it has one row for each entry. Pact slots
    count for the 5th level, and the "Pact" entry counts as an entry. A
    warlock with no other caster class has one entry, so a row.
  * The block has no total.
  * On a phone the circles are 40px apart, as on a narrow sheet
    (ORC-485): in columns with a 12px gap down the column, in rows with
    40px tap areas and a 15px row gap, so two levels are 40px apart and
    their tap areas do not overlap (ORC-487).
  * At 320px, nine columns fit in the block. The "Pact" column is wide
    enough for its word. If the columns do not fit, the block scrolls
    them sideways, and the panel does not scroll.
  * A level name in the block is a link that scrolls the list to that
    level, so that its heading is at the top of the list. The focus
    stays on the link. Near the end of the list, a space under the last
    group lets the heading of a last level reach the top (ORC-487).
  * A level link has a dotted underline and the tooltip "Go to 1st
    level". Its tap area is 32px tall (ORC-487).
  * When a search hides the group of a level, the link of that level is
    disabled. The entry and its circles stay in the block.
  * In the spell view of a phone, the list does not show. There the
    level names are plain text, and the circles still change.
  * The block folds closed with a button in its top-left corner. Until
    the user sets the fold, the block starts open at more than 600px and
    folded at 600px and less (ORC-501). When the user folds or opens it,
    it stays so on that device, at each width. The fold is a value in the
    local storage of the browser (`spell-slots-folded`): "1" is folded,
    "0" is open, and no value is "not set", so the width sets it. It is
    not a Preference and not a part of the character. If the browser
    blocks the local storage, the fold stays until the page reloads.
  * The folded block shows a summary on its fold bar: the slots left and
    the total of each entry, on one line, in the order of the block, for
    example "1st 4/4 · 2nd 3/3 · Pact 2/2" (ORC-501). The summary is on a
    line under the "Spell slots" label, so it has the full width of the
    bar, and the two lines are not taller than the open bar. Thus the
    summary of a cleric 9 shows each level at 390px and in the list
    column of a desktop. The label is always one line. The summary shows
    the slots left, not the slots spent, because a player asks "what can
    I still cast?", and the Cast control also counts slots left ("4
    left"). When the line does not fit, as for a wizard 20 at 320px, it
    ends in three dots, and its tooltip has the full line. The level
    headings of the list still show each level.
  * On a phone the fold bar is 40px tall, as the other buttons of the
    panel there.
  * The block shows only for a character with slots.
* **In the panel, the level headings:** each heading of the list has the
  circles of its level. While the block is open, the circles on the
  headings are copies: a mouse click changes them, and the focus does
  not move. See [Keyboard and screen reader](#keyboard-and-screen-reader).

## Pact Magic slots

The panel and the sheet show Pact Magic slots apart from the other slots
of the same level.

* A pact slot is a diamond, not a circle. A filled diamond is a spent
  slot. The rule "one more, one less" is the same.
* In the panel, each group of pact slots has the label "Pact", in the
  serif font. The label shows for each warlock, also for a warlock with
  no other caster class.
* On the sheet, the diamonds are in the row of the pact slot level of the
  Spellcasting table, after the circles of that level. There is no "Pact"
  row and no "Pact" label: the diamond form shows the pact slots. A
  warlock with no other caster class has only diamonds in that row. A
  pact slot level with no spell has a row for its diamonds. When the
  diamonds do not fit beside the circles, they go on the next line. When
  the sheet is narrower than 720px, the diamonds are under the circles,
  under the level name.
* In the Spell slots block, a "Pact" entry is after the levels, with the
  slot level beside the word ("Pact (2nd)"). It works the same when the
  block shows columns: the slot level is then under the word. The entry
  of a level has only the other slots, so a warlock with no other caster
  class has only the "Pact" entry. The name of the entry is a link to
  the pact slot level, as a level name is. Its name for a screen reader
  starts with the words that show: "Pact (2nd), go to 2nd level".
* On the level heading of the pact slot level, the diamonds are at the
  right end of the heading, with the "Pact" label.

**The number of pact slots.** The engine adds the pact slots to the slot
total of their level and does not report them apart. The app calculates
them. If `built["pact-magic?"]` is true, the warlock level
(`built.levels.warlock["class-level"]`) gives the slots:

| Warlock level | Pact slots | Slot level |
|---|---|---|
| 1 | 1 | 1st |
| 2 | 2 | 1st |
| 3, 4 | 2 | 2nd |
| 5, 6 | 2 | 3rd |
| 7, 8 | 2 | 4th |
| 9, 10 | 2 | 5th |
| 11 to 16 | 3 | 5th |
| 17 to 20 | 4 | 5th |

For the slot level, the number of other slots is the engine total less
the pact slots. For example, a warlock 10 with sorcerer 9 has three
5th-level slots in `built`: one other slot and two pact slots.

## The record

The record does not change, and the engine does not change.

* The strict entity holds the spent slots under
  `~:orcpub.dnd.e5.spells/slots-used`. The value is a map of a level key
  (`~:orcpub.dnd.e5.spells/slots-1` to `slots-9`) to a set of slot
  positions from 0, for example `{"~#set":[0,2]}`.
* `built` has only the slot totals. The import of
  `@orc-alchemy/engine` reads the spent slots from the strict entity.
* For a level with `n` other slots and `p` pact slots, positions `0` to
  `n-1` are the other slots. Positions `n` to `n+p-1` are the pact
  slots.

**Read.** The number of spent slots of a group is the number of stored
positions in the range of the group. The app shows that number of filled
circles or diamonds, together on the left. It does not show or count a position past
the number of slots. A record from the old app can have gaps, or a
vector in place of a set. The same rule reads it.

**Write.** Write with
`setValue(entity, "orcpub.dnd.e5.spells/slots-used", map)`. The key needs
its full namespace.

* The value replaces the full map, so write each level. A change of one
  group of slots keeps the stored positions of the other groups, also the
  positions past their slots. A long rest and a level up clear them.
* Write sets, not arrays.
* For `k` spent other slots and `j` spent pact slots, write the positions
  `0` to `k-1` and `n` to `n+j-1`. Thus a changed group is a clean set.
* Do not write a level with no spent slots. When no slot is spent, write
  `{}`, which removes the key.

**A second writer.** A feature with a slot cost, for example Divine
Smite, also writes the spent slots
([A slot cost](features-and-traits.md#a-slot-cost)).[^orc-470] A click
on an item of its menu spends one slot of that level, or one pact slot,
with the slot write of a cast. The write reads the spent slots from the
record as it is now. It sets no concentration mark. The Spellcasting
section and the panel then show the slot as spent, and a click on its
circle gives it back.

**When the number of slots changes.** Spent slots stay spent, and new
slots are free. The builder changes nothing in the spent slots. After a
level-up changes `n`, one spent slot can change its type between pact
and other. This is a known small error. When a level-up moves Pact
Magic to a higher slot level, the spent pact slots of the old level are
past the slots: they do not show, and a long rest removes them. The
Level up popup does not have this error: it keeps the kind of each spent
slot ([Level up spec](level-up.md#spent-slots-uses-and-hit-dice)). The
level control of the builder has it until the 2014 port stores pact slots
apart.

**Export and import.** Spent slots stay in an export and show after an
import. This needs no new work.

**Tests.** Only `fixtures/legacy/r3-slots-used-vectors.strict.json` has
spent slots, and its shape is synthetic. For other tests, add spent
slots to `wizard-5` or `warlock-10-drow` with `setValue`.

# A failed save

* The alert note of today ("Saving to this browser failed. Recent changes
  may not be kept.") shows under the header of the panel, with a "Try
  again" button. The button saves again (`flushAutosave`).
* The change stays on the screen and in the draft.
* The sheet behind the panel shows the same note, the status "Unsaved
  changes" and the Save button.
* A save that works shows nothing in the panel, and it removes the note.
* "Try again" is busy while it saves, and a click then does nothing.
  When that save fails too, the second sentence of the note changes to
  "Still not saved. Your changes stay on this screen while it is open."
  The alert speaks again, so the user knows that the retry ran. Each
  later failure puts the sentence in again, so the alert speaks each
  time (ORC-487).
* "Try again" has the action look of the alert note, a link button, as
  "Reload this page" has, as the other alert-note actions of the app
  have. This wins over the small bordered button of the prototype.
* The note at the top of the app has "Try again" too (ORC-172). The Save
  button of the sheet also saves again.
* When a save that works removes the note while "Try again" has the focus,
  the focus goes back to the control that made the change. If that control
  is gone, the focus goes to the selected row (on a phone in the spell
  view, to "Back to the list"), else to the first control of the bar.

# Keyboard and screen reader

These rules come from the review of variant D.[^orc-267] The tests check
the results. Each build ticket chooses the ARIA pattern that gives them.

**The ARIA pattern of the list (ORC-285).** The list is a list of buttons
with a roving tabindex, under real level headings. Each level is a group
named by its heading. The selected row has `aria-current="true"`. A
listbox does not fit, because a listbox can hold only options, and the
level headings get slot controls (ORC-286). In prepare mode (ORC-287)
the row stays a button that selects the spell. The box is a Checkbox
beside the button, in the same list item, so no control is in another
one. The box is not a Tab stop (`tabIndex` -1), because the list is one
Tab stop. A mouse and a screen reader reach it, and a click on it does
not move the focus. Space on the row changes the box.

**Focus**

* The Dialog holds the focus in the panel. Tab does not go to the sheet
  behind it.
* At the open, the focus goes to the selected row of the list, not to
  the search field. Thus a phone does not open its keyboard.
* At the close, the focus goes back to the control that opened the
  panel.
* A click on a slot circle or diamond keeps the focus on its group.
* The focus ring on the selected row is an ink outline, on the tint of the
  row (ORC-488).

**The list**

* The list is one Tab stop. The Up and Down arrow keys move between the
  rows, and Home and End go to the first and last row. The headings are
  not stops.
* At more than 600px, the row with the focus is the selected row, so the
  spell view follows the arrow keys.
* A letter or a digit on a row moves the focus to the next row whose
  spell name starts with it (type-ahead, ORC-487).
* In prepare mode, Space on a row changes its box.
* The name of the row for a screen reader has the spell name, the cast
  note, the source when the tag shows, and in prepare mode "prepared",
  "not prepared", "always prepared" or "known". The Ritual and
  Concentration tags follow. The name is one `aria-label` on the row, for
  example "Bless, Cleric, always prepared Concentration".
* The name of the prepare box is "Prepared: Bless". When the tag shows, it
  has the source: "Prepared: Bless, Cleric".
* After "Prepare spells", "Done" or a search, the selected row scrolls
  into view if it is in the list.

**Slots**

* Each group of slot circles or diamonds is one Tab stop, not one stop
  for each circle.
* The Right and Up arrow keys spend one slot. The Left and Down arrow
  keys give one slot back.
* A screen reader reads the group with its state, for example "1st-level
  slots, 2 of 4 spent" or "Pact slots, 2nd level, 1 of 2 spent". It
  reads the new state after a change.
* The panel shows the slots of a level two times. While the Spell slots
  block is open, only its groups are Tab stops, and the circles on the
  level headings are hidden from the screen reader. A mouse click on
  them still works, and the focus stays where it was. While the block is
  folded, the groups on the headings are the Tab stops.
* The arrow keys on a group of a heading change the group. They do not
  move the focus in the list.
* The fold button says "Spell slots" with its open or closed state.
  While the block is folded, the button has the summary in words as its
  description, for example "1st level 4 of 4 left, Pact 2 of 2 left". The
  short line of the summary is hidden from the screen reader (ORC-501).
* The level links in the block have the names "Go to 1st level" and so
  on. They are buttons with a dotted underline, because they do not
  change the URL. They are not Tab stops: the slot group is the one Tab
  stop of a level, and the arrow keys move in the list. A mouse and a
  screen reader reach them (ORC-487).

**Announcements**

* The spell view is a region with the name of the spell. When the
  selected spell changes, a polite live region says the spell name. It
  says nothing at the open in the list, because the focus on the row reads
  the name. On a phone, it says the name when the spell view opens (see
  [On a phone](#on-a-phone)).
* A change of a prepare count is in a polite live region: "Cleric: 9 of
  8 prepared. Remove 1 spell." The message always has the class name,
  also when the character has one class that prepares.
* The failed-save note in the panel has the alert role.
* After a search, the live region says the number of rows that match
  when the user stops typing: "2 spells match.", "1 spell matches." or
  "No spells match." (ORC-487).

**Motion.** Under `prefers-reduced-motion: reduce`, a jump to a level
does not scroll smoothly. Without it, the list scrolls smoothly. In the
two cases the focus stays on the link.

# Changes to the theme spec

This project changes [theme.md](theme.md). The change is in the same
pull request as this document.

* **Dialog:** a `wide` size, up to 1100px, for the panel. The owner can
  give its own header and can set the control that gets the focus at the
  open. The footer is optional.
* **Slot circles:** the paper pattern gets a group that can change, with
  the rule "one more, one less", and a diamond form for pact slots.
* **Spellcasting section:** the "Known limit" for Pact Magic goes. The
  section gets the pact diamonds, circles that change, the "All spells"
  button, spell names that open the panel, names from the record, and
  the cast note.
* **Out of scope for M8:** the line on prepared spells now points to
  this document.

# Build order

This is the order in which the build tickets were filed. They are in the
Linear project "Spells panel", milestone "Build". Linear holds the
tickets, their blocking relations and their status. When this list and
Linear disagree, Linear wins.

1. Spell records: the lookup, spell names from the record, and the cast
   note on the sheet (ORC-280).
2. A sheet change saves at once (ORC-281).
3. Spent spell slots on the sheet (ORC-282).
4. Pact Magic slots apart, as diamonds, on the sheet (ORC-283).
5. The wide Dialog and the spell view (ORC-284).
6. The Spells panel: the ways in, the header, the list, the search and
   the phone views (ORC-285).
7. Spell slots in the panel (ORC-286).
8. Prepared spells in the panel (ORC-287).
9. The builder gets the same prepare rules (ORC-288).
10. More than one source, and the cast note, in the panel (ORC-289).
11. A failed save in the panel (ORC-290).

Tickets 1 and 2 have no blockers and can run at the same time. The
project can run beside the 2024 engine build.

**Review:** the screenshot rules are in `project-workflow`, section
"Screenshots": light mode at desktop width, with a dark or a 390 px
screenshot only for a ticket that changes theme colors or the phone
layout (ORC-359).

# Out of scope

* Changes to the spells that the character knows: the known spells of a
  sorcerer, the spellbook of a wizard, cantrips. The builder does these.
* Equipment on the sheet. This is a later project.
* Filters in the list other than the search by name.
* A Browse page for spells (ORC-87). This project only makes the spell
  view and the lookup shared parts.
* The fit to the 2024 engine: prepare counts and slots for 2024 classes.
* Corrections to the SRD spell data (ORC-277).
* Backward compatibility with the old app. Spent pact slots show as
  spent slots of their level there.

[^orc-262]: Map: the Spells panel, <https://linear.app/orc-alchemy/issue/ORC-262/map-the-spells-panel>
[^orc-263]: Research: how the record and the engine hold spent spell slots, <https://linear.app/orc-alchemy/issue/ORC-263/research-how-the-record-and-the-engine-hold-spent-spell-slots>
[^orc-264]: Research: what the app can show for each spell, <https://linear.app/orc-alchemy/issue/ORC-264/research-what-the-app-can-show-for-each-spell>
[^orc-265]: Decide how a change on the sheet saves, <https://linear.app/orc-alchemy/issue/ORC-265/decide-how-a-change-on-the-sheet-saves>
[^orc-266]: Decide the rules for preparing spells in the Spells panel, <https://linear.app/orc-alchemy/issue/ORC-266/decide-the-rules-for-preparing-spells-in-the-spells-panel>
[^orc-267]: Prototype the form and layout of the Spells panel, <https://linear.app/orc-alchemy/issue/ORC-267/prototype-the-form-and-layout-of-the-spells-panel>
[^orc-268]: Decide how spent spell slots work in the panel and on the sheet, <https://linear.app/orc-alchemy/issue/ORC-268/decide-how-spent-spell-slots-work-in-the-panel-and-on-the-sheet>
[^orc-269]: Prototype the prepare control and the slot circles in the Spells panel, <https://linear.app/orc-alchemy/issue/ORC-269/prototype-the-prepare-control-and-the-slot-circles-in-the-spells-panel>
[^orc-275]: Decide the last open details of the Spells panel, <https://linear.app/orc-alchemy/issue/ORC-275/decide-the-last-open-details-of-the-spells-panel>
[^orc-357]: Spells step: an "Add spells" popup like the Spells panel of the sheet, <https://linear.app/orc-alchemy/issue/ORC-357>
[^orc-414]: Compendium: the small notes of the design critique, <https://linear.app/orc-alchemy/issue/ORC-414/compendium-the-small-notes-of-the-design-critique>
[^orc-437]: Builder: open the spell preparer from the Spells step, not a grid of boxes, <https://linear.app/orc-alchemy/issue/ORC-437>
[^orc-470]: The slot cost button of a feature, <https://linear.app/orc-alchemy/issue/ORC-470>
[^orc-502]: Cast: an Undo button in the cast toast, <https://linear.app/orc-alchemy/issue/ORC-502>
[^orc-573]: Make vague labels specific on each page of the site, <https://linear.app/orc-alchemy/issue/ORC-573>
