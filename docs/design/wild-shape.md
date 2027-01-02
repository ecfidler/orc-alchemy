---
type: Reference
title: Wild Shape spec
description: The settled design of a character in the form of a creature - Wild Shape with its seen forms, and Polymorph, True Polymorph, Shapechange and Animal Shapes - with the popup that picks a form, the limits and the circle of a druid, the life of a form, the values, the mark and the tab on the sheet, the stat block, the monsters of the Compendium, the Monster form, the record, what 2024 needs, and the run order of the build tickets.
tags: [design, sheet, play-state, compendium, homebrew]
status: stable
generated: { by: claude-code/agent, at: 2027-01-02T04:00:35Z }
resource: https://linear.app/orc-alchemy/issue/ORC-630/map-wild-shape
sources:
  - id: orc-630
    resource: https://linear.app/orc-alchemy/issue/ORC-630/map-wild-shape
    title: "Map: Wild Shape (the decisions index)"
  - id: orc-641
    resource: https://linear.app/orc-alchemy/issue/ORC-641/write-the-wild-shape-spec-and-make-the-build-tickets
    title: "Write the Wild Shape spec and make the build tickets"
---

# Purpose

This document is the spec for the project "Wild Shape" of Alchemy 5e. It
collects the decisions of the map
[Map: Wild Shape](https://linear.app/orc-alchemy/issue/ORC-630/map-wild-shape),[^orc-630]
and the build tickets in Linear build what it describes. Each decision is
in full in the resolution comment of its ticket.

The problem, from the owner: a druid who turns into a wolf has to look up
the wolf in another place and work out which numbers of the sheet still
count. With this project the player picks the wolf in a popup, and the
sheet shows the druid as a wolf: its hit points, its attacks, and the
numbers that change. The same parts serve the four spells that turn a
character into a creature.

The look comes from the [Theme spec](theme.md). The rules that each page
shares are in the [Page rules](page-rules.md), and the rules for texts
are in the [UI text rules](ui-text.md). The play state, the rests, the
conditions and the cast are in the
[Sheet interactivity spec](sheet-interactivity.md).

When this document and a prototype disagree, this document wins. When
this document says nothing, use the prototype.

## Prototypes

* [Wild Shape popup](https://claude.ai/artifact/9Yn3yBvH4WDXDmvUFBp2n2)
  (ORC-639)[^orc-639] has the popup and the look of the stat block. Use
  the picked version of each question: the button in the entry, the bar
  at the bottom, the stat block in lines, and the arrow on Transform.
* [Sheet in a form](https://claude.ai/artifact/KkwNFpW9hzCNjQLd31VBq4)
  (ORC-640)[^orc-640] is the real sheet with a form on it. Use the green
  mark, the third part of the Hit Points box, the entry in Conditions
  and statuses, the full tab name, and the words in the label row of the
  Spellcasting box.

The pages need a claude.ai sign-in. Their sources are in the project
files, in `wild-shape/prototypes/`. The circle in them, "Circle of the
Weathervane", is invented.

Do not copy these parts of the prototypes:

* The other versions of each question. The owner did not pick them.
* The way they make the numbers. They change the finished sheet. The
  build gives the form to the engine
  ([How the numbers are made](#how-the-numbers-are-made)).
* The end of a concentration at 0 hit points for Animal Shapes, and a
  Long rest that gives back each Hit Die of the form. This document has
  other rules ([At 0 hit points](#at-0-hit-points),
  [A long rest in a form](#a-long-rest-in-a-form)).
* The short rest. The prototype does not have it.
* The match of an unmerged item by its name. The build uses the identity of
  the item.

# Terms

`GLOSSARY.md` at the repository root defines **Form**, **Homebrew form**,
**Seen form**, **Transform**, **Turn back**, **Stat block**, **Normal
value**, **Form mark** and **Merged item**. It also defines **Play
state**, **Sheet change**, **Equipped** and **Concentration mark**.

In this document:

* A **form** is the creature that a character has become. The page where
  the user makes content is always the "homebrew form".
* The **source** of a form is Wild Shape or the spell that gives it.
* A **keeping form** comes from Wild Shape or Shapechange. The character
  keeps the class features, the race traits, the feats and the
  proficiencies, and the form can wear items.
* A **replacing form** comes from Polymorph, True Polymorph or Animal
  Shapes. The character keeps none of these, and each item merges.
* A form is from the character's **own cast** when the concentration mark
  of this character holds the spell.

The two groups are words of this document only. The app never shows them.

# Scope

* All five sources, for a 2014 character. The rules are those of SRD
  5.1, and the creatures are the SRD ones and those of the packs. A
  creature that the DM makes up is a homebrew monster.
* The builder preview shows the sheet without the form. A read-only sheet
  has no button of this document.
* The app keeps no clock. It shows how long a form can last, and the
  player ends it.
* The Characters page, the builder and Level up always use the normal
  values.

# Where a form starts

## The Transform button of Wild Shape

The entry of the resource Wild Shape in the Features & traits box has the
button "Transform…", beside its uses.[^orc-639] It opens the
[popup](#the-popup) with the title "Wild Shape".

* The button is also there when no use is left. The popup then says why
  Transform is disabled, and the player can still choose forms.
* The button is also there while the character is in a form. See
  [A new form in a form](#a-new-form-in-a-form).
* A closed entry hides the button. The All tab has the button too, in the
  bubble of its section Resources.

Scenarios:

* **When** a level 2 druid opens the sheet, **then** the entry Wild Shape
  has the button "Transform…".
* **Given** no use of Wild Shape left, **when** the player clicks
  "Transform…", **then** the popup opens and Transform is disabled.

## The cost buttons of a circle

A feature of a druid circle can have a cost button that spends uses of
Wild Shape ([Features and traits § A cost
button](features-and-traits.md#a-cost-button)). When the feature gives
forms, the button opens the popup, and only Transform spends the
uses.[^orc-639] A feature that spends a use for something else keeps its
button as it is.

The app tells the two apart by the data of the subclass, and never by the
text at the time of play:

* A feature **gives forms** when the
  [Wild Shape limits](#the-limits-of-a-circle) of its subclass name it:
  as the source of the limit, or as the source of one of the Other
  forms.
* The save of the subclass form writes these names. It runs the text
  reader of [the suggestions](#suggested-limits) on each feature. A
  feature is a source when its text gives a limit, or names a creature of
  Other forms.
* A subclass with no Wild Shape limits has no such feature, so each of
  its buttons spends as today.

The popup opens at the first creature of the feature in Other forms whose
level is reached, or else at the first one of the feature. For a feature that gives only the limit, it opens as the
Transform button opens it.

Scenarios:

* **Given** a circle whose feature "Storm Forms" gives the Air Elemental
  for 2 uses, **when** the player clicks its cost button, **then** the
  popup opens with the Air Elemental selected, and no use is spent.
* **Given** a circle whose feature "Calm the Herd" spends a use to calm a
  beast, **when** the player clicks its cost button, **then** one use is
  spent and no popup opens.

## Cast on yourself

The spell view of the Spells panel has a second button beside Cast for
three spells.[^orc-637] Cast works as today, for a cast on somebody else.

| Spell | Button | Title of the popup |
|---|---|---|
| Polymorph, True Polymorph | "Cast on yourself" | The name of the spell |
| Animal Shapes | "Cast on yourself too" | "Animal Shapes" |
| Shapechange | Its Cast button opens the popup, because the spell works only on the caster | "Shapechange" |

* The slot, the concentration and the form happen together at Transform.
  A popup that is closed spends nothing.
* **The slot.** Transform has the split button of Cast, with the menu
  "Cast at a higher level" ([Sheet interactivity § A cast with a spell
  slot](sheet-interactivity.md#a-cast-with-a-spell-slot)). The rules for
  the slot, for pact slots and for the menu are those of Cast.
* **A cast with a use**, such as Polymorph from Sculptor of Flesh, spends
  what its Cast spends, and has no menu.
* **Another concentration.** Transform asks first, with the dialog of
  Cast: "Cast Polymorph?" and "Cast and end Bless". After Cancel, the
  popup is still open.
* The second button has the state of Cast. When Cast is disabled because
  each slot is spent, the second button still opens the popup, so that
  the player can read the forms. Transform is disabled there.
* A character with the spell in two lists gets the button in the view of
  each.

Scenarios:

* **Given** a level 7 wizard with one 4th-level slot, **when** the player
  picks the Giant Ape with "Cast on yourself" and clicks Transform,
  **then** the slot is spent, the mark is on Polymorph, and the character
  is in the form.
* **Given** that popup, **when** the player closes it, **then** nothing is
  spent.
* **Given** a concentration on Bless, **when** the player clicks
  Transform, **then** the dialog "Cast Polymorph?" shows first.

## Transformed by a spell

A spell of somebody else starts in the Conditions and statuses box. The
menu "+ Add condition" has the entry "Transformed by a spell" after
Exhaustion.[^orc-637] It is on each character that has the menu.

* The entry opens the popup with the same title. The label "Which spell"
  is over the menu with Polymorph, True Polymorph and Animal Shapes. It
  starts at Polymorph. Shapechange is not in the menu.
* The level that sets the limit is the level of this character.
* The form spends nothing and sets no concentration.
* A form from a potion, from an item of a pack, or from the Wand of
  Polymorph starts here too. The button of the wand only spends its
  charge, as today.

Scenarios:

* **When** the player opens "+ Add condition", **then** the last entry is
  "Transformed by a spell".
* **Given** a level 9 fighter, **when** the player picks Polymorph and the
  Giant Ape there, **then** the character is a Giant Ape, and no slot and
  no concentration changes.

## The Cloak of the Bat

The Polymorph option of the Cloak of the Bat transforms at once, with no
popup, because it has one form.[^orc-637] [^orc-639]

* One click spends the use, sets the concentration to Polymorph and
  gives the form Bat. The tab of the form opens.
* The option is in Features & traits and in the Inventory. A click there
  also closes the Inventory, so the player sees the sheet.
* The character keeps the normal Intelligence, Wisdom and Charisma. In
  each other way the form is one of Polymorph.
* The question of a cast comes first when the character concentrates on
  another spell.
* The option of the item data gets the field `form`: the key of the
  creature, the spell, and the scores that stay
  ([Inventory § The item data](inventory.md#the-item-data)).
* The note says "Transformed: Bat. Cloak of the Bat −1 (0 left)."
* At 0 hit points and in a form that cannot cast, the button of the option
  is disabled, with the reason of [Transform](#why-transform-is-disabled)
  or of [Cast](#casting). The circle of the count still works.
* The creatures load at the first click. When they do not load, nothing
  changes, and the toast says "The creatures could not load. Try again."

Scenarios:

* **Given** a rogue with Wisdom 14 and the cloak, **when** the player
  clicks the Polymorph option, **then** the sheet shows the Bat with
  Wisdom 14, the mark is on Polymorph, and the note has Undo.
* **When** the player clicks the option in the Inventory, **then** the
  Inventory closes, and the tab of the form has the focus.
* **Given** creatures that do not load, **when** the player clicks the
  option, **then** no use is spent, and the toast says "The creatures
  could not load. Try again."

# Which forms a source gives

## The creatures of each source

The rules are SRD 5.1.[^orc-637] [^orc-636]

| Source | Creatures | Highest challenge rating | Seen list |
|---|---|---|---|
| Wild Shape | Beasts | By druid level, see [The limits of a druid](#the-limits-of-a-druid) | Yes |
| Polymorph | Beasts | The level of the character | No |
| True Polymorph | Any | The level of the character | No |
| Shapechange | Any but constructs and undead | The level of the character | Yes |
| Animal Shapes | Beasts that are Large or smaller | 4 | No |

* A swarm is not a beast. Shapechange and True Polymorph give swarms.
* **A pack creature with the key of an SRD creature** has one row, and
  the pack wins, as for spells and classes.
* **A creature with no challenge rating** is in the lists of its type.
  It is not past a limit. Its heading is "--", at the end, with the
  accessible name "No challenge rating".
* A creature with no type is only in the list of True Polymorph and
  Shapechange.
* True Polymorph with objects, in both directions, is text only.

Scenarios:

* **When** the list of Animal Shapes opens, **then** it has no Elephant,
  no Giant Constrictor Snake, no Giant Elk and no Killer Whale, because
  they are Huge.
* **When** the list of Wild Shape opens in check mode, **then** it has no
  Swarm of Bats.

## The limits of a druid

* The highest challenge rating is 1/4 from druid level 2, 1/2 from level
  4 and 1 from level 8. [The limits of a circle](#the-limits-of-a-circle)
  can change it.
* A form with a swimming speed needs druid level 4, and one with a flying
  speed needs druid level 8. A circle does not change these two.
* Only the druid levels count, also for a multiclass character.
* The fact "Max CR" of the Wild Shape entry shows the number that
  applies, also when it comes from the circle.

Scenarios:

* **Given** a druid 5 and fighter 3, **when** the popup opens, **then**
  the box "Max CR" says "1/2".
* **Given** a druid 6 whose circle gives challenge rating 2 from level 6,
  **when** the sheet opens, **then** the fact "Max CR" is "2".

## A form that the character cannot take yet

* A form that needs a higher level is in the list, under the closed
  heading "Forms available at higher levels (40)" at its end. It can
  still be picked. The panel says which requirement is not
  met.[^orc-636]
* A form that no level allows does not show: not in the list, not in the
  search, and not in "Choose forms". The owner: "we shouldn't show forms
  that a character will not be able to pick without getting a new class
  or subclass." Without a circle limit, Wild Shape thus shows beasts up
  to challenge rating 1.
* A higher level is a level of the class or the character that sets the
  limit, up to 20. The app does not work out which levels a multiclass
  character has left.
* A circle limit counts with all its rows. A form that the circle allows
  later is under the heading for higher levels.
* A form that was checked as seen and that no level allows now, for
  example after a change of the subclass, stays saved and does not show.

| Requirement | Line in the panel |
|---|---|
| Challenge rating | "You do not meet the requirements for CR 2. Your highest is CR 1." |
| Flying speed | "You do not meet the requirements for flying speed. Allowed from druid level 8." |
| Swimming speed | "You do not meet the requirements for swimming speed. Allowed from druid level 4." |
| Level of a circle's form | "From Circle of the Weathervane, at druid level 10." |

A form can have two of the lines. The line of a circle is alone: it takes
the place of the other three.

Scenarios:

* **Given** a level 2 druid with no circle limit, **when** the player
  opens "Forms available at higher levels" in check mode, **then** the
  Brown Bear is there and the Polar Bear is not.
* **Given** that druid with the Brown Bear checked, **when** the player
  selects it, **then** the panel says "You do not meet the requirements
  for CR 1. Your highest is CR 1/4." and Transform works.
* **Given** a level 2 druid, **when** the player selects the Owl, **then**
  the panel has only the line for flying speed.

## Seen forms

Wild Shape and Shapechange give only creatures that the character has
seen. The character has one list of seen forms for the two, and a wizard
gets it too.[^orc-637] Each popup shows only the seen creatures that its
source gives.

* The list starts empty. It changes only in the popup on the sheet, not
  in the builder and not in Level up.
* A check saves at once, as a sheet change.
* The list is part of the character, so an export and an import keep it,
  also for a creature that the other browser does not have.
* **A creature that is not in the content**, because its pack is off or
  deleted, keeps its row. The row is muted, with the note "not in your
  content". The panel says "This creature is not in your content. Turn
  its pack on in My Content to see its stat block." The player can
  uncheck it. It works again when the pack is back.
* These rows are at the very end of the list, under the heading "--", after
  the creatures with no challenge rating. The search finds them by their
  name. A pressed movement button and a creature type hide them, because the
  app does not know how they move or what they are.

Scenarios:

* **Given** a druid who has checked the Wolf, **when** the popup of
  Shapechange opens for the same character, **then** the Wolf is in its
  list.
* **Given** a wizard who has checked an Adult Red Dragon, **when** the
  character also has Wild Shape, **then** the dragon is not in that list.
* **Given** a checked creature of a pack, **when** the user turns the pack
  off, **then** the row stays, muted, and Transform is disabled.
* **Given** the checked Ash Elk of a pack that is off, and a checked
  Lantern Moth with no challenge rating, **when** the list shows, **then**
  the two are at its end under "--", first the Lantern Moth and then the
  Ash Elk.
* **Given** the same Ash Elk, **when** the player searches for "elk",
  **then** its row shows.
* **Given** the same Ash Elk, **when** the player presses "Climbs",
  **then** its row does not show.

## The limits of a circle

The subclass form has the part "Wild Shape limits" when its class is
Druid.[^orc-636] The [homebrew form](homebrew-forms.md#subclass) has its
fields. The part has two kinds of data:

* **The limit:** the highest challenge rating from a druid level on. Below
  the first row, the limit of the druid applies. With no row, it applies
  at each level.
* **Other forms:** creatures that the circle adds, each with a druid
  level and a number of uses. The player does not check them as seen. The
  limits of the challenge rating, of flying and of swimming do not apply
  to them.

In the popup, the other forms are at the top, under the name of the
circle. Under the name of such a creature, the panel says "From Circle of
the Weathervane. You do not need to have seen it." It shows from the
druid level that its row gives. Below that level, it is under "Forms
available at higher levels", and the bar has the line "From Circle of the
Weathervane, at druid level 10." with
[the requirements](#a-form-that-the-character-cannot-take-yet).

* A creature of the circle shows one time, in the group of the circle.
* Below the level of its row, a beast that the normal rules allow at any
  level before the row follows them: it has the checkbox "Seen", costs one
  use, and has the line of its challenge rating or speed until they allow
  it.
* A creature that is not in the content is a muted row in the group, as
  [a seen form](#seen-forms) is. Below the level of its row, it does not
  show, unless it is checked as seen.

Scenarios:

* **Given** a level 10 druid whose circle adds the Air Elemental for 2
  uses, **when** the popup opens, **then** the Air Elemental is at the
  top, and the cost is "Spends 2 uses of Wild Shape (2 of 2 left)."
* **Given** one use left, **when** the player selects it, **then**
  Transform is disabled, with "This form requires 2 uses of Wild Shape.
  You have 1 left."
* **Given** a level 5 druid whose circle adds the Wolf at level 10 for 2
  uses, **when** the player selects the Wolf, **then** the panel has the
  checkbox "Seen", and the cost is "Spends Wild Shape (2 of 2 left)."
* **Given** a level 2 druid whose circle adds the Brown Bear at level 10 for
  2 uses, **when** the player selects the Brown Bear, **then** the panel says
  "You do not meet the requirements for CR 1. Your highest is CR 1/4." and
  the cost is "Spends Wild Shape (2 of 2 left)."
* **Given** a circle that adds the Fog Stag of a pack that is off, **when**
  the popup opens at the level of its row, **then** its row is muted at
  the top, and Transform is disabled.

## Pack features that change a form

Some pack features spend a use of Wild Shape without a form, or change a
form that is on, for example with more damage or a heal.

* The app does not read such a rule. The feature shows its text, and its
  cost button spends as today.
* The player makes the change by hand: Heal and Set HP work on the form.
* A modifier of a pack subclass still counts in a keeping form, as each
  class feature does.

Scenarios:

* **Given** a pack feature with the text "expend a use of Wild Shape to heal
  in your beast form", **when** a Wolf uses its cost button, **then** one
  use is spent and the hit points do not change.

# The popup

## The frame

One popup serves each source. It is the frame of the
[Spells panel](spells-panel.md#the-frame): the list at the left, the
selected form at the right, and two views on a phone.[^orc-639]

* The title is the name of the source, or "Transformed by a spell". The
  line under it says what sets the limit:
  * Wild Shape: "Druid 5 · No flying speed".
  * An own cast, also at "Change form": "4th-level spell, on yourself",
    with the level of the spell, not of the slot.
  * A spell of somebody else: the classes of the character with their
    levels, "Fighter 9".
* The header has boxes. The body does not repeat them, except in the line of
  the cost and in a requirement that is not met.

| Source | Boxes |
|---|---|
| Wild Shape | "Uses" ("2/2", or "Unlimited"), "Max CR" ("1/2"), "Duration" ("2 hours") |
| Polymorph, True Polymorph, Shapechange | "Max CR", "Duration" ("1 hour") |
| Animal Shapes | "Max CR" ("4"), "Max size" ("Large"), "Duration" ("24 hours") |

* The duration of Wild Shape is half the druid level in hours, rounded
  down.
* The popup opens at the current form of the character when its list has
  that form, or else at the first form of the list. When no form shows,
  because the list is empty or its headings are closed, nothing is
  selected. The right side then says "Select a form to read its stat
  block."
* A [cost button of a circle](#the-cost-buttons-of-a-circle) opens it at the
  creature of its feature, also when a form is on.
* The popup never stays open after Transform.

Scenarios:

* **Given** a level 5 druid, **when** the popup opens, **then** its line
  is "Druid 5 · No flying speed" and its duration is "2 hours".
* **Given** a druid in the form of the Wolf, **when** the popup opens,
  **then** the Wolf is selected.

## The list of forms

* The forms have a heading for each challenge rating, the highest first
  and CR 0 last: "CR 1/2". Under a heading they are A to Z.
* From the top: the other forms of the circle, the headings, "Forms
  available at higher levels", and "--".
* **A row** has the name and small tags for how the creature moves:
  "Climbs", "Flies", "Swims". It is one line. It has no Armor Class and
  no hit points: the owner left them out.[^orc-636]
* **Search:** the field "Search forms" finds a name. A search and a
  filter open each heading. With no result, the list says "No forms
  found."
* **Movement:** the three buttons "Climbs", "Flies" and "Swims". Two
  pressed buttons show only the forms that do both.
* **Creature type:** Shapechange and True Polymorph have a menu that
  starts at "All types" and has the types of the creatures that the source
  gives. It is between the search and the three buttons.
* A source that gives more than beasts opens with its headings closed.
  Each heading shows its count, "CR 5 (12)". Only the heading of the
  current form is open.

Scenarios:

* **Given** the buttons "Flies" and "Swims" pressed, **when** the list
  shows, **then** each row has the two tags.
* **When** the popup of True Polymorph opens, **then** it shows headings
  with counts and no rows, and nothing is selected.
* **When** the player searches for "zzz", **then** the list says "No forms
  found."

## Choose forms

The popup of Wild Shape and of Shapechange has the button "Choose forms"
over the list. It starts the check mode, where the button says
"Done".[^orc-636] [^orc-639]

* In check mode the list has each creature that the source gives, with a
  checkbox on its row. The forms within the limit are first. Beside
  "Done" is the text "Check the creatures that your character has seen."
* Outside check mode, the list has only the seen forms and the other
  forms of the circle.
* The panel has the checkbox "Seen" in the two modes. A form that the
  player unchecks stays selected.
* "Done" can take the selected form out of the list. The first row that
  shows is then selected, as at the open. With no row, the selection
  stays. A form that only the search or a movement button hides is still
  in the list. The focus stays on the button.
* The other forms of a circle have no checkbox.
* The popup opens in check mode when the character has no seen form of
  this source.
* Outside check mode with nothing checked, the list says: This character
  has no seen forms. Select "Choose forms" to check the creatures that
  they have seen.

Scenarios:

* **Given** a new druid, **when** the popup opens for the first time,
  **then** it is in check mode and each checkbox is off.
* **When** the player checks the Wolf and clicks "Done", **then** the
  list has the Wolf only, and a reload keeps it.
* **Given** a new druid with the Ape selected, **when** the player checks
  the Wolf by its box and clicks "Done", **then** the Wolf is selected,
  and the focus is on "Choose forms".
* **Given** the Ape selected and no checked creature, **when** the player
  clicks "Done", **then** the list has no row, and the Ape stays selected.
* **Given** a checked Cat and Wolf, the Cat selected, and a search for
  "wolf", **when** the player clicks "Done", **then** the Cat stays
  selected.

## The panel of a form

From the top: the name, the line with the size, the type and the
alignment, "From {pack name}" for a pack creature, the line of a circle,
the checkbox "Seen", [the stat block](#the-stat-block), and the link
"Open in the Compendium".

The link goes to the entry of the creature in the same tab, as the link of
the Inventory does. A creature that is not in the content has no stat
block and no link.

Scenarios:

* **When** the player selects a creature of the pack "Marsh Beasts",
  **then** the panel says "From Marsh Beasts" under its size and type.

## The bar

A bar at the bottom of the panel is always in view.[^orc-639] It holds
the [items](#unmerged-items), [the cost](#the-cost) and
[Transform](#the-button-transform). It grows upward, so Transform does not
move when a requirement line comes or goes.

## Unmerged items

For a keeping form, the bar has the closed line "Unmerged items" (the
owner's words, 2026-12-31). It opens above the bar, with a checkbox for each equipped item: armor, shield, weapons and magic
items. Under them is the text "Items you choose here work as normal. The
rest merge into your new form and have no effect until you turn back. Ask
your DM for approval to make sure your new form can utilize these items
properly."

* The arrow of the closed line points up, because the list opens above
  it. The arrow of the same line in
  [the tab](#the-tab-of-the-form) points down as usual, because the list
  opens below it.
* The closed line names the checked items: "Unmerged items: Staff of
  Fire".
* Each Transform starts with no item checked, also for a form that the
  character had before.[^orc-634]
* With no equipped item, the line does not show.
* For a replacing form, the bar says "Your items merge into this form and
  have no effect until you turn back."

Scenarios:

* **Given** a level 5 druid with a Shield and a Staff equipped, **when**
  the player opens "Unmerged items", **then** it has the two items,
  and each checkbox is off.
* **Given** the popup of Polymorph, **when** a form is selected, **then**
  the bar has no checkbox for an item.

## The cost

The cost is a line beside Transform. Over it are the lines of
[a requirement that is not met](#a-form-that-the-character-cannot-take-yet).

| Case | Line |
|---|---|
| Wild Shape | "Spends Wild Shape (2 of 2 left)." |
| Wild Shape with a form for 2 uses | "Spends 2 uses of Wild Shape (2 of 2 left)." |
| Druid level 20 | "Your uses of Wild Shape are unlimited." |
| Own cast | The hint of Cast: "4th-level slot · 1 left" |
| Transformed by a spell | "This does not use a spell slot." |
| Change form | "Shapechange is on. You may change forms as an action with no additional cost." The name of the spell is that of the form. |

Scenarios:

* **Given** a level 5 druid with each use left, **when** the Wolf is
  selected, **then** the line says "Spends Wild Shape (2 of 2 left)."

## The button Transform

Transform is the solid button. It has the `paw` icon before its label. The
magic icon of Cast is not for it (the owner, 2026-12-31). The prototype has
no icon there, because it is older than the paw of the
[Notebook look](notebook.md).

## Why Transform is disabled

Transform stays in its place, disabled, and the line of the cost gives
the reason. The first reason that applies shows.

| Order | Case | Text |
|---|---|---|
| 1 | 0 hit points | "You cannot transform at 0 hit points." |
| 2 | No use of Wild Shape left | "No uses of Wild Shape left. They come back after a short or long rest." |
| 3 | Fewer uses than the form needs | "This form requires 2 uses of Wild Shape. You have 1 left." |
| 4 | Nothing left to cast with | The hint of Cast for that case, for example "Each slot that can cast this spell is spent." |
| 5 | Not in the content | "This creature is not in your content." |
| 6 | Not checked as seen | "Check this form as seen first." |

A requirement of the level does not disable Transform.

Scenarios:

* **Given** no use left, **when** the player selects an unchecked Wolf,
  **then** the text is the one of the uses.
* **Given** 1 use left and an unchecked Wolf, **when** the player checks
  "Seen", **then** Transform is on.

# The life of a form

## The start of a form

* Transform is one sheet change. It spends what the source costs, sets
  the form with its unmerged items, and closes the popup. From the Spells
  panel, the panel closes too, so the player sees the sheet.
* A druid 20 has unlimited uses and spends nothing.
* The form starts with the average hit points of its stat block and with
  each of its Hit Dice. Set HP changes the hit points.
* **The character keeps a copy of the stat block.** A form works after
  the user deletes the homebrew creature, turns off its pack or moves the
  character to another browser. An edit of the homebrew creature does not
  change a form that is on.
* The Features & traits box opens [the tab of the form](#the-tab-of-the-form).
* The [status toast](sheet-interactivity.md#the-status-toast) shows the
  note with Undo. It hides after 6 seconds, like the note of a cast.

| Source | Note |
|---|---|
| Wild Shape | "Transformed: Wolf. Wild Shape −1 (1 left)." |
| Druid level 20 | "Transformed: Wolf." |
| Own cast | "Transformed: Giant Ape. 4th-level slots −1 (0 left)." |
| Transformed by a spell | "Transformed: Giant Ape." |
| Change form | "Transformed: Adult White Dragon." |
| The Cloak of the Bat | "Transformed: Bat. Cloak of the Bat −1 (0 left)." |

Scenarios:

* **Given** a druid with 2 uses, **when** the player transforms into the
  Wolf, **then** the form has 11 of 11 hit points, one use is left, and
  the toast says "Transformed: Wolf. Wild Shape −1 (1 left)."
* **Given** a druid in the form of a homebrew beast, **when** the user
  deletes that beast, **then** the sheet still shows the form.

## Hit points in a form

* **Damage, Heal and Set HP** work on the hit points of the form. The
  normal hit points wait. Healing the form does not heal the
  character.
* Temporary hit points stay at the start and at the end of a form, and
  take damage first.
* The maximum is the average of the stat block. Class features and worn
  items do not change it. Exhaustion level 4 halves it, to 1 at least, and
  it halves the normal maximum too. When the level goes to 4, both current numbers
  are written down to their new maximum.
* The note of a concentration after damage shows as it does with no form.
* The Hit dice box and its popup use the Hit Dice of the form and the
  Constitution modifier of the form. The normal Hit Dice do not change.
* The Death saves box stays. A character in a form is above 0 hit points,
  so its circles are empty unless the player clicks them.

Scenarios:

* **Given** a Wolf with 11 hit points and 5 temporary hit points,
  **when** the character takes 8 damage, **then** the temporary hit
  points are 0 and the Wolf has 8.
* **Given** a druid with 20 of 38 normal hit points in the form of a
  Wolf with 5, **when** the player heals 10, **then** the Wolf has 11,
  and the normal hit points are 20.
* **Given** a Brown Bear with 34 hit points, **when** exhaustion goes to
  4, **then** the Bear has 17 of 17.

## At 0 hit points

At 0 hit points the form ends with no question, and the damage that is
left goes to the normal hit points.[^orc-635]

* The leftover damage follows the rules of
  [Damage](sheet-interactivity.md#the-hit-points-popup). When it takes
  the normal hit points to 0, the character is unconscious. The character
  dies at once when the damage that is still left is equal to the normal
  maximum or more. Only this step tests an instant death.
* Set HP with 0 ends the form too, with no leftover damage.
* **Concentration.** For Polymorph, True Polymorph and Shapechange from
  their own cast, the concentration on the spell ends. For Animal Shapes it
  stays, because other creatures can still be in a form. A concentration
  on another spell stays too, unless the normal hit points also reach 0.
  When one is still on, its note asks for the save, with the DC from the
  full damage.
* The damage rule of the engine (`damage` in
  `packages/engine/src/play/hit-points.ts`) gives the damage that is left.

| Case | Note |
|---|---|
| Damage is left | "10 damage. Wolf at 0 hit points: turned back, and 9 damage to your normal hit points." |
| No damage is left | "11 damage. Wolf at 0 hit points: turned back." |
| The normal hit points reach 0 too | "10 damage. Wolf at 0 hit points: turned back, and 9 damage to your normal hit points. 0 hit points: unconscious, make a death save." |
| Set HP with 0 | "Hit points set to 0. Wolf at 0 hit points: turned back." |

Scenarios:

* **Given** a Wolf with 1 hit point and 20 normal hit points, **when** the
  character takes 10 damage, **then** the form ends, the character has 11
  hit points, and the note is the first of the table.
* **Given** a Wolf with 1 hit point, 9 normal hit points and a normal
  maximum of 30, **when** the character takes 40 damage, **then** the
  character is dead: 39 damage is left, 9 of it takes the hit points to
  0, and 30 is still left.
* **Given** a concentration on Moonbeam from before the form, **when** the
  form drops to 0 and the normal hit points do not, **then** the mark on
  Moonbeam stays.

## Turn back

* "Turn back" is in [the entry of Conditions and
  statuses](#the-form-in-conditions-and-statuses) and in the tab. It acts
  at once, with no question.
* The normal hit points are what they were before the form. The hit
  points of the form are gone.
* For Polymorph, True Polymorph and Shapechange from their own cast, Turn
  back ends the concentration on the spell. For Animal Shapes it stays.
* A spell of somebody else ends on the sheet only with Turn back.
* The note says "Turned back from Wolf." It has Undo and hides after 6
  seconds. When a concentration ends with it, the note adds
  "Concentration on Polymorph ended."

Scenarios:

* **Given** a druid with 20 normal hit points in the form of a Wolf,
  **when** the player clicks "Turn back", **then** the hit points are 20
  and the toast says "Turned back from Wolf."
* **Given** a druid in a form of their own Animal Shapes, **when** the
  player clicks "Turn back", **then** the mark on Animal Shapes stays.

## A form that ends by itself

These end a form with no question:

| Cause | Forms |
|---|---|
| 0 hit points | Each |
| Death, also from exhaustion level 6 | Each |
| The condition Unconscious | Wild Shape |
| The end of the concentration on the spell, for any reason | A form from their own cast, but not a lasting True Polymorph |

* The form ends in the same sheet change as its cause.
* **The note stays**, with its Undo, until the user closes it or makes the
  next change. It is the note of a new level
  ([Level up § The note with Undo](level-up.md#the-note-with-undo)): it is
  over the text of the toast and has an X. When a concentration also asks
  for a save, that note is over it.
* The text is the text of the cause, and then "Turned back from Wolf."
  Examples: "Unconscious added. Turned back from Wolf." and
  "Concentration on Polymorph ended. Turned back from Giant Ape."
* A third failed death save has no text of its own, so the note starts with
  what ended: "Turned back from Wolf."
* A long rest that turns the character back is not in this list. Its
  dialog says it before.

Scenarios:

* **Given** a druid in Wild Shape, **when** the player adds Unconscious,
  **then** the form ends, and the note "Unconscious added. Turned back
  from Wolf." is still there after 6 seconds.
* **Given** a Giant Ape from their own Polymorph, **when** the player adds
  Stunned, **then** the note is "Stunned added. Concentration on Polymorph
  ended. Turned back from Giant Ape."
* **Given** a Giant Ape from a spell of somebody else, **when** the player
  adds Unconscious, **then** the form stays.

## Undo of a form

Transform, Change form, Turn back and each end of a form have an Undo
button in their note. Undo puts back the whole play state from before the
change: the form with its hit points, the uses, the slots, the
concentration and the conditions. It is one sheet change.

| After the change | Text after Undo |
|---|---|
| Transform with Wild Shape | "Wild Shape undone." |
| Transform with a spell or with the cloak | "Polymorph undone." |
| Change form | "Change undone." |
| Turn back | "Transformed: Wolf." |
| Damage that ended the form | "10 damage undone. Transformed: Wolf." |
| A condition that ended the form | "Unconscious removed. Transformed: Wolf." |
| The end of a concentration | "Transformed: Giant Ape." |
| Set HP with 0, or a third failed death save | "Transformed: Wolf." |
| Exhaustion level 6 | "Exhaustion 6 → 5. Transformed: Wolf." |
| A cast that ended the concentration of the form | "Cast of Web undone. Transformed: Giant Ape." |

These notes follow the rules of
[Undo a cast](sheet-interactivity.md#undo-a-cast): only the last change
has an Undo, and there is no undo stack.

Scenarios:

* **Given** a Transform with "Cast on yourself" that ended Bless, **when**
  the player clicks Undo, **then** the slot is back, the mark is on Bless,
  and the character has the normal values.
* **Given** the note after 10 damage at 0 hit points, **when** the player
  clicks Undo, **then** the Wolf has 1 hit point again, and the normal hit
  points are as before.

## A new form in a form

A character has one form at a time.[^orc-635]

* **Wild Shape again** works directly from "Transform…". It spends a use,
  and the new form has full hit points, also when it is the same
  creature. The normal hit points do not change. To just stay in
  the form longer, the player marks a use as spent on the Wild Shape
  entry.
* **Shapechange and Animal Shapes** have the button "Change form" in the
  tab. It opens the popup, and Transform costs nothing.
  * Shapechange: the hit points do not rise. They are the lower of the
    current number and the average of the new form.
  * Animal Shapes: the new form has full hit points.
  * The button shows while the character concentrates on the spell, and
    for Animal Shapes also when somebody else cast it.
* **Another source** replaces the form. At its end, the character has no
  form: the form before it does not come back. When the form before it
  came from their own cast, the concentration on that spell ends, and the
  note of the new form adds "Concentration on Polymorph ended."
* A new form starts with each item merged and each limited action full.

Scenarios:

* **Given** a Wolf with 3 hit points and one use left, **when** the player
  transforms into the Wolf again, **then** it has 11 hit points and no use
  is left.
* **Given** Shapechange with an Adult Red Dragon at 100 hit points,
  **when** the player changes to an Adult White Dragon with an average of
  200, **then** the new form has 100.
* **Given** a druid in Wild Shape who gets a Polymorph from somebody else,
  **when** the Giant Ape drops to 0 hit points, **then** the character has
  no form.

## A short rest in a form

A short rest does not end a form. The Short rest dialog works on the
form.

* The section for the hit dice, and the rows "Hit points" and "Hit dice",
  have the numbers of the form.
* Each spent [limited action](#limited-actions-and-traits) that a short rest
  gives back has a row, with its name and "+1".
* The resources, the uses and the slots of the character come back as
  usual, also the uses of Wild Shape.

Scenarios:

* **Given** a Wolf with 4 of 11 hit points, **when** the player spends one
  d8 of the Wolf with the roll 5, **then** the Wolf has 10, and the normal
  hit dice do not change.

## A long rest in a form

A long rest turns the character back.[^orc-635] The dialog shows it as the
first row of "This rest will change": "Wild Shape - Wolf: turn back". The
rows "Hit points" and "Hit dice" have the normal numbers, and they say
"Normal HP" and "Normal hit dice".

**The checkbox** "Stay in the form of the Wolf" shows for:

* Wild Shape from druid level 16, where the form lasts 8 hours or more.
* True Polymorph. It is on at the start only for
  [a lasting form](#a-true-polymorph-that-lasts).

For Wild Shape, and for each other True Polymorph, it is off at the
start. When it is on:

* The first row says "Wild Shape - Wolf: 5 → 11 / 11" with the hit points
  of the form, or "No change".
* The form and the normal hit points both go to full. The Hit Dice of
  both come back by the rule of a long rest.
* The limited actions of the form come back. They and the Hit Dice of the
  form have no row in the list.
* A True Polymorph that is not lasting ends with its concentration, which
  a long rest clears. Thus, when the player checks the box for their own
  cast, the rest makes the form a lasting one.

The dialog keeps its size when the checkbox changes.

Scenarios:

* **Given** a level 8 druid in Wild Shape, **when** the Long rest dialog
  opens, **then** its first row is "Wild Shape - Wolf: turn back" and it
  has no checkbox for the form.
* **Given** a level 16 druid in Wild Shape, **when** the player checks
  "Stay in the form of the Wolf" and clicks Finish, **then** the form has
  full hit points, and so do the normal hit points.
* **Given** a lasting True Polymorph, **when** the dialog opens, **then**
  the checkbox is on.

## A True Polymorph that lasts

True Polymorph lasts until it is dispelled when the caster concentrates
on it for the full hour. The app has no clock, so the player says it.

* For a form from their own True Polymorph, the tab has the button "Keep the
  form without concentration". Its hint is "For a True Polymorph that you
  concentrated on for the full hour. The form then lasts until it is
  dispelled."
* The button ends the concentration and keeps the form. The note says
  "Concentration on True Polymorph ended." Its Undo puts the mark back,
  with the text "Concentrating on True Polymorph."
* The button then goes. No other form has it.
* A lasting form still ends at 0 hit points.

Scenarios:

* **Given** a form from their own True Polymorph, **when** the player clicks
  the button, **then** the mark is gone, the form stays, and a new
  concentration on Bless does not end the form.

## Conditions, exhaustion and concentration

* The conditions, the exhaustion level, the inspiration and the
  concentration mark stay at the start and at the end of a form.
* The conditions and exhaustion change the speeds of the form as they
  change the normal ones.
* The note "immune" in the menu of the conditions uses the immunities that
  the character has in the form.

Scenarios:

* **Given** a druid with the condition Prone, **when** the druid becomes a
  Wolf and turns back, **then** Prone is on at each step.
* **Given** a wizard as an Iron Golem by True Polymorph, **when** the menu
  "+ Add condition" opens, **then** Poisoned has the note "immune".

## Level up and the builder in a form

* Level up and the builder read and write the normal values. The form
  stays.
* The hit points of a new level go to the normal hit points, by the rules
  of [Current hit points](level-up.md#current-hit-points).
* The Summary of Level up compares the normal values.
* A new druid level does not end a form that is on.

Scenarios:

* **Given** a druid 7 in the form of a Wolf with 5 hit points, **when** the
  player takes druid level 8, **then** the Wolf still has 5, and the
  normal hit points have the rise of the level.

# The values of the sheet

## How the numbers are made

* The engine evaluates the character a second time, with the form and only
  the unmerged items as input. The first evaluation stays beside it. It gives
  the normal values for the marks, the builder, Level up and the
  Characters page.
* `evaluate2014` thus takes the form of the play state. Without a form it
  gives what it gives today. The cache of the app (`character-2014.ts`)
  depends on the form too. One evaluation takes about 4 ms.[^orc-633]
* For merged armor, the engine gets `wornArmor: null` and `wieldedShield:
  null`. Without the two values it would pick the best pair.
* The speed, the senses and the attacks of a creature are texts in its
  record. The engine has one strict reader for each. When it cannot read a
  text, the sheet shows the text and no wrong number. The readers read 313
  of the 317 SRD speeds, 316 of the 317 senses and 497 of the 514
  attacks.[^orc-632]

## The table of the values

From the round of ORC-634.[^orc-634]

| Value | Wild Shape, Shapechange | Polymorph, True Polymorph, Animal Shapes |
|---|---|---|
| Strength, Dexterity, Constitution | The form | The form |
| Intelligence, Wisdom, Charisma | Normal | Polymorph and True Polymorph: the form. Animal Shapes: normal |
| Skills and saves | The higher of two numbers, see below | The stat block |
| Proficiency bonus | Normal | The form, from its challenge rating |
| Armor Class | See [Armor Class](#armor-class) | The stat block |
| Initiative | Dexterity of the form, plus the bonuses of the character | Dexterity of the form |
| Critical hits with weapons (ORC-593) | Normal | On a 20 |
| Speeds | The form, plus class features and the items that the form wears | The form |
| Senses | The form, plus the items that the form wears | The form |
| Resistances, immunities | Those of the character and of the form | The form |
| Spell save DC, spell attack, slots | Normal | Normal |
| Languages, tools | Normal | Normal |

* **A skill or a save in a keeping form.** The first number uses the
  ability score that counts in the form, with the proficiencies and the
  proficiency bonus of the character. The second number is the one of the
  stat block. The higher one shows. A proficiency that only the form has
  adds nothing to the first number. A bonus that is no proficiency, such as
  that of a Ring of Protection that the form wears or of Aura of
  Protection, adds to both numbers.
* **The proficiency bonus** is the normal one, also when a merged item adds
  to it, such as an Ioun Stone of Mastery.
* **A number that the stat block does not name** is the ability modifier of
  the creature.
* **The mental scores of a keeping form** are the normal ones, also when a
  merged item gives them, such as a Headband of Intellect. The skills and
  the spell save DC thus agree.
* **Animal Shapes** keeps the mental scores. A skill or a save on one of
  them is the higher of that modifier and the number of the stat block.
  The bat of [the cloak](#the-cloak-of-the-bat) has the same rule.
* **Passive Perception** follows the Perception of the form.
* **The proficiency bonus of a creature with no challenge rating** is +2.
* **A class feature** that adds to a number still adds in a keeping form,
  but not to the hit points of the form.
* **A class feature that gives a speed** counts too, when its number is
  higher than that of the form. The same is true for a subclass. A speed
  from a feat such as Mobile does not count, and Darkvision from a class
  does not count.
* **An item that sets a score**, such as a Belt of Hill Giant Strength,
  raises the score of the form when the form wears it and its number is
  higher. The attacks and the hit points of the form stay as printed.
* **An item that changes a speed or gives Darkvision** changes the number
  of the form when the form wears it.
* When the engine cannot read the text of the speed or of the senses, no
  item and no feature adds to it.
* **A stat block whose note names armor or a shield**, such as the Knight
  with "plate", counts as wearing it. Unarmored Movement and Martial Arts
  of a monk do not work in such a form, and Fast Movement of a barbarian
  does not work with heavy armor.
* **Darkvision** of the race is gone, unless the form or an item that it
  wears has it.
  Blindsight, tremorsense and truesight each get a row where Darkvision
  is.
* The Speed box shows each speed of the form.
* The size of the form shows only in the tab. The weight limit keeps the
  normal Strength and size.
* The number of uses of a feature does not change in a form.

Scenarios:

* **Given** a level 5 druid with Wisdom 18, Dexterity 14 and no
  proficiency in Perception and Stealth, **when** the druid is a Wolf,
  **then** Perception is +4, because the Wolf has +3, and Stealth is +4,
  because the normal number is +2.
* **Given** a level 9 wizard as a Giant Ape by Polymorph, **when** the
  sheet shows, **then** Intelligence is 7, and the spell save DC is the
  normal one.
* **Given** a dwarf druid as an Eagle, **when** the sheet shows, **then**
  it has no row Darkvision.
* **Given** a druid as a Wolf that wears a Ring of Protection, **when** the
  sheet shows, **then** each save is 1 higher than without the ring, also
  a save with the number of the stat block.
* **Given** a dwarf druid as an Eagle that wears Boots of Striding and
  Springing and Goggles of Night, **when** the sheet shows, **then** the
  walking speed is 30 feet and Darkvision is 60 feet.
* **Given** a druid whose subclass adds 10 feet to the speed and gives a
  swimming speed of 30 feet, **when** the druid is a Wolf, **then** the
  speeds are 50 feet and swim 30 feet.
* **Given** a Champion with a critical hit on 19 or 20, **when** the
  Champion is a Wolf by Wild Shape, **then** it stays 19 or 20.
* **Given** the same Champion, **when** it is a Wolf by Polymorph, **then**
  a critical hit is a 20 only, and Attacks has no line for it.

## Armor Class

* A replacing form has the Armor Class of its stat block. The menu has
  that one row.
* A keeping form has the highest of these: the stat block, a formula of a
  class such as Unarmored Defense with the Dexterity of the form, and the
  armor and shield that the form wears, also with the Dexterity of the
  form.
* **A Shield that the form wears** adds its bonus to each of these, also to
  the stat block. It does not when the note of the stat block already
  names a shield.
* A formula of a class or an item has no row while the form wears armor. A
  formula that does not allow a shield, such as Unarmored Defense of a
  monk, has no row while the form wears a Shield. The row of the stat block
  stays in both cases.
* Only a formula of a class, a subclass or an item that the form wears
  counts. A formula of the race or of a feat, such as natural armor, has
  no row.
* **Armor or a shield in the note of the stat block** counts as worn. With
  "plate" there is no row for a formula, and with a shield none for a
  formula that does not allow one. A bonus that needs no armor and no
  shield, such as that of Bracers of Defense, does not count with either.
  A bonus that needs armor, such as that of the Defense fighting style,
  counts while the form wears armor, its own or an item.
* The menu "Show AC for" and the table "AC by armor" list each of them.
  The row of the stat block is "Brown Bear (natural armor)", or only the
  name when the stat block has no note.
* A pick in the menu changes which row shows, and it stays for this form.
  It does not equip an item and does not change what the form wears.
* When the number differs from the normal one, the title of the menu is
  "Show AC for (your normal 15)".

Scenarios:

* **Given** a barbarian and druid with Constitution 16 whose Unarmored
  Defense counts, as a Brown Bear with Dexterity 10 and Constitution 16,
  **when** the sheet shows, **then** the Armor Class is 13, and the menu
  has the row "Brown Bear (natural armor)" with 11.
* **Given** a Wolf with an Armor Class of 13 that wears a Shield, **when**
  the sheet shows, **then** the Armor Class is 15, and the menu has no row
  for the merged armor.
* **Given** a barbarian and druid as a Brown Bear that wears Leather armor,
  **when** the menu opens, **then** it has the rows Brown Bear (natural
  armor) and Leather, and no row for Unarmored Defense.
* **Given** a monk as a Knight by Shapechange, **when** the sheet shows,
  **then** the Armor Class is 18, the menu has only the row Knight (plate),
  and the speed is 30 feet.

## The attacks

* The attacks of the form take the place of the weapons, with the bonus
  and the damage as printed: "Bite", "+4", "2d4+2 Piercing".
* The rest of the text of an attack is small, under its row: "Reach 5
  ft., one target. If the target is a creature, it must succeed…".
* Multiattack and each other action come under the table with their
  text.
* An attack whose bonus or damage cannot be read shows its full text
  under the table, and no row.
* **A weapon** has a row only when the form wears it, with the scores of
  the form.
* **In a keeping form**, Extra Attack stays on the sheet beside
  Multiattack, and a breath weapon of the race stays, with the
  Constitution of the form. The unarmed strike of a monk stays too, because
  Martial Arts is a class feature. In a replacing form all three go.
* **Attack cantrips** are not in the box while the character cannot cast.
* A row of the box has no form mark. The disadvantage mark of a condition
  is on each row, as with no form.

Scenarios:

* **When** a druid is a Wolf, **then** the Attacks box has the row Bite
  and no row for the Scimitar.
* **Given** a Scimitar that the form wears, **when** the box shows, **then**
  it has the rows Bite and Scimitar.
* **Given** a monk and druid as a Wolf, **when** the box shows, **then** it
  has the rows Bite and Unarmed Strike.
* **Given** a homebrew beast with the attack text "Claws. A big swipe.",
  **when** the box shows, **then** the text is under the table, and the
  table has no row Claws.

## Limited actions and traits

An action, a trait or a reaction of a creature can have a limit. On the
sheet it has circles to click, as a feature with uses has.[^orc-638]

| Text of the limit | Circles | What gives them back |
|---|---|---|
| "n/Day", for example "3/Day" | n | A long rest |
| "Recharge n" or "Recharge n–m", for example "Recharge 5–6" | 1 | A short or a long rest. During a fight, the player clicks the circle back on after a good roll |
| "Recharges after a Short or Long Rest" | 1 | A short or a long rest |
| Another text | None | It shows as text |

* The dash of a range can be a hyphen.
* The circles of an action are in the Attacks box and in the tab. The two
  show the same count. The circles of a trait or a reaction are in the tab,
  because the Attacks box has only the actions.
* A new form starts with each circle free.
* The spent circles are a part of the form in the play state. They go with
  the form, and Undo brings them back.
* The popup and the Compendium show the limit as text.

Scenarios:

* **Given** a Giant Spider form, **when** the player clicks the circle of
  Web in the Attacks box, **then** the circle in the tab is spent too.
* **Given** that spent circle, **when** the character finishes a short
  rest, **then** it is free.

## Casting

| Form | Cast |
|---|---|
| Wild Shape before druid level 18 | Disabled |
| Wild Shape from druid level 18 (Beast Spells) | Works |
| Shapechange | Works |
| Polymorph, True Polymorph, Animal Shapes | Disabled |

SRD 5.1 lets a True Polymorph form cast when the creature can. The app does
not model the spells of a creature, so Cast is disabled there too.

* When the character cannot cast, the label row of the Spellcasting box
  says "No casting in this form", in red and semibold, as the causes on
  the sheet are.
* The Cast button in the Spells panel is disabled, and its reason is a
  tooltip on the button (`ReasonButton`), as for Level up. It takes no
  line under the button. The reason is "You cannot cast spells in Wild
  Shape before druid level 18." or "You cannot cast spells in this form."
* The rule is for each control of a cast: "Cast on yourself", the
  Concentrate button, and a spell with its own uses.
* The slot circles still work, and a spell that is already on stays on.
  The cost button of a feature that spends a slot works too.

Scenarios:

* **Given** a level 5 druid as a Wolf with a concentration on Moonbeam,
  **when** the Spells panel opens on Moonbeam, **then** Cast is disabled
  with the first reason, and the mark stays.
* **Given** a level 18 druid as a Wolf, **when** the panel opens, **then**
  Cast works, and the label row says nothing.

## Features and traits in a replacing form

* The entries of the Features & traits box stay in their tabs, muted. One
  line is over them: "Your class features, race traits and feats have no
  effect in this form."
* Their uses still work, because a player can need to correct a count.
* The line comes with the form, when the whole sheet changes. It takes no
  space without a form.
* The Items tab and the tab of the form do not have the line.
* A keeping form changes nothing in these entries.

Scenarios:

* **Given** a fighter as a Giant Ape by Polymorph, **when** the All tab
  shows, **then** the line is at its top, and a click on a circle of
  Second Wind still spends it.

## Merged items

* An equipped item is **merged** unless the player checks it in "Unmerged
  items". A merged item has no effect on the form. In a replacing form
  each item is merged. This document says that the form wears an unmerged
  item.
* The row of a merged item is muted and has the tag "Merged". Its uses
  still work. So is each entry that a merged item gives, such as the one
  of the Boots of Speed.
* A merged item stays equipped, attuned and in the Inventory, with its
  weight.
* An item that the form wears gives its bonuses to the form.
* An item that the player equips while in a form starts merged. An item
  that the DM says falls to the ground is merged for the app.
* An item that is no longer equipped is no longer in the list, and the
  form does not wear it.

Scenarios:

* **Given** a druid as a Wolf who wears nothing, **when** the Items tab
  shows, **then** the row of the Staff of Fire has the tag "Merged".
* **Given** a druid as a Wolf with merged Boots of Speed, **when** the All
  tab shows, **then** the entry Boots of Speed has the tag "Merged".
* **Given** a Wolf form, **when** the player attunes to a Ring of Protection
  and checks it in "Unmerged items", **then** the Armor Class and the
  saves have its bonus.

# The sheet in a form

## The mark

A number that the form changes has a green mark after it.[^orc-640]

* The mark is at the top right of the number, and not at the middle of its
  height (the owner, 2026-12-31). Its top is one block above the top of
  the digits.
* It is an icon of the app: the smaller of the two sparks of the
  `sparkles` icon. It is four blocks around an empty center, with no edge
  and no shadow, in `--success`. Beside a large number it is 9px (3px for a
  block), and beside a small number 6px (2px for a block). On the stroke
  of the [highlighter](notebook.md#the-highlighter) it has the color of the
  text there.
* **Only a number that differs from the normal one has it.** It is on the
  ability boxes, the saves, the skills, the proficiency bonus, the
  passive perception, the Armor Class, the initiative, the Speed box and
  the Hit dice box. An ability box has one mark: on the modifier, or on
  the score when only the score differs.
* The Speed box has one mark for all its speeds. The Hit Points box has
  none, because it shows the normal number. The rows of the Attacks box,
  the senses and the resistances have none.
* **No layout shift.** The mark is out of the flow of the text. The space
  between the number and the name of a save or a skill is a few pixels
  wider, also with no form.
* **With a condition**, the mark stays on the number and the red cause
  stays under it. When a condition makes the speed 0 with and without the
  form, the box has no mark.

**The normal value.** A hover, the keyboard focus or a tap on a marked
number shows a small popup with two lines: "Value modified by Wild Shape"
and "Normal Value: +2". The first line has the name of the source.

* A marked number that is not a control becomes a button with the
  accessible name "Stealth +4. Value modified by Wild Shape. Normal Value:
  +2".
* A number that is in a control, such as an ability box, shows the popup
  with the hover and the focus of the control, and the control keeps its
  click. Its description has the two lines.
* Escape, a scroll and a tap outside close the popup.

Scenarios:

* **Given** a druid with Stealth +2 as a Wolf with +4, **when** the player
  points at the number, **then** the popup says "Value modified by Wild
  Shape" and "Normal Value: +2".
* **Given** Perception +4 with and without the form, **when** the sheet
  shows, **then** Perception has no mark.
* **Given** the condition Restrained, **when** the druid becomes a Wolf,
  **then** the speed is 0 with the red caption and with no mark.

## The Hit Points box in a form

* The box has a third part, at its right, with the label "Normal HP" and
  the normal current and maximum hit points: "32 / 33". The owner picked
  it.[^orc-640]
* The third part is text and not a button. The hit points popup of the
  second part works on the form.
* At exhaustion level 4 the two maximums are halved.
* The box is narrow on a desktop. A maximum of 100 or more has smaller
  digits, and the caption "MAXIMUM HALVED · EXHAUSTION" is on two lines.
  The box keeps its height.
* The Hit dice box shows the dice of the form with the mark. Its normal
  value names each normal pair: "3 / 5 d8".

Scenarios:

* **Given** a druid with 32 of 33 hit points, **when** the druid becomes a
  Wolf, **then** the box shows 11 / 11 and "Normal HP" 32 / 33.

## The form in Conditions and statuses

* The form is the first token of the box, before the concentration mark.
  Its text is "Wild Shape - Wolf".
* It is a [page marker](notebook.md#conditions-as-page-markers), as each
  token is. Its darker end holds the button "Turn back" in place of the X.
* A click on its name opens the tab of the form and scrolls to it. The
  accessible name is "Wild Shape - Wolf: show the stat block". On a phone
  it goes to the Features tab.

Scenarios:

* **Given** a druid as a Wolf who concentrates on Moonbeam, **when** the
  box shows, **then** its first token is "Wild Shape - Wolf", and the
  second is "Concentrating on Moonbeam".
* **When** the player clicks the name, **then** the tab "Wild Shape - Wolf"
  opens.

## The tab of the form

The Features & traits box has a tab for the form, with its full name:
"Wild Shape - Wolf", "Shapechange - Giant Constrictor Snake".[^orc-640] The Features and traits
spec has the rules of [its place](features-and-traits.md#the-app-tabs), of
[its name in the row](features-and-traits.md#the-tab-row) and of
[when it opens](features-and-traits.md#the-open-tab). When the Organize
mode starts on this tab, All opens.

From the top, the tab has:

1. The name of the creature, and the line with its size, type and
   alignment.
2. The buttons "Change form", for Shapechange and Animal Shapes, and "Turn
   back".
3. "Keep the form without concentration" with its hint, for
   [True Polymorph](#a-true-polymorph-that-lasts).
4. "Unmerged items", as one closed line that names them. It opens to the
   checkboxes and the text of [the popup](#unmerged-items). A check
   changes the sheet at once. It is the only place to change the items
   during a form. A replacing form has the line "Your items merge into
   this form and have no effect until you turn back."
5. [The stat block](#the-stat-block) without the Armor Class, the hit
   points, the speed and the ability scores: the sheet shows them. It
   starts at the saves.
6. The link "Open in the Compendium". It opens the creature of the pack
   that has its key now, or else the SRD creature.

Scenarios:

* **When** the tab of a Wolf opens, **then** its stat block starts at the
  skills and has no Armor Class.
* **Given** the tab of a Wolf, **when** the player checks a Ring of
  Protection in "Unmerged items", **then** the saves change at once,
  and the closed line names the ring.

# The stat block

One part of the app shows a creature in the popup, in the tab and in the
Compendium.[^orc-638] [^orc-639]

* **The look:** lines, as the rules print them. Each fact is a bold label
  and its value on one line. The six abilities are in one row: "STR" over
  "12 (+1)". A trait and an action start with their name in bold italic.
* **The order** is the one of the SRD:
  1. The size, the type and the alignment.
  2. Armor Class, hit points with the dice, speed.
  3. The six abilities.
  4. Saving throws, skills, damage vulnerabilities, resistances and
     immunities, condition immunities, senses, languages, challenge.
  5. The traits.
  6. Actions, reactions, and legendary actions.
  7. The flavor text, `description` in the record.
* **The numbers are those of the creature, as printed**, also in the tab.
  A druid with Wisdom 18 as a Wolf reads Perception +3 in the tab and +4
  on the sheet.
* **Legendary actions** show only in the Compendium, because a form cannot
  use them. Legendary Resistance is a trait, so it stays.
* **Spellcasting.** A form of Shapechange has no trait Spellcasting, because
  the spell gives a creature without it. The panel of its popup leaves it
  out too.
* **The challenge** has its XP: "1/4 (50 XP)". The XP comes from the SRD
  table, because the record does not have it.
* **A missing part** of a homebrew creature has no line. The converter of
  a pack fills in a value for the engine, such as Armor Class 10, a
  challenge rating of 0 and the type humanoid, so its record must also say
  which values were absent.
* **Missing senses:** the line gives the passive Perception, from the
  Perception bonus or the Wisdom of the creature.

Scenarios:

* **When** the stat block of a Wolf shows in the popup, **then** its line
  "Challenge" says "1/4 (50 XP)", and the ability row has six scores.
* **Given** a homebrew beast with no challenge rating and no senses,
  **when** its stat block shows, **then** it has no line "Challenge", and
  "Senses" gives its passive Perception.
* **When** the stat block of an Adult Red Dragon shows in the popup of
  Shapechange, **then** it has Legendary Resistance and no legendary
  actions.

# The monsters of the Compendium

The rules of the pages are in the [Compendium spec](compendium.md#the-monsters):
the type Monsters with its list, its filters and its entry, the part
"Forms" that links Wild Shape and the four spells to a filtered list, and
the links on the spells in the text of a monster.[^orc-638] They are the
last pages that this project builds (round 1 of the map). They are the
ticket [Compendium: entries for
monsters](https://linear.app/orc-alchemy/issue/ORC-87).

# The homebrew forms

## The Wild Shape limits of a subclass

The fields of the part, its help lines and its stored keys are in the
[Homebrew forms spec](homebrew-forms.md#wild-shape-limits).

## Suggested limits

An imported circle has its limit and its creatures only in the text of its
features. The app reads them and suggests them, in the subclass form and
on the Review interactivity page. One click accepts. Until then, the
circle has the limit of the druid.[^orc-636] The text rules are in
[Homebrew forms § Rules for the Wild Shape
limits](homebrew-forms.md#rules-for-the-wild-shape-limits). The sheet
never reads the text.

## The Monster form

The Monster form shows what the sheet gets from the text of a speed and of
an attack, and its Challenge rating says when nothing is picked. The rules
are in [Homebrew forms § Monster](homebrew-forms.md#monster).

# The record

## The form in the play state

The form is one optional field of the play state, `form`. With no form,
the field is absent.[^orc-634]

| Key of `form` | Value |
|---|---|
| `source` | `"wild-shape"`, `"polymorph"`, `"true-polymorph"`, `"shapechange"` or `"animal-shapes"` |
| `creature` | The copy of the stat block: the engine record of the monster, without its legendary actions, and for Shapechange without its trait Spellcasting |
| `ownCast` | `true` when the concentration mark of this character carries the form. Absent for a spell of somebody else and for Wild Shape |
| `lasting` | `true` for a True Polymorph that lasts without concentration |
| `keeps` | The abilities that stay normal, for the Cloak of the Bat: `["int", "wis", "cha"]` |
| `currentHp` | An integer, or `null` for full |
| `hitDiceSpent` | An integer: a creature has one die size |
| `unmerged` | A list of the identities of the unmerged items ([Inventory § The identity of an item](inventory.md#the-identity-of-an-item)) |
| `spent` | A map of the name of an action, a trait or a reaction to its spent count |
| `shownAc` | The pick of "Show AC for" in this form: `"form"`, or `{ "armor", "shield" }` |

* **The field must be optional.** A required field makes each version 3
  file of today fail to import.
* The import schema (`Play` in
  `packages/engine/src/orcbrew/character-schema.ts`) has the field, and
  `play-form.ts` beside it checks the form. The schema drops an unknown
  field of the play state with no message, so a new field of the play state
  must be in it.
* A `form` that is not valid reads as no form, and the rest of the play
  state stays.
* `currentHp`, `tempHp`, `deathSaves` and `hitDiceSpent` of the play state
  are always the normal ones.
* An older version of the app that opens such a record shows the character
  without the form.

Scenarios:

* **Given** a druid as a Wolf with 5 hit points, **when** the user exports
  the character and imports the file in another browser, **then** the
  sheet shows the Wolf with 5 hit points.
* **Given** a version 3 file with no `form`, **when** the user imports it,
  **then** it imports as today.

## The seen forms in the record

The seen forms are in `values.other["orc-alchemy.sheet/seen-forms"]` of
the entity, a list of `{ "key": "wolf", "name": "Wolf" }`. No rule of the
engine reads them, so a check does not evaluate the character again.

* The name is there for a creature that the content does not have now.
* A reader accepts a value that is not valid and gives an empty list.
* With no seen form, the key is absent.

Scenarios:

* **When** the player unchecks the last seen form, **then** the record has
  no key `orc-alchemy.sheet/seen-forms`.
* **Given** a record whose value is a text, **when** the popup opens,
  **then** the list is empty and the sheet shows no error.

## The monsters file

* The app does not load the monsters of the engine today
  (`loadMonsters2014`, 79 KB compressed). It loads them when a popup of
  this document opens, when the subclass form or the Review page needs
  the names of creatures, and with the index of the Compendium.
* A sheet in a form does not need the file, because the play state has the
  stat block. The Cloak of the Bat needs it at the click.
* While the file loads, the list of the popup says "Loading creatures…".
  When it fails, it says "The creatures could not load: {reason}" with the
  button "Try again", as the other lazy parts do.

Scenarios:

* **Given** a druid as a Wolf, **when** the sheet opens, **then** the app
  does not load the monsters file.
* **Given** a load that fails, **when** the player clicks "Try again" and
  the load works, **then** the list shows.

# Keyboard and screen reader

* The popup has the pattern of the
  [Spells panel](spells-panel.md#keyboard-and-screen-reader): one Tab stop
  for the list, the arrow keys to move between the rows, and the selected
  row follows the focus. In check mode, Space checks the row that has the
  focus.
* At the open, the focus is on the selected row, or on the first heading
  when nothing is selected. At the close, it goes
  back to the control that opened the popup. After Transform, it goes to
  the tab of the form.
* A checkbox of a row has the name "Seen: Wolf". The three movement
  buttons have `aria-pressed`.
* A closed heading says its count. The tags of a row are part of its
  name: "Giant Eagle, Flies".
* Transform has the name "Transform into Wolf" and has the cost, the
  requirement or the reason as its description. When it is the split
  button of a cast, the group of its two buttons has that name.
* The notes are in the live region of the status toast. A note that stays
  is read once.
* The mark has no name of its own. The button around the number says what
  it means ([The mark](#the-mark)).
* The circles of a limited action follow the rules for slot circles, with
  the name of the action.
* The muted entries of a replacing form keep a contrast of 4.5:1, and the
  line over them says the reason, so the color is not the only sign.
* After Turn back from the tab, and after the Undo of a Transform, the
  focus goes to the tab that opens. After Turn back from the token, it goes
  to "+ Add condition".

Scenarios:

* **Given** the open tab Druid and then a Transform, **when** the player
  clicks Undo, **then** the tab Druid opens and has the focus.

# On a phone

* At 600px and less, the popup fills the screen and has two views: the
  list, and the form with "Back to the list". The bar with Transform is at
  the bottom of the second view.
* The boxes of the header lose their frames, as in the Spells panel.
* The items of the bar open above it, to at most 40% of the height of the
  screen, and scroll there.
* Below 720px, each button of this document has a tap area 40px high or
  more. A marked save or skill is the exception: its tap area ends at the
  lines above and below it, so that a tap never opens the wrong number.
* The third part of the Hit Points box stays. The box is on the Stats tab
  with the token of the form, and the tab of the form is on the Features
  tab. A Transform, and a tap on the name of the token, open the Features
  tab.
* A tap on a marked number opens the popup with the normal value, and a
  second tap outside closes it.

Scenarios:

* **Given** the Stats tab in a Wolf form, **when** the player taps the name
  of the token, **then** the Features tab opens on the tab "Wild Shape -
  Wolf".

# What 2024 needs

The app cannot save a 2024 character yet, so the build is for 2014. The
play state and the popup are made so that the 2024 rules fit
later.[^orc-631] SRD 5.2.1 differs in these points:

* **Hit points.** A 2024 form does not have the hit points of the
  creature. The character keeps the normal hit points and Hit Dice and
  gets temporary hit points: the druid level for Wild Shape, the hit
  points of the creature for Polymorph and True Polymorph, and those of
  the first form only for Shapechange and Animal Shapes. `currentHp` and
  `hitDiceSpent` of the form are then not used. A form ends when the
  temporary hit points are gone only for Polymorph.
* **Known forms, not seen forms.** A druid knows 4, 6 and then 8 beasts,
  and can replace one at a long rest. The list "Seen forms" becomes a list
  with a maximum.
* **The limits.** Swimming has no limit, and flying comes at level 8.
* **Uses.** 2, 3 and then 4 uses. A short rest gives back one, and a long
  rest all. A druid 20 has no unlimited uses.
* **The end.** Wild Shape also ends when the character is Incapacitated,
  so it does not last through a sleep, and it ends when the druid uses it
  again. A target of Animal Shapes can end it with a Bonus Action.
* **What stays.** Wild Shape does not name the species traits as kept.
  Shapechange names only the Spellcasting feature.
* **Skills and saves.** A druid in Wild Shape keeps the proficiencies and
  uses the higher number of the stat block, also with no proficiency of
  their own. The 2024 Shapechange has no sentence about the higher number.
* **Items.** Under Shapechange an item falls or changes its size. It does
  not merge.
* **Casting.** Beast Spells excludes a spell with a material that has a
  cost.
* **Animal Shapes** lasts 24 hours with no concentration.
* **Exhaustion** is −2 on each D20 Test for each level, and it does not
  halve a maximum.
* **The data.** The 2024 monster records already have their speeds and
  senses as maps, so they need no reader. Some of their keys differ. The
  2024 engine has a hook for Wild Shape in `rules2024/hooks/`.
* **The Compendium.** The 2024 section shows its own monsters.

# Changes to other specs

These changes are in the same pull request as this document:

**[Sheet interactivity spec](sheet-interactivity.md)**

* § The status toast: the note of a form that ends by itself has no timer.
* § The record: the key `form`.
* § The box, under Hit points: the part "Normal HP".
* § The Hit points popup and § Hit dice: they work on the form.
* § Short rest and § Long rest: the rows and the checkbox of a form.
* § Where the control is: "Cast on yourself", and the disabled Cast.
* § Concentration: the end of the mark ends a form from their own cast.
* § Undo a cast: the Undo of a form.
* § The box and § Conditions, under Conditions and statuses: the token of
  the form, and the menu entry "Transformed by a spell".
* § Marks on the sheet: the mark of a form, and the caption of the halved
  maximum on two lines.
* § The Show AC for menu: a pick in a form.

**[Spells panel spec](spells-panel.md)**

* § How a sheet change saves: a form has an Undo.
* § The spell view: the second button beside Cast.

**[Features and traits spec](features-and-traits.md)**

* § The tab row: the name of the tab of a form, and when the row changes.
* § The SRD resources: the entry Wild Shape has the button "Transform…".
* § A cost button: the button of a feature that gives forms.
* § The app tabs, § What the user can change, § The Edit tabs dialog and
  § The open tab: the tab of the form.
* § What 2024 needs and § Out of scope: the form is no longer a later
  project.

**[Homebrew forms spec](homebrew-forms.md)**

* § Subclass, § In the form and § Review uses page, with the new sections
  § Wild Shape limits and § Rules for the Wild Shape limits.
* § Monster: the lines under the speed and an attack, the empty Challenge
  rating, Senses, and the type Reaction.

**[Compendium spec](compendium.md)**

* The type Monsters: § Terms, § Scope, § The index, § Two items with the
  same key, § The filters of a list are in its address, § The frame of a
  list, § The lists of the types, § The parts of each type, § A marked link,
  § Links from the data, § The tests, § Out of scope, and the new section
  § The monsters.
* § The spell entry and § The class entry: the part "Forms".

**[Inventory spec](inventory.md)**

* § Equipped, § The item data and § The Items tab: an item in a form, and
  the field `form` of the Cloak of the Bat.

**[Level up spec](level-up.md)**

* § What does not change: the form stays.

**[2014 engine spec](2014-engine.md)**

* § Play-state schema and § The stored form of a character: the form in the
  play state, and the seen forms.
* § The Show AC for menu: a pick in a form.

**[Page rules](page-rules.md)**

* § A control that cannot act: the tooltip of a disabled Cast in a form.
* § A removal: the Undo of a form.

**[Notebook look spec](notebook.md)**

* § Conditions as page markers: the color of the token of the form.

**`GLOSSARY.md`:** the terms Form, Homebrew form, Seen form, Transform, Turn
back, Stat block, Normal value, Form mark and Merged item. The entry App
tab names the tab of the form.

The [Theme spec](theme.md) changes with the code, in the build tickets. Its
derived files follow each change of it, so the change comes when the parts
exist:

* § Controls, the icon table: the mark of a form, with its two sizes and
  its color, and the `paw` icon of Transform.
* The Hit Points box: the third part, the smaller digits and the caption on
  two lines.
* The Spellcasting section: the words in the label row.
* The lines of the saves and the skills: the wider space for the mark.
* The stat block, as a part of the sheet.

# Build order

The tickets are in the Linear project "Wild Shape", milestone "Build".
Linear holds the tickets, their blocking relations and their status. When
this list and Linear disagree, Linear wins.

1. [Three beasts of the SRD data are
   wrong](https://linear.app/orc-alchemy/issue/ORC-642) (ORC-642).
2. [Engine: the form in the play state](https://linear.app/orc-alchemy/issue/ORC-654) (ORC-654).
3. [Engine: evaluate a character in a form](https://linear.app/orc-alchemy/issue/ORC-656) (ORC-656).
    Needs 2.
4. [Monsters in the app: load the file and show a stat block](https://linear.app/orc-alchemy/issue/ORC-655) (ORC-655).
5. [The popup that picks a form, with the seen forms](https://linear.app/orc-alchemy/issue/ORC-657) (ORC-657).
    Needs 2 and 4.
6. [The sheet in a form: values, mark, hit points and casting](https://linear.app/orc-alchemy/issue/ORC-659) (ORC-659).
    Needs 3 and 5.
7. [The tab of the form, its attacks, limited actions and items](https://linear.app/orc-alchemy/issue/ORC-662) (ORC-662).
    Needs 6.
8. [The end of a form: 0 hit points, notes with Undo, and rests](https://linear.app/orc-alchemy/issue/ORC-663) (ORC-663).
    Needs 6.
9. [Forms from a spell](https://linear.app/orc-alchemy/issue/ORC-665) (ORC-665).
    Needs 7 and 8.
10. [The Cloak of the Bat turns its wearer into a bat](https://linear.app/orc-alchemy/issue/ORC-666) (ORC-666).
    Needs 9.
11. [The Wild Shape limits of a subclass, with suggestions from its text](https://linear.app/orc-alchemy/issue/ORC-658) (ORC-658).
    Needs 4.
12. [A druid circle in the popup, and its cost buttons](https://linear.app/orc-alchemy/issue/ORC-660) (ORC-660).
    Needs 5 and 11.
13. [The Monster form shows what the sheet gets](https://linear.app/orc-alchemy/issue/ORC-661) (ORC-661).
    Needs 3.
14. [Compendium: entries for monsters](https://linear.app/orc-alchemy/issue/ORC-87) (ORC-87).
    Needs 1, 9 and 12. These are the last pages.
15. [Last pass: phone, keyboard and end-to-end tests](https://linear.app/orc-alchemy/issue/ORC-667) (ORC-667).
    Needs 10, 13 and 14.
16. [The owner's own pack gets its Wild Shape limits](https://linear.app/orc-alchemy/issue/ORC-664) (ORC-664).
    Needs 12. The pack is a private file, so this ticket makes no pull request.

# Choices that no round asked

The PR of this document points the owner to this list. Each is the
smallest choice that agrees with the written rules.

From the answers, while they were applied:

1. The text of "Unmerged items" ends with "Ask your DM" and a period.
   The owner's message had "Ask you DM".
2. The mark is 9px beside a large number and 6px beside a small one.
3. "No casting in this form" is red and semibold.
4. The tab leaves out the Armor Class, the hit points, the speed and the
   abilities. The saves, the skills, the resistances, the senses, the
   languages and the challenge stay.
5. A maximum of 100 or more has smaller digits in the Hit Points box, and
   the caption of exhaustion is on two lines there.
6. The link of the part "Forms" reads "beasts" for Wild Shape, Polymorph
   and Animal Shapes, and "monsters" for True Polymorph and Shapechange.
   For Wild Shape, the filtered list goes up to challenge rating 1.
7. A new form that replaces one from their own cast ends that concentration.
8. "Keep the form without concentration" shows only for their own cast.
9. A seen form that no level allows now stays saved and does not show.

New in this document:

10. A cost button of a circle opens the popup when the Wild Shape limits
    name its feature. The app writes that name from the text of the
    feature at each save.
11. Checking "Stay in the form" for their own True Polymorph makes it a
    lasting form, because the rest ends the concentration.
12. "Keep the form without concentration" has an Undo.
13. A pick in "Show AC for" during a form stays with the form and equips
    nothing.
14. A limited action with "Recharge 5–6" also comes back after a rest, as
    SRD 5.1 says.
15. A creature that a circle gives from a later level shows under "Forms
    available at higher levels", with the level in its line.
16. The heading Challenge rating sorts the monsters list, as Level sorts
    the spells.
17. After damage that ends a form, the note of the concentration is over
    the note of the form.
18. The Hit Dice of a form come back at a long rest by the same rule as the
    normal ones.
19. A Shield that the form wears also raises the Armor Class of the stat
    block: a Wolf with a Shield has 15.
20. Cast is disabled in each True Polymorph form, although SRD 5.1 lets a
    creature that can cast do so.
21. A Shapechange form has no trait Spellcasting, by the text of the spell.
22. A creature with no challenge rating has a proficiency bonus of +2.
23. The Polymorph option of the Cloak of the Bat is disabled at 0 hit
    points and in a form that cannot cast.
24. The lists of True Polymorph and Shapechange open with closed headings
    and nothing selected.
25. After a form ends, the last tab that the player had open besides the
    tab of the form opens. A reload in a form opens that tab too.
26. The token of the form has a yellow-green end, #B7DB63, which no
    condition has. The page markers are newer than the prototype.
27. These texts, which follow approved ones: the line under the title of
    the popup ("Druid 5 · No flying speed", "4th-level spell, on
    yourself"), the boxes of its header, "From Circle of the Weathervane, at
    druid level 10.", "This creature is not in your content." as a reason,
    "Transformed: Bat. Cloak of the Bat −1 (0 left).", "Polymorph undone.",
    "11 damage. Wolf at 0 hit points: turned back.", "Hit points set to 0.
    Wolf at 0 hit points: turned back.", the rows "Normal HP" and "Normal
    hit dice" of the Long rest dialog, the suggestions "CR 2 from level 6"
    and "Air Elemental from level 10, 2 uses" and the note "not in your
    content" of the subclass form, and "On the sheet: 40 ft., climb 30 ft."
    of the Monster form.
28. The unarmed strike of a monk stays in the Attacks box in a keeping
    form.
29. The popup from a cost button opens at the first creature of the
    feature that the druid level reaches, also while a form is on.
30. Before the level of its row, a beast that the druid's normal limit
    allows is a normal form: it needs to be seen and costs one use.
31. "Use this" on one feature of a circle keeps the suggestions of its
    other features until the form closes. A new limit row starts at CR 1.
32. These texts: "Add a creature", "Its text says which forms Wild Shape
    gives.", "1 sets the Wild Shape limits of a circle.", and for a screen
    reader "Storm Forms: choose a form, 2 uses, 2 left".

From the build of the Compendium pages:

33. The tab of a form always has the link to the Compendium, because the
    tab does not load the monsters file to look for the creature. When the
    pack of the creature is off, the link opens the page that says the
    entry is not there.
34. A swarm reads "swarm of Tiny beasts" in each place, with the capital
    letter of the SRD, and a humanoid of any race reads "(any race)".
35. A spell that a trait or an action of a monster names in a sentence is
    a link too, for example *remove curse* in the Claw of the Rakshasa.

# Out of scope

* A build for 2024 characters.
* The seen forms in the builder and in Level up.
* A clock for the duration of a form.
* True Polymorph with objects, in both directions.
* A form for a familiar, a summoned creature or another creature that is
  not the character.
* A form with changed numbers, except through its homebrew creature. The
  player corrects the hit points with Set HP.
* The rules of a pack feature that changes a form
  ([Pack features that change a form](#pack-features-that-change-a-form)).
* A flying or swimming limit of a circle.
* Lair actions, and a use of legendary actions.
* Backward compatibility with the old app.

[^orc-630]: Map: Wild Shape, <https://linear.app/orc-alchemy/issue/ORC-630/map-wild-shape>
[^orc-631]: What the rules say about each form: Wild Shape and the four spells, in both editions, <https://linear.app/orc-alchemy/issue/ORC-631>
[^orc-632]: What the creature data holds, and which values the app can compute from it, <https://linear.app/orc-alchemy/issue/ORC-632>
[^orc-633]: Where each value of the sheet comes from, and what a form must reach in the code, <https://linear.app/orc-alchemy/issue/ORC-633>
[^orc-634]: The values of the sheet in a form: what changes, what stays, and what gets the mark, <https://linear.app/orc-alchemy/issue/ORC-634>
[^orc-635]: The life of a form: starting, hit points, rests, and turning back, <https://linear.app/orc-alchemy/issue/ORC-635>
[^orc-636]: The seen forms and the limits: what the list shows and how a druid circle changes it, <https://linear.app/orc-alchemy/issue/ORC-636>
[^orc-637]: Forms from a spell: where they start, who gets them, and which creatures they offer, <https://linear.app/orc-alchemy/issue/ORC-637>
[^orc-638]: The stat block, and the monsters in the Compendium, <https://linear.app/orc-alchemy/issue/ORC-638>
[^orc-639]: Prototype the popup that picks a form, <https://linear.app/orc-alchemy/issue/ORC-639>
[^orc-640]: Prototype the sheet in a form: the mark, the hit points and the tab, <https://linear.app/orc-alchemy/issue/ORC-640>
