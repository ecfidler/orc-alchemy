// The golden characters that use packs, and a character of each class and
// subclass of the private export.
// Spec: docs/design/2014-engine.md ("`.orcbrew` pipeline, conflict
// settlement, and static validation").

import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { compareBuiltSheets } from "../../../scripts/diff-compare.ts";
import { transitToEntity2014 } from "../../../scripts/diff-transit.ts";
import { loadStoredPacks } from "../../../scripts/stored-packs.ts";
import { addClass, emptyCharacter, evaluate, getRecord, listRecords, select, setClassLevel } from "../../facade.ts";
import type { Entity2014 } from "../../rules2014/built.ts";
import { disabledInFile, itemsAt, optionKeyOf } from "../content.ts";
import { isStoredMap, type StoredMap, untag } from "../stored.ts";
import { HAS_PRIVATE, PRIVATE } from "../testing.ts";
import { OTHER_FIELDS } from "./testing.ts";

const readJson = (name: string) => JSON.parse(readFileSync(new URL(`../../../../../fixtures/characters/${name}.json`, import.meta.url), "utf8"));

function golden(name: string) {
  const meta = readJson(`${name}.meta`) as { orcbrew: string[]; unresolved?: { items: { path: string[] }[]; unresolvedOptions: { path: string[] }[] } };
  const { built, problems } = evaluate(transitToEntity2014(readJson(`${name}.strict`)), { rules: "2014", packs: loadStoredPacks(meta.orcbrew) });
  const expected = readJson(`${name}.expected`);
  const differences = compareBuiltSheets(expected.built ?? expected, built)
    .filter(({ field, intentional }) => !intentional && !OTHER_FIELDS.has(field))
    .map(({ field }) => field as string);
  const { items = [], unresolvedOptions = [] } = meta.unresolved ?? {};
  return {
    built,
    differences,
    unknown: problems.filter(({ kind }) => kind === "unknown-choice").map(({ path }) => path.join("/")),
    unknownThere: [...items, ...unresolvedOptions].map(({ path }) => path.join("/")),
  };
}

describe("a golden character with packs has the values of the old engine", () => {
  it("ironwrought-artificer-3", () => {
    const { built, differences, unknown } = golden("ironwrought-artificer-3");
    expect(unknown).toEqual([]);
    expect(differences).toEqual([]);
    expect(built).toMatchObject({ race: "ironwrought", classLevels: { artificer: 3 }, subclasses: { artificer: "alchemist" } });
  });

  it("scaled-uses-fighter-6-barbarian-1", () => {
    const { built, differences, unknown } = golden("scaled-uses-fighter-6-barbarian-1");
    expect(unknown).toEqual([]);
    // "Deep Lungs" comes back at dawn and not after a day, and "Undertow" has no use in place of -1.
    expect(differences).toEqual(["classResources"]);
    expect(built).toMatchObject({ classLevels: { fighter: 6, barbarian: 1 }, subclasses: { fighter: "wave-guard" } });
    const uses = Object.fromEntries(built.features.flatMap(({ name, uses }) => (uses ? [[name, uses.amount]] : [])));
    expect(uses).toMatchObject({ "Deep Lungs": 15, "Brine Ward": 1 });
  });

  it("warlock-10-drow", () => {
    const { built, differences, unknown, unknownThere } = golden("warlock-10-drow");
    expect([...unknown].sort()).toEqual([...unknownThere].sort());
    // Mire the Mind gives the spell "slow" by its text here, and the old engine counts it as a known spell.
    expect(differences).toEqual(["spellsKnown", "classResources"]);
    expect(built).toMatchObject({ subrace: "dark-elf-drow-", classLevels: { warlock: 10 } });
  });
});

describe.skipIf(!HAS_PRIVATE)("each class and subclass of the private export", () => {
  const packs = HAS_PRIVATE ? loadStoredPacks([PRIVATE]) : [];
  const options = { rules: "2014", packs } as const;

  it("is a record", () => {
    for (const [type, parent] of [
      ["classes", undefined],
      ["subclasses", "~:class"],
    ] as const) {
      const contentType = `orcpub.dnd.e5/${type}`;
      const keys = packs
        .filter(({ plugin }) => !disabledInFile(plugin))
        .flatMap(({ plugin }) => Object.entries(itemsAt(plugin, `~:${contentType}`) ?? {}))
        .filter((entry): entry is [string, StoredMap] => isStoredMap(entry[1]) && !disabledInFile(entry[1]))
        .map(([key, item]) => `${parent ? untag(item[parent]) : ""}/${optionKeyOf(contentType, item, key)}`);
      const added = listRecords(type, options).filter(({ record }) => listRecords(type, { rules: "2014" }).every((srd) => srd.record !== record));
      expect(added.length).toBe(new Set(keys).size);
    }
  });

  it("builds a character of level 20", () => {
    const failed: number[] = [];
    const build = (classKey: string, subclassKey?: string): boolean => {
      const record = getRecord("classes", classKey, options);
      if (!record) return false;
      let entity: Entity2014 = setClassLevel(addClass(emptyCharacter("2014"), classKey, options), classKey, 20, options);
      const place = ["class", classKey, "levels", `level-${record.subclassLevel}`, record.subclassSelectionKey ?? ""];
      if (subclassKey) entity = select(entity, place, subclassKey, options);
      const { built, problems } = evaluate(entity, options);
      return problems.length === 0 && built.classLevels[classKey] === 20 && (!subclassKey || built.subclasses[classKey] === subclassKey);
    };
    const classes = packs.length > 0 ? listRecords("classes", options) : [];
    const known = new Set(classes.map(({ key }) => key));
    const cases: (readonly [string, string?])[] = [
      ...classes.map(({ key }) => [key] as const),
      ...listRecords("subclasses", options).flatMap(({ key, record }) => (known.has(record.classKey) ? [[record.classKey, key] as const] : [])),
    ];
    cases.forEach(([classKey, subclassKey], i) => {
      if (!build(classKey, subclassKey)) failed.push(i);
    });
    // The places in the list and no key: the packs of the export stay private.
    expect(failed).toEqual([]);
  }, 60_000);
});
