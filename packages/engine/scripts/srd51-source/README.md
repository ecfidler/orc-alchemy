# The source of the SRD 5.1 content

`bun run import-srd51` makes `content/srd51.json` and
`content/srd51-monsters.json` from the files in this folder and the curated
tables in `scripts/srd51-*.ts`.

The files are the content of the npm package `@pubdoor/dmv` 0.6.0
(Pubdoor-clj, the old 2014 engine), which was built from
[`ecfidler/orcpub`](https://github.com/ecfidler/orcpub) (`engine-js/`). The
records are not changed. To correct one, change a table and not the file.

- `armor.json`, `weapons.json`, `equipment.json`, `treasure.json`,
  `languages.json`, `spells.json`, and `monsters.json` have all the records of
  the package, one on each line.
- `scripts/srd51-monster-corrections.ts` corrects `monsters.json` where it
  differs from the SRD 5.1 text.
- `magic-items.json` does not have six items that are not SRD 5.1 content.
  `EXCLUDED_NON_SRD_MAGIC_ITEMS` in `scripts/srd51-magic-item-uses.ts` names
  them.
- 14 other names of Pubdoor-clj are not in SRD 5.1. They stay in the files,
  because saved characters can have them, and the Compendium does not show
  them. `docs/design/compendium.md` lists them.
- `magic-item-lists.json` gives the keys of the magic items in each of the
  three item lists of the character builder. It comes from the template of
  Pubdoor-clj.

## Licenses

`@pubdoor/dmv` has the license
[EPL-2.0](https://www.eclipse.org/legal/epl-2.0/).

This work includes material taken from the System Reference Document 5.1
("SRD 5.1") by Wizards of the Coast LLC and available at
https://dnd.wizards.com/resources/systems-reference-document. The SRD 5.1 is
licensed under the Creative Commons Attribution 4.0 International License
available at https://creativecommons.org/licenses/by/4.0/legalcode.
