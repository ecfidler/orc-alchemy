# Fixtures: Phase A, M0

> **Snapshot provenance.** This directory is a verbatim snapshot of the
> fork's `fixtures/`, copied with `git archive` from `ecfidler/orcpub`
> branch `pubdoor` at commit **`cafec72db13e62ee1b5afe2b83f943659ec209ea`** (tag `pubdoor-v0.6.0`), which
> publishes **`@pubdoor/dmv@0.6.0`**. Only this note was added. Paths in the
> rest of this file (`scripts/`, `src/`, `test/`, `engine-js/`) are fork paths.
>
> Do not edit the fixtures here. To refresh, regenerate in the fork (see
> *Regenerating*), then replace this directory from the fork commit that
> publishes the engine version the app pins, and update the commit, tag, and
> version above in the same change as the pin.

Real inputs and oracle-produced expected outputs for the engine package
(`@pubdoor/dmv`, M1) and the homebrew engine path (M3). The plan is
`docs/plan/` in `ecfidler/orc-alchemy`; the milestone is
`HANDOFF-phase-a.md` §4.

The oracle is the **old app's own code** running on the JVM, unmodified:
`entity/build` and the `character.cljc` accessors for characters, and the
`spell_subs.cljs` / `equipment_subs.cljs` subscription chain for the template
(loaded onto the JVM through re-frame's JVM interop, see
`scripts/orcpub/oracle.clj`). Nothing here was typed in by hand except the
raw entities of the golden characters, the synthetic `.orcbrew` packs, and
the browser values that an `overrides` entry in `.meta.json` records in place
of the JVM's (finding 13).

First produced from engine source at commit **`bcd9d68`** (branch
`engine`; the engine source is unchanged from `develop` at that point).
Last regenerated for ORC-39 and ORC-40, after the importer gained two
normalizations (findings 4 and 9), with `scripts/golden-characters.clj` and
`scripts/dump-template.clj` for every pack. `ironwrought-artificer-3`, the
`import` and `templateDelta` of `drift-10-ability-key-forms`, and the
`import` of `duplicate-external-b` changed, and `drift-11` and `drift-12`
are new. The SRD
baseline was not regenerated then. ORC-178 changed it in one place
(finding 19). ORC-192 added `scaled-uses.orcbrew` and
`scaled-uses-fighter-6-barbarian-1` for engine patch D8, and a regeneration
of every character and of the baseline then gave no other change.
ORC-310 changes only the weapon proficiency choice of a homebrew race, and
no fixture pack has one, so no fixture changes (finding 20).
ORC-436 removes the Druid's second Druidic Focus selection. It changes the
baseline and the `templateDelta` of `community-gmbinder-homebrew` in one
place each (finding 21).
ORC-464 (engine patch D13) adds `option-path` to each feature and a `level`
to 8 subclass features. The 25 `expected.json` files change only by those,
and the baseline and the other fixtures do not change.
ORC-307 fixes the uses of 9 SRD features and the names of 2. The baseline gets the new
Breath Weapon action of the Dragonborn in one place, and
`fighter-11.expected.json` gets the uses of Relentless Endurance. No pack
`templateDelta` and no other fixture changes.
Regenerate whenever
`src/cljc` or one of the files the engine reads from `src/cljs` changes (see
*Regenerating*): `orcpub/dnd/e5.cljc`, `spell_subs.cljs`,
`equipment_subs.cljs` (copied into `engine-js/src/orcpub/facade/template.cljs`),
`import_validation.cljs` and `content_reconciliation.cljs`.

## Layout

```
fixtures/
  characters/
    <name>.strict.json      strict entity, Transit-JSON (verbose mode)
    <name>.expected.json    built values: what evaluate(strict).built must equal
    <name>.selections.json  available selections, flattened with actualPath
    <name>.meta.json        packs needed, description, checks run, round-trip result
  magic-items/
    custom-items.edn          a user's custom magic items, as GET /dnd/5e/items sends them
  legacy/
    character-test-{1,2,3}.*  the three real Datomic entities from character_test.clj
    r{3..9}-*.*               one synthetic strict entity per import quirk (doc 01 §C2)
  orcbrew/
    <pack>.orcbrew            2 real packs, 1 ported test pack, 12 drift-form packs, 3 community packs, 1 scaled-uses pack
    <pack>.template.json      the old template chain's output for that pack alone
    _srd-baseline.template.json.gz  the SRD-only template shape (gzipped, ~6 MB raw)
  README.md
```

| Set | Count |
|---|---|
| Golden characters | 14 (`characters/`) |
| Legacy entities | 3 real + 8 synthetic (`legacy/`) |
| `.orcbrew` packs | 19, each with a `.template.json`, plus the baseline |

## Formats

### `<name>.strict.json`

The strict entity (`orcpub.entity.strict/entity`) as **Transit-JSON in
verbose mode**, pretty-printed. It is valid JSON and lossless: keywords are
`"~:ns/name"` strings, sets are `{"~#set": [...]}`, integer map keys are
`"~i1"`. Read it with `transit-js` (`transit.reader("json")`) or with the
engine's `importCharacter`. Selection order is significant and is
preserved as array order.

`GET /dnd/5e/characters/:id` does not return this format. It returns EDN
with a `:db/id` on every map and five extra top-level keys (see *UI spot
check* and finding 10). Code-built characters have no `:db/id`s; the real
legacy entities keep theirs, plus `orcpub.entity.strict/owner` where the
original had it.

### `<name>.expected.json`

A single JSON object: every accessor in `character-subs`
(`src/cljs/orcpub/dnd/e5/subs.cljs:628-736`), keyed by the sub's name
(`"skill-profs"`, `"armor-class"`, …), plus `player-name` and `faction-name`,
evaluated on the built character and converted with these rules
(`orcpub.oracle/->plain`; the facade's one-pass extraction must do the same):

- keyword → `"ns/name"`, or `"name"` when unqualified; symbol → its string
- set → array, sorted (by natural order; by `pr-str` if elements are not comparable)
- map → object with keys stringified by the keyword rule (numbers → `"1"`),
  keys sorted; a map with a composite key (e.g. `spells-known`, keyed by
  `[class-name spell-key]`) → `{"__entries": [[key, value], ...]}` sorted by
  the key's `pr-str`
- vector / seq → array in order; ratio → double; `nil` → `null`
- a function anywhere in a value → the string `"#fn"`; anything else →
  `pr-str`. No fixture contains `"#fn"`: every function-valued attribute
  that a golden character has is in the table below

The function-valued attributes are evaluated against fixed arguments and
recorded under these keys (the `-fn` suffix of the sub name is dropped):

| Key | Value |
|---|---|
| `armor-class-with-armor` | `[{armor, shield, ac}]` for every combination of carried non-shield armor × carried shield, each side also `null`. This is exactly `armor-calculations` in `subs.cljs` (items resolved through `::mi5e/all-armor-map`, sorted by key) |
| `speed-with-armor` | `[{armor, speed}]`: the speed without armor (`armor` `null`), then with each carried armor, sorted by key. Like `speed-section-2` in `views.cljs`, but it skips every item with `:type :shield`, as `armor-class-with-armor` does, and resolves homebrew armor through `::mi5e/all-armor-map`. `null` when nothing sets the attribute. Only the barbarian's Fast Movement (`classes.cljc:90`) sets it in the SRD |
| `weapon-modifiers` | per carried weapon key (normal + magic inventories, resolved through `::mi5e/all-weapons-map`; `null` if unresolved): `attack {standard, finesse}`, `best-attack`, `damage {standard, finesse, off-hand}`, `best-damage`, `best-damage-off-hand`, `dual-wield?`, `has-prof?` |
| `spell-save-dc`, `spell-attack-modifier` | per ability key |
| `class-level` | per class key in `levels` |
| `tool-bonus` | per tool key in `tool-profs` |
| `prepare-spell-count` | per class name in `prepares-spells` |

Three JVM-only adjustments were needed to evaluate what the browser
computes; all are documented in *Findings* and none changes a value:
non-magical armor gets `::mi5e/magical-ac-bonus 0` before the AC function
runs, the `?damage-bonus-fns` entries are wrapped for JavaScript's lenient
arity, and `proficiency-help` tolerates a nil count
(`orcpub.oracle/install-js-semantics!`).

### `<name>.selections.json`

`entity/available-selections` for the built character, flattened: `key`,
`name`, `path`, `actualPath` (the `ref` path when the selection has one, see
doc 02 wrinkle 5), `min`, `max`, `remaining` (`entity/count-remaining`),
`optionCount`, `selected` (option keys currently chosen), and `ref`,
`multiselect`, `sequential`, `requireValue` when set. Option lists are not
included. Note that a `ref` selection appears once per occurrence in the
tree (e.g. `[languages]` from the race with `min 1` and from the background
with `min 2`); the old UI merges those.

### `<name>.meta.json`

`orcbrew` (packs the character needs, in import order, relative to
`fixtures/orcbrew/`), `magicItems` when present (the custom magic items
file the character needs, relative to `fixtures/magic-items/`),
`description`, `strictRoundTrip` (whether
`to-strict(from-strict(x)) = x`, or the exception it throws), `unfilledSelections`
(required selections the UI would still flag), `checks` (hand-written
assertions the generator ran, with expected/actual/pass), and `quirk` for
the legacy set. `overrides`, when present, lists the values in
`expected.json` that record the browser's result instead of the JVM
oracle's. Each entry names the `key`, the entry `name`, and the `field`, and
gives the `jvm` and `browser` values and the `reason` (finding 13).
`unresolved`, when present, lists the option keys that do not resolve
against the character's template, built with the packs in `orcbrew`
loaded. It holds the keys that `reconcileMissingContent` reports, in no
particular order: `items` (`{contentType, key, path}`) and
`unresolvedOptions` (`{key, path}`), with the `reason`. Compare them as
sets: `engine-js/test/content-identity.test.ts` sorts both by path. Every
other fixture resolves fully with its packs loaded. Without its packs, a
fixture that names packs has more unresolved keys: `r8-unresolved-keys` is
`ironwrought-artificer-3` with no packs. The test checks the fixtures
with and without `unresolved` (contract C3, finding 17).

### `<pack>.template.json`

What the old subscription chain produces for that pack loaded alone,
after the old importer (`import_validation.cljs`, progressive strategy,
auto-clean on, the `::e5/import-plugin` event path):

- `pack`: the source name the old UI would use (file name without `.orcbrew`)
- `import`: the importer's result: `success`, `changes` (every auto-clean
  operation), `skipped-items`, `key-conflicts`, `imported-count`, and the
  parse error fields when parsing failed
- `plugins`: app-db `:plugins` after the import: source name → content type
  → sorted item keys
- `content`: the chain's intermediate subscriptions (`::races5e/races`,
  `::bg5e/backgrounds`, `::classes5e/classes`, `::feats5e/feats`,
  `::langs5e/languages`, invocations, boons, and the `plugin-*` lists), as
  key/name lists
- `templateSummary`: per top-level selection: `min`, `max`, `optionKeys` in
  template order
- `templateDelta`: the structural difference between this pack's template
  shape and the SRD-only shape (below)

The **template shape** (`orcpub.oracle/selection-shape`) of a selection is
`key`, `name`, `min`, `max`, `options`, and `ref`, `order`, `tags`,
`multiselect`, `sequential`, `requireValue` when set; of an option it is
`key`, `name`, `order`, `prereqs` (count), `selections` (recursive) and
`modifiers`, which holds each modifier's `key`, and `name`/`value` when they are plain
data. No functions.

The **delta** matches nodes by `key` (selection nodes have `options`
children, option nodes have `selections` children) and keeps only what
differs: a node is present with its key, the scalar fields that changed, the
child diffs, `removed-options` / `removed-selections` (keys present only in
the baseline) and `removed-fields`; a child absent from the baseline is
included whole. So a pack that adds a subclass shows up as
`class → <class> → levels → level-N → <subclass selection> → <new option>`.
`_srd-baseline.template.json.gz` holds `{"summary", "shape"}` for the SRD
template so the baseline itself can be checked (it is the C3 content
identity baseline: every built-in selection and option key).

M3 reproduces this by computing the same shape from `buildTemplate({})` and
`buildTemplate(pack)` and diffing the same way; the two functions are ~60
lines in `scripts/orcpub/oracle.clj`.

## Golden characters

All SRD except where a pack is listed. Ability scores, hit points (average
per level) and every required selection are filled the way the old builder
would; `unfilledSelections` is empty for all fourteen.

| Name | What it covers | Packs |
|---|---|---|
| `fighter-1` | Human (standard) fighter 1, Acolyte, Defense, chain mail + longsword + shield | none |
| `fighter-5` | Hill dwarf fighter 5, Champion, **Dueling** (+2 damage on the one-handed longsword: the `patch D2` case), ASI, Extra Attack, tool proficiency | none |
| `fighter-5-custom-magic-items` | The `fighter-5` build with a user's custom magic items (ORC-126). It equips a custom sword, which expands to five swords, custom plate, and a custom wondrous item, and carries one more sword and one more item unequipped. Covers attack and damage bonuses, magical AC, and ability, save, resistance and speed modifiers | `magic-items/custom-items.edn` |
| `fighter-11` | Half-orc fighter 11, Champion, Great Weapon Fighting, three attacks, three ASIs, greataxe | none |
| `fighter-20` | Human fighter 20, Champion, Protection, four attacks, every ASI (one as the Grappler feat), plate + shield, a `+1` longsword and an attuned amulet of health | none |
| `barbarian-5` | Human barbarian 5, Path of the Berserker, ASI, Fast Movement. Carries hide, chain mail, and a shield, so `speed-with-armor` shows 40 ft. unarmored and in hide, and 30 ft. in the heavy chain mail | none |
| `wizard-1` | High elf wizard 1, racial cantrip, 6 spells known, 4 prepared | none |
| `wizard-5` | Rock gnome wizard 5, Evocation, ASI, 3rd-level slots, 14 spells known | none |
| `wizard-11` | Tiefling wizard 11, Evocation, two ASIs, 6th-level slots, 5 wizard cantrips + Thaumaturgy, cloak of protection | none |
| `wizard-20` | Human wizard 20, Evocation, every ASI, 9th-level slots, 44 spells known, Spell Mastery and Signature Spells chosen | none |
| `fighter-3-wizard-2` | Half-elf multiclass; wizard as the second class (no wizard skill pick, hit points at wizard level 1), combined-level spell slots | none |
| `warlock-10-drow` | The `warlock_test.clj` entity verbatim: Drow warlock 10 of the Archfey, Spy, Keen Mind, Pact of the Tome, five invocations. Its nine assertions are re-run as `checks` | `warlock-test-content.orcbrew` |
| `ironwrought-artificer-3` | Homebrew-only race/subrace/class/subclass | `duplicate-external-b.orcbrew` |
| `scaled-uses-fighter-6-barbarian-1` | Scaled uses and feat uses (engine patch D8, ORC-192): Tidecaller fighter 6 (Wave Guard) / barbarian 1 with the Stormcaller and Sea Legs feats. The fighter level (6) and the character level (7) differ, so a level amount shows which level it counts. CHA 10 gives 0, which a minimum of 1 replaces, and INT 8 gives -1 with no minimum. Its amounts are re-run as `checks` | `scaled-uses.orcbrew` |

Spell picks are deterministic: 6 first-level spells at level 1, then two
spells of the highest castable level per level, walking the SRD wizard list
in order (`wizard-spells-known` in `scripts/golden-characters.clj`).

The inventory selections (`weapons`, `armor`, `equipment`, `treasure`) hold
only what the old UI writes there: the fixed starting items of the
background and of the first class, flagged `background-starting-equipment?`
or `class-starting-equipment?`, plus items added by hand. Items from a starting-equipment choice, such as
the fighter's chain mail or the wizard's quarterstaff, reach the built
character through that option's modifiers and have no inventory entry
(finding 11).

## Custom magic items (`magic-items/`)

`custom-items.edn` is written in the form that the old server sends for
`GET /dnd/5e/items`: an EDN list, with a `:db/id` on each map and the owner
`example-user`. The old app gives that body to its template chain without
change, so the oracle puts it in app-db under `::mi5e/custom-items` and the
facade takes it as `options.magicItems`, read with `readServerEdn`. A weapon
or armor with `subtypes` expands to one item for each base item that
matches, keyed `<name>-<base>`, such as `emberbrand-longsword`.

## Legacy fixtures

| Name | Quirk | Content |
|---|---|---|
| `character-test-1..3` | real data | The three Datomic entities from `test/cljc/orcpub/dnd/e5/character_test.clj` (`strict-round-trip`, `-2`, `-3`), extracted by the reader, unmodified. `-2` has non-SRD content that does not resolve (Eldritch Knight, Noble, Ritual Caster). That is real R8 data. All three are incomplete characters; `unfilledSelections` lists what the UI would flag |
| `r3-slots-used-vectors` | R3 | `slots-used` as vectors, stray `:db/id` in `features-used` |
| `r4-zero-int-value` | R4 | hit-point roll `int-value 0`, name `string-value ""`. See *Findings*: both are preserved, not nil |
| `r5-xps-string`, `r5-xps-blank-string` | R5 | `xps` as `"6500"` and as `" "`; expected values use the parsed int (6500 / 0) |
| `r6-quantity-string` | R6 | an equipment quantity `"5"` (incense) |
| `r7-unqualified-keys` | R7 | `:str`-style ability keys, `:quantity`/`:equipped?` equipment values, `:character-name`/`:xps`/`:custom-equipment` values; expected values are for the **migrated** entity (see `orcpub.oracle/legacy-normalize`, the behaviour `importCharacter` must implement for patch D1) |
| `r8-unresolved-keys` | R8 | `ironwrought-artificer-3` without its pack: race, subrace, class, subclass all unresolved |
| `r9-duplicate-options` | R9 | `magic-missile` twice in the wizard's spells known |

R1 (equipment as a map `{item-kw value}`) is a *raw-entity* shape: a strict
entity always carries `options` vectors, so it cannot be expressed as a
`.strict.json`. R2 (`prepared-spells-by-class` as records) is the normal
strict shape and every wizard fixture carries it.

For R5 and R7 the expected values are produced after `legacy-normalize`,
which is the intended new-app behaviour rather than inherited engine
behaviour; every other fixture is built exactly as `char5e/from-strict` +
`entity/build` leave it.

## Homebrew packs

| File | Source | License | Exercises |
|---|---|---|---|
| `duplicate-external-a.orcbrew`, `-b` | this repo, `test/` (copied as-is) | EPL-2.0 (repo) | classes/subclasses/races/subraces; `-b` also has drift form 10 (`:abilities {:con 2}`) and the `custom-lineage` key overlap with `-a` for conflict detection |
| `warlock-test-content.orcbrew` | ported from `test/cljc/orcpub/dnd/e5/warlock_test.clj` (Spy, Keen Mind, Drow) | EPL-2.0 (repo) | plugin background, feat with `:ability-increases`, subrace with `:props` weapon proficiencies attached to a built-in race |
| `drift-01-nil-nil-pairs` | synthetic (this repo) | EPL-2.0 | `nil nil,` pairs in items and traits |
| `drift-02-disabled-nil` | synthetic | EPL-2.0 | `:disabled? nil` |
| `drift-03-empty-pack-names` | synthetic | EPL-2.0 | multi-plugin file whose pack is named `""`, items with `:option-pack ""` and `nil` |
| `drift-04-trailing-commas` | synthetic | EPL-2.0 | trailing commas in maps and vectors; a homebrew language |
| `drift-05-unicode` | synthetic | EPL-2.0 | smart quotes, en/em dashes, NBSP, zero-width space, ellipsis, ©/™ |
| `drift-06-missing-names` | synthetic | EPL-2.0 | a trait and a selection option without `:name`; duplicate selection options |
| `drift-07-missing-fields` | synthetic | EPL-2.0 | a spell without `:name`/`:level`/`:school`, a class without `:name` |
| `drift-08-multi-plugin` | synthetic | EPL-2.0 | two named packs in one file; a subrace in pack two extending a race in pack one |
| `drift-09-size-forms` | synthetic | EPL-2.0 | `:size "Medium"`, `:size :medium`, a subrace with `:size "Small"` |
| `drift-10-ability-key-forms` | synthetic | EPL-2.0 | `:abilities {:con 2}` vs `{:orcpub.dnd.e5.character/con 2}`; feats with `#{:con}` vs namespaced |
| `drift-11-skill-options-without-choose` | synthetic | EPL-2.0 | a subclass with `:profs {:skill-options {:options {...}}}` and no `:choose`, as in the owner's export (finding 9), and one with `:choose 2` |
| `drift-12-ability-key-places` | synthetic | EPL-2.0 | bare ability keys in a class's `[:profs :save]` and `[:spellcasting :ability]`, a subclass's `:spell` level-modifier, and a feat's `:prereqs` and `:ability-increases`; a race and a feat with both the bare and the qualified key; `:multiclass-skill-options` without `:choose` |
| `scaled-uses.orcbrew` | synthetic (this repo), for ORC-192 | EPL-2.0 | engine patch D8 (`docs/pubdoor/patch-d8-scaled-uses.md`): a race with features of each `:type` and a fixed amount, an ability amount with `:min`, an ability amount with no minimum and a qualified key, a level amount with `:times` and `:plus`, and a proficiency bonus amount; a fighter subclass with a class-level amount and a feature above the character's class level; a feat with `:type` and `:frequency`; a feat with `:traits` |
| `community-mezzoloth-race.orcbrew` | the repo owner's own homebrew, taken verbatim (pack `"me"`) from their old-app `all-content` export | EPL-2.0 (author's own work, contributed here) | a race authored in the old UI: racial spells with `:value`/`:level`, `:languages` as a set, pack-level `:disabled? false` |
| `community-dandwiki-star-elf.orcbrew` | D&D Wiki (dandwiki.com), as recorded in the pack name; transcribed into the old app by the repo owner | GNU FDL 1.3 (D&D Wiki's license). **Verify the page before relying on it** | a subrace attached to the built-in Elf with `:props` weapon/skill proficiencies and level-gated racial spells |
| `community-gmbinder-homebrew.orcbrew` | the repo owner's own homebrew, published as four GM Binder documents (Divine Domain: Waves, Sorcerous Origin: Divergent Soul, Sorcerous Origin: Ethereal Soul, and a spell compendium), converted to the old builder's save format for ORC-12 | EPL-2.0 (author's own work, contributed here) | 7 homebrew spells with `:spell-lists` in the builder's all-classes form (unticked classes are `false`), `:attack-roll?`, and material components; a cleric subclass with `:cleric-spells`; two sorcerer subclasses with `:spell` level-modifiers; a `:swimming-speed` level-modifier; level-gated traits with `:type`; two plugin selections used through `:level-selections`; 9 spell keys that are not in the SRD (finding 12) |

**Where the community packs come from.** The handoff asks for three or
more packs published openly by their authors. No code-search route was
reachable from the sandbox M0 was produced in, and the rest of the repo
owner's `all-content.orcbrew` export (29 packs, 1412 items) is WotC book
text or Critical Role's Blood Hunter and Gunslinger, which cannot be
committed. The export was run through the oracle in full (*Findings* 9).
The three community packs are the owner's own work or D&D Wiki text.
`community-gmbinder-homebrew` was converted by hand from the owner's GM
Binder PDFs: the spell and subclass fields follow what the builder saves
(`views.cljs` `spell-builder` and `subclass-builder`, `db.cljs`
`default-spell`), and traits keep the PDF text with spelling fixes. Two
details from the PDFs cannot be expressed as modifiers and live only in
trait text: the swim speed equals walking speed (the modifier is a fixed
30 ft.), and Control Water is at will from level 17. To add a pack, put
the `.orcbrew` in `fixtures/orcbrew/`, record its source and license in
the table above, and run the template dump (below).

## Private exports (`orcbrew/private/`)

Real `all-content.orcbrew` exports cannot be committed (they are mostly
WotC text), but their **keys-only summary** can, and it is the regression
target for the M3/M5 criterion "a real user's `all-content.orcbrew` imports
cleanly". `orcbrew/private/*.orcbrew` is git-ignored; put the export there
and run

```sh
lein run -m clojure.main scripts/dump-template.clj --summary \
    fixtures/orcbrew/private/<name>.orcbrew fixtures/orcbrew/private/<name>.summary.json
```

The summary is a `.template.json` without `templateDelta`: `import` (the
old importer's log and key conflicts), `plugins` (source → type → keys),
`content` (the chain's lists, keys and names) and `templateSummary`
(top-level option keys), plus `bomStripped` and `bytes`. No descriptions or
rules text.

| Summary | Export | Notes |
|---|---|---|
| `private/all-content3.summary.json` | the repo owner's export, 2,275,607 bytes, 29 packs, 1412 items | finding 9 describes it; the byte-order mark was stripped before import |

`engine-js/test/private-export.test.ts` checks the engine against this
summary when `private/all-content3.orcbrew` is present, and is skipped when
it is not. The summary was written before the ORC-39 and ORC-40
normalizations, so the test leaves their change types out of the comparison
on both sides; it passes before and after the summary is regenerated.

## Regenerating

From the project root, with Leiningen (the supported path):

```sh
lein run -m clojure.main scripts/golden-characters.clj          # characters/ and legacy/
lein run -m clojure.main scripts/dump-template.clj --baseline fixtures/orcbrew/_srd-baseline.template.json.gz
lein run -m clojure.main scripts/dump-template.clj fixtures/orcbrew/<pack>.orcbrew fixtures/orcbrew/<pack>.template.json
lein run -m clojure.main scripts/dump-built-character.clj <in.strict.json> <out.expected.json> \
     [--selections <out.selections.json>] [--orcbrew <pack.orcbrew> ...] [--items <items.edn>]
```

`scripts/event-handler-fixtures.clj` writes the entities of
`test/cljc/orcpub/dnd/e5/event_handlers_test.clj` as Transit-JSON to
`engine-js/test/fixtures/event-handlers/`, for the ported mutation tests
(ORC-19). Run it the same way.

Or in `lein repl`: `(load-file "scripts/golden-characters.clj")` regenerates
everything; `(load-file "scripts/dump-template.clj")` and
`(load-file "scripts/dump-built-character.clj")` define `dump-template` and
`dump-built-character`.

Without Leiningen or Clojars access, `scripts/oracle-env.sh` builds an
equivalent classpath from Maven Central jars and pinned GitHub checkouts of
the three pure-Clojure libraries the engine needs on the JVM (re-frame,
macrovich, bidi) and runs the same scripts:

```sh
scripts/oracle-env.sh scripts/golden-characters.clj
scripts/oracle-env.sh scripts/dump-template.clj ...
scripts/oracle-env.sh test      # the engine test namespaces (59 tests)
```

Generation is deterministic; a regeneration on unchanged engine source must
produce no diff. `dump-built-character.clj` on a checked-in `.strict.json`
reproduces its `.expected.json` and `.selections.json` byte for byte,
except for any values listed under `overrides` in its `.meta.json`.

## UI spot check (ORC-11)

HANDOFF §4.2 asks for a character saved in the old UI to be compared with
the code-built entity. The repo owner built `fighter-1` and `wizard-5` on
the officially hosted app, saved them, and fetched each with
`GET /dnd/5e/characters/<id>` (responses attached to ORC-11). The
comparison matched them by selection path and ignored the options chosen.

These parts of the shape match: the ability-score `map-value` with
namespaced keys, the average hit-point option with its `int-value`, `asi`
options keyed `:orcpub.dnd.e5.character/int`, `fighting-style` and
`languages` as multi-select `options`, subrace and variant under the race
option, and the fixed background items with
`background-starting-equipment? true`.

One difference was a generator bug and is fixed. The generator wrote every
starting-equipment choice into the inventory as well, flagged as starting
equipment. The UI never does (finding 11). It also gave a wizard taken as a
second class the wizard's starting-equipment selections, which only the
first class gets. Regenerating removed the flags from the built equipment
maps. `fighter-3-wizard-2` lost the scholar's pack, component pouch and
quarterstaff it wrongly received, and the chain mail in `fighter-20` is now
equipped (it comes from a modifier). The hit-point, AC and level checks
are unchanged.

The other differences are intentional:

- **Server and client fields.** The response has `:db/id` on every map, the
  `owner`, the `type`, `game` and `game-version` tags that
  `add-dnd-5e-character-tags` adds (`routes.clj:861`), and the `summary`
  that the client computes (`make-summary`, `events.cljs:386`). A code-built
  entity has none of them. The new importer must ignore all six.
- **Values set on the character sheet.** The fixtures set `xps`,
  `worn-armor`, `wielded-shield`, `main-hand-weapon`, `off-hand-weapon` and
  `prepared-spells-by-class`. The UI writes each one only after the user
  sets it, and the spot-check characters set none. Finding 2 needs the hand
  slots.
- **Selections left unfilled.** The UI characters leave out skill
  proficiencies, the background's holy symbol and prayer book, the
  equipment pack, and the human's extra language. The fixtures fill every
  required selection (`unfilledSelections` is empty). `fighter-1` fills its
  three language picks with Dwarvish, Elvish and Giant (finding 14).
- **Sibling order.** Every `selections` and `options` vector in the
  responses is in ascending `:db/id` order, which is creation order. The
  fixtures use the generator's order. `entity/from-strict-selections`
  turns sibling selections into a map keyed by selection key, so their
  order does not change a built value.
- **Other choices.** The spot-check characters differ in spells,
  scores, treasure and hand-added items. The hosted app offers non-SRD
  spells (`:booming-blade`, `:absorb-elements`, `:thunder-step`), which an
  SRD-only build reports as unresolved (R8).

## Not done in M0

- `lein test` was not run here (Clojars is unreachable); the same five engine
  test namespaces pass on the fallback classpath, and no engine source was
  modified.

## Findings: where the plan or the engine differs from what was assumed

Line numbers are for commit `bcd9d68`.

1. **`armor-class-with-armor` needs a JS null-as-zero.**
   `template_base.cljc:76` adds `(::mi5e/magical-ac-bonus armor)`, which is
   `nil` for every non-magical armor. In the browser `(+ x nil)` is `x`; on
   the JVM it throws. `lein test` never calls the AC function with plain
   armor. The oracle defaults the field to 0. The compiled engine is
   unaffected (it runs in JS), but a JVM-side golden test would be.
2. **The Dueling fighting style relies on JS arity and on the off-hand slot.**
   `options.cljc:1739` pushes `(fn [weapon _] ...)` onto `?damage-bonus-fns`,
   which `template_base.cljc:240` calls with one argument (JVM: ArityException;
   JS: pads). Its condition (`:1743-1750`) is true only when
   `::char5e/main-hand-weapon` is a one-handed melee weapon **and**
   `::char5e/off-hand-weapon` is set to something that is not a weapon
   (`:shield`). With an empty off hand, the bonus does not apply. Both belong
   in patch D2 alongside the `app-db` read (`:1746`), and the facade docs
   should say how `evaluate` expects the hand slots to be filled.
3. **Doc 01 R4 is wrong.** `entity.cljc:158` `(or int-value map-value string-value)`
   keeps `0` and `""` (truthy in Clojure and ClojureScript). A hit-point roll
   of 0 counts as 0 and an empty name stays `""`; nothing reads back as nil.
   Fixture: `legacy/r4-zero-int-value`.
4. **Drift form 10 was accepted, not normalized.** The old importer did not
   rewrite `:con`-style ability keys; `race-option` passes them to
   `modifiers/race-ability` verbatim, so `{:con 2}` added nothing to
   Constitution (`?abilities` sums only the namespaced keys) while
   `race-ability-increases` reported `{"con": 2}`. Feats intersect
   `:ability-increases` with the namespaced keys, so `#{:con}` added nothing
   either. Linear ORC-40 decided to normalize on import:
   `import_validation.cljs` `normalize-ability-keys-in-import` now rewrites
   the six bare keys wherever the engine compares ability keys with the
   namespaced ones: `:abilities`, `:ability-increases`, a feat's `:prereqs`
   (where a bare `:str` became an armor prerequisite), `[:profs :save]`,
   `[:spellcasting :ability]`, and the `:ability` of a `:spell`
   level-modifier. Monsters are skipped, and racial `:spells` need nothing,
   because `spell-modifiers` qualifies their `:ability` itself. Plugin
   `:selections` options hold only names and descriptions. Each rewrite is a
   `normalized-ability-key` change. When both forms are present, the
   namespaced entry wins and the change records `dropped` and, for a map,
   both values (`drift-12-ability-key-places`). A subclass's
   `[:profs :save]` is rewritten too, though `subclass-option` never reads
   it. Regenerating with it gave
   `ironwrought-artificer-3` CON 17 instead of 15 (modifier +3, 27 hit
   points instead of 24) and `race-ability-increases`
   `{"orcpub.dnd.e5.character/con": 2}`, and gave the `drift-10` feat
   Ox Heart its CON +1. `engine-js/test/normalize.test.ts` checks it.
5. **re-frame handlers rely on JS arity.** Many subscription handlers in
   `spell_subs.cljs` / `equipment_subs.cljs` declare one parameter and are
   called with two (`re-frame` passes `input-values query-vec`). Irrelevant in
   the browser; the oracle rewrites single-arity handler literals to variadic
   when loading them on the JVM. M3's de-re-framed functions can simply take
   one argument.
6. **The `duplicate-external-*` subclasses use a `:level-modifiers` shape the
   engine does not understand** (`[{:level 3 :modifiers []}]` instead of
   `{:type … :value …}`); `spell_subs.cljs:156-176` logs "Unknown
   level-modifier type" and drops it. The packs were written for duplicate-key
   detection only; their `.template.json` reflects the dropped modifier.
7. **Saving an unmigrated R7 character.** On the JVM `char5e/to-strict` of an
   entity with `:quantity`-style keys throws in `fix-quantity`
   (`character.cljc:176`, `(int nil)`); in the browser `(int nil)` is 0, so the
   old app silently zeroes such quantities on save. The importer must migrate
   before anything reaches `to-strict`. Likewise `to-strict` drops a string
   `xps` (`remove-nans`, `:244`), so R5 must be parsed on import.
8. **Environment.** Clojars (and download.clojure.org) were unreachable from
   the sandbox; `scripts/oracle-env.sh` exists for that case and is not needed
   where Leiningen works. shadow-cljs itself is installable from npm
   (`shadow-cljs-jar` bundles the JVM side), so M1 does not depend on Clojars
   if the ClojureScript libraries are supplied as source paths.
9. **What a real `all-content.orcbrew` export looks like** (the repo owner's,
   29 packs, 1412 items, 2.2 MB; not committed). The old importer accepts all
   of it (0 skipped, 0.4 s on the JVM) and the template chain builds 52
   races, 15 classes, 63 backgrounds, 115 feats in 1.9 s. Things the plan's
   drift list does not mention, all of which the new importer will meet:
   - The file starts with a UTF-8 **byte-order mark**. Browsers strip it in
     `FileReader.readAsText`, so the old app never sees it; fed to the old
     importer directly it does not report a parse error but throws in
     `fill-missing-in-plugin` (the reader returns a symbol). Strip `\uFEFF`
     before parsing.
   - Pack keys and `:option-pack` values disagree freely: one pack carries
     items from several `:option-pack` names, including Discord handles
     ("Players Hand Book (arandomstringofnum#2919)"); the same book appears
     as two packs ("Tasha's Cauldron of Everything" and
     "Tashas_Cauldron_of_Everything", the latter twice, one copy disabled).
     Hence **86 internal key conflicts** in one file, which the old UI would
     route through the conflict modal; the oracle imports as if resolved.
   - `:disabled?` occurs as `nil`, `true` and `false` at pack and item level.
   - Subclasses attached to *homebrew* classes (`:class :ranger-revised-`,
     `:blood-hunter`, `:blood-hunter-order-of-the-profane-soul-`) and to a
     class that is not present at all (Tasha's `:armorer` → `:artificer`).
     Warlock patrons stored under the Blood Hunter pack with the Blood
     Hunter's key as `:class`.
   - Four subclasses have `:profs {:skill-options {:options {...}}}` with no
     `:choose`. `options.cljc:848` `(> nil 1)` throws on the JVM (JS: false),
     and only when the level options are realized. The subscription chain
     itself never realizes them, so this surfaces the first time a template
     shape or a character at that class is built. Shimmed in the oracle
     (`install-js-semantics!`, which only fixes the help text). In both
     runtimes the selection gets `min 1` and `max nil`, so the old app let a
     character pick any number of those skills. The builder shows `:choose`
     as 1 when it is unset and writes it only when the author changes it
     (`views.cljs` `option-proficiency-choice`), so since ORC-39 the importer
     sets `:choose 1` and logs a `defaulted-choose` change
     (`default-skill-choose-in-import`). A class's
     `:multiclass-skill-options` goes through the same
     `class-skill-selection` and gets the same default. Fixtures:
     `drift-11-skill-options-without-choose`, `drift-12-ability-key-places`.
   - 206 keys end in `-` (parenthesised names through `name-to-kw`);
     `:prereqs #{}` and `:languages` as sets; `:equipment-choices ()` as an
     empty list; `?` in place of apostrophes (mojibake from a copy/paste);
     nil monster saving throws and a nil `:spell-list-kw` (both handled by
     the old cleaner); `:cleric-spells` as nested level→index→spell maps.
   - The proper `:level-modifiers` shape is `[{:type … :value … :level …}]`,
     confirming that the nested form in `duplicate-external-*` (finding 6)
     is an artefact of those test files, not of real exports.
   - The full template delta against SRD is 9.8 MB of JSON. A keys-only
     summary is committed instead (*Private exports* below).
10. **`GET /dnd/5e/characters/:id` returns EDN, not Transit.** The ORC-11
    spot check fetched both characters from the hosted app with
    `Accept: application/transit+json` and received EDN. `routes.clj` adds
    no Transit response encoding, so Pedestal writes the Datomic pull as
    EDN. The response carries `:db/id` on every map, plus `owner`, `type`,
    `game`, `game-version` and `summary` at the top level. The GET route has
    no `check-auth` (`routes.clj:1457`), so a character's URL works without
    a login. Doc 01 §C2 and R10, and Plan Set 1 doc 02 (*Wire format*), say
    the endpoint returns Transit. The new importer must read EDN and drop
    those six keys. Datomic returns every `selections` and `options` vector
    in ascending `:db/id` order.
11. **Starting-equipment choices never reach the inventory.** A choice
    option grants its items through modifiers:
    `starting-equipment-option` (`options.cljc:2290`), `weapon-option-2`
    (`:2368`), `armor-option` (`:2400`) and `equipment-option` (`:2408`,
    which expands a pack into one modifier per item). The UI writes
    inventory entries only for fixed items: the background's, through
    `add-background-starting-equipment` (`event_handlers.cljc:53`), and
    the first class's, through `set-class` (`character.cljc:828`, class
    index 0 only). `new-starting-equipment-selection` (`options.cljc:2345`)
    gates each choice on `first-class?`, but `entity/build` still applies
    the chosen option's modifiers when that prereq fails. So a second-class
    wizard given these selections gains a quarterstaff and a scholar's
    pack that the UI cannot produce. The M0 `fighter-3-wizard-2` expected
    values had them. The M0 generator had both
    mistakes, and ORC-11 fixed them. An exporter that writes chosen items
    into the inventory produces entities the old app never saved.
12. **Spell grants can name spells the app does not have.**
    `community-gmbinder-homebrew` grants 9 spells that are not in the SRD
    (Shape Water, Snilloc's Snowball Swarm, Wall of Water, Watery Sphere,
    Maelstrom, Gift of Alacrity, Fortune's Favor, Gift of Gab, Temporal
    Shunt), as a builder-made subclass does when the author had another
    pack loaded. The five Elemental Evil keys are copied from the owner's
    export, where Snowball Swarm is `:snilloc-s-snowball-swarm`, not the
    `:snillocs-snowball-swarm` today's `name-to-kw` gives. The other four
    come from today's `name-to-kw`. The pack imports
    with no changes, and characters built from it compute: the grant
    becomes a `spells-known` entry keyed `[class spell-key]` with no spell
    record behind it (`spell_subs.cljs:169` for `:spell` level-modifiers,
    `:362` for `:cleric-spells`). The new app must show such an entry
    without a spell record, as it must for R8's unresolved options.
13. **Set iteration order differs between the JVM and the browser.**
    Spell Mastery stores the two chosen spell names in a set
    (`mod/set-mod` at `classes.cljc:2342`), and its summary joins that set
    with `common/list-print` (`:2414`). The JVM oracle iterates the set for
    `wizard-20` as "Alter Self and Alarm". The compiled engine, which is the
    code the old browser app runs, gives "Alarm and Alter Self". Plain
    regeneration reproduces the JVM order, so the generator applies an
    override: `wizard-20` carries an `:overrides` entry in
    `scripts/golden-characters.clj`, which replaces the value in
    `expected.json` and records itself in `meta.json`. The generator throws
    if the oracle's value no longer matches the recorded `jvm` value. Any
    summary built from a set can show the same difference. ORC-17 found
    this one.
14. **Some fixtures pick a language that the builder refuses.** A language
    option has the prerequisite "You already have this language", so the
    builder does not let a human or half-elf pick Common, which the race
    already grants. The option list includes it, and the generator does not
    check prerequisites. `fighter-1` picked Common, and ORC-19 found this
    when a scripted sequence of the builder's own steps could not rebuild
    it. `fighter-1` now picks Giant instead, and regenerating changed only
    its language list. `fighter-20`, `wizard-20` and `fighter-3-wizard-2`
    still pick Common, and `ironwrought-artificer-3` picks it for a
    homebrew race. They still build as the old engine builds them, but the
    builder could not have produced them.
15. **Some template option lists come from hash iteration.** The JVM and
    browser difference from finding 13 also affects the template. Three
    kinds of selection build their options by iterating a hash map or set:
    each class's spells-known selections (`select-keys` over the class
    spell list, `options.cljc:655`), the half-elf's ability increases
    (`(disj (set ...))`, `spell_subs.cljs:831`), and Bard Magical Secrets.
    Their option order in `_srd-baseline.template.json.gz` and the
    `.template.json` deltas is the JVM's. Magical Secrets also changes
    content: it takes the highest spell level as
    `(key (last (total-slots level 1)))` (`options.cljc:592`), and
    `total-slots` at level 18 has nine keys, so it is a hash map. The
    browser iterates small integers in order and offers spells up to 9th
    level. The JVM's last key is 8, so its 18th-level selection lacks the
    15 9th-level spells. The browser is the old app, and its result is also
    what the rules give a level 18 bard. The JVM oracle cannot reproduce
    browser hash order, so the fixtures stay as generated.
    `engine-js/test/template.test.ts` compares only the option sets of these
    selections, and it checks the 9th-level spells separately. ORC-28 found
    this.
16. **`barbarian-5` picked an option key that does not exist.** Its
    simple-weapon choice was `:handaxe`, but the barbarian's option is
    "Handaxe (2)", whose key is `:handaxe-2-`. `entity/build` skips an
    option it cannot find, so the character silently had no handaxes.
    ORC-37 found this with the content-identity test. The generator now
    picks `:handaxe-2-`, and regenerating added the two handaxes to
    `weapons` and `weapon-modifiers`.
17. **Four fixtures do not resolve fully, and only one of them is meant
    to.** The content-identity test (ORC-37) checks every fixture's option
    keys against its template. `r8-unresolved-keys` is unresolved by
    design. `character-test-2` and `character-test-3` are real saved
    characters built against the SRD alone, so their non-SRD content
    does not resolve. `warlock-10-drow` is the `warlock_test.clj` entity,
    written against content that is not in the SRD (the Archfey and its
    expanded spells, three non-SRD cantrips, Crown of Madness) and with an
    old starting-equipment key, `:any-simple-weapon`. Each records its
    keys under `unresolved` in its `.meta.json`. Plan doc 01 §C3 asks for
    zero unresolved keys across every golden character, which these
    fixtures cannot give without changing what they test.
18. **Three goldens hold a value that the old server cannot store.**
    `fighter-20`, `wizard-11`, and `fighter-5-custom-magic-items` hold
    `:orcpub.dnd.e5.character/attuned-magic-items`. The old Datomic schema
    has no such attribute, so the old server refuses to save them
    (`:db.error/not-an-entity`). The old UI never sets the value, because
    the `::char5e/attune-magic-item` event in `events.cljs` is commented
    out. The engine reads the value (`character.cljc`,
    `attuned-magic-items`), and Alchemy 5e sets it, so the goldens stay as
    they are. They are code-only cases: a test that saves goldens to a real
    old server, such as the orc-alchemy Docker test of the exporter
    bookmarklet, must leave them out. ORC-67 found this, and ORC-127
    records the choice.
19. **The Hunter's Evasion trait had no name.** In `classes.cljc`, the
    Hunter's level 15 option "Evasion" (Superior Hunter's Defense) gave a
    `trait-cfg` with no `:name`. It also put the plain map from
    `opt5e/evasion` in `:modifiers`. That map is not a modifier, so
    `apply-modifiers` skipped it. The old app had the same bug. ORC-178
    adds the name and removes the map. No golden character takes this
    option, so no built value changes. The SRD baseline changes in one
    place: the option's `modifiers` shape loses its `{"key": null}`
    entry, the only one in the baseline. Each pack's `templateDelta` does
    not change, because both sides of the diff lose the same entry. The
    test character is `engine-js/test/fixtures/ranger-20-evasion.strict.json`.
20. **An unknown weapon in a race's weapon proficiency choice stopped the
    build.** In `options.cljc`, `weapon-proficiency-selection-2` looked up
    each key of `:profs :weapon-proficiency-options :options` in the weapon
    map with `map`. Old packs can name `:thunder-cannon`, the UA Artificer
    weapon, which this build does not have. The lookup gave `nil`, and
    `buildTemplate` threw `Doesn't support namespace: `. The old app has
    the same bug when a pack names a weapon it does not have. ORC-310 skips
    an unknown key, asks for no more weapons than the choice has left, and
    leaves out a choice with no known weapon. No fixture pack has this
    choice, so no fixture changes. The tests are in
    `engine-js/test/template.test.ts`.
21. **The Druid had two Druidic Focus selections.** In `classes.cljc`, the
    Druid had a "Druidic Focus" entry in `:equipment-choices`
    (`{:druidic-focus 1}`) and a "Druidic Focus" starting equipment
    selection in `:selections`, with one option for each focus. Both made
    the key `starting-equipment-druidic-focus` at one path. The facade's
    `select` found two selections there and threw "More than one
    selection", so no Druid could pick a focus in Alchemy 5e. ORC-436
    removes the `:equipment-choices` entry and keeps the selection with
    one option for each focus, which the old app's
    `char_decision_tree.cljc` picks (`:wooden-staff`). No golden character
    is a Druid, so no built value changes. The SRD baseline loses the
    second selection, and with it the selection key and the option key
    `druidic-focus`: C3 now counts 107 selection keys and 1640 option
    keys. The `templateDelta` of `community-gmbinder-homebrew` loses the
    druid's `starting-equipment-druidic-focus` entry. The diff matched the
    pack's selection to the second baseline selection by key, and the two
    are now equal. ORC-436 made the two changes by hand, as ORC-178 did,
    because `lein` was not available. A regeneration of the baseline and
    of that pack must give the same files. A saved character that picked
    the removed option keeps the pick in its strict entity, but the pick no
    longer resolves. The tests are in `engine-js/test/evaluate.test.ts`.

## Differential corpus (`corpus/`, ORC-98)

This repository generates `fixtures/corpus/` directly from the pinned `@pubdoor/dmv` package.
Unlike the fork snapshot above, the corpus lives only in `orc-alchemy` and supports ORC-239 differential tests.

### Corpus layout

Each character in `fixtures/corpus/` has three canonical JSON files with sorted object keys and preserved array order:

- `<name>.strict.json`: the strict entity that `autofill` produces.
- `<name>.expected.json`: the `built` object that `evaluate` returns.
- `<name>.meta.json`: deterministic metadata (`name`, `category`, `description`, `seed`, `dmvVersion`, `race`, `classes`, `orcbrew`, and `unfilledSelections`).

Large local runs write to `fixtures/corpus/local/`.
`.gitignore` excludes `fixtures/corpus/local/` so local runs stay out of git.

### Corpus coverage

The committed CI corpus holds 60 characters with zero unfilled selections and zero unresolved keys:

- 48 SRD single-class characters: all 12 SRD classes and all 9 SRD races at levels 1, 5, 11, and 20.
- All 7 SRD class resources across those characters: Rage, Bardic Inspiration, Channel Divinity, Wild Shape, Ki, Sorcery Points, and Lay on Hands.
- 6 multiclass characters: 2-class and 3-class characters, with one character at total level 20.
- 6 `.orcbrew` characters from `fixtures/orcbrew/`: `warlock-test-content.orcbrew`, `scaled-uses.orcbrew`, `community-mezzoloth-race.orcbrew`, `community-dandwiki-star-elf.orcbrew`, `community-gmbinder-homebrew.orcbrew`, and `duplicate-external-b.orcbrew`.

### Regenerate the corpus

Two runs with the same seed and `@pubdoor/dmv` version produce byte-identical files.

1. Run the generator to refresh the committed CI corpus (`--size ci`, 60 characters):

```sh
bun run --cwd packages/engine generate-corpus
```

2. Run the check mode to verify byte-for-byte equality against `fixtures/corpus/`:

```sh
bun run --cwd packages/engine generate-corpus -- --check
```

Do not commit files under `fixtures/corpus/local/`.

3. If you need a larger local corpus, pass `--size large` (200 characters) or a positive integer:

```sh
bun run --cwd packages/engine generate-corpus -- --size large
bun run --cwd packages/engine generate-corpus -- --size 100 --seed 20140501
```

Pass `--out <dir>` to write to another directory.
