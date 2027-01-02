---
type: Reference
title: 2014 engine spec
description: The spec of the 2014 rules port in packages/engine - shared core and facade upgrades, rules2014 and Built2014, srd51.json content and contract C3 keys, .orcbrew storage and import pipelines, edition-aware play-state rules, settled magic-item charges and weight rules, app cutover, test strategy, and the run order of the Build and Cutover tickets.
tags: [engine, design, homebrew, play-state, compatibility]
status: stable
generated: { by: claude-code/agent, at: 2027-01-02T04:00:35Z }
resource: https://linear.app/orc-alchemy/issue/ORC-97/port-2014-onto-the-new-engine-and-retire-the-clojure-build
sources:
  - id: orc-97
    resource: https://linear.app/orc-alchemy/issue/ORC-97/port-2014-onto-the-new-engine-and-retire-the-clojure-build
    title: "ORC-97: Port 2014 onto the new engine and retire the Clojure build"
  - id: orc-536
    resource: https://linear.app/orc-alchemy/issue/ORC-536/decision-2014-homebrew-format-at-rest-orcbrew-or-json-pack
    title: "ORC-536: Decision: 2014 homebrew format at rest (.orcbrew or JSON pack)"
  - id: orc-527
    resource: https://linear.app/orc-alchemy/issue/ORC-527/where-the-uses-of-an-srd-magic-item-come-from-and-what-becomes-of
    title: "ORC-527: Where the uses of an SRD magic item come from, and what becomes of the item features of the engine"
  - id: orc-528
    resource: https://linear.app/orc-alchemy/issue/ORC-528/the-rules-of-coins-weight-and-carrying-capacity-on-the-sheet
    title: "ORC-528: The rules of coins, weight and carrying capacity on the sheet"
  - id: engine-2024
    resource: 2024-engine.md
    title: 2024 engine spec
  - id: format-2024
    resource: 2024-content-format.md
    title: 2024 content format
  - id: compat
    resource: dmv-compatibility.md
    title: "Compatibility with Dungeon Master's Vault"
  - id: rules-report
    resource: ../reports/2024-rules-support.md
    title: Supporting the 2024 rules
---

# Purpose

This document is the spec for the Linear project *2014 port* (parent issue ORC-97).[^orc-97] It defines the `Build` and `Cutover` milestones that port the 2014 rules onto Pubdoor-ts (`packages/engine`, `@orc-alchemy/engine`) and retire Pubdoor-clj, the old Clojure engine (`@pubdoor/dmv`).

This spec records three settled decisions:

- Option E from ORC-94: the 2014 and 2024 rules run side by side in TypeScript and never mix editions on one character.[^rules-report]
- `.orcbrew` storage at rest for 2014 homebrew packs, decided on 2026-12-19 in ORC-536.[^orc-536]
- The SRD magic-item charges, uses, coinage, weight, and carrying capacity rules from *Items panel redesign*, decided on 2026-12-17 in ORC-527 and ORC-528.[^orc-527][^orc-528]

When this document and a Linear decision comment disagree, the comment wins, and this document has an error.

# Scope

The 2014 port moves all 2014 character evaluation, homebrew import, legacy import, and play-state rules into `packages/engine`.

In scope:

- Shared upgrades to `packages/engine/src/core/` and the facade for `"2014"` and `"2024"` (ORC-538).
- The 2014 rules in `packages/engine/src/rules2014/` and `Built2014`: base rules (ORC-539), spellcasting and cantrip attacks (ORC-540), classes, subclasses, level tables, and resources (ORC-240).
- Races, subraces, backgrounds, feats, invocations, boons, and monsters (ORC-541), plus Custom Origin and editable built-in records (ORC-139).
- Built-in SRD 5.1 content (`packages/engine/content/srd51.json` and on-demand `srd51-monsters.json`) with Contract C3 key preservation.
- A pure-TS EDN parser (ORC-125), the `.orcbrew` pipeline with load-time conversion (ORC-241), and legacy DMV character and magic-item import and export (ORC-242).
- An edition-aware play-state rules API in `packages/engine/src/play/` for `"2014"` and `"2024"` (ORC-542).
- The differential corpus (ORC-98) and the comparison with Pubdoor-clj (ORC-239), which ended with [the last difference report](../reports/2014-engine-differences.md).
- The app cutover (ORC-543), the bookmarklet E2E switch, and the retirement of Pubdoor-clj (ORC-243).
- Closure of six folded upkeep issues: ORC-117, ORC-120, ORC-277, ORC-402, ORC-494, and ORC-495.

Not in scope:

- Mixed 2014 and 2024 content on one character. Option E keeps the two editions separate.[^rules-report]
- Conversion of a 2014 character or an `.orcbrew` pack into the 2024 format.
- Copyrighted game text outside SRD 5.1. Users enter non-SRD content as homebrew, and Custom Origin uses original text.
- Visual redesign of app pages. UI rules stay in the page specs:
  - [Theme spec](theme.md) and [Page rules](page-rules.md)
  - [Character builder spec](character-builder.md) and [Compendium spec](compendium.md)
  - [Features and traits spec](features-and-traits.md) and [Sheet interactivity spec](sheet-interactivity.md)
  - [Spells panel spec](spells-panel.md) and [Homebrew forms spec](homebrew-forms.md)

# Package layout

The 2014 port extends the layout of the [2024 engine spec](2024-engine.md).[^engine-2024]

| Folder | Contents |
|---|---|
| `src/core/` | Shared generic core with no rules content; upgraded in ORC-538. |
| `src/format/` | Shared content primitives, `rules: "2024"` schema and loader, and `rules: "2014"` SRD 5.1 schema and loader. |
| `src/edn/` | Pure-TS EDN lexer, parser, and printer with 1-indexed line and column errors (ORC-125). |
| `src/orcbrew/` | `.orcbrew` cleaner, validator, conflict resolver, engine converter, and EDN exporter (ORC-241), plus legacy DMV character and magic-item import/export (`readServerEdn`, R1 to R10) (ORC-242). |
| `src/play/` | Edition-aware play-state schema and pure transition functions for `"2014"` and `"2024"` (ORC-542). |
| `src/rules2024/` | Existing 2024 rules and hooks, updated to share the upgraded core and facade. |
| `src/rules2014/` | 2014 rules, `Built2014`, template, hooks, Custom Origin, and 2014 facade (ORC-539, ORC-540, ORC-240, ORC-541, ORC-139). |
| `content/` | `srd52.json`, `srd52-monsters.json`, `srd51.json`, `srd51-monsters.json`, provenance files, and CC-BY-4.0 and OGL notices. |
| `scripts/` | SRD import and check scripts, and `srd51-source/`, the content files that the 2014 import reads. |
| `golden/` | The golden characters of 2024, the accepted sheets of 2014 (`2014/`), and the recorded answers of Pubdoor-clj (`2014-oracle/`). |

# Shared core and facade upgrades

ORC-538 upgrades `packages/engine/src/core/` and the shared facade for both `"2014"` and `"2024"`. Every 2024 golden character must continue to pass with zero regressions.

## Per-option availability and structured prerequisites

`evaluate()` returns per-option availability on every option of an `AvailableSelection`. Each option carries `available: boolean`, `hidden: boolean`, and `unmetPrereqs: PrereqFailure[]`.

`hidden` honors `Prereq.hideIfFail`. Each `PrereqFailure` carries structured data (`{ code, label, ability?, minimum?, required?, ... }`) instead of a regex-parsed refusal string. `names` has the names of `required`, so the app writes a sentence without the label. For `class-level`, `required` is the key of the class. An expertise has the codes `expertise-proficiency` (the proficiency is missing) and `already-expert`.

The same availability contract applies to regular options and to class options. Class options check multiclass prerequisites after the first class and enforce the 20-level total cap.

This rule supersedes ORC-117. It removes `dryRunReason`, `unavailableOptions`, and `refusalLabels` in `packages/app/src/engine/selection-control.ts` and `unavailableClasses` in `packages/app/src/engine/class-block.ts`.

Scenarios:

* **Given** a Fighter with Strength 12, **when** `evaluate()` runs, **then** Barbarian has `available: false` and a Strength 13 failure in `unmetPrereqs`.
* **Given** a character with zero classes, **when** `evaluate()` runs, **then** every class option has `available: true` and `unmetPrereqs: []`.
* **Given** a character at total level 20, **when** `evaluate()` runs, **then** every new class option has `available: false` with a structured max-level failure.
* **Given** an option with `Prereq.hideIfFail: true` and a failed prerequisite, **when** `evaluate()` runs, **then** that option has `available: false` and `hidden: true`.

## Full grant provenance

`contributions` records exact grant sources for skills, tools, weapons, armor, languages, and ability increases. Both fixed grants and picked choices record a `GrantSource`.

Each `GrantSource` holds the content layer (`"built-in"`, `"pack"`, or `"characterCustom"`) and the pack ID when applicable. It also holds the record type, record key, feature name, and choice path.

This rule removes leave-one-out ablation evaluations in the app. It removes `givers` in `selection-control.ts`, `withoutPicks` in `proficiencies.ts`, `heldElsewhere` in `custom-origin.ts`, the `"Other"` fallback in `abilities.ts`, and the `keptEvaluate` LRU cache in `engine.ts`.

Scenarios:

* **Given** racial Perception and a class Stealth pick, **when** `evaluate()` runs, **then** `contributions` lists the racial trait for Perception and the class path for Stealth.
* **Given** a character with no bonus to Intelligence, **when** `evaluate()` runs, **then** `contributions` has no ability-increase entry for Intelligence.
* **Given** a character who gets Athletics from a background and a class pick, **when** `evaluate()` runs, **then** `contributions` lists both grant sources and keeps both.
* **Given** a custom background in `characterCustom` that grants History, **when** `evaluate()` runs, **then** the `GrantSource` for History has layer `"characterCustom"` and the background key.

## Merged self-describing selections

`evaluate().selections` returns merged `ref` pools with complete metadata on each selection and each option. Each option carries `key`, `name`, `help`, `order`, `spellLevel`, `available`, `hidden`, and `unmetPrereqs`. The selection of a Custom Origin slot carries `slot`: the `kind` and the `value` that the race gives, and the `amount` of an ability increase.

Each selection carries its selection kind, `tags`, and `sources`. The `sources` array lists every pool member with its path, name, `min`, and `max`. Option order is deterministic, and no legacy `"custom"` placeholder appears in selection lists.

The engine keeps separate attribution for each feat source (class ASI feat, Variant Human feat, Background Origin feat) instead of one `["feats"]` bucket. This rule removes template re-joins and the `buildTemplate` LRU cache in `builder.ts` and `engine.ts`. It also removes `"1 - Alarm"` prefix code in `spells.ts` and `other-steps.ts`, cantrip regexes, and `isSpellSelection` in `spell-list.ts`.

Scenarios:

* **Given** a Wizard spell selection of cantrips and leveled spells, **when** `evaluate()` runs, **then** each option has numeric `spellLevel` and plain `name`, with a spell tag.
* **Given** two traits that open `["languages"]` with `max: 1` each, **when** `evaluate()` runs, **then** `selections` has one merged selection with `max: 2` and two entries in `sources`.
* **Given** a Variant Human Fighter at level 4 with racial and ASI feats, **when** `evaluate()` runs, **then** the two feat selections keep distinct sources.
* **Given** a character with zero open selections, **when** `evaluate()` runs, **then** `selections` is empty and no `"custom"` option appears.

## Cascade-safe mutations and previewChange

Each mutation, such as `select`, `deselect`, `setClassLevel`, `replaceClass` and `removeClass`, cleans up after itself in both editions. The cleanup covers the pools that sources share (`ref`), such as `["languages"]` and `["skill-expertise"]`, and the picks that repeat a fixed value. It compares the character with the one before the change, and removes a pick only when the change itself made it invalid:

- **A pick that the pool does not offer after the change** goes. A pick that the pool did not offer before the change stays, for example a spell of a pack that is off.
- **Picks over the maximum** go from the last one, but only as many as the change adds: the picks over the maximum after the change minus those before it. Picks that repeat a fixed value go first, because they give nothing.
- **A pool that the change closes**, because no selection is offered at its path any more, loses each of its picks, also those of a pack that is off. A pool that was not open before the change keeps its picks, for example when its class, subclass or race is not in the content.
- **A pick that repeats a fixed value** goes when the change makes the repeat, so that the player can pick another option. A repeat that the character had before the change stays.

A cleanup can take several passes, because a pick that goes can close another pool. "Before the change" is always the character that the caller gave, and not the one of the pass before.

`removedPicks(before, after)` gives the paths of the picks that a change removed, and `topPicks(paths)` leaves out each pick under another one of the list. The app uses the two for the question before a change and for the Custom Origin dialog, and `pickCopy` uses them for its result. `previewChange(entity, change, options)` of the facade makes one change and returns `{ removedPicks, nextEntity }`, with the names of the selections and the options. The app does not call it, because a change in the app can have more than one step.

Scenarios:

* **Given** two picked languages from two sources, **when** `deselect` removes the second source, **then** the engine drops the over-max pick to fit the new `max`.
* **Given** a Warlock with four spells of a pack that is off, **when** the player picks another alignment, **then** each spell stays.
* **Given** a character of a race that no content has, with two languages, **when** the player picks a background with one language pick, **then** the two languages stay.
* **Given** four languages with a maximum of three, **when** a change lowers the maximum to two, **then** only the last language goes.
* **Given** three languages with a maximum of two, **when** the player picks another alignment, **then** the three languages stay.
* **Given** a Fighter who picked Perception, **when** `select` chooses Elf (fixed Perception), **then** the engine clears the redundant pick and reopens one class skill slot.
* **Given** a level 5 Wizard with spells and a subclass, **when** `previewChange` previews Fighter, **then** it returns the Wizard picks in `removedPicks` and a fresh `nextEntity`.
* **Given** a change that removes no picks, **when** `previewChange` runs, **then** `removedPicks` is empty and `nextEntity` equals the updated entity.

## Entity lifecycle and tree mutations

The facade provides entity lifecycle mutations and typed tree helpers on plain entities with no Transit traversal:

- `emptyCharacter(rules)` creates a classless character with no Barbarian stand-in and no class starting equipment.
- `addClass(entity, classKey, options)` adds a class. The first class checks no multiclass prerequisite, opens starting equipment choices, and sets the maximum hit die at level 1. Additional classes enforce multiclass prerequisites and `MAX_CHARACTER_LEVEL = 20`.
- `setClassLevel(entity, classKey, level, options)` raises or lowers a class level in one call. It enforces `MAX_CHARACTER_LEVEL = 20` on level increases and sets up new levels with the chosen HP method. An imported character above level 20 can still lower a class level.
- `replaceClass(entity, fromClassKey, toClassKey, options)` replaces a class by key (not by index). In 2014, `options.level` gives the level of the new class: an integer from 1, and a level above that of the old class cannot put the total over 20. Any other level throws `MutationError`. Without it, the function keeps compatible levels and HP method and updates first-class starting equipment cleanly.
- `removeClass(entity, classKey, options)` removes a class and its levels by key. It cascades dependent picks and removes class starting equipment if the removed class was the first class.
- `setHitPointsMethod`, `setLevelHitPoints`, and `averageHitPoints(die)` (`die / 2 + 1`) manage per-level HP.
- The mutations store the fixed starting equipment of the first class, and the fixed starting equipment and the coins of the background. A build adds none of them, so an item that the user removed stays away and the coins can be spent (ORC-619). When the first class or the background is another one after a mutation, the marked items of the old one go with their facts, and those of the new one come:
  - Each stored item has a mark, `starting: "class"` or `starting: "background"`.
  - An item that the character already has is not added.
  - When the first class goes, the next class is first and gives its fixed items.
  - `setItemQuantity(entity, list, key, quantity)` takes the mark off when the quantity changes, so the item stays when its class or background goes.
  - A caller that changes a custom item takes its mark off. Only an import gives a marked custom item.
  - A slot of the worn pair that names an item that goes is empty. When the new owner gives armor, the slot is not set, so the best pair applies. This rule (`valuesAfterMove2014`) runs inside each mutation that changes the first class or the background, and in `pickCopy` when the copy gives other items or coins. It reads only the marked items.
  - `forgetLostWorn` is the rule for a change that can also take the items of a starting equipment pick, which have no mark. The app runs it after the mutation when such an item goes, or when a starting item that the user changed goes. It gets the character before the change and the identities of the held and the lost items. When the worn armor or shield before the change is lost, the slot takes the new armor or shield with the best Armor Class, or is empty. Its result replaces what the first rule wrote in that slot.
  - A saved character can hold an item twice, once marked. Only the marked one goes, and `setItemQuantity` makes them one item.
  - The items of a starting equipment pick have no mark: the build adds them, and the `picked` facts hold what the user changed.
- `remapOption`, `removeOption`, and `picksUnder` inspect and update choice trees with no raw Transit maps. They replace `packages/app/src/engine/reconcile.ts` and `strict.ts`.

Scenarios:

* **When** `emptyCharacter("2014")` runs, **then** the entity has zero classes, zero class starting equipment, and evaluates cleanly.
* **Given** a level 20 Fighter, **when** `addClass` tries to add Wizard, **then** it throws `MutationError` because total level cannot exceed 20.
* **Given** a level 20 Fighter, **when** `setClassLevel` tries to raise Fighter to 21, **then** it throws `MutationError` because total level cannot exceed 20.
* **Given** an imported Fighter 15 / Wizard 10 (level 25), **when** `setClassLevel` lowers Wizard to 8, **then** the mutation succeeds with total level 23.
* **Given** a Fighter 3 / Rogue 2 character, **when** `replaceClass` replaces `"fighter"` with `"paladin"`, **then** it produces Paladin 3 / Rogue 2 with Paladin starting equipment and Rogue picks intact.
* **Given** a Rogue 3, **when** `replaceClass` replaces `"rogue"` with `"fighter"` and `level` is 1, **then** it produces Fighter 1. With `level` 0 or 21, it throws `MutationError`.
* **Given** a Fighter 3 / Rogue 2 with Fighter first, **when** `removeClass` removes `"fighter"`, **then** it produces Rogue 2 with Fighter picks and starting equipment removed.
* **Given** a Rogue who removed the fixed daggers, **when** `evaluate` runs or the level goes up, **then** the inventory has no dagger.
* **Given** a Rogue with the dagger quantity changed to 3, **when** `replaceClass` replaces `"rogue"` with `"fighter"`, **then** the 3 daggers stay, and the leather armor and the thieves' tools go.
* **Given** an Acolyte with 15 gp, **when** `subtractCoins` subtracts 15 gp, **then** the character has 0 gp after each build.
* **Given** picks under a renamed option key, **when** `remapOption` runs, **then** those picks move to the new key and `picksUnder` finds them.

## Character-scoped custom content layer

The engine accepts an explicit `characterCustom` content layer in the character envelope or evaluate options. Content resolution follows one deterministic precedence order:

1. `characterCustom`
2. Enabled user packs (last enabled wins)
3. Built-in SRD pack

The facade exports `pruneCharacterCustom(entity, custom)`. It drops any custom entry that no choice on `entity` references. It uses `KEYED_BY_NAME` lookup for `backgrounds`, `subraces`, `subclasses`, `invocations`, and `boons`.

This layer replaces `CUSTOM_PACK = "Custom (this character)"` in `packages/app/src/engine/custom.ts` and `packages/app/src/state/homebrew.ts`.

Scenarios:

* **Given** a record key in built-in SRD, an enabled user pack, and `characterCustom`, **when** `evaluate()` runs, **then** the `characterCustom` record wins.
* **Given** a record key in two enabled user packs, **when** `evaluate()` runs, **then** the later enabled pack wins over the earlier pack and built-in SRD.
* **Given** `characterCustom` with two custom races and one selected, **when** `pruneCharacterCustom(entity, custom)` runs, **then** it keeps the selected race and drops the unused one.
* **Given** a `characterCustom` store with a selected `KEYED_BY_NAME` custom background, **when** `pruneCharacterCustom(entity, custom)` runs, **then** it keeps that background.
* **Given** a `characterCustom` store with an unselected `KEYED_BY_NAME` custom background, **when** `pruneCharacterCustom(entity, custom)` runs, **then** it drops that background.

# The facade and Built2014

The facade accepts `{ rules: "2014" | "2024", packs?, characterCustom? }` through one entry point in `packages/engine`.

## `evaluate`

```ts
evaluate(entity, { rules: "2014", packs, characterCustom }): {
  built: Built2014;
  selections: AvailableSelection[];
  problems: Problem[];
  contributions: Contributions;
}
```

At runtime, `Entity2014` is plain typed JSON with no Transit tags and no namespaced keywords. `importCharacter` converts legacy DMV Transit or EDN into `Entity2014` on entry, and `exportCharacter` emits clean JSON.

Each entry of `packs`, and `characterCustom`, is a content pack or a stored `.orcbrew` pack: `{ format: "orcbrew", name, plugin }`. The engine converts the stored packs in memory, all together, and leaves them unchanged. It keeps the last few results by the identity of the `plugin` objects, so a caller must replace a changed plugin and not edit it in place. The same rule holds for a content pack given as a `Pack2014`: the engine identifies it by the pack object itself. `convertHomebrew` returns the issues of the conversion. `evaluate` does not.

`evaluate2014(entity, options, form, normal)` also takes the `form` of the play state, and then `built` and `contributions` are those of the character in that form ([Wild Shape § The table of the values](wild-shape.md#the-table-of-the-values)). `normal` is the evaluation of the same entity with no form: a caller that has it saves one evaluation. The facade `evaluate` takes neither.

Scenarios:

* **Given** a plain typed JSON `Entity2014` with no Transit tags, **when** `evaluate(entity, { rules: "2014" })` runs, **then** it returns `built`, `selections`, `problems`, and `contributions`.
* **Given** an entity evaluated with an unknown `rules` value such as `"3.5e"`, **when** `evaluate()` runs, **then** it throws an error.
* **Given** two calls of `evaluate()` with the same stored `.orcbrew` plugins in new pack objects, **when** the second call runs, **then** it converts no pack and builds no template.

## Content lists and on-demand monsters

`listRecords`, `getRecord`, `contentFor`, `needsMonsters`, `loadMonsters`, and `isMonstersLoaded` work identically for `"2014"` (`srd51` and `srd51-monsters`) and `"2024"` (`srd52` and `srd52-monsters`). Each edition loads its own content chunk. A 2014 character loads no 2024 content, and a 2024 character loads no 2014 content.

For 2014, `getRecord` and `editableRecord` take an optional parent key: the race of a subrace, or the class of a subclass. Two races can each have a subrace with the same key, and two classes a subclass, and the parent key says which one the caller wants. Precedence between the layers is by parent and key, so a pack replaces a built-in subrace only when both are the same.

Scenarios:

* **When** `getRecord("spells", "fireball", { rules: "2014" })` runs, **then** it returns the SRD 5.1 Fireball record with bare key `"fireball"`.
* **Given** `"2014"` monsters are not yet loaded, **when** `loadMonsters("2014")` completes, **then** `isMonstersLoaded("2014")` is `true` and `listRecords("monsters", { rules: "2014" })` returns the SRD 5.1 monsters.
* **When** `listRecords("classes", { rules: "2014" })` runs, **then** the loader loads only the `srd51` chunk and does not load `srd52`.
* **Given** a pack with a subrace `"deep"` for the race `"dwarf"` and another `"deep"` for `"gnome"`, **when** `getRecord("subraces", "deep", options, "gnome")` runs, **then** it returns the subrace of the gnome.

## `Built2014`

`Built2014` is the typed computed sheet of a 2014 character.

| Group | Fields |
|---|---|
| Identity | `name`, `race`, `subrace`, `size`, `creatureType`, `background`, `alignment`, `speed`, `speeds`, `darkvision`, and `originSwaps`, the Custom Origin picks. |
| Abilities | `baseAbilities`, `abilityIncreases` (with provenance), `abilityMinimums`, `abilityMinimumBoosts`, `abilities`, `abilityModifiers`. Constants: `STANDARD_ARRAY` `[15, 14, 13, 12, 10, 8]`, 27-point buy (8 to 15), 4d6-drop-lowest, ASI cap 20, manual bounds 1 to 30. |
| Classes, HP, and Hit Dice | `classes`, `classLevels`, `subclasses`, `totalLevel`, `proficiencyBonus`, `hitPointsPerLevel`, `classHitPoints`, `maxHitPoints`, `hitPointDice`. |
| Proficiencies and defenses | `savingThrowProficiencies`, `saveBonuses`, `skillProficiencies`, `expertise`, `skillBonuses`, `passivePerception`, `passiveInvestigation`, `toolProficiencies`, `toolExpertise`, `weaponProficiencies`, `armorProficiencies`, `languages`, `resistances`, `immunities`, `vulnerabilities`, `conditionImmunities`, `limitedConditionImmunities`. |
| Armor Class and attacks | `wornArmor`, `shield`, `armorClassOptions`, `armorClassFormula`, `baseArmorClass`, `armorClass` (with natural-armor formulas such as Lizardfolk `13 + DEX` and Tortle `17`), `initiative`, `attacksPerAction`, `criticalHitMinimum`, `weaponAttacks` (damage dice, versatile dice, off-hand/dual-wield, damage type, display name), `cantripAttacks`, `specialAttacks` (typed melee, ranged, and area geometry). |
| Features and resources | `features` (`id`, `source`, `level`, `pickGroup`, `section`: `"action" | "bonus-action" | "reaction" | "trait"`, evaluated scaled `uses`, evaluated `facts`); `resources` (7 SRD class resources, pack resources, shared pools, option costs, and slot-cost features). |
| Spellcasting | `spellcasting` (ability, `saveDc`, `attackBonus`, `knownMode`: `"schedule" | "all" | "acquire"`, cantrips, known/spellbook/prepared spells, `alwaysPrepared`, `ritualOnly`, `atWill`, `invocationCost`, `castNote`); `innateSpells` (race and feat spells with `saveDc`, `attackBonus`, structured uses, cast notes); separate `spellSlots` (9 levels) and `pactSlots`. |
| Equipment, weight, and magic items | `inventory`, `magicItems`, `attunedItems` (no cap; the app marks more than 3), `itemUses`, `coins` (`cp`, `sp`, `ep`, `gp`, `pp`), `totalGoldValue`, `totalWeight`, `carryingCapacity`, `encumbranceStatus`. |

In the form of a creature, `Built2014` also has `form`: whether the form hovers, its senses with their notes, and the text of a speed or of the senses that the engine cannot read. Without a form, the field is absent.

# 2014 rules

This section specifies the 2014 rules implemented in `packages/engine/src/rules2014/`.

## Base rules, HP, AC, and attacks

ORC-539 implements the 2014 core character calculations:

- Ability scores support Standard Array `[15, 14, 13, 12, 10, 8]`, 27-point buy (8 to 15), 4d6-drop-lowest, and manual entry (bounds `1` to `30`). Ability Score Improvements cap at 20 unless a feature raises the cap.
- `setAbilityScores` throws `MutationError` for a manual score outside `1` to `30`. `evaluate()` clamps imported out-of-range scores to `1..30` and reports a problem.
- Proficiency bonus is `2 + Math.floor((totalLevel - 1) / 4)`.
- Hit points grant the maximum hit die at character level 1 and use `averageHitPoints(die) = die / 2 + 1` in average HP mode. A level whose pick is "average" always counts this number, also when the record stores another one. The engine reconciles per-level and per-class HP and aggregates `hitPointDice` by die size.
- Armor Class computes all valid formulas into `armorClassOptions` and picks the highest default for `baseArmorClass` and `armorClass`. Natural-armor formulas include Lizardfolk (`13 + DEX`) and Tortle (`17`), and Tortle wins when both apply.
- The worn armor and shield follow [Inventory § How the app reads a saved character](inventory.md#how-the-app-reads-a-saved-character): the stored pair, else the old AC pick when it names an option, else the option with the highest AC. On a tie, an option with armor wins.
- `weaponAttacks` computes attack bonuses, damage dice, versatile dice, off-hand/dual-wield lines, magic bonuses, damage types, and display names. It lists only the equipped weapons ([Inventory § Equipped](inventory.md#equipped)).
- There are no weapon hands. The entity keeps a stored main-hand and off-hand weapon, and no rule reads them. Only a light weapon has an off-hand line. Dueling gives its `+2` damage to each melee weapon that is not two-handed, and not to the versatile damage.
- `specialAttacks` emits typed melee, ranged, and area attack geometry.
- `criticalHitMinimum` is the lowest d20 roll of a weapon attack that is a critical hit (ORC-593). It is `20`, and a class feature can lower it with its effect: Improved Critical of the Champion to `19`, and Superior Critical to `18`. The lowest one counts. It does not change the attack roll of a spell.

Scenarios:

* **Given** a level 5 Fighter with 16 Constitution on average HP (d10), **when** `evaluate()` runs, **then** `proficiencyBonus` is `3` and `maxHitPoints` is `10 + 4 * 6 + 5 * 3 = 49`.
* **Given** a character with Lizardfolk (`13 + DEX`) and Tortle (`17`) natural armor and Dexterity 14, **when** `evaluate()` runs, **then** `armorClassOptions` lists both and Tortle `17` wins.
* **Given** a Champion at Fighter level 3, **when** `evaluate()` runs, **then** `criticalHitMinimum` is `19`.
* **Given** a Champion at Fighter level 15, **when** `evaluate()` runs, **then** `criticalHitMinimum` is `18`.
* **Given** a Fighter 20 with no subclass, **when** `evaluate()` runs, **then** `criticalHitMinimum` is `20`.
* **Given** a Longsword and a Dagger (no Two-Weapon Fighting), **when** `evaluate()` runs, **then** `weaponAttacks` lists versatile `1d10` on Longsword, and the Dagger has the modifier in its damage and not in its off-hand damage.
* **Given** a Fighter with Dueling, a Longsword, and a Shield, **when** `evaluate()` runs, **then** the Longsword damage has `+2` and its versatile damage does not, with no stored hands and with an old stored off-hand weapon.
* **Given** Leather armor and Plate in the inventory and no stored worn pair, **when** `evaluate()` runs, **then** the character wears the Plate.
* **When** `setAbilityScores` receives a manual Strength score of `31`, **then** it throws `MutationError`.
* **Given** an imported entity with Strength `0`, **when** `evaluate()` runs, **then** it clamps Strength to `1` and reports a problem.

## Spellcasting and cantrip attacks

ORC-540 implements 2014 spellcasting and structured cantrip attacks:

- Classes use one of three `knownMode` values: `"schedule"` (Bard, Ranger, Sorcerer, Warlock), `"all"` (Cleric, Druid, Paladin), or `"acquire"` (Wizard spellbook).
- Prepared spell count is `Math.max(1, abilityMod + Math.floor(classLevel / factor))`. The `factor` is `1` for Cleric, Druid, and Wizard, and `2` for Paladin.
- Multiclass caster level truncates half-casters and third-casters: `full + Math.floor(half / 2) + Math.floor(third / 3)`.
- The engine exports `SCHEDULES` and `SUBCLASS_SPELL_LEVELS` (`cleric: [1, 3, 5, 7, 9]`, `paladin: [3, 5, 9, 13, 17]`, `warlock: [1, 3, 5, 7, 9]`).
- `spellSlots` (levels 1 to 9) and `pactSlots` stay separate. This removes duplicated `PACT_SLOTS`. Prepared spells read and write directly on the entity (ORC-120).
- Racial and feat spells appear in `innateSpells` with `saveDc`, `attackBonus`, structured uses, and cast notes. This resolves ORC-494 (race spells) and ORC-509 gap 1.
- Invocation spells use structured metadata instead of `INVOCATION_SPELLS`. Mystic Arcanum offers SRD and enabled pack spells of the right level (ORC-494). Data fields mark at-will, ritual-only, and always-prepared spells instead of qualifier regexes.
- `cantripAttacks` emits structured rows for class, racial, and feat cantrips with attack roll or save, damage dice, and damage type. Each row tracks character-level tiers at levels 1, 5, 11, and 17 and feature bonuses such as Agonizing Blast (ORC-509).

Scenarios:

* **Given** a Paladin 3 / Wizard 2 multiclass character, **when** `evaluate()` runs, **then** multiclass caster level is `3` and `spellSlots` matches a level-3 full caster.
* **Given** a Warlock 5 / Sorcerer 3 character, **when** `evaluate()` runs, **then** `spellSlots` holds level-3 Sorcerer slots and `pactSlots` holds two 3rd-level Pact Magic slots separately.
* **Given** a level 5 Tiefling with Charisma 14, **when** `evaluate()` runs, **then** `innateSpells` holds Thaumaturgy, Hellish Rebuke (2nd-level), and Darkness with `saveDc` `13` and `attackBonus` `+5`.
* **Given** a Warlock 5 with Eldritch Blast, Charisma 18, and Agonizing Blast, **when** `evaluate()` runs, **then** `cantripAttacks` reports two beams of `1d10 + 4` force damage.
* **Given** a Warlock 11 with a pack that adds a 6th-level Warlock spell, **when** `evaluate()` runs, **then** Mystic Arcanum (6th level) offers SRD 5.1 and pack spells.

## Classes, subclasses, level tables, and class resources

ORC-240 implements all 12 SRD 5.1 classes and their 12 SRD subclasses from level 1 to level 20:

- Every class keeps exact DMV keys, selection order, multiclass prerequisites, proficiencies, and starting equipment.
- `Built2014.resources` produces all 7 SRD class resources natively:
  - Barbarian Rage, Bard Bardic Inspiration, Cleric and Paladin shared Channel Divinity.
  - Druid Wild Shape, Monk Ki, and Sorcerer Sorcery Points.
- Resources support shared pools (`shared/<key>` takes the larger maximum across classes), option costs (`fixed`, `chosen`, `slot`), and slot-cost features (Paladin Divine Smite, Ranger Primeval Awareness).
- `Built2014.features` carries `id`, `source`, `level`, `pickGroup`, and `section` (`"action" | "bonus-action" | "reaction" | "trait"`). It also carries evaluated scaled `uses` (`ability`, `proficiency`, `level`, and `table` with `"unlimited"`, `times`, `plus`, and `min`). An amount that evaluates to 0 or less gives a feature with no `uses`.
- A subclass can give the same selection at more than one level. The picks then share one `pickGroup`, and each picked feature has the lowest of those levels as its `level`.
- A Ranger's favored enemy with only one language in its list gives that language with no choice (ORC-243). The lists are those of Pubdoor-clj. They are not the SRD 5.1 statistics for each enemy: gnolls and lizardfolk also have Abyssal, and constructs have Modron (ORC-622). SRD 5.1: "you also learn one language of your choice that is spoken by your favored enemies, if they speak one at all".
- The uses of Divine Sense are 1 plus the Charisma modifier with no minimum, as SRD 5.1 gives them (ORC-243).

Scenarios:

* **Given** a Cleric 6 / Paladin 3 character, **when** `evaluate()` runs, **then** `resources` merges Channel Divinity under `shared/channel-divinity` with maximum `2`.
* **Given** a level 20 Barbarian, **when** `evaluate()` runs, **then** the Rage resource has maximum `"unlimited"`.
* **Given** a level 5 Paladin, **when** `evaluate()` runs, **then** Divine Smite appears as a slot-cost feature linked to spell slots rather than a counted pool.
* **Given** a level 3 Champion Fighter with a Fighting Style, **when** `evaluate()` runs, **then** each feature carries `id`, `source`, `level`, `pickGroup`, and `section`.
* **Given** a Ranger whose favored enemies are goblins and kobolds, **when** `evaluate()` runs, **then** the character knows Goblin and Draconic with no pick of a language.
* **Given** a Paladin with Charisma 8, **when** `evaluate()` runs, **then** Divine Sense is on the sheet with no uses.
* **Given** a homebrew subclass that gives one selection at levels 3 and 7, **when** `evaluate()` runs for a level 7 character with both picks, **then** both picked features have `level: 3`.

### The facts of a feature

`Feature2014.facts` is a list of `{ label, value }`: the numbers of the feature for this character (ORC-543). The text of a feature is the SRD text and does not change, so each number that depends on the character is a fact. A value that is the same at each level and for each character is not a fact, because the text gives it.

- The class records hold the facts as data (`facts` on a feature, on an option of a choice, and on an invocation). The scripts in `packages/engine/scripts/` write them, and `evaluate()` computes the values.
- A fact has a label and steps by class level, as a fact of a resource has. A step can hold a number: `{n}` shows it, and `{+n}` shows it with its sign.
- The number is a sum of a constant, a multiple of the class level, a share of the proficiency bonus and the modifier or score of an ability. With more than one ability it takes the highest. It can round up and can have a minimum.
- A choice whose picks have no feature of their own can name a feature with `pickFact` (`feature`, `label`). The names of the picks are then one fact of that feature. The favored enemies and terrains of the Ranger and the land of the Circle of the Land use it.
- A fact with no step at the current level is not in the list. A feature with no facts has no `facts`.

Scenarios:

* **Given** a level 11 Rogue, **when** `evaluate()` runs, **then** Sneak Attack has the fact "Extra damage" with `6d6`.
* **Given** a level 5 Cleric with Wisdom 16, **when** `evaluate()` runs, **then** Turn Undead has the fact "Save DC" with `14`.
* **Given** a Cleric at level 11 and at level 20, **when** `evaluate()` runs, **then** the fact "Chance of success" of Divine Intervention is `11%` and `100%`.
* **Given** a level 6 Ranger with the picks Forest and Coast, **when** `evaluate()` runs, **then** Natural Explorer has the fact "Favored terrains" with `Forest, Coast`.
* **Given** a level 5 Wizard, **when** `evaluate()` runs, **then** Arcane Recovery has the fact "Max slot levels to recover" with `3`.
* **Given** a level 5 Barbarian and a level 5 Fighter, **when** `evaluate()` runs, **then** only the Extra Attack of the Fighter has the fact "Attacks".

### Uses for each turn

A feature that works one time in each turn, such as Sneak Attack or Divine Strike, has `uses` with the recharge `turn`. The play state does not count them: `playCounts` has no entry for them, and no rest changes them.

Scenarios:

* **Given** a level 1 Rogue, **when** `evaluate()` runs, **then** Sneak Attack has `uses` with the recharge `turn`, and `playCounts` has no count for it.

### Limited condition immunities

`limitedConditionImmunities` holds an immunity to a condition from some sources only, as `{ condition, against }`. Nature's Ward gives immunity to charmed and frightened by elementals or fey. Such a condition is not in `conditionImmunities`, so the character can still get it.

Scenarios:

* **Given** a level 10 Circle of the Land Druid, **when** `evaluate()` runs, **then** `limitedConditionImmunities` has charmed and frightened against "elementals or fey", and `conditionImmunities` has neither.

## Races, subraces, backgrounds, feats, invocations, boons, and monsters

ORC-541 implements all remaining SRD 5.1 character options and lazy-loaded monsters:

- All 9 SRD 5.1 races and their subraces, with Standard Human (`+1` to all six abilities) and Variant Human.
- Dragonborn Breath Weapon computes damage tiers (`2d6` at level 1, `3d6` at 6, `4d6` at 11, `5d6` at 16). It also computes save DC (`8 + CON + proficiency`) and `short-rest` recharge (ORC-495).
- The Acolyte background provides structured choices for starting equipment, with a holy symbol choice.
- The Grappler feat, all SRD 5.1 Eldritch Invocations with prerequisites, and all 3 Pact Boons (Chain, Blade, Tome).
- The darkvision of a subrace replaces the darkvision of its race, even when it is shorter.
- Lazy-loaded `srd51-monsters.json` for Wild Shape, Find Familiar, and compendium lookup.
- A pack monster can miss values that the engine needs, such as the Armor Class or the challenge rating. The converter fills them in, and the optional list `absent` of the record names them, so that a stat block leaves them out. A value that the converter cannot read is absent too. Hit points without a mean are the average of the dice, and are not absent; `hitDice` is absent alone when the pack has the mean without the dice. An SRD record has no `absent` (ORC-655).

Scenarios:

* **Given** a level 11 Red Dragonborn with Constitution 14, **when** `evaluate()` runs, **then** Breath Weapon has `4d6` fire damage, save DC `14`, and `short-rest` recharge.
* **Given** a Standard Human with base abilities `[10, 10, 10, 10, 10, 10]`, **when** `evaluate()` runs, **then** every final ability score is `11`.
* **Given** a Warlock 3 with Pact of the Tome, **when** `evaluate()` runs, **then** Book of Ancient Secrets is available and Thirsting Blade has unmet prerequisites.
* **Given** a race with darkvision 120 and a subrace with darkvision 60, **when** `evaluate()` runs, **then** `darkvision` is 60.
* **Given** a Druid 2 before `loadMonsters("2014")` runs, **when** `needsMonsters(entity, { rules: "2014" })` runs, **then** it returns `true` and does not load `srd51-monsters.json`.
* **Given** a pack monster with a name only, **when** the converter reads it, **then** its Armor Class is 10 and its challenge rating is 0, and `absent` names `armorClass`, `challenge` and each other value that the converter filled in.
* **Given** a pack monster that has each value, but with the size "vast" and the Wisdom 40, **when** the converter reads it, **then** `absent` is `["size", "wis"]`.
* **Given** hit points with the dice `2d6 + 2` and no mean, **when** the converter reads them, **then** the mean is 9 and `absent` does not name the hit points.
* **Given** a pack monster that has each value, but only the mean 9 for its hit points, **when** the converter reads it, **then** `absent` is `["hitDice"]`.
* **Given** the monsters of the SRD, **when** `loadMonsters2014()` runs, **then** no record has `absent`.
* **Given** a browser in which the import of `srd51-monsters.json` failed, **when** `loadMonsters2014()` runs again with a connection, **then** the monsters load. Chrome keeps the failure of an import until the page reloads, so the engine then reads the file with a plain request.

## Magic item charges, uses, and attunement

ORC-539 implements the magic-item rules settled in ORC-527[^orc-527] and reuses the attunement rules from ORC-258.[^engine-2024]

- Attunement follows [Inventory § Attuned](inventory.md#attuned). It has no cap: the effects of each attuned item apply. `MAX_ATTUNED_ITEMS_2014 = 3` is the number that the app compares with the count for its mark.
- An item with `attunement: true` applies its effects and traits only while it is attuned. It is attuned when its stored flag is on, also when the attunement list does not name it. With the flag off it is not attuned. With no flag, the list decides.
- A prerequisite of an attuned item, such as a class, that the character does not meet is a problem in `problems`. The effects still apply.
- A magic item that is not equipped has no effects. It stays in `inventory` with its weight and its uses.
- Item uses on SRD magic items and gear have five fields:
  - `unit`: the use unit, such as `"charge"`.
  - `amount`: uses per copy (a roll takes the highest result).
  - `recharge`: `"short-rest" | "long-rest" | "dawn" | "turn" | "none"` or short text such as `"7 days"`.
  - `recover`: `"all"`, a number, or a roll such as `"1d6 + 1"`.
  - `options`: named actions, each with a fixed cost, a chosen cost, or its own uses.
- An item can have uses with only `options`, and an amount or a `recover` of `0`. A stored cost of `"choice"` reads as `"chosen"`.
- A separate `consumed: boolean` ("used up") flag marks 49 single-use magic items and 17 mundane gear items:
  - Acid, Alchemist's fire, Antitoxin, Arrow, Blowgun needle, Crossbow bolt
  - Sling bullet, Firearm bullet, Ball bearings, Caltrops, Candle, Holy water
  - Oil, Basic poison, Potion of healing, Rations, Torch
- Healer's kit has `10` uses and `recharge: "none"`. Together with the 17 consumed items, this gives 18 gear records total.
- Item uses resolve in strict four-level precedence:
  1. The uses by hand in `orc-alchemy.items/facts`, which replace the uses of the source as a whole.
  2. Custom item fields.
  3. Keys on a homebrew magic item (`orc-alchemy.items/uses`).
  4. Built-in SRD data in `srd51.json` (and `srd52.json` for 2024).
- Engine item features split into three groups from ORC-527:
  - **21 counted engine entries** are replaced by item uses. These are the 10 Dragon Scale Mails, Cape of the Mountebank, Circlet of Blasting, Cloak of Arachnida, Cloak of the Bat, Eyes of Charming, plus the 6 non-SRD items when present.
  - **2 counted engine entries** stay as text with no count because their engine counts are not item charge counts. These are Staff of the Magi (Spell Absorption has no limit in SRD text) and Boots of Speed (10-minute time budget).
  - **25 uncounted item entries** stay as traits in `features` with the item as their Feature source.
- `srd51.json` fixes the 7 `@pubdoor/dmv` item data errors from ORC-527:
  - Eyes of Charming: 3 charges, all back at dawn.
  - Staff of the Magi: Spell Absorption is unlimited.
  - Boots of Speed: 10-minute time budget.
  - Wand of the War Mage `+1`/`+2`/`+3`: `description` key.
  - Cloak of Arachnida: fixed spelling.
  - Staff of Charming: fixed text.
  - 10 Dragon Scale Mails: distinct feature IDs.
- Non-SRD items (Driftglobe, Sending Stones, Rod of the Pact Keeper `+1` to `+3`, Cloak of Invisibility) stay out of `srd51.json` under the SRD license. When the app converts a saved character or imports an old character file, each of them turns into a custom item with the name, quantity, notes and spent count of the old one, unless a user pack supplies the key (decided 2026-12-25; ORC-242 and ORC-543 build it). An entity that still names one without a conversion reports an unresolved item.
- The identities and the keys of the record are those of [Inventory § The identity of an item](inventory.md#the-identity-of-an-item) and [§ The record](inventory.md#the-record). Spent counts use the IDs `item/<identity>` and `item/<identity>/<option key>`.
- `inventory` has one row for each identity. The `picked` facts change the quantity or the equipped state of an item from a starting equipment pick, or remove it. For an item that is both stored and picked, `picked.quantity` sets the quantity of the row, and the stored flag stays. The contents of a stored pack add to the row of the same item, so 3 torches and an Explorer's Pack give 13.
- An item that needs attunement is in use only when it is attuned: until then its row is not equipped, a weapon has no attack row, and an armor is not worn.

Four data checks from ORC-527 verify `srd51.json` item uses:

1. Each record matches an existing item key.
2. Each number, roll, and option name matches the SRD text. Cube of Force and Necklace of Prayer Beads cite SRD lines because DMV text omitted their tables.
3. Each of the 167 items with uses has a record or appears on the text-only list with a reason.
4. The item text-suggestion rules agree with the record for each supported text pattern.

Scenarios:

* **Given** a character attuned to 3 items, **when** the player attunes a 4th item, **then** `attunedItems` has 4 keys, the effects of the 4th item apply, and `evaluate()` reports no problem about the limit.
* **Given** a Ring of Protection with its stored flag on and an empty attunement list, **when** `evaluate()` runs, **then** the ring is attuned and gives `+1` AC.
* **Given** an Armor of Resistance with its flag off, **when** `evaluate()` runs, **then** the character has no resistance from it and the armor stays in `inventory`.
* **Given** a Fighter attuned to an item that needs a Wizard, **when** `evaluate()` runs, **then** the effects apply and `problems` names the prerequisite.
* **Given** Eyes of Charming with a 5-charge override in `orc-alchemy.items/facts`, **when** `evaluate()` runs, **then** `itemUses` uses `5` instead of the SRD value `3`.
* **Given** a Staff of the Magi, **when** `evaluate()` runs, **then** `itemUses` holds its charges and options, and Spell Absorption stays uncounted in `features`.
* **Given** a Potion of healing and a Healer's kit, **when** `evaluate()` runs, **then** Potion of healing has `consumed: true` and Healer's kit has `10` uses (`recharge: "none"`).
* **Given** a saved character with `driftglobe` and no pack that defines it, **when** `evaluate()` runs, **then** the character loads and `problems` reports an unresolved item.

## Equipment weight, carrying capacity, and coinage

ORC-539 implements the weight, carrying capacity, and coinage rules settled in ORC-528.[^orc-528]

- `totalWeight` sums `weight * quantity` across every item in `inventory` (equipped or not, custom items, and starting equipment picks) plus coin weight. A changed quantity of a pick counts, and a removed one does not.
- Per-unit ammunition weight equals bundle weight divided by bundle count. For example, 1 Arrow weighs `0.05` lb.
- A pack counts the weight of its contents once. When a pack expands into item rows, the container row adds `0`.
- Items with no weight add `0` and display a dash. SRD and homebrew items have no manual weight override; only custom items have a weight field. Homebrew magic weapons and armor inherit their base item weight.
- `srd51.json` adds the missing SRD 5.1 weights: Shield (`6` lb.), the 7 magic shields, 23 tools and kits, and 10 musical instruments.
- `srd51.json` adds the missing SRD 5.1 costs in gp (1 sp = `0.1` gp, 1 cp = `0.01` gp): 13 armor items, 37 weapons, and 45 equipment items (7 packs, 35 tools, kits, and instruments, and 3 items that SRD 5.1 prices under another name: Costume, Holy Symbol, and Prayer Book). A bundle item keeps the bundle price. The keys that SRD 5.1 gives no cost (`SRD51_NO_COST_KEYS`) keep no cost. `firearm-bullet` keeps its DMV cost. Magic items get no cost; only the costs that DMV gives stay. `srd51-costs.test.ts` checks each cost against the SRD 5.1 tables.
- `coins` holds five non-negative integer counts: `cp`, `sp`, `ep`, `gp`, and `pp`. The entity stores them as items of the `treasure` list, as saved characters do, and `setCoins`, `addCoins`, and `subtractCoins` change those items. Fifty coins of any type weigh `1` lb., and gems weigh `0`. `totalGoldValue` uses `COIN_GP` (`cp: 0.01`, `sp: 0.1`, `ep: 0.5`, `gp: 1`, `pp: 10`). Coin mutations refuse any change below `0` and never convert other coin types.
- `carryingCapacity` equals `effectiveStrength * 15 * sizeFactor`. The `sizeFactor` values are Tiny `0.5`, Small `1`, Medium `1`, Large `2`, Huge `4`, and Gargantuan `8`. Carrying size starts at the race size and accepts a per-character `carryingSizeOverride` (for traits such as Powerful Build).
- Under the base rule, `encumbranceStatus` is `"over-capacity"` only when `totalWeight > carryingCapacity`. With the 2014 `variantEncumbrance` flag enabled, thresholds are `"encumbered"` (`> 5 * STR * sizeFactor`), `"heavily-encumbered"` (`> 10 * STR * sizeFactor`), and `"over-capacity"` (`> 15 * STR * sizeFactor`). Both marks are informational and change no speed or roll values.
- For 2024 characters, SRD 5.2.1 uses the same coin weight and carrying capacity table. It omits variant encumbrance, and Goliath Powerful Build starts carrying size one step larger.

Scenarios:

* **Given** a Medium character (Strength 10) with 20 Arrows (`1` lb.), 1 Shield (`6` lb.), and 100 gp (`2` lb.), **when** `evaluate()` runs, **then** `totalWeight` is `9` and `carryingCapacity` is `150`.
* **Given** a Medium character with Strength 10 and `150` lb. of gear, **when** `evaluate()` runs under the base rule, **then** `encumbranceStatus` is `"normal"`.
* **Given** a Medium character with Strength 10 and `150.05` lb. of gear, **when** `evaluate()` runs under the base rule, **then** `encumbranceStatus` is `"over-capacity"`.
* **Given** a Medium character (Strength 10) with `101` lb. and `variantEncumbrance: true`, **when** `evaluate()` runs, **then** `encumbranceStatus` is `"heavily-encumbered"` and walking speed stays unchanged.
* **Given** a Medium character with `carryingSizeOverride: "large"` and Strength 14, **when** `evaluate()` runs, **then** `carryingCapacity` is `420`.
* **Given** a character with `5` gp, **when** a coin mutation subtracts `6` gp, **then** the engine refuses the mutation and leaves other coin types unchanged.

## Custom Origin and editable built-in records

ORC-139 implements Custom Origin and lookup of editable built-in records natively in `rules2014`:

- Custom Origin acts as a first-class overlay on any 2014 SRD or homebrew race. A player can move racial ability bonuses (with no stack on one ability and no move of negative penalties). A player can also swap languages, skills, tools, and weapons (for weapons or tools).
- The overlay applies as selections and modifiers. It does not clone the race and does not drop subrace or ancestry choices. All Custom Origin labels use original text rather than Tasha's text.
- Each value that can change is a **slot**: one optional selection with the tag `custom-origin` and the key `custom-origin-<kind>-<value>`, for example `custom-origin-ability-dex`, under the race or the subrace that gives the value. A second increase of one record on the same ability adds `-2` to the key. The options have the key of the new value, and a tool in the slot of a weapon has the key `tool:<key>`. There is no switch for the overlay: a race with no pick in its slots is the plain race. A pick takes the place of the race's value, and `Built2014.originSwaps` lists it. Removing the pick puts the value back. When another slot had moved to that value, that slot goes back too.
- A pick from a list that does not offer every value of its kind has a slot under the pick. Thus the tool of a Dwarf can become any tool, as in the dialog that the app has today. A pick in a pool that sources share has no slot, because it can belong to another source.
- In a slot, an ability that another increase of the race or subrace holds, a penalty included, is not available. A language or proficiency that the character has from any source is not available either. In the same way, a value that a slot holds is not available in a pool of abilities, languages, skills or tools. An option that a race lists by itself stays available, and a pick of it puts the slot back.
- `editableRecord(type, key, options, as?)` in the facade returns any race, subrace, background, or feat in the exact editable record schema of `characterCustom`, as a deep copy. Under the same key, the copy takes the place of the original and every pick stays. With a new key and name in `as`, a race copy names its original in `copyOf`, so that it offers the same subraces with their choices. A copy of a copy names the first race, because the copy between them can leave the character. It does not offer the subraces that only that copy has.
- `storedRecordOf(type, record, content)` in `@orc-alchemy/engine/2014/orcbrew` gives a race, a background or a feat as an item of a stored pack, for the forms of the app. It is the reverse of the converter for the fields that these forms hold. A field that a form cannot hold is not in the item.
- A stored copy names its original in the key `:orc-alchemy.content/copy-of` (`COPY_OF`). The converter gives such a copy the part of its original that the stored form cannot hold: the other choices, the advantages on saving throws, the breath weapon and the uses of the spells. The values that a form holds come from the copy alone, so a value that the player removes is not there. A race copy gets `copyOf` from the same key, thus it offers the subraces of its original. A copy of a pack option also has the name of the pack in `:orc-alchemy.content/copy-of-pack` (`COPY_OF_PACK`). It takes no part from a record, so with the pack off it does not take those of an SRD option with the same key.
- `pickCopy(entity, path, copyKey, before, after)` moves the pick of an option to its copy. The picks under it stay, also the swaps of Custom Origin. A pick that the copy does not offer goes, and so does a pick of a shared pool that has no place left. A pick that was not offered before the copy stays. The result lists the picks that went. For a background whose copy has other items or coins, the starting equipment becomes that of the copy.
- `copiedId(path, copyKey)` gives the id that a feature, an attack or a count of the option has on the copy: `race/dragonborn/breath-weapon` becomes `race/dragonborn-custom/breath-weapon`. The app changes the ids of the spent uses, of the closed entries and of the organization with it when it saves a copy, so a spent use stays spent.
- `clearChoice(entity, path, optionKey, options)` removes a pick from a selection that needs a choice, such as a subrace. The selection is then open.
- When a change puts picks over the maximum of a shared pool, those that repeat a fixed value go first ([Cascade-safe mutations](#cascade-safe-mutations-and-previewchange)). Thus a pick that repeats a value does not cost the character another pick.

Scenarios:

* **Given** a High Elf with Custom Origin, **when** the player moves `+2` Dexterity to Constitution, **then** Constitution gains `+2`, Dexterity gains `0`, and High Elf choices stay intact.
* **Given** a race with `+2` Strength and `+1` Constitution under Custom Origin, **when** the first bonus goes to Strength, **then** the second bonus cannot pick Strength.
* **Given** a homebrew race with a `-2` Intelligence penalty under Custom Origin, **when** `evaluate()` builds Custom Origin options, **then** the negative penalty cannot move.
* **When** the caller requests an editable copy of built-in `"elf"`, **then** the engine returns a valid `characterCustom` record with all traits, proficiencies, and choices intact.
* **Given** a Half-Orc with `+2` Strength moved to Dexterity and `+1` Constitution moved to Strength, **when** the player removes the pick for Strength, **then** both increases are back in their own place.
* **Given** an Elf with a class or background that gives Insight, **when** `evaluate()` builds the slot of Perception, **then** Insight is not available in it.
* **Given** a Half-Elf with Elvish moved to Draconic, **when** `evaluate()` builds the Languages choice, **then** Draconic is not available in it.
* **Given** a Dwarf with smith's tools, **when** the player opens the slot of that pick, **then** every other tool that the character does not have is available.
* **Given** a copy of the Dwarf with a new key in `characterCustom`, **when** the character selects it, **then** Hill Dwarf is an option of its Subrace selection.
* **Given** a stored copy of the Dragonborn with `:orc-alchemy.content/copy-of :dragonborn`, **when** the converter reads it, **then** the race has the Draconic Ancestry choice with the Breath Weapon of each option.
* **Given** a stored copy of the Elf without the skill Perception, **when** the converter reads it, **then** the race does not give Perception.
* **Given** a stored race copy with no `:orc-alchemy.content/copy-of`, **when** the converter reads it, **then** the race has only what the item holds.
* **Given** a Hill Dwarf with a moved increase, **when** `pickCopy` moves the pick to a copy with no edits, **then** the subrace and the swap stay, and `removed` is empty.
* **Given** a Human with the picks Common, Elvish and Draconic, two of them from the background, **when** the player selects Half-Orc, **then** only the pick of Common goes.

# Play-state rules

`packages/engine/src/play/` has pure, edition-aware play-state functions for `"2014"` and `"2024"` (ORC-542). A transition, such as `damage` or `castSpell`, takes the play state and gives the next one, with the facts that the app needs for its texts: an outcome, a DC, a reason. A query, such as `playValues` or `castEligibility`, gives facts and changes nothing. Both take the character (`{ rules, built }`) when a rule needs it. No function gives a user-facing text. UI copy, layout, and toast strings stay in [Sheet interactivity spec](sheet-interactivity.md), [Spells panel spec](spells-panel.md), and [Features and traits spec](features-and-traits.md).

## Play-state schema

`packages/engine` owns the typed `PlayState` schema:

- `currentHp`, `tempHp`, `deathSaves` (`{ successes, failures }`), `hitDiceSpent` (keyed by die, such as `"d10"`).
- `spent` (keyed by feature, resource, item, or spell ID with no Transit `escapeKey`). A spell with uses of its own has the ID `class/<class>/<source>/<spell>`, `innate/<source>/<spell>`, or in 2024 `spell/<source>/<spell>`. The use of an invocation is under the ID of its feature. `playCounts` lists each count with its amount and what each rest gives back.
- `slotsSpent` (`{ regular, pact }`: the regular spell slots by level, and the Pact Magic slots apart from them).
- `concentration`, `conditions`, `exhaustion` (`0` to `6`), `inspiration`.
- `form`, optional: the form of a creature that the character is in ([Wild Shape § The form in the play state](wild-shape.md#the-form-in-the-play-state)).

The entity keeps what a build reads: the coins (items of the treasure list), and in `values` the prepared spells, the item facts, the size, the variant encumbrance and the worn pair. `PlayState` does not repeat them. The type and `initialPlayState` are in `src/play/state.ts` (ORC-242).

Scenarios:

* **When** `initialPlayState(built)` runs, **then** `currentHp` equals `built.maxHitPoints`, `tempHp` and `exhaustion` are `0`, `spent` is empty, and `slotsSpent` separates regular and pact slots.
* **Given** a `spent` key `"item/magic-items/wand-of-magic-missiles"`, **when** play state serializes and parses as JSON, **then** the key round-trips unchanged with no `escapeKey`.

## Exhaustion and conditions

Exhaustion and condition rules branch on `rules: "2014" | "2024"`:

- `"2014"` exhaustion:
  - Level 1 gives disadvantage on ability checks.
  - Level 2 halves speed.
  - Level 3 adds disadvantage on attack rolls and saving throws.
  - Level 4 halves max HP (`Math.floor(max / 2)`), and clamps and stores `currentHp` when exhaustion moves from `< 4` to `>= 4`.
  - Level 5 sets speed to `0`, and level 6 causes death.
- `"2024"` exhaustion: each level applies `-2 * level` to D20 Tests (ability checks, attack rolls, saving throws) and `-5 * level` ft. to speed. Level 6 causes death.
- In both editions, level 6 ends concentration, and it changes no hit points and no death saves.
- `SPEED_ZERO` conditions are `grappled`, `paralyzed`, `petrified`, `restrained`, and `unconscious`, and in `"2014"` also `stunned`. SRD 5.2.1 does not set the speed of a Stunned creature to 0.
- `INCAPACITATING` conditions are `incapacitated`, `paralyzed`, `petrified`, `stunned`, and `unconscious`.
- `currentHp === 0` applies Unconscious automatically unless the character is dead (`deathSaves.failures === 3` or `exhaustion === 6`).
- `Built.conditionImmunities` marks immune conditions with the `"immune"` note in the condition menu, and still lets the user add them. The API also derives active roll disadvantages.
- `playValues` gives the speeds with the cause of their change. The lowest result wins. Of two causes with the same result, death comes first, then the conditions in the order of the menu, then exhaustion.

Scenarios:

* **Given** a `"2014"` character (`maxHitPoints: 35`, `currentHp: 30`) at exhaustion `3`, **when** exhaustion rises to `4`, **then** effective max HP is `17` and `currentHp` clamps to `17`.
* **Given** a `"2024"` character with speed `30` at exhaustion `3`, **when** derived play values compute, **then** D20 Tests take `-6`, speed is `15` ft., and max HP stays unchanged.
* **Given** a character with speed `30` and the condition `stunned`, **when** derived play values compute, **then** speed is `0` in `"2014"` and `30` in `"2024"`.
* **Given** a character with active `concentration`, **when** exhaustion rises to `6`, **then** `concentration` clears to `null`, and `currentHp` and `deathSaves` do not change.
* **Given** a `"2014"` character with speed `30` at exhaustion `5` and the condition `grappled`, **when** derived play values compute, **then** speed is `0` with the cause `grappled`.
* **Given** a character with `"poisoned"` in `Built.conditionImmunities`, **when** the condition menu builds, **then** Poisoned has the `"immune"` note and can still be added.
* **Given** a character with `currentHp: 0` and `deathSaves.failures: 3`, **when** derived conditions compute, **then** the character is Dead and does not gain automatic Unconscious.

## Concentration

Concentration save DC branches by edition:

- `"2014"`: `Math.max(10, Math.floor(damage / 2))` (uncapped).
- `"2024"`: `Math.min(30, Math.max(10, Math.floor(damage / 2)))`.

Concentration ends automatically at `0` HP of the character (for a form at `0`, see [Wild Shape § At 0 hit points](wild-shape.md#at-0-hit-points)), when an `INCAPACITATING` condition is added, at exhaustion level 6, or on Long Rest. When a character casts a new concentration spell, the cast helper reports a conflict before replacement.

Scenarios:

* **Given** a `"2014"` character with active `concentration`, **when** `concentrationSaveDc(70, "2014")` runs, **then** the save DC is `35`.
* **Given** a `"2024"` character with active `concentration`, **when** `concentrationSaveDc(70, "2024")` runs, **then** the save DC caps at `30`.
* **Given** a character with active `concentration`, **when** `stunned` is added, **then** `concentration` clears to `null`.
* **Given** a character with active `concentration`, **when** damage drops `currentHp` to `0`, **then** `concentration` clears to `null`.
* **Given** a character with `concentration: "bless"`, **when** `castSpell` runs for Hold Person without confirmation, **then** it reports a concentration conflict and keeps `"bless"`.
* **Given** a character with `concentration: "bless"`, **when** `castSpell` runs for Hold Person with confirmation, **then** `concentration` becomes `"hold-person"`.

## Hit points, death saves, and Hit Dice

A character in the form of a creature is the exception: damage, healing, Set HP and Hit Dice work on the form, and at `0` the form ends and the damage that is left goes to `currentHp` ([Wild Shape § Hit points in a form](wild-shape.md#hit-points-in-a-form) and [§ At 0 hit points](wild-shape.md#at-0-hit-points)).

- Damage subtracts from `tempHp` first, then `currentHp` (floored at `0`). Overflow damage greater than or equal to effective max HP (halved under 2014 exhaustion `>= 4`) causes instant death (`deathSaves.failures = 3`).
- Damage taken at `0` HP adds `1` death-save failure (`2` on a critical hit) and clears Stable.
- Healing caps at effective max HP, clears `deathSaves`, and works even from Dead. Healing of 0 changes nothing. A character with a maximum of 0 has no class, or its class is missing: no rule changes its hit points.
- Set HP caps at effective max HP and clears `deathSaves` when the new HP is above `0`. Set `tempHp` replaces the current value, and `0` clears it.
- Hit Die healing adds `Math.max(0, roll + conModifier)` in `"2014"`, and `Math.max(1, roll + conModifier)` in `"2024"`. A Hit Die spend heals and increments `hitDiceSpent`. A Hit Die regain decrements `hitDiceSpent` and leaves HP unchanged.

Scenarios:

* **Given** a character with `currentHp: 10`, `tempHp: 5`, and effective max HP `20`, **when** `12` damage applies, **then** `tempHp` becomes `0` and `currentHp` becomes `3`.
* **Given** a `"2014"` character at exhaustion `4` (`maxHitPoints: 20`, effective max `10`, `currentHp: 4`), **when** `14` damage applies, **then** `currentHp` is `0` and `deathSaves.failures` is `3`.
* **Given** a character at `0` HP with `1` failure, **when** a critical hit deals damage, **then** `deathSaves.failures` becomes `3`.
* **Given** a character with Constitution modifier `-2`, **when** `spendHitDie` runs on a d6 with roll `1`, **then** healing is `0` in `"2014"` and `1` in `"2024"`, and `hitDiceSpent` increments by `1`.

## Short Rest, Long Rest, and Dawn

- **Short Rest**: supports optional Hit Dice spend, restores Pact Magic slots, and restores short-rest features and resources. It also supports structured class recovery from `Built.shortRestRecoveries` rather than feature-name checks: each entry names the class, and the feature whose use the recovery spends. In `"2014"` the entry comes from the `shortRestRecovery` effect of the feature, and in `"2024"` from the hook `slot-recovery` ([2024 content format § Hooks](2024-content-format.md#hooks)). Arcane Recovery (Wizard) restores up to `Math.ceil(wizardLevel / 2)` non-pact slot levels up to 5th level, and Natural Recovery (Circle of the Land Druid) has the same limits.
- **Long Rest**: restores `currentHp` to effective max HP, clears `tempHp`, `deathSaves`, and `concentration`, and restores all regular and pact slots. It restores short-rest and long-rest features and resources (a count with a rule for both rests uses the one that gives back more) and restores dawn items when the Dawn flag is true. Hit Dice regain branches by edition: `"2014"` regains `Math.max(1, Math.floor(total / 2))` largest die first, and `"2024"` regains all Hit Point Dice. `exhaustion` drops by `1` when the food-and-water flag is true, while conditions and Inspiration stay unchanged.
- **Dawn**: restores dawn features, dawn resources, and dawn magic items with fixed amounts, `"all"`, or roll amounts from the user.

Scenarios:

* **Given** a level 5 Wizard with spent slots, **when** Short Rest runs Arcane Recovery, **then** it recovers up to `3` non-pact slot levels and refuses 6th-level or pact slots.
* **Given** a level 6 Circle of the Land Druid with a spent slot, **when** Short Rest runs Natural Recovery, **then** the slot comes back and the feature is spent until a Long Rest, in both editions.
* **Given** a `"2024"` level 1 Fighter with 2 spent uses of Second Wind, **when** Short Rest runs, **then** 1 use comes back, and **when** Long Rest runs, **then** all come back.
* **Given** a `"2014"` Fighter 3 (d10) / Wizard 2 (d6) with 5 Hit Dice spent, **when** Long Rest runs, **then** it regains `2` d10 Hit Dice first.
* **Given** a `"2024"` character with 5 spent Hit Point Dice, **when** Long Rest runs, **then** it regains all 5 Hit Point Dice.
* **Given** a Wand of Magic Missiles (`4` of `7` charges spent), **when** Dawn runs with roll `3`, **then** spent charges drop to `1`.

## Spell casting, preparation, and upcasting

- Cast eligibility checks regular slots, Pact Magic slots, innate uses, feature uses, invocation spells, Mystic Arcanum, ritual-only spells, and at-will spells. Each cast consumes the chosen slot or use and returns a single-step undo snapshot. Slot-cost features (Divine Smite, Primeval Awareness) spend slots through the same API.
- Each Mystic Arcanum spell has a use of its own, as in SRD 5.1. The old app had one count for the feature. The import gives that count to the arcanum spells, the lowest level first.
- In `"2014"`, a spell that a race gives with uses casts only with its use. In `"2024"`, a granted spell with uses can cast with a slot too.
- In `"2024"`, a prepared Ritual spell, and a Ritual spell in a spellbook, can cast with no slot. A `"2014"` character has the ritual cast only for its ritual-only spells: `Built2014` does not say which classes have Ritual Casting, and the sheet has no ritual cast ([Sheet interactivity § Out of scope](sheet-interactivity.md#out-of-scope)).
- Prepared-spell classification tags each spell as `"can-change"`, `"always"`, `"known"`, or `"cantrip"`. It reports prepared count status as `"under"`, `"at"`, `"over"`, or `"no-limit"`.
- Upcasting computes scaled dice, target counts, hit points, or Challenge Rating from the higher-level text of the spell, in the words of either edition ("for each slot level above 2nd", "for each spell slot level above 2"). A homebrew spell and some SRD 5.2.1 spells have that text at the end of the description. When the text does not give one amount for each slot level, upcasting falls back to the text.

Scenarios:

* **Given** a Wizard with Fireball and a 5th-level slot, **when** `castSpell` runs, **then** it spends the slot, reports `10d6` damage, and returns an undo snapshot.
* **Given** a Cleric with 4 prepared slots and 5 changeable spells, **when** prepared status runs, **then** Domain spells have tag `"always"` and status is `"over"`.
* **Given** a level 13 Warlock, **when** `castSpell` casts the 6th-level arcanum, **then** its use is spent, no slot is spent, and the 7th-level arcanum still has its use.
* **Given** an old record with 1 spent use of Mystic Arcanum, **when** the character imports, **then** the use of the lowest-level arcanum is spent.
* **Given** an invocation spell that needs a Pact Magic slot and no Pact Magic slot left, **when** `castEligibility` runs, **then** it disallows the cast with the reason `"no-pact-slot"`.
* **Given** a `"2014"` Tiefling Cleric with open 2nd-level slots and a spent use of Hellish Rebuke, **when** `castEligibility` checks Hellish Rebuke, **then** it disallows the cast with the reason `"no-uses"`.
* **Given** a `"2024"` character that casts Cure Wounds with a 2nd-level slot, **when** `upcast` runs, **then** it adds `2d8`.
* **Given** a character with zero slots of level 3 or higher, **when** `castEligibility` checks Fireball, **then** it disallows the cast with an explicit no-slot reason.

## The Show AC for menu

There is no separate pick of an AC ([Inventory § Equipped](inventory.md#equipped)). `setWornPair` equips the armor and the shield of an option in `Built2014.armorClassOptions`. It writes `wornArmor` and `wieldedShield` in the entity, removes the old `acPick`, and sets the equipped flag of each stored magic armor to its equipped state. The items stay in the inventory. The menu is for a 2014 character only.

A form is the exception. While `play.form` is set, a pick writes its key `shownAc` and does not call `setWornPair` ([Wild Shape § Armor Class](wild-shape.md#armor-class)).

Scenarios:

* **Given** a Barbarian with Chain Shirt and Unarmored Defense in `armorClassOptions`, **when** `setWornPair` takes Unarmored Defense, **then** `wornArmor` is `null`, the Armor Class is the one of the option, and Chain Shirt stays in `inventory`.
* **Given** a character with a magic shield equipped, **when** `setWornPair` takes an option with another shield, **then** the magic shield is not equipped.

# Content

## SRD 5.1 packs and reference catalogs

`packages/engine/content/srd51.json` and `packages/engine/content/srd51-monsters.json` hold all built-in `rules: "2014"` content:

- 12 classes, 12 subclasses, 9 races and their subraces, the Acolyte background, the Grappler feat, all SRD 5.1 Eldritch Invocations, and 3 Pact Boons.
- 319 spells with all 10 SRD 5.1 fixes from ORC-277. These set `heroes-feast` duration to `"Instantaneous"` and restore 9 rewritten spells to SRD 5.1 text. `tsunami` is omitted because it is not in SRD 5.1. Each spell includes explicit `concentration`, `ritual`, `higherLevels`, `classes`, and structured cantrip attack, save, and scale data.
- Equipment, weapons, armor, gear, packs, and magic items with all ORC-527 uses, consumed flags, and error fixes plus all ORC-528 missing weights.
- Lazy-loaded `srd51-monsters.json`.
- Complete prose and tables: class and subclass descriptions, structured 1 to 20 class level tables, and Compendium prose blocks. `srd51.json` stores `[[type:key|text]]` cross-links directly in prose blocks, the class texts included. The Compendium shows these texts ([Compendium § The SRD text in the app](compendium.md#the-srd-text-in-the-app)).
  - A column of a level table is a heading, or a heading with a `group`, the heading above some columns, such as "Spell slots per spell level".
  - A class feature with `partOf` is an entry of the sheet that the class text does not list, such as Flurry of Blows, a part of Ki. `splitFeatures` has each feature of the class text that a character gets only as its parts, such as Empty Body.
  - `classTextFeatures2014` gives the features of the text of a class or a subclass: without those with `partOf`, and with the `splitFeatures`, by level.
  - `withoutLinks2014` gives a text without its links. The features of a built character and the help of its options have no links.
- The SRD text of the equipment, the armor, and the weapons, in `text`. An item with no text of its own can have a `textGroup`, the key of the record in `equipmentGroups` whose text it shows, such as "Musical Instrument". `srdName` is the name in the SRD text when it is not the name of the record, such as "Arrows (20)".
- Complete SRD 5.1 reference catalogs. The homebrew forms make their lists from them, in `packages/app/src/components/builders/form-lists.ts`:
  - Abilities (6), skills (18), damage types (13), and conditions (14 plus Exhaustion 1 to 6 and Death Saves prose).
  - Languages and tools (39: musical instruments, artisan's tools, gaming sets, misc tools, vehicles).
  - Adventuring gear, clothes, holy symbols, weapons, armor, and weapon properties (11, `range` included).
  - Sizes (6), creature types (15), alignments, Challenge Ratings, magic-item types and rarities, and feat prerequisite metadata. The weapon properties and the rarities of the magic item form stay lists of the app (`MagicItemBase.tsx`, `MagicItemForm.tsx`), because the form has the range as fields of its own and offers no "artifact".

Scenarios:

* **When** `srd51.json` loads, **then** it contains 319 SRD 5.1 spells, omits `tsunami`, sets `heroes-feast` duration to `"Instantaneous"`, and restores the 9 rewritten spells to SRD 5.1 text.
* **When** `getRecord("classes", "fighter", { rules: "2014" })` runs, **then** the record returns the full level 1 to 20 table with no trial probe.
* **When** `classTextFeatures2014` reads the Monk, **then** the features have Ki and Empty Body, and not Flurry of Blows or "Empty Body: Invisibility".
* **Given** a class text with the link `[[gear:quiver|quiver]]`, **when** `withoutLinks2014` reads it, **then** the text has "quiver" in place of the link.
* **When** a caller reads the SRD 5.1 reference catalogs, **then** the engine returns the 18 skills, 13 damage types, 14 conditions, and 39 tools.

## Contract C3 key preservation

Every built-in SRD 5.1 record keeps the exact bare DMV key from `@pubdoor/dmv` (`fixtures/orcbrew/_srd-baseline.template.json.gz`), per [Content keys](dmv-compatibility.md#content-keys).[^compat]

Examples include `elf`, `wizard`, `acid-arrow`, `champion`, `martial-archetype`, the 16 explicit spell keys, subclass selection keys, and `ref` paths. Keys stay bare inside `rules: "2014"` and gain an edition prefix only at the app storage and route seam.

Scenarios:

* **When** the C3 key-preservation test compares `srd51.json` against `fixtures/orcbrew/_srd-baseline.template.json.gz`, **then** every class, subclass, race, subrace, background, feat, spell, invocation, boon, and `ref` key matches exactly.
* **Given** a legacy character with bare key `"acid-arrow"` and selection key `"martial-archetype"`, **when** `evaluate()` runs under `rules: "2014"`, **then** both resolve with zero unknown-option problems.
* **When** `getRecord("spells", "fireball", { rules: "2014" })` runs, **then** the returned key is bare `"fireball"`.
* **When** `getRecord("spells", "srd52:fireball", { rules: "2024" })` runs, **then** the returned key is `"srd52:fireball"`.

## Hooks

2014 hooks live in `packages/engine/src/rules2014/hooks/` and follow the pattern in the [2024 engine spec](2024-engine.md) and [2024 content format](2024-content-format.md).[^format-2024] Each hook has a name, typed arguments, registry entry, and unit test.

# Homebrew and legacy import

## 2014 homebrew format at rest

Per ORC-536 (decided 2026-12-19), 2014 user homebrew packs remain in `.orcbrew` format at rest in the browser `packs` store (`rules: "2014"`).[^orc-536] `packages/engine` converts each pack to engine content on load. The 2024 JSON pack format stays for 2024 content only.[^format-2024]

Settled reasons:

- Stored packs and customized characters need no data migration at cutover.
- The 13 homebrew forms and 72 app files that read the stored `.orcbrew` shape keep their current code.
- Converter fixes reach every stored pack on its next load.
- This aligns with ORC-96 in [2024 content format](2024-content-format.md).

Accepted cost: the codebase maintains two homebrew formats (one per edition). Load-time conversion caches its last few results, keyed by the identity of the plugin objects (see [`evaluate`](#evaluate)).

Pack resources from ORC-476 stay under the four `orc-alchemy.content/*` keys (`resources`, `cost`, `pick-costs`, `amount`) in the stored pack.

Scenarios:

* **Given** a stored 2014 `.orcbrew` pack with `orc-alchemy.content/resources`, **when** `evaluate()` loads it, **then** it converts in memory, leaves storage unchanged, and surfaces its resources.
* **Given** a converter bug fix in a new release, **when** a stored `.orcbrew` pack loads again, **then** the fix applies with no IndexedDB migration.
* **Given** a 2024 JSON pack passed to `rules: "2014"`, **when** the loader validates options, **then** it rejects the mismatched edition cleanly.

## Pure-TS EDN parser with line numbers

ORC-125 implements a pure TypeScript EDN lexer, parser, and printer in `packages/engine/src/edn/`:

- The parser supports full DMV and OrcPub EDN syntax: maps, vectors, sets, lists, keywords, namespaced keywords, tagged literals, comments, strings, numbers, booleans, and `nil`. It also strips a UTF-8 BOM and accepts trailing commas.
- The parser reads the symbolic values `##NaN`, `##Inf` and `##-Inf` as `nil`. The old app can write them, and JSON, the stored form, has no such numbers.
- The parser tracks exact 1-indexed `line` and `column` on every parse error. It sets `log.line` and `log.message` for unexpected EOF, unmatched `]`, `}`, or `)`, unknown tags, and odd map forms.
- The pack parser refuses a file whose top level is not a map. In a file with some packs, a pack that is not a map is skipped and listed, and the good packs load. A file in which no pack is a map is refused. A strict import refuses the file when one pack is damaged.

Scenarios:

* **Given** a valid `.orcbrew` file with BOM, comments, namespaced keywords, and trailing commas, **when** the EDN parser runs, **then** it returns the nested data with zero errors.
* **Given** a file with a monster whose skill bonus is `##NaN`, **when** the parser runs, **then** the bonus is `nil` and the file loads.
* **Given** an EDN file with an unclosed map on line 14 column 7, **when** the parser runs, **then** it returns an error with `line: 14` and `column: 7`.
* **Given** an EDN file with odd forms in a map on line 9, **when** the parser runs, **then** it fails with `line: 9` and an odd-map message.
* **Given** a top-level EDN vector `[1 2 3]`, **when** the pack parser runs, **then** it refuses the file with an error that says that the top level must be a map.
* **Given** a file with a good pack and a pack that is not a map, **when** the pack parser runs, **then** the good pack loads, and `skipped` lists the other with "The pack is not a map".
* **Given** a file in which no pack is a map, **when** the pack parser runs, **then** it refuses the file with "No pack in the file is a map".

## `.orcbrew` pipeline, conflict settlement, and static validation

ORC-241 implements the complete `.orcbrew` pipeline in `packages/engine/src/orcbrew/`:

- **Cleaner**: The cleaner normalizes `drift-01` through `drift-10` and strips a UTF-8 BOM. It also applies patch D5 (`drift-11` `:choose 1` default on skill choices, `drift-12` bare ability keys in the five positions).
- **Converter**: The converter supports the bounded `.orcbrew` vocabulary: 22 `:props` keys, 12 `level-modifier` types, 6 selection keys, and all 13 content types. It converts scaled feature uses, `orc-alchemy.content/*` resources and costs (ORC-476), the `:orc-alchemy.content/copy-of` key of a copy ([Custom Origin and editable built-in records](#custom-origin-and-editable-built-in-records)), `:disabled?`, `nameToKey`, and `KEYED_BY_NAME` records (`backgrounds`, `subraces`, `subclasses`, `invocations`, `boons`) for ORC-402. A stored pack can name the records of a content pack, as well as those of the SRD and of the other stored packs. The key of a record comes from these rules, which keep saved characters valid:
  - A class has its key in the pack, even when its own `:key` is different.
  - A race, a feat, a spell, or a language has its own `:key`. Without one, it has the key of its name.
  - The spell choices of a spellcasting subclass are stored below the class of that subclass, such as `class/monk/<subclass>-spells-known`. Pubdoor-clj puts them below the class whose spell list they use, unless the class is a fighter or a rogue.
- **Single-pass parse and static validation**: `parseOrcbrew` parses a file one time and gives the names of its packs. `checkHomebrew` reports each weapon, class, race, spell, or selection that an item names and that no content has. The engine loads the rest. `backgroundKeyWarnings` needs no build of a character.
- **Conflict settlement**: The pipeline exports `internalCopies`, `settledBy`, and `applyResolutions` with batched rename.
- **Previews of the forms**: `readStoredFeatures` gives the features, the resources, and the costs of one stored item. `evaluateStoredFeatures` gives their values for an example character. The homebrew forms make their previews with them, so a preview has the rules of the sheet and needs no build of a character ([Homebrew forms § Preview](homebrew-forms.md#preview)).
- **Export and Transit isolation**: `validateForExport` and `exportOrcbrew` / `orcbrewToEdn` emit valid EDN. The helpers for the stored Transit-JSON form have one home, `packages/engine`. The subpath `@orc-alchemy/engine/2014/stored` exports them for the app files that read the stored shape, which ORC-536 keeps. It has no rules and no content in it, so the main chunk of the app can import it. The subpath `@orc-alchemy/engine/2014/orcbrew` has the pipeline. The main entry point does not export the helpers, and everything else in `packages/app` uses engine content and plain TypeScript objects.

Scenarios:

* **Given** a pack with `drift-01` through `drift-12`, **when** the `.orcbrew` cleaner runs, **then** every drift form normalizes and converts to valid engine content.
* **Given** a subclass that names an unknown weapon `"laser-rifle"`, **when** the loader validates the pack, **then** it reports a load issue and loads the rest.
* **Given** two packs that define the same spell key, **when** conflict settlement runs, **then** `applyResolutions` renames keys in one batch and updates internal references.
* **Given** a `KEYED_BY_NAME` background whose name differs from its map key, **when** conversion runs, **then** lookup resolves consistently (ORC-402) and `backgroundKeyWarnings` reports the mismatch.
* **Given** a pack with a class at the map key `:tester` whose own `:key` is `:other`, **when** conversion runs, **then** the class record has the key `tester`.
* **Given** a pack with a race named "Fox Folk" that has no `:key`, **when** conversion runs, **then** the race record has the key `fox-folk`.
* **Given** a monk subclass that casts spells from the cleric list, **when** the player picks its spells, **then** the picks are stored below `class/monk`.
* **Given** a content pack with a class and a stored pack with a subclass of that class, **when** both convert, **then** the subclass loads and the reference check reports no issue.
* **Given** a class with `:spellcasting` but no `:level-factor`, **when** conversion runs, **then** the class has no spells and the converter reports an issue.
* **Given** a converted pack, **when** `exportOrcbrew` exports it to EDN, **then** the output parses back with all records and `orc-alchemy.content/*` keys intact.

### Ability score choice of a stored race

A race or a subrace of a pack has its fixed increases in `:abilities`. The key `:orc-alchemy.content/ability-choice` (`ABILITY_CHOICE`) gives the increases that the player places (ORC-623), for example `{:points 3 :each 2}`:

- `:points` is the number of `+1` increases.
- `:each` is the most of them that one ability can take. Without it, the number is 1. Thus `{:points 3 :each 2}` is "+2 to one ability and +1 to another, or +1 to three", in one choice.
- The choice offers each ability that the item itself does not increase. The converter lowers `:points` to what these abilities can take.

`readAbilityChoice` in `packages/engine/src/orcbrew/ability-choice.ts` reads the key for the converter and for the Compendium list, so both show the same choice. The choice has the selection key `asi`, as that of the built-in Half-Elf, so the builder shows it with the same control. The race and subrace forms have no control for it, and they keep the key when a user saves the item.

Scenarios:

* **Given** a race with `+2` Constitution and `{:points 1}`, **when** the player opens the choice, **then** it offers each ability but Constitution, one time.
* **Given** a race with `{:points 3 :each 2}`, **when** the player picks Strength two times, **then** Strength is not available for the last increase.
* **Given** a race and its subrace, each with `{:points 3 :each 2}`, **when** the player picks Strength two times for the race, **then** Strength is still available for the subrace.
* **Given** a race with `+2` Constitution moved to Dexterity by Custom Origin and `{:points 1}`, **when** the player opens the choice, **then** Dexterity is not available in it.
* **Given** a race whose choice has no `:points`, or a `:points` or `:each` that is not a whole number above 0, **when** conversion runs, **then** the race has no choice and the converter reports an issue.

## The homebrew store

`packages/app/src/state/homebrew.ts` keeps the packs in their stored form, and `packages/app/src/storage/packs.ts` reads and writes the records.

- **An import** parses each file one time, and the packs of the file merge into the stored packs. An import that waits for a choice on its key conflicts stores nothing until the user makes each choice.
- **Missing content.** A pack that names content that is not loaded loads, and the store keeps it unchanged. The import log lists its items in the section "Missing content", with the keys that no content has. The list has only the packs of the file.
- **A stored record** is set aside only when the app cannot read it: it does not have the form of a pack, or it is for other rules (`shapeProblem`). It stays in storage, no character uses it, and the app warns about it. A pack with the name of such a record cannot load.
- **A value of the wrong kind**, such as a number in the place of the features, stays in the stored item until the user saves the item. The forms, the Compendium and the pages of My Content read it as no value, so each page opens.
- **A save of a form** stores the item with no trial build. The validator of the form checks the item before the save.

Scenarios:

* **Given** a file with a pack whose feat Laser Training names the weapon `laser-rifle`, **when** the user loads it, **then** the pack loads, and the import log has the section "Missing content (1 item)" with the feat, its pack, and `laser-rifle`.
* **Given** a bundle with a good pack and a pack that is not a map, **when** the user loads it, **then** the good pack loads, and the import log lists the other below "Skipped items (1)".
* **Given** a stored pack with an item that names an unknown weapon, **when** the app starts, **then** the pack is in use, and its record does not change.
* **Given** a stored record that does not have the form of a pack, **when** the app starts, **then** the record is set aside with the reason "The record is not a stored pack.", and the other packs are in use.

## Legacy DMV character and magic-item import/export

ORC-242 implements legacy character and magic-item import and export plus 2014 `autofill`:

- `importCharacter(input, { packs })` reads one character: an old-app strict entity, a `dmv-character` envelope of version 1, 2 or 3, or server EDN (`readServerEdn` for `dmv-export.json` and bookmarklet E2E). It returns `{ entity, play, custom, legacyId, name, unresolved, issues, evaluation, options }`. `evaluation` is the result of `evaluate` for the entity, so a caller does not build the character again. The engine keeps the last four evaluations for each content, and a change of the play state alone uses one of them. `issues` holds codes and data, and the app writes the texts:
  - `custom-content` and `custom-does-not-build`: custom content that was left out.
  - `converted-item`: an old item that became a custom item.
  - `unknown-feature-uses`: spent uses of a feature that the character does not have. They stay as stored in `values.other`.
  - `homebrew-selection`: a selection in which the old app let the player pick beyond the rules. The engine has no such switch, so the extra picks stay and count as too many.
  - `custom-item-fields`: fields of a custom item that the engine does not know or cannot read.

  The import log of the app has no line for `unknown-feature-uses` and `homebrew-selection`.
- The old app keeps the feats of every source at the root. `placeRootFeats` puts each one in the first open feat selection that has it as an option: the class levels first, first to last, then the background, then the race. A feat that no content has goes in the first open selection. A feat that no open selection can take stays at the root. While a class of the character has no record, for example because its pack is off, the conversion marks the feats that it could not place: `values.other` holds their keys under `orc-alchemy.content/unplaced-feats`. `placeMarkedFeats` runs each time the app reads a record or a draft of version 3 with the mark. When each class has a record, it places the marked feats in the same way and removes the mark. A record with no mark stays as it is: a feat at its root is one that the old app let the player add beyond the rules, and it never moves to a selection that opens later.
- The old app keeps the prepared spells by the name of the class. A name that no class of the character has goes to the one class of the character that no content has, because the pack of that class is off. With none or several such classes, the spells have the key of the name.
- The texts and numbers that the player writes on the sheet go to `values.details` under typed names. A value that the engine does not know stays in `values.other` under its stored key, so an import loses nothing silently.
- `exportCharacter({ entity, play, custom, legacyId })` writes version 3 of the `dmv-character` file: plain JSON with the entity and the play state, and `custom` in its stored form. `importCharacter` checks each part of a version 3 file and gives the same character back.
- The play state of an import has the ids of this engine. The older ids by name (`class/fighter/Second Wind`) change to ids by key. `featureIdOf(id, built, options)` gives the same change for one id that an app stores. No count is above its limit, unless a class, a subclass, a race, a subrace or a feat of the character is missing: then the limits are not known, and the counts stay. The app writes only the counts that an action changed, so a stored count above its limit stays in the record. Negative current hit points read as 0.
- An old item outside the SRD 5.1 becomes a custom item (`convertRemovedItems`), as [Magic item charges, uses, and attunement](#magic-item-charges-uses-and-attunement) says.
- Legacy magic-item import reads server EDN through `readServerEdn` and validates each item with `validate.magicItem`. `convertMagicItems(items)` gives a content pack with the items for `packs`. An item with the key of an SRD item is left out with an issue, because the SRD item wins.
- `validate` has one check for each of the 14 record types of Pubdoor-clj, with the same problems.
- `importCharacter` preserves all compatibility quirks R1 through R10 from [Old characters](dmv-compatibility.md#old-characters).[^compat]
- `importCharacter` throws a `CharacterImportError` with a code for a non-character object instead of an empty character, and with the line and the column for a syntax error in EDN. This replaces `packages/app/src/engine/import.ts` lines 398 to 402.
- `importCharacter` runs legacy play-state migrations: `importOldUsesSpent` (old `features-used`), R3 `slotPositions` (vectors and integer keys), and removal of Transit `escapeKey`.
- `checkCustom` runs strict validation on untrusted custom content on a character with consistent `KEYED_BY_NAME` lookup (ORC-402).
- `autofill(entity, { rules: "2014", seed, packs })` fills all open selections deterministically from a seed. It also gives a race, a class, a background and an alignment to a character that has none, although the rules let these selections stay empty. It changes no choice that the entity has. When going back does not give a selection an option to choose, it stays open and the others fill. An example is a second feat when the content has one feat.

Scenarios:

* **Given** the 11 legacy fixtures (`fixtures/legacy/`) for R1 through R10, **when** `importCharacter` runs, **then** each character imports cleanly and keeps its sheet values and play state.
* **Given** `fixtures/magic-items/custom-items.edn`, **when** `readServerEdn` parses it and `validate.magicItem` checks each entry, **then** every legacy magic item imports and validates cleanly.
* **Given** a saved character with `driftglobe` in its magic items and no pack that has it, **when** `importCharacter` runs, **then** the character has a custom item Driftglobe with the same quantity, notes and spent count, and `issues` names it.
* **Given** an old character with a feat at the root and the pack of its class off, **when** it converts, **then** the feat stays at the root with a mark. **When** the app reads the record with the pack on, **then** the feat is in the open feat selection of the class, and the mark is gone.
* **Given** a converted character with a feat at the root and no mark, **when** the player opens a feat selection and the app reads the record again, **then** the feat is at the root and the selection is open.
* **Given** an imported character, **when** `exportCharacter` writes it and `importCharacter` reads the file, **then** the entity, the play state and the custom content are the same.
* **Given** a non-character JSON object `{ "hello": "world" }`, **when** `importCharacter` runs, **then** it throws a validation error.
* **Given** a legacy character with `features-used` and vector R3 `slotPositions`, **when** `importCharacter` runs, **then** `PlayState` has unescaped `spent` keys and separated `slotsSpent`.
* **Given** a seed and `emptyCharacter("2014")`, **when** `autofill` runs twice with the same seed and packs, **then** both calls produce identical entities with zero open selections.

# The seam to the app

## Edition dispatch and code splitting

The `rules` tag of a character selects its edition in `packages/app/src/engine/edition.ts`, and each edition runs on `@orc-alchemy/engine`. `srd51`, `srd51-monsters`, `srd52`, and `srd52-monsters` load in chunks of their own, so each edition loads only its own content.

The cutover of the 2014 parts of the app has three parts (ORC-543):

| Part | What moves to `@orc-alchemy/engine` | State |
|---|---|---|
| 1 | The character sheet and its play state | Done |
| 2 | The builder, Customize, Custom Origin, the Inventory, the Equipment box, Level up, and the stored form of a character | Done |
| 3 | The Compendium, the homebrew forms, and the homebrew store | Done |

- A 2014 character runs on `@orc-alchemy/engine` alone. `packages/app/src/engine/engine-2014.ts` is the only module of the app that loads the 2014 engine. It gives the app the functions and the types of the engine, and `character-2014.ts` builds a character from its stored form ([The stored form of a character](#the-stored-form-of-a-character)).
- The Compendium loads the engine with its index. The homebrew store loads it when the browser has a stored pack or a magic item.
- The page of the 2024 preview also loads the 2014 engine, because the boxes of the sheet read the spells and the coins of that engine.

Scenarios:

* **Given** a character with `rules: "2014"`, **when** `edition.ts` dispatches `evaluate()`, **then** it calls `@orc-alchemy/engine` with `rules: "2014"`.
* **Given** a character with `rules: "2024"`, **when** `edition.ts` dispatches `evaluate()`, **then** it calls `@orc-alchemy/engine` with `rules: "2024"`.
* **When** the app opens a `"2014"` character, **then** it loads only the `srd51` chunk and does not fetch `srd52` or `srd52-monsters`.

## Front-end workarounds removed at cutover

Each part of the cutover ([Edition dispatch and code splitting](#edition-dispatch-and-code-splitting)) removes the front-end workarounds and the duplicated data files that nothing needs after it. The paths are in `packages/app/src/`.

| Part | Area | Files and workarounds |
|---|---|---|
| 1, done | Duplicated play-state and sheet logic | `engine/condition-texts.ts`, `engine/spell-attacks.ts`, `engine/higher-levels.ts`, and the duplicated rules in `conditions.ts`, `rest.ts`, `hit-points.ts`, `hit-dice.ts`, `cast.ts`, `spells.ts`, `spell-prepare.ts`. The modules that stay hold the texts of the app. |
| 2, done | Probes and trial characters | The trial builds in `engine/class-detail.ts`, `engine/origin-detail.ts`, `engine/removed-picks.ts`, `engine/selection-control.ts`, `engine/proficiencies.ts` and `engine/level-up-replacement.ts`. The cache of `evaluate` in `engine/engine.ts`. |
| 2, done | Entity and custom hacks | `engine/new-character.ts`, `engine/reconcile.ts`, `engine/strict.ts`, `engine/race-gives.ts`, `engine/custom-race.ts`, `engine/custom-subrace.ts`, `engine/custom-background.ts`, and the merge of the custom content into the homebrew in `engine/custom.ts`. The label `CUSTOM_PACK` stays: it is the source that the forms show for a copy. |
| 2, done | Item names of the Inventory | `engine/sheet-content.ts`. |
| 3, done | Trial characters of the Compendium | `engine/class-steps.ts`, `engine/engine.ts`, `state/class-tables.ts`, `compendium/use-loaded.ts`, `compendium/use-made-in-parts.ts`. `engine/class-table.ts` makes the level table of a pack class from the class record. |
| 3, done | Homebrew workarounds | The second parse of a file and the trial builds in `state/homebrew.ts`; `engine/unknown-weapons.ts`, `engine/conflicts.ts`, `engine/orcbrew-export.ts`. |
| 3, done | Data and previews of the homebrew forms | `resources/srd-resources.json`, `resources/srd-resources.ts`, `engine/uses-preview.ts`, `engine/feature-path.ts`. |
| 3, done | Duplicated SRD prose, tables and records | `compendium/srd/`, `compendium/srd-text.ts`, `engine/srd-lists.ts`, `engine/srd51-items.ts`, `engine/spell-records.ts`, `engine/feat-text.ts`, `state/spell-records.ts`, `items/item-data.ts`, `items/base-records.ts`. |
| 3, done | Hardcoded builder form lists | The SRD reference arrays in `components/builders/{fields,BackgroundForm,ClassForm,SubclassForm,SpellForm,MagicItemBase,MonsterForm,MagicItemForm}.tsx`. |

## The stored form of a character

The app stores a 2014 character as plain JSON, in the IndexedDB database `alchemy-5e`. A record in the store `characters` is a `dmv-character` of version 3:

```ts
{
  format: "dmv-character", version: 3, rules: "2014",
  id, name, updatedAt,
  legacyId,           // the id in the old app, or null
  entity: Entity2014, // { selections, values }
  play: StoredPlay,   // PlayState, with currentHp: number | null
  custom?: object,    // the character's own options, a plugin map in its stored .orcbrew form
}
```

- **The choices** are in `entity.selections`, and the values that a build reads are in `entity.values`, as [Play-state schema](#play-state-schema) says. There are no Transit tags.
- **The play state** is in `play`, apart from the entity. `currentHp: null` means full hit points, so they follow a maximum that rises. At a maximum that exhaustion halves, and when a class is missing, the number is stored.
- **The form.** While the character is in the form of a creature, `play.form` holds the form with a copy of its stat block. The field is optional: a record with no form does not have it ([Wild Shape § The form in the play state](wild-shape.md#the-form-in-the-play-state)). `evaluate2014` reads it for the values of the sheet.
- **The view of the sheet** is in `entity.values.other`, which no rule reads: the closed entries under `orc-alchemy.sheet/closed`, the organization of the tabs under `orc-alchemy.sheet/organization` ([Features and traits § The record](features-and-traits.md#the-record)), the style of the sheet under `orc-alchemy.sheet/style` ([Notebook look § The record](notebook.md#the-record)), and the seen forms under `orc-alchemy.sheet/seen-forms` ([Wild Shape § The seen forms in the record](wild-shape.md#the-seen-forms-in-the-record)). A change of them saves the record, but it is not a change of the character for the note of a new level.
- **The custom content** keeps the form of a pack, because the Customize dialog edits it with the forms of a pack. The engine gets it as `characterCustom`, and never as one of the packs.
- **A draft** in the store `drafts` has the same `entity`, `play` and `custom`, with `id` and `updatedAt`.
- **An older record** has version 1 or 2: a strict entity in Transit-JSON that has the play state in its values. The app converts it with `importCharacter` when it reads it, with the loaded packs. An older draft converts in the same way. To open a character with no older draft writes nothing. The list, an export and a replacement of missing content read an older record in the same way.
- **The first save** of a converted character writes version 3. In the same transaction, the older record goes to the store `old-characters`, so nothing is lost if the conversion had an error. That store keeps the first record that it gets for an id.
- **An older draft** goes to the entry of its character in `old-characters` when the character opens, because the next draft takes its place: the entry is the older record with the draft as `draft`. The entry keeps the first draft that it gets. When the user deletes the character, the entry goes too.
- **A character that does not convert** does not open, and its record stays as it is. Its export is the stored record.
- **The database version** is 5, which adds the store `old-characters`. A new version of the database only adds stores.
- **A file** has the same form as the record. The import takes versions 1, 2 and 3 ([Legacy DMV character and magic-item import/export](#legacy-dmv-character-and-magic-item-importexport)). An older app refuses version 3.

Scenarios:

* **Given** a record of version 2 with 12 current hit points and Action Surge spent, **when** its sheet opens, **then** the sheet shows 12 hit points and the spent use, and the record stays version 2.
* **Given** that sheet, **when** the user makes a sheet change, **then** the record is version 3, `old-characters` has the record of version 2, and the sheet shows the same values after a reload.
* **Given** a record of version 1 and an older draft with changes, **when** the character opens, **then** it has the changes of the draft, and `old-characters` has the record with the older draft as `draft`.
* **Given** a character with `currentHp: null`, **when** a level raises the maximum, **then** `currentHp` is still `null` and the sheet shows full hit points.
* **Given** an older record that does not convert, **when** its sheet opens, **then** the app says that it cannot open the character, and the record does not change.
* **When** the user deletes a character with a record in `old-characters`, **then** that record goes too.

## Retirement of `@pubdoor/dmv`

No package of the monorepo uses Pubdoor-clj, the npm package `@pubdoor/dmv` (ORC-243). What it gave has these places:

- **The answers of Pubdoor-clj.** `fixtures/` has the sheets that it built. `packages/engine/golden/2014-oracle/` has the answers that the tests of the import and the conversion compare with. They were recorded one time and do not change, except the fields that a recorded sheet names in `accepted`: those have the value of Pubdoor-ts.
- **The source of the SRD content.** `packages/engine/scripts/srd51-source/` has the content files that `import-srd51.ts` reads. They leave out six magic items outside SRD 5.1. [`compendium.md`](compendium.md) lists the 14 other names outside SRD 5.1 that stay in the content and that the Compendium does not show.
- **The accepted differences.** [The last difference report](../reports/2014-engine-differences.md) gives each difference of the 85 characters and its reason. The owner accepted it on 2026-12-25.
- **The bookmarklet test.** `tools/exporter-bookmarklet/docker/docker.e2e.ts` reads the old server's data with `@orc-alchemy/engine/2014/orcbrew`.

The npm package stays published, and the `ecfidler/orcpub` fork keeps its source.

# Test strategy

Unlike 2024, the 2014 rules had an oracle, Pubdoor-clj (`@pubdoor/dmv` 0.6.0), and the tests keep its recorded answers. Tests run in six groups.

| Group | What it proves |
|---|---|
| Core tests (`src/core/`) | Availability, structured prerequisites, full grant provenance, merged selections, cascade cleanup, `previewChange`, lifecycle mutations, `characterCustom`, and zero regressions on 2024 golden characters. |
| Content and C3 tests | Every SRD 5.1 key matches `fixtures/orcbrew/_srd-baseline.template.json.gz`; all 319 spells (ORC-277), all 167 magic items (the four ORC-527 checks), all weights (ORC-528), all prose, and all class tables. |
| EDN, `.orcbrew`, and legacy tests | Fixtures for malformed EDN line numbers (ORC-125); all 19 `.orcbrew` fixtures, `drift-01` through `drift-12`, conflict settlement, and round-trip export (ORC-241); all 11 legacy fixtures R1 to R10 and `custom-items.edn` (ORC-242); optional local private-export check (never committed). |
| Play-state tests (`src/play/`) | Every transition rule for `"2014"` and `"2024"` across every edition branch (ORC-542). |
| Recorded answers (`golden/2014-oracle/`) | The import, the export, the conversion of a pack and the SRD content give what Pubdoor-clj gave, except for the accepted differences (ORC-243). |
| Accepted sheets (`golden/2014/`) | Each golden, legacy, and corpus character builds the sheet that the owner accepted (ORC-243). |

## The accepted sheets

`fixtures/corpus/` has 60 characters that a script made from Pubdoor-clj (ORC-98). They cover all 12 SRD classes and all 9 SRD races at levels 1, 5, 11, and 20, multiclass characters, class resources, and `.orcbrew` cases. With the 14 golden characters (`fixtures/characters/`) and the 11 legacy fixtures (`fixtures/legacy/`) they are 85 characters.

`accepted-sheets.test.ts` imports and builds each one, and compares the values of its sheet with a file in `golden/2014/`. A change to such a file is a change of the rules, so the PR says why. `vitest -u` writes the files again.

Scenarios:

* **Given** the 85 characters, **when** the test runs, **then** each one imports, builds, and gives the values of its file.
* **Given** a change that gives a Shield another weight, **when** the test runs, **then** it fails and names each character that carries one.

# Proof for 2014 port

The *2014 port* project (ORC-97) is done when:

1. Shared core and facade upgrades pass all core tests and keep all 14 2024 golden characters green (ORC-538).
2. All built-in SRD 5.1 content builds cleanly in `packages/engine` with Contract C3 key preservation (ORC-539, ORC-540, ORC-240, ORC-541, ORC-139):
   - 12 classes, 12 subclasses, 9 races with subraces, Acolyte, Grappler, and Custom Origin.
   - 319 spells, magic items, invocations, boons, and monsters.
3. The pure-TS EDN parser, `.orcbrew` pipeline, and legacy DMV importer pass all line-number, drift, conflict, round-trip, and R1 to R10 tests (ORC-125, ORC-241, ORC-242).
4. The edition-aware play-state API passes all `"2014"` and `"2024"` transition tests (ORC-542).
5. Every character in `fixtures/characters/`, `fixtures/legacy/`, and `fixtures/corpus/` imports and evaluates cleanly, with every difference from Pubdoor-clj reviewed and accepted (ORC-98, ORC-239).
6. `packages/app` runs `"2014"` and `"2024"` on `@orc-alchemy/engine` with all listed front-end workarounds deleted (ORC-543).
7. The bookmarklet E2E test passes on `@orc-alchemy/engine`, `@pubdoor/dmv` is removed, the six folded upkeep issues close, and repo docs update (ORC-243).

# Run order

The Build and Cutover tickets execute in this dependency order:

1. ORC-536 (Done): `.orcbrew` storage at rest.
2. ORC-537 (this spec): `docs/design/2014-engine.md` and ticket refinement.
3. ORC-98 (parallel with ORC-538 and ORC-125): differential corpus in `fixtures/corpus/`.
4. ORC-538 and ORC-125 (parallel after ORC-537): shared core upgrades (ORC-538) and pure-TS EDN parser (ORC-125).
5. ORC-539 (after ORC-538): 2014 base rules, `Built2014`, magic items, weight and coinage, and SRD 5.1 reference catalogs.
6. ORC-239 (after ORC-98 and ORC-539): CI difference report.
7. ORC-540 (after ORC-539, parallel with ORC-239): 2014 spellcasting, cantrip attacks, and SRD 5.1 spells.
8. ORC-240 and ORC-541 (parallel after ORC-539 and ORC-540): classes and resources (ORC-240), plus races, backgrounds, feats, invocations, boons, and monsters (ORC-541).
9. Parallel once their dependencies land:
   - ORC-139 (after ORC-541): Custom Origin and editable built-in records.
   - ORC-241 (after ORC-536, ORC-125, ORC-240, ORC-541): `.orcbrew` pipeline.
   - ORC-542 (after ORC-539, ORC-540, ORC-240): edition-aware play-state API.
10. ORC-242 (after ORC-125 and ORC-241): legacy DMV import and export, `readServerEdn`, R1 to R10, and 2014 `autofill`.
11. ORC-543 (Cutover, after ORC-239, ORC-139, ORC-241, ORC-242, ORC-542): switch `packages/app` to `@orc-alchemy/engine` and delete front-end workarounds.
12. ORC-243 (Cutover, after ORC-543): final difference review, bookmarklet E2E switch, closure of folded upkeep issues, and retirement of Pubdoor-clj.

Linear holds the tickets and their dependency relations. When Linear and this list disagree about the order, Linear wins.

## Folded upkeep issues

Each of these six upkeep issues is resolved by a Build ticket and closed in ORC-243, which retired Pubdoor-clj:

| Upkeep issue | Resolved by | Closed by | Summary |
|---|---|---|---|
| ORC-117 | ORC-538 | ORC-243 | Option `help` text and per-option availability with no dry-run probes. |
| ORC-120 | ORC-540 | ORC-243 | Direct `prepared` spell read and write on the entity. |
| ORC-277 | ORC-540 | ORC-243 | All 10 SRD 5.1 spell fixes (`heroes-feast` and 9 rewritten spells); non-SRD 5.1 `tsunami` omitted. |
| ORC-402 | ORC-241, ORC-242 | ORC-243 | Consistent `KEYED_BY_NAME` lookup in homebrew conversion and `checkCustom`. |
| ORC-494 | ORC-540 | ORC-243 | Racial innate spells and Mystic Arcanum with SRD plus enabled pack spells. |
| ORC-495 | ORC-541 | ORC-243 | Dragonborn Breath Weapon scaling, save DC, and `short-rest` recharge. |

# After 2014 port

Pubdoor-ts serves both editions:

- The 2024 app builder and homebrew forms reuse the upgraded core features and the edition-aware `src/play/` API directly.
- SRD 5.2.1 magic-item charges and uses can adopt the same item-uses schema in `srd52.json`.
- Engine maintenance, bug fixes, and performance work stay in one TypeScript codebase with zero Clojure build dependency.

[^orc-97]: ORC-97: Port 2014 onto the new engine and retire the Clojure build
[^orc-536]: ORC-536: Decision: 2014 homebrew format at rest (.orcbrew or JSON pack)
[^orc-527]: ORC-527: Where the uses of an SRD magic item come from, and what becomes of the item features of the engine
[^orc-528]: ORC-528: The rules of coins, weight and carrying capacity on the sheet
[^engine-2024]: 2024 engine spec
[^format-2024]: 2024 content format
[^compat]: 01: The compatibility contract
[^rules-report]: Supporting the 2024 rules
