---
type: Report
title: The last difference report of the 2014 engine
description: "Every sheet value that differs between @pubdoor/dmv 0.6.0 and the TypeScript 2014 engine across 85 characters, with the reason for each group, before @pubdoor/dmv was retired (ORC-243)."
tags: [rules-2014, engine, decision]
status: stable
generated: { by: claude-code/agent, at: 2026-12-25T21:16:00Z }
---

# The last difference report of the 2014 engine

The app moved from `@pubdoor/dmv`, the compiled ClojureScript engine, to
the TypeScript engine in `packages/engine`. Before the old package went
away, both engines built the same 85 characters, and a script compared 39
values of each sheet. This report is the permanent record of the result
(ORC-243).

| | |
|---|---|
| Characters | 85: 14 golden, 11 old saved characters, 60 from the corpus |
| Failed to import or build | 0 |
| Values compared | 3,315 |
| Values that differ | 438 |
| Differences with no explanation | 0 |
| Accepted by the owner | 2026-12-25 |

The script checked most of the reasons below against the numbers. For
example, the weight rule adds up the pounds item by item and accepts the
difference only when the sum is exact. These groups had a weaker check in
the script, and got another one before the merge:

* **Cantrip attacks (36) and used-up items (69).** The script accepted these
  by the name of the value. In each case the old engine had an empty list.
  All 64 cantrip rows have the attack bonus or save DC that the old engine
  gives for the same ability, and the SRD 5.1 dice for the level.
* **Features (85).** The script checked that each feature of the old engine
  is in the new list. 79 names are not in the old list: 27 are new names of
  old features, and 52 are SRD 5.1 features or picks that the old engine left
  out. Two of them are written in another way than in SRD 5.1: "Grappler:
  Pin" and "One Skill/Thieves' Tools".
* **Weapon proficiencies (12).** Each weapon that the new list adds comes
  from the race, or from the Rogue levels of one multiclass character.

## Three bugs that the comparison found

The first review of the differences found these. The first two are fixed
in the new engine, and the counts above are from after the fix.

* **Favored enemies taught a Ranger no language.** Of the enemies that
  speak one language, such as goblins or kobolds, none gave it. The Ranger
  now learns it, as in the old engine. The lists of languages are those of
  the old engine, and for gnolls, lizardfolk and constructs they differ from
  SRD 5.1 (ORC-622).
* **Divine Sense had a minimum of 1 use.** SRD 5.1 gives 1 + the Charisma
  modifier with no minimum, so a Paladin with Charisma 8 has none.
* **A Druid can pick a second equipment pack.** SRD 5.1 gives an
  Explorer's Pack and no choice. Both engines have the extra choice, so it
  is not a difference, and it is not changed here (ORC-622).

## Where the new engine follows SRD 5.1 and the old one did not

| What changes on the sheet | Characters |
|---|---:|
| **Weight.** 20 arrows weigh 1 lb., not 20 lb. A shield and 33 tools and instruments have a weight (ORC-528). The Explorer's Pack of a Barbarian or a Druid counts its contents. A Rogue gets 1 shortbow, not 5. A magic item that the user made has the weight of its base item. | 54 |
| **Uses and rests.** Rage and Wild Shape have no limit at 20th level. Bardic Inspiration comes back on a short rest from 5th level. Ki and Divine Intervention have a count. A feature with 0 uses has no count. Arcane Recovery comes back at dawn, where the old engine said "day". | 33 |
| **Cantrip attacks.** The sheet has the attack or the save and the damage of each cantrip (ORC-277). The old engine had no such value. | 36 |
| **Used-up items.** Arrows, bolts, torches, candles, oil, rations and ball bearings are marked as items that a character uses up (ORC-527). The old engine had no such value. The same change gives magic items their charges, but none of the 85 characters has such an item. | 69 |
| **Speed.** The walking speed includes Fast Movement and Unarmored Movement. A Monk 20 goes from 30 to 60 feet. A character with no race has 30 feet, not 0. | 11 |
| **Saving throws.** Aura of Protection adds at least 1. The old engine added 0, or took 1 away, for a Paladin with low Charisma. | 2 |
| **Ability scores.** An Ability Score Improvement stops at 20. The golden Wizard 11 goes from Intelligence 21 to 20. | 1 |
| **Druid spells.** Tsunami is not in SRD 5.1, so it is off the Druid list. | 1 |

## Where the app decided on its own rule

| What changes on the sheet | Characters |
|---|---:|
| **Armor Class.** With no stored choice, the character wears the armor and shield with the highest Armor Class. The old engine gave the value with no armor. A stored choice stays. | 42 |
| **Attacks.** Only equipped weapons have an attack row. A Monk has an Unarmed Strike row, where the old engine had a special attack named "Martial Arts" (ORC-523). These are 9 values. | 5 |
| **Dueling.** The +2 goes to each melee weapon that is not two-handed (ORC-571). | 6 |
| **Hit points.** A level with no pick, or with a roll of 0, counts the average. A character with no class has 0 hit points, not 1. | 3 |

The three characters with other hit points are old test characters:

| Character | Old | New | Why |
|---|---:|---:|---|
| `character-test-3` | 10 | 15 | The second level has no hit points pick. |
| `r4-zero-int-value` | 48 | 54 | One level has a stored roll of 0. |
| `r8-unresolved-keys` | 1 | 0 | The character has no class that the engine knows. |

## The same facts, listed in another way

These change what the engine lists, and not a number on the sheet.

| What is different | Characters |
|---|---:|
| **Features** have their SRD 5.1 names: "Agonizing Blast" and not "Eldritch Invocation: Agonizing Blast", "Defense" and not "Defense Fighting Style", "Shelter of the Faithful" and not "Shelter the Faithful". Each feature of the old engine is there. The new engine also lists the features that the old one left out, such as Extra Attack and Unarmored Defense. | 85 |
| **Armor Class rows** are in another order (55), or have a row for each formula (17). The sheet shows the best one for each armor and shield. | 72 |
| **Weapon proficiencies** keep the weapons of the race or of another class next to "martial weapons". | 12 |
| **Languages.** Tongue of the Sun and Moon does not write 12 more languages in the list of a Monk 20. The feature says that the Monk understands them all. | 1 |
| **Spell save DC** shows for a Warlock who has not picked a spell yet. | 1 |

## What stays after the old engine is gone

* `fixtures/` keeps the sheet that the old engine built for each of the 85
  characters, in the `.expected.json` files.
* `packages/engine/golden/2014/` holds the values of the new engine that this
  report accepts, and a test compares each build with them.
* `packages/engine/golden/2014-oracle/` holds the old engine's answers that
  the tests of the import and the conversion compare with.
* The scripts that made this report were `diff-report.ts`,
  `diff-compare.ts`, `diff-classify.ts` and `diff-explain.ts` in
  `packages/engine/scripts/`. They needed `@pubdoor/dmv`, so they went
  with it. The first commit of the pull request of ORC-243 has them.
