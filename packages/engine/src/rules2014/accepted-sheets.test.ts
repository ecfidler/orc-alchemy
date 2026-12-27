// The accepted sheets of the 2014 engine: each fixture character is imported and built, and its sheet is compared with
// the file in golden/2014/. The last comparison with the old engine explained each difference in these sheets (ORC-243),
// so a change in one is a change of the rules. If the change is right, write the files again with
// `bunx vitest run src/rules2014/accepted-sheets.test.ts -u`.

import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { evaluate, listRecords } from "../facade.ts";
import { differentFields, type RecordedSheet } from "../orcbrew/convert/recorded-sheets.ts";
import { importCharacter } from "../orcbrew/index.ts";
import { packsOfCharacter } from "../orcbrew/pack-testing.ts";
import { recordedOracle } from "../orcbrew/recorded-oracle.ts";
import type { StoredMap } from "../orcbrew/stored.ts";
import { type CharacterFolder, characterNames, EQUIPMENT, readMeta, readStrict, withItems, withValues } from "../orcbrew/testing.ts";
import { type ProjectedSheet, projectSheet } from "./sheet-projection.ts";

const answer = recordedOracle("item-values");

const SUITES: readonly [suite: string, folder: CharacterFolder, count: number][] = [
  ["golden", "characters", 14],
  ["legacy", "legacy", 11],
  ["corpus", "corpus", 60],
];

/** A sheet as JSON: one line for each field, and one line for each entry of a long one. */
function format(sheet: ProjectedSheet): string {
  const textOf = (value: unknown): string => {
    const line = JSON.stringify(value);
    if (line.length <= 120 || value === null || typeof value !== "object") return line;
    const [open, close] = Array.isArray(value) ? "[]" : "{}";
    const entries = Array.isArray(value)
      ? value.map((entry) => JSON.stringify(entry))
      : Object.entries(value).map(([key, entry]) => `${JSON.stringify(key)}: ${JSON.stringify(entry)}`);
    return `${open}\n    ${entries.join(",\n    ")}\n  ${close}`;
  };
  const fields = Object.entries(sheet).map(([field, value]) => `  ${JSON.stringify(field)}: ${textOf(value)}`);
  return `{\n${fields.join(",\n")}\n}\n`;
}

describe.each(SUITES)("the sheets of the %s characters", (suite, folder, count) => {
  const names = characterNames(folder);

  it("has each fixture", () => expect(names).toHaveLength(count));

  it.each(names)("%s", async (name) => {
    const { evaluation, issues, unresolved } = importCharacter(readStrict(folder, name), { packs: packsOfCharacter(folder, name) });
    expect(issues).toEqual([]);
    if (folder === "corpus") expect(unresolved).toEqual([]);
    await expect(format(projectSheet(evaluation.built))).toMatchFileSnapshot(`../../golden/2014/${suite}-${name}.json`);
  });
});

describe("the corpus", () => {
  interface Meta {
    category: string;
    race: string;
    classes: { classKey: string; level: number }[];
    orcbrew: string[];
    unfilledSelections: unknown[];
  }
  const cases = characterNames("corpus").map((name) => ({ name, meta: readMeta<Meta>("corpus", name) }));

  it("has each class and each race at levels 1, 5, 11 and 20", () => {
    const srd = cases.filter(({ meta }) => meta.category === "srd").map(({ meta }) => ({ ...meta.classes[0], race: meta.race }));
    expect(srd).toHaveLength(48);
    const keysOf = (type: "classes" | "races") => listRecords(type, { rules: "2014" }).map(({ key }) => key);
    for (const level of [1, 5, 11, 20]) {
      const atLevel = srd.filter((entry) => entry.level === level);
      expect(new Set(atLevel.map(({ classKey }) => classKey))).toEqual(new Set(keysOf("classes")));
      expect(new Set(atLevel.map(({ race }) => race))).toEqual(new Set(keysOf("races")));
    }
  });

  it("has only characters with each choice made", () => {
    for (const { name, meta } of cases) expect(meta.unfilledSelections, name).toEqual([]);
  });

  it("has multiclass characters, each class resource, and six .orcbrew files", () => {
    expect(cases.filter(({ meta }) => meta.classes.length > 1).length).toBeGreaterThanOrEqual(6);
    expect([...new Set(cases.flatMap(({ meta }) => meta.orcbrew))].sort()).toEqual([
      "community-dandwiki-star-elf.orcbrew",
      "community-gmbinder-homebrew.orcbrew",
      "community-mezzoloth-race.orcbrew",
      "duplicate-external-b.orcbrew",
      "scaled-uses.orcbrew",
      "warlock-test-content.orcbrew",
    ]);
    // The tests above compare these files with the engine.
    const sheets = cases.map(({ name }) => readFileSync(new URL(`../../golden/2014/corpus-${name}.json`, import.meta.url), "utf8"));
    const names = new Set(sheets.flatMap((text) => (JSON.parse(text) as ProjectedSheet).classResources.map(({ name }) => name)));
    for (const name of ["Rage", "Bardic Inspiration", "Channel Divinity", "Wild Shape", "Ki", "Sorcery Points", "Lay on Hands"]) expect(names).toContain(name);
  });
});

describe("the item values that the app stores", () => {
  const sheetOf = (strict: StoredMap) => evaluate(importCharacter(strict).entity, { rules: "2014" }).built;

  /** The fighter with 4 attuned items, a custom item with facts, and the other values that the app stores of the items. */
  function fighterWithItems(): StoredMap {
    const strict = structuredClone(readStrict("characters", "fighter-20"));
    const selections = strict["~:orcpub.entity.strict/selections"] as StoredMap[];
    const keys = ["amulet-of-health", "cloak-of-protection", "ring-of-protection", "ioun-stone-protection-"];
    const held = { [`${EQUIPMENT}quantity`]: 1, [`${EQUIPMENT}equipped?`]: true };
    const rest = selections.filter((selection) => selection["~:orcpub.entity.strict/key"] !== "~:other-magic-items");
    expect(rest).toHaveLength(selections.length - 1);
    const items = Object.fromEntries(keys.map((key) => [key, held]));
    return withValues(withItems({ ...strict, "~:orcpub.entity.strict/selections": rest }, "other-magic-items", items), {
      "attuned-magic-items": keys.map((key) => `~:${key}`),
      "custom-equipment": [{ [`${EQUIPMENT}name`]: "Idol", [`${EQUIPMENT}quantity`]: 2, "~:orc-alchemy.items/id": "k3f9x2ab" }],
      "orc-alchemy.items/facts": { "custom/k3f9x2ab": { "~:notes": "Cold", "~:weight": 1.5, "~:uses": { "~:amount": 3 } } },
      "orc-alchemy.items/variant-encumbrance": true,
      "orc-alchemy.play/ac-pick": { "~:armor": "~:chain-mail", "~:shield": null },
    });
  }

  it.each<[string, () => StoredMap]>([
    ["fighter-20", () => readStrict("characters", "fighter-20")],
    ["fighter-20 with a 4th attuned item and a custom item with facts", fighterWithItems],
  ])("give the sheet of the old engine: %s", (name, strict) => {
    const built = sheetOf(strict());
    expect(differentFields(answer<RecordedSheet>(name), built)).toEqual([]);
  });

  it("add the 3 lb. of the custom item to the weight", () => {
    expect(sheetOf(fighterWithItems()).totalWeight - sheetOf(readStrict("characters", "fighter-20")).totalWeight).toBeCloseTo(3);
  });
});
