---
type: Plan
title: "02: The engine library"
description: "What the compiled engine package exposes beyond the Plan Set 1 facade, the build scope, the engine wrinkles, and the golden tests."
tags: [plan, engine, phase-a]
status: stable
generated: { by: claude-code/agent, at: 2026-12-13T02:47:22Z }
---

# 02: The engine library

Plan Set 1 doc 03 (`docs/plan/plan-set-1/03-engine-package.md`) describes
the base: a shadow-cljs build of the `.cljc` core behind a small typed
facade with `buildCharacter`, `availableSelections`, `selectOption`,
`setValue`, `randomCharacter`, and a few more. This document covers what a
new app needs on top of that, what the engine investigation says a facade
author must know, and how the build is scoped. Doc 00 covers where the
build lives.

## Where the engine is built

Doc 00 supersedes the original text of this section: the engine is built
and published from this fork, not vendored into the app repo. The build is
at `engine-js/` beside `src/`, the Plan Set 1 doc 03 layout, and compiles
the engine namespaces in place:

- All of `src/cljc/orcpub/**`. This includes `compute.cljc`, the pure
  helpers already extracted from the subscriptions.
- From `src/cljs/orcpub/dnd/e5/`: `spell_subs.cljs` (the built-in races,
  backgrounds, and languages, plus the pipeline from homebrew to template),
  `import_validation.cljs` (`.orcbrew` parsing, cleaning, and validation),
  and `content_reconciliation.cljs` (missing-content detection).
- `engine-js/src/orcpub/facade.cljs`, the exported API.

The build excludes these on purpose:

- `pdf_spec.cljc`: there is no PDF feature.
- `character/random.cljc`: non-SRD name tables (doc 01).
- `char_decision_tree.cljc`: it depends on the random names, and the "newb"
  builder is out of scope.
- Everything under `templates/`: unreferenced and non-SRD.
- All of `src/clj`.

The patches listed below are ordinary commits to this fork's source.
The app repo consumes the published `@pubdoor/dmv` package and never sees
Clojure.

## Facade API beyond Plan Set 1 doc 03

| Facade function | Backed by | Notes |
|---|---|---|
| `evaluate(entity, { rules, homebrew })`, returning `{ built, selections }` | `entity/build`, `entity/available-selections`, and the template built from `t5e/template` with homebrew merged in | Replaces the old subscription chain. One call, memoized on `(entity, homebrewVersion)`. `rules` defaults to `"2014"`, and any other value throws (see §Rules edition) |
| The mutations: `select`, `deselect`, `setValue`, `setField`, `addLevel`, `removeLevel`, `setClass`, `addStartingEquipment`, and the rest | `event_handlers.cljc`, `character.cljc:765-869` | Pure. Each has an old round-trip test to port |
| `importCharacter(transitOrEdn)`, returning an entity | `char5e/from-strict` plus the R5 and R7 additions from doc 01 | See doc 03 |
| `exportCharacter(entity)`, returning JSON | `char5e/to-strict` | The new app's own file format (doc 03) |
| `buildTemplate(homebrew)` | The `spell_subs.cljs` chain, lifted to functions | See §De-re-framing below |
| `parseOrcbrew(text, { name?, existing?, strict? })`, returning `{ success, data, log, conflicts, skipped }` | `import_validation/validate-import` and its helpers | Pure. See doc 04 |
| `validateForExport(homebrew, { pack? })`, returning `{ valid, packs, filled }` | `import_validation/validate-before-export`, plus the facade's own item checks | Export. The paragraph after this table describes the result |
| `orcbrewToEdn(homebrew, { pack?, pretty? })`, returning text | `pr-str`, or `pprint` with `pretty` | Export. With `pack`, one pack as a single-plugin map. Without it, all packs as the multi-plugin map. It validates nothing, so run `validateForExport` first |
| `renameKey(homebrew, rename \| rename[])`, where a rename is `{ pack, contentType, from, to }` | `import_validation/rename-key-in-plugin` | Applies a conflict rename in one pack and rewrites the pack's references (patch D4). An array is applied in order, in one call (0.5.0) |
| `reconcileMissingContent(entity, homebrew)` | `content_reconciliation.cljs` | Suggestions for unresolved keys |
| The content lists, `@pubdoor/dmv/content/<name>.json` | The data namespaces plus the `magic-items` expansion, dumped to JSON at build time | 13 JSON files for the browse pages, such as `spells.json` and `magic-items.json`. A page that imports them never loads the engine chunk |
| `keys.selectionKeys()` and `optionKeys()` | A walk of the built template | For the C3 identity test |

`validateForExport` checks one pack, or all packs without `pack`. Each
entry in `packs` holds the old check's errors and the facade's
`itemProblems`, and `filled` is the homebrew with each problem repaired
and the old "export anyway" placeholders added. Doc 01 §Export lists the
item checks.

## Rules edition

The facade names the rules edition although only one exists, so that a
later 2024 engine can implement the same interface (option E in
[`docs/reports/2024-rules-support.md`](../reports/2024-rules-support.md), ORC-94).

- `evaluate` takes `rules` in its options. It defaults to `"2014"`, the
  only value 0.1 accepts, and any other value throws an error that names
  the edition (ORC-16).
- `types/index.d.ts` exports `type Rules = "2014"`. It splits
  `BuiltCharacter` into an edition-neutral sheet part and a `Built2014`
  extension with the 2014-shaped keys, such as `race-ability-increases`,
  `spell-slot-factors`, and `pact-magic?` (ORC-24). The raw `built` object
  is unchanged. The split is in the types only.

Neither change touches the engine source, so neither is a patch.

## De-re-framing `spell_subs.cljs`

De-re-framing means rewriting re-frame subscriptions as plain functions.
The conversion from homebrew to template is a chain of `reg-sub` calls:
`::e5/plugins`, then `plugin-vals`, then `plugin-races`, `plugin-classes`,
and their siblings, then `::races5e/races`, `::classes5e/classes`, and
their siblings, then `::char5e/template-selections`, and finally
`::char5e/template` (`spell_subs.cljs:38-1235`,
`equipment_subs.cljs:290-329`). Each subscription's handler is a pure
function of its inputs, so the facade re-expresses the chain as ordinary
function calls with the same bodies. This is the largest piece of Clojure
glue in the plan, a few hundred mechanical lines. `dnd/e5/compute.cljc`
shows the pattern. It was extracted for exactly this reason. Do it once,
and test it by comparing `buildTemplate(fixtures)` to what the old app's
subscriptions produce in a REPL.

Also lift the built-in race, background, and language definitions in the
same file (`spell_subs.cljs:514-928`). They are plain `def` forms and need
no change.

## Wrinkles: engine behaviors the facade must work around

The engine investigation found eight behaviors, called wrinkles in this
plan, that a facade author must work around.

1. **`options.cljc` requires re-frame** (`options.cljc:25`), so the
   bundle carries re-frame as a dependency, which is small. Two modifier
   conditions and one prerequisite read the global `re-frame.db/app-db`:
   Dueling, the Dual Wielder AC bonus, and the homebrew `<none>` option.
   Patch D2 (ORC-22, in the patch list below) made them read the character
   instead, so the facade seeds nothing. Dueling (`options.cljc:1737-1755`)
   and Dual Wielder look weapons up in the template attribute
   `?all-weapons-map` (`template_base.cljc:70`). `t5e/template` takes an
   optional map that replaces it. The prerequisite reads
   `::entity/homebrew-paths`, which `entity/build` copies from the raw
   entity (`entity.cljc:609`).
2. **Lazy attributes with no caching.** Every attribute read re-runs its
   closure chain (`entity_spec.cljc:5-10`), which is why the old UI
   debounces builds by 500 ms. The facade memoizes `evaluate` per entity
   value and converts the built character to a plain JS object once,
   extracting the roughly 100 accessors in `character.cljc:376-751` in one
   pass, so React never touches lazy ClojureScript values.
3. **Ordering matters.** Selection order in the entity drives modifier
   order, and `from-strict-selections` uses `array-map` deliberately
   (`entity.cljc:168-171`). The facade must not round-trip entities through
   plain JS objects in a way that reorders keys. Keep the entity as an
   opaque handle, or as the strict JSON with arrays, never as key-ordered
   maps.
4. **Availability depends on the build.** `available-selections` takes the
   built character, because prerequisites depend on it. `evaluate` builds
   first, then resolves. The old `random-character` fixed-point loop
   (`events.cljs:311`, at most 10 rounds) becomes `autofill`. With SRD
   content alone the old loop leaves some characters incomplete: the SRD
   has one feat, so a second feat pick, or one with STR below 13, has
   nothing to pick. `autofill` backtracks from such a choice to its parent
   option and picks another, but never undoes an option the input entity
   already had (ORC-23).
5. **`ref` selections** store data at a global path and merge `min` and
   `max` across tree occurrences (`entity.cljc:423-514`). The facade
   exposes each selection's `actualPath` so the UI writes to the right
   place.
6. **Deferred values and multi-effect items.** Options with user values,
   such as ability scores, HP rolls, and equipment quantity and equipped
   state, resolve at build time. Equipped magic items expand into several
   modifiers. All of this is inherited. Do not strip `::entity/value` from
   options.
7. **Dead code to leave out of the facade.** The plugin patching system
   (`build-template` and `collect-plugins`) is unused, because live
   homebrew goes through `template-selections` arguments. Also leave out
   `collect-modifiers` v1, the memoized variants, and the sourcebook blocks
   disabled with `#_`.
8. **Bundle size.** The content namespaces are about 2 MB of source. Use
   `:advanced` optimizations, and load the engine as an async chunk behind
   a splash screen. Excluding `random.cljc` (about 56 KB), `templates/`
   (about 310 KB), and `monsters.cljc` from the engine chunk also helps.
   The character build never uses monsters, so serve them as JSON for the
   browse page.

## Patches to the engine source

This is the complete list. Keep it short. Each patch is a commit to this
fork (doc 00) and bumps the published package version.

| Patch | What | Why |
|---|---|---|
| D1 | Re-enable the legacy unnamespaced-key migration (`character.cljc:121-178`, formerly disabled with `#_`) inside `importCharacter`. Done in ORC-20, which also fixed `add-custom-equipment-namespaces` and made the ability-score step conditional, to match `orcpub.oracle/legacy-normalize` | Quirk R7 |
| D2 | Take the Dueling reads from the entity instead of `app-db`. Fix the `(fn [weapon _] …)` arity, which fails only on the JVM, and document that the bonus applies only with a one-handed melee weapon in the main hand and a non-weapon such as a shield in the off hand (`fixtures/README.md` finding 2). Done in ORC-22, which also moved the Dual Wielder and `<none>` prerequisite reads, as wrinkle 1 describes | Wrinkle 1 |
| D3 | Add `:boons` to `required-fields` and `content-type-names` in `import_validation.cljs` | Doc 01 §Known quirks |
| D4 | Extend `key-reference-map` to every key reference in a pack: spells' `:spell-lists`, the `:type` of each `level-selections` entry in a class or subclass, a class's or subclass's `[:spellcasting :spell-list-kw]`, a subclass's `[:spellcasting :spell-list]`, and a feat's `[:path-prereqs :race]`. `rename-key-in-plugin` also sets the renamed item's `:key`, and renaming a key that the pack lacks changes nothing. Done in ORC-35 | Doc 01 §Known quirks |
| D5 | On import, rewrite two homebrew forms that the old engine mishandled (`import_validation.cljs`). `normalize-ability-keys-in-import` rewrites bare ability keys such as `:con` as qualified keys in races, feats, classes, and subclasses (`normalized-ability-key`). Monsters keep their bare keys, and doc 01 §C1 lists every place. `default-skill-choose-in-import` gives a skill choice without `:choose` the value 1 (`defaulted-choose`). Done in ORC-40 and ORC-39 | Doc 01 §C1 |
| D6 | The built `levels.<class>.subclass` takes `name-to-kw` of the subclass name (`subclass-option` in `options.cljc`), as the subclass option's key does. It took the value from `:key`, so after `renameKey` on a subclass a character kept its pick but its built value named the new key. Done in ORC-132, version 0.3.1 | The ORC-78 result |
| D7 | The Hunter's Evasion trait (Superior Hunter's Defense, level 15, `classes.cljc`) has a name. It had none. The option's `:modifiers` also held the plain map from `opt5e/evasion`, which had no effect, and the patch removes it. The SRD baseline loses that map's `{"key": null}` entry (`fixtures/README.md` finding 19). Done in ORC-178, version 0.3.2 | The level 20 sheet audit (ORC-177) |
| D8 | A homebrew feature can have scaled uses. The `:amount` of its `:frequency` is then a map with one base: `:ability`, `:prof-bonus`, or `:level` with an optional `:times`. `:plus` adds to the base, and `:min` is the lowest result. For a class or subclass feature, the level is the class level. For any other feature, it is the character level. `scaled-amount` and `plugin-trait-cfg` in `modifiers.cljc` change the map to a number when the engine evaluates the character. A homebrew feat also reads `:frequency` and `:type` for its own trait, and its `:traits` go through `traits-modifiers` (`options.cljc`). The TypeScript types add `Feature.type`, `ScaledAmount`, and `PackFrequency`. SRD content and the earlier fixtures do not change. The fork's `docs/pubdoor/patch-d8-scaled-uses.md` gives the details. Done in ORC-192, version 0.4.0 | The homebrew forms spec, `docs/design/homebrew-forms.md` §Uses |
| D9 | A homebrew race's weapon proficiency choice (`weapon-proficiency-selection-2` in `options.cljc`) skips a weapon key that the weapon map does not have, such as `:thunder-cannon` from the UA Artificer in old packs. It looked up each key with `map`, so an unknown key gave `nil` and `buildTemplate` threw `Doesn't support namespace: `. The choice now asks for no more weapons than it has remaining, and a choice with no known weapon is removed (`fixtures/README.md` finding 20). Done in ORC-310, version 0.4.1 | Save on the Review uses page failed for two old packs (ORC-310) |
| D10 | Each SRD weapon has a `:weight` in pounds (`weapons.cljc`), a number as in `armor.cljc`. The weights are those of the Weapons table of SRD 5.1, which gives the sling no weight. The three firearms are not in the SRD and have no weight. `expand-weapon` in `magic_items.cljc` did not change: it merges the base weapon, so a magic weapon now has the weight of its base weapon. In the content export, 36 of the 40 items of `weapons.json` have `weight`. The old app reads the weight of a weapon nowhere, and the fixtures do not change. Done in ORC-377, version 0.4.2 | The Equipment step of Alchemy 5e showed a dash for the weight of each weapon (ORC-377) |
| D11 | The memo of the spell options (`memoized-spell-option` in `options.cljc`) has the spell record in its key, not the map of all the spells. With the map in the key, a second homebrew with the same spells made each spell option compare the two full maps: the template of a 2.2 MB homebrew then took 7.2 s and not 0.7 s. The options that the template gets do not change, and the fixtures do not change. The facade of the same version also keeps the JSON text of each homebrew object and magicItems array, keeps the last eight builds for the mutations, and `renameKey` takes an array of renames. A caller must not change a homebrew object or a magicItems array after a call got it. Done in ORC-418, version 0.5.0 | The builder of Alchemy 5e did not respond for 6 s when it first opened with a large homebrew (ORC-418, ORC-425) |
| D12 | The SRD Druid has one Druidic Focus starting equipment selection (`classes.cljc`). It also had a Druidic Focus entry in `:equipment-choices`, which made a second selection with the key `starting-equipment-druidic-focus` at the same path. `select` then found two selections and threw "More than one selection". The entry is removed, and the selection with one option for each focus stays. The SRD baseline and the `templateDelta` of `community-gmbinder-homebrew` change in one place each (`fixtures/README.md` finding 21). Done in ORC-436, version 0.5.1 | A Druid could not pick a focus in the builder of Alchemy 5e, and the section showed on each step (ORC-436) |
| D13 | Each feature of the four feature lists of `built` (`traits`, `actions`, `bonus-actions`, `reactions`) has the field `option-path`, a `string[]`. It is the path of the option that gave the feature. The type `Feature` gets `"option-path"?: string[]`. `collect-modifiers-2` writes the path on each modifier of an option, and `apply-modifiers` writes it on each new feature that has no path. Eight SRD subclass features get a `:level`, because their path gives the level of the subclass pick, not the level of the feature: Channel Divinity: Preserve Life, Nature's Ward, Survivor, Aura of Devotion, Holy Nimbus, Elemental Affinity, Dragon Wings and Draconic Presence. The 25 `expected.json` files change only by these fields. The record is `docs/pubdoor/patch-d13-option-path.md` in the fork. Done in ORC-464, version 0.6.0 | The Features & traits section of Alchemy 5e shows the source and the level of each feature, and the engine did not give them (ORC-464) |
| D14 | The plain uses of nine SRD features are correct. Relentless Endurance (half-orc) has 1 use for each long rest. The Dragonborn gets an action "Breath Weapon" with 1 use for each short or long rest, and the special attack of the same name stays. Natural Recovery (Circle of the Land) has 1 use for each long rest. Hurl Through Hell comes back on a long rest, not on a short rest. Cleansing Touch has 1 use at the minimum. Chains of Carceri, Giant Killer, Escape the Horde and Multiattack Defense have no `:frequency`. "Eldrich Master" is now "Eldritch Master", and "Nature's Santuary" is now "Nature's Sanctuary". No keyword key changes. The SRD baseline gets the Breath Weapon action, and `fighter-11.expected.json` gets the uses of Relentless Endurance. Done in ORC-307, version 0.6.0 | The sheet of Alchemy 5e showed no use bubbles or wrong use bubbles for these features, and two feature names had spelling errors (ORC-307) |

Anything else is a facade concern, not an engine patch.

## Golden tests

The strategy is the same as Plan Set 1 doc 03, extended for the new scope:

1. Port `warlock_test.clj` and the three `character_test.clj` round-trip
   entities verbatim.
2. For each golden character (Plan Set 1 doc 01 §0.3, plus homebrew and
   legacy-quirk cases), assert that `evaluate` matches the values captured
   from the old app.
3. `buildTemplate` over each fixture `.orcbrew` matches the old
   subscription output, captured once from a REPL.
4. The C3 identity test: zero unresolved keys across all fixtures, except
   the keys that four fixtures record (doc 01 §C3).
5. The differential corpus: characters generated with the mutations and
   `autofill`, dumped with their built values under `fixtures/corpus/`
   (ORC-98). It is not an M1 deliverable. It is the acceptance suite for
   the later engine's 2014 port (ORC-97).

## Deliverables

Linear project Pubdoor-clj tracks the deliverables in two milestones. M1
(ORC-15 to ORC-26) covers the scaffold, `evaluate`, the golden tests, the
mutations, `importCharacter`, patches D1 and D2, `autofill`, the types, CI,
and publishing 0.1.0. M3 (ORC-27 to ORC-43) covers `buildTemplate`,
`parseOrcbrew`, export, reconciliation, patches D3 to D5, the content
lists, the C3 identity test, bundle size, and publishing 0.2.0.
