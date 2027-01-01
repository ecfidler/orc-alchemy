---
type: Reference
title: Inventory spec
description: The settled design of the items of a character - the Equipment box of the sheet with the equipped items first, the Inventory popup with its list, item panel and list to add from, equipped and attuned, the custom item, item notes, the uses of an item and their source, consumable items, the Items tab of Features & traits, weight, carrying capacity and coins, the record, what 2024 needs, and the run order of the build tickets.
tags: [design, sheet, play-state, homebrew, compendium]
status: stable
generated: { by: claude-code/agent, at: 2026-12-31T21:36:15Z }
resource: https://linear.app/orc-alchemy/issue/ORC-519/map-items-panel-redesign
sources:
  - id: orc-519
    resource: https://linear.app/orc-alchemy/issue/ORC-519/map-items-panel-redesign
    title: "Map: Items panel redesign (the decisions index)"
  - id: orc-534
    resource: https://linear.app/orc-alchemy/issue/ORC-534/write-the-inventory-spec-and-make-the-build-tickets
    title: "Write the Inventory spec and make the build tickets"
---

# Purpose

This document is the spec for the project "Items panel redesign" of
Alchemy 5e. The build tickets in Linear build what it describes. It
collects the decisions of the map
[Map: Items panel redesign](https://linear.app/orc-alchemy/issue/ORC-519/map-items-panel-redesign).[^orc-519]
Each decision is in full in the resolution comment of its Linear ticket.
This document gives the rules that the build tickets need.

The project starts from three notes of the owner:

1. A character sheet can have a lot of items.
2. A character often has mundane or homebrew items that are not in the
   SRD or in a pack.
3. A magic item can have uses that come back on a rest or at dawn.

The look comes from the [Theme spec](theme.md). The shared rules of each
page are in the [Page rules](page-rules.md). The use bubble, the resource
control and the tabs of Features & traits are in the
[Features and traits spec](features-and-traits.md). The rests are in the
[Sheet interactivity spec](sheet-interactivity.md#rests). Each change on
the sheet saves by the rule
[How a sheet change saves](spells-panel.md#how-a-sheet-change-saves).

Four other specs hold the parts of this project that belong to their
pages. This document links to them and does not copy them:

* [Compendium spec](compendium.md): the lists and the entries of
  Weapons, Armor, Gear and Magic items.
* [Homebrew forms spec](homebrew-forms.md): the Interactivity section of the
  magic item form and the page "Review abilities: Magic items".
* [Character builder spec](character-builder.md): the Equipment step
  with the Inventory part, and the size control of the race step.
* [Features and traits spec](features-and-traits.md): the Items tab and
  the section "Items" of the All tab.

When this document and a prototype disagree, this document wins. When
this document says nothing, use the prototype.

## Prototypes

| Prototype | Artifact | Use this view |
|---|---|---|
| The Equipment box and the Items tab (ORC-529) | [Equipment box and Items tab](https://claude.ai/artifact/4Kwd2vWiPBsFmiXuhGm27p) | Row 1. The other rows keep the options that the owner did not pick. |
| The Inventory popup (ORC-530) | [Inventory popup](https://claude.ai/artifact/UN939FYfnDGb4H6Z8GfD2n) | The rows of ORC-530: row 1 is the popup, and the first two artboards of row 3 are the list to add from. |
| The changes to an item (ORC-531) | The same canvas, the five rows "Changes to an item" at the top | Row 1, and the boards ChgEquip, ChgAttuned5 and ChgWeight of the redraw |
| The Uses section of the magic item form (ORC-532) | [Magic item form: Uses section](https://claude.ai/artifact/GcPUmR76a8Hz3fq2QFxkBC) | The variant "main", the variant "new", and the variant "review" |

The Artifacts need a claude.ai sign-in. The sources of the canvases are
in the project files, in `items-panel/prototypes/`.

Do not copy these parts of the prototypes:

* The weight popup of ORC-531 shows the size control and the switch
  "Variant encumbrance" in a strip below it. They are in the builder
  ([The size for the capacity](#the-size-for-the-capacity)).
* The Inventory popup of ORC-530 shows a minus and a plus beside the
  quantity. The quantity is a typed field
  ([The quantity](#the-quantity)).
* The boards with an Attune control that is off at 3 attuned items are
  replaced. Attune always works ([Attuned](#attuned)).
* The prototypes say "Used up". The word is "Consumable"
  ([Consumable](#consumable)).
* The canvases draw a fixed number of items. The build reads the counts
  from the data.
* No prototype had a review in dark mode. Use the theme tokens.

# Terms

`GLOSSARY.md` at the repository root defines the terms of this document:
**Item**, **Item type**, **Inventory**, **Equipped**, **Attuned**,
**Custom item**, **Item notes**, **Consumable**, **Unit name**, **Base
item**, **Item view**, **Total weight**, **Carrying capacity**, **Size
for the capacity**, **Variant encumbrance** and **Coins**. It also
defines **Interactivity**, **Uses**, **Option**, **Use bubble**, **Resource**, **Dawn**,
**Play state** and **Sheet change**.

In this document, the **box** is the Equipment box of the sheet. The
**popup** is the Inventory popup. The **panel** is the item panel of the
popup. The **engine** and the **port** are the 2014 rules in
`packages/engine`. Their spec is the [2014 engine spec](2014-engine.md).

The **identity** of an item is a term of this spec only. See
[The identity of an item](#the-identity-of-an-item).

# Scope

* The build is for a 2014 character, which the engine builds. The shape
  of the data fits 2024. [What 2024 needs](#what-2024-needs) lists the
  rest.
* The sheet, the builder and the Compendium change. The homebrew magic
  item form gets an Interactivity section.
* The SRD 5.1 data of the items (the uses, the consumable items, the
  weights, the costs, the gear categories and the texts) is in one place:
  the 2014 content, `packages/engine/content/srd51.json`. See
  [The item data](#the-item-data).
* One engine change, which comes with the 2014 port: Dueling with no
  weapon hands. See
  [The engine release](#the-engine-release).
* The builder preview and each other read-only sheet show the box, the
  popup and the Items tab. Their controls change nothing in the record.

# General rules

The [Page rules](page-rules.md) apply to each part of this document.
These rules of the owner come up most often here:

* **No layout shift.** A count keeps the width of its maximum. A
  disabled button keeps its place. A popup is on top of the list.
* **A text that comes and goes is a toast** in
  [the status toast](sheet-interactivity.md#the-status-toast) of the
  sheet. In the popup, the toast is the toast of the sheet.
* **A mark, not a refusal, for a game limit.** The app lets the user go
  past the attunement limit and the carrying capacity, and marks it. It
  refuses only a value that cannot exist: a count below 0.
* **The app changes no stored value by itself.** A value changes only
  when the user changes it. The app reads an old value as it is.
* **One form for one job.** The popup, the Equipment step of the
  builder and the magic item form share the list, the item panel, the
  list to add from and the interactivity form. Each is built one time.

# Items

## The item types

Each item has one item type. The type decides the group of the item in
the lists, and the controls of the panel.

| Item type | Which items | Equip control | Compendium type |
|---|---|---|---|
| Weapon | The engine list `weapons` | Equip | Weapons |
| Armor | The engine list `armor`, with the shield | Equip | Armor |
| Magic item | The engine lists `magic-weapons`, `magic-armor` and `other-magic-items`, and the homebrew magic items | Equip, or Attune for an item that needs attunement | Magic items |
| Gear | The engine list `equipment`, and a custom item of the type Gear | None | Gear |
| Treasure | The engine list `treasure` (the five coins and the gems), and a custom item of the type Treasure | None | None |

* The word for the user is "Type". No text that the user reads has the
  word "kind" (the owner, ORC-530).
* "Gear" takes the place of "Other" on the sheet.
* The item type is not the subtype of an item: the category of a weapon
  (simple melee), the category of an armor (light), or the type of a
  magic item (wand, ring, wondrous item). A Compendium list shows the
  subtype in its column "Type".
* Ammunition is Gear. It has no equip control. The Attacks table shows
  the weapon that fires it, as today.
* The coins are Treasure. The popup and the box show them as the Gold
  box, not as rows. See [Coins](#coins).

## The identity of an item

An item has one identity. The facts that the user adds, the spent counts
and the links use it.

| Item | Identity | Example |
|---|---|---|
| An SRD item or a homebrew magic item | The engine list and the key | `weapons/longsword`, `other-magic-items/wand-of-web` |
| An item from a starting equipment pick | The same: the list and the key | `weapons/mace` |
| A custom item | `custom/` and its id | `custom/k3f9x2ab` |

* A key can be in two lists (`potion-of-healing` is gear and a magic
  item). Thus the list is a part of the identity.
* A stored item and an item from a pick with the same list and key are
  one row with one identity.
* The id of a custom item is 8 letters and digits that the app makes.
  It does not start with `^` or `~`.
* A custom item that the old app saved has no id. It gets one at the
  first change of the user to the items of that character. Until then it
  has no facts.

Scenarios:

* **Given** a character with a Potion of healing in Gear and a Potion of
  Healing in Magic items, **when** the user spends the magic potion,
  **then** the quantity of the gear potion does not change.
* **Given** two custom items with the name "Shrine water", **when** the
  user removes one, **then** the other stays with its notes.
* **Given** a custom item that the old app saved, **when** the user adds
  notes to it, **then** the item gets an id and the notes stay after a
  reload.

## Equipped

An item is equipped or it is not. An equipped item is in use now, so it
changes the sheet. The word "carried" and its checkbox go: the
character carries each item of the Inventory.[^orc-523]

* **Weapons.** A weapon is equipped when it is in use. Any number of
  weapons can be equipped. The Attacks table lists only the equipped
  weapons. The stored flag `equipped` of the weapon holds the state.
* **Armor and shield.** The equipped armor and the equipped shield are
  the worn pair, stored as `wornArmor` and `wieldedShield`. A
  character has one equipped armor and one equipped shield at most. To
  equip a second armor takes off the first one, with no question. The
  toast names the two items by their item names: "Hide equipped in
  place of Leather."
* **Magic items.** Each magic item has an equip control, also a magic
  item with only text. For a magic weapon, a magic armor or a magic
  shield, the app keeps the stored flag the same as the equipped state,
  and the armor rule above applies.
* **Gear, treasure and custom items** have no equip control.
* **No hands.** The app has no main hand and no off hand. The app does
  not write `mainHandWeapon` or `offHandWeapon`. The stored hands
  stay in the record, and the app does not read them.
* **The Armor Class box.** The menu "Show AC for" stays. A pick there
  equips that pair, the same as in the popup. The separate pick of an AC
  goes. See
  [Sheet interactivity § The Show AC for menu](sheet-interactivity.md#the-show-ac-for-menu).
* **In a form** of a creature, an equipped item merges into the form. With
  Wild Shape and Shapechange, the player can check items that do not merge. A merged item stays equipped, but it changes nothing
  ([Wild Shape § Merged items](wild-shape.md#merged-items)).

Scenarios:

* **When** the user equips a Longsword, **then** the Attacks table gets
  a Longsword row and the box shows the Longsword in the group Equipped.
* **When** the user takes a Dagger out of use, **then** the Attacks
  table has no Dagger row.
* **Given** a character with Leather armor equipped, **when** the user
  equips Hide armor, **then** the Leather armor is not equipped and the
  toast says "Hide equipped in place of Leather."
* **Given** an Armor of Resistance that is not equipped, **when** the
  sheet builds, **then** the character has no resistance from it.

## Attuned

An item that needs attunement has one control, Attune, in place of
Equip. Attuned is the equipped state of such an item: it changes the
sheet and counts in the attunement limit of 3.[^orc-523] [^orc-531]

* Attune sets the stored flag `equipped` and adds the item to
  `values.attunedItems`. The end of an attunement clears the two. The
  engine reads the stored flag as the attunement too (ORC-571).
* A weapon or an armor that needs attunement is in use only when it is
  attuned.
* **Past the limit.** Attune always works. When more than 3 items are
  attuned, the Attuned box of the popup shows the count in the danger
  colour, for example "4 / 3", with the mark "Over the limit" in its mark
  place. The panel has no line about it, and no toast shows. The
  owner's words: "allow a user to attune to more than the max number of
  magical items but still note that it's more than they should have."
* **A saved character.** An item that needs attunement, with its stored
  flag on, counts as attuned, also when `values.attunedItems` does not
  name it. The sheet keeps its values. The stored list follows the flags
  at the next change of the user.

Scenarios:

* **Given** 3 attuned items, **when** the user attunes a Pearl of Power,
  **then** the Pearl of Power is attuned, its effects apply, and the
  Attuned box shows "4 / 3" with the mark "Over the limit".
* **Given** 4 attuned items, **when** the user ends one attunement,
  **then** the Attuned box shows "3 / 3" with no mark.
* **Given** a saved character with a Ring of Protection whose stored
  flag is on and that the attunement list does not name, **when** the
  sheet opens, **then** the ring shows as attuned and the Armor Class
  keeps its +1.

## The order of the items

* First the equipped items: weapons, then armor and shield, then magic
  items. In each type, by name.
* Then the other items in the same order of types, then Gear, then
  Treasure. In each type, by name.
* The box and the popup use this order. The popup adds a heading for
  each group (see [The list](#the-list)).

## How the app reads a saved character

No migration is necessary. The app reads the stored values of today:

* A weapon or a magic item is equipped when its stored flag is on.
* The worn pair is `wornArmor` and `wieldedShield`. With none of them
  stored, the pair of the stored value `acPick` is the
  worn pair. With no such value, the best pair is, as today. The armor
  and the shield of that pair count as equipped.
* At the next change of the user to the armor or the shield, the app
  writes `wornArmor` and `wieldedShield`, and removes
  `acPick`.
* A weapon from a starting equipment pick has no stored value, so it is
  equipped until the user changes it
  ([An item from a starting equipment pick](#an-item-from-a-starting-equipment-pick)).
* The stored attunement list follows the flags at the next change of the
  user.

Scenarios:

* **Given** a saved character with no worn armor and the stored value
  `acPick` for Chain mail and a Shield, **when** the
  sheet opens, **then** Chain mail and the Shield show as equipped.
* **Given** that character, **when** the user equips Scale mail,
  **then** the record has `wornArmor` Scale mail and no
  `acPick`.
* **Given** a saved character with `mainHandWeapon` set, **when** the
  sheet opens, **then** the value stays in the record and the sheet does
  not read it.

# The uses of an item

The interactivity of an item is what it does on the sheet: its count of
uses, its recharge, and its options with their costs. "Use" stays the
unit of a count (ORC-547).[^orc-547]

## The parts of the uses

The interactivity of an item has the shape of a resource, without the amounts by
level, the die and the facts.[^orc-524]

| Part | What it holds | Example |
|---|---|---|
| Unit name | The name of one unit. With none, the unit is "use". | "charge", "bead" |
| Amount | The uses of one copy. An item with only options has none. | 10 |
| Recharge | Short rest, long rest, dawn, each turn, none, or Other with a short text | Dawn |
| What comes back | All, a number, or a roll that the user types | "1d6 + 4" |
| Options | Named abilities below the count. An option has a cost, a cost that the player chooses, or its own uses. | Fireball, cost 3 |

* **The recharge Other** has a text, for example "7 days", "Dusk" or "24
  hours". The tag of the count shows it. No rest changes the count. The
  user gives the use back by hand.
* **A roll** that comes back: the app does not roll. The tag says
  "DAWN (1D6 + 4)". The Dawn dialog asks for the number
  ([Rests and Dawn](#rests-and-dawn)).
* **An amount that is a roll** (16 SRD items): the data gives the highest
  result. The user can set the amount of their item by hand.
* **An option with its own uses** has its own count, which no cost spends.

The data shape of the app, in the field names of the port:

```ts
/** The uses of an item. An item with only options has no amount. */
type ItemUses = {
  unit?: string;                  // "charge"; none is "use"
  amount?: number;                // for one copy
  recharge?: "short-rest" | "long-rest" | "dawn" | "turn" | "none" | string; // a string that is not a rest is the text of Other
  recover?: "all" | number | string; // a string is a roll: "1d6 + 4"
  options?: ItemOption[];
};

type ItemOption = {
  name: string;
  cost?: number | "choice";       // spends from the count of the item
  uses?: { amount: number; recharge?: ItemUses["recharge"]; recover?: ItemUses["recover"] }; // its own uses, in place of a cost
};
```

The facts of a character have this shape. The SRD data and the record of a
homebrew magic item have the shape of the port
([2014 engine spec § Magic item charges, uses, and attunement](2014-engine.md#magic-item-charges-uses-and-attunement)),
and the app reads that shape into this one ([The record](#the-record)).

## The source of the uses

The first source in this order that has a value wins.[^orc-527]

| Order | Source | For |
|---|---|---|
| 1 | The uses that the user sets by hand, in the facts of the item | Each item of a character |
| 2 | The fields of the custom item | A custom item |
| 3 | The key `orc-alchemy.items/uses` in the item map of the homebrew record | A homebrew magic item |
| 4 | The item data of `srd51.json` | An SRD magic item, and the SRD gear with uses or that is consumable |

* The engine applies this order and gives the uses of each item
  (`Built2014.itemUses`).
* For a homebrew magic item with the key of an SRD item, the character has
  the SRD item, thus the uses are those of the SRD item
  ([Compendium § Two items with the same key](compendium.md#two-items-with-the-same-key)).
* Uses by hand take the place of the uses of the source as a whole. The
  user can go back to the source (see [The uses form](#the-uses-form)).
* A change in the magic item form shows on each character that has the
  item. A spent count above the new amount shows as all spent. The
  stored count stays, as for a feature
  ([Sheet interactivity § Feature uses](sheet-interactivity.md#feature-uses)).

## The item data

The SRD 5.1 facts of an item come from its record in
`packages/engine/content/srd51.json`. The app reads the record through
the engine: the Inventory reads `Built2014.inventory` and
`Built2014.itemUses`, and the item view and the Compendium read the
record by list and key.

| Fact | Field of `srd51.json` | Use |
|---|---|---|
| The uses | `uses` | [The source of the uses](#the-source-of-the-uses), order 4 |
| Consumable | `consumed` | [Consumable](#consumable) |
| The engine entries that the item replaces | `replacesEngineFeatures` | [The entries of an item](#the-entries-of-an-item) |
| The weight | `weight` | [The item view](#the-item-view) and the weight of the Inventory |
| The category of gear | `category` | The Gear list of the Compendium |
| The cost | `cost` | [The item view](#the-item-view) and the lists of the Compendium |
| The text | `text`, `textGroup`, and `description` for a magic item | [The item view](#the-item-view) |

* **An option that gives a form** has the field `form`: the key of the
  creature, the spell, and the ability scores that stay normal. Only the
  Polymorph option of the Cloak of the Bat has it. Its button transforms
  the character at once
  ([Wild Shape § The Cloak of the Bat](wild-shape.md#the-cloak-of-the-bat)).
  Uses that the user sets by hand have no such field, so the button of
  their option only spends the use.
* The port owns the four tests of this data (ORC-527): each record names
  an item, each number and option name is in the SRD text, each of the
  167 SRD items with uses has a record or is on the list "text only",
  and the text rules agree with the records.
* **The six items outside SRD 5.1 with a count** (Driftglobe, Sending
  Stones, Cloak of Invisibility, Rod of the Pact Keeper +1 to +3) are
  not in `srd51.json`, so the engine has no entry for them. Such an item
  of a saved character is a custom item of the character
  ([Legacy import](2014-engine.md#legacy-dmv-character-and-magic-item-importexport)).

Scenarios:

* **When** a character adds a Staff of Fire, **then** its count is 10
  charges, its tag is "DAWN (1D6 + 4)", and its options are Burning
  Hands (1 charge), Fireball (3 charges) and Wall of Fire (4 charges).
* **When** a character adds a Shield, **then** its weight is 6 lb.
* **Given** a Cloak of the Bat with uses set by hand, **when** the player
  clicks the button of its option, **then** one use is spent, and no form
  starts.

## Consumable

A consumable item is spent by one use: one use takes 1 from the
quantity. The owner renamed "Used up" to "Consumable", because users
expect that word (ORC-532).

* The data sets it for 49 SRD magic items and for 17 gear items: Acid,
  Alchemist's fire, Antitoxin, Arrow, Blowgun needle, Crossbow bolt,
  Sling bullet, Firearm bullet, Ball bearings, Caltrops, Candle, Holy
  water, Oil, Basic poison, Potion of healing, Rations and Torch. The
  Firearm bullet is one of the engine names outside SRD 5.1, and
  `srd51.json` has its record.
  The Healer's kit has 10 uses with no recharge, and is not consumable.
* The custom item, the magic item form and the interactivity form have the
  checkbox "Consumable". The user can mark each item of a character by
  hand.
* A consumable item has no count. It has a **Use** button in the box,
  in the panel and in the Items tab. One click takes 1 from the quantity.
  The toast says "Potion of Healing: 1 used, 2 left." with an Undo
  button. The verb of the toast stays "used".
* At a quantity of 0, the row stays and Use is disabled. The user
  removes the row or types a new quantity.
* The builder has no Use button.

Scenarios:

* **Given** 3 Potions of Healing, **when** the user clicks Use, **then**
  the quantity is 2 and the toast says "Potion of Healing: 1 used, 2
  left."
* **When** the user clicks Undo in that toast, **then** the quantity is
  3 again.
* **Given** a quantity of 0, **when** the box shows the potion, **then**
  the row stays and its Use button is disabled.

## The count

* **Two copies.** A row has one count: the amount times the quantity.
  Two Pearls of Power show 2 uses. Two wands of 7 charges show one count
  of 14. The own uses of an option follow the same rule.
* **Circles or a number.** The count follows the count rule of the
  [Features and traits spec § The count](features-and-traits.md#the-count):
  circles for 8 uses or fewer, else the number with a minus and a plus,
  and a click on the number opens the count popup with Spend, Regain
  and Set to. The box shows at most 4 circles
  ([A line of the box](#a-line-of-the-box)).
* **An option** spends from the count with a cost button, as an option of
  a resource: "1 charge", "3 charges", "Spend charges…". A button with too few
  uses is disabled.
* **Equipped or not.** The uses of an item come back on a rest, and the
  count shows, when the item is equipped and when it is not.
* **The record.** The spent count of an item is in
  `spent` of the play state with the other spent uses, under the id
  `item/<identity>`. The own uses of an option have the id
  `item/<identity>/<option key>`, where the option key is the name of
  the option as a key. The record keeps the count of an item that the
  user removed.

Scenarios:

* **Given** two Wands of Magic Missiles, **when** the box shows them,
  **then** they show one count of 14 charges.
* **Given** a Staff of Fire with 4 charges left, **when** the user
  clicks the Fireball button "3 charges", **then** 1 charge is left and
  the toast says "Staff of Fire: Fireball: 3 charges spent, 1 left."
* **Given** a Staff of Fire with 2 charges left, **when** the panel
  shows it, **then** the Fireball button is disabled and keeps its place.

## What stays text

The user changes the count by hand in each of these cases. The text of
the item gives the rule.

* A recharge after a number of days or hours, one time for each hour, or
  at dusk (19 SRD items). The tag shows the time.
* The roll of an amount (16 items), and the roll of what comes back at
  dawn (39 items). The user types the number.
* The last charge: the d20 roll, the destroyed item, the lost magic (31
  items). The app shows no note.
* A time budget: the Boots of Speed, the Winged Boots, the Candle of
  Invocation.
* Charges that an event gives or takes, for example the Spell Absorption
  of the Staff of the Magi.
* The limits of a cost that the player chooses, for example "1 to 3
  charges". "Spend charges…" stops only at the count that is left.
* A cost for a time, for example 1 charge for each hour of the Ivory
  Goats.
* An option with a cost and its own limit, for example the wish of the
  Luck Blade.
* Which of two copies of an item a charge belongs to.

# The custom item

A custom item is an item that the user makes on one character from a
typed name.[^orc-525] It changes no value of the sheet. The character
holds it, and no Compendium page shows it.

| Field | Rule |
|---|---|
| Name | Required. A blank name shows the problem "Type a name for the item." |
| Type | Gear or Treasure. Gear is the default. |
| Quantity | A whole number from 0. A new item starts at 1. |
| Weight of one | Optional, in lb. The total counts it times the quantity. The panel shows "0.5 lb. each" and "1.5 lb. in all". |
| Cost | Optional, in gp. It never changes the coins. |
| Notes | Optional plain text. For a custom item it is the only text. |
| Interactivity | Optional, with the fields of [The uses form](#the-uses-form), and the checkbox Consumable |

* The type line of the panel says "Custom item, gear" or "Custom item,
  treasure".
* Two custom items can have one name. Each has its own id.
* **The stored shape.** Each custom item is an element of the list
  `values.customItems`, with its name, its quantity, its id and its
  `type`: `gear` (also with no `type`) or `treasure`. The other fields
  are in the facts of the item. A change of the type changes `type`, and
  the id and the place in the list stay.
* A new custom item is written with the quantity 1. A custom item with
  only a name comes back from the engine with the quantity 0.
* **The writers keep the id.** The app writes each change of a custom
  item by its id, and keeps the keys of the element that it does not
  change.

Scenarios:

* **When** the user adds "Shrine water" with a weight of one of 0.5 lb.
  and the quantity 3, **then** the panel shows "Custom item, gear", "0.5
  lb. each" and "1.5 lb. in all".
* **When** the user saves the form with a blank name, **then** it does
  not save and lists the problem "Type a name for the item."
* **When** the user changes the type of "Shrine water" to Treasure,
  **then** the item moves to Treasure and keeps its id and its notes.
* **When** the user clicks Edit on "Shrine water", **then** the form
  "Change Shrine water" opens with the values of the item.

# Item notes

Each item of a character can have one Notes text of the user. The panel
shows the field "Notes" after the text of the item.

* The field saves when it loses focus, as one sheet change.
* The user gives an SRD item or a homebrew magic item no name of their
  own. The notes are the place for such a word.
* The writer escapes a text that starts with `^`, as `escapeKey` does
  for a key: the engine reads such a string in an item map as a keyword.

# An item from a starting equipment pick

The engine adds the item of a starting equipment pick on each build, so
the app cannot store the item.[^orc-525] The facts of the item hold what
the user changed: the quantity, the equipped state and the removal.

* The row shows the quantity and the state of the facts when it has
  them. The user changes the item as any item.
* A weapon that the user took out of use leaves the Attacks table. A
  removed armor or shield leaves the menu "Show AC for" and the best
  pair.
* The weight counts the quantity that the row shows. A removed item does
  not count.
* When the user changes the pick in the builder, the app removes the
  `picked` facts, the uses and Consumable by hand, and the spent uses of
  the items that the character no longer has. A lost armor or shield
  leaves the worn pair, and a lost magic item is no longer attuned. The new
  armor or shield with the best Armor Class takes its slot (`forgetLostWorn`,
  [2014 engine § Entity lifecycle](2014-engine.md#entity-lifecycle-and-tree-mutations)). An
  item that a different pick still gives keeps its changes. The
  notes stay in the record under the identity, so they show again when
  the item comes back. The builder asks first when an item of the old
  pick has a change that the new pick loses
  ([Character builder § The starting equipment](character-builder.md#the-starting-equipment)).
* The same clean-up happens when the class or the background of the pick
  is replaced, and when a save of the Customize dialog drops the pick. The
  Customize dialog asks no second question: it names the picks that go.
* A change of a pick hides the toast of a removed item, so its Undo does
  not bring back an item or a change that went with the pick.
* An item of the fixed starting equipment, such as the Shield of a
  Cleric, is a stored item with a starting flag. It needs none of this.
* Each item of a starting pack is its own row, and the pack has none.
* A pack that the user adds from the list has a row, and each of its
  items has a row too. Removing the pack removes its items.

# Weight and carrying capacity

## The total weight

The total weight is the sum of the weight of one item times the quantity
that the row shows.[^orc-528]

* Each item of the Inventory counts, equipped or not: a custom item, an
  item from a starting equipment pick, and an item in a Bag of Holding
  or on a mount, because the Inventory has no containers.
* One piece of ammunition has the weight of its bundle divided by the
  count of the bundle (one arrow: 0.05 lb.).
* A pack counts as the weight of its items. Each item of a pack is a row,
  so the pack itself adds nothing.
* The coins count: 50 coins weigh 1 lb., and each of the five coins
  weighs the same. A gem has no weight.
* An item with no weight shows a dash and adds nothing. The total has no
  note about such items. The user cannot give an SRD item or a homebrew
  item a weight. Only a custom item has a Weight field.
* A homebrew magic weapon or armor has the weight of its base item.
* The total has two decimals or fewer.
* The app uses `computeCoinWeight` of the port for the coins.

Scenarios:

* **Given** 20 arrows (1 lb.), a Shield (6 lb.) and 100 gp, **when** the
  weight popup opens, **then** Items is "7 lb.", Coins is "2 lb." and
  Total is "9 lb."
* **Given** a Dice set, **when** the panel shows it, **then** the weight is
  a dash and the total does not change.

## The carrying capacity

* The capacity is the Strength score of the sheet times 15 lb., times
  the factor of the size: Tiny 0.5, Small and Medium 1, Large 2, Huge 4,
  Gargantuan 8 (SRD 5.1, "Lifting and Carrying").
* The Strength score is the score that the sheet shows, with what the
  engine applies, for example an equipped Belt of Hill Giant Strength.
* A spell or an effect that changes the capacity for a time stays text.
* The app shows no weight for "push, drag or lift".

## The size for the capacity

* The size for the capacity is a choice of the user, on the race step of
  the builder. It starts at the size of the race, which the app reads
  from the record of the race. The six SRD sizes are the choices.
* A race with a trait such as Powerful Build: the user sets the size one
  step larger, one time.
* The character record keeps the choice, and it goes with an export.
  With no choice stored, the size of the race applies. A choice equal to
  the size of the race is not stored, so the field follows a new race.
* The field is disabled until the races load. When they cannot load, the
  field starts empty, and the record keeps each choice.
* The sheet and the popup have no size control. The owner put it in the
  builder, because the user sets it one time (ORC-531).

## The mark

* **The base rule.** The mark "Over capacity" shows when the total is
  more than the capacity. It does not show when the two are equal.
* **Variant encumbrance.** A switch of the character, off at the start,
  under the Inventory part of the Equipment step of the builder. The
  character record keeps it. When it is on, the mark has three steps:
  "Encumbered" (more than 5 times the Strength score), "Heavily
  encumbered" (more than 10 times), and "Over capacity" (more than 15
  times). The size factor applies to the three limits.
* The mark changes no value of the sheet: no speed and no roll. The text
  of the rule says what each step does.
* The text under the switch is: "An optional rule. Carrying over 5 times
  your Strength score in pounds drops your speed by 10 feet. Carrying
  over 10 times your Strength score drops it by 20 feet, and gives you
  disadvantage on ability checks, attack rolls and saving throws that
  use Strength, Dexterity or Constitution. The sheet shows a mark beside
  the weight. It does not change your speed or your rolls."
* The switch changes nothing for the Strength column of the armor.
* The app uses `computeEncumbranceStatus2014` of the port for the step.

Scenarios:

* **Given** a Medium character with Strength 10 and 150 lb., **when**
  the box shows the weight line, **then** it shows "150 / 150 lb." with
  no mark.
* **Given** the same character with 150.05 lb., **when** the box shows
  the weight line, **then** the mark "Over capacity" is before the
  numbers.
* **Given** Variant encumbrance on, Strength 9 and 95 lb., **when** the
  box shows the weight line, **then** the mark is "Heavily encumbered".

# Coins

* The character has five counts: cp, sp, ep, gp and pp. Each count is a
  whole number of 0 or more. They stay in the Treasure list of today.
* The app does not change one coin into a different coin. It has no
  Convert action.
* A change that takes a count below 0 does not apply. The toast gives
  the reason: "Not enough gold: 230 gp, less than 500. The count did not
  change." The other coins use their names: copper, silver, electrum,
  platinum.
* The Gold box of the sheet keeps its number: the worth of all coins in
  gp. A gem stays a row of Treasure.
* A cost never changes the coins.

# The Equipment box

The box keeps its label "Equipment" and its place on the
sheet.[^orc-529] The canvas "Equipment box and Items tab", row 1, has
the look.

## The equipped group

* The equipped items are first, in [the order of the items](#the-order-of-the-items).
* The small label "Equipped" is above them, and an ink rule is below
  them. The other items have no label.
* With no equipped item, the box has no label and no rule.

## A line of the box

* A line has the name, the quantity ("Torch ×10", no count for 1), and at
  the right end the count of the uses, or the Use button of a consumable
  item.
* **The count in the box** shows at most 4 circles, so that no line
  takes two rows (the owner's note). An item with 5 uses or more shows
  the number in a pill. A click on the number opens the count popup with
  Spend, Regain and Set to. This is an exception to the rule "circles for 8
  or fewer" of
  [Page rules § One form for one job](page-rules.md#one-form-for-one-job):
  the reason is the width of a line of the box (ORC-529). A click on a circle spends or gives back one
  use, by the rule "one more, one less".
* The options of an item (Fireball of the Staff of Fire) show only in the
  Items tab, not in the box.
* A click on the name of an item opens the popup with that item in the
  panel.
* On a phone, each line is 40px high, and each name has the dotted
  underline of a touch mark.

## The list scrolls

* The whole list scrolls in the box, with the equipped items first. The
  equipped items do not stay in place (the owner's note).
* The list shows 20 lines and then scrolls. In two columns, the limit is
  the same.
* The Gold box scrolls with the list.
* "+ Add item", the weight line and the footer stay in view.
* On a phone, the box shows all lines, because the page scrolls.

## The footer of the box

* **"+ Add item"** is the dashed button of "+ Add condition". It has the
  full width of its row, and its label is at the left (the owner's
  notes). It is below the list. It opens the popup in the list to add
  from.
* **The weight line** is always there: "Weight" and "96 / 135 lb." The
  mark is before the numbers ([The mark](#the-mark)). A click on the line
  opens the weight popup.
* **The link "Inventory"** is at the end of the label row, below the
  weight line. It opens the popup with the first item in the panel. The
  weight line keeps one line with a mark, thus the box keeps its height
  when the mark comes or goes, and when the Inventory loads (ORC-570).
* **The Gold box** is a button with the hover ring, and the corner mark
  on a touch screen. It opens the coin popup.

## Two columns

The box keeps the column rules of today
([Theme § Left column](theme.md#left-column), the item Equipment): one or
two columns by the column balance. In two columns, the group Equipped is at the top of the first
column.

Scenarios:

* **Given** a character with 30 items, **when** the sheet opens, **then**
  the box shows 20 lines and the list scrolls, and "+ Add item" and the
  weight line stay in view.
* **Given** a Wand of Magic Missiles with 7 charges, **when** the box
  shows it, **then** the line shows the number "7" in a pill, not
  circles.
* **Given** a Pearl of Power, **when** the user clicks its circle,
  **then** the use is spent and the circle has a scribble.

# The Inventory

The Inventory is a popup with all the items of the character.[^orc-530]
[^orc-531] The canvas "Inventory popup" has the look.

## The frame and the doors

* The frame is the wide dialog of the Spells panel: a header, a bar, the
  list at the left and the panel at the right, with no footer. The X,
  Esc and a click outside close it. In a narrow popup with two panes the
  list gives way first: it is 240px to 340px wide, and the panel keeps
  290px.
* The doors:

| Door | The popup opens with |
|---|---|
| The link "Inventory" of the box | The first item in the panel |
| The name of an item in the box or the Items tab | That item in the panel |
| "+ Add item" of the box | The list to add from |

* On a phone, the list and the item are two views. The item view has
  "Back to the list".

## The header boxes

The header has three boxes: Weight, Attuned and Gold.

* **Weight** shows "96 / 135 lb." and the mark. A click opens the weight
  popup.
* **Attuned** shows "2 / 3". Past the limit it shows the count in the
  danger colour and the mark "Over the limit" ([Attuned](#attuned)).
* **Gold** shows the worth of the coins in gp. It is a button that opens
  the coin popup.

## The list

* A search field "Search items" is above the list, with an X that clears
  it. It filters by name. It does not change the item in the panel. With
  no match, the list says "No items match."
* The group "Equipped" is first, in the order of the box. Then the
  groups Weapons, Armor, Magic items, Gear and Treasure. Each group has a
  heading that stays in view while its rows scroll. An empty group has
  no heading.
* The list has no filter.
* A row has the name, the quantity ("Dagger ×2"), a blue mark with the
  uses that are left ("7 / 10"), and the tag "Attuned" or "Left out". The
  mark is not a control. The row has no checkbox.
* A character with no items: the list says "This character has no
  items."
* With no item in the panel, the panel says "Select an item to read it."

Scenarios:

* **Given** a character with an equipped Longsword and a Dagger that is
  not equipped, **when** the popup opens, **then** the Longsword is in
  the group Equipped and the Dagger is in Weapons.
* **When** the user types "dag" in "Search items", **then** the list
  shows the Dagger only, and the panel keeps its item.
* **When** the search has no match, **then** the list says "No items
  match."
* **Given** a character with no items, **when** the popup opens,
  **then** the list says "This character has no items."

## The item panel

The panel shows one item, from the top:

1. The name and the type line. The checkbox "Equipped" or "Attuned" is
   at the top right ([Equip and Attune](#equip-and-attune)).
2. The **quantity box**: the quantity, the uses and when they come back
   ("Comes back"). See [The quantity](#the-quantity) and
   [The uses in the panel](#the-uses-in-the-panel).
3. The facts and the text: [the item view](#the-item-view).
4. The field "Notes".
5. The action row: the link to the Compendium at the left, and
   "Remove", a ghost button, at the right.

* The type line says if the item is a custom item ("Custom item, gear")
  or a homebrew item. A homebrew item shows "Homebrew", then the line of
  the item view with a lowercase first letter: "Homebrew, wand, rare". A
  homebrew item with no record shows "Homebrew".
* **The link** is "Open in the Compendium". When the entry has a
  different name, it names the entry: 'Open "Weapon, +1" in the
  Compendium'. The link opens the entry in the same tab. An item with no
  entry has no link: a custom item, a coin, a gem, and an engine item
  outside SRD 5.1.
* **A custom item** shows the read view and an "Edit" button. Edit opens
  the form of a custom item, titled "Change Shrine water", with Save and
  Cancel ([Add an item](#add-an-item)).

## Equip and Attune

* The checkbox "Equipped", or "Attuned" for an item that needs
  attunement, is in the panel only. The list rows have no control.
* A click on the checkbox changes the sheet at once, as one sheet change.
  The toast is the toast of the armor swap, or none.
* Gear, treasure and custom items have no such checkbox.

Scenarios:

* **When** the user checks "Equipped" on a Dagger in the panel, **then**
  the Dagger moves to the group Equipped of the list and the box, and the
  Attacks table gets a Dagger row.
* **Given** a Wand of Web, which needs attunement, **when** the panel
  shows it, **then** the checkbox is "Attuned", not "Equipped".
* **Given** a custom item, **when** the panel shows it, **then** it has
  no checkbox "Equipped".

## The quantity

* The quantity is a typed field of whole numbers from 0, the field of
  the Equipment step of the builder. It replaces the minus and the plus
  of the ORC-530 canvas.
* The field saves on Enter or when it loses focus. A text that is not a
  number of 0 or more does not save, and the toast says "Type a number
  of 0 or more." (page rules, a text that comes and goes).

Scenarios:

* **When** the user types 5 in the quantity of a Torch, **then** the row
  shows "Torch ×5" and the total weight changes.
* **When** the user types "-1", **then** the quantity does not change and
  the toast says "Type a number of 0 or more."
* A quantity of 0 keeps the row and disables Use.

## The uses in the panel

* The quantity box shows the count with the count rule, the cost buttons of the
  options, the Use button of a consumable item, and the tag "Comes back"
  with the recharge.
* Under the count is a link: "Change interactivity", or "Add
  interactivity" on an item with none (ORC-547).
* When the interactivity is set by hand, a second link goes back to the
  source: "Back to the SRD interactivity" or "Back to the homebrew
  interactivity". A custom item has "Remove the interactivity" in its
  place.

## The uses form

* "Change interactivity" or "Add interactivity" opens the interactivity
  form in the quantity box, in the place of the quantity and the uses.
  The item text moves down. The form has Save and Cancel at its end.
* The fields are those of the Interactivity section of the magic item form,
  built one time: "Uses", "Unit name", "Recharges" (Short rest, Long
  rest, Dawn, Turn, None, Other), "When the uses come back" (for Other),
  "Regains" (All, A number, A roll), "Roll", "Consumable", and "Options"
  with "Cost", "Spend…" and "Own uses" for each option, and "+ Add
  option". See
  [Homebrew forms § The Uses section of the magic item form](homebrew-forms.md#the-uses-section-of-the-magic-item-form).
* Save writes the uses into the facts of the item. The toast says
  "Staff of Fire: the interactivity is set by hand."
* "Back to the SRD interactivity" removes the uses by hand. The toast
  says "Staff of Fire: back to the SRD interactivity." with Undo (page rules, a removal).
* The builder has the form too. It has no control that spends a use.

Scenarios:

* **When** the user sets the Staff of Fire to 12 charges and saves,
  **then** the count shows 12 and the toast says "Staff of Fire: the
  interactivity is set by hand."
* **When** the user clicks "Back to the SRD interactivity", **then** the count
  shows 10 and the toast has an Undo button.
* **Given** a Lantern with no uses, **when** the user clicks "Add interactivity",
  **then** the form opens with empty fields.

## Remove an item

The rule is [Page rules § A removal](page-rules.md#a-removal).

* An item with no text of the user goes at once. The toast says "Shrine
  water removed." with Undo.
* An item with Notes or uses by hand asks first. The dialog title is
  "Remove Shrine water?", the list starts "These go with the item:" and
  names "The notes" and "The interactivity that you set by hand". Cancel is the
  solid button with the focus.
* The facts of the item go with it, and Undo brings them back. The spent
  count stays in the record.

Scenarios:

* **Given** "Shrine water" with no notes, **when** the user clicks
  Remove, **then** the row goes and the toast says "Shrine water
  removed." with Undo.
* **Given** "Shrine water" with notes, **when** the user clicks Remove,
  **then** the dialog "Remove Shrine water?" lists "The notes", and
  Cancel keeps the item.

## Add an item

"+ Add item" in the bar changes the list of the popup into the list to
add from.

* The list starts with the row "A custom item" and four type rows with
  their counts from the data, for example "Weapons 40", "Armor 14",
  "Magic items 331" and "Gear 162". The owner's note: the list has more
  than 1,000 items, and the scroll area must not show all of them at
  once.
* A click on a type row shows the items of that type. The link "All
  types" goes back.
* The search field "Search all items" searches the items of all types,
  from the start view and from a type.
* A row has the name, and "have 2" when the character has the item.
  A click on a row shows the item in the panel, with "In the inventory:
  2" and the button "Add to the inventory". The plus at the end of a row
  adds the item with no read.
* The bar shows a solid "Done" and the count of this visit: "2 items added" (ORC-573).[^orc-573]
  Done goes back to the list of the character.
* After an add, the popup stays in the list to add from. The toast says
  "Rope, hempen added." For an item that the character has,
  the add takes 1 more: "Dagger added. The character has 3." A new item
  is not equipped.
* A search shows at most 50 item rows. When it finds more, the line "Type
  more to see more items." is after the rows.
* **Magic items** have one row for each name, not for each engine option.
  A name with more than one option ("Weapon, +1") has no plus. Its row
  shows the count of base items: "15 base items". Its panel has the
  field "Base item". "Add to the inventory" stores the engine option of
  that base item.
* The homebrew magic items that are on are rows of Magic items, with the
  tag "Homebrew". A homebrew item with the key of an SRD item has no row
  of its own: the row is the SRD item, which the character gets
  ([The source of the uses](#the-source-of-the-uses)).
* The engine items outside SRD 5.1 are rows of their type, with no link
  in their panel.
* **A typed name.** When the search has text, the first row is the text
  as a custom item: "shrine water" as a custom item. Its plus adds a
  custom item of the type Gear at once. A click on the row opens the
  form "Custom item" with Name and Type. The toast of the add has the
  button "Open", which opens the new item in the panel.
* **The row "A custom item"** opens the same form with an empty name.

Scenarios:

* **When** the user opens the list to add from, **then** it shows "A
  custom item" and four type rows, and no item row.
* **When** the user types "rope" in "Search all items", **then** the list
  shows the rope of Gear and the row "rope" as a custom item.
* **Given** "Weapon, +1" in the panel with the base item Club, **when**
  the user clicks "Add to the inventory", **then** the character has the
  engine option of "Weapon, +1" whose base item is the Club.
* **When** the user clicks the plus of "shrine water" as a custom item,
  **then** a custom item "shrine water" of the type Gear is in Gear with
  the quantity 1.

## A left out item

An item whose content is off or deleted, for example a homebrew magic
item of a pack that the user turned off, is a left out item.

* It stays in Magic items with a muted name and the tag "Left out".
* Its panel has the note "The homebrew item of this entry is off or
  deleted. The character keeps the quantity and the notes.", the
  quantity, the notes and Remove.
* It has no equip control, no uses and no link. Its facts stay in the
  record.

Scenarios:

* **Given** a homebrew Wand of Embers on a character, **when** the user
  turns off its item in My Content, **then** the popup shows the wand in
  Magic items with the tag "Left out", and its panel shows the note.

## The coin popup

The Gold box of the popup and of the sheet opens it.

* One row for each coin, one below the other (the owner's note): cp,
  sp, ep, gp and pp.
* Each row has one field. It takes a new count, or +n or −n to add or
  take away. The hint below the rows says "Type a new count. A number
  with + or - adds or takes away: +15, -3."
* Enter or a click out saves the row.
* A text that is not a count or an amount does not save, and the toast
  says "Type a new count, or + or - and an amount." A count below 0 does
  not apply ([Coins](#coins)).
* On a phone, each field is 40px high.

Scenarios:

* **Given** 230 gp, **when** the user types "-500" in the gp field,
  **then** the count stays 230 and the toast says "Not enough gold: 230
  gp, less than 500. The count did not change."
* **Given** 230 gp, **when** the user types "+15", **then** the count is
  245 and the Gold box shows the new worth.

## The weight popup

The Weight box of the popup and the weight line of the box open it.

* It shows "Items", "Coins", "Total", "Carrying capacity" with its
  reason ("Strength 9 × 15 lb."), and the mark.
* With Variant encumbrance on, it also lists the three steps with their
  limits, for example "Encumbered, more than 45 lb."
* It has no control. The size and the switch are in the builder.
* For a size factor other than 1, the reason names it: "Strength 9 × 15
  lb. × 2 (Large)".

Scenarios:

* **Given** Strength 9, a Medium size and 108.5 lb., **when** the weight
  popup opens, **then** Carrying capacity is "135 lb." with "Strength 9
  × 15 lb.", and the popup shows no mark.
* **Given** Variant encumbrance on and Strength 9, **when** the weight
  popup opens, **then** it lists "Encumbered, more than 45 lb." and the
  two other steps.

## A failed save

A change in the popup saves by the rule of the Spells panel. When a save
fails, the popup shows the note of the Spells panel above the panel,
with "Try again". The change stays on the screen while the popup is
open. See
[Spells panel § How a sheet change saves](spells-panel.md#how-a-sheet-change-saves).

# The item view

One part draws the view of an item.[^orc-526] The Compendium entry and
the panel use it. The text of an item loads when the entry or the panel
opens.

| Item type | The view, from the top |
|---|---|
| Weapon | The line, for example "Martial melee weapon". The facts Damage ("1d8 slashing"), Properties ("Versatile (1d10)", "Thrown (range 20/60)"), Weight and Cost. Then the part "Properties": the name and the SRD text of each property of the weapon, and the special text of the Lance and the Net. |
| Armor | The line, for example "Medium armor" or "Shield". The facts Armor Class ("14 + Dex modifier (max 2)"), Strength, Stealth, Weight and Cost. Then the SRD sentence of the armor. |
| Gear | The category as the line. The facts Weight and Cost. Then the SRD text. A pack lists its contents as links to the gear entries. |
| Magic item | The SRD line, for example "Wondrous item, rare (requires attunement by a spellcaster)". The fact "Base items" when the name has more than one option. The facts Weight and Cost when the data has them. Then the text from the engine. A homebrew item shows the facts that [Compendium § The item types](compendium.md#the-item-types) gives. That section also has the rule for the commas in "Base items". The Inventory also shows the weight of the base item of a homebrew weapon or armor, and the Compendium entry does not. |
| Treasure | The name and the quantity. A gem has its Notes. |

* The facts are in a grid of two columns, as the facts of a spell. A
  fact that holds a list (Contents, Base items) has a row of its own.
* A fact that an item does not have gets no line.
* The cost shows in each place where the data has it. The app keeps no
  table of costs.
* The text of gear, armor and weapon properties is in `srd51.json`, by
  the rules of
  [Compendium § The SRD text in the app](compendium.md#the-srd-text-in-the-app).
* The panel adds the parts of the character: the quantity, Equip or
  Attune, the uses, the notes, Remove and the link.

# The Items tab

The Features & traits box gets an app tab "Items", and its All tab gets
the section "Items" (ORC-529). The home of their rules is the
[Features and traits spec](features-and-traits.md#the-app-tabs): the
place of the tab, its rows, and the section of the All tab. This document
gives the uses of an item that the tab shows
([The count](#the-count), [Consumable](#consumable)) and the entries of
an item, below.

While the character is in a form, the row of a merged item is muted and
has the tag "Merged". Its uses still work
([Wild Shape § Merged items](wild-shape.md#merged-items)).

## The entries of an item

The engine gives 48 entries for 45 magic items. An entry shows only
while its item is equipped.[^orc-527]

* **An item with a count has no entry.** The 2014 engine leaves out the 15
  entries that `replacesEngineFeatures` names: those of the
  10 Dragon Scale Mails, the Cape of the Mountebank, the Circlet of
  Blasting, the Cloak of Arachnida, the Cloak of the Bat and the Eyes of
  Charming. The item shows its one count. ORC-527 counts 21 in all, with
  the six items outside SRD 5.1 ([The item data](#the-item-data)).
* **Two entries stay as text with no count:** the reaction of the Staff
  of the Magi and the bonus action of the Boots of Speed. Their engine
  count is not a count of the item, so the app shows no circles for
  them. A count of 10 with the unit name "minute" for the Boots of Speed
  is later work.
* **The 25 entries with no count** move from the Other tab to the Items
  tab. Their Feature source has the kind Item, and its key is the
  identity of the item
  ([Features and traits § The Feature source](features-and-traits.md#the-feature-source)).

# Rests and Dawn

The rest dialogs and the Dawn dialog give the uses of an item back as
they do for a feature ([Sheet interactivity § Rests](sheet-interactivity.md#rests)).

* An item with spent uses has one row, with its name, after the rows of
  the resources and of the features. An option with its own uses has its
  own row, named "Staff of the Magi: Spell Absorption".
* An item with the recharge Other, each turn or none has no row.
* The Rest menu has Dawn when an item has Dawn uses. The long rest
  checkbox "Dawn came during the rest" shows when an item has Dawn uses.
* **A roll at dawn.** The Dawn list shows the roll beside the number
  field of the item: "1d6 + 4". The field starts at the smaller of the
  spent count and the highest result of the roll. The field stops at the
  spent count.
* **A roll at a short rest or a long rest** has no field. The rest gives
  back the highest result of the roll, and the user corrects the count by
  hand. No SRD item has such a roll. Uses set by hand, a custom item and a
  homebrew magic item can have it.
* A rest reads the items that the character has now. A removed item
  does not change.

Scenarios:

* **Given** a Staff of Fire with 7 charges spent, **when** the Dawn
  dialog opens, **then** its row shows "1d6 + 4" and the field starts at
  7.
* **Given** a Wand of Web with 2 charges spent, **when** the user
  finishes a long rest with "Dawn came during the rest" on, **then** the
  wand row is in the Dawn list.

# The Compendium pages

The Compendium gets four types for items: Weapons, Armor, Gear and Magic
items (ORC-526).[^orc-526] The home of their rules is the
[Compendium spec](compendium.md#the-item-types). The entry of an item
shows [the item view](#the-item-view), the same part as the item panel.

# The magic item form

The magic item form gets an Interactivity section as its last section, and magic
items get the page "Review abilities: Magic items" (ORC-532).[^orc-532]
The home of their rules is the
[Homebrew forms spec](homebrew-forms.md#the-uses-section-of-the-magic-item-form).
The section has the fields of [the uses form](#the-uses-form), built
one time, and writes the record keys of [The record](#the-record).

# The Equipment step of the builder

The Equipment step keeps the starting equipment picks and shows the
Inventory part below them: the popup with no dialog (ORC-533).[^orc-533]
The home of its rules, and of the size for the capacity on the race
step, is the
[Character builder spec](character-builder.md#the-inventory-part).

# The record

Each value is a fact of the character: it is in the character record,
and it goes with an export (page rules, where a value is kept).

The values are in the entity, in `values`, and the spent counts are in
the play state. Both are plain JSON. The full record is in
[2014 engine § The stored form of a character](2014-engine.md#the-stored-form-of-a-character).

| Value | Holds |
|---|---|
| `values.itemFacts` | A map from the identity of an item to the facts that the user added |
| `values.carryingSizeOverride` | The size for the capacity, one of `tiny`, `small`, `medium`, `large`, `huge` and `gargantuan`. None: the size of the race. |
| `values.variantEncumbrance` | `true` when the switch is on. None: off. |
| `values.customItems` | The custom items, each with its `id`, its `type` (`gear` or `treasure`), its name and its quantity |
| `values.wornArmor`, `values.wieldedShield` | The worn pair |
| `values.attunedItems` | The attuned magic items |
| `spent` of the play state | The spent count of an item (`item/<identity>`) and of the own uses of an option (`item/<identity>/<option key>`), with the other spent uses |

The facts of one item:

```ts
type ItemFacts = {
  notes?: string;        // each item
  uses?: ItemUses;       // by hand; takes the place of the uses of the source
  consumable?: boolean;  // by hand
  weight?: number;       // lb of one item; a custom item only
  cost?: number;         // gp; a custom item only
  picked?: { quantity?: number; equipped?: boolean; removed?: true }; // an item from a starting equipment pick
};
```

* **Why one value by identity**, and not keys in the value of an item:
  an item from a pick has no stored value.
* The engine reads and writes the values. In the app,
  `packages/app/src/items/facts.ts` gives them to the item controls.
* An item with no facts has no entry.
* **The homebrew record** of a magic item gets the keys
  `orc-alchemy.items/uses` (the uses) and `orc-alchemy.items/consumed`
  (the checkbox Consumable). The port reads the same keys, and the stored
  uses have the shape of the port. A count has its unit, its recharge and
  what comes back: "use", "none" and "all" when the user leaves them empty.
  A cost that the player chooses is "chosen", or the range that the record
  has. A save keeps the keys of the stored uses that the app does not know.
* **The old app and the export.** The old app cannot read this form.
  Backward compatibility is not a priority. An export and an import keep
  each value.
* **Remove.** The facts of an item go with it. Undo brings them back.
  The spent count stays.

# The engine release

The changes came with the 2014 port (ORC-571), not with a release of
Pubdoor-clj (`@pubdoor/dmv`). The builder and the sheet have them, because they run on
the port (ORC-543).

* **Dueling**: the +2 to damage applies to each one-handed melee weapon,
  with no condition on the hands. The two-handed damage of a versatile
  weapon does not get the +2.
* The text of the feature still gives the rule. The homebrew option
  "Dual Wielding: AC +1" does not apply by itself and stays text.
* The gear item with the key `vestements` has the name "Vestments". The
  key stays, because saved characters store it.

No other build ticket needs an engine change. The data errors that the
map found in the engine (the counts of Eyes of Charming, the Staff of
the Magi and the Boots of Speed, the key `decription` of three wands,
two spellings, the text of the Cloak of Invisibility, one id for the ten
Dragon Scale Mails, the missing weights) are fixed in `srd51.json`, and
the app reads that data ([The item data](#the-item-data)). `srd51.json`
has the costs of the SRD weapons, armor and gear too.

# Keyboard and screen reader

* The popup is a dialog with a name, "Inventory". The focus goes to the
  search field when the popup opens with the list, and to the panel
  heading when it opens with an item. Esc closes it, and the focus goes
  back to the door. In a search field with text, Esc clears the text
  first.
* The list is a list of buttons, in groups with headings. Arrow keys
  move between rows. Enter shows the item in the panel.
* When a click takes its own control away, the focus stays in the popup.
  It moves only when no element has it:

  | The click | The focus goes to |
  | --- | --- |
  | Save or Cancel of the uses form, or the link back to the source | The link that opens the uses form |
  | Save or Cancel of the form of a custom item | Edit |
  | "Add to the inventory" or Cancel of the form of a new custom item | The search field "Search all items" |
  | The row of a type in the list to add from | The first row of the type |
  | "All types" | The row of that type |
  | Remove | The search field "Search items" |

* These moves do not need a lost focus. "Done" gives the focus to
  "+ Add item". Undo and the X of the toast give the focus back to the
  element that had it before. On a phone, an item that opens gives it to its heading.
  "Back to the list" gives it to the row of the item, and in the list to
  add from to the search field.
* The checkbox "Equipped" or "Attuned" has the name of the item in its
  name: "Equipped: Longsword".
* A count reads as "7 of 10 charges left". A cost button reads its text.
* The Use button reads "Use Potion of Healing".
* The plus of a row in the list to add from reads "Add Dagger".
* The mark "Over capacity" or "Over the limit" is text, not only a
  colour. The danger colour of "4 / 3" has the mark beside it.
* Each control of the box and the popup is 40px high on a phone.

# What 2024 needs

A 2024 character gets the popup, the box and the Items tab when the 2024
builder has an inventory. These parts are not in the first build:

* **Equipped.** The 2024 engine has an Armor choice, a Shield choice,
  weapons in use and an Attuned choice with the limit 3, which gates the
  effects. It has no carried flag. A magic item with no attunement
  applies its effects while it is in the Magic Items list, so 2024 needs
  a way to hold such an item with its effects off. Attune past the limit
  needs the engine to keep the effects of a fourth item.
* **The uses.** A field for uses on the 2024 magic item record, with the
  unit name, the amount, the recharge and the options. 57 of the 277
  magic items of `srd52.json` name charges, and none has a `uses` effect.
  A recovery at dawn, of a rolled number and with only a text: the 2024
  `Rest` has only the short rest and the long rest. The fact
  "consumable" on the 2024 equipment and magic item records. The Dawn
  action of the app for a 2024 character. The text rules read the 2024
  sentences only after a check of the SRD 5.2.1 wording.
* **The custom item.** The Equipment selection of the 2024 engine holds
  only references to records. A custom item needs a record of the
  character or a value of the app, and an entry in `built.inventory`.
  The identity of a 2024 item is the reference of its record, with the
  selection when one record can be in two selections.
* **The facts value** does not depend on the engine. It works for a 2024
  character with those identities.
* **The item view.** A 2024 equipment record has a description, a cost in
  gp and a weight in lb. A 2024 magic item record has a description and
  no cost or weight. The item view needs a reader for these records, and
  no text files in the app.
* **Weight and coins.** The same coin weight and capacity table (SRD
  5.2.1, "Carrying Capacity"). SRD 5.2.1 has no variant rule, so the
  switch "Variant encumbrance" does not show for a 2024 character. The
  trait Powerful Build of the Goliath starts the size for the capacity
  one step larger. A 2024 character has only gold today: the other four
  coins need a place.
* **The engine entries.** The 2024 engine gives no entry for an item, so
  nothing is replaced.

# Changes to other specs

The changes to these specs are in the same pull request as this
document:

**[Features and traits spec](features-and-traits.md)**

* § The app tabs: the tab Items, after Feats, before Other.
* § The All tab: a sixth section "Items", after Resources.
* § The Feature source: the kind Item, for an entry that a magic item
  gives. The line "A feature of a magic item has the
  kind Other" goes.
* § The status toast: the toast of a cost button of an item has the name
  of the item first, and the unit "charge".

**[Sheet interactivity spec](sheet-interactivity.md)**

* § AC pick, now § The Show AC for menu: a pick in the menu equips that
  pair. The app writes `wornArmor` and `wieldedShield` from the sheet.
  The separate pick of an AC goes, and a stored `acPick`
  reads as the worn pair.
* § Rests, § Long rest and § Dawn: the uses of an item come back, with
  their rows.
* § Out of scope: "The full equipment on the sheet" and "a change of the
  worn armor from the sheet" leave the list.

**[Compendium spec](compendium.md)**

* § Scope: the four item types. The first page has nine cards.
* § The lists of the types, § The parts of each type and § The pages and
  their addresses: the item lists, the item entries and their
  addresses.
* § The SRD text in the app: the files of gear, armor and weapon
  properties, and the four type words of a marked link.
* § Out of scope: the entries for magic items, weapons, armor and
  equipment leave the list.

**[Homebrew forms spec](homebrew-forms.md)**

* § Magic item: the Interactivity section.
* A new section: the Interactivity section of the magic item form.
* A new section: the page "Review abilities: Magic items".

**[Character builder spec](character-builder.md)**

* § The Spells and Equipment steps, § The starting equipment and § The
  inventory lists: the Inventory part replaces the tables.
* § The Background and Race steps: the size for the capacity.

**`GLOSSARY.md`:** the new terms. **Uses**, **Option**, **Tab item**,
**App tab**, **Section** and **Feature source** change. **AC pick**
goes, and [Page rules](page-rules.md#where-a-value-is-kept) gets a
different example.

The build tickets of the box and of Equip changed this spec with the
code:

* **[Theme spec](theme.md)**, § Use bubble: the limit of 4 circles for a
  count in a line of the box, beside the rule of 8 circles of the
  Features list, and the Use button. § Left column, the item Equipment:
  the group Equipped and the footer of the box. The note "(equipped)",
  the sentence on the AC pick and the sentence "Each carried weapon has a
  row in Attacks" are gone. [Equipped](#equipped) gives the rule for the
  weapons in Attacks.

This spec changes with the code of the port:

* **[2014 engine spec](2014-engine.md):** the port takes the decisions of
  this map that its spec does not have. A ticket of the 2014 port lists
  them: no weapon hands, attune past the limit with the effects on, the
  stored flag of an attuned item, the six engine items outside SRD 5.1,
  and the record keys of this document.

# Build order

The build tickets are in the milestone Build of the Linear project
"Items panel redesign". The slices are for the `project-workflow` skill.
Linear holds the blockers. When Linear and this list disagree about the
order, Linear wins.

1. **The data.** The items module with the identity, the facts value and
   the equipped rules. The item data from `srd51.json` and the uses of an
   item (after the port ticket ORC-539). The SRD costs in
   `srd51.json`. Dueling comes with the port (ORC-571).
2. **The popup to read.** The item view with the SRD text of gear, armor
   and weapon properties. The popup with its frame, list, item panel and
   header boxes.
3. **The changes.** Equip and Attune with the Armor Class menu. The
   quantity, the notes and the removal. Add an item and the custom item
   form.
4. **The uses on the sheet.** The uses in the item panel and the uses
   form. The Equipment box.
5. **The uses in play.** The Items tab with the entries of an item. The
   rests and Dawn.
6. **Weight and coins, and the builder.** The weight line, the popups and
   the coin counts. The Equipment step with the Inventory part, the size
   and the switch.
7. **The Compendium.** Weapons, Armor and Gear. Magic items with the
   homebrew entries.
8. **The homebrew forms.** The Interactivity section of the magic item form. The
   suggestions and the page "Review abilities: Magic items".
9. **The last pass.** The phone layout, the keyboard, an end-to-end pass
   and the docs.

# Choices that no round asked

The PR of this document lists these choices for the owner. Each is the
smallest choice that agrees with the written rules.

1. The item data comes from `srd51.json` of the port, not from a data
   file of the app. The owner chose this on the decision card of ORC-534
   (2026-12-21).
2. Ammunition is Gear, with no equip control.
3. The id of a custom item is 8 letters and digits, in the `id` of its
   element.
4. The record keys `carryingSizeOverride` and `variantEncumbrance`.
5. The option key of a spent count is the name of the option as a key,
   as the port does.
6. The facts of a custom item also hold its weight and its cost.
7. The Notes field saves when it loses focus.
8. The refusal of a coin names the coin: copper, silver, electrum, gold,
   platinum.
9. The reason line of the capacity names a size factor other than 1:
   "Strength 9 × 15 lb. × 2 (Large)".
10. In two columns, the group Equipped is at the top of the first column.
11. An option with its own uses has its own row in a rest dialog.
12. The six engine items outside SRD 5.1 keep their engine entry with its
    count until the cutover.
13. The keyboard and screen reader rules.
14. The theme changes go with the build tickets of the box and of Equip,
    not with this document.
15. When a starting pick changes, the notes of its item stay in the
    record and come back with the item. The other changes go.
16. A wrong text in the quantity field or in a coin field is a toast,
    by the page rule "A text that comes and goes".
17. The owner wrote the two new builder texts (2026-12-21): "Size you
    count as for carrying capacity" and "These changes will be lost:".

# Out of scope

* A build for 2024 characters (the rule for editions).
* A price that changes the coins when the user adds or removes an item.
* A roll of dice for the charges that come back. The Dawn dialog asks for
  the number, as today.
* A move of an item from one character to a different character.
* Groups that the user makes, and containers that hold items.
* Compendium entries for monsters. They stay with
  [Compendium: entries for monsters](https://linear.app/orc-alchemy/issue/ORC-87).
* The cases of [What stays text](#what-stays-text).
* The word "uses" in the texts that the user reads outside this project
  ([ORC-547](https://linear.app/orc-alchemy/issue/ORC-547)).
* Backward compatibility with the old app.

[^orc-519]: Map: Items panel redesign, <https://linear.app/orc-alchemy/issue/ORC-519/map-items-panel-redesign>
[^orc-523]: What "equipped" means for each kind of item, and who sets it, <https://linear.app/orc-alchemy/issue/ORC-523>
[^orc-524]: What the uses of an item hold, <https://linear.app/orc-alchemy/issue/ORC-524>
[^orc-525]: What a custom item holds, the identity of an item, and where the character keeps the facts of an item, <https://linear.app/orc-alchemy/issue/ORC-525>
[^orc-526]: What the item panel and the Compendium pages show for each kind of item, <https://linear.app/orc-alchemy/issue/ORC-526>
[^orc-527]: Where the uses of an SRD magic item come from, <https://linear.app/orc-alchemy/issue/ORC-527>
[^orc-528]: The rules of coins, weight and carrying capacity on the sheet, <https://linear.app/orc-alchemy/issue/ORC-528>
[^orc-529]: Prototype the Equipment box and the Items tab, <https://linear.app/orc-alchemy/issue/ORC-529>
[^orc-530]: Prototype the Inventory popup, <https://linear.app/orc-alchemy/issue/ORC-530>
[^orc-531]: Prototype the changes to an item in the Inventory, <https://linear.app/orc-alchemy/issue/ORC-531>
[^orc-532]: Prototype the Uses section of the magic item form, <https://linear.app/orc-alchemy/issue/ORC-532>
[^orc-547]: Review the word "uses" in the texts that the user reads, <https://linear.app/orc-alchemy/issue/ORC-547>
[^orc-573]: Make vague labels specific on each page of the site, <https://linear.app/orc-alchemy/issue/ORC-573>
[^orc-533]: The Equipment step of the builder with the Inventory part, <https://linear.app/orc-alchemy/issue/ORC-533>
