---
type: Reference
title: Notebook look spec
description: The settled design of the notebook look of Alchemy 5e - the dotted background, cut-out boxes, washi tape, the accent color, stickers, the highlighter, crossed-out slots, damage types in color, conditions as page markers and the photo of the character, with the Sheet style choices of the Description step, the two preferences, the record, and the run order of the build tickets.
tags: [design, theme, sheet, builder]
status: stable
generated: { by: claude-code/agent, at: 2026-12-31T16:45:00Z }
resource: https://linear.app/orc-alchemy/project/notebook-theme-9d8f77111d5c
sources:
  - id: orc-643
    resource: https://linear.app/orc-alchemy/issue/ORC-643
    title: "Notebook look for the character sheet (the decisions and the rounds)"
---

# Purpose

This document is the spec for the notebook look, the first part of the
project "Notebook theme" of Alchemy 5e. Two testers asked for more color
on the character sheet. The owner settled the look on a prototype between
December 24 and 31, 2026.[^orc-643]

The paper look of the [Theme spec](theme.md) becomes a page from a
notebook. The boxes of the sheet are cut out and taped on dotted paper,
and each character has a tape, a color and a sticker of its own. The
numbers stay ink on paper, so the sheet is as easy to read as before.

The rules that each page shares are in the [Page rules](page-rules.md),
and the rules for texts are in the [UI text rules](ui-text.md). The
Theme spec still describes the app of today. Each build ticket changes it
together with the code ([Changes to other specs](#changes-to-other-specs)).

When this document and the prototype disagree, this document wins. When
this document says nothing, use the prototype.

## Prototype

[Notebook theme explorer](https://claude.ai/artifact/LbCuymgwCimELj1La21rSB)
runs on the real sheet and the real engine. The page needs a claude.ai
sign-in. Its source is in the project files, in `notebook-theme/src/`.

| Part | View |
|---|---|
| The sheet | "E: Conditions as tabs" |
| The sheet with the tape turned off | "E, tape off: ink line" |
| Sheet style in the Description step | "Description: buttons" |
| Preferences | "Preferences" |
| The Characters page | "Characters", shown as rows |
| The drawings of the new icons | "New icons", round 3 of the major arcana |

Do not copy these parts of the prototype:

* The other variants and switches. The owner left out margin doodles, tape
  labels, the paperclip, rubber stamps, handwriting, the spiral binding,
  colored card, ability colors and pencil underlines. Players cannot add
  stickers of their own.
* The way it colors and marks the sheet from outside, with a style sheet
  over the real sheet and observers that look for text. In the app, the
  parts draw their own look.
* The view "Home". Home gets a design of its own
  ([ORC-493](https://linear.app/orc-alchemy/issue/ORC-493)).
* The scribble over the circles of the Exhaustion token
  ([Crossed-out slots](#crossed-out-slots)).

# Terms

`GLOSSARY.md` at the repository root defines **Sheet style**, **Tape**,
**Accent color**, **Sticker**, **Highlighter**, **Photo** and **Page
marker**.

# The page

## The dotted background

Every page of the app has dots on its paper.

* The dots are 1.1px in radius on a grid of 20px. They have a new token,
  `--dots`: #B9CFE2 in light mode and #24303B in dark mode.
* The dots are on the page column. The rail with the logo and the page
  tabs has none.
* A ghost button has the fill `--paper`, so that no dot shows behind its
  text.
* The user can turn the dots off in
  [Preferences](#the-two-preferences).

## Cut-out boxes

The boxes of the character sheet look like paper that is cut out and laid
on the page.

* A box has the fill `--paper-raised`, a border of 42% `--rule-strong` on
  `--paper`, and a soft shadow below it. In dark mode, a line of 1px takes
  the place of the shadow.
* The large boxes, the small boxes and the box with class, background and
  race have corners of 2px. The ability boxes and the name box keep the
  shape that they have today.
* A box that is a button keeps its ink ring on hover, on focus and while
  it is pressed.
* The read-only sheet of the builder has the same boxes.

# The style of a character

## The three choices

A character has a **tape pattern**, an **accent color** and a **sticker
icon**. They are separate choices, so pink tape with leaves is possible.

* The tape has the accent color. The accent color is also the color of
  the sticker, the highlighter and the crossed-out slots.
* Some colors do not come from the character: the damage types, the
  conditions, and the yellow star of Inspiration.

## The defaults

Each choice has a default, which comes from the class of the character.

| Class | Tape pattern | Accent color | Sticker icon |
|---|---|---|---|
| Barbarian | Zigzag | Orange | `anger` |
| Bard | Waves | Pink | `note` |
| Cleric | Suns | Yellow | `sun` |
| Druid | Leaves | Green | `leaf` |
| Fighter | Stripes | Gray | `helmet` |
| Monk | Rings | Teal | `figure` |
| Paladin | Checks | Light blue | `shield` |
| Ranger | Chevrons | Olive | `arrow` |
| Rogue | Diamonds | Mauve | `dagger` |
| Sorcerer | Spirals | Purple | `spiral` |
| Warlock | Scallops | Violet | `chain` |
| Wizard | Stars | Blue | `book` |
| Homebrew class, or no class yet | Paper | Brown | `potion` |

* The potion bottle stands for a homebrew class because the alchemist is
  the most popular class outside the SRD, and because of the name of the
  app.
* A character with more than one class gets the defaults of its first
  class, the one that it took at level 1. A level up never changes the
  look.
* A choice that the player did not make follows the class. A choice that
  the player made stays when the class changes.

Scenarios:

* **Given** a barbarian with no choice made, **when** the player changes
  the class to Wizard, **then** the sheet has star tape in blue and the
  book sticker.
* **Given** a barbarian with the accent color Pink, **when** the player
  changes the class to Wizard, **then** the sheet has star tape in pink
  and the book sticker.
* **Given** a fighter 1, **when** the character takes four levels of
  wizard, **then** the tape is still gray stripes.
* **Given** a character whose only class comes from a pack, **when** the
  sheet opens, **then** it has paper tape in brown and the potion sticker.

## The colors

Each accent color has four values. They are the same in light and in dark
mode. The key of a color in the record is its name in lower case, and
`light-blue` for Light blue.

| Color | Sticker | Tape | Pattern on the tape | Outline |
|---|---|---|---|---|
| Orange | #F58F4F | #F2A97E | #C2602B | #A1430F |
| Yellow | #F2C94E | #F1DCA2 | #C4962A | #7D5C00 |
| Brown | #D3A766 | #D9BD94 | #A07C48 | #75541F |
| Olive | #B9C24E | #CDD392 | #838C2F | #5B630F |
| Green | #7CCF77 | #AFDBA6 | #4F9A50 | #2A7032 |
| Teal | #3FCFC3 | #93DCD5 | #2E9A92 | #0D6F69 |
| Light blue | #74C0F0 | #A9D6F3 | #3F93C9 | #176594 |
| Blue | #8EA2FA | #B0BEF7 | #5566C9 | #3A4BAD |
| Violet | #A77CF0 | #C3ABEC | #7046B8 | #5B32A2 |
| Purple | #D985EA | #E6B1F0 | #A852BC | #87309C |
| Pink | #F786B9 | #F7B3D2 | #D0588F | #AD2F6B |
| Mauve | #A99BC0 | #BDB6C8 | #6C617D | #544A66 |
| Gray | #B4C0CC | #C6CED6 | #7C8894 | #4D5965 |

No accent color is red, because red means "failed" in the app. The rows
are in the order of the popup.

## The tape

A strip of washi tape is pixel art. One pixel of the tape is 2 CSS
pixels, and a strip is 10 pixels, or 20px, high.

* There are 13 patterns: Zigzag, Waves, Suns, Leaves, Stripes, Rings,
  Checks, Chevrons, Diamonds, Spirals, Scallops, Stars and Paper. The
  prototype has the grid of each one. The key of a pattern in the record
  is its name in lower case. (The prototype calls Stripes `diagonal` and
  Paper `kraft`.)
* The top row of pixels is lighter and the bottom row is darker, as in
  the app icons. The two ends are torn in steps of one pixel.
* On the sheet, a strip is 96px wide and turned by up to 2 degrees. It is
  over the top edge of these boxes: Attacks, Spellcasting, Features &
  traits, Equipment, and the box with class, background and race.
* A strip never covers a word. It takes no clicks, and a screen reader
  does not see it.
* **The open tab** of Features & traits has a strip of the same tape,
  10px high, under its name in place of the ink line.
* The photo has a strip of 60px over its top edge.
* The user can turn the tape off in [Preferences](#the-two-preferences).
  The open tab of Features & traits then has the ink line, and every other
  strip on the sheet goes. The accent color stays on the sticker, the highlighter and
  the crossed-out slots.

## Stickers

A sticker is a pixel icon that is cut out around its shape.

* It has a dark outline and then a white edge. Both follow the shape of
  the icon. A soft shadow is below it.
* The shape has the sticker color. The edge above it is lighter, the
  shadow below it is darker, and the outline has the outline color. This
  is the opposite of an ink icon, whose shape is the darkest part. The ink
  icons do not change.
* A sticker is 24px, 48px or 72px, so that its pixels stay sharp.
* The sticker of the character is beside the name on the sheet, 48px and
  turned by 7 degrees. The name has its size rules in the width that is
  left.
* A sticker is decoration, so a screen reader does not see it. The star of
  [Inspiration](#inspiration) on a read-only sheet is the exception.

# The marks on the sheet

## The highlighter

The highlighter takes the place of the yellow
[ability highlight](sheet-interactivity.md#ability-highlight). When it
shows and when it goes stays the same.

* A stroke is behind the text of the saving throw and of each skill of
  the ability. It is 72% of the tape color in light mode and 38% in dark
  mode, with soft ends.
* The text keeps `--ink`. Text that is muted today, such as a skill with no
  proficiency, is 80% `--ink` mixed with the tape color, because
  `--ink-muted` is too light on the stroke. The contrast test checks both
  texts on the 13 colors, in both modes.
* The proficiency square and the "DIS" mark stay outside of the stroke, and
  "DIS" keeps `--danger`.
* Proficiency alone gives no highlighter. A proficient skill of the ability
  gets the stroke like the others. Proficiency and expertise keep their
  squares.

Scenarios:

* **When** the pointer is on the Dexterity box, **then** the Dexterity save,
  Acrobatics, Sleight of Hand and Stealth have the stroke.
* **Given** a character with proficiency in Stealth, **when** no ability is
  hovered or selected, **then** Stealth has its square and no stroke.

## Crossed-out slots

* A spent spell slot is an empty circle with a scribble over it, in place of
  the solid circle. The scribble has the outline color of the accent color.
  In dark mode it has the tape color. Two scribbles take turns, so a row
  does not look stamped.
* With a mouse, the slot that will change shows a light fill before the
  click, as today.
* Pact Magic slots keep their diamond and get the same scribble.
* The circles for the uses of a feature or an item get the scribble in place
  of their ink slash. A preview in a homebrew form belongs to no character,
  so its scribble is in ink.
* The circles have the same look in the Spells panel and in the Inventory
  popup, because the same control does the same job there
  ([One form for one job](page-rules.md#one-form-for-one-job)).
* The circles for death saves and for exhaustion do not change.

Scenarios:

* **Given** a wizard with four level 1 slots, **when** the player spends
  one, **then** the first circle has a scribble and three circles are empty.
* **When** a warlock spends a Pact Magic slot, **then** the first diamond
  has a scribble.
* **When** the player marks a failed death save, **then** its circle is
  solid, with no scribble.

## Damage types in color

The name of a magical damage type is in color on the sheet.

| Type | Light | Dark |
|---|---|---|
| Acid | #4A6A00 | #B7E04A |
| Cold | #17629C | #8FD0FF |
| Fire | #A84000 | #FF9F5C |
| Force | #8A2F6E | #FF9FDC |
| Lightning | #3D4FC0 | #A9B6FF |
| Necrotic | #564A68 | #C3B5D8 |
| Poison | #22702F | #7FE08D |
| Psychic | #A52A78 | #FF9AD0 |
| Radiant | #7A5A00 | #FFD95C |
| Thunder | #6A3A9C | #D0A8FF |

* It is in color in the Damage column of Attacks, in the resistances,
  vulnerabilities and immunities of Defenses, and in the text of a feature
  when the word "damage" comes after it, or after a list of types that it
  is in: "Cold, Fire or Thunder damage".
* Bludgeoning, piercing and slashing stay ink.
* A word that is part of a name stays ink, for example "Fire Bolt" and
  "Cold Weather Gear".
* Only the character sheet has these colors, and the previews of a sheet
  part in the homebrew forms. The Spells panel and the
  Compendium keep ink, as an exception to
  [One form for one job](page-rules.md#one-form-for-one-job): their pages
  are long reference text, where the colors would compete with the links.
* Each color has a contrast of 4.5 : 1 or more on `--paper-raised` and on
  `--panel`, and a contrast test checks them.
* These tokens and those of the conditions are in the CSS of the app, with
  their test, because `packages/ui` has no 5e words.

Scenarios:

* **When** the sheet shows an attack with "2d10 Fire", **then** "Fire" is
  in the color of fire.
* **When** a feature says "resistance to cold damage", **then** "cold" is
  in the color of cold.
* **When** a feature says "Necrotic or Radiant damage", **then** both words
  are in color.
* **When** the sheet shows the attack "Fire Bolt", **then** its name is
  ink.

## Inspiration

With inspiration, the Inspiration box shows the sticker of The Star, one
of the major arcana icons, in yellow. It takes the place of the check
mark. It is 48px, so it goes over the edges of its part of the box, and
the box does not change its size. On a read-only sheet the star has the
accessible name "Has inspiration", as the check mark has today.

Scenarios:

* **When** the player turns Inspiration on, **then** the box shows the star
  and no check mark.
* **When** the player turns it off, **then** the box is empty.

## Conditions as page markers

A token in [Conditions and statuses](sheet-interactivity.md#conditions-and-statuses) looks
like the page tabs of the app: a pale body, and a darker end that holds
the X.

* The label is Inter caps, 12px, weight 600, in `--flag-ink`. The marker
  is 30px high.
* A token with no X has a narrow end of 12px. This is the look of each token
  on a read-only sheet.
* A condition that takes the character out of the fight keeps its 2px ink
  border (ORC-486).
* The Unconscious token that the app adds has the narrow end too. It keeps
  the note "0 hit points" and its dashed border.
* The Exhaustion token keeps its six circles, before the darker end.
* What a click on the name and on the X does stays the same, and so does
  the 40px tap area on a phone.

| Token | Color of the end |
|---|---|
| [The form of the character](wild-shape.md#the-form-in-conditions-and-statuses) | #B7DB63 |
| Concentration | #7FB6FF |
| Poisoned | #7EE08F |
| Frightened | #C9A6FF |
| Charmed | #FF9CCB |
| Grappled, Restrained | #FFAE5C |
| Paralyzed, Stunned | #FFE45C |
| Prone | #DCAE72 |
| Invisible | #8FE0E6 |
| Petrified | #C2B99F |
| Deafened | #86C8EA |
| Exhaustion | #EBA98C |
| Blinded, Incapacitated, Unconscious | #AEB6C2 |

The body is 55% of that color on white, in light and in dark mode. The page
of dark mode is black, so an ink border has a rim of 2px around it there, in
the color of the end.

Scenarios:

* **When** the player adds Poisoned, **then** its page marker has the X in
  the darker end.
* **When** the hit points are 0, **then** the Unconscious marker has the
  note "0 hit points", a narrow end and no X.
* **When** a read-only sheet shows Poisoned, **then** its marker has no X.

## The photo

A character with an image link has a taped photo in the margin, under the
page tabs.

* It is an instant photo, 128px wide and turned by 3 degrees. The image is
  112 × 104px and is cut to fit. The first word of the name of the
  character is under it, in Newsreader 17px. A character with no name has
  no text under the photo.
* It shows only on the sheet page of a character whose
  [Image URL](character-builder.md#the-description-step) has a value. With
  no link, or with an image that does not load, there is no photo and no
  empty frame.
* At 680px and below, the rail is a strip along the top and has no room,
  so the photo does not show.
* The name of the character is on the page already, so a screen reader
  does not see the photo.

Scenarios:

* **Given** a character with an image link that loads, **when** the sheet
  opens at desktop width, **then** the photo shows under the page tabs
  with the first name of the character.
* **Given** a character with no image link, **when** the sheet opens,
  **then** there is no photo.
* **Given** a link that does not load, **when** the sheet opens, **then**
  there is no photo.
* **Given** a character with an image link, **when** the sheet opens at 680px
  or narrower, **then** there is no photo.
* **Given** the same character, **when** the builder shows its sheet panel,
  **then** there is no photo.

# Sheet style in the builder

The player changes the three choices in the
[Description step](character-builder.md#the-description-step).

* The group "Sheet style" is between Appearance and Personality.
* It has three buttons in a row, with the labels "Tape pattern", "Accent
  color" and "Sticker icon" above them. They follow the rule of the
  one-line fields: three in a row on a step of 600px or more, and one on a
  narrower step.
* A button shows a picture of the choice of now and its name. The name is
  "Default" while the player has not chosen.
* A button opens a small popup with the options. A pick saves at once and
  closes the popup.
* **The default stands alone.** The option "Default" is on a row of its
  own at the top, with the picture that the class gives. The other options
  are in an even grid under it: three patterns in a row, seven colors in a
  row, and five icons in a row.
* The patterns show in the accent color of now, and so do the icons.
* The options of a popup are one radio group. The arrow keys move the focus
  only. A click, Enter or Space picks, so a player can look at each option
  with the keyboard before the popup closes.
* The name of an option is its accessible name, and it shows as a tooltip on
  hover and on keyboard focus: "Leaves", "Pink", "Paw". "Default" has its
  name beside its picture, so it has no tooltip.
* These popups show pictures, so they are an exception to the picker from 7
  options in [One form for one job](page-rules.md#one-form-for-one-job).
* **The sample.** Under the buttons is a small part of a sheet, with the
  name box, its sticker, a strip of tape, a highlighted skill and an open
  tab, and the photo when the character has an image link. It shows each
  pick at once. It has its tape also while the tape is turned off in
  [Preferences](#the-two-preferences). It is only a picture, so a screen
  reader does not get it: the buttons have the names of the picks.

The names of the patterns are in [The tape](#the-tape), and those of the
colors are in [The colors](#the-colors).

Scenarios:

* **When** the step opens for a character with no choice made, **then**
  the three buttons say "Default".
* **When** the player picks Leaves in the popup "Tape pattern", **then**
  the popup closes, the button says "Leaves", and the sample has tape with
  leaves.
* **Given** the open popup "Accent color", **when** the player presses an
  arrow key, **then** the focus moves, the color does not change, and the
  tooltip has the name of the option with the focus. On "Default" there is
  no tooltip.
* **Given** the tape pattern Leaves, **when** the player picks "Default",
  **then** the tape follows the class again.
* **Given** the tape is turned off in Preferences, **when** the step opens,
  **then** the sample has its tape.

## The icons

A player can pick one of 79 icons. They are in three groups. Each group has
its heading in the popup. The 67 new drawings go into `packages/ui` in the
form of the other pixel icons. The key of an icon there is also its key in
the record.

**Classes:** the 12 class icons, with the names of their classes. The keys
are in [The defaults](#the-defaults).

**Major arcana:** 22 icons.

| Name | Key | Name | Key |
|---|---|---|---|
| The Fool | `fool` | Justice | `justice` |
| The Magician | `magician` | The Hanged Man | `hanged` |
| The High Priestess | `priestess` | Death | `death` |
| The Empress | `empress` | Temperance | `temperance` |
| The Emperor | `emperor` | The Devil | `devil` |
| The Hierophant | `hierophant` | The Tower | `tower` |
| The Lovers | `lovers` | The Star | `star-card` |
| The Chariot | `chariot` | The Moon | `moon-card` |
| Strength | `strength` | The Sun | `sun-card` |
| The Hermit | `hermit` | Judgement | `judgement` |
| Wheel of Fortune | `fortune` | The World | `world` |

**Miscellaneous:** 45 icons.

| Name | Key | Name | Key | Name | Key |
|---|---|---|---|---|---|
| Potion | `potion` | Key | `key` | Candle | `candle` |
| Magnifying glass | `magnifier` | Gear | `gear` | Bell | `bell` |
| Question mark | `question` | Hammer | `hammer` | Hourglass | `hourglass` |
| Exclamation point | `exclamation` | Axe | `axe` | Bow | `bow` |
| Heart | `heart` | Crossed swords | `swords` | Staff | `staff` |
| Strong arm | `arm` | Bomb | `bomb` | Spear | `spear` |
| Eye | `eye` | Anchor | `anchor` | Mug | `mug` |
| Skull | `skull` | Paw | `paw` | Horns | `horns` |
| Ghost | `ghost` | Cat | `cat` | Dragon | `dragon` |
| Mask | `mask` | Bat | `bat` | Footprint | `foot` |
| Drop | `drop` | Spider | `spider` | Compass | `compass` |
| Flame | `flame` | Fish | `fish` | Crown | `crown` |
| Lightning | `bolt` | Mushroom | `mushroom` | Lute | `lute` |
| Snowflake | `snowflake` | Tree | `tree` | Drum | `drum` |
| Gem | `gem` | Feather | `feather` | Lantern | `lantern` |

The [rule for class icons](theme.md#controls) says that a class icon goes
only with the name of its class. A sticker is the exception: a rogue can
have the leaf of the druid.

# The Characters page

Each row of the [Characters page](theme.md#characters-page) shows the
style of its character.

* The tape of the character runs down the left edge of the row, 20px wide.
* After it comes the photo of the character, 66px wide and with no name,
  or else its sticker at 48px. It takes the place of the 48px portrait of
  today. An image that does not load gives the sticker.
* Both stand in the middle of a place that is 66px wide, so the names line
  up. For a character with an image link the place is 73px high, the height
  of the photo, so nothing moves when the image loads or fails.
* The sticker is turned by 5 degrees to the right or 6 to the left, by the
  length of the name, so the stickers do not stand in line.
* The row has the fill `--paper-raised`. The name, the race and the
  classes, and the actions stay as they are.
* The checkbox for the tape in [Preferences](#the-two-preferences) has no
  effect here. It is only for the character sheet.
* The rows on Home stay as they are today until the new Home page.

Scenarios:

* **Given** a character with an image link and one with none, **when** the
  Characters page opens, **then** the first row has the photo and the
  second has the sticker.
* **Given** a link that does not load, **when** the page opens, **then**
  the row has the sticker.

# The two preferences

The section "Appearance" of the
[Preferences page](theme.md#preferences-page) gets two checkboxes under
the Theme select. Both are on by default.

* **"Show dotted background"** turns the dots of every page on or off.
* **"Show tape accents on the character sheet"** turns the tape on or off,
  on the character sheet and on its photo. The Characters page keeps its
  tape (Ethan, December 31).

A change applies at once, also in another open tab. As with the theme, the
choices stay in this browser and are never exported.

With the tape turned off, the player can still pick a tape pattern in the
builder. It is a fact about the character, and it shows on the Characters
page and on a device that has the tape on.

Scenarios:

* **When** the user clears "Show dotted background", **then** no page has
  dots, also after a reload.
* **When** the user clears "Show tape accents on the character sheet",
  **then** the sheet has no tape, and the open tab of Features & traits
  has the ink line.
* **When** the user clears "Show tape accents on the character sheet",
  **then** the rows of the Characters page still have their tape.

# The record

The choices are a fact about the character, so they are in its record and
go with an export and an import
([Where a value is kept](page-rules.md#where-a-value-is-kept)).

* They are in `values.other["orc-alchemy.sheet/style"]`, beside
  [the organization](features-and-traits.md#the-record) of Features & traits:
  `{ "pattern": "leaves", "color": "pink", "icon": "paw" }`.
* It holds only what the player chose. With no choice, the value is not
  there.
* The keys do not change after they ship, because saved characters name
  them. A key that the app does not know reads as no choice, and the
  record keeps it.
* The summary of a character, which the Characters page reads, has the
  style too. A summary from before this change shows the defaults of its
  first class until the app writes it again.
* A change of the style is a change in the builder, and it saves like the
  other fields of the Description step.

Scenarios:

* **When** the player picks Pink and nothing else, **then** the record has
  `{ "color": "pink" }`.
* **Given** a character with the three choices, **when** the user exports
  it and imports the file, **then** the three choices are the same.
* **Given** a record with the icon `"unicorn"`, **when** the sheet opens,
  **then** it has the sticker of the class.

# Dark mode, phones and motion

* **Dark mode** has the same look. The tape, the stickers and the page
  markers stay bright, as the notes and the page tabs do.
* **On a phone** the sheet has the tape, the stickers and the marks. Only
  the photo does not show.
* **Motion:** the star of Inspiration and a new condition land with a
  short slap of 0.22s, when the player turns them on and not when the sheet
  opens. Under `prefers-reduced-motion: reduce` they do not move.
* No mark moves another part of the sheet
  ([No layout shift](page-rules.md#no-layout-shift)).

# What 2024 needs

The defaults use the key of the class, which is the same in both
editions. A 2024 character needs no table of its own.

# Changes to other specs

Each change comes with the code, in the pull request of its build ticket.

**[Theme spec](theme.md)**

* § The motif: the notebook, with a link to this document.
* § Palette and § Contrast test: `--dots`, the accent colors, and the text on
  the highlighter.
* § Derived tokens: the ability highlight is no longer the example of
  `--note-ink-muted`, and `--marker-rim` is new.
* § Controls: the picture select, the sticker, the new icons, the exception to the rule for
  class icons, the `check` icon that no longer marks Inspiration, and the
  look of a small Token on the sheet.
* § Paper patterns: the cut-out box, the tape, and the scribble of the
  slot circles.
* § Use bubble: the scribble in place of the slash.
* § App shell: the dots and the photo in the rail.
* § Characters page, § Preferences page, § Header and § Left column.
* § Right column: the tape under the open tab, and the damage types.
* § Spellcasting: a spent slot.
* § Not on the sheet in M8: the portrait is on the sheet now.
* § Small screens and motion: the slap.

**[Sheet interactivity spec](sheet-interactivity.md)**

* § Ability highlight: the highlighter in place of the note color.
* § Inspiration: the sticker of The Star in place of the `check` icon.
* § Feature uses: the scribble in place of the ink slash.
* § Conditions and statuses: the page markers, in § The box and in
  § Conditions, and the narrower circles in § Exhaustion.

**[Features and traits spec](features-and-traits.md)**

* § The tab row: the tape in place of the ink line.
* § The record: the new key.

**[Inventory spec](inventory.md)**

* The scenario with "the ink slash": the scribble in its place.

**[Spells panel spec](spells-panel.md)**

* § The control and § Pact Magic slots: the scribble.
* § The record: a spent slot is no longer a filled circle or diamond.

**[Character builder spec](character-builder.md)**

* § The Description step: the group "Sheet style", as the third of five
  groups.

**[2014 engine spec](2014-engine.md)**

* § The stored form of a character: the new key.

**`GLOSSARY.md`:** the look of a Spent slot.

A ticket that changes the Theme spec or the tokens of `packages/ui` also
writes the three derived design files again, with the steps in `AGENTS.md`.

# Build order

The build tickets are in the milestone Build of the Linear project
"Notebook theme". Linear holds the blockers. When Linear and this list
disagree about the order, Linear wins.

1. **The page.** The dotted background with its preference, and the
   cut-out boxes.
2. **The icons and the sticker.** The 67 drawings and the sticker in
   `packages/ui`, with their sections in the UI gallery.
3. **The style and the tape.** The defaults, the record, the 13 patterns
   and colors, the tape on the sheet and on the open tab, and the
   preference for the tape.
4. **The marks.** The sticker beside the name, the highlighter, the
   crossed-out slots and the star of Inspiration.
5. **The conditions** as page markers.
6. **The damage types** in color.
7. **The photo** in the margin.
8. **Sheet style** in the Description step.
9. **The Characters page.**
10. **The last pass.** Dark mode, phones and an end-to-end test on the
    finished look.

The new Home page (ORC-493) uses these parts, so its build comes after
step 3.

# Choices that no round asked

The PR of this document points the owner to this list. Each is the
smallest choice that agrees with the written rules.

1. The option is "Default" with a capital, as the names beside it.
2. The scribble is also on the uses of features and items, as the prototype
   shows, and in the Spells panel and the Inventory popup.
3. A condition that takes the character out of the fight keeps its 2px
   border. Blinded, Incapacitated and Unconscious share one gray, as in
   the prototype.
4. The damage types are in color on the sheet only, and not in the
   Spells panel or the Compendium.
5. The full sheet panel of the builder has the look, with no photo.
6. The player can pick a tape pattern while the tape is turned off.
7. The photo has the first word of the name of the character under it, and
   nothing for a character with no name.
8. The names of the 67 new icons are those of the prototype
   ([The icons](#the-icons)).
9. The scribble of a preview in a homebrew form is in ink, and the star of
   Inspiration slaps only when the player turns it on.
10. In dark mode, a marker with an ink border has a rim in its own color,
    because the ink of a marker is black on a black page.

# Out of scope

* The design of the new Home page.
* Stickers that a player puts on the sheet.
* An accent color outside of the 13.
* An image that the user uploads. The photo uses the link that the
  character has.
* New loading animations. The prototype has two ideas for them.

[^orc-643]: ORC-643, https://linear.app/orc-alchemy/issue/ORC-643
