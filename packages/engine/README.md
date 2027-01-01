# @orc-alchemy/engine

**Pubdoor-ts**, the unified 2014 (SRD 5.1) and 2024 (SRD 5.2.1) rules engine.
It replaced Pubdoor-clj, the Clojure engine (`@pubdoor/dmv`). Its specs are
[`docs/design/2014-engine.md`](../../docs/design/2014-engine.md) and
[`docs/design/2024-engine.md`](../../docs/design/2024-engine.md). The package
is a workspace dependency of `packages/app`. It is not published to npm.

```bash
bun run typecheck
bun run test       # vitest
```

Use `bun run test`, not `bun test`, which runs Bun's own test runner.

`src/` layout:

- `index.ts` and `facade.ts` form the unified edition-dispatching facade.
  Each entry point accepts `{ rules: "2014" | "2024" }` and loads only the
  content chunk for the requested edition.
- `lifecycle-shared.ts` holds the edition-neutral `ChangeSpec`,
  `HitPointsMethod`, and shared class-replacement and Hit Points helpers.
- `core/` is the generic core. It has no rules content.
  - `entity.ts`, `template.ts`, `modifiers.ts` and `build.ts` port the
    semantics of `entity.cljc`, `template.cljc`, `modifiers.cljc` and
    `entity_spec.cljc` in `ecfidler/orcpub`, with the changes of the spec:
    declared dependencies with guards, two meanings of a prerequisite
    (`canChoose` and `stillValid`), one selection for each `ref` pool,
    problems, and contributions.
  - `mutations.ts` has the changes that a builder makes, and `autofill.ts`
    fills the open selections from a seed.
  - `core.test.ts` tests the core on a template that is not D&D.
- `edn/` is the pure-TypeScript EDN lexer, parser, and printer with exact
  1-indexed line and column numbers on parse errors, plus `.orcbrew` pack
  map validation (ORC-125).
- `orcbrew/` is the pipeline of the 2014 homebrew packs (ORC-241): it reads,
  checks and writes `.orcbrew` files, settles key conflicts, and prunes the
  custom content of a character. The packs stay in their stored form, and
  `orcbrew/convert/` makes engine records from them in memory, also from the
  custom magic items of the old app.
  - `import-character.ts` and `character-file.ts` import and export a 2014
    character (ORC-242). The `strict-*.ts` files read the strict entity of the
    old app, `spent-ids.ts` gives its spent uses the ids of this engine, and
    `removed-items.ts` makes custom items from the magic items that the SRD 5.1
    does not have.
  - `play-form.ts` checks the form of a creature in a stored play state or a
    file.
  - `record-validators.ts` checks one record, and `character-custom.ts` checks
    the custom content of a character.
  - The main entry point exports the pipeline alone. The subpath
    `./2014/orcbrew` also exports the import and export of characters and
    magic items, and the two checks. The subpath `./2014/stored` exports the
    types and the helpers for the stored form. It has no rules and no content,
    so the app can import it in its first chunk.
- `play/` is the play state of a character and its rules, for both editions
  (ORC-542). A transition takes the play state and gives the next one, and a
  query gives facts. Both take the character, `{ rules, built }`, when a rule
  needs it.
  - `state.ts` has the shape and the first value, `character.ts` the type of
    the character, and `numbers.ts` the helpers for the counts. `limits.ts`
    limits a 2014 import to what the character has.
  - `conditions.ts`, `concentration.ts`, `hit-points.ts`, and `hit-dice.ts`
    have the rules of the conditions, exhaustion, damage, and healing.
  - `counts.ts` lists each count that can be spent, `slots.ts` the spell
    slots, and `rest.ts` what a rest gives back.
  - `cast.ts`, `upcast.ts`, and `prepare.ts` have the rules of the spells.
  - `form.ts` has the start, the end, the hit points and the limited actions
    of the form of a creature (ORC-654).
- `format/` is the content format for both editions:
  - `schema.ts` (Zod 4) and `load.ts` validate and upgrade 2024 packs;
    `keys.ts` is the 2024 reference key scheme. The spec is
    [`docs/design/2024-content-format.md`](../../docs/design/2024-content-format.md).
  - `srd51-schema.ts`, `srd51-class-schema.ts`,
    `srd51-class-parts-schema.ts`, `srd51-origin-schema.ts`,
    `srd51-monster-schema.ts`, and `srd51-load.ts` validate 2014 (SRD 5.1)
    content packs, classes, subclasses, origins, invocations, boons,
    monsters, and resources with bare DMV keys (Contract C3).
  - `zod-issues.ts` and `pack-validation.ts` share Zod issue mapping and
    pack-envelope checks across both loaders.
- `rules2014/` is the 2014 (SRD 5.1) rules engine (ORC-539).
  - `constants.ts` and `built.ts` define `Built2014`, `Entity2014`, and pure
    2014 math helpers. `base-rules.ts` and `combat.ts` compute abilities, Hit
    Points, Armor Class options, weapon attacks, carrying capacity, coinage,
    and informational encumbrance.
  - `built-in.ts` loads `content/srd51.json` and `srd51-monsters` lazily.
  - `options.ts` reads `packs` and `characterCustom`, converts the stored
    `.orcbrew` packs among them, and keeps the last contents and templates.
  - `content.ts` resolves records with 3-layer precedence
    (`characterCustom` > enabled packs > built-in SRD 5.1) and exposes
    `srd51Catalogs`.
  - `class-text.ts` lists the features of a class as its text has them
    (`classTextFeatures2014`), and removes the links of the Compendium from the
    texts of a built character (`withoutLinks2014`).
  - `class-builder.ts`, `class-mechanics.ts`, `class-effects.ts`,
    `class-selections.ts`, and `resources.ts` compile 2014 classes, subclasses, declarative effects,
    choices, starting equipment, scaled feature uses, and shared resource
    pools (ORC-240).
  - `origin-builder.ts`, `origin-choices.ts`, `origin-bonuses.ts`, and
    `invocation-builder.ts` compile 2014 races, subraces, backgrounds, feats, Eldritch Invocations,
    Pact Boons, and dynamic Dragonborn Breath Weapon scaling (ORC-541,
    ORC-495).
  - `custom-origin.ts` makes the Custom Origin slots of a race, and
    `editable-record.ts` copies a record for `characterCustom` (ORC-139).
  - `starting-equipment.ts` puts the fixed starting equipment and coins of a
    class and a background in the item lists of the entity (ORC-619).
  - `equipment.ts` and `magic-items.ts` convert armor, weapons, gear,
    treasure, magic items, and attunement gating.
  - `item-types.ts` and `item-facts.ts` read what the entity stores of its
    items: quantity, equipped flag, facts, and uses. `inventory-rows.ts` makes
    one inventory row for each item, and `worn-pair.ts` selects the armor and
    the shield that the character wears (ORC-571).
  - `item-uses-suggestions.ts` finds the uses in an item text. The app reads
    the text of a homebrew magic item with its `readItemUses`
    (`@orc-alchemy/engine/2014/item-uses-suggestions`), which loads no other
    module.
  - `spell-slots.ts`, `spellcasting.ts`, and `cantrip-attacks.ts` compute
    single-class and multiclass spell slots, Pact Magic, prepared spells,
    innate spells, Mystic Arcanum, and structured cantrip attacks.
  - `template.ts`, `evaluate.ts`, and `lifecycle.ts` build the 2014 template,
    evaluate `Entity2014`, and run tree and class lifecycle mutations.
  - `form.ts` gives the values of a character in the form of a creature, and
    `form-items.ts` takes the items that merged out of use for it.
    `creature-texts.ts` has the strict readers for the speed, the senses, the
    attacks and the defenses of a stat block (ORC-656).
- `rules2024/` is the 2024 (SRD 5.2.1) rules engine.
  - `built.ts` is the built character (`Built2024`). `base-rules.ts` has
    its base and the rules that every character has (`RULES`).
  - `template.ts` makes the template from the content. `srd52-loader.ts`
    loads `srd52.json` lazily, and `built-in.ts` (`@orc-alchemy/engine/2024/built-in`)
    provides eager `SRD52`, `BUILT_IN`, and `template2024` exports.
  - `evaluate.ts` and `lifecycle.ts` provide the 2024 facade, mutations,
    and `autofill`.
  - `content.ts` finds the loaded records by type and reference.
    `records.ts` converts records of the content format to core options,
    and `record-values.ts` compiles their values and conditions.
    `equipment.ts` makes the armor, Shield, weapon, item, Weapon Mastery
    and starting equipment choices from the equipment records.
    `class-frame.ts` has the class levels and their Hit Points.
  - `hooks/` is the hook registry, with one file for each hook.
  - `packs.ts` loads a pack for the engine. It checks the hooks, then
    converts each record and drops the rules that do not convert.
- `golden/` holds the golden characters: characters with sheet values
  computed by hand from SRD 5.2.1, and the suite that checks them
  (ORC-237). Its README has the rules and the plan of the 14 characters.
- `golden/2014/` holds the accepted sheet of each 2014 fixture character
  (golden, legacy and corpus). `rules2014/accepted-sheets.test.ts` builds the
  characters and compares them. `rules2014/sheet-projection.ts` gives the
  form of the sheets.
- `golden/2014-oracle/` holds the answers of Pubdoor-clj (`@pubdoor/dmv`
  0.6.0) that the tests of the 2014 port compare with (ORC-243). They were
  recorded one time and do not change. The exception is a field that a
  recorded sheet names in `accepted`, which has the value of this engine.
  `orcbrew/recorded-oracle.ts` reads the files, and `golden/README.md` gives
  the codes of the reasons.
- `srd52/srd52.test.ts` compares the built-in pack with the text of the SRD
  5.2.1 PDF, in `srd52/fixtures/`.
- `rules2014/srd51-costs.test.ts` compares the costs in `srd51.json` with
  the cost tables of the SRD 5.1 text, in `rules2014/fixtures/`.

`content/` holds the built-in packs `srd51.json` (SRD 5.1) and `srd52.json`
(SRD 5.2.1), the on-demand monsters packs `srd51-monsters.json` and
`srd52-monsters.json`, their provenance files (`srd51.provenance.json`,
`srd51-monsters.provenance.json`, `srd52.provenance.json`, and
`srd52-monsters.provenance.json`), and the MIT notice of 5e-bits.
`scripts/` makes them (ORC-224, ORC-236, ORC-539, ORC-541):

```bash
bun run import-srd51                                          # writes content/srd51.json, srd51-monsters.json, and provenance
bun run import-srd <5e-srd-api checkout>                      # writes 2024 packs in content/
bun run import-srd <5e-srd-api checkout> --check              # compares a new run with content/
bun run import-srd <5e-srd-api checkout> --monsters [--check] # writes or checks srd52-monsters only
bun run extract-srd-text <SRD_CC_v5.2.1.pdf>                  # writes src/srd52/fixtures/
bun run extract-srd51-cost-text <SRD-OGL_V5.1.txt>            # writes src/rules2014/fixtures/
```

The 2024 content format spec, section _The source data_, gives the steps for
`srd52.json`. After that import, `content/srd52.json` is the source: rules
tickets add effects to it by hand. `content/srd51.json` and
`content/srd51-monsters.json` are regenerated deterministically from the
content of Pubdoor-clj in
[`scripts/srd51-source/`](scripts/srd51-source/README.md) and the curated SRD
5.1 tables in `scripts/srd51-*.ts` with `bun run import-srd51`.

The 2014 differential corpus in `fixtures/corpus/` came from Pubdoor-clj
(ORC-98), and no script here makes it again. See
[`fixtures/README.md`](../../fixtures/README.md) for its layout.

This work includes material taken from the System Reference Document 5.1
("SRD 5.1") by Wizards of the Coast LLC and available at
https://dnd.wizards.com/resources/systems-reference-document. The SRD 5.1 is
licensed under the Creative Commons Attribution 4.0 International License
available at https://creativecommons.org/licenses/by/4.0/legalcode.

This work includes material from the System Reference Document 5.2.1
("SRD 5.2.1") by Wizards of the Coast LLC, available at
https://www.dndbeyond.com/srd. The SRD 5.2.1 is licensed under the Creative
Commons Attribution 4.0 International License, available at
https://creativecommons.org/licenses/by/4.0/legalcode.
