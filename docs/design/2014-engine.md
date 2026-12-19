---
type: Reference
title: 2014 engine spec
description: The spec of the 2014 rules port in packages/engine - shared core and facade upgrades, rules2014 and Built2014, srd51.json content and contract C3 keys, .orcbrew storage and import pipelines, edition-aware play-state rules, settled magic-item charges and weight rules, app cutover, test strategy, and the run order of the Build and Cutover tickets.
tags: [engine, design, homebrew, play-state, compatibility]
status: stable
generated: { by: antigravity/agent, at: 2026-12-19T16:15:00Z }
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
    resource: ../plan/01-compatibility-contract.md
    title: "01: The compatibility contract"
  - id: rules-report
    resource: ../reports/2024-rules-support.md
    title: Supporting the 2024 rules
---

# Purpose

This document is the spec for the Linear project *2014 port* (parent issue ORC-97).[^orc-97] It covers the `Build` and `Cutover` milestones that port the 2014 rules onto `packages/engine` (`@orc-alchemy/engine`) and retire `@pubdoor/dmv`.

This spec records three settled decisions:

- Option E from ORC-94: the 2014 and 2024 rules run side by side in TypeScript without mixing editions on one character.[^rules-report]
- `.orcbrew` storage at rest for 2014 homebrew packs, decided on 2026-12-19 in ORC-536.[^orc-536]
- The SRD magic-item charges, uses, coinage, weight, and carrying capacity rules from *Items panel redesign*, decided on 2026-12-17 in ORC-527 and ORC-528.[^orc-527][^orc-528]

When this document and a Linear decision comment disagree, the comment wins, and this document has an error.

# Scope

The 2014 port moves all 2014 character evaluation, homebrew import, legacy import, and play-state rules into `packages/engine`.

In scope:

- Shared upgrades to `packages/engine/src/core/` and the facade for both `"2014"` and `"2024"` (ORC-538).
- The 2014 rules in `packages/engine/src/rules2014/` and `Built2014`: base rules (ORC-539), spellcasting and cantrip attacks (ORC-540), classes, subclasses, level tables, and resources (ORC-240).
- Races, subraces, backgrounds, feats, invocations, boons, and monsters (ORC-541), plus Custom Origin and editable built-in records (ORC-139).
- Built-in SRD 5.1 content (`packages/engine/content/srd51.json` and on-demand `srd51-monsters.json`) with Contract C3 key preservation.
- A pure-TS EDN parser (ORC-125), the `.orcbrew` pipeline with load-time conversion (ORC-241), and legacy DMV character and magic-item import and export (ORC-242).
- An edition-aware play-state rules API in `packages/engine/src/play/` for `"2014"` and `"2024"` (ORC-542).
- The differential corpus (ORC-98) and the CI difference report (ORC-239) against `@pubdoor/dmv`.
- The app cutover (ORC-543), the bookmarklet E2E switch, closure of six folded upkeep issues (ORC-117, ORC-120, ORC-277, ORC-402, ORC-494, ORC-495), and retirement of `@pubdoor/dmv` (ORC-243).

Not in scope:

- Mixed 2014 and 2024 content on one character. Option E keeps the two editions separate.[^rules-report]
- Conversion of a 2014 character or an `.orcbrew` pack into the 2024 format.
- Non-SRD 5.1 copyrighted game text. Users enter non-SRD content as homebrew, and Custom Origin uses original phrasing.
- Visual redesign of app pages. UI rules stay in [Theme spec](theme.md), [Character builder spec](character-builder.md), [Compendium spec](compendium.md), [Features and traits spec](features-and-traits.md), [Sheet interactivity spec](sheet-interactivity.md), [Spells panel spec](spells-panel.md), [Homebrew forms spec](homebrew-forms.md), and [Page rules](page-rules.md).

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
| `scripts/` | SRD import and check scripts, plus the differential corpus and difference report scripts (ORC-98, ORC-239). |

# Shared core and facade upgrades

ORC-538 upgrades `packages/engine/src/core/` and the shared facade for both `"2014"` and `"2024"`. Every 2024 golden character must continue to pass without regression.

## Per-option availability and structured prerequisites

`evaluate()` returns per-option availability on every option of an `AvailableSelection`. Each option carries `available: boolean`, `hidden: boolean`, and `unmetPrereqs: PrereqFailure[]`.

`hidden` honors `Prereq.hideIfFail`. Each `PrereqFailure` carries structured data (`{ code, label, ability?, minimum?, required?, ... }`) rather than a regex-parsed refusal string.

The same availability contract applies to class options (multiclass prerequisites for classes after the first, and the 20-level total cap) and to regular options. This rule supersedes ORC-117. It removes `dryRunReason`, `unavailableOptions`, and `refusalLabels` in `packages/app/src/engine/selection-control.ts` and `unavailableClasses` in `packages/app/src/engine/class-block.ts`.

Scenarios:

* **Given** a Fighter with Strength 12 and Dexterity 12 who already has one class, **when** `evaluate()` runs, **then** the Barbarian class option has `available: false` and `unmetPrereqs` contains a structured ability failure for Strength 13.
* **Given** a character with zero classes, **when** `evaluate()` runs, **then** every class option has `available: true` and `unmetPrereqs: []` because the first class checks no multiclass prerequisite.
* **Given** a character at total level 20, **when** `evaluate()` runs, **then** every new class option has `available: false` with a structured max-level failure.
* **Given** an option with `Prereq.hideIfFail: true` whose prerequisite fails, **when** `evaluate()` runs, **then** that option has `available: false` and `hidden: true`.

## Full grant provenance

`contributions` records exact grant sources for skills, tools, weapons, armor, languages, and ability increases. Both fixed grants and picked choices record a `GrantSource`.

Each `GrantSource` holds the content layer (`"built-in"`, `"pack"`, or `"characterCustom"`), the pack ID when applicable, the record type, the record key, the feature or trait name, and the choice path.

This rule removes leave-one-out ablation evaluations in the app. It removes `givers` in `selection-control.ts`, `withoutPicks` in `proficiencies.ts`, `heldElsewhere` in `custom-origin.ts`, the `"Other"` fallback in `abilities.ts`, and the `keptEvaluate` LRU cache in `engine.ts`.

Scenarios:

* **Given** a character who gets Perception from a racial trait and Stealth from a class skill choice, **when** `evaluate()` runs, **then** `contributions` lists the racial trait as the `GrantSource` of Perception and the class choice path as the `GrantSource` of Stealth.
* **Given** a character who has no bonus to Intelligence, **when** `evaluate()` runs, **then** `contributions` has no ability-increase entry for Intelligence.
* **Given** a character whose Athletics comes from both a background and a class choice, **when** `evaluate()` runs, **then** `contributions` lists both grant sources without dropping either one.
* **Given** a character with a custom background in `characterCustom` that grants History, **when** `evaluate()` runs, **then** the `GrantSource` for History has layer `"characterCustom"` and the custom background key.

## Merged self-describing selections

`evaluate().selections` returns merged `ref` pools with complete metadata on each selection and each option. Each option carries `key`, `name`, `help`, `order`, `spellLevel`, `available`, `hidden`, and `unmetPrereqs`.

Each selection carries its selection kind, `tags`, and `sources`. The `sources` array lists every contributing pool member with its path, name, and individual `min` and `max`. Option order is deterministic, and no legacy `"custom"` options appear in selection lists.

The engine preserves per-source feat attribution (class ASI feat, Variant Human feat, Background Origin feat) instead of one `["feats"]` bucket. This rule removes template re-joining and the `buildTemplate` LRU cache in `builder.ts` and `engine.ts`. It also removes `"1 - Alarm"` prefix parsing in `spells.ts` and `other-steps.ts`, cantrip regexes, and `isSpellSelection` heuristics in `spell-list.ts`.

Scenarios:

* **Given** a Wizard with a spell selection that mixes cantrips and leveled spells, **when** `evaluate()` runs, **then** each option carries numeric `spellLevel` and plain `name` without a `"1 - "` prefix, and the selection carries a spell tag.
* **Given** two traits that both open the `["languages"]` `ref` pool with `max: 1` each, **when** `evaluate()` runs, **then** `selections` contains one merged selection with `max: 2` and two entries in `sources`.
* **Given** a Variant Human Fighter at level 4 with a racial feat and an ASI feat, **when** `evaluate()` runs, **then** the two feat selections keep distinct sources so the UI attributes each feat to its origin.
* **Given** a character with zero open selections, **when** `evaluate()` runs, **then** `selections` is empty and no `"custom"` placeholder option appears.

## Cascade-safe mutations and previewChange

Mutations (`select`, `deselect`, `setClassLevel`, `replaceClass`, `removeClass`) clean up orphaned or over-max `ref` pool picks automatically. This covers pools such as `["languages"]`, `["feats"]`, and `["skill-expertise"]`.

Mutations also resolve fixed-vs-picked proficiency collisions cleanly without dead ends. When a fixed grant matches a previously picked option, the engine clears the redundant pick so the player can choose another option.

The facade exposes `previewChange(entity, change, options)`. It returns `{ removedPicks: RemovedPick[]; nextEntity }` in one call. This replaces the four speculative builds in `packages/app/src/engine/removed-picks.ts`.

Scenarios:

* **Given** a character with two picked languages from two sources whose second source is removed, **when** `deselect` removes that source, **then** the engine drops the over-max pick so the pool stays within its new `max`.
* **Given** a Fighter who picked Perception as a class skill, **when** the player selects Elf (which grants fixed Perception), **then** the engine clears the redundant Perception pick and reopens one class skill slot.
* **Given** a level 5 Wizard with prepared spells and an Arcane Tradition, **when** `previewChange` previews replacing Wizard with Fighter, **then** `previewChange` returns the Wizard picks in `removedPicks` and the resulting `nextEntity` in one call without mutating the input entity.
* **Given** a change that removes no picks, **when** `previewChange` runs, **then** `removedPicks` is empty and `nextEntity` equals the mutated entity.

## Entity lifecycle and tree mutations

The facade provides high-level entity lifecycle mutations and typed tree helpers on plain entities without Transit traversal.

- `emptyCharacter(rules)` creates a classless character with no Barbarian stand-in and no class starting equipment.
- `addClass(entity, classKey, options)` adds a class. The first class checks no multiclass prerequisite, opens starting equipment choices, and sets level-1 max hit die. Additional classes enforce multiclass prerequisites and `MAX_CHARACTER_LEVEL = 20`.
- `setClassLevel(entity, classKey, level, options)` raises or lowers a class level in one call. It enforces `MAX_CHARACTER_LEVEL = 20` on level increases, initializes new levels using the chosen HP method, and allows an imported character above level 20 to lower a class level.
- `replaceClass(entity, fromClassKey, toClassKey, options)` replaces a class by key (not by index). It preserves compatible levels and HP method and updates first-class starting equipment cleanly.
- `setHitPointsMethod`, `setLevelHitPoints`, and `averageHitPoints(die)` (`die / 2 + 1`) manage per-level HP.
- `remapOption`, `removeOption`, and `picksUnder` inspect and update choice trees without raw Transit maps. They replace `packages/app/src/engine/reconcile.ts` and `strict.ts`.

Scenarios:

* **When** `emptyCharacter("2014")` runs, **then** the entity has zero classes, zero class starting equipment, and evaluates cleanly.
* **Given** a level 20 Fighter, **when** `addClass` tries to add Wizard or `setClassLevel` tries to raise Fighter to 21, **then** the mutation throws `MutationError` because total level cannot exceed 20.
* **Given** an imported legacy character with Fighter 15 and Wizard 10 (total level 25), **when** `setClassLevel` lowers Wizard to 8, **then** the mutation succeeds and produces total level 23.
* **Given** a Fighter 3 / Rogue 2 character, **when** `replaceClass` replaces `"fighter"` with `"paladin"`, **then** the character becomes Paladin 3 / Rogue 2 with Paladin level-1 starting equipment and Rogue picks intact.
* **Given** a character with custom picks under a renamed option key, **when** `remapOption` runs, **then** all matching picks move to the new key and `picksUnder` finds them under the new path.

## Character-scoped custom content layer

The engine supports an explicit `characterCustom` content layer passed alongside or inside the character envelope and evaluate options. Content resolution follows one deterministic precedence order:

1. `characterCustom`
2. Enabled user packs (last enabled wins)
3. Built-in SRD pack

The facade exports `pruneCharacterCustom(entity, custom)`. It drops any custom entry that no choice on `entity` references, with correct lookup for `KEYED_BY_NAME` records (`backgrounds`, `subraces`, `subclasses`, `invocations`, `boons`).

This layer replaces `CUSTOM_PACK = "Custom (this character)"` in `packages/app/src/engine/custom.ts` and `packages/app/src/state/homebrew.ts`.

Scenarios:

* **Given** a record key that exists in built-in SRD, an enabled user pack, and `characterCustom`, **when** `evaluate()` runs, **then** the `characterCustom` record wins.
* **Given** a record key present in two enabled user packs, **when** `evaluate()` runs, **then** the later enabled pack wins over the earlier pack and over built-in SRD.
* **Given** a `characterCustom` store with two custom races where only one is selected on `entity`, **when** `pruneCharacterCustom(entity, custom)` runs, **then** it keeps the selected race and drops the unused race.
* **Given** a `characterCustom` store with a custom background referenced by name under `KEYED_BY_NAME`, **when** `pruneCharacterCustom(entity, custom)` runs, **then** it keeps that background while selected and drops it once unselected.

# The facade and Built2014

The facade accepts `{ rules: "2014" | "2024", packs?, characterCustom? }` through one unified entry point in `packages/engine`.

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

## Content lists and on-demand monsters

`listRecords`, `getRecord`, `contentFor`, `needsMonsters`, `loadMonsters`, and `isMonstersLoaded` work identically for `"2014"` (`srd51` and `srd51-monsters`) and `"2024"` (`srd52` and `srd52-monsters`). Each edition loads its own content chunk so a 2014 character loads no 2024 content and a 2024 character loads no 2014 content.

## `Built2014`

`Built2014` is the typed computed sheet of a 2014 character.

| Group | Fields |
|---|---|
| Identity | `name`, `race`, `subrace`, `size`, `creatureType`, `background`, `alignment`, `speed`, `speeds`, `darkvision`. |
| Abilities | `baseAbilities`, `abilityIncreases` (with provenance), `abilityMinimums`, `abilityMinimumBoosts`, `abilities`, `abilityModifiers`. Generation constants: `STANDARD_ARRAY` `[15, 14, 13, 12, 10, 8]`, 27-point buy (scores 8 to 15), 4d6-drop-lowest, ASI cap 20, manual bounds 1 to 30. |
| Classes, HP, and Hit Dice | `classes`, `classLevels`, `subclasses`, `totalLevel`, `proficiencyBonus`, `hitPointsPerLevel`, `classHitPoints`, `maxHitPoints`, `hitPointDice`. |
| Proficiencies and defenses | `savingThrowProficiencies`, `saveBonuses`, `skillProficiencies`, `expertise`, `skillBonuses`, `passivePerception`, `toolProficiencies`, `weaponProficiencies`, `armorProficiencies`, `languages`, `resistances`, `immunities`, `vulnerabilities`, `conditionImmunities`. |
| Armor Class and attacks | `wornArmor`, `shield`, `armorClassOptions`, `armorClassFormula`, `baseArmorClass`, `armorClass` (including natural-armor formulas such as Lizardfolk `13 + DEX` and Tortle `17`), `initiative`, `attacksPerAction`, `weaponAttacks` (damage dice, versatile dice, off-hand/dual-wield, damage type, display name), `cantripAttacks`, `specialAttacks` (typed melee, ranged, and area geometry). |
| Features and resources | `features` (`id`, `source`, `level`, `pickGroup`, `section`: `"action" | "bonus-action" | "reaction" | "trait"`, evaluated scaled `uses`); `resources` (7 SRD class resources, pack resources, shared pools, option costs, and slot-cost features). |
| Spellcasting | `spellcasting` (ability, `saveDc`, `attackBonus`, `knownMode`: `"schedule" | "all" | "acquire"`, cantrips, known/spellbook/prepared spells, `alwaysPrepared`, `ritualOnly`, `atWill`, `invocationCost`, `castNote`); `innateSpells` (race and feat spells with `saveDc`, `attackBonus`, structured uses, cast notes); separate `spellSlots` (9 levels) and `pactSlots`. |
| Equipment, weight, and magic items | `inventory`, `magicItems`, `attunedItems` (capped at 3), `itemUses`, `coins` (`cp`, `sp`, `ep`, `gp`, `pp`), `totalGoldValue`, `totalWeight`, `carryingCapacity`, `encumbranceStatus`. |

# 2014 rules

This section specifies the 2014 rules implemented in `packages/engine/src/rules2014/`.

## Base rules, HP, AC, and attacks

ORC-539 implements the 2014 core character calculations.

- Ability scores support Standard Array `[15, 14, 13, 12, 10, 8]`, 27-point buy (8 to 15), 4d6-drop-lowest, and manual entry (bounds 1 to 30). Ability Score Improvements cap at 20 unless a feature raises the cap.
- Proficiency bonus is `2 + Math.floor((totalLevel - 1) / 4)`.
- Hit points grant the maximum hit die at character level 1 and use `averageHitPoints(die) = die / 2 + 1` for average HP mode. The engine reconciles per-level and per-class HP and aggregates `hitPointDice` by die size.
- Armor Class computes all valid formulas into `armorClassOptions` and picks the highest default formula for `baseArmorClass` and `armorClass`. Natural-armor formulas include Lizardfolk (`13 + DEX`) and Tortle (`17`), with Tortle winning when both apply.
- `weaponAttacks` computes attack bonuses, damage dice, versatile dice, off-hand/dual-wield lines, magic bonuses, damage types, and display names. `specialAttacks` emits typed melee, ranged, and area attack geometry.

Scenarios:

* **Given** a level 5 character with 16 Constitution and Fighter hit die d10 on average HP, **when** `evaluate()` runs, **then** `proficiencyBonus` is `3` and `maxHitPoints` is `10 + 4 * 6 + 5 * 3 = 49`.
* **Given** a character with both Lizardfolk natural armor (`13 + DEX`) and Tortle natural armor (`17`) with Dexterity 14, **when** `evaluate()` runs, **then** `armorClassOptions` lists both formulas and the Tortle `17` formula wins.
* **Given** a character wielding a Longsword and a Dagger in the off hand, **when** `evaluate()` runs, **then** `weaponAttacks` includes versatile damage `1d10` on the Longsword and an off-hand line on the Dagger without adding the ability modifier to off-hand damage unless Two-Weapon Fighting applies.
* **Given** a manual ability score outside `1` to `30`, **when** validation runs, **then** `evaluate()` reports a problem and clamps or rejects the invalid value.

## Spellcasting and cantrip attacks

ORC-540 implements 2014 spellcasting and structured cantrip attacks.

- Classes use one of three `knownMode` values: `"schedule"` (Bard, Ranger, Sorcerer, Warlock), `"all"` (Cleric, Druid, Paladin), or `"acquire"` (Wizard spellbook).
- Prepared spell count is `Math.max(1, abilityMod + Math.floor(classLevel / factor))` (`factor` is `1` for Cleric, Druid, Wizard; `2` for Paladin).
- Multiclass caster level truncates half-casters and third-casters: `full + Math.floor(half / 2) + Math.floor(third / 3)`.
- The engine exports `SCHEDULES` and `SUBCLASS_SPELL_LEVELS` (`cleric: [1, 3, 5, 7, 9]`, `paladin: [3, 5, 9, 13, 17]`, `warlock: [1, 3, 5, 7, 9]`).
- `spellSlots` (levels 1 to 9) and `pactSlots` stay separate without untangling. This removes duplicated `PACT_SLOTS`. Prepared spells read and write directly on the entity (ORC-120).
- Racial and feat spells appear in `innateSpells` with `saveDc`, `attackBonus`, structured uses, and cast notes. This resolves ORC-494 (race spells) and ORC-509 gap 1.
- Invocation spells use structured metadata instead of `INVOCATION_SPELLS`. Mystic Arcanum offers SRD and enabled pack spells of the matching level (ORC-494). At-will, ritual-only, and always-prepared marks come from data rather than qualifier regexes.
- `cantripAttacks` emits structured attack rows for class, racial, and feat cantrips with attack roll or save, damage dice, and damage type. Each row includes character-level scaling tiers at levels 1, 5, 11, and 17 (extra dice or extra beams) and feature damage bonuses such as Agonizing Blast (ORC-509).

Scenarios:

* **Given** a Paladin 3 / Wizard 2 multiclass character, **when** `evaluate()` runs, **then** the multiclass caster level is `2 + Math.floor(3 / 2) = 3` and `spellSlots` matches a level-3 full caster.
* **Given** a Warlock 5 / Sorcerer 3 character, **when** `evaluate()` runs, **then** `spellSlots` holds level-3 Sorcerer slots and `pactSlots` holds two 3rd-level Pact Magic slots separately.
* **Given** a Tiefling at level 5 with Charisma 14, **when** `evaluate()` runs, **then** `innateSpells` contains Thaumaturgy, Hellish Rebuke (2nd-level cast note, 1/long rest), and Darkness (1/long rest) with `saveDc` `13` and `attackBonus` `+5`.
* **Given** a Warlock 5 with Eldritch Blast, Charisma 18, and Agonizing Blast, **when** `evaluate()` runs, **then** `cantripAttacks` reports two beams of `1d10 + 4` force damage.
* **Given** a Warlock 11 with a homebrew 6th-level Warlock spell pack enabled, **when** `evaluate()` builds the Mystic Arcanum (6th level) selection, **then** both SRD 5.1 and pack 6th-level Warlock spells appear as options.

## Classes, subclasses, level tables, and class resources

ORC-240 implements all 12 SRD 5.1 classes and their 12 SRD subclasses from level 1 to level 20.

- Every class preserves exact DMV keys, selection order, multiclass prerequisites, proficiencies, and starting equipment.
- `Built2014.resources` natively produces all 7 SRD class resources: Barbarian Rage, Bard Bardic Inspiration, Cleric and Paladin shared Channel Divinity, Druid Wild Shape, Monk Ki, and Sorcerer Sorcery Points.
- Resources support shared-pool merging (`shared/<key>` takes the larger maximum across contributing classes), option costs (`fixed`, `chosen`, `slot`), and slot-cost features (Paladin Divine Smite, Ranger Primeval Awareness).
- `Built2014.features` carries `id`, `source`, `level`, `pickGroup`, and `section` (`"action" | "bonus-action" | "reaction" | "trait"`). It also carries evaluated scaled `uses` (`ability`, `proficiency`, `level`, and `table` with `"unlimited"`, `times`, `plus`, and `min`).

Scenarios:

* **Given** a Cleric 6 / Paladin 3 character, **when** `evaluate()` runs, **then** `resources` merges Channel Divinity under `shared/channel-divinity` with maximum `2` (the larger of Cleric's 2 and Paladin's 1).
* **Given** a level 20 Barbarian, **when** `evaluate()` runs, **then** the Rage resource has maximum `"unlimited"`.
* **Given** a level 5 Paladin, **when** `evaluate()` runs, **then** Divine Smite appears as a slot-cost feature linked to spell slots rather than a counted pool.
* **Given** a level 3 Battle Master or Champion Fighter with a Fighting Style pick, **when** `evaluate()` runs, **then** each class feature carries its `id`, `source`, `level`, `pickGroup`, and `section`.

## Races, subraces, backgrounds, feats, invocations, boons, and monsters

ORC-541 implements all remaining SRD 5.1 character options and lazy-loaded monsters.

- All 9 SRD 5.1 races and their subraces, including Standard Human (`+1` to all six abilities) and Variant Human.
- Dragonborn Breath Weapon computes damage scaling (`2d6` at level 1, `3d6` at level 6, `4d6` at level 11, `5d6` at level 16), save DC (`8 + CON + proficiency`), and `short-rest` recharge (resolving ORC-495).
- Acolyte background with structured starting equipment choices, including a holy symbol choice.
- Grappler feat, all SRD 5.1 Eldritch Invocations with prerequisites, and all 3 Pact Boons (Pact of the Chain, Pact of the Blade, Pact of the Tome).
- Lazy-loaded `srd51-monsters.json` for Wild Shape, Find Familiar, and compendium lookup.

Scenarios:

* **Given** a level 11 Red Dragonborn with Constitution 14, **when** `evaluate()` runs, **then** Breath Weapon has `4d6` fire damage, save DC `8 + 2 + 4 = 14`, and `short-rest` recharge.
* **Given** a Standard Human with base abilities `[10, 10, 10, 10, 10, 10]`, **when** `evaluate()` runs, **then** every final ability score is `11`.
* **Given** a Warlock 3 with Pact of the Tome, **when** `evaluate()` runs, **then** Book of Ancient Secrets has `available: true` while Thirsting Blade (requires level 5 and Pact of the Blade) has `available: false` with structured unmet prerequisites.
* **Given** a Druid 2 before `loadMonsters("2014")` runs, **when** `needsMonsters(entity, { rules: "2014" })` is called, **then** it returns `true` without loading `srd51-monsters.json`.

## Magic item charges, uses, and attunement

ORC-539 implements the magic-item rules settled in ORC-527[^orc-527] and reuses the attunement rules from ORC-258.[^engine-2024]

- Attunement caps at 3 items (`MAX_ATTUNED_ITEMS = 3`). An item with `attunement: true` gates its effects, traits, and prerequisites on attunement.
- Item uses on SRD magic items and gear have five fields: `unit` (for example `"charge"`), `amount` per copy (a roll takes the highest result), `recharge` (`"short-rest" | "long-rest" | "dawn" | "turn" | "none"` or short text such as `"7 days"`), `recover` (`"all"`, a number, or a roll such as `"1d6 + 1"`), and `options`. Each option carries a name plus a fixed cost, a chosen cost, or its own uses.
- A separate `consumed: boolean` ("used up") flag marks 49 single-use magic items and 18 mundane gear items. Those 18 items are Acid, Alchemist's fire, Antitoxin, Arrow, Blowgun needle, Crossbow bolt, Sling bullet, Firearm bullet, Ball bearings, Caltrops, Candle, Holy water, Oil, Basic poison, Potion of healing, Rations, and Torch. Healer's kit has `10` uses and `recharge: "none"`.
- Item uses resolve in strict four-level precedence:
  1. Character manual override in `orc-alchemy.items/facts`.
  2. Custom item fields.
  3. Homebrew magic item keys (`orc-alchemy.items/uses`).
  4. Built-in SRD data in `srd51.json` (and `srd52.json` for 2024).
- When an item carries uses data, it replaces any counted engine feature entry. This resolves the 21 counted item features. Uncounted item traits (25 items) stay in `features` with the item as their Feature source.
- `srd51.json` fixes the 7 `@pubdoor/dmv` item data errors recorded in ORC-527. Those fixes are Eyes of Charming (3 charges, all back at dawn), Staff of the Magi Spell Absorption (unlimited), Boots of Speed (10-minute budget), Wand of the War Mage `+1`/`+2`/`+3` (`description` key), Cloak of Arachnida spelling, Staff of Charming text, and distinct feature IDs for the 10 Dragon Scale Mails.
- Non-SRD items (Driftglobe, Sending Stones, Rod of the Pact Keeper `+1` to `+3`, Cloak of Invisibility) are excluded from `srd51.json` under SRD licensing. Saved characters that reference them surface as unresolved or homebrew items unless a user pack supplies them, and the app keeps migration notes for those keys.
- Spent counts use stable IDs `item/<list>/<key>` and `item/<list>/<key>/<option>`.

Scenarios:

* **Given** a character attuned to 3 magic items, **when** the player attunes a 4th magic item, **then** `evaluate()` reports an attunement-limit problem and does not apply the 4th item's gated effects.
* **Given** a character carrying Eyes of Charming and a manual override in `orc-alchemy.items/facts` setting 5 charges, **when** `evaluate()` runs, **then** `itemUses` uses the manual override of 5 charges instead of the SRD value of 3.
* **Given** a character with a Staff of the Magi (which has uses data), **when** `evaluate()` runs, **then** `itemUses` holds the staff's charges and options, Spell Absorption is unlimited, and `features` emits no duplicate counted entry.
* **Given** a character with a Potion of healing and a Healer's kit, **when** `evaluate()` runs, **then** Potion of healing has `consumed: true` and Healer's kit has `10` uses with `recharge: "none"`.
* **Given** a saved character referencing `driftglobe` with no user pack providing it, **when** `evaluate()` runs, **then** the engine keeps the character loadable and reports an unresolved item reference problem.

## Equipment weight, carrying capacity, and coinage

ORC-539 implements the weight, carrying capacity, and coinage rules settled in ORC-528.[^orc-528]

- `totalWeight` sums `weight * quantity` across every item in `inventory` (equipped or not, custom items, and starting equipment picks) plus coin weight.
- Per-unit ammunition weight equals bundle weight divided by bundle count (for example, 1 Arrow weighs `0.05` lb.).
- A pack counts the weight of its contents once. When a pack is expanded into item rows, the container row adds `0`.
- Items with no weight add `0` and display a dash. SRD and homebrew items have no manual weight override; only custom items have a weight field. Homebrew magic weapons and armor inherit their base item weight.
- `srd51.json` adds the missing SRD 5.1 weights: Shield (`6` lb.) plus the 7 magic shields, 23 tools and kits, and 10 musical instruments.
- `coins` holds five non-negative integer counts: `cp`, `sp`, `ep`, `gp`, and `pp`. Fifty coins of any type weigh `1` lb. Gems weigh `0`. `totalGoldValue` uses `COIN_GP` (`cp: 0.01`, `sp: 0.1`, `ep: 0.5`, `gp: 1`, `pp: 10`). Coin mutations refuse any change that takes a count below `0`, and perform no automatic coin conversion.
- `carryingCapacity` equals `effectiveStrength * 15 * sizeFactor`. The `sizeFactor` values are Tiny `0.5`, Small `1`, Medium `1`, Large `2`, Huge `4`, and Gargantuan `8`. Carrying size starts at the race size and accepts a per-character `carryingSizeOverride` (for traits such as Powerful Build).
- Under the base rule, `encumbranceStatus` is `"over-capacity"` strictly when `totalWeight > carryingCapacity` (not when equal). With the optional 2014 `variantEncumbrance` flag enabled, thresholds are `"encumbered"` (`> 5 * STR * sizeFactor`), `"heavily-encumbered"` (`> 10 * STR * sizeFactor`), and `"over-capacity"` (`> 15 * STR * sizeFactor`). Both marks are informational only and change no speed or roll values.
- For 2024 characters, SRD 5.2.1 uses the same coin weight and carrying capacity table, omits variant encumbrance, and sets Goliath Powerful Build to start carrying size one step larger.

Scenarios:

* **Given** a Medium character with Strength 10 carrying 20 Arrows (`1` lb.), 1 Shield (`6` lb.), and 100 gp (`2` lb.), **when** `evaluate()` runs, **then** `totalWeight` is `9`, `carryingCapacity` is `150`, and `encumbranceStatus` is `"normal"`.
* **Given** a Medium character with Strength 10 carrying exactly `150` lb., **when** `evaluate()` runs under the base rule, **then** `encumbranceStatus` is `"normal"`, and at `150.05` lb. it becomes `"over-capacity"`.
* **Given** a Medium character with Strength 10 carrying `101` lb. with `variantEncumbrance: true`, **when** `evaluate()` runs, **then** `encumbranceStatus` is `"heavily-encumbered"` and walking speed does not change.
* **Given** a Medium character with `carryingSizeOverride: "large"` and Strength 14, **when** `evaluate()` runs, **then** `carryingCapacity` is `14 * 15 * 2 = 420`.
* **Given** a character with `5` gp, **when** a coin mutation attempts to subtract `6` gp, **then** the engine refuses the mutation without converting other coin types.

## Custom Origin and editable built-in records

ORC-139 implements Custom Origin and editable built-in record lookup natively in `rules2014`.

- Custom Origin acts as a first-class overlay on any 2014 SRD or homebrew race. It allows moving racial ability bonuses (with no stacking on one ability and protection of negative ability penalties), swapping languages, swapping skills, swapping tools, and swapping weapons for weapons or tools.
- The overlay applies as selections and modifiers without cloning the race or dropping subrace or ancestry choices. All Custom Origin labels use original phrasing rather than Tasha's text.
- The facade returns any built-in SRD race, subrace, background, or feat in the exact editable record schema used by `characterCustom`. This eliminates `srdRaceCopy`, `custom-subrace.ts`, `custom-background.ts`, `race-gives.ts`, and template scraping.

Scenarios:

* **Given** a High Elf with Custom Origin enabled, **when** the player moves the `+2` Dexterity bonus to Constitution, **then** Constitution gains `+2`, Dexterity gains `0`, and High Elf subrace choices (including the bonus cantrip) remain intact.
* **Given** a race with `+2` Strength and `+1` Constitution under Custom Origin, **when** the player tries to assign both bonuses to Strength, **then** the second bonus option for Strength has `available: false` to prevent stacking.
* **Given** a homebrew race with a `-2` Intelligence penalty under Custom Origin, **when** `evaluate()` builds Custom Origin options, **then** the negative bonus cannot be moved.
* **When** the caller requests an editable copy of built-in `"elf"` or `"acolyte"`, **then** the engine returns a valid `characterCustom` record with all traits, proficiencies, and choices preserved.

# Play-state rules

ORC-542 provides pure, edition-aware play-state transition functions in `packages/engine/src/play/` for both `"2014"` and `"2024"`. UI copy, layout, and toast strings stay in [Sheet interactivity spec](sheet-interactivity.md), [Spells panel spec](spells-panel.md), and [Features and traits spec](features-and-traits.md).

## Play-state schema

`packages/engine` owns the typed `PlayState` schema:

- `currentHp`, `tempHp`, `deathSaves` (`{ successes, failures }`), `hitDiceSpent`.
- `spent` (keyed by feature, resource, or item ID with no Transit `escapeKey`).
- `slotsSpent` (regular spell slots and Pact Magic slots stored separately).
- `preparedSpells`, `concentration`, `conditions`, `exhaustion` (`0` to `6`), `inspiration`.
- `acPick`, `carryingSizeOverride`, `variantEncumbrance`, `coins`, `itemOverrides`.

Scenarios:

* **When** `initialPlayState(built)` runs on a new character, **then** `currentHp` equals `built.maxHitPoints`, `tempHp` is `0`, `exhaustion` is `0`, `spent` is empty, and `slotsSpent` separates regular and pact slots.
* **Given** a `spent` key containing `/` such as `"item/magic-items/wand-of-magic-missiles"`, **when** play state serializes and parses as JSON, **then** the key round-trips unchanged with no Transit `escapeKey`.

## Exhaustion and conditions

Exhaustion and condition rules branch on `rules: "2014" | "2024"`:

- `"2014"` exhaustion: level 1 gives disadvantage on ability checks; level 2 halves speed; level 3 adds disadvantage on attack rolls and saving throws. Level 4 halves max HP (`Math.floor(max / 2)`) and clamps and stores `currentHp` when crossing from `< 4` to `>= 4`. Level 5 sets speed to `0`; level 6 causes death.
- `"2024"` exhaustion: each level applies `-2 * level` to D20 Tests (ability checks, attack rolls, saving throws) and `-5 * level` ft. to speed; level 6 causes death.
- `SPEED_ZERO` conditions are `grappled`, `paralyzed`, `petrified`, `restrained`, `stunned`, and `unconscious`.
- `INCAPACITATING` conditions are `incapacitated`, `paralyzed`, `petrified`, `stunned`, and `unconscious`.
- Reaching `0` HP applies Unconscious automatically unless the character is dead (`deathSaves.failures === 3` or `exhaustion === 6`). Condition immunities from `Built` filter or flag immune conditions, and the API derives active roll disadvantages.

Scenarios:

* **Given** a `"2014"` character with max HP `35` and `currentHp: 30` at exhaustion `3`, **when** exhaustion rises to `4`, **then** effective max HP becomes `17` and `currentHp` clamps to `17`.
* **Given** a `"2024"` character with walking speed `30` at exhaustion `3`, **when** derived play values compute, **then** D20 Tests take `-6`, walking speed is `15` ft., and max HP is unchanged.
* **Given** a character with `conditionImmunities` containing `"poisoned"`, **when** conditions are evaluated, **then** immunity is surfaced for `"poisoned"`.
* **Given** a character with `currentHp: 0` and `deathSaves.failures: 3`, **when** derived conditions compute, **then** the character is Dead and does not gain automatic Unconscious.

## Concentration

Concentration save DC branches by edition:

- `"2014"`: `Math.max(10, Math.floor(damage / 2))` (uncapped).
- `"2024"`: `Math.min(30, Math.max(10, Math.floor(damage / 2)))`.

Concentration ends automatically at `0` HP, when an `INCAPACITATING` condition is added, on Long Rest, or when casting a new concentration spell (which also returns conflict metadata before replacement).

Scenarios:

* **Given** a concentrating `"2014"` character taking `70` damage, **when** `concentrationSaveDc(70, "2014")` runs, **then** the save DC is `35`.
* **Given** a concentrating `"2024"` character taking `70` damage, **when** `concentrationSaveDc(70, "2024")` runs, **then** the save DC caps at `30`.
* **Given** a concentrating character, **when** `stunned` is added or damage drops `currentHp` to `0`, **then** `concentration` clears to `null`.
* **Given** a character concentrating on Bless, **when** casting Hold Person, **then** the cast helper flags a concentration conflict and replaces `concentration` when confirmed.

## Hit points, death saves, and Hit Dice

- Damage subtracts from `tempHp` first, then `currentHp` (floored at `0`). Overflow damage greater than or equal to `maxHitPoints` causes instant death (`deathSaves.failures = 3`). Damage taken while already at `0` HP adds `1` death-save failure (`2` when flagged as a critical hit) and clears Stable.
- Healing caps at effective max HP (halved under 2014 exhaustion `>= 4`), clears `deathSaves`, and works even from Dead.
- Setting HP caps at effective max HP and clears `deathSaves` when the new HP is greater than `0`. Setting `tempHp` replaces the current value (`0` clears it).
- Hit Die healing adds `Math.max(0, roll + conModifier)`. Spending a Hit Die heals and increments `hitDiceSpent`; regaining a Hit Die decrements `hitDiceSpent` without changing HP.

Scenarios:

* **Given** a character with `currentHp: 10`, `tempHp: 5`, and `maxHitPoints: 20`, **when** `12` damage is applied, **then** `tempHp` becomes `0` and `currentHp` becomes `3`.
* **Given** a character with `currentHp: 5` and `maxHitPoints: 20`, **when** `25` damage is applied, **then** `currentHp` is `0` and `deathSaves.failures` is `3` (instant death).
* **Given** a character at `0` HP with `1` failure, **when** a critical hit deals damage, **then** `deathSaves.failures` becomes `3`.
* **Given** a character with Constitution modifier `-2` who spends a d6 Hit Die and rolls `1`, **when** `spendHitDie` runs, **then** healing is `0` (not negative) and `hitDiceSpent` increments by `1`.

## Short Rest, Long Rest, and Dawn

- **Short Rest**: supports optional Hit Dice spend, restores Pact Magic slots, and restores short-rest features and resource rules. It also supports structured class recovery (`Arcane Recovery` for Wizard: `Math.ceil(wizardLevel / 2)` total slot levels up to 5th level, non-pact slots only; `Natural Recovery` for Circle of the Land Druid). Recovery eligibility comes from structured metadata on `Built`, not feature-name matching.
- **Long Rest**: restores `currentHp` to effective max HP, clears `tempHp`, `deathSaves`, and `concentration`, and restores all regular and pact slots. It restores short-rest and long-rest features and resources (using short-rest rules when no long-rest rule exists) and restores dawn features and resources when the Dawn flag is true. It regains Hit Dice by edition (`"2014"`: `Math.max(1, Math.floor(total / 2))` largest die first; `"2024"`: all Hit Point Dice) and reduces `exhaustion` by `1` when the food-and-water flag is true. Conditions and Inspiration stay unchanged.
- **Dawn**: restores dawn features, dawn resources, and dawn-recharging magic items using fixed amounts, `"all"`, or user-entered roll recovery amounts.

Scenarios:

* **Given** a level 5 Wizard with spent 1st, 2nd, and 3rd-level slots, **when** Short Rest runs with Arcane Recovery, **then** the engine allows recovering up to `Math.ceil(5 / 2) = 3` total slot levels (for example one 3rd-level slot or one 2nd-level and one 1st-level slot) and refuses 6th-level slots or pact slots.
* **Given** a `"2014"` Fighter 3 (d10) / Wizard 2 (d6) with all 5 Hit Dice spent, **when** Long Rest runs, **then** it regains `Math.max(1, Math.floor(5 / 2)) = 2` Hit Dice from the d10 pool first.
* **Given** a `"2024"` character with 5 spent Hit Point Dice, **when** Long Rest runs, **then** all 5 Hit Point Dice are regained.
* **Given** a character with a Wand of Magic Missiles (`4` spent of `7` charges) and a user-entered dawn roll of `3`, **when** Dawn runs, **then** spent charges drop from `4` to `1`.

## Spell casting, preparation, upcasting, and AC pick

- Cast eligibility checks regular slots, Pact Magic slots, innate and feature uses, invocation-linked spells, Mystic Arcanum, ritual-only spells, and at-will spells. Casting consumes the chosen slot or use and returns a single-step undo snapshot. Slot-cost features (Divine Smite, Primeval Awareness) spend slots through the same API.
- Prepared-spell classification tags each spell as `"can-change"`, `"always"`, `"known"`, or `"cantrip"`, and reports prepared count status as `"under"`, `"at"`, `"over"`, or `"no-limit"`.
- Upcasting computes scaled dice, target counts, hit points, or Challenge Rating from structured `higherLevels` data, falling back to text when a spell has non-numeric scaling.
- `setAcPick` selects an option from `Built.armorClassOptions` without mutating equipped gear.

Scenarios:

* **Given** a Wizard with a 3rd-level Fireball and a 5th-level slot selected, **when** `castSpell` runs, **then** one 5th-level slot is spent, upcasting reports `10d6` damage, and the returned undo snapshot restores the slot in one step.
* **Given** a Cleric with 4 prepared slots and 5 changeable spells prepared, **when** prepared status runs, **then** Domain spells are classified `"always"` (excluded from the count) and status is `"over"`.
* **Given** a character with zero remaining slots of level 3 or higher, **when** `castEligibility` checks Fireball, **then** casting is disallowed with an explicit no-slot reason.
* **Given** a Barbarian wearing Chain Shirt with Unarmored Defense available, **when** `setAcPick` chooses Unarmored Defense, **then** `acPick` updates and the worn Chain Shirt remains in `inventory`.

# Content

## SRD 5.1 packs and reference catalogs

`packages/engine/content/srd51.json` and `packages/engine/content/srd51-monsters.json` hold all built-in `rules: "2014"` content:

- 12 classes, 12 subclasses, 9 races and their subraces, Acolyte background, Grappler feat, all SRD 5.1 Eldritch Invocations, and 3 Pact Boons.
- 319 spells with all 11 ORC-277 fixes: `tsunami` added, `heroes-feast` duration set to `"Instantaneous"` with description text moved out of duration, and the 9 rewritten spells verified against SRD 5.1. Each spell includes explicit `concentration`, `ritual`, `higherLevels`, `classes`, and structured cantrip attack, save, and scaling data.
- Equipment, weapons, armor, gear, packs, and magic items with all ORC-527 uses, consumed flags, and error fixes and all ORC-528 missing weights.
- Lazy-loaded `srd51-monsters.json`.
- Complete prose and tables: class and subclass descriptions, full Compendium prose (preserving or structuring `[[type:key|text]]` cross-links), and structured 1 to 20 class level tables. This replaces `packages/app/src/compendium/srd/*.json` (18 files, ~253 KB), `srd-text.ts`, `srd-lists.ts`, `class-detail.ts` trial probes, and `state/class-tables.ts`.
- Complete SRD 5.1 reference catalogs: abilities (6), skills (18), damage types (13), conditions (14 plus Exhaustion 1 to 6 and Death Saves prose), languages, tools (39: musical instruments, artisan's tools, gaming sets, misc tools, vehicles), adventuring gear, clothes, holy symbols, weapons, armor, weapon properties (10), sizes (6), creature types (15), alignments, Challenge Ratings, magic-item types and rarities, and feat prerequisite metadata. This replaces hardcoded lists in `packages/app/src/components/builders/{fields,BackgroundForm,ClassForm,SubclassForm,SpellForm,MagicItemBase,MonsterForm,MagicItemForm}.tsx`.

## Contract C3 key preservation

Every built-in SRD 5.1 record keeps the exact bare DMV key from `@pubdoor/dmv` (`fixtures/orcbrew/_srd-baseline.template.json.gz`), per [01: The compatibility contract](../plan/01-compatibility-contract.md).[^compat]

Examples include `elf`, `wizard`, `acid-arrow`, `champion`, `martial-archetype`, the 16 explicit spell keys, subclass selection keys, and `ref` paths. Keys stay bare inside `rules: "2014"` and are qualified by edition only at the app storage and route seam.

Scenarios:

* **When** the C3 key-preservation test compares `srd51.json` against `fixtures/orcbrew/_srd-baseline.template.json.gz`, **then** every class, subclass, race, subrace, background, feat, spell, invocation, boon, and `ref` key matches exactly.
* **Given** a legacy character referencing bare key `"acid-arrow"` and selection key `"martial-archetype"`, **when** `evaluate()` runs under `rules: "2014"`, **then** both resolve with zero unknown-option problems.
* **Given** a 2014 spell `"fireball"` and a 2024 spell `"srd52:fireball"`, **when** each is queried through its own edition facade, **then** 2014 returns bare `"fireball"` and 2024 returns `"srd52:fireball"`.

## Hooks

2014 hooks live in `packages/engine/src/rules2014/hooks/`, mirroring the [2024 engine spec](2024-engine.md) and [2024 content format](2024-content-format.md).[^format-2024] Each hook has a name, typed arguments, registry entry, and dedicated unit test.

# Homebrew and legacy import

## 2014 homebrew format at rest

Per ORC-536 (decided 2026-12-19), 2014 user homebrew packs remain in `.orcbrew` format at rest in the browser `packs` store (`rules: "2014"`).[^orc-536] `packages/engine` converts each pack to engine content on load. The 2024 JSON pack format stays for 2024 content only.[^format-2024]

Settled reasons:

- Stored packs and customized characters need no data migration at cutover.
- The 13 homebrew forms and 72 app files that read the stored `.orcbrew` shape keep working without rewrite.
- Converter fixes reach every stored pack on its next load.
- This aligns with ORC-96 in [2024 content format](2024-content-format.md).

Accepted cost: the codebase maintains two homebrew formats (one per edition). Load-time conversion may cache converted packs by pack ID and `updatedAt` if profiling shows a need.

Pack resources from ORC-476 stay under the four `orc-alchemy.content/*` keys (`resources`, `cost`, `pick-costs`, `amount`) in the stored pack.

Scenarios:

* **Given** a stored 2014 pack in `.orcbrew` form with `orc-alchemy.content/resources`, **when** `evaluate()` loads the pack, **then** the engine converts it in memory without mutating the stored pack and surfaces its class resources.
* **Given** a converter bug fix shipped in a new release, **when** a previously stored `.orcbrew` pack loads again, **then** the fix takes effect immediately with no IndexedDB migration.
* **Given** a 2024 JSON pack passed to `rules: "2014"`, **when** the loader validates options, **then** it rejects the mismatched edition cleanly.

## Pure-TS EDN parser with line numbers

ORC-125 implements a pure TypeScript EDN lexer, parser, and printer in `packages/engine/src/edn/`.

- Supports full DMV and OrcPub EDN syntax: maps, vectors, sets, lists, keywords, namespaced keywords, tagged literals, comments, strings, numbers, booleans, `nil`, UTF-8 BOM stripping, and trailing commas.
- Tracks exact 1-indexed `line` and `column` on every parse error and populates `log.line` and `log.message` for unexpected EOF, unmatched `]`, `}`, or `)`, unknown tags, and odd map forms.
- Rejects a damaged top-level pack that is not a map instead of silently skipping it (replacing `packages/app/src/engine/import.ts` lines 306 to 308).

Scenarios:

* **Given** a valid `.orcbrew` file with a UTF-8 BOM, comments, namespaced keywords, and trailing commas, **when** the EDN parser runs, **then** it produces the exact nested data structure with zero errors.
* **Given** an EDN file with an unclosed map on line 14 column 7, **when** the parser runs, **then** it returns a structured error with `line: 14`, `column: 7`, and a clear message.
* **Given** an EDN file with an odd number of forms inside a map on line 9, **when** the parser runs, **then** it fails with `line: 9` and an odd-map message.
* **Given** a top-level EDN vector `[1 2 3]` imported as a pack, **when** the pack parser runs, **then** it rejects the file as a non-map pack rather than returning an empty pack list.

## `.orcbrew` pipeline, conflict settlement, and static validation

ORC-241 implements the complete `.orcbrew` pipeline in `packages/engine/src/orcbrew/`.

- **Cleaning**: normalizes all 10 drift forms (`drift-01` through `drift-10`), patch D5 normalizations (`drift-11` bare ability keys in the five positions, `drift-12` `:choose 1` default on skill choices), and UTF-8 BOM.
- **Conversion**: supports the full bounded `.orcbrew` vocabulary: 22 `:props` keys, 12 `level-modifier` types, 6 selection keys, and per-type fields across all 13 content types. It also converts scaled feature uses from engine 0.4.0, `orc-alchemy.content/*` pack resources and option costs (ORC-476), `:disabled?` flags, `nameToKw`, and `KEYED_BY_NAME` records (`backgrounds`, `subraces`, `subclasses`, `invocations`, `boons`) to resolve ORC-402.
- **Single-pass parsing and static validation**: returns per-file pack IDs directly, which removes the ~90 ms double-parse in `packages/app/src/state/homebrew.ts`. It reports unknown or dangling weapon and reference keys as structured load issues instead of template crashes. This removes `unknown-weapons.ts` and trial `buildTemplate()` quarantine loops, and emits `backgroundKeyWarnings` statically.
- **Conflict settlement**: provides `internalCopies`, `settledBy`, and `applyResolutions` with batched rename inside `packages/engine`. This replaces `packages/app/src/engine/conflicts.ts`.
- **Export and Transit isolation**: `validateForExport` and `exportOrcbrew` / `orcbrewToEdn` emit valid EDN. All Transit-JSON wire helpers stay inside `packages/engine` so `packages/app` handles plain TypeScript objects only.

Scenarios:

* **Given** a pack containing all 12 drift forms (`drift-01` through `drift-12`), **when** the `.orcbrew` cleaner runs, **then** every drift form normalizes cleanly and converts to valid engine content.
* **Given** a pack with a custom subclass referencing an unknown weapon key `"laser-rifle"`, **when** the loader validates the pack, **then** it reports a structured load issue and still loads the rest of the pack without crashing template construction.
* **Given** two packs defining the same spell key, **when** `internalCopies`, `settledBy`, and `applyResolutions` run, **then** the chosen resolution renames keys in one batch and updates internal references consistently.
* **Given** a `KEYED_BY_NAME` background whose display name differs from its map key, **when** conversion runs, **then** lookup resolves consistently (ORC-402) and `backgroundKeyWarnings` reports the mismatch statically.
* **Given** a converted pack, **when** `validateForExport` and `exportOrcbrew` run and the output is parsed back, **then** the round-trip preserves all records and `orc-alchemy.content/*` keys.

## Legacy DMV character and magic-item import/export

ORC-242 implements legacy character and magic-item import and export plus 2014 `autofill`.

- `importCharacter` and `exportCharacter` handle old-app strict entities, `dmv-character` envelopes, and server EDN (`readServerEdn` for `dmv-export.json` and bookmarklet E2E).
- Preserves all compatibility quirks R1 through R10 from [01: The compatibility contract](../plan/01-compatibility-contract.md).[^compat]
- Throws a validation error for a non-character object instead of returning an empty character. This replaces `packages/app/src/engine/import.ts` lines 398 to 402.
- Runs legacy play-state migrations inside `importCharacter`: `importOldUsesSpent` (old `features-used`), R3 `slotPositions` (both vectors and integer keys), and removal of Transit `escapeKey`.
- Runs strict validation (`checkCustom`) on untrusted character custom content with consistent `KEYED_BY_NAME` lookup (resolving ORC-402).
- Provides deterministic seeded `autofill(entity, { rules: "2014", seed, packs })`.

Scenarios:

* **Given** all 11 legacy fixtures (`fixtures/legacy/`) covering quirks R1 through R10, **when** `importCharacter` runs on each fixture, **then** every character imports with no error and preserves its sheet values and migrated play state.
* **Given** a non-character JSON object `{ "hello": "world" }`, **when** `importCharacter` runs, **then** it throws a validation error instead of returning an empty character.
* **Given** a legacy character with `features-used` and vector-encoded R3 `slotPositions`, **when** `importCharacter` runs, **then** the returned `PlayState` has unescaped `spent` keys and separated `slotsSpent`.
* **Given** a seed and `emptyCharacter("2014")`, **when** `autofill` runs twice with the same seed and packs, **then** both calls produce identical entities with zero open selections.

# The seam to the app

## Edition dispatch and code splitting

ORC-543 switches `packages/app/src/engine/edition.ts` and `packages/app/src/engine/engine.ts` so both `"2014"` and `"2024"` run on `@orc-alchemy/engine`. The app still code-splits `srd51`, `srd51-monsters`, `srd52`, and `srd52-monsters` so each edition loads only its own content chunks.

## Front-end workarounds removed at cutover

ORC-543 deletes these front-end workarounds and duplicated data files once the engine supplies them natively:

| Area | Files and workarounds deleted or simplified in `packages/app/src/` |
|---|---|
| Caches and probes | `keptEvaluate` and `buildTemplate` LRU caches (`engine/engine.ts`); trial probes in `engine/class-detail.ts`, `engine/origin-detail.ts`, `engine/removed-picks.ts`, `engine/selection-control.ts`, `engine/proficiencies.ts`, `engine/reconcile.ts`. |
| Entity and custom hacks | `engine/new-character.ts`, `engine/race-gives.ts`, `engine/strict.ts`, `engine/custom.ts` (`CUSTOM_PACK`), `engine/custom-race.ts`, `engine/custom-subrace.ts`, `engine/custom-background.ts`, `engine/unknown-weapons.ts`. |
| Homebrew workarounds | `CUSTOM_PACK`, ~90 ms double-parse, and trial `buildTemplate()` quarantine loops in `state/homebrew.ts`; `engine/conflicts.ts`. |
| Duplicated play-state and sheet logic | `engine/sheet-content.ts`, `engine/condition-texts.ts`, `engine/uses-preview.ts`, `engine/feature-path.ts`, `engine/spell-attacks.ts`, `resources/srd-resources.json`, and duplicated rules in `conditions.ts`, `rest.ts`, `hit-points.ts`, `hit-dice.ts`, `cast.ts`, `spells.ts`, `spell-prepare.ts`, `higher-levels.ts`. |
| Duplicated SRD prose and tables | `compendium/srd/*.json` (18 files, ~253 KB), `compendium/srd-text.ts`, `engine/srd-lists.ts`, `engine/spell-records.ts`, `engine/feat-text.ts`, `state/class-tables.ts`, `state/spell-records.ts`. |
| Hardcoded builder form lists | Hardcoded SRD reference arrays in `components/builders/{fields,BackgroundForm,ClassForm,SubclassForm,SpellForm,MagicItemBase,MonsterForm,MagicItemForm}.tsx`. |

## Retirement of `@pubdoor/dmv`

ORC-243 completes the cutover and removes the Clojure engine build:

1. Switch `tools/exporter-bookmarklet/docker/docker.e2e.ts` to `@orc-alchemy/engine`.
2. Remove `@pubdoor/dmv` from every `package.json` and `bun.lock`.
3. Keep `fixtures/` and the final difference report as a permanent historical record.
4. Close the six folded upkeep issues (ORC-117, ORC-120, ORC-277, ORC-402, ORC-494, ORC-495).
5. Update `AGENTS.md`, `CLAUDE.md`, and `docs/plan/` to reflect single-engine ownership.

# Test strategy

Unlike 2024, the 2014 rules have an oracle (`@pubdoor/dmv`) until ORC-243 retires it. Tests run in six groups.

| Group | What it proves |
|---|---|
| Core tests (`src/core/`) | Availability, structured prerequisites, full grant provenance, merged selections, cascade cleanup, `previewChange`, lifecycle mutations, `characterCustom`, and zero regressions on 2024 golden characters. |
| Content and C3 tests | Every SRD 5.1 key matches `fixtures/orcbrew/_srd-baseline.template.json.gz`; all 319 spells (ORC-277), all 167 magic items (the four ORC-527 checks), all weights (ORC-528), all prose, and all class tables. |
| EDN, `.orcbrew`, and legacy tests | Malformed EDN line-number fixtures (ORC-125); all 19 `.orcbrew` fixtures, `drift-01` through `drift-12`, conflict settlement, and round-trip export (ORC-241); all 11 legacy fixtures R1 to R10 and `custom-items.edn` (ORC-242); optional local private-export check (never committed). |
| Play-state tests (`src/play/`) | Every transition rule for both `"2014"` and `"2024"`, covering every edition branch (ORC-542). |
| Differential corpus (`fixtures/corpus/`) | Deterministic autofill corpus generated from `@pubdoor/dmv` (ORC-98). |
| CI difference report | Automated comparison of `@pubdoor/dmv` and `packages/engine` (`rules: "2014"`) across golden, legacy, and corpus characters (ORC-239). |

## Differential corpus and CI difference report

ORC-98 generates a deterministic differential corpus under `fixtures/corpus/` from `@pubdoor/dmv`. The corpus covers all 12 SRD classes, all 9 SRD races at levels 1, 5, 11, and 20, multiclass seeds, class-resource cases, and representative `.orcbrew` cases. The generator accepts a size argument so CI uses a small committed corpus while local runs can generate a large uncommitted corpus.

ORC-239 runs a CI difference report that evaluates all 14 golden characters (`fixtures/characters/`), all 11 legacy fixtures (`fixtures/legacy/`), and the committed corpus (`fixtures/corpus/`) on both `@pubdoor/dmv` and `packages/engine` (`rules: "2014"`).

CI fails when any character fails to import or evaluate. Changed sheet values are printed per character and grouped by sheet value as a report, not a CI failure. Intentional differences are documented and expected: the ORC-277 spell fixes, ORC-494 innate and Mystic Arcanum fixes, ORC-495 Dragonborn Breath Weapon fixes, ORC-527 magic-item fixes, ORC-528 weight fixes, and tie-breaking by first use.

Scenarios:

* **Given** the committed corpus generator with a fixed seed and size, **when** the script runs twice, **then** both runs emit byte-identical fixtures under `fixtures/corpus/`.
* **Given** all 14 golden characters, 11 legacy fixtures, and the committed corpus, **when** the CI difference report runs and all characters import and evaluate cleanly, **then** the command exits `0` and prints per-character and per-field difference summaries.
* **Given** a corpus character that throws during import or `evaluate()` on `packages/engine`, **when** the CI difference report runs, **then** the command exits non-zero and names the failing character and error.
* **Given** an intentional difference such as Dragonborn Breath Weapon scaling (ORC-495) or Shield weight (ORC-528), **when** the CI difference report runs, **then** the difference appears in the grouped report without failing CI.

# Proof for 2014 port

The *2014 port* project (ORC-97) is done when:

1. Shared core and facade upgrades pass all core tests and keep all 14 2024 golden characters green (ORC-538).
2. All 12 SRD 5.1 classes, 12 subclasses, 9 races with subraces, Acolyte, Grappler, 319 spells, magic items, invocations, boons, monsters, and Custom Origin build cleanly in `packages/engine` with Contract C3 key preservation (ORC-539, ORC-540, ORC-240, ORC-541, ORC-139).
3. The pure-TS EDN parser, `.orcbrew` pipeline, and legacy DMV importer pass all line-number, drift, conflict, round-trip, and R1 to R10 tests (ORC-125, ORC-241, ORC-242).
4. The edition-aware play-state API passes all `"2014"` and `"2024"` transition tests (ORC-542).
5. Every character in `fixtures/characters/`, `fixtures/legacy/`, and `fixtures/corpus/` imports and evaluates cleanly in the CI difference report, with every remaining difference reviewed and accepted (ORC-98, ORC-239).
6. `packages/app` runs both `"2014"` and `"2024"` on `@orc-alchemy/engine` with all listed front-end workarounds deleted (ORC-543).
7. The bookmarklet E2E test passes on `@orc-alchemy/engine`, `@pubdoor/dmv` is removed from the workspace, the six folded upkeep issues are closed, and repo docs are updated (ORC-243).

# Run order

The Build and Cutover tickets execute in this dependency order:

1. ORC-536 (Done): `.orcbrew` storage at rest.
2. ORC-537 (this spec): `docs/design/2014-engine.md` and ticket refinement.
3. ORC-98 (can run in parallel with ORC-538 and ORC-125): differential corpus in `fixtures/corpus/`.
4. ORC-538 and ORC-125 (parallel after ORC-537): shared core and facade upgrades (ORC-538) and pure-TS EDN parser (ORC-125).
5. ORC-539 (after ORC-538): 2014 base rules, `Built2014`, magic items, weight and coinage, and SRD 5.1 reference catalogs.
6. ORC-239 (after ORC-98 and ORC-539) and ORC-540 (after ORC-539): CI difference report (ORC-239) and 2014 spellcasting, cantrip attacks, and SRD 5.1 spells (ORC-540).
7. ORC-240 and ORC-541 (parallel after ORC-539 and ORC-540): SRD 5.1 classes, subclasses, level tables, and class resources (ORC-240) and SRD 5.1 races, subraces, backgrounds, feats, invocations, boons, and monsters (ORC-541).
8. ORC-139 (after ORC-541), ORC-241 (after ORC-536, ORC-125, ORC-240, ORC-541), and ORC-542 (after ORC-539, ORC-540, ORC-240) — can run in parallel once their blockers land.
9. ORC-242 (after ORC-125 and ORC-241): legacy DMV import and export, `readServerEdn`, R1 to R10, and 2014 `autofill`.
10. ORC-543 (Cutover, after ORC-239, ORC-139, ORC-241, ORC-242, ORC-542): switch `packages/app` to `@orc-alchemy/engine` and remove front-end workarounds.
11. ORC-243 (Cutover, after ORC-543): final difference review, bookmarklet E2E switch, closure of folded upkeep issues, and retirement of `@pubdoor/dmv`.

Linear has the tickets and their blocking relations. When Linear and this list disagree about the order, Linear wins.

## Folded upkeep issues

Each of these six upkeep issues is resolved by a Build ticket and closed in ORC-243 once `@pubdoor/dmv` retires:

| Upkeep issue | Resolved by | Closed by | Summary |
|---|---|---|---|
| ORC-117 | ORC-538 | ORC-243 | Option `help` text and per-option availability without dry-run probes. |
| ORC-120 | ORC-540 | ORC-243 | Direct `prepared` spell read and write on the entity. |
| ORC-277 | ORC-540 | ORC-243 | All 11 SRD 5.1 spell fixes (`tsunami`, `heroes-feast`, and 9 rewritten spells). |
| ORC-402 | ORC-241, ORC-242 | ORC-243 | Consistent `KEYED_BY_NAME` lookup in homebrew conversion and `checkCustom`. |
| ORC-494 | ORC-540 | ORC-243 | Racial innate spells and Mystic Arcanum offering SRD plus enabled pack spells. |
| ORC-495 | ORC-541 | ORC-243 | Dragonborn Breath Weapon scaling, save DC, and `short-rest` recharge. |

# After 2014 port

Once `@pubdoor/dmv` retires, one TypeScript engine serves both editions:

- The 2024 app builder and 2024 homebrew forms reuse the upgraded core (`available`, `unmetPrereqs`, `contributions`, merged `selections`, `previewChange`, lifecycle mutations, and `characterCustom`) and the edition-aware `src/play/` API directly.
- SRD 5.2.1 magic-item charges and uses can adopt the same item-uses schema in `srd52.json`.
- Engine maintenance, bug fixes, and performance work happen in one TypeScript codebase with zero Clojure build dependency.

[^orc-97]: ORC-97: Port 2014 onto the new engine and retire the Clojure build
[^orc-536]: ORC-536: Decision: 2014 homebrew format at rest (.orcbrew or JSON pack)
[^orc-527]: ORC-527: Where the uses of an SRD magic item come from, and what becomes of the item features of the engine
[^orc-528]: ORC-528: The rules of coins, weight and carrying capacity on the sheet
[^engine-2024]: 2024 engine spec
[^format-2024]: 2024 content format
[^compat]: 01: The compatibility contract
[^rules-report]: Supporting the 2024 rules
