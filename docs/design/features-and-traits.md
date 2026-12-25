---
type: Reference
title: Features and traits spec
description: The settled design of the Features & traits box of the character sheet - resources with options and costs, groups of options, the tabs by Feature source, closed entries, the box that scrolls, the organization that the user makes, the record, the engine release that gives each feature its option path, what 2024 needs, and the run order of the build tickets.
tags: [design, sheet, play-state, homebrew]
status: stable
generated: { by: claude-code/agent, at: 2026-12-25T09:00:00Z }
resource: https://linear.app/orc-alchemy/issue/ORC-446/map-features-and-traits
sources:
  - id: orc-446
    resource: https://linear.app/orc-alchemy/issue/ORC-446/map-features-and-traits
    title: "Map: Features and traits (the decisions index)"
---

# Purpose

This document is the spec for the project "Character Sheet Feature and
Traits improvements" of Alchemy 5e. The build tickets in Linear build what
it describes. It collects the decisions of the map
[Map: Features and traits](https://linear.app/orc-alchemy/issue/ORC-446/map-features-and-traits).[^orc-446]
Each decision is in full in the resolution comment of its Linear ticket.
This document gives the rules that the build tickets need.

The project has three goals, in the words of the owner:

1. A use bubble cannot hold a complex class feature such as Ki or Wild
   Shape. These features get a more robust control, the **resource**.
2. The Features & traits box gets long. An ability is easier to read when
   all its options are in one **group**.
3. Each user organizes differently. Thus the user changes the order and
   makes tabs.

The look comes from the [Theme spec](theme.md). The play controls of
today are in the [Sheet interactivity spec](sheet-interactivity.md),
section "Feature uses". The forms are in the
[Homebrew forms spec](homebrew-forms.md). Each change on the sheet saves
by the rule
[How a sheet change saves](spells-panel.md#how-a-sheet-change-saves).

When this document and a prototype disagree, this document wins. When this
document says nothing, use the prototype.

## Prototypes

Each prototype is a Design canvas with artboards that have working
controls.

| Prototype | Artifact | Use this view |
|---|---|---|
| The resource control | [Resource control on the sheet](https://claude.ai/artifact/C4PKe8U5LrDSHEfCCYp1em) | Form A in row 1, "button only" in row 2, and the artboards of rows 3 and 4 |
| The tabs, the groups, closed entries and the box | [Features tabs, groups and closed entries](https://claude.ai/artifact/9UZfyjWwiwcS7Yo1PvyguH) | Tab row A, the More menu, Group A, the stuck heading, the chevron before the name, and "Parts E" for the type mark |
| The Resource section of the forms | [Resource section of the class forms](https://claude.ai/artifact/3uAaRzH2vUwkXNe14LK43V) | The Main artboard, and the first form of each row |
| The organization | [Organize features and traits](https://claude.ai/artifact/BVJxp45E4hmckF6esXxQaf) | The first row: Main and Many |

The Artifacts need a claude.ai sign-in. The repository has no copy of
them. The names and texts of pack content in them are placeholders in
square brackets.

Do not copy these parts of the prototypes:

* No prototype shows the status toast, the rest dialogs or the phone
  layout. This document gives those rules in words.
* The resource prototype shows a placeholder for the type mark and for
  the tab row. The tabs prototype decides them.
* The tabs prototype shows a fixed number of tabs in the row. The build
  measures the width.
* The organize prototype uses HTML drag events. The app uses pointer
  events (see [A move](#a-move)).
* No prototype had a review in dark mode. Use the theme tokens.

# Terms

`GLOSSARY.md` at the repository root defines the terms of this document:
**Feature entry**, **Feature source**, **Resource**, **Cost**, **Plain
use**, **Shared count**, **Group**, **Option**, **Section**, **Feature
type**, **Tab item**, **App tab**, **User tab** and **Organization**. It
also defines **Use bubble**, **Uses**, **Interactivity**, **Play state**,
**Sheet change** and **Suggested interactivity**.

In this document, an **entry** is a feature entry. The **box** is the
Features & traits box of the sheet. A **pick** is an option that the
player picked in a selection of the builder, for example one Eldritch
Invocation. The **engine** is `@pubdoor/dmv`. The engine field
`option-path` has the word "option" in the sense of the builder: one
choice of a selection.

# Scope

* The build is for a 2014 character, which the engine builds. A 2024
  character gets only the tabs, the box and closed entries for the view.
  [What 2024 needs](#what-2024-needs) lists the rest.
* The first build has resources for the 12 SRD classes with their SRD
  subclasses, and for the classes and subclasses of a pack. A feat or a
  race cannot hold a resource or spend from one.
* The engine changes in one release. See
  [The engine release](#the-engine-release).
* The builder preview and each other read-only sheet show the box with
  its tabs. Their controls change nothing in the record. The box there
  has no footer.

# General rules

These rules of the owner apply to each part of this document. The
[Page rules](page-rules.md) give the rules that each page shares
(ORC-515).

* **No layout shift.** A change to the play state moves nothing. The rule
  is in the
  [Sheet interactivity spec](sheet-interactivity.md#no-layout-shift). A
  count keeps the width of its maximum. A cost button keeps its place
  when it is disabled. A popup is on top of the list.
* **A text that comes and goes is a toast.** It shows in
  [the status toast](sheet-interactivity.md#the-status-toast) of the
  sheet. The one exception is the status line of the Organize mode, which
  is a fixed part of the box in that mode.
* **No caption that repeats what the sheet shows.**
* **In play, a click never moves an entry.** A change of the order needs
  the Organize mode.
* The sheet reads no text. It does not read a cost from a sentence, and
  it does not put an entry in a group because of a prefix in its name.

# The feature on the sheet

Today the sheet knows only the name, the text and the uses of a feature.
The name is its identity. This project gives each feature a Feature
source, an id, a level, a type and a group.[^orc-449] [^orc-459]

One shape, `SheetFeature` in `packages/app/src/engine/sheet.ts`, holds
them. The 2014 mapping and the 2024 mapping fill the same fields.

| Field | Content |
|---|---|
| `id` | The identity of the feature. See [The id of a feature](#the-id-of-a-feature). |
| `source` | The Feature source: a kind, and a key for a class or a feat. |
| `level` | The level of the class that gives the feature, or none. |
| `type` | Action, bonus action, reaction, or none. |
| `group` | The resource or the selection of the feature, or none. See [Groups](#groups). |
| `cost` | What the feature spends, when it is an option with a cost. |
| `facts` | The values of the feature for this character, or none. See [The facts of a feature](#the-facts-of-a-feature). |

## The text of a feature

The text of an SRD feature is the full text of the SRD, as Markdown from
the 2014 engine (ORC-543). The sheet shows it as the Compendium does, with
paragraphs, headings, lists and tables.

* A mark of a link to another record, such as a spell, shows as plain
  text. The sheet has no links in a feature text.
* A text of more than 460 characters is cut at the last space before 380
  characters and ends with "…". The headings and the cells of a table
  count too. The button "Show all" under it opens the rest, and "Show
  less" cuts it again. The accessible name has the feature: "Show all of
  Rage". The Summary of a level up uses the same part
  ([New features](level-up.md#new-features)).
* A text with no Markdown and no blank line, as most homebrew has, shows
  as it was written, with its line breaks. It gets a capital first letter
  and a full stop at the end. The preview of a homebrew form shows the
  same text.
* The text does not change with the level. The numbers of the character
  are in the facts.

Scenarios:

* **Given** a level 3 barbarian, **when** the sheet opens, **then** Rage
  shows its list as a list, and no "#", "|", "**" or "[[" shows.
* **Given** a feature text of 900 characters, **when** the user clicks
  "Show all", **then** the full text shows and the button says "Show
  less".
* **Given** a homebrew feature with the text "a pool of healing",
  **when** the sheet opens, **then** its text is "A pool of healing."
* **Given** a homebrew text with the word "long_name" and a line break,
  **when** the sheet opens, **then** the underscore shows and the line
  break stays.

## The facts of a feature

A feature whose rules give a number for this character shows it as a
fact: a label with its value, on one line under the text, as the facts of
a resource (ORC-543). Sneak Attack shows "Extra damage 6d6", and Turn
Undead shows "Save DC 15".

* The facts come from the engine
  ([2014 engine § The facts of a feature](2014-engine.md#the-facts-of-a-feature)).
  The app computes none.
* An entry, an option and a use bubble show their facts. When they are
  closed, they hide them.
* A feature that depends on a pick names the pick as a fact: the
  favored enemies and the favored terrains of a ranger, and the land of a
  Circle of the Land druid.
* A homebrew feature has no facts.

Scenarios:

* **Given** a level 11 rogue, **when** the sheet opens, **then** Sneak
  Attack has the fact "Extra damage" with "6d6".
* **Given** a level 5 fighter, **when** the user closes Extra Attack,
  **then** its text and the fact "Attacks" do not show.

## The entries left out

The sheet leaves out a feature that only announces a choice or a rule
that shows in another place (ORC-543):

* Ability Score Improvement, Additional Fighting Style and Expertise;
* the feature that names the choice of the subclass, such as Martial
  Archetype;
* Spellcasting and Pact Magic, when the class has its entry in the box
  Spellcasting;
* the heading of a choice, such as Fighting Style, when the group of its
  picks shows on the sheet.

A feature with uses or a cost always shows.

Scenarios:

* **Given** a level 4 Champion, **when** the sheet opens, **then** Features
  & traits has no "Ability Score Improvement" and no "Martial Archetype".
* **Given** a level 1 wizard, **when** the sheet opens, **then** Features &
  traits has no "Spellcasting".

## The option path

The engine writes the path of the option that gave a feature, in the
field `option-path` of each feature of the four lists (`traits`,
`actions`, `bonus-actions`, `reactions`).[^orc-461] The path is a list of
keys.

| Feature | Path |
|---|---|
| A class feature on the class | `class, fighter` |
| A class feature of a level | `class, fighter, levels, level-2` |
| A subclass feature | `class, wizard, levels, level-2, arcane-tradition, school-of-evocation` |
| A pick | `class, warlock, eldritch-invocations, agonizing-blast` |
| A pick below a level | `class, warlock, levels, level-3, pact-boon, pact-of-the-tome` |
| A pick below a subclass | `class, ranger, levels, level-3, ranger-archetype, hunter, hunters-prey, colossus-slayer` |
| A race feature, a subrace feature | `race, elf` and `race, elf, subrace, dark-elf-drow-` |
| A background feature | `background, acolyte` |
| A feat | `feats, keen-mind` |
| A magic item | `other-magic-items, alchemy-jug` |

A pack and the custom content of one character give paths of the same
forms. One module of the app reads the path. No other code reads it.

## The Feature source

The first key of the path gives the kind of the Feature source.

| First key | Kind | Key of the source |
|---|---|---|
| `class` | Class | The second key of the path, the class key |
| `race` | Race | None |
| `background` | Background | None |
| `feats` | Feat | The second key of the path, the feat key |
| `magic-weapons`, `magic-armor` or `other-magic-items` | Item | The identity of the item: the list and the key of the path, for example `other-magic-items/boots-of-levitation` |
| Each other key, or no path | Other | None |

* A subclass feature has the kind Class and the key of its class. The
  subclass key is equal to the subclass of that class in `built`. The
  source keeps it as a second value, which no id uses.
* A subrace feature has the kind Race.
* A feat has the kind Feat, also when a class level or a race gave the
  pick, and when it is a custom feat.
* A feature of a magic item has the kind Item. Its entry is in the
  Items tab
  ([Inventory § The entries of an item](inventory.md#the-entries-of-an-item)).
* The new Breath Weapon action of the engine release has the kind Race.

## The id of a feature

The 2014 engine gives the id, from the keys of the records (ORC-543). The
last part is the key of the feature.

| Kind | Id | Example |
|---|---|---|
| Class | `class/<class key>/<key>` | `class/cleric/channel-divinity` |
| Invocation | `class/warlock/invocation/<key>` | `class/warlock/invocation/agonizing-blast` |
| Subclass | `subclass/<class key>/<subclass key>/<key>` | `subclass/wizard/school-of-evocation/empowered-evocation` |
| Feat | `feat/<feat key>/<key>` | `feat/grappler/pin` |
| Race | `race/<race key>/<key>` | `race/tiefling/hellish-resistance` |
| Subrace | `subrace/<race key>/<subrace key>/<key>` | `subrace/dwarf/hill-dwarf/dwarven-toughness` |
| Background | `background/<background key>/<key>` | `background/acolyte/shelter-of-the-faithful` |

* A record from before the cutover has the older ids, made of the full
  name: `class/cleric/Channel Divinity`, `race/Darkvision`,
  `other/Alchemy Jug`. The app reads such an id as the id of the engine
  (`featureIdOf`), in the closed entries and in the organization. The
  next write stores the new id. An older id that maps to nothing stays as
  it is.
* Two features of one character with the same id share their state: the
  spent count, the closed state and the place.
* A pack feature that gets a new name is a new feature. It loses its
  state.
* The record keeps an id that no feature has now. A level down and up
  brings the feature back with its state.

A resource and a pick group are not features, and they have ids of their
own. See [Groups](#groups).

## The level of a feature

The order of a class tab needs the level of each class feature. The app
takes the first of these that gives a value.[^orc-461]

1. The `level` field of the feature. A pack feature always has it.
2. For a pick, the level of its selection in the SRD data of the app
   (see [The SRD resources](#the-srd-resources)).
3. The level in the path. It is the `level-N` key nearest to the end.
4. Level 1, when the feature is on the class option (`class, <key>`).

A feature of a different kind, and a pick of a pack selection that is on
the class option, have no level.

* Rule 3 gives a wrong level for 8 SRD subclass features, because the
  path has the level of the subclass pick. The engine release adds a
  `level` to them: Channel Divinity: Preserve Life, Nature's Ward,
  Survivor, Aura of Devotion, Holy Nimbus, Elemental Affinity, Dragon
  Wings and Draconic Presence.
* The SRD data of the app holds the level of these selections: Fighting
  Style (fighter 1, paladin 2, ranger 2), Metamagic (3), Eldritch
  Invocations (2), Defensive Tactics (7), Multiattack (11) and Superior
  Hunter's Defense (15).

## The 2024 mapping

The 2024 engine gives a key, a source and a level for each feature. The
mapping in `sheet-2024.ts` fills `id`, `source`, `level` and `type` from
them, in the same build ticket as the 2014 mapping. The id is the kind
prefix of the 2014 table and the key part of the feature key. The key
part is the key without the pack and without the key of the record that
gives the feature. Thus the key
`srd52:barbarian/improved-brutal-strike-13` gives the id
`class/barbarian/improved-brutal-strike-13`. An Eldritch Invocation has
the invocation as its source. The mapping gives it the kind Class with
the key `warlock`, as the 2014 mapping does, and no level. It leaves
`group` and `cost` empty. A 2024 character thus gets the app tabs, with
the name "Species" for the Race tab, and no group and no resource.

# Resources

A resource is a count, and the options that spend from it. It is its own
tab item on the sheet. A feature with only an amount and one recharge is
a plain use. It keeps its use bubble with no change. Lay on Hands and
each other count with no options stay a plain use.[^orc-450]

## The parts of a resource

| Part | Rule |
|---|---|
| Key | Unique in its class, for example `ki` in the class `monk`. The key does not change when the name changes. |
| Name and text | A pack resource has its own. An SRD resource takes them from the engine feature that it replaces. |
| Unit name | The name of one unit and of more than one: "ki point" and "ki points". With no unit name, the unit is "use" and "uses". |
| Level | The class level that gives the resource. |
| Amount | A number, an ability modifier, a level times a number, the proficiency bonus times a number, or a table by level. A value of the table is a number or Unlimited. |
| Rest rules | A list. A rule names a rest (short rest, long rest or dawn) and gives back all or a number. A rule can start at a level. A resource with no rule does not recharge. |
| Die | A die size, with a larger die from given levels. Optional. |
| Facts by level | A list of facts. A fact has a label and a short value for each level step, for example "Max CR" with "1/4", "1/2" and "1". Optional. |
| Options | The features and the picks that the resource lists. A resource with no option is permitted. |

One function of the app computes the amount, the die and the facts of a
resource. Its inputs are the class level, the ability modifiers and the
proficiency bonus of the built character. The level is the level of the
class of the resource. The engine does no work for a resource.

## An option and its cost

An option is a feature of the class or of a subclass, or a pick, that a
resource lists.

* The cost of an option is optional. An option with no cost changes the
  ability and spends nothing. Examples: Perfect Self below Ki, Destroy
  Undead below Channel Divinity.
* A cost is one of these: a fixed number, a number that the player
  chooses, or a spell slot.
* An option has one cost.
* A slot cost belongs to no resource. A feature with a slot cost is a
  plain entry with a button. Divine Smite and Primeval Awareness have a
  slot cost. A slot cost takes each slot level. A lowest level stays in
  the text.
* A feature can have uses of its own and a cost. The app makes no rule
  between the two.
* A pack subclass can spend from a resource of its class, also when the
  class is an SRD class.
* Flexible Casting is an option of Sorcery Points with a cost that the
  player chooses. Its cost button spends the points. It has no control
  for a spell slot. The user changes the spell slot by hand.

## The SRD resources

The app holds the resource data of the SRD classes in one data file,
`packages/app/src/resources/srd-resources.json`.[^orc-452] The file has
one record for each resource, in the shape of
[The parts of a resource](#the-parts-of-a-resource). A record also names
the engine feature that it replaces, by its Feature source and its engine
name. It names each option in the same way. A record uses the spelling of
the engine.

| Resource | Amount, rest rules, die and facts | Options with a cost | Options with no cost |
|---|---|---|---|
| Rage (barbarian) | Uses by level, Unlimited at 20. Long rest. Fact: the damage bonus. | None | Frenzy, Mindless Rage, Persistent Rage, Relentless Rage |
| Bardic Inspiration (bard) | Charisma modifier, 1 at the minimum. Long rest, and short rest from level 5. Die d6 to d12. | Cutting Words 1, Peerless Skill 1 | Font of Inspiration, Superior Inspiration |
| Channel Divinity (cleric) | 1, 2, 3 uses at levels 2, 6, 18. Short rest. Shared count. | Turn Undead 1, Preserve Life 1 | Destroy Undead |
| Channel Divinity (paladin) | 1 use. Short rest. Shared count. | Sacred Weapon 1, Turn the Unholy 1 | None |
| Wild Shape (druid) | 2 uses, Unlimited at 20. Short rest. Facts: the maximum CR, the speed limit, the duration. | None in the SRD | Archdruid, Beast Spells |
| Ki (monk) | Points equal to the monk level. Short rest. | Flurry of Blows 1, Patient Defense 1, Step of the Wind 1, Deflect Missiles 1, Stunning Strike 1, Diamond Soul 1, Quivering Palm 3, Empty Body: Invisibility 4, Empty Body: Astral Projection 8 | Perfect Self |
| Sorcery Points (sorcerer) | Points equal to the sorcerer level. Long rest, and short rest (4) from level 20. | The Metamagic picks with their costs (Twinned Spell: the player chooses), Elemental Affinity 1, Draconic Presence 5, Flexible Casting (the player chooses) | None |

* The file also lists the two features with a slot cost, and the levels
  of the selections of
  [The level of a feature](#the-level-of-a-feature).
* A record can list all the picks of one selection as its options, with
  a cost for each pick. The Sorcery Points record lists Metamagic so.
* **An SRD resource shows when the built character has the engine
  feature that the record names.** The resource takes the place of that
  feature. The feature does not show as an entry.
* Sorcerous Restoration is only the second rest rule of Sorcery Points.
  The engine has no entry for it, and the project adds none.
* Each other feature with a count keeps its use bubble. Mystic Arcanum
  has no count of its own: each arcanum has its use on the spell
  (ORC-542). Signature Spells, Divine Intervention, Relentless Rage and Overchannel
  do not change.

**The shared count.** The Channel Divinity records of the cleric and of
the paladin name one shared count by its key, `channel-divinity`. A
character with the two classes has one count. Its amount is the larger of the two amounts. Each class shows
its own group with its own options, and a use in one group shows in the
other. Only the SRD data can name a shared count. The forms have no field
for it.

**The test.** A test builds each SRD class at each level from 1 to 20,
as `srd-classes.test.ts` does for the Compendium. It fails when a record
names a feature that the engine does not give at that level. It also
fails when a count differs from the SRD value that the test file holds.

## A resource in a pack

A pack stores a resource in the class or the subclass that gives it,
under keys of this app. The keys are in the namespace
`orc-alchemy.content`. The engine and the old Dungeon Master's Vault
ignore them, and the export stays a valid `.orcbrew` file.[^orc-452]

| Key | On | Value |
|---|---|---|
| `:orc-alchemy.content/resources` | A class or a subclass | A vector of resource records, in the shape of the SRD records without the options |
| `:orc-alchemy.content/cost` | A feature in `:traits` of a class or a subclass | `{:resource <key> :amount <n>}`, with `:choice` as the amount for a number that the player chooses and no amount for no cost. Or `{:slot true}` for a spell slot. |
| `:orc-alchemy.content/pick-costs` | A class or a subclass | A vector with one map for each selection: the selection key, the resource key, the amount for all its picks, and a vector of the picks that have a different amount |
| `:orc-alchemy.content/amount` | A feature with a plain use | The amount, when it is one of the two new amounts. See [The new amounts of a plain use](#the-new-amounts-of-a-plain-use). |

* A pack feature is an option when it has a cost that names a resource.
  The resource record of a pack lists no options.
* A resource key names a resource of the same class: one that the class
  item holds, one that a subclass of that class holds, or an SRD resource
  of that class. A pack subclass of the monk thus stores
  `{:resource :ki :amount 2}` on its feature and no resource.
* The engine gives no feature for a pack resource. The app adds the
  resource to the sheet when the character has the class or the subclass
  at the level of the resource. A record with a `:level` that is not a
  whole number of 1 or more is not valid.
* A pack resource has the type "none". Its level in the order of the
  entries is the level of its record.

**The keys inside the values.** Only the four outer keys have the
namespace. The keys inside are not qualified. A value that is not valid
is left out, and the sheet shows no error.[^orc-476]

| Value | Keys |
|---|---|
| Resource record | `:key` (keyword), `:name`, `:description` (the text), `:level`, `:unit` (`{:one "ki point" :many "ki points"}`, optional), `:amount` (an amount map), `:rest` (a vector of rest rules), `:die` (a vector of level steps with a die size, optional), `:facts` (a vector of `{:label "Max CR" :steps [...]}`, where each step value is a string, optional) |
| Amount map | `:kind`, one of `:number`, `:ability`, `:level`, `:proficiency` and `:table`. `:number` has `:value`. `:ability` has `:ability`, the ability key, bare or qualified: `:wis` or `:orcpub.dnd.e5.character/wis`. `:level` and `:proficiency` have `:times` (1 when it is absent). Each kind but `:table` can have `:plus` and `:min`. `:table` has `:steps`: level steps with a number or `:unlimited` as the value. |
| Level step | `{:from <level> :value <value>}`. The value of the last step whose `:from` is the level or lower applies. |
| Rest rule | `{:rest <:short, :long or :dawn> :amount <:all or n>}`, and `:from <level>` for a rule that starts at a level |
| Cost map | `{:resource <key> :amount <n>}`, `{:resource <key> :amount :choice}`, `{:resource <key>}` for no cost, or `{:slot true}` |
| Pick-costs map | `{:selection <key> :resource <key> :amount <n or :choice> :picks [{:name "Hook" :amount 2}]}`. `:picks` names a pick by the name of its option. |

An example of a class with a resource:

```clojure
{:key :tinker
 :orc-alchemy.content/resources
 [{:key :steam :name "Steam" :level 2
   :unit {:one "steam point" :many "steam points"}
   :amount {:kind :proficiency :times 2}
   :rest [{:rest :short :amount :all}]}]
 :orc-alchemy.content/pick-costs
 [{:selection :gadgets :resource :steam :amount 1}]
 :traits [{:name "Vent" :level 2
           :orc-alchemy.content/cost {:resource :steam :amount :choice}}]}
```

A test pack in the tests of the app has each key. Each key stays through
`validateForExport`, `orcbrewToEdn`, `parseOrcbrew` and a second parse of
the exported text, and a character with the subclass of the pack builds.

## The new amounts of a plain use

The engine computes the amounts of today: a number, an ability modifier,
and a level times a number. It does not change. Two amounts are new: the
proficiency bonus times a number above 1, and a table by level.

* The form writes a new amount under `:orc-alchemy.content/amount` of
  the feature. The `:frequency` of the feature keeps the unit, and it
  keeps an amount that the engine can read: the proficiency bonus, or
  for a table the first value above 0 in the order of the levels, or 1
  when the table has none. The engine gives a feature with an amount of
  0 no uses, and the app amount then cannot apply.
* The app amount of a race, subrace or background feature applies only
  when the character has that race, subrace or background item of the
  pack, by its key. A feature of the same name from another race does
  not change.
* After the build, the app computes the amount with the function that
  counts a resource. The app amount wins over the engine amount.
* A value of Unlimited shows the word "Unlimited" in the use bubble, with
  no circles and no count. An Unlimited use has no spent count, and a
  rest does not list it.
* A class feature counts the level of its class. Each other feature
  counts the character level. An app amount of 0 or less makes the
  feature a plain entry, as an engine amount does.
* A plain use keeps its one recharge. Only a resource has a list of rest
  rules.

## A resource or an option that is not there

A pack can change, and a character can lose a level. The sheet never
shows an error for these cases.

* An option whose resource the character does not have shows as a plain
  entry, with no cost button, at the place of a plain entry. This is the
  case when the resource has a higher level than the class, and when the
  cost names a key that no resource has.
* A resource shows only the options that the character has.
* A resource with no option on the character is a group with its control
  and nothing below it.
* When the user deletes a resource in a form, the form removes each cost
  that names it at Save.

## What stays text

These shapes stay in the text of the feature in the first version.

* One use for each picked spell (Signature Spells).
* A counter that goes up with no maximum (Relentless Rage, Overchannel).
* A recharge that depends on a result (Divine Intervention).
* An amount that comes back on an event, for example initiative. The
  user regains by hand.
* A cost in Hit Dice, and a lowest level of a slot cost.
* A die with no count (Sneak Attack, Martial Arts, Song of Rest).

# Groups

A group is one heading with the options of one ability below it. There
are two kinds.[^orc-451]

| Kind | Heading | Members | Id |
|---|---|---|---|
| Resource group | The resource control | The options of the resource | `resource/<class key>/<resource key>` |
| Pick group | The name of the selection, with no text | The picks of one selection of one class | `pick/<class key>/<selection key>` |

* **A pick.** A feature is a pick when its path, after the class, the
  `levels, level-N` pairs and the subclass, ends with a selection key and
  an option key. Only a feature of the kind Class is a pick. The name of
  the selection comes from the selections of the evaluation.
* **A fixed option joins a group only when a resource lists it.** A
  fixed feature with no resource is a plain entry.
* **An entry is in one group.** When a resource lists the picks of a
  selection, the picks show below the resource with its fixed options,
  and the selection makes no group. A group cannot hold a group.
* **A pick group shows as a group only with two picks or more on the
  sheet.** One pick is a plain entry with its full name. A resource is
  always a group.
* **A feat with more than one part is not a group.** The Feats tab keeps
  its parts together through its order.
* A fighter and paladin has two Fighting Style picks from two classes.
  They are two plain entries. A cleric and paladin has two Channel
  Divinity groups.
* A Champion of level 10 has a second Fighting Style pick (Additional
  Fighting Style). It is in the same selection as the first pick: the
  selection of the Champion refers to the Fighting Style selection of the
  class, and the engine keeps the two picks at one path. Both picks have
  the path `class, fighter, fighting-style, <option key>`. They are in one
  pick group, `pick/fighter/fighting-style`, and have level 1.[^orc-466]
* The 2024 mapping makes no group.

**The short name.** Below its heading, an option shows a short name. The
app removes the name of the group from the start or the end of the name
of the option.

* At the start, the name of the group has a colon after it: "Channel
  Divinity: Turn Undead" is "Turn Undead".
* The rule also takes the singular of a plural name: below "Eldritch
  Invocations", "Eldritch Invocation: Agonizing Blast" is "Agonizing
  Blast".
* At the end, the name of the group has a space before it: "Archery
  Fighting Style" is "Archery".
* A name with no such part does not change: "Empty Body: Invisibility"
  below Ki, "Two Weapon Fighting" below Fighting Style.
* Outside a group, and in the All tab, the full name shows. The record
  uses the full name.

**The code name.** The component that draws a section of the All tab is
`EntrySection`. Before the tabs (ORC-472), its name was `FeatureGroup`,
but it draws a section, not a group.

# The resource control

The look is form A of the resource prototype.[^orc-456]

## The heading

* A resource is a blue bubble with the look of a use bubble: the name,
  the count, the text, and the tag at the top right.
* The options are below the bubble, on a blue line at the left. An
  option reads as a normal entry: its short name, the mark of its type,
  its text, and its cost button at the right.
* **The die** is a small square mark after the count: "d10".
* **The facts** of the current level are one line below the text, each
  with a small label: "MAX CR 1/2", "LIMIT No flying speed", "LASTS
  2 hours".
* **The rest rules** are in the tag: "SHORT REST: +4, LONG REST". The
  number after the plus is what the rest gives back, when it is not all
  (ORC-573).[^orc-573]
  A rule that starts at a higher level than the class level does not
  show.
* **Unlimited.** An amount of Unlimited shows the word "Unlimited" in
  place of the count. The cost buttons stay on, and a click changes no
  count.
* **Spent.** A resource with no use left has the dashed outline and the
  muted text of a spent use bubble. The blue line is dashed also. The
  text of its options stays in ink.
* A resource next to plain uses has the same bubble look.

## The count

The count has the rule of the use bubble
([Feature uses](sheet-interactivity.md#feature-uses)).

* 8 or fewer are circles. A click spends one or gives one back.
* More than 8 are a number, left and maximum, with a minus button and a
  plus button. A click on the number opens the popup with Spend, Regain
  and Set to.
* A number shows the name of its unit below it, in small capitals: "KI
  POINTS". Circles show no unit.
* The user also spends and regains by hand on the count. This is the
  only undo of a cost button.

## A cost button

* The button shows the cost and the unit: "1 ki point", "3 ki points",
  "1 use". One click spends the cost.
* When the resource has less than the cost, the button is disabled. It
  keeps its place.
* An option with no cost has no button.
* **A cost that the player chooses** has the button "Spend <unit>…", with
  the plural unit of the resource, for example "Spend ki points…". It opens a
  small popup with a number field and the button Spend. The field starts
  at 1 and stops at the count that is left.
* The cost buttons of a group are in one column at the right.

## A slot cost

* A feature with a slot cost has one button, "Spend a slot", with the
  magic icon of the Cast button.
* A click opens a menu of the slot levels of the character. A menu item
  has the level and the count that is left: "2nd level", "1 left". A
  level with no slot left is disabled and says "none left". A click on a
  menu item spends one slot of that level.
* Pact Magic slots have their own menu item, "Pact (3rd)", as in the
  menu of a cast.
* The button is disabled when no slot is left, and for a character with
  no spell slots. It is not a split button, and it has no default level.
* The write is the slot write of a cast
  ([The record](spells-panel.md#the-record)). A click on the slot circle
  in the Spellcasting section gives the slot back.
* The button sets no concentration mark and changes nothing else.

## A free use and a cost

A feature with uses of its own and a cost stays in one bubble. In a
group, the option keeps its own bubble, with its circles after the name
and the cost button below its recharge tag.

## The status toast

Each click on a cost button shows a text in the status toast of the
sheet, in each tab.

| Action | Text |
|---|---|
| A fixed cost or a chosen cost | "Flurry of Blows: 1 ki point spent, 5 left." |
| A cost from an Unlimited resource | The same text with no count that is left: "<name of the option>: 1 use spent." |
| A slot cost | "Divine Smite: 2nd-level slot spent, 1 left." |
| A slot cost with a pact slot | "Divine Smite: pact slot (3rd) spent, 1 left." |
| A cost of an option of an item | The name of the item first, then the option: "Staff of Fire: Fireball: 3 charges spent, 4 left." |

The text has the full name of the option. A click on a circle, a minus
button or a plus button shows no text, as today.

# Rests

A rest gives back the count of a resource by its rest rules. The rest
dialogs of the
[Sheet interactivity spec](sheet-interactivity.md#rests) keep their form.

* A rest reads the features and the resources that the character has
  now. It does not read the recharge group of the old record.
* **A plain use** comes back as today, by its unit.
* **A short rest** applies each short rest rule of a resource whose
  start level is at or below the class level. The rule gives back all, or
  its number, and never more than the spent count.
* **A long rest** applies the long rest rule or the short rest rule of a
  resource, whichever gives back more.
* **Dawn recharge** applies each dawn rule. The Dawn recharge dialog has
  one number field, "Regain", for a resource, as for a plain use.
* A resource has one row in the list "This rest will change", with its
  name and its signed count. A shared count has one row.
* A stored count of an id that no feature has now does not change.

# The tabs

The box has a row of tabs. A tab of the app is an app tab. A tab that
the user makes is a user tab.[^orc-454] [^orc-457]

## The tab row

* The tab names are in small capitals on a rule. The open tab has an ink
  line below it. The row has no flags and no chips.
* The row is one line. When the tabs do not fit, the last place of the
  row is a **More tabs** button with a menu. The menu holds the tabs that do
  not fit, in the order of the row. When a tab of the menu is open, the
  More tabs button shows its name. A long menu scrolls.
* A tab name is cut at a maximum width of 132px, with three dots. The
  full name shows on hover and is the name that a screen reader reads.
* A change of the tab puts the list at its start.
* The tab row changes only when the build or the organization changes.
  It does not change in play.

## The app tabs

| Tab | Entries | Shows |
|---|---|---|
| All | Each entry | Always |
| One tab for each class, with the name of the class | The features of the class and of its subclass | With one entry or more |
| Race | The features of the race and of the subrace. The name is "Species" for a 2024 character. | With one entry or more |
| Background | The features of the background | With one entry or more |
| Feats | The features of the feats | With one entry or more |
| Items | Each item with uses, each consumable item, and each entry with the kind Item | With one row or more |
| Other | Each entry with the kind Other | With one entry or more |

* The row is in the order of the table.
* The class tabs are in the order of the class levels, the highest
  first. For two classes of the same level, the order of the builder
  decides.
* Each entry is in the All tab and in one other app tab.
* An app tab keeps its name and cannot be deleted. The user can hide it.
* **The Items tab** (ORC-529) lists its rows by name. An item with uses
  is a tab item: a resource with its unit name below the number
  ("CHARGES"), its recharge as the tag ("DAWN (1D6 + 4)", "7 DAYS"), and
  its options below it with their cost buttons. It closes and opens as a
  resource does. A consumable item is a row with its quantity and a Use
  button. A count is one value: the Equipment box and the tab show the
  same count. The name of an item opens the Inventory with that item. The
  [Inventory spec](inventory.md#the-items-tab) has the rules of the
  uses of an item.

## The All tab

The All tab keeps the list of today, by type, and gets two more
sections. It has six sections.

1. **Resources**: each resource of the character, with its control and no
   options. The order is the order of the class tabs, then the level,
   then the name. The section does not show for a character with no
   resource.
2. **Items** (ORC-529): the rows of the Items tab with a count or a Use
   button, by name, with no options. The section does not show for a
   character with no such item. An entry of an item with no count stays
   in the section of its type. No item gets a feature type.
3. **Actions**
4. **Bonus Actions**
5. **Reactions**
6. **Features, Traits, and Feats**

* An option is in the section of its type, with its full name and its
  cost button. The sections 3 to 6 stay sorted by name.
* In the All tab, a cost button names the resource and shows no count.
  With a unit name, it shows the unit: "1 ki point". With no unit name,
  it shows the name of the resource: "1 Channel Divinity". A cost that
  the player chooses reads "Spend ki points…".
* A shared count is one entry in the section Resources. It has the
  name of the resource, and the text of its first class in the tab row.
  Its id is the id of the shared count.
* The All tab shows no group and no type mark.
* The user changes nothing in the All tab.

## The other tabs

The other tabs have no sections. They show groups.

* **The type mark.** An entry that is an action, a bonus action or a
  reaction shows a letter mark after its name: "A", "BA" or "R". The mark
  is a small square with an ink outline. A screen reader reads the word,
  and the word shows on hover.
* **A class tab** starts with the resources of the class and of its
  subclass, by level and then by name. Below them are the pick groups and
  the plain entries, by level, and by name in one level. The class and
  the subclass are one list. A pick group is at the level of its
  selection. An entry with no level goes after the entries of level 1.
* **The Feats tab** is by feat name. The entries of one feat are
  together, by name. The tab has no headings. The sheet does not hold
  the name of a feat, thus the build sorts by the feat key, which comes
  from the name.
* **The Race tab, the Background tab and the Other tab** are by name.
* **A pick group** is a heading with its options on a grey line at the
  left. The heading is the name of the selection in bold. It shows no
  count of options.
* An empty user tab shows the text "No entries yet. Choose Organize, then
  add entries."

## The open tab

* The sheet opens on the tab that was open last for this character on
  this device. The app keeps the tab in `localStorage`, by the id of the
  character. A click on a tab does not change the character record.
* A new character, a different device and an import open on All.
* When the stored tab does not show, the sheet opens All. When the user
  hides or deletes the open tab, the sheet opens All.
* The flag `Tabs` control of `packages/ui` opens its first tab. The tab
  row of the box is a different control (see
  [Changes to other specs](#changes-to-other-specs)).

# Closed entries

An entry, a group and a resource can close.[^orc-457]

* A chevron before the name closes and opens. A click on the name does
  the same, but the name of an item is a button of its own that opens the
  Inventory. The text of an entry starts below the name.
* **A closed entry** shows its name, its type mark, its uses, its rest
  tag and its cost button, and no text.
* **A closed resource** shows its name and its count. It hides its
  text, its facts, its options, its rest tag and the unit name of a
  number.
* **A closed pick group** shows only its heading, also when its options
  have uses.
* Each option can close by itself, to one line.
* The closed state is one state of the entry. An entry that is closed in
  one tab is closed in each tab.
* **Close all** closes each entry, each group and each option. After it,
  one click on a heading shows the options with one line each. **Open
  all** opens them all.
* A new character has all open. A new feature is open.
* A change of the closed state saves as a sheet change does, with the
  character. It is a change of the view only, so it does not end
  [the note of a new level](level-up.md#the-note-with-undo).
* On a read-only sheet and on a 2024 sheet, a chevron works for the
  view only, and nothing is saved.

# The box

* **The height.** The full box, with its tab row and its footer, is at
  most as high as the window. When the window is lower than 400px, the
  maximum is 400px. The box is never higher than its content.
* The tab row and the footer do not scroll. The list between them
  scrolls.
* **The stuck heading.** In a tab with groups, the bubble of a resource
  or the heading of a pick group stays at the top of the list while its
  options move below it. In the All tab, the heading of the section
  stays. The All tab does not keep the section Resources above the list.
* **The footer in play** has Organize at the left, and Close all and
  Open all at the right.
* **The footer in the Organize mode** has Edit tabs and Reset at the
  left, and Done at the right. Close all and Open all do not show.

# The organization

The organization is the set of changes that the user makes to the tabs
of one character. A character with no organization has the layout of the
app.[^orc-455] [^orc-463]

## What the user can change

* **The order in a tab.** The user moves a tab item: a plain entry, a
  pick group with its options, or a resource with its options. A
  resource moves like a group, so "resources first" is only where it
  starts.
* **The order of the options in a group.** An option cannot leave its
  group. A group has one order, the same in each tab that shows it.
* **User tabs.** The user makes, names and deletes tabs. An entry that
  goes to a user tab is a copy. It stays in its app tab, and it can be in
  more than one user tab. It is in one user tab one time only.
* **The order of the tab row.** The user moves each tab but All.
* **Hidden app tabs.** A hidden app tab does not show in the row, also
  when it has entries. Its entries stay in the All tab and in the user
  tabs that have a copy. The All tab cannot be hidden. A user tab is
  deleted, not hidden.

These rules say what the sheet does after a change.

* The All tab keeps the order of the app.
* Only a user tab takes an entry from a different tab. An app tab has
  only the entries of its source.
* The sheet never puts an entry in a user tab.
* **A tab that the user did not change follows the order of the app.**
  After the first change in a tab, the sheet saves the full order of
  that tab. A new tab item then goes at the end of the app tab of its
  source. A new option goes at the end of its group.
* **Until the first move of a tab, the row follows the order of the
  app.** After it, a level change does not sort the class tabs again. An
  app tab that comes later, for example a new class or the first feat,
  goes after the last app tab of the row. A new user tab goes at the
  end of the row.
* A feature that goes away and comes back keeps its places, also in the
  user tabs.
* A new feature of the source of a hidden tab does not show the tab
  again.
* The organization is for one character. A new character starts with the
  layout of the app.
* The organization is in the character record. An export, an import and
  a backup keep it.

## The Organize mode

A change of the organization needs the Organize mode.

* The **Organize** button of the footer starts the mode. **Done** ends
  it. The mode is not saved, and the sheet always opens in play.
* In the mode, each tab item is one short row: a grip, the name, and two
  arrow buttons. The row shows no count, no cost button and no text.
* A group always shows its options in the mode, also when it is closed
  in play. An option is a short row below its heading, with its own grip
  and arrows.
* The tabs change as in play. A small plus shows at the end of the tab
  row. In play, the tab row has only tabs.
* A status line in the box says what the user can do, and then what the
  last change did. It has the status role. It is a fixed part of the box
  in the mode, so it is not a toast.
* The All tab takes no change. In the mode it shows the note "The All
  tab keeps the order of the app. Open a different tab to change its
  order."
* Each change saves at once, as a sheet change.

| State | Status line |
|---|---|
| An app tab is open | "The tab Cleric. Drag a row, or use the arrows." |
| A user tab is open | "Your tab Combat. Add entries, move them, or remove them." |
| After a move with an arrow | "Turn Undead moved up: place 2 of 7." |
| After a drag | "Turn Undead moved: place 2 of 7." |
| After Remove | "Divine Sense removed from Combat. It stays in its other tabs." |
| After a new tab | "The tab Combat is new. It has no entries." |
| After Hide and after Show | "The tab Background is hidden. Its entries stay in the All tab." and "The tab Background shows again." |
| After the delete of a tab | "The tab Combat is deleted." |
| After Reset | "Features & traits has the layout of the app again." |

## A move

One control moves a tab item in a tab, an option in its group, and a
tab in the Edit tabs dialog.

* **The arrows.** Each row has an up button and a down button, with the
  names "Move Turn Undead up" and "Move Turn Undead down". The arrow of
  a row that cannot move in that direction is disabled. After a move,
  the focus stays on the same button of the same row. If the move
  disables that button, the focus goes to the other arrow of the row.
* **The drag.** The user drags a row by the grip at its left. A line
  shows where the row goes. The drop puts the row there.
* **The drag method.** The app uses pointer events on the grip, with
  pointer capture. It does not use the HTML drag and drop events, and it
  adds no library. The grip has `touch-action: none`, so the same code
  works with a finger. Escape and a pointer cancel put the row back.
  While the pointer is near the top or the bottom edge of the list, the
  list scrolls.
* The drag is an addition. Each move is possible with the arrows, from
  the keyboard and on a phone.
* The control is a part of `packages/ui`, with no 5e word in its name or
  its code.

## A user tab

* **A new tab.** The plus of the tab row opens a small dialog with the
  title "New tab", the field "The name of the new tab" and the button
  "Add the tab". The new tab goes at the end of the row and opens.
* **Add entries.** In the mode, a user tab has the button **Add
  entries**. It opens a dialog with the title "Add entries to Combat".
  The dialog lists each tab item of the character, by app tab, with a
  checkbox. It includes the tab items of a hidden tab, with "(hidden
  tab)" after the name of that tab. A resource or a group is one line,
  "with its 3 options". A change of a checkbox saves at once. A line
  above the list counts: "6 entries in this tab".
* **Remove.** In the mode, a row of a user tab has a Remove button.
  Remove asks no question. The entry stays in its other tabs.
* The number of user tabs has no maximum.

## The Edit tabs dialog

One dialog holds the controls of the tabs. It opens from the footer in
the mode.

* It lists each tab in the order of the row. All is the first row and
  has no controls.
* A row of an app tab has the move control and **Hide**. A hidden tab
  has the label "Hidden" and the button **Show**. It keeps its place in
  the order.
* A row of a user tab has the move control, **Rename** and **Delete**.
* The field **New tab** is below the list, with the button "Add the
  tab".
* A hidden tab shows only in this dialog. The More tabs menu does not list
  it.
* An app tab with no entry is not in the list.
* **Delete** of a user tab that has entries asks first. The title is
  "Delete the tab Combat?". The text is "It has 6 entries. Each entry
  stays in the All tab and in the tab of its source." The button is
  "Delete the tab". An empty tab is deleted with no question.
* Rename opens the field in the row, with the buttons Save and Cancel.

## A tab name

* A tab name has 1 to 30 characters. The field stops at 30.
* The sheet refuses a name that a different tab has, of the app or of
  the user, with capitals ignored. The message is: A tab has the name
  "cleric" already. Give this tab a different name.
* The check reads the names of all the app tabs of the character, shown
  or hidden, and of the other user tabs. The sheet makes the check when
  the user gives the name.
* A later change to the character can add an app tab with the name of a
  user tab. The two tabs then show with the same name. The sheet does
  not rename a tab.
* An empty name gets the message "Give the tab a name."
* The message shows below the field, in the space that the dialog keeps
  for it.

## Reset

* **Reset tabs** is in the footer in the mode. It is disabled when the
  character has no organization.
* It opens a dialog with the title "Reset Features & traits?" and the
  line "This undoes your tab changes:". A list
  follows, with only the lines that apply:
  * "The order of the entries that you changed. Each tab gets the order
    of the app again."
  * "The order of the tabs."
  * "Your 2 tabs: Combat, Healing."
  * "The hidden tab Background shows again."
* Below the list is the line "Closed entries and spent uses stay as
  they are." The buttons are Cancel and Reset.
* Reset removes the full organization, also the places of the entries
  that the character does not have now. When a user tab was open, the
  sheet opens All.

# The record

The new state is in the strict entity, under keys that the app owns, as
[The record](sheet-interactivity.md#the-record) of the Sheet
interactivity spec says. The same limits apply. The engine removes
`null` and each empty collection. It does not keep the order of the keys
of a map, and it removes an empty element of a vector. Thus each order
is a vector of ids.[^orc-449]

| State | Key | Value | Empty state |
|---|---|---|---|
| Spent counts | `orc-alchemy.play/spent` | A map of id to count | No entry for an id with 0 spent |
| Closed entries | `orc-alchemy.sheet/closed` | A vector of ids | No key |
| The organization | `orc-alchemy.sheet/organization` | A map, see below | No key |

The ids are the ids of features, of resources and of pick groups. The
spent count of a shared count is under `shared/<key>`, with the key
that the SRD data gives it: `shared/channel-divinity`.

The closed ids also hold the id of a count of the All tab, for its
bubble in the section Resources. The count of one resource has the id of
the resource, thus it closes with the resource group of its class tab. A
shared count has the id `shared/<key>`, thus its bubble in the All tab
closes apart from the resource groups of the class tabs.

One module reads and writes each key. A reader accepts a value that is
not valid and gives the empty state for it. It ignores an id that no
feature has now, and it keeps that id in the record.

## The organization

| Key of the map | Value |
|---|---|
| `tab-row` | A vector of tab ids, after the first move of a tab |
| `hidden` | A vector of the ids of the hidden app tabs |
| `user-tabs` | A vector of maps: the id of the tab, its name, and a vector of the ids of its tab items |
| `orders` | A map of tab id to a vector of the ids of its tab items, for each app tab that the user changed |
| `option-orders` | A map of group id to a vector of feature ids, for each group that the user changed |
| `next-tab` | The number of the next user tab, while the map holds other parts |

* The tab ids are `class/<class key>`, `race`, `background`, `feats`,
  `other` and `user/<n>`. The number of a user tab is never used again
  for this character.
* A user tab with no entry has only its id and its name, because the
  engine removes the empty vector.
* The tab item of a pick is always its pick group, also when the group
  shows as one plain entry. The tab item of an option is its resource.
  Thus a place stays when a second pick comes.
* A tab that is not in `tab-row` goes by the rules of
  [What the user can change](#what-the-user-can-change).
* The map has room for a heading that the user makes in a tab. The
  first version does not have it.
* Reset removes the key.

## Spent uses move to the id

Today the record keeps spent uses under `orc-alchemy.play/uses-spent`,
by the recharge group and the name. The owner decided that each entry
gets its own count, under its id.[^orc-459]

* **The read.** The reader takes the count of an id from
  `orc-alchemy.play/spent`. When the record has no such key, the reader
  takes the count from the old key, by the unit and the name of the
  feature. For an SRD resource, it takes the old count of the engine
  feature that the resource replaces.
* **The move.** The first write of a spent count writes the new key. It
  holds the count of each feature and resource that the character has
  now. The same write removes the old key. The app does not write the
  record when the sheet only opens.
* A count of the old key for a feature that the character does not have
  now does not move.
* The count of Bardic Inspiration stays at level 5, because the id has
  no recharge in it.
* The import of an old record
  ([Feature uses](sheet-interactivity.md#feature-uses), "Old records")
  keeps its rule. It writes the old key, and the read above applies.
* Two features with the same name in two classes now have two counts.
  The Channel Divinity of a cleric and paladin keeps one count, through
  the shared count of the SRD data.

# The homebrew forms

The class form and the subclass form set up a resource. The full rules
are in the [Homebrew forms spec](homebrew-forms.md), in the same pull
request as this document.[^orc-460]

* [Resources](homebrew-forms.md#resources): the Resources section of the
  class and subclass forms, the resource card with its fixed fields, the
  button "Add a die, rest rule or fact" and the preview.
* [Uses control](homebrew-forms.md#uses-control): the amount "By level"
  and the proficiency bonus times a number, for a plain use and for a
  resource.
* [Cost](homebrew-forms.md#cost): the Cost control of a feature card,
  and the cost block of the picks of a selection.
* The forms get no Group field and no field for a shared count.

# Suggested uses

The text rules of the app suggest a plain use, a resource or an option
for a pack feature. The user saves a suggestion or skips it. The sheet
never reads the text.[^orc-453] [^orc-462] The full rules are in the
Homebrew forms spec.

* [Rules](homebrew-forms.md#rules): three fixes of the rules of today,
  four changes to the type rules, nine new shapes of a plain use, and
  the rules that read a resource and its options.
* [In the form](homebrew-forms.md#in-the-form): the yellow line of a
  resource and of a cost, with "Use this".
* [After an import](homebrew-forms.md#after-an-import): the offer counts
  the three kinds, "Add interactivity to the N features" writes them all,
  and the line after the add has an Undo button.[^orc-547]
* [Review uses page](homebrew-forms.md#review-uses-page): the resource
  row, the option row, the row that replaces a plain use, and the row of
  a selection.

# The engine release

One release of `@pubdoor/dmv`, a new minor version, has three
changes.[^orc-461] [^orc-452]

1. **The option path.** `collect-modifiers-2` writes the path on each
   modifier of an option. `apply-modifiers` compares each of the four
   lists before and after a modifier, and writes `:option-path` on each
   map that is new and has no path. ORC-464 names the place of the patch
   file of the trial.
   The type `Feature` gets `"option-path"?: string[]`.
2. **The `level` of 8 subclass features**, as
   [The level of a feature](#the-level-of-a-feature) lists them.
3. **The plain-use fixes of ORC-307**: Relentless Endurance, the Breath
   Weapon action, Natural Recovery, Hurl Through Hell, Cleansing Touch,
   Chains of Carceri, three Hunter picks and two names.

* The 25 `expected.json` files of the fixtures change only by the new
  field and by the fixes. The fixture scripts need `lein`, which the
  cloud does not have. They run on the machine of the owner.
* The owner publishes the release. Then one pull request in orc-alchemy
  changes the pin, copies the fixtures again and writes the lockfile with
  Bun 1.0.14.
* After the pin, Breath Weapon shows in two places: the attack line in
  the Attacks box, and the new action with its use bubble in the box.
* Ki, Font of Inspiration, Unlimited for Rage and Wild Shape, Sorcerous
  Restoration and the cost of Quivering Palm need no engine change. The
  resource data of the app covers them.

# On a phone

Below 720px the sheet is in four flag tabs, and the box is the content
of the Features tab ([Theme spec](theme.md#phone-layout)).
No prototype shows this layout. ORC-481 built it, with screenshots at
390px for the review of the owner.[^orc-481]

* The tab row of the box is a second row, below the flag tabs. It keeps
  its form: names on a rule, one line, and the More tabs menu.
* The box has no maximum height on a phone, and the list does not scroll
  by itself. The page scrolls.
* The tab row of the box sticks below the flag tabs. The flag `Tabs`
  control holds the height of its row in the CSS variable
  `--ui-tabs-height`, and the tab row of the box sticks at that `top`.
* A stuck heading sticks below the two rows. Its `top` is
  `--ui-sticky-top`, which the box sets to the height of the two rows.
* A change of the tab scrolls the start of the box to below the flag
  tabs, when the start is above them.
* The footer controls are a row between the tab row of the box and the
  list. They scroll with the page. The label of the box is alone at its
  foot.
* In the Organize mode, the status line is below the footer row. It
  scrolls with the page.
* Below 720px, the tabs of the box, the plus, the footer links, the cost
  buttons, the arrows and the grip have a tap area 44px high. The tap
  area is out of sight, and each control keeps its size.
* When a resource group or a group part is 380px wide or less, the cost
  button of an open option goes on the line below its text, at the
  right. The group is a CSS container, so the rule also applies in a
  narrow desktop column. A closed option stays one line. Below 720px, an
  open option with no text stays one line too (ORC-570).
* When a use bubble is 380px wide or less, its cost button goes on the
  line under the name, beside the rest tag, as the circles do. Below
  720px, the unit and the rest tag of a pool are in two lines beside the
  number, so the tag does not wrap (ORC-570). [Theme § Use
  bubble](theme.md#use-bubble) has the exception for a pool with an
  action, and the rule for a pool of 240px or less.
* The Organize mode keeps its rows. The arrows do each move, and the
  grip works with a finger.
* The Edit tabs dialog, the Add entries dialog and the name dialog are
  narrow Dialogs. At 600px and less they fill the screen.

# Keyboard and screen reader

Each build ticket chooses the ARIA pattern that gives these results, and
its tests check them. The rules of the
[Sheet interactivity spec](sheet-interactivity.md#keyboard-and-screen-reader)
for circles, pools and popups apply to a resource.

* The tab row is a tab list with manual activation. The Left and Right
  arrow keys, Home and End move the focus between the tabs. Enter or
  Space opens the tab that has the focus.[^orc-481] The More tabs button is a tab (`role="tab"`) with
  `aria-haspopup="menu"`, and it is the open tab when the open tab is in
  its menu. The items of its menu are radio menu items
  (`menuitemradio`), and the item of the open tab is checked. The items
  are not tabs, because ARIA does not permit a tab in a menu.
* A chevron is a button with the name of the entry and its state: "Turn
  Undead, open" or "closed". The name of the entry does the same on a
  click and is not a second Tab stop. The exception is the name of an
  item: it is a button that opens the Inventory, with its own Tab stop.
* A cost button has a name that says the option, the cost and what is
  left, with a colon after the name of the option: "Flurry of Blows:
  spend 1 ki point, 5 left". A cost that the player chooses reads
  "Flurry of Blows: spend ki points, 5 left". An Unlimited resource adds
  no count.
* A disabled cost button has the reason as its description. The reason
  takes the unit: "Not enough ki points". With no unit, it is "Not
  enough uses".
* A cost menu, for example the slot cost button, keeps its name with no
  count: "Divine Smite: spend a slot". Its menu items show the counts.
* A screen reader reads a resource with its state: "Ki, 5 of 7 ki points
  left". The count button of a pool has this name. With no unit, it is
  "Ki, 5 of 7 left".
* The type mark has the name of the type: "Bonus action".
* A group is a group with the name of its heading.
* In the Organize mode, the arrow buttons are Tab stops. The grip is not
  a Tab stop. Each move is in the status line, which a screen reader
  reads.
* A dialog holds the focus. At the close, the focus goes back to the
  control that opened it. After a delete of a tab in Edit tabs, the
  focus goes to the next row of the list.
* A color is never the only sign. A spent resource has the dashed
  outline, and a hidden tab has the label "Hidden".

# What 2024 needs

The build is for 2014. The design must fit 2024, and the first build
gives a 2024 character the app tabs. A 2024 build of the rest needs
these.

* **A resource record from the 2024 engine.** The engine gives `uses`
  with an amount and `recover` rules now. A resource also needs a unit
  name, a die, facts by level, and the list of its options.
* **A cost on a feature.** The Metamagic records have a `cost`. Each
  other option needs one, with the key of its resource.
* **A cost with a choice of two things.** Wild Companion spends a spell
  slot or a use of Wild Shape. An option of this document has one cost.
* **A rest rule with its own limit.** Sorcerous Restoration gives back
  points at a short rest, one time for each long rest. Uncanny
  Metabolism gives back all Focus Points at initiative, one time for
  each long rest.
* **The 2024 counts.** Rage, Channel Divinity and Wild Shape get one use
  back at a short rest and all at a long rest. The rest rules of this
  document hold that. The Channel Divinity of a 2024 cleric and paladin
  needs a decision on the shared count.
* **Focus Points** are the Ki of 2024, and the unit name changes.
* **The selection of a pick.** The 2024 engine must give the selection
  of a picked feature, for a pick group. The fighting styles are feats
  in 2024, so they go in the Feats tab.
* **A saved 2024 character.** The app does not save a 2024 character.
  The closed entries, the organization and the spent counts need the
  record.
* The beast form of Wild Shape is a later project for the two editions.

# Changes to other specs

**[Homebrew forms spec](homebrew-forms.md)**, in the same pull request
as this document: the section Resources, the new amounts in
"Interactivity", the section Cost, the new rules in "Suggested
interactivity", and the new rows of the Review interactivity page.

**`GLOSSARY.md`**, in the same pull request: the new terms, and the
entries **Use bubble**, **Uses**, **Suggested uses** and **Entry**
change.

The build tickets make the changes below with the code.

**[Theme spec](theme.md)**

* **Use bubble:** the die mark, the unit name of a number, the facts
  line, "Unlimited", and the tag with more than one rest rule for a 2014
  resource.
* **Character sheet:** the Features & traits box with its tab row, its
  footer and its maximum height, the resource with its options on a blue
  line, the pick group on a grey line, the type mark, the cost button,
  the chevron, and the Organize mode.
* **Phone layout:** the rules of [On a phone](#on-a-phone).
* After a change to `theme.md`, write `DESIGN.md` and the other derived
  files again with the steps of `AGENTS.md`, so that they follow.

**`packages/ui`**

* The use bubble gets the new parts of the heading and a slot for its
  options.
* A tab row on a rule with a More menu. The flag `Tabs` control keeps its
  look. ORC-481 gave it the CSS variable `--ui-tabs-height`, for the
  phone layout.
* A group part: a heading with its children on a line at the left.
* A row that closes and opens with a chevron.
* A list of rows that the user moves, with the grip, the arrows, the
  drop line and the status text.
* Each new control has no 5e word in its name or its code, and gets a
  section on the gallery page `/dev/ui`.

**[Sheet interactivity spec](sheet-interactivity.md)**

* **The record:** the spent counts are under `orc-alchemy.play/spent`,
  by id. The row of `uses-spent` says that the key is the old key.
* **Feature uses:** the count is of the id, not of the name and the
  recharge group. The line on the engine gaps of ORC-307 goes.
* **Rests:** the rows of a resource, and the rest rules.

**[Spells panel spec](spells-panel.md):** a slot cost is a second
writer of the spent slots.

# Build order

This is the order in which the build tickets were filed. They are in the
Linear project "Character Sheet Feature and Traits improvements",
milestone "Build". Linear holds the tickets, their blocking relations
and their status. When this list and Linear disagree, Linear wins.

1. The engine writes the option path on each feature, and 8 subclass
   features get a level (ORC-464, in the fork).
2. The plain-use fixes in the engine data (ORC-307, in the fork).
3. The pin of the engine release in orc-alchemy (ORC-465).
4. The feature on the sheet: the Feature source, the id, the level, the
   type and the pick group, for 2014 and 2024. It starts the SRD data
   file with the levels of the selections (ORC-466).
5. Spent uses move to the id, and the rests read the features
   (ORC-467).
6. The resource data: the record, the amount function, the resources of
   the SRD data file and its test (ORC-468).
7. The resource control: the bubble with its options, the cost buttons,
   the status toast, and the old spent count of an SRD resource
   (ORC-469).
8. The slot cost button (ORC-470).
9. Rests with resources (ORC-471).
10. The tabs: the tab row, the app tabs, the five sections of the All
    tab, the pick groups, the type mark and the open tab (ORC-472).
11. Closed entries, and the box that scrolls with its footer
    (ORC-473).
12. The organization record, the Organize mode and the move control
    (ORC-474).
13. User tabs, Add entries, the Edit tabs dialog and Reset (ORC-475).
14. Pack resources: the stored keys, the reader, and the new amounts of
    a plain use on the sheet (ORC-476).
15. The forms: the new amounts in the Uses control, and the Resources
    section with its preview (ORC-477).
16. The forms: the Cost control and the cost block of a selection
    (ORC-478).
17. The suggested uses rules: the fixes, the type changes, the new
    shapes, the resource rule and the cost rules (ORC-479).
18. The suggestions in the forms, on the Review uses page and in the
    import log (ORC-480).
19. The phone layout, the end-to-end pass, the Theme spec and the docs
    (ORC-481).

Tickets 1 and 2 are one engine release, and ticket 3 waits for the
owner to publish it. Each app ticket but 17 needs ticket 3. Ticket 17
reads only text, so it can run beside the engine work. The slices for
`project-workflow` are tickets 1 to 3, 4 to 6, 7 to 9, 10 and 11, 12 and
13, 14 to 16, 17 and 18, and 19.

**Review:** the screenshot rules are in `project-workflow`, section
"Screenshots". Each ticket that changes the play state has a test for
the rule "No layout shift".

# Out of scope

* A build of resources, groups and the organization for 2024
  characters.
* The beast form of Wild Shape: the current beast and its hit points.
  It is a follow-up project.
* A heading that the user makes in a tab, and a default set of user
  tabs for new characters.
* A resource on a feat or a race, and an option of a feat or a race.
* A kind of Feature source for a magic item.
* The shapes of [What stays text](#what-stays-text).
* Text rules for the shapes of a use that only feats, races and subraces
  have. A count from short text windows found about 64 such features. A
  later ticket reads them in full before it adds a rule.
* A control for Flexible Casting that changes a spell slot.
* Backward compatibility with the old app.

[^orc-446]: Map: Features and traits, <https://linear.app/orc-alchemy/issue/ORC-446/map-features-and-traits>
[^orc-449]: What the sheet knows about the source of a feature, and where the organization of a character can be saved, <https://linear.app/orc-alchemy/issue/ORC-449>
[^orc-450]: What a resource holds: its amount, its die, its options and their costs, <https://linear.app/orc-alchemy/issue/ORC-450>
[^orc-451]: What a group is: which entries join it and what its heading shows, <https://linear.app/orc-alchemy/issue/ORC-451>
[^orc-452]: Where the resource data of the SRD classes lives, and what becomes of ORC-307, <https://linear.app/orc-alchemy/issue/ORC-452>
[^orc-453]: How a pack feature gets uses or a resource from its text, <https://linear.app/orc-alchemy/issue/ORC-453>
[^orc-454]: The default tabs: what goes in each tab and where a resource shows, <https://linear.app/orc-alchemy/issue/ORC-454>
[^orc-455]: What the user can organize: order, moves, tabs of the user, and reset, <https://linear.app/orc-alchemy/issue/ORC-455>
[^orc-456]: Prototype the resource control on the sheet, <https://linear.app/orc-alchemy/issue/ORC-456>
[^orc-457]: Prototype the tabs, the groups, closed entries and the box that scrolls, <https://linear.app/orc-alchemy/issue/ORC-457>
[^orc-459]: How the app gets the source and the group of a feature: more builds in the app, or an engine patch, <https://linear.app/orc-alchemy/issue/ORC-459>
[^orc-460]: Prototype the Resource section of the class and subclass forms, <https://linear.app/orc-alchemy/issue/ORC-460>
[^orc-461]: Try the engine patch that writes the option path on each feature, <https://linear.app/orc-alchemy/issue/ORC-461>
[^orc-462]: Check the suggested uses of today against the packs, and list the rule fixes, <https://linear.app/orc-alchemy/issue/ORC-462>
[^orc-463]: Prototype how the user organizes: the order, user tabs, hidden tabs and Reset, <https://linear.app/orc-alchemy/issue/ORC-463>
[^orc-466]: Give each feature on the sheet a Feature source, an id, a level, a type and a pick group, <https://linear.app/orc-alchemy/issue/ORC-466>
[^orc-481]: Features & traits: the phone layout, the end-to-end pass and the docs, <https://linear.app/orc-alchemy/issue/ORC-481>
[^orc-476]: Pack resources: the stored keys, the reader, and the new amounts of a plain use, <https://linear.app/orc-alchemy/issue/ORC-476>
[^orc-573]: Make vague labels specific on each page of the site, <https://linear.app/orc-alchemy/issue/ORC-573>
[^orc-547]: Review the word "uses" in the texts that the user reads, <https://linear.app/orc-alchemy/issue/ORC-547>
