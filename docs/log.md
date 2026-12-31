# Bundle update log

## 2026-12-31

* **Creation**: Added the [Wild Shape spec](design/wild-shape.md), the settled design of a character in the form of a creature: the popup that picks a form, the sheet in a form, the limits of a druid circle, and the monsters of the Compendium (ORC-641).
* **Update**: The [Compendium spec](design/compendium.md) got the type Monsters, and the [Homebrew forms spec](design/homebrew-forms.md) got the Wild Shape limits of a subclass and the changes to the Monster form (ORC-641).
* **Creation**: Added the [Notebook look spec](design/notebook.md), the settled design of the notebook look: the dotted background, cut-out boxes, washi tape, stickers, the marks on the sheet, the photo, the Sheet style choices of a character, and the two preferences (ORC-643).

## 2026-12-27

* **Deprecation**: Removed the `plan/` directory with Plan Set 1 and Plan Set 2. Their work is done, and the git history has them at commit `2a5b6809` (ORC-629).
* **Creation**: Added [Compatibility with Dungeon Master's Vault](design/dmv-compatibility.md), with the parts of the plan that are still rules: the forms of old packs and characters, the content keys, and the `dmv-export` file (ORC-629).
* **Update**: The two engines have names. Pubdoor-ts is the TypeScript engine in `packages/engine`, and Pubdoor-clj is the old Clojure engine, `@pubdoor/dmv`. The documents use them, and the `GLOSSARY.md` of the repository defines them. The plan sets and the two 2024 reports keep "the compiled engine" and "the 2024 engine" and have a note with the names; only "PubDoor" alone changed there (ORC-628).

## 2026-12-25

* **Creation**: Added [the last difference report of the 2014 engine](reports/2014-engine-differences.md), the record of what changed on the sheet when the TypeScript engine replaced `@pubdoor/dmv` (ORC-243).

## 2026-12-23

* **Creation**: Added the [Level up spec](design/level-up.md), the settled design of the Level up button, its popup, the Summary of what changes on the sheet, and the note with Undo (ORC-591).

## 2026-12-22

* **Update**: The [Writing standard](conventions/writing-standard.md) now applies to PR bodies only. Docs, commit messages, and Linear issues use natural English (ORC-575).

## 2026-12-19

* **Creation**: Added the [2014 engine spec](design/2014-engine.md) for the *2014 port* project (ORC-97). It sets the rules for core upgrades, `rules2014`, `srd51.json`, `.orcbrew` import, play state, and cutover (ORC-537).

## 2026-12-17

* **Creation**: Added the [Spec format](conventions/spec-format.md) convention: rule names, scenarios, one home for a shared rule, the spec changes of an issue, and the short proposal for mid-size work. The [Page rules](design/page-rules.md) list the move of a shared rule as a third way to add a rule (ORC-535).

## 2026-12-12

* **Creation**: Added the [Features and traits spec](design/features-and-traits.md), the settled design of resources, groups, tabs, closed entries and the organization in the Features & traits box of the sheet (ORC-458).
* **Update**: The [Homebrew forms spec](design/homebrew-forms.md) got the Resources section, the Cost control, the amount By level, and the suggestion rules for a resource and an option (ORC-458).

## 2026-12-09

* **Deprecation**: Removed the `handoffs/` directory with the M3, M4 and M5 handoffs. A handoff is ephemeral: the session that it is for reads it, then deletes it. The `project-workflow` skill now writes a handoff to the git-ignored `.handoffs/` directory (ORC-445).

## 2026-12-02

* **Creation**: Added the [Compendium spec](design/compendium.md), the settled design of the reference pages for the SRD content and the homebrew content (ORC-387).

## 2026-11-26

* **Creation**: Added the [Character builder spec](design/character-builder.md) with its four prototypes, and pointed the [Theme spec](design/theme.md) and the [Homebrew forms spec](design/homebrew-forms.md) to it (ORC-334).

## 2026-11-23

* **Update**: Added the Experimental section of the Preferences page, with the 2024 rules preview, to the [Theme spec](design/theme.md), and the preview to the seam to the app of the [2024 engine spec](design/2024-engine.md) (ORC-308).
* **Update**: Added the hooks `expertise` and `language-choice`, and the `proficient` argument of `weapon-mastery`, to the [2024 content format](design/2024-content-format.md) (ORC-252).
* **Update**: Replaced the probable Martial Arts hook with the sheet value `martialArtsDie` in the [2024 content format](design/2024-content-format.md), and added it with the Unarmed Strike line to the [2024 engine spec](design/2024-engine.md) (ORC-251).
* **Update**: Added the `melee` argument of the `weapon-mastery` hook, the order of an `add` effect and the sheet value `classColumns` to the [2024 content format](design/2024-content-format.md), and `classColumns` and `wornArmorCategory` to the [2024 engine spec](design/2024-engine.md) (ORC-250).
* **Update**: Added the 2024 damage dice, mastery tag, feat category and rest rules of the sheet to the [Theme spec](design/theme.md) (ORC-238).
* **Update**: Added the edition choice, the 2024 sheet adapter and the developer page to the seam to the app of the [2024 engine spec](design/2024-engine.md) (ORC-238).
* **Update**: Added the `multiclass` field of a class and the rule of a choice in the `levels` of a subclass to the [2024 content format](design/2024-content-format.md) (ORC-230).
* **Update**: Added the place of the golden characters, `packages/engine/golden/`, to the test strategy of the [2024 engine spec](design/2024-engine.md) (ORC-237).
* **Update**: Added the `weapon-mastery` hook, the rules of starting equipment and the damage type of a weapon to the [2024 content format](design/2024-content-format.md), and the equipment values to the [2024 engine spec](design/2024-engine.md) (ORC-228).
* **Update**: Added the hooks `ability-score-increase`, `feat-choice` and `magic-initiate`, and the feature of a feat with no traits, to the [2024 content format](design/2024-content-format.md) (ORC-227).
* **Update**: Added the hooks `always-prepared-spells` and `saving-throw-attack` to the [2024 content format](design/2024-content-format.md), and made the damage type in its example Dwarf a reference (ORC-226).
* **Update**: Added the `armor-class` hook to the real hooks of the [2024 content format](design/2024-content-format.md) (ORC-225).
* **Update**: Added the reference record types, the class table and the pack contents to the [2024 content format](design/2024-content-format.md), and the steps of the import to its section *The source data* (ORC-224).
* **Update**: Made the [2024 content format](design/2024-content-format.md) stable, with the schema library, the loader issues, the fields of each effect and record type, the value forms and the conditions (ORC-223).

## 2026-11-22

* **Creation**: Added the `operations/` directory and [Beta deploy](operations/beta-deploy.md) (ORC-293).

## 2026-11-20

* **Creation**: Added the [Spells panel spec](design/spells-panel.md), with a copy of the controls prototype (ORC-270).
* **Update**: Changed the Spellcasting section and the Dialog of the [Theme spec](design/theme.md) for the Spells panel (ORC-270).

## 2026-11-17

* **Creation**: Added the [2024 content format](design/2024-content-format.md), the decisions of ORC-96 with example records.
* **Creation**: Added the [2024 engine spec](design/2024-engine.md) (ORC-221).
* **Update**: Added the decisions after the spike to [Supporting the 2024 rules](reports/2024-rules-support.md) §Decision (ORC-221).

## 2026-11-16

* **Creation**: Added [The 2024 engine spike](reports/2024-engine-spike.md), the report of the spike in `packages/engine` (ORC-95).
* **Creation**: Added [The 5e-bits 2024 data as a content source](kb/5e-bits-2024-data.md) to the knowledge base (ORC-219).

## 2026-11-12

* **Creation**: Added the [Homebrew forms spec](design/homebrew-forms.md), with copies of the four homebrew form prototypes (ORC-187).

## 2026-10-25

* **Creation**: Added the `design/` directory and the [Theme spec](design/theme.md), with copies of the M8 prototypes (ORC-151).

## 2026-10-10

* **Creation**: Added the `guides/` directory and [Moving from Dungeon Master's Vault](guides/moving-from-dungeon-masters-vault.md) (ORC-68).

## 2026-10-06

* **Creation**: Added the `handoffs/` directory and the M3 handoff, "homebrew in the app" (ORC-54). ORC-445 removed the directory.
* **Creation**: Added [Review of the linear-issue-workflow skill](reports/linear-issue-workflow-review-2026-10-02.md) to the bundle (ORC-112).

## 2026-10-05

* **Initialization**: Made `docs/` an Open Knowledge Format v0.2 bundle (ORC-111). Added frontmatter to each document, an `index.md` file to each directory, and this log. The document bodies did not change.
* **Creation**: Added [How this project uses the Open Knowledge Format](conventions/okf-profile.md) and the [Writing standard](conventions/writing-standard.md) (ORC-111).
