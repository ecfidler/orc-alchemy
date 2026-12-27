---
type: Reference
title: Compatibility with Dungeon Master's Vault
description: What Alchemy 5e accepts from Dungeon Master's Vault - the forms of old .orcbrew packs and old characters, the content keys that never change, where the data comes from, and the dmv-export file.
tags: [compatibility, homebrew, characters, import]
status: stable
generated: { by: claude-code/agent, at: 2026-12-27T21:12:00Z }
resource: https://linear.app/orc-alchemy/issue/ORC-629/retire-the-two-original-plan-sets-and-move-what-is-still-in-use
sources:
  - id: engine-2014
    resource: 2014-engine.md
    title: 2014 engine spec
  - id: fixtures
    resource: ../../fixtures/README.md
    title: "fixtures/README.md, the record of the answers of Pubdoor-clj"
  - id: old-plan
    resource: https://github.com/ecfidler/orc-alchemy/tree/2a5b6809/docs/plan
    title: "Plan Set 2 at 2a5b6809, documents 01, 03 and 04"
---

# Purpose

A user of Dungeon Master's Vault, the old app, can bring their homebrew packs, characters and custom magic items to Alchemy 5e. This document says which forms of that data the app accepts, and which keys must never change so that the data still works.

The rules come from the plan that the project started with, which was retired on 2026-12-27 (ORC-629).[^old-plan] The [2014 engine spec](2014-engine.md) says how Pubdoor-ts does the work.[^engine-2014]

Three contracts have short names, which the code, the tests and the fixtures use:

| Name | Contract | Section |
|---|---|---|
| C1 | Homebrew: `.orcbrew` files in and out | [Old packs](#old-packs) |
| C2 | Characters: from the old app to this one | [Old characters](#old-characters) |
| C3 | Content identity: the keys | [Content keys](#content-keys) |

Limits that apply to all three:

- **The user moves the data, not the operator.** The app reads files that the user exports. It never talks to an old server.
- **Everything from the old app is 2014 content.** A 2024 character uses 2024 content only, and no character changes from one edition to the other.
- **Every character must import and build.** Its values can differ from the old sheet. [The last difference report](../reports/2014-engine-differences.md) lists each accepted difference.
- **Characters go one way.** The old app has no character import, so this app does not write character files for it.

# Old packs

The app accepts each `.orcbrew` file that the old importer accepts. Real files have the forms below. The import corrects each one and writes most corrections to the import log. Each form has a fixture in `fixtures/orcbrew/`, and its number is the number in the fixture name.

| Form | In the file | After the import |
|---|---|---|
| 1 | `nil nil,` pairs | Removed |
| 2 | `:disabled? nil` | `false` |
| 3 | An `:option-pack` that is empty or `nil`, or a pack with the name `""` | "Unnamed Content" |
| 4 | Trailing commas | Removed |
| 5 | Smart quotes, long dashes, non-breaking and zero-width spaces | Plain ASCII |
| 6 | A trait or an option of a selection with no `:name`, or two options of one selection inside an item with the same name | A placeholder name. Two options that are the same become one, and different ones get a number. A record of the type `:orcpub.dnd.e5/selections` keeps both |
| 7 | An item with no `:name`, or a spell with no `:level` or `:school` | A placeholder name, level 0, school "unknown" |
| 8 | One pack at the top level, or a map of packs | Both load |
| 9 | `:size` as `"Medium"` or as `:medium` | Both read the same |
| 10, 12 | A bare ability key, such as `:con` in place of `:orcpub.dnd.e5.character/con` | The qualified key, in the places below |
| 11 | A skill choice with options and no `:choose` | `:choose 1`, the value that the old form shows |

Real exports also have a UTF-8 byte-order mark, keys that conflict inside one file, pack names that differ from `:option-pack`, and subclasses of classes that are not loaded. None of these stops the import.

A user can import a pack again over itself, and that is not a conflict. A conflict is an item with the same type and key in a loaded pack of another name.

Scenarios:

* **Given** a class with `:skill-options` and no `:choose`, **when** the user imports it, **then** the player picks one skill.
* **Given** each of the `drift-01` to `drift-12` fixtures, **when** the user imports it, **then** its items load.
* **Given** a loaded pack, **when** the user imports the same file again, **then** the import reports no key conflict.

## Bare ability keys

The old app accepted a bare ability key and ignored it, so `{:con 2}` on a race added nothing. An author who writes it means +2 Constitution, so the import changes it to the qualified key (ORC-40). It does this in:

- `:abilities` of a race or a subrace
- `:ability-increases` and `:prereqs` of a feat
- `[:profs :save]` and `[:spellcasting :ability]` of a class or a subclass
- `[:value :ability]` of a level modifier of the type `:spell`

When an item has both forms of a key, the qualified one wins. Monsters keep their bare keys.

A character that uses such a pack therefore has other values than in the old app. This is intended.

Scenario:

* **Given** a pack with a race that has `{:con 2}`, **when** the user imports it, **then** the race gives +2 Constitution, and the import log has the change of the key.

## The export of packs

An export is an `.orcbrew` file, with one pack or with all of them. The old app must be able to import the file without a change to it.

The export refuses a pack whose structure is not valid, and a pack with an item that has no value in a required field, such as its name. It also refuses an item that a new import would change (`validateForExport`):

- its `:key` is not its key in the pack
- its `:option-pack` is blank
- it has a `nil` that the import would remove or replace

The user can export anyway. The export then gives the missing fields a placeholder and repairs the three problems of the list. It does not repair a structure that is not valid.

Magic items are not a content type of `.orcbrew`. They travel in the [`dmv-export` file](#the-dmv-export-file).

Scenarios:

* **Given** a pack with an item that has a blank `:option-pack`, **when** the user exports the pack, **then** the app writes no file and names the item.
* **Given** the same pack, **when** the user exports anyway, **then** the file has the name of the pack in `:option-pack`, and a new import changes nothing in it.

# Old characters

An old character is a *strict entity*: the tree of the choices and the values of the player, with no calculated value. Records of different ages have different forms. `importCharacter` accepts each form below. The fixtures of R3 to R9 are in `fixtures/legacy/`. The tests of R1, R2 and R10 are in `packages/engine/src/orcbrew/import-character.test.ts`.

| Quirk | In the old record | What the import does |
|---|---|---|
| R1 | An equipment list as a map `{item value}`, not a list of options | Reads both forms |
| R2 | Prepared spells as a list of records by class name | Reads both forms |
| R3 | `slots-used` and `features-used` with vectors in place of sets, or with a stray `:db/id` | Reads both forms and drops the id |
| R4 | An `int-value` of `0`, or a `string-value` of `""` | Keeps them: they are values, not missing values |
| R5 | Experience points as a text | Reads the number. A text that is blank or not a number gives 0 |
| R6 | An item quantity as a text | Reads the number. A text that is blank or not a number gives 0 |
| R7 | Keys with no namespace, such as `:str` | Reads them as the keys with a namespace. When the values of the character have both forms of a key, the one with a namespace wins. In a map inside them, such as the ability scores, the last one wins |
| R8 | A key that no loaded content has, because its pack is not loaded | Keeps the choice and lists it as unresolved content. The app suggests keys, and the user can load the pack or pick a suggestion |
| R9 | Two options of a multiple choice with the same key | Keeps both |
| R10 | The answer of the old server is EDN, not Transit. Each map has a `:db/id`, and the top level has `owner`, `type`, `game`, `game-version` and `summary` | Reads the EDN and drops these keys. The id of the character stays as `legacyId` |

An import never drops a choice without a report. The user imports homebrew first and characters second, so that fewer keys are unresolved.

The order of the selections has a meaning, because the engine applies them in that order. Thus a file has them as arrays, never as objects by key.

# Content keys

Saved characters and packs name content by key: `elf`, `wizard`, `acid-arrow`, `martial-archetype`. A change to a key breaks the saved data that has it. Thus:

- Do not change the key of a built-in 2014 record, a selection or a subclass selection.
- Do not change `nameToKey` (`packages/engine/src/core/name-key.ts`). It gives the key of a name.
- Read the key of a built-in record from the record. When the name of a record changes, its key stays.
- Keep the pack name in the name of a homebrew class, as in "Name (Pack)". The keys of the spell selections of the class come from that name.

The rules for the keys of the records in a pack are in the 2014 engine spec, [`.orcbrew` pipeline](2014-engine.md#orcbrew-pipeline-conflict-settlement-and-static-validation). Its section [Contract C3 key preservation](2014-engine.md#contract-c3-key-preservation) has the test and the scenarios.

Four fixtures have keys that the content does not have, such as those of real characters with content outside the SRD. Their `.meta.json` lists them under `unresolved`: `r8-unresolved-keys`, `character-test-2`, `character-test-3` and `warlock-10-drow`.

# Where the data comes from

The old app has an export for homebrew and none for characters. [The guide for users](../guides/moving-from-dungeon-masters-vault.md) gives the steps.

| Data | Source in the old app |
|---|---|
| Homebrew packs | Export or Export All in My Content |
| All characters | `GET /dnd/5e/characters`, with a login |
| All custom magic items | `GET /dnd/5e/items`, with a login |
| One character | `GET /dnd/5e/characters/<id>`, with no login |

The [exporter bookmarklet](../../tools/exporter-bookmarklet/README.md) calls the two addresses that need a login. It runs on the site of the old app, because the old server sends no CORS headers and this app cannot call it.

# The dmv-export file

`dmv-export.json` holds more than one character, with the content that they use. The bookmarklet writes version 1, and Export in this app writes version 3:

```json
{
  "format": "dmv-export",
  "version": 3,
  "exportedFrom": "https://…",
  "characters": [],
  "magicItems": [],
  "homebrew": {},
  "homebrewFlags": {}
}
```

| Field | Contents |
|---|---|
| `characters` | A text is the EDN of one answer of the old server, and can hold many characters. An object is one character: a `dmv-character` file or a bare strict entity |
| `magicItems` | A text is the EDN of one answer of the old server. An object is one item |
| `homebrew` | All stored packs in their stored form, by name, including the packs that are off. Absent when there are no packs |
| `homebrewFlags` | For each pack, what only this app has: `enabled`, `disabledItems`, and `displayName` when the user gave one |

- The app reads versions 1, 2 and 3 and refuses any other version: "Unsupported dmv-export version: 4".
- One character that does not import stops no other. The import log gives the reason.
- A pack with no valid flags keeps the flags that it has in the app. A new pack is then on. Flags with no `displayName` keep the name that the user gave the pack in the app.
- A stored pack that the app cannot read is not in the file, and the export says so.
- Custom content of a character stays with the character, and does not go into `homebrew`.

The form of one character, `dmv-character`, is in [The stored form of a character](2014-engine.md#the-stored-form-of-a-character).

Scenarios:

* **Given** a `dmv-export` file of the bookmarklet with one text in `characters`, **when** the user imports it, **then** each character in the text imports.
* **Given** a `dmv-export` file with version 4, **when** the user imports it, **then** the app says "Unsupported dmv-export version: 4" and stores nothing.
* **Given** a file with a pack that is off, **when** the user imports it in an empty app, **then** the pack loads and is off.

[^engine-2014]: 2014 engine spec
[^old-plan]: Plan Set 2 at `2a5b6809`, documents 01, 03 and 04
