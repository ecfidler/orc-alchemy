---
type: Reference
title: Compendium spec
description: The settled design of the Compendium of Alchemy 5e - reference pages for the SRD 5.1 content and the homebrew content, with a first page, the lists and the entries of thirteen types of content (with weapons, armor, gear and magic items), the spells table and its filters, the class entry and its level table, the SRD text files of the app, the links between entries, what a 2024 section needs, and the run order of the build tickets.
tags: [design, compendium, homebrew]
status: stable
generated: { by: claude-code/agent, at: 2026-12-22T16:03:36Z }
resource: https://linear.app/orc-alchemy/issue/ORC-380/map-compendium
sources:
  - id: orc-380
    resource: https://linear.app/orc-alchemy/issue/ORC-380/map-compendium
    title: "Map: Compendium (the decisions index)"
---

# Purpose

This document is the spec for the project "Compendium" of Alchemy 5e. The
build tickets in Linear build what it describes. It collects the decisions
of the map
[Map: Compendium](https://linear.app/orc-alchemy/issue/ORC-380/map-compendium).[^orc-380]
Each decision is in full in the resolution comment of its Linear ticket.
This document gives the rules that the build tickets need.

The Compendium is a set of reference pages. It shows the SRD 5.1 content
and the homebrew content of the user. It has a list for each type of
content and a page for each item, and the pages link to each other. It
solves two problems:

* A user with much homebrew content wants to read one item that is not on
  a character.
* A user wants a reference to the SRD content.

The look comes from the [Theme spec](theme.md): theme tokens, fonts,
controls and notes. This document adds the pages of the Compendium, one
flag tab and one table part.

When this document and a prototype disagree, this document wins. When this
document says nothing, use the prototype.

## Prototypes

| Prototype | Artifact | Use this view |
|---|---|---|
| The class list and the class entry | [Compendium class entry](https://claude.ai/artifact/UgwAG8BsP945AuFtkXev5Y), a Design canvas | List A (cards), Entry A (one column), Table A (one column for each spell level), and the Wizard at 390 |
| The spells table and the spell entry | [Spells table prototype](https://claude.ai/artifact/9MJaq7EmYSD3x1Y9hZQ54j), an HTML page | The view that opens: level chips, the class menu, More filters, the entry as a page, one long list |
| The races list with the subraces, and the subraces on a race entry | [Compendium races with subraces](https://claude.ai/artifact/17bNqhtP5Q4NQir59Ebzf3), a Design canvas | List A (a subrace under its race) and Entry B (the subraces as a small table), with the table after the traits, not before them[^orc-404] |

The Artifacts need a claude.ai sign-in. The repository has no copy of
them. The canvas shows only the page area, without the app shell. Its
homebrew rows are placeholders in square brackets.

The prototypes are older than the last decisions. They do not show the
first page, the Back button of a list, the line about a pack that
replaces an item, or the links inside the text. This document gives
those rules in words.

# Terms

`GLOSSARY.md` at the repository root defines the terms of this document:
**Compendium** and **Entry**.

In this document, the **source** of an item is the SRD or one stored pack.
A **type** is one of the thirteen types of content that the
Compendium shows. A **list** is the page that shows all items of one type.
A **pack that is on** is a stored pack that is enabled. An **item that is
on** is an item of such a pack that is not turned off in My Content.

# Scope

The first Compendium shows the 2014 content: SRD 5.1 and the packs.[^orc-380]
It has thirteen types. The word of a type is its word in an address and
in a marked link. The four item types come from the
[Inventory spec](inventory.md#the-compendium-pages) (ORC-526).

| Type | Word | SRD items | Pages |
|---|---|---|---|
| Classes | `classes` | 12 | A list and entries |
| Subclasses | `subclasses` | 12 | Entries only |
| Spells | `spells` | 319 | A list and entries |
| Races | `races` | 9 | A list and entries |
| Subraces | `subraces` | 4 | Entries only, and rows of the races list |
| Backgrounds | `backgrounds` | 1 | A list and entries |
| Feats | `feats` | 1 | A list and entries |
| Eldritch invocations | `invocations` | 32 | A list and entries, with no card |
| Pact boons | `boons` | 3 | None |
| Weapons | `weapons` | 37 | A list and entries |
| Armor | `armor` | 13 | A list and entries |
| Gear | `gear` | 156 | A list and entries |
| Magic items | `magic-items` | 327 names | A list and entries |

The subclasses have no card on the first page and no list.[^orc-404] A
subclass has its entry, and the entry of its class links to it. That
link is the only way to a subclass from the pages of the Compendium.

The subraces have no card on the first page and no list of their
own.[^orc-404] The races list shows each subrace as a row under its
race. A subrace has its entry, and the entry of its race links to it.
See [The lists of the types](#the-lists-of-the-types).

The eldritch invocations have no card on the first page.[^orc-404] They
keep their list and their entries, and the entry of the Warlock links to
the list. See [The class entry](#the-class-entry).

The pact boons have no card on the first page, no list and no
entry.[^orc-404] The entry of the Warlock shows them, inside its Pact
Boon feature. See [The class entry](#the-class-entry). The index holds
them for that entry.

The item types have one row and one entry for each SRD 5.1 item of the
engine lists. The 20 engine names that SRD 5.1 does not have are not
in the Compendium (see [The item types](#the-item-types)). The SRD
counts of the table leave them out. The build reads the counts from the
data. The Treasure items, the coins and the custom items of a character
have no type and no entry.

The Compendium shows each type that has a list always, also when the
type has one SRD item.[^orc-388] The nine ethnic groups of the SRD Human
are not subrace entries. The engine options `custom` of a subrace
selection and of a subclass selection are not entries.

The Compendium only reads. It has no control that changes content. A
homebrew entry has an Edit button that opens the homebrew form of the
item.

The [Out of scope](#out-of-scope) section lists what the first version
does not do.

# General rules

The [Page rules](page-rules.md) give the rules that each page shares
(ORC-515). This section gives the detail for this page.

## No layout shift

A text that comes and goes has a fixed place, or it goes in the status
toast. The rules of the
[Character builder spec](character-builder.md#no-layout-shift) apply.

* A count line, a filter mark and a sort mark each have a place that is
  always there.
* A part that the app must compute shows a wait line in the place where
  the part starts. The parts below it show at once, and move down when
  the part is ready. A reader can read them during the wait, which is
  more important than the move.[^orc-407] See
  [The wait for the table of a pack class](#the-wait-for-the-table-of-a-pack-class).

## Text

Do not show text that repeats what the page already shows. A list has no
sentence that explains the list. An entry has no sentence that says what
an entry is.

## A field that a pack does not give

A pack item is sure to have only a name, a key and a pack. Each other
field can be absent.[^orc-381]

* In a table, a field that the pack does not give is an empty cell.
* In an entry, such a field has no line and no heading.
* A name that the importer replaced, for example "[Missing Name]", shows
  as it is stored.

## The source

Each row and each entry shows its source.

* The source of an SRD item reads "SRD", without "5.1".[^orc-386]
* The source of a pack item is the name of the stored pack, or its
  display name when it has one. See
  [The display name of a pack](#the-display-name-of-a-pack). It is not
  the `option-pack` field of the item, which can differ.
* The source of a homebrew magic item reads "Homebrew". A magic item is
  in no pack.

## The display name of a pack

A pack has a stored name, which is its identity: the id of the stored
pack, and the name of the pack in an `.orcbrew` export. The stored name
comes from the file, and it is often long, for example
"community-gmbinder-homebrew". The user can give a pack a display
name.[^orc-412]

* The display name is a field of the stored pack record (`displayName`).
  A pack with no display name shows its stored name.
* The user sets it in My Content. See [My Content](#my-content).
* The Compendium shows the display name in each place that names a
  pack: the Source cells, the options of the source filter, the source
  row of an entry, and the line about the other source.
* The addresses and the `source` filter value keep the stored name, so a
  link stays good when the display name changes.
* A dmv-export.json file keeps the display name, with the flags of the
  pack. An `.orcbrew` export does not have it, because the old app does
  not know it.
* The other pages (the import page, the builder, the homebrew forms and
  the Review interactivity page) show the stored name.

# The content of the Compendium

## What shows

The Compendium shows the SRD items and the items that are on. It reads
the same view of the store that the builder uses: `homebrew` in
`packages/app/src/state/homebrew.ts`.

* A pack that is off has no rows and no entries.[^orc-384] An item that
  is turned off in a pack that is on has none also.
* A stored pack that could not be read has no rows and no entries. My
  Content continues to show its note.
* The custom content of one character does not show. The Compendium is
  not a page of a character.

## The index

One module makes the index of the Compendium. For each type it gives the
items of each source, and for a type, a source and a key it gives one
item. The pages read only the index.

The lookups of today keep one record for each key, so they are not
sufficient. `spellLookup` lets the last pack win. `useBuilderChoices`
drops the SRD item when a pack has the key.[^orc-381] The index keeps each
source.

Where the index gets the SRD items:

| Type | List of the SRD items | Text of an SRD item |
|---|---|---|
| Spells | `spells.json` of `@pubdoor/dmv` | The same record |
| Races | `races.json` | The SRD text files |
| Subraces | The records inside `races.json`, keyed as the template keys them | The SRD text files |
| Backgrounds | `backgrounds.json` | The SRD text files |
| Classes | `classes.json` | The SRD text files |
| Subclasses, feats, invocations, boons | The SRD text files | The SRD text files |
| Weapons, armor, gear | The content lists of `@pubdoor/dmv`, less the names outside SRD 5.1. The cost, the weight and the gear category come from the item data of the [Inventory spec](inventory.md#the-item-data). | The SRD text files |
| Magic items | The magic item lists of `@pubdoor/dmv`, one item for each name, less the names outside SRD 5.1 | The engine record |
| Homebrew magic items | The `magicItems` store, the items that are on | The record |

A test compares the keys of the SRD text files with the options of the
engine template. Thus each engine item has a text, and each text has an
engine item. See [The tests](#the-tests).

Where the index gets the pack items: the helpers of
`packages/app/src/engine/content.ts`, with `optionKeyOf` for the key. The
items of a pack keep the order of the pack. The engine keys a pack
subclass, subrace, background, eldritch invocation and pact boon by the
key of its name, and not by its stored key. The index uses the key of the
engine, because a character stores that key. It keeps the stored key
also, for the address of the homebrew form.

The index needs no build of a character. Only the entry of a pack class
needs one, for its proficiencies and its level table. Each other page of
the Compendium opens without the engine.

## Two items with the same key

A pack item can have the key of an SRD item, and two packs that are on can
hold the same key.[^orc-381] The Compendium does not hide one of them.

* Each source has its row and its entry, for all types that have
  them.[^orc-384] On the Warlock entry, each source has its pact boon.
* The index says which of the items a character gets. The rule follows
  the engine:

  | Type | A character gets |
  |---|---|
  | Class, subclass, race, subrace, spell, background | The item of the last pack that is on which has the key, or else the SRD item |
  | Feat, eldritch invocation, pact boon | The SRD item, or else the item of the last pack that is on |
  | Magic item | The SRD item for each engine option that the SRD also has, or else the homebrew item |

  The last pack is the last in the order in which the engine reads the
  packs: the order of the `homebrew` view. A test of the index compares
  the rule of each type with the engine. A link by key to a magic item
  opens the SRD entry when the SRD has the key.

  A homebrew magic item can have more than one engine option. Its entry
  shows the line below only when the SRD has all its options. The line
  names the SRD entry with the first of them. For example, a homebrew
  "Longsword +1" names "Weapon, +1".

  One exception is a homebrew item with the name of a magic item outside
  SRD 5.1, for example "Alchemy Jug". When the engine has all its options,
  a character gets the engine item. The homebrew entry shows no line,
  because the Compendium has no entry of the engine item to link to.

* The entry of an item that a character does not get shows one line
  under its source. The line names the source that characters use, and
  it links to that entry. For example, on the SRD entry: "Characters
  get the Wizard of Tome of Tricks in place of this one." (ORC-573)
* A link opens the entry of the item that a character gets. See
  [Which entry a link opens](#which-entry-a-link-opens).
* One pack can hold two items of a type whose names give the same
  engine key, for example two backgrounds "Sage" with the stored keys
  `sage` and `sage-2`. The list shows two rows. The two rows have the
  same address. The decision is that both open the entry of the last of
  the two items, because the index keeps only the last item for an
  address.

## The spells of a class

The engine package has no SRD table of spell to class.[^orc-381] The app
holds one: a data file that gives the class keys of each SRD spell, taken
from the spell lists of SRD 5.1. A test compares it with the spell
selections of the engine template for the bard, ranger, sorcerer, warlock
and wizard.

The classes of a spell are:

* For an SRD spell, the classes of the data file.
* For a pack spell, the class keys in its `spell-lists` that are true.
* Also, each pack class whose `spellcasting.spell-list` holds the key of
  the spell.

A pack class with `spellcasting.spell-list-kw` uses the list of another
class. Such a class is not in the class filter. Its entry links to the
spells of the class that it names.

# The pages and their addresses

The Compendium has these pages.[^orc-384]

| Page | Address | Example |
|---|---|---|
| The first page | `/compendium` | |
| A list | `/compendium/<type>` | `/compendium/spells` |
| An SRD entry | `/compendium/<type>/srd/<key>` | `/compendium/spells/srd/fireball` |
| A pack entry | `/compendium/<type>/pack/<pack name>/<key>` | `/compendium/classes/pack/Tome%20of%20Tricks/artificer` |
| A homebrew magic item entry | `/compendium/magic-items/homebrew/<key>` | `/compendium/magic-items/homebrew/wand-of-embers` |

* The type word is the word of the table in [Scope](#scope). A type with
  no list has no list address, and a type with no page has no address:
  `/compendium/subclasses` and `/compendium/boons` are the not-found
  page.
* The pack name is the id of the stored pack, encoded as the address of
  the homebrew form encodes it (`content/edit/:type/:pack/:key`).
* The address has no edition word. See
  [What a 2024 section needs](#what-a-2024-section-needs).
* The pages are in the router of `packages/app/src/routes/routes.tsx`.
  The code of the Compendium pages, the index and the SRD text files are
  chunks of their own. The code of the pages loads only when a Compendium
  page opens. The Inventory of a character loads the text of the item
  that it shows. It loads the index only for an item with links in
  [the item view](inventory.md#the-item-view): a pack with contents, or a
  text with a marked link. The links are plain text until the index is
  there.

## The filters of a list are in its address

A list keeps its filters in the query string, so that a bookmark or a
reload opens the same list.

| Part | Lists | Values | Example |
|---|---|---|---|
| `q` | All | The text of the name box | `q=fire` |
| `source` | All | `srd`, `homebrew`, or `pack:<pack name>` | `source=srd` |
| `sort` | All lists that are tables | A column word, and `-` before it for the reverse order | `sort=-level` |
| `level` | Spells | Levels 0 to 9, with commas | `level=0,3` |
| `class` | Spells | Class keys, with commas | `class=wizard,bard` |
| `school` | Spells | School keys, with commas | `school=evocation` |
| `material`, `concentration`, `ritual` | Spells | `yes` or `no` | `ritual=yes` |
| `category` | Gear | Category words, with commas | `category=tool` |
| `rarity` | Magic items | Rarity words, with commas | `rarity=rare,very-rare` |
| `type` | Magic items | Magic item type words, with commas | `type=wand,ring` |
| `attunement` | Magic items | `yes` or `no` | `attunement=yes` |

* The column words for `sort` are `name`, `source`, `level`, `school`
  and `time` (the casting time).
* A part that has its default value is not in the address.
* A change to a filter replaces the current history item. It does not add
  one, so that Back leaves the list.
* A value that the list does not know is ignored.

## An entry that is not there

An address can name an item that is not in the Compendium: a key that
does not exist, a pack that is off, or an item that the user deleted. The
page then shows the Back button, which opens the list of the type, and a
heading. For a subclass, which has no list, the button opens the first
page. For a subrace, the button opens the races list. The page uses the
frame of the `NotFound` page (`docs/design/theme.md`, "Not found page"),
so the Back button and the heading are where an entry has them. There
are three cases.[^orc-422] In the texts below,
"feat" is the word of the type, and "Tome of Tricks" is the pack name of
the address, or the display name of a pack that has one.

* **An SRD address with a key that does not exist.** The heading is
  "This entry is not in the Compendium". The page has no other text. The
  address of a homebrew magic item that is off, or that the browser does
  not have, shows the same page.
* **A pack address whose pack is not in the index**, because the browser
  does not have the pack or because the pack is off. A link of another
  person to their homebrew content gives this case. The heading is "The
  pack "Tome of Tricks" is not in your Compendium". The text has two
  paragraphs:

  > This link opens a feat from a pack named "Tome of Tricks". A pack is
  > homebrew content, and each person keeps their own packs in their own
  > browser. The person who made the link has this pack, but this browser
  > does not have it, or the pack is off.
  >
  > To read the feat, import the pack on the Import page, or turn it on
  > in My Content.

  "Import page" is a link to `/import`, and "My Content" is a link to
  `/content`.
* **A pack address whose pack is in the index, with a key that the pack
  does not have.** The heading is "This feat is not in the pack "Tome of
  Tricks"". The text is one paragraph:

  > The pack is in your Compendium, but it has no feat with this address.
  > The feat was possibly deleted, renamed, or turned off in My Content.

The owner approved the texts on 2026-12-04.

An address with a type word that the Compendium does not have, for
example `/compendium/nope`, shows "Page not found" with the button "Back
to Compendium", to the first page, and the text "Alchemy 5e has no page
at this address."[^orc-407]

# The menu item

The app shell gets a fifth flag tab, Compendium.[^orc-384]

* The order of the tabs is Characters, Compendium, Import, My Content,
  Preferences.
* The tab is current on `/compendium` and on each address below it.
* The tab is purple: a new token `--flag-purple`, near `#C9A6FF`, the
  same in light and in dark. The text on it is `--flag-ink`. The contrast
  test of the theme applies. The build ticket shows the tab in a
  screenshot, and the owner can change the value there.
* `FlagColor` in `packages/ui` gets the value `purple`.

# The first page

`/compendium` shows the types that have a card as one column of cards, in
the order of the table in [Scope](#scope). The column has the look of the
contents page of a book.[^orc-410]

* A card is a row: the name of the type at the left, the total of its
  items at the right, and a dotted line between them. A rule divides the
  cards. The cards have no frame and no icon.
* Below the total, in small text, are two counts: the SRD items and the
  homebrew items, for example "319 SRD" and "4 homebrew". The total is
  their sum. The homebrew count shows only when it is more than 0, so a
  user with no packs does not read "0 homebrew" on each card. The total
  and the line of the counts keep their height.[^orc-407]
  The Races card counts the races only, not the subraces.
* The whole card is a link to the list of the type.
* The page has the heading "Compendium" and the search box, and no other
  text above the cards. See
  [The search of the first page](#the-search-of-the-first-page).
* The credit line of the SRD is at the foot of this page. See
  [The credit line](#the-credit-line).
* The page has the text width, 720px at most, and the search box ends
  where the cards end (ORC-428, see the theme spec, Page widths). At 390
  it has the full width.

## The search of the first page

The first page has one search box for the names of all types, so that a
user finds an item without its type.[^orc-411]

* The box has the label "Search all names". It is at the right of the
  heading. At 390 it is below the heading, at the full width.
* The search finds the text anywhere in a name, in any case, as the name
  box of a list does. It reads names only, not the text of an entry.
* It reads each type of the index: the SRD items and the items of the
  packs that are on. The types with no list are in the search too.
* While the box has a text, the results show in the place of the cards.
  An empty box shows the cards again.
* The text is `q` in the address (`/compendium?q=fire`). A change
  replaces the history item, as a filter of a list does. Thus Back from
  an entry returns to the results.
* The results start with a count line, for example "7 names". With no
  result, the line reads `No name has "zzz".` The line is a live region.
  It is on the page at all times, so that a screen reader says its first
  text. While the box is empty, it has no text and no height. While the
  index loads, it keeps its height.
* Below the line there is a group for each type that has a result, in
  the order of the table in [Scope](#scope). A group has the name of the
  type and its count as a heading: "Spells, 23 matches" (ORC-573).
* A result is the name, as a link to the entry, and the source. A pact
  boon opens the Warlock entry that shows it. In a group, the names that
  start with the text come first, and then the order is A to Z.
* A group of a type that has a list shows at most 8 names. Below them,
  the link "Show all in the Spells list" opens the list with the text in
  its name box. The link has no count, because the races list also shows
  the subraces. A type with no list shows all its names.

# A list

SRD items and pack items of one type are in the same list. The
subclasses and the pact boons have no list. See [Scope](#scope).

## The frame of a list

From the top:

1. **The Back button.** A link with the look of a ghost button, with
   the `left` icon and the text "Back to Compendium". It opens the first
   page. A list has no row of links to the other types: the first page
   is the place to change the type.[^orc-404] The list of the eldritch
   invocations has no card on the first page, so its button reads "Back
   to Warlock" and opens the entry of the class with the key `warlock`
   that a character gets.
2. **The heading row.** The name of the type as the heading. Beside it,
   the name box and the source filter.
   The two controls are at the right end of the row, each under a
   label in caps, "Name" and "Source". The name box is 14rem wide and
   the source filter is 12rem wide, so a long pack name does not move
   the row. In a narrow page the controls go below the heading. Below
   640px wide (the `sm` breakpoint) they are on one row, and each takes
   half of the width.[^orc-409]
3. **The filter row.** The spells, gear and magic items lists have
   one. The row of the gear list is the menu Category. The row of the
   magic items list is the chips Rarity, the menu Type, and Attunement
   with the values Any, Yes and No. At 390 the chips are one line that
   scrolls sideways, as the level chips of the spells. Type and
   Attunement are then on two lines, so that the count of Type, such as
   "Type (2 set)", moves nothing.
4. **The count line.** The count of the items that show, for example
   "23 spells". The races list counts the races and the subraces, for
   example "9 races, 4 subraces". When a filter is set, the button "Clear filters" is
   beside the count. The line is always there.
   The line is 32px high, the count is in `--ink-muted`, and the button
   is a link button.
5. **The items.**

**The name box** filters the rows by name while the user types. It
ignores case, and it finds the text anywhere in the name.

**The source filter** is a select with these values: All sources, SRD,
Homebrew, and each pack that is on and has an item of the type. Homebrew
shows the items of all packs and the homebrew magic items.

**No items.** When no item agrees with the filters, the place of the
items shows, for example, "No spells match. Change the search or clear
the filters." The count
line shows 0.

The words of the types in a sentence are: class, subclass, spell, race,
subrace, background, feat, eldritch invocation, weapon, armor item, gear
item and magic item, and their plurals. The heading, the card and the
link back of the item types read "Weapons", "Armor", "Gear" and "Magic
items". The button of the not-found page of an entry uses the words of the
type in a sentence, for example "Back to gear items".

## The lists of the types

The class list is a grid of cards. Each other list is a table.

| Type | Columns | Columns at 390 |
|---|---|---|
| Classes | Cards. See [The class list](#the-class-list) | |
| Spells | See [The spells table](#the-spells-table) | |
| Races | Name, Ability scores, Size, Speed, Source | Name, Source |
| Backgrounds | Name, Skills, Source | Name, Source |
| Feats | Name, Prerequisite, Source | Name, Source |
| Eldritch invocations | Name, Prerequisite, Source | Name, Source |
| Weapons | Name, Type, Damage, Properties, Weight, Cost, Source | Name, Damage |
| Armor | Name, Type, Armor Class, Strength, Stealth, Weight, Cost, Source | Name, Armor Class |
| Gear | Name, Category, Weight, Cost, Source | Name, Cost |
| Magic items | Name, Type, Rarity, Attunement, Source | Name, Rarity |

* The name is a link to the entry. No other cell is a link.
* A name can break after a slash. Thus at 320 the three columns of the
  spells table fit with the name "Antipathy/Sympathy", and the page does
  not scroll sideways.[^orc-415]
* The races list has the subraces also.[^orc-404] A subrace is the row
  under its race: the race that a character gets for the key `race` of
  the subrace. The name of a subrace has an indent, and the label
  "Subrace" in the label style comes after it. A subrace row shows only what
  the subrace adds to its race: its Size and Speed cells are empty.
* A sort orders the races. The subraces of a race stay under it, by
  name, A to Z.
* When a subrace agrees with the filters, the row of its race shows
  also. The count line counts that race.
* A subrace whose race is not in the Compendium is a row after all
  races. It has the label and no indent.
* A cell of a weapon, an armor or a gear item shows a dash when the data
  has no value for it.
* The Attunement cell of a magic item is "Yes" or "No". A homebrew magic
  item with no type or no rarity has an empty cell.
* The Ability scores cell is short, for example "Dex +2, Int +1".
* The Speed cell is, for example, "30 ft."
* A click on the heading Name or Source sorts the table by
  that column. A second click reverses the order. The first order is by
  name, A to Z. The weapons and the armor have the order of the SRD table
  first (see [The item types](#the-item-types)), and no heading shows it.
  Rows with the same value keep the order by name, and for
  the same name the SRD item is first.
* One table part draws these tables, the spells table and the level
  table. See [Changes to other specs](#changes-to-other-specs).

# The entry frame

Each entry is a page of its own. From the top:

1. **The link back.** The name of the type, as a link to the list. When
   the user came from the list, the link returns to the same filters and
   the same place in the list. When the entry opened from another place,
   the link opens the list with no filters. A subclass has no list, so
   the link back of a subclass entry is the name of its class, as a link
   to the entry of that class.[^orc-404] The link back of a subrace
   entry is "Races", as a link to the races list.[^orc-404]
2. **The name** of the item as the heading. A class entry of an SRD class
   shows the class icon before the name.
3. **The source**, and for a homebrew item the Edit button at the right
   of the same row.
4. **The line about the other source**, only when a character does not
   get this item. See
   [Two items with the same key](#two-items-with-the-same-key).
5. **The parts of the type.**

An entry is one column, 44rem wide. The headings, the facts and the
tables have this measure. A level table that is wider scrolls sideways
in its box. A table of the SRD text wraps the text of its cells. The
paragraphs and the lists are at most 36rem wide, about 70 characters to
a line in Newsreader 17px, so that a long text is easy to read. (68ch is
too wide: the "0" of Newsreader is wide, and 68ch gives 84 characters.) This includes the text of a
spell entry.[^orc-407]

The look of the frame:

* The name of the entry, the name of a list and "Compendium" on the first
  page have the page title style of `theme.md`: 28px, weight 560.[^orc-407]
* A link opens an entry at its top. Back and Forward give back the place
  of the page after the page renders. The router does this
  (`ScrollRestoration`), because the browser gives back the place before
  a long table renders.[^orc-399]
* The link back has the look of the Back button of a list: a ghost
  button with the `left` icon and the text "Back to {list}", for example
  "Back to Feats" (ORC-573). When the entry opened from its list, the
  link goes back in the history, so the list keeps its filters and its
  scroll place. Its address is the address of that list.
* The source row has the label "Source" in the label style, then the
  source. In a subclass entry, the row starts with the label "Class" and
  the name of the class as a link to its entry.[^orc-414] The Edit
  button is a ghost button with the `pencil` icon and the text "Edit".
* In the line about the other source, the link text is the name and the
  source, for example "the Grappler of the SRD".
* A fact has its name in the label style, and its value below it. The
  value of an SRD fact is the full SRD sentence.
* Each part after the facts has its name as a section title on a rule:
  "Traits" for a race or a subrace, "Feature" or "Features" for a
  background or a feat, "Subraces", "Spells" and "Suggested
  Characteristics". The name of a trait or a feature is a heading
  below it, in the entry heading style of
  [theme.md](theme.md#type-and-texture) (ORC-439).
* The text of an SRD entry loads after the frame. Until it loads, the
  place of the parts is empty. Nothing is below that place, so nothing
  moves. The load is short and has no wait line, so this is not the rule
  for a part that the app computes, whose parts below show at once (see
  [No layout shift](#no-layout-shift)). A race also waits for the file
  of the SRD races, for the traits of its SRD subraces, and an SRD race
  or subrace for its text. The darkvision of an SRD race, which a pack
  subrace compares its own with, is the list field `darkvision` of the
  race in `index.json`, such as "60 ft.".[^orc-405] When that file does
  not load, a pack item shows its parts, and the Traits cell of an SRD
  subrace is empty.
* A pack subrace shows its Size, Speed and Darkvision only when they
  differ from the race that a character gets for its key. When no such
  race is there, it shows them all.
* The SRD text of a subrace has a description. It shows after the link
  to the race.

## The Edit button

The Edit button of a homebrew entry opens the homebrew form of the item,
`content/edit/:type/:pack/:key`.[^orc-385] The form of a homebrew magic
item, which is in no pack, has the address `content/edit/magicItem/:key`.

* Save and Cancel of the form return to the entry. When the save changes
  the key of the item, the form returns to the entry at the new address.
  The form of a pack boon returns to the Pact Boon feature of the Warlock
  entry that it opened from.[^orc-400]
* When the save moves the item into a pack that is off, the new address
  shows the page of an entry that is not there.[^orc-400]
* When the form opens from My Content, it returns to My Content. When it
  opens from the page of a pack, it returns to the page of a pack. See
  [My Content](#my-content).
* An SRD entry has no Edit button and no Customize button.

## The text of an entry

The text of an SRD item is the full SRD 5.1 text, not the short lines
that the engine gives.[^orc-388] The short lines stay on the sheet, where
the numbers are those of the real character.

* The text of an SRD spell comes from the engine package, as on the sheet.
* The text of each other SRD item comes from the SRD text files. See
  [The SRD text in the app](#the-srd-text-in-the-app).
* The text of a pack item comes from its record: `description`, `help`,
  and the `description` of each trait. The reader of spell text
  (`descriptionParts` in `packages/app/src/engine/spell-text.ts`) makes
  the paragraphs.
* A pack item with no text shows one line in the place of the text: "The
  pack gives no text for this spell.", with the word of the type.
* A modifier of a pack item is data and not text. The entry shows the
  facts that the tables below name, and it does not make sentences from
  the other modifiers.

## The parts of each type

"File" is the SRD text file of the item. "Record" is the pack record.

| Type | Parts, in order |
|---|---|
| Class | See [The class entry](#the-class-entry) |
| Subclass | The description. The features in the order of their levels, each with its level and its text. The spells that the subclass gives, as a table, when the record has them (`cleric-spells`, `paladin-spells`, `warlock-spells`, and `spell` level modifiers). See the notes below[^orc-421] |
| Spell | See [The spell entry](#the-spell-entry) |
| Race | The description. The facts: Ability scores, Size, Speed, Darkvision, Languages. The traits, each with its name and text. After the traits, the part "Subraces": a small table with one row for each subrace of the race and the columns Name, Ability scores, Traits and Source. The name is a link to the subrace entry, and the Traits cell shows the names of the traits of the subrace.[^orc-404] The spells that the race gives, as links (the record field `spells`) |
| Subrace | The race, as a link. The facts that differ from the race: Ability scores, Size, Speed, Darkvision. The traits. The spells, as links |
| Background | The description. The facts: Skills, Tools, Languages, Equipment. The feature and each other trait, with name and text. For the SRD background, the tables of suggested characteristics |
| Feat | The prerequisite. The text. For a pack feat, the ability score increases and the traits |
| Eldritch invocation | The prerequisite. The text. The link to the Warlock, as the fact "Class"[^orc-398] |
| Pact boon | No entry. The Pact Boon feature of the Warlock entry shows the text |
| Weapon, armor, gear, magic item | The item view of the [Inventory spec](inventory.md#the-item-view). See [The item types](#the-item-types) |

* A fact is a small heading with its value below it.
* The table of the spells of a pack subclass has the columns Level and
  Spells, and one row for each level that gives spells. Level is the
  level of the class that gives the spells: 1st, 3rd, 5th, 7th and 9th
  for a cleric or a warlock subclass, and 3rd, 5th, 9th, 13th and 17th
  for a paladin subclass. A spell of a `spell` level modifier is in the
  row of the level of the modifier, or of level 1 when the modifier has
  no level. A spell level below 1 or above 5 is in the row of the
  nearest of the five. The spells of a row are links, with
  commas between them.
* An SRD subclass, race or subrace has no list of spells. The spells that
  it gives are in its text, as marked links.
* The prerequisite of an SRD feat or invocation comes from the file. The
  prerequisite of a pack feat comes from `prereqs` and `path-prereqs`,
  in the words of the feat form.
* The link to the Warlock opens the entry of the class with the key
  `warlock` that a character gets.

## The item types

The rules of the four item types (ORC-526).[^orc-526]

| Type | Filters | First order |
|---|---|---|
| Weapons | Name, Source | The SRD table: simple melee, simple ranged, martial melee, martial ranged, then by name |
| Armor | Name, Source | The SRD table: light, medium, heavy, shield |
| Gear | Name, Source, Category | By name |
| Magic items | Name, Source, Rarity (chips), Type (a menu of checkboxes), Attunement (Any, Yes, No) | By name |

* The filters are the parts of the spells table. Their values are in the
  address.
* The column "Type" holds the subtype: the category of a weapon ("Martial
  melee") or of an armor ("Medium"), or the type of a magic item
  ("Wand"). It is not the item type of the Inventory.
* The column "Cost" shows the cost when the data has it, else a dash. A
  cost never changes the coins of a character.
* **An entry** shows the item view: the facts and the text of the item.
  The Inventory panel shows the same part.
* **A magic item entry is one name**, not one engine option. The engine
  options of one name have the same description, rarity and attunement.
  "Weapon, +1" is one entry, and its fact "Base items" lists its
  weapons. A Longsword +1 of a character links to that entry. The names
  are those of the engine, so "Armor of Resistance (Acid)" and each Ioun
  Stone keep their own entries. The address uses the key of the name.
  The entry shows the weight and the cost only when they are the same for
  each option of the name. When a name in "Base items" has a comma, for
  example "Crossbow, light", semicolons divide the names.
* **A homebrew magic item** that is on has a row and an entry. Its
  source reads "Homebrew", and its address is
  `/compendium/magic-items/homebrew/<key>`. The entry shows the type
  line, the base items, the attack and damage bonus, the AC bonus and
  the description. The bonuses have the labels of the form, for example
  "Magical attack bonus". One base item has the label "Base item". A
  weapon that the form makes as a "New weapon" has no base item. It
  shows the facts Damage and Properties, as an SRD weapon does (the
  owner, 2026-12-22). A range with no Ammunition and no Thrown reads
  "Range (20/60)". The entry makes no sentences from the other
  modifiers. The Edit button opens the magic item form, and the form
  returns to the entry. A homebrew magic item that is off has no row and
  no entry.
* A pack holds no weapons, armor, gear or magic items. Thus the Weapons,
  Armor and Gear lists show SRD items only.
* **The 20 engine names outside SRD 5.1** have no row and no entry. The
  index holds a list of their keys, and a test compares the list with
  the engine lists. Weapons (3): Firearm, Hand (DMV), Firearm, Burst
  (DMV), Firearm, Long (DMV). Armor (1): Spiked Armor. Gear (6): Monster
  Hunter's Pack, Firearm bullet, Wooden Stake, Dragonchess Set,
  Three-Dragon Ante Set, Purse. Magic items (10 names): Alchemy Jug, Cap
  of Water Breathing, Cloak of Invisibility, Driftglobe, Gloves of
  Thievery, Rod of the Pact Keeper +1, +2 and +3, Sending Stones, Weapon
  of Warning.
* The Wikipedia link of a weapon in the engine data does not show.

Scenarios:

* **When** the user opens `/compendium/magic-items/srd/weapon-1`,
  **then** the entry shows the fact "Base items" with each weapon.
* **When** the user filters Magic items by Attunement "Yes", **then** the
  address has `attunement=yes` and each row needs attunement.
* **Given** a homebrew "New weapon" with 2d6 fire damage and Reach,
  **when** its entry or its panel in the Inventory opens, **then** it
  shows Damage "2d6 fire" and Properties "Reach".
* **When** the user opens `/compendium/gear/srd/purse`, **then** the
  not-found page shows.

# The spells table

The spells list is one table.[^orc-383] It is one long list of all the
spells that match the filters. It has no pages.

## The columns

| Column | Content | Sorts | Shows at 390 |
|---|---|---|---|
| Name | The name as a link. After it, the mark C for concentration and the mark R for a ritual | Yes | Yes |
| Level | "Cantrip", or "1st" to "9th", as the level chips[^orc-414] | Yes | Yes |
| School | | Yes | Yes |
| Casting time | | Yes | No |
| Range | | No | No |
| Duration | | No | No |
| Components | V, S, M as letters | No | No |
| Source | | Yes | No |

* The first order is by level and then by name.
* The heading row stays at the top of the page while the page scrolls.
  The spells list has the full width of the page column, 1200px at most
  (ORC-428). Level, Casting time and Components
  stay on one line, and a Duration wraps at 16rem, so the spare width
  of a wide page does not go to one column.[^orc-407]
* A sort by casting time uses the order of the times, not of the words:
  bonus action, reaction, action, and then the longer times.
* The marks C and R have a text for a screen reader. The same text,
  "Concentration" or "Ritual", shows as the tooltip of the mark.[^orc-414]
* A pack spell and an SRD spell with the same key are two rows.
* The Casting time cell shows the time without the trigger of a
  reaction, for example "1 reaction".[^orc-393] An empty cell comes
  first in the order of a column. A casting time that is not in the
  order of the times, for example "Special", comes after the others.
* A pack spell whose pack gives no level has an empty Level cell. The
  importer gives it the level 0, but it is not a cantrip, so no level
  chip finds it.[^orc-393]

## The filters

* **Level** is a row of chips, Cantrip and 1st to 9th, in the filter row. The
  user can pick more than one.[^orc-393] Below 640px wide the label and the
  chips are on one line, and the chips scroll sideways in it. The cut chip
  at the right edge shows that the line scrolls. Class and School and
  components are on the next line. Thus at 390 the first row of the table starts at
  about 440px of 844px.[^orc-409] When the table opens with a picked level,
  for example from a link or from the link back of a spell entry, the line
  scrolls so that the first picked chip, in the order of the chips, shows. A click on a chip does not
  scroll the line.[^orc-416]
* **Class** is a menu of checkboxes, in the filter row. It lists the
  classes that have a spell list: the eight SRD classes, and each pack
  class with a spell list of its own. The button of the menu shows the
  count of the picked classes, for example "Class (2 set)". The button keeps
  its width, with the label at the left and a down mark at the right, as
  on a select.[^orc-414] The menu has checkbox items and stays open after
  a pick.
* **School and components** is a button in the filter row that opens a popup. The
  popup holds School (checkboxes), Components (the checkboxes Verbal (V),
  Somatic (S) and Material (M)), Concentration and Ritual. Each of the
  last two has the values Any, Yes and No. The button shows the count of
  these filters that are set: "School and components (2 set)". It was
  "More filters" before ORC-573.
* A spell shows when it agrees with each filter that is set. In one
  filter, one of the picked values is sufficient. Components is
  different: a spell shows when it has each picked component.[^orc-407]
* The name box and the source filter are in the heading row, as on each
  list.

The filter row keeps its height and its place when a filter changes. The
exception is a page narrower than 640px: Class and School and components
stay on one line, so each takes the width of its text, and a count such as
"(2 set)" moves School and components to the right (ORC-573).

# The spell entry

A page of its own, in the entry frame.[^orc-383]

1. The level line, for example "3rd-level evocation" or "Evocation
   cantrip", with "(ritual)" when it applies. `levelLine` of
   `spell-text.ts` gives it.
2. The facts: Casting time, Range, Duration, Components, in the order of
   the spell view of the sheet. The material component is in the
   Components fact.[^orc-399] Three short facts go in one row; see the
   [Spells panel spec](spells-panel.md).[^orc-414]
3. The text. A pack spell with no text has the line "The pack gives no
   text for this spell."[^orc-399]
4. Classes: the classes of the spell, as links to their entries. See
   [The spells of a class](#the-spells-of-a-class).

The entry does not link to the subclasses or the races that give the
spell.[^orc-385] The text of a spell has no marked links, because the text
of the SRD spells is in the engine package.

A pack spell whose pack gives no level has only its school in the level
line, as in its Level cell. A field that the pack does not give has no
line.[^orc-399]

Use the functions of `spell-text.ts` and the parts of `SpellView.tsx`
that fit. `SpellView` was written for other pages also.

# The class list

`/compendium/classes` is a grid of cards, as the class cards of the
builder.[^orc-386]

* A card shows the class icon, the name, one sentence and the source.
* It does not show the hit die.
* The sentence of an SRD class is the sentence that the builder shows
  (`SRD_CLASS_DESCRIPTIONS`). The sentence of a pack class is the first
  sentence of its `help`. A pack class with no `help` has no sentence,
  and the card keeps its height.
* A pack class has no icon. The place of the icon stays empty, so that
  the names are in a line.
* The whole card is a link to the entry.
* The order is by name, and for the same name the SRD class is first.
* At 390 the cards are in one column.

# The class entry

One column, in the entry frame.[^orc-386] From the top:

1. **The description.**
2. **The facts boxes.** Two boxes in a row: Hit die, and Hit points at
   level 1. In a box, the heading is above the value.
3. **On this page:** the label "On this page", then a link to each part
   below that the entry has, in the order of the page, with "·" between
   them: Level table, the name of the subclass choice, Features, Spells,
   Eldritch invocations. A long class entry is more than 5,000px high, so
   the line takes the reader to a part in one step.[^orc-407]
4. **The proficiencies,** under small headings in this order: Saving
   throws, Armor and weapons, Skills, Starting equipment.
5. **The level table.**
6. **Subclasses:** the name of the subclass choice as the heading, for
   example "Primal Path", and the subclasses of the class as links. Each
   link shows the source of a pack subclass after its name, in
   parentheses: "Path of Fury (Tome of Tricks)" (ORC-573). The
   subclasses have no list, so this part is the place to find
   them.[^orc-404] The part is just below the level table, because after
   the table the subclass is what a reader looks for next.[^orc-407]
7. **The features,** in the order of their levels. Each has its name as a
   heading in the entry heading style of
   [theme.md](theme.md#type-and-texture) (ORC-439), its level, and its
   text.
8. **Spells,** only for a class with a spell list: one link to the spells
   table with the class filter set, for example
   `/compendium/spells?class=wizard`. The entry does not show the spell
   list.[^orc-385]
9. **Eldritch invocations,** only for the class with the key `warlock`:
   one link to the list. The list has no card on the first page, so this
   link is the way to it.[^orc-404]

The entry does not show the name of the subclass choice or its level as a
fact. The level table shows them.

Where the parts come from:

| Part | SRD class | Pack class |
|---|---|---|
| Description | The sentence of the class card. SRD 5.1 has no description of a class[^orc-396] | `help` |
| Features | The file | The `traits` that have a level, in the order of the levels, then the traits with no level |
| Hit die | The file | `hit-die` |
| Hit points at level 1 | The file, for example "12 + your Constitution modifier" | The number of the hit die, plus "your Constitution modifier" |
| Saving throws, Armor and weapons, Skills | The file | `classFacts` of `packages/app/src/engine/class-detail.ts`, which builds a trial character |
| Starting equipment | The file | No line. A pack class has no such field |
| Level table | The file | The engine. See below |
| Subclasses | Each subclass in the Compendium whose class is this key | The same |
| Pact boons | The Pact Boon feature of the file, then the pack records | The pack records |

**The pact boons** have no part of their own on the Warlock entry.[^orc-404]
They are inside the class table and its features:

* The level table of the Warlock names the Pact Boon feature at level 3,
  as the SRD table does. The name is a link to the feature on the same
  page.
* The Pact Boon feature holds the boons. For the SRD Warlock, the text
  of the feature is the SRD text, which gives the three boons, each with
  its name as a lead.
* After the SRD boons, the feature shows each pack boon of the index, in
  the order of the packs: its name as a lead, its text, and its source.
  A pack boon has the Edit button after its source.
* A pack class with the key `warlock` shows the pack boons in the same
  way, after the trait of its level 3 that the engine names Pact Boon,
  or else after its last feature. When it has no Pact Boon trait, the
  first pack boon has the id `pact-boon`.[^orc-398]

The subclasses of a class are each SRD subclass and each pack subclass
that names the key of the class. A pack subclass of an SRD class shows on
the SRD class entry.

## The level table

The table has a row for each level, 1 to 20.[^orc-382]

**An SRD class.** The table is in the file of the class, with the columns
and the cells of the SRD 5.1 table, in the SRD order. The first columns
are Level and Proficiency bonus. The class columns are, for example,
Rages and Rage Damage for the Barbarian, and Martial Arts, Ki Points and
Unarmored Movement for the Monk. A cell with no value is a dash. The
Rages cell at level 20 is "Unlimited".

The file holds the table for two reasons. Three SRD columns are in the
engine only as text: Rage Damage, Sneak Attack and Ki Points. And the
engine has 6 Rages at level 20. A test compares each cell that the engine
gives as data with the engine. See [The tests](#the-tests).

**A caster.** A caster table has one column for each spell level that the
class gets, under one heading, "Spell slots per spell level". The
sub-headings are 1st to 9th. The Warlock has the two plain columns Spell
Slots and Slot Level, as the SRD has them.

**A pack class.** The engine makes the table, from the trial character of
`classFeatureSteps`. The columns, in this order:

1. Level and Proficiency bonus.
2. Features: the names of the features of the level, with commas.
3. Cantrips known and Spells known, when the class has these selections.
   The cell is the sum up to the level.
4. One column for each level selection of the class, with the name of
   the selection as the heading. The cell is the sum up to the level.
5. One column for each feature whose uses change between level 1 and
   level 20 and do not depend on an ability score. The heading is the
   name of the feature.
6. The spell slot columns, as for an SRD caster.

A pack class cannot give a dice column or a free column.[^orc-382] The
Compendium does not make one from the text.

**At 390.** The table scrolls sideways in its box, and the Level column
stays in place. The page does not scroll sideways.

**The feature names** in the Features column are links to the feature on
the same page, when the page has a feature of that name. This applies to
an SRD class and to a pack class. A name with words in parentheses after
it, for example "Channel Divinity (1/rest)", is a link to the feature
with the name before the parentheses.[^orc-397] A name in the singular is
a link to the feature with the plural name: "Signature Spell" opens
Signature Spells.[^orc-407] Another name that ends in " feature", for
example "Arcane Tradition feature" or "Path feature", is a feature of the
subclass: it is a link to the Subclasses part.[^orc-407]

## The wait for the table of a pack class

The entry of a pack class needs the engine for its proficiencies and its
level table. The proficiencies come from one trial character. The table
takes about 1 second with a small pack, because the engine builds a
character at each level.[^orc-381] With a large pack, it takes 1 to 2
seconds on a desktop and about 4 to 6 seconds on a phone.[^orc-408] An
SRD class has no wait.

* The description and the facts boxes show at once. They come from the
  record.
* The place where the proficiencies start shows the line "Making the
  level table". The parts below the table, which come from the record,
  show at once.[^orc-407]
* When the table is ready, the proficiencies and the table show
  together in the place of the line. The line goes.
* The engine work runs in parts, as `useMadeInParts` does today, so that
  the page stays usable.
* The app keeps the table for the content, as `class-detail.ts` does
  today. A second visit in the same session has no wait.
* The app also stores the made proficiencies and the table in the
  browser, so a visit in a later session has no wait.[^orc-408]
  * The store is `localStorage`, under one key (`state/class-tables.ts`).
    A read from it is immediate, so the wait line does not show.
  * The stored parts are for one build of the app and one content. The
    content is the fingerprint of the homebrew store, which changes with
    each change to a pack or to a magic item. Parts of another build or
    another content are not used, and the next write replaces them.
  * A build with no commit, such as the dev server, stores nothing.
  * When the browser refuses the store, the entry has its wait again.
* When the engine cannot make the table, the place of the table shows
  "The level table could not load. Reload the page to try again." and
  the other parts show.

The Compendium needs hooks that take the content of the store. The hooks
of `ClassDetail.tsx` read the character that the builder controls work on.[^orc-381]

# The SRD text in the app

The app holds the SRD 5.1 text of eight types: classes, subclasses,
races, subraces, the background, the feat, eldritch invocations and pact
boons.[^orc-388] It also holds the text of gear, armor and weapon
properties (ORC-526). The text of a magic item stays in the engine
package and has no links, as the text of a spell. The text of the pact boons is in the file of the
Warlock, inside the Pact Boon feature. The engine package `@pubdoor/dmv`
does not change.

## The files

The files are JSON data in `packages/app/src/compendium/srd/`.

| File | Content |
|---|---|
| `classes/<key>.json`, 12 files | One class and its subclass |
| `races.json` | The 9 races and the 4 subraces |
| `backgrounds.json` | The Acolyte |
| `feats.json` | The Grappler |
| `invocations.json` | The 32 invocations |
| `spell-classes.json` | The class keys of each SRD spell |
| `gear.json` | The SRD text of the gear: 46 items with a paragraph of their own, and the paragraph of each group (for example "Musical instrument") that 46 other items show. 49 items have only facts. |
| `armor.json` | The SRD sentence of each armor |
| `weapon-properties.json` | The SRD text of each weapon property, and the special text of the Lance and the Net |
| `index.json` | The key, the name and the list fields of each SRD item of the types with a text file |

* The decision was one file for each type.[^orc-388] This document
  changes two points. Each class has a file of its own, with its
  subclass, so that a class entry loads only its class. The subraces are
  in the file of the races.
* `index.json` is small. The first page and the lists load it. The other
  files load only when an entry needs them.
* The text is the text of the CC BY 4.0 release of SRD 5.1. The file in
  the project files is the OGL release, so the build ticket compares the
  words with the CC BY 4.0 release before it copies text. The full SRD
  files stay out of the repository.

## The shape of an item

Each item has the key that the engine uses and these fields. A field that
the type does not need is absent.

```json
{
  "key": "barbarian",
  "name": "Barbarian",
  "facts": { "hitDie": "d12", "hitPointsAtLevel1": "12 + your Constitution modifier" },
  "proficiencies": { "savingThrows": "", "armorAndWeapons": [], "skills": "", "startingEquipment": [] },
  "table": { "columns": [], "rows": [] },
  "features": [{ "name": "Rage", "level": 1, "text": [] }],
  "subclassTitle": "Primal Path",
  "subclasses": []
}
```

* `description`, a feature `text` and each other text field is a list of
  blocks.
* SRD 5.1 has no description of a class, so a class has no
  `description`.[^orc-396] A subclass has one.
* `armorAndWeapons` is a list of blocks: the SRD lines Armor, Weapons and
  Tools, each as a paragraph with a lead.
* A class can have `subclassesText`: the SRD text about the subclass
  choice, which comes before the subclass in the SRD.
* A sidebar of the SRD, for example "Your Spellbook", is at the end of
  the feature that it is about, after a small heading with its name.
* `table.columns` is a list of headings. A heading can have a `group`,
  which is the heading above it ("Spell slots per spell level").
  `table.rows` has 20 rows, and each row has one string for each column.
* A feature has `name`, `text`, and `level` when it has one. A subclass
  is an item of the same shape inside the file of its class, with `class`
  as the key of the class.
* A race has `facts` (`abilityScores`, `size`, `speed`, `darkvision`,
  `languages`), `traits` and `subraces`. A subrace has `race`, and it is
  in the `subraces` of its race.
* The value of a race fact is the SRD text of the trait with that name,
  without its lead. The `traits` do not hold these five traits
  again.[^orc-392] A race with no darkvision has no `darkvision` fact.
* A background has `facts` (`skills`, `tools`, `languages`, `equipment`),
  `feature` (a trait with `name` and `text`) and `characteristics` (the
  blocks of "Suggested Characteristics"). The Acolyte has no `tools`.
* A feat and an invocation have `prerequisite`, as text. The text of a
  feat or an invocation is its `description`. An invocation with no
  prerequisite has no `prerequisite`. The SRD paragraph before the
  invocations, on their prerequisites, is the last paragraph of the
  Eldritch Invocations feature in the file of the Warlock.[^orc-398]

## A block

A block is one of these:

| Block | Shape |
|---|---|
| Paragraph | A string |
| Paragraph with a lead | `{ "lead": "Hit Dice", "text": "1d12 per barbarian level" }`. The lead is bold, and the text follows on the same line. The reader puts a period after a lead that has no end mark, so a lead can be `"Hit Dice:"`. The end marks are `.`, `:`, `!`, `?` and `=`: the lead of "**Spell save DC =** 8 + …" has the equals sign |
| List | `{ "list": ["...", "..."] }` |
| Table | `{ "table": { "columns": ["..."], "rows": [["...", "..."]] } }` |
| Small heading | `{ "heading": "..." }` |

Inside a string, the only marks are:

* `_text_` for italic, as the SRD uses it for spell names.
* A marked link.

## A marked link

The SRD text files mark each name that is a link.[^orc-385]

* The form is `[[<type word>:<key>|<text>]]`, for example
  `[[spells:mage-armor|mage armor]]`. The text is what the page shows.
* The type word is a word of the table in [Scope](#scope). The item
  types add four words: `weapons`, `armor`, `gear` and `magic-items`.
  The build runs the mark script one time on the files that exist, for
  the names of these types (for example the starting equipment of a
  class, and the equipment of the Acolyte).
* A mark has no source. The link opens the item that a character gets.
* A mark of a pact boon opens a Warlock entry that shows the boon, at
  the Pact Boon feature.[^orc-398] Only the SRD Warlock shows an SRD
  boon, so the mark of an SRD boon opens the SRD Warlock, also when a
  character gets a pack Warlock. Each Warlock entry shows the pack boons,
  so the mark of a pack boon opens the Warlock that a character gets.
  The address ends with `#pact-boon`, so the Pact Boon feature of that
  entry has the id `pact-boon` (`PACT_BOON_ID` of `EntryText.tsx`).
* A name is marked each time it is the name of an item of the thirteen types
  and the sentence is about that item. A word that is only the same as a
  name is not marked.
* A name is not marked in the text of its own entry.
* The text of a subclass does not mark the name of its class. The link
  back of the subclass entry is that link.[^orc-396]
* The marks are made by hand, with the help of a script. The script
  reads a file, finds the names of the items of the thirteen types, and
  proposes the marks. A person or an agent accepts each mark. The script
  is in `packages/app/scripts/` and it is not part of the app.
* The text of a pack has no links. The app does not find names in a text
  by itself.

One part of the app, the entry text reader, draws a list of blocks. It is
the only code that reads the marks.

## The credit line

The CC BY 4.0 release needs an attribution. The Compendium shows it in
one fixed place: the foot of the first page.[^orc-388]

The sentence is the attribution statement of the CC BY 4.0 release of
SRD 5.1. The build ticket copies it from that release. After it, one
sentence says that the app changed the form of the text, as the
[2024 content format](2024-content-format.md) does for SRD 5.2.1.

The two addresses of the statement show in full. On a narrow page, an
address breaks after a slash of its path, or at a hyphen, and not in a
word.[^orc-414]

## The tests

* The items agree in two directions. Each class, subclass, feat,
  invocation and boon option of the engine template with no homebrew has
  an item in the files. Each item of the files has such an option.
* The same applies to the races and the backgrounds of the engine lists.
  It applies to the subraces also, without the Human ethnic groups.
* The features agree in two directions. Each feature of an SRD class or
  subclass in the engine, and each trait of an SRD race or subrace, has
  a feature in the files. Each feature of the files has one in the
  engine. A short list in the test holds the known differences.
* Each cell of an SRD level table that the engine gives as data agrees
  with the engine.[^orc-382] These are the cells:
  * the proficiency bonus
  * the spell slots, and the two Warlock columns
  * cantrips known, spells known and invocations known
  * Rages, for levels 1 to 19
  * Sorcery Points, the Martial Arts die and Unarmored Movement
* The Bard column Spells Known is the sum of two engine selections. The
  Wizard has no such column.
* Each marked link has a type word of the thirteen and a key that is in the
  index.
* `spell-classes.json` agrees with the engine template for the five
  classes that learn spells.

These tests need many builds of the engine, so the table test builds each
class one time.

One end-to-end pass, `packages/app/e2e/compendium-pass.spec.ts`, opens
each page with the SRD and four packs: a public pack, a pack with the
keys of SRD items, a pack that is off, and a pack with missing fields.
It goes through the pages at the desktop width, and it opens each page
at 390.[^orc-401]

# Links between entries

A link is the text color with an underline, as all links in the
app.[^orc-385]

## Links from the data

| From | To |
|---|---|
| A class | Its subclasses. The spells table with the class filter set |
| A subclass | Its class, as the link back. The spells that it gives |
| A race | Its subraces. The spells that it gives |
| A subrace | Its race. The spells that it gives |
| The Warlock | The list of eldritch invocations |
| An invocation | The Warlock |
| A spell | Its classes |

For a pack item, the relation is a key in the record (`class`, `race`,
`spell-lists`, `spells`). For an SRD item, the relation is in the SRD
text files and in `spell-classes.json`.[^orc-381]

## Which entry a link opens

A relation and a marked link hold a type and a key, and no source.

* The link opens the entry of the item that a character gets for the
  key. See [Two items with the same key](#two-items-with-the-same-key).
* When no item in the Compendium has the key, the name shows as plain
  text, with no mark and no note.[^orc-385] This applies also to an item
  of a pack that is off.
* For a relation with no item, the plain text is the key.

## My Content

* My Content shows the packs in a table. A row has the name of the pack,
  what the pack holds, the number of its items (the column "Entries"), the
  link to its Review interactivity page, and its "In characters" box.[^orc-423] [^orc-573]
  * The name is a link to the page of the pack, at
    `/content/pack/{stored name}`.
  * The Content column names only the content types that the pack holds,
    for example "7 spells, 3 subclasses, 2 selections". A type with no
    item is not shown.
  * The Interactivity column shows "Review N features" when N features of
    the pack may have interactivity to set up. Its name for a screen
    reader is "Review interactivity in {pack}". Without such features, the
    cell is empty.[^orc-547]
  * Above the table are the "New content" menu, which opens the form of a
    type, the "Import a file" link, "Export all", and the box "Readable
    layout in exported files".
  * "Packs", "Magic items" and "Packs that could not be read" are
    section titles on a rule, as the sections of Preferences.[^orc-491]
  * The Entries, Interactivity and In characters columns have the width of their content, so
    the name and the content of a pack get the rest of the row.
* The page of a pack has the Back button, the name of the pack as the
  heading, what the pack holds, its "In characters" box, Export, the box
  "Readable layout in exported files", "Delete the pack", the "Display
  name" field, the Review interactivity line, and the items of the
  pack in one table.[^orc-423] A pack with no items shows "This pack is
  empty."
  * A row of the items table has the name, the type, the "In characters" box, Edit for
    a type with a form, and Delete. The rows are in the order of the
    content types, then by key.
  * A pack with two types or more has a "Type" filter above the table.
    It shows "All types" and each type that the pack holds, with its
    count, and the table shows only the items of the type.[^orc-427]
  * The "In characters" heading has a box for the items that the table shows. It is
    checked when all of them are on, and mixed when some are on. A click
    turns all of them on, or off when all are on, in one write. Items
    that the filter hides do not change.
  * The Type column has one width for each type name, and the In characters, Edit
    and Delete columns have the width of their content, at the end of the
    row. Thus no control of a row moves when the filter changes the
    rows.[^orc-491]
  * The title is 20px under the Back button, as in an entry of the
    Compendium. The labels "Display name" and "Type" are above their
    controls at each width, as the labels of a form and of the filters
    of a list.
  * When Dungeon Master's Vault would refuse an export, the line
    "Dungeon Master's Vault would refuse this file:", the problems and "Export
    anyway" are on lines of their own under the row of the controls. The
    controls keep their places. The note beside "Export anyway" is 15px
    in `--ink-muted`, as the other notes of the two pages. On My Content,
    "Export all" does the same.[^orc-491]
  * "Delete the pack" asks first, and then opens My Content.
  * A form that opens from the Edit link returns to the page of the pack
    that holds the item after the save. Cancel returns to the page that
    the form opened from.
  * An address with a pack that is not stored shows "There is no pack
    {name}" in the frame of the
    [Not found page](theme.md#not-found-page), with the button "Back to
    My Content".
* The name of an item on the page of a pack is a link to its entry. The
  Edit and Delete controls of the row stay.[^orc-385]
* The name of a pact boon is a link to the entry of the Warlock that a
  character gets, at the Pact Boon feature. Each Warlock entry shows the
  pack boons.
* The item names of a pack that is off are not links. The name of an
  item that is turned off is not a link.[^orc-384]
* The "In characters" box of an item is in its own column, with the name of the item
  as its accessible name.[^orc-400]
* The "Display name" field is on the page of the pack.[^orc-412]
  * The field writes the name when the user leaves it or presses Enter.
    Spaces at the ends are removed.
  * An empty field, or the stored name, removes the display name.
  * The heading of the page, the packs table and the question of the
    Delete button show the display name. When a pack has a display name,
    the line "Imported as: {stored name}" shows next to the field, and
    under the name in the packs table.
* The magic items are in a table below the packs: the name, the "In
  characters" box, Edit and Delete. The line above it says: "Magic items
  come from a Dungeon Master's Vault export (dmv-export.json) or from the
  magic item form. .orcbrew files cannot hold them." The name of a magic
  item that is on is a link to its entry, at
  `/compendium/magic-items/homebrew/{key}`. The name of a magic item that
  is off is not a link. The items of the types that are not in
  the Compendium have no link.
* An error of an action, for example a write that failed, is a line in
  `--danger` under the row of the controls.[^orc-491] It is not in the
  status toast: the error stays until the next action, so the user can
  read it and try again, as
  [a message of a row](theme.md#characters-page) of the Characters page.
* **A narrow page:** under 720px, each button, select, text field, box
  and link of My Content and of the page of a pack has a tap area at
  least 40px high ([Small screens and motion](theme.md#small-screens-and-motion)).
  A row of a table is 40px tall, and a link of the row has the height of
  the row as its tap area. A long name wraps, and no page scrolls
  sideways.[^orc-491]

# Keyboard and screen reader

* The Back button of a list is a link, with "Back to Compendium" as its
  text, or "Back to Warlock" on the list of the eldritch invocations.
* Each list table and the level table is a real table, with column
  headings, and with the first cell of a row as the row heading.
* A heading that sorts is a button. The column has `aria-sort`.
* The count line is a live region, so that a filter change is announced.
* The level chips are toggle buttons with `aria-pressed`. The class menu
  and the School and components popup use the Menu and the small popup of
  `packages/ui`, with their keys.
* The box of the level table at 390 can take focus, so that the arrow
  keys scroll it.
* The wait line of the level table is a status region.
* A card of the first page and of the class list is one link, with the
  name as its text.

# What a 2024 section needs

2024 content is a later project, when users can make 2024 characters.
This design avoids parts that it could not use. A 2024 section needs
these:

* **An edition word in the address.** The 2024 pages are at
  `/compendium/2024/...`, with the same forms below it. The addresses of
  this document do not change, and they continue to mean the 2014
  content.
* **A switch between the editions** on the first page.
* **Another set of types.** Species replace races, and there are no
  subraces. Backgrounds and feats have many items. The spec of that
  project decides the types.
* **Another reader of the items.** The 2024 engine, `packages/engine`,
  holds full records with their text
  ([2024 content format](2024-content-format.md)), so the section needs
  no text files in the app and no trial character. The index needs a
  second reader with the same output.
* **A second credit line,** for SRD 5.2.1. The 2024 pack holds its
  attribution.
* **A source name.** "SRD" is then not sufficient. The 2024 section
  decides the two names.
* **Level tables from the records.** The 2024 class records hold the
  values of each level.
* The entry frame, the list frame, the table part, the filters in the
  address, the entry text reader and the form of a marked link stay.

# Changes to other specs

The build tickets make these changes with the code.

**[Theme spec](theme.md)**

* **Tokens:** `--flag-purple`, the Compendium tab.
* **App shell:** five flag tabs, in the order of
  [The menu item](#the-menu-item).
* **Controls:** the table part.

**`packages/ui`**

* `FlagColor` gets `purple`.
* A table part, with no 5e word in its name or its code. The lists, the
  spells table and the level table use it. It has:
  * column headings, and headings that sort
  * a group heading above some columns
  * a scroll box with a first column that stays in place
* The build ticket moves the inventory tables of the builder to the
  table part only when the move is small.

**`GLOSSARY.md`:** the terms Compendium and Entry are in the same pull
request as this document.

**The file comment of `SpellView.tsx`** names "the Browse pages
(ORC-87)". The build ticket of the spell entry changes it to the
Compendium.

# Build order

This is the order in which the build tickets were filed. They are in the
Linear project "Compendium", milestone "Build". Linear holds the tickets,
their blocking relations and their status. When this list and Linear
disagree, Linear wins.

1. The index of the Compendium (ORC-389).
2. The Compendium tab, the addresses and the first page (ORC-391).
3. The table part in `packages/ui` (ORC-390).
4. The list frame and the lists of the types that are tables (ORC-394).
5. The format of the SRD text, the entry text reader, and the text of
   the races, the subraces, the background and the feat (ORC-392).
6. The entry frame and the entries of the races, subraces, backgrounds
   and feats (ORC-395).
7. The SRD text of the classes and the subclasses, with the level
   tables (ORC-396).
8. The class list, the class entry and the subclass entry (ORC-397).
9. The SRD text and the entries of the eldritch invocations, and the
   pack boons in the Pact Boon feature of the Warlock entry
   (ORC-398).
10. The spells table (ORC-393).
11. The spell entry and the spells of a class (ORC-399).
12. The links from My Content, and the return from the Edit button
    (ORC-400).
13. The end-to-end pass, the narrow page and the docs (ORC-401).

Tickets 1 to 3 are the frame. The other tickets depend on parts of the
frame, and the text tickets (5, 7 and 9) are the long ones.

# Out of scope

* **2024 content (SRD 5.2.1).**
* **Entries for monsters, encounters, languages and selections.**
  Monsters are the later ticket
  [Compendium: entries for monsters](https://linear.app/orc-alchemy/issue/ORC-87).
  The item types came with the Inventory spec.
* **Links to entries from the sheet, the Spells panel and the builder.**
  Each entry has its own address, so these links need no change to the
  Compendium.
* **A search of the text of the entries.** The search of the first page
  reads names only.
* **The custom content of one character.**
* **A move of the item lists out of My Content, and edits inside the
  Compendium.**
* **Links inside the text of a pack,** and names that the app finds in a
  text by itself.
* **Changes to the engine `@pubdoor/dmv`.**

[^orc-380]: Map: Compendium, <https://linear.app/orc-alchemy/issue/ORC-380/map-compendium>
[^orc-381]: What the engine and the packs give for each type of entry, <https://linear.app/orc-alchemy/issue/ORC-381/what-the-engine-and-the-packs-give-for-each-type-of-entry>
[^orc-382]: What each class tracks by level, and where the values come from, <https://linear.app/orc-alchemy/issue/ORC-382/what-each-class-tracks-by-level-and-where-the-values-come-from>
[^orc-383]: The spells table and the spell entry, <https://linear.app/orc-alchemy/issue/ORC-383/the-spells-table-and-the-spell-entry>
[^orc-384]: The parts of the Compendium and their addresses, <https://linear.app/orc-alchemy/issue/ORC-384/the-parts-of-the-compendium-and-their-addresses>
[^orc-385]: What a link between entries is, <https://linear.app/orc-alchemy/issue/ORC-385/what-a-link-between-entries-is>
[^orc-526]: What the item panel and the Compendium pages show for each kind of item, <https://linear.app/orc-alchemy/issue/ORC-526>
[^orc-386]: The class list and the class entry with its level table, <https://linear.app/orc-alchemy/issue/ORC-386/the-class-list-and-the-class-entry-with-its-level-table>
[^orc-388]: The text of an SRD entry, <https://linear.app/orc-alchemy/issue/ORC-388/the-text-of-an-srd-entry>
[^orc-392]: The format of the SRD text, the entry text reader, and the text of the races, the background and the feat, <https://linear.app/orc-alchemy/issue/ORC-392>
[^orc-393]: The spells table, <https://linear.app/orc-alchemy/issue/ORC-393>
[^orc-396]: The SRD text of the classes and the subclasses, with the level tables, <https://linear.app/orc-alchemy/issue/ORC-396>
[^orc-397]: The class list, the class entry and the subclass entry, <https://linear.app/orc-alchemy/issue/ORC-397>
[^orc-398]: The SRD text of the eldritch invocations and the pact boons, the invocation entries, and the pact boons of the Warlock entry, <https://linear.app/orc-alchemy/issue/ORC-398>
[^orc-399]: The spell entry and the spells of a class, <https://linear.app/orc-alchemy/issue/ORC-399>
[^orc-400]: The links from My Content, and the return from the Edit button, <https://linear.app/orc-alchemy/issue/ORC-400>
[^orc-401]: Compendium: the end-to-end pass, the narrow page and the docs, <https://linear.app/orc-alchemy/issue/ORC-401>
[^orc-404]: Compendium: the notes of the owner on slices 1 and 2, <https://linear.app/orc-alchemy/issue/ORC-404/compendium-the-notes-of-the-owner-on-slices-1-and-2>
[^orc-405]: Compendium entries: one home for the tool choices and the darkvision of an SRD race, <https://linear.app/orc-alchemy/issue/ORC-405>
[^orc-407]: Feedback: Compendium, <https://linear.app/orc-alchemy/issue/ORC-407/feedback-compendium>
[^orc-408]: The level table of a pack class takes some seconds to make with a large pack, <https://linear.app/orc-alchemy/issue/ORC-408/the-level-table-of-a-pack-class-takes-some-seconds-to-make-with-a>
[^orc-409]: Compendium: a compact filter row for the spells table on a phone, <https://linear.app/orc-alchemy/issue/ORC-409>
[^orc-410]: Compendium: richer cards on the first page, <https://linear.app/orc-alchemy/issue/ORC-410/compendium-richer-cards-on-the-first-page>
[^orc-411]: Compendium: one search across all types, <https://linear.app/orc-alchemy/issue/ORC-411/compendium-one-search-across-all-types>
[^orc-412]: Display names for homebrew packs, <https://linear.app/orc-alchemy/issue/ORC-412/display-names-for-homebrew-packs>
[^orc-414]: Compendium: the small notes of the design critique, <https://linear.app/orc-alchemy/issue/ORC-414/compendium-the-small-notes-of-the-design-critique>
[^orc-415]: Compendium: the spells table scrolls the page sideways at 320px, <https://linear.app/orc-alchemy/issue/ORC-415>
[^orc-416]: Compendium: on a phone, show the picked level chip when the spells table opens, <https://linear.app/orc-alchemy/issue/ORC-416>
[^orc-421]: Compendium: the spells of a subclass entry are a table, <https://linear.app/orc-alchemy/issue/ORC-421>
[^orc-422]: Compendium: a better not-found page for a link to a pack that is not there, <https://linear.app/orc-alchemy/issue/ORC-422>
[^orc-423]: My Content: the packs and their items in tables, with no empty types, <https://linear.app/orc-alchemy/issue/ORC-423>
[^orc-427]: Pack page: a type filter on the items, and one box that turns the shown items on or off, <https://linear.app/orc-alchemy/issue/ORC-427>
[^orc-491]: My Content, the pack page and Review uses: an Impeccable polish, <https://linear.app/orc-alchemy/issue/ORC-491>
[^orc-573]: Make vague labels specific on each page of the site, <https://linear.app/orc-alchemy/issue/ORC-573>
[^orc-547]: Review the word "uses" in the texts that the user reads, <https://linear.app/orc-alchemy/issue/ORC-547>
