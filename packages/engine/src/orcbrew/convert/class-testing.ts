// What the tests of the converted classes share: one character of a class on
// the old engine, as recorded, and on this one, from the same picks.
// Spec: docs/design/2014-engine.md ("`.orcbrew` pipeline, conflict
// settlement, and static validation").

import { evaluate, listRecords } from "../../facade.ts";
import { recordedOracle } from "../recorded-oracle.ts";
import type { Homebrew, StoredMap } from "../stored.ts";
import { transitToEntity2014 } from "../strict-entity.ts";
import { differentFields, type RecordedSheet } from "./recorded-sheets.ts";
import { packsOf, type TreeSelection, treeLines } from "./testing.ts";

const answer = recordedOracle("converted-classes");

const TYPE = "~:orcpub.dnd.e5/";

/** An item under its key, with its name. */
const entry = (key: string, name: string, fields: StoredMap): [string, StoredMap] => [`~:${key}`, { "~:key": `~:${key}`, "~:name": name, ...fields }];

/** A pack with one class, "Tester", which has only the fields of the test. */
export const classPack = (fields: StoredMap, more: Homebrew[string] = {}): Homebrew => ({
  Pack: {
    [`${TYPE}classes`]: Object.fromEntries([entry("tester", "Tester", { "~:hit-die": 8, "~:subclass-title": "Test Path", "~:subclass-level": 2, ...fields })]),
    ...more,
  },
});

/** A pack with one subclass, "Example". */
export const subclassPack = (classKey: string, fields: StoredMap, more: Homebrew[string] = {}): Homebrew => ({
  Pack: { [`${TYPE}subclasses`]: Object.fromEntries([entry("example", "Example", { "~:class": `~:${classKey}`, ...fields })]), ...more },
});

/** The selection "Tricks" of a pack, with three options. */
export const TRICKS: Homebrew[string] = {
  [`${TYPE}selections`]: Object.fromEntries([
    entry("tricks", "Tricks!", {
      "~:options": ["Flip (Big)", "Roll", "Hop"].map((name) => ({ "~:name": name, "~:description": `You do a ${name}.` })),
    }),
  ]),
};

/**
 * A character that the old engine made, a half-orc with one class, on this engine: its sheet, its problems, and the fields
 * that are not the same on the sheet of the old engine. The answer has its picks.
 */
export function classCharacter(caseName: string, homebrew: Homebrew, level: number) {
  const { entity, old } = answer<{ entity: StoredMap; old: RecordedSheet }>(`${caseName}, level ${level}`);
  const result = evaluate(transitToEntity2014(entity), { rules: "2014", packs: packsOf(homebrew) });
  return { ...result, differences: differentFields(old, result.built) };
}

/**
 * The trees of the pack classes and subclasses, on the old engine and on this one: for an SRD class, only the lines
 * that hold a subclass of the pack.
 */
export function classTrees(caseName: string, homebrew: Homebrew, ours: readonly TreeSelection[]) {
  const packs = packsOf(homebrew);
  const srd = new Set(listRecords("classes", { rules: "2014" }).map(({ key }) => key));
  const classes = listRecords("classes", { rules: "2014", packs }).map(({ key }) => key);
  const srdSubclasses = new Set(listRecords("subclasses", { rules: "2014" }).map(({ key, record }) => `${record.classKey}/${key}`));
  const added = listRecords("subclasses", { rules: "2014", packs }).filter(({ key, record }) => !srdSubclasses.has(`${record.classKey}/${key}`));
  const linesOf = (selections: readonly TreeSelection[]) => {
    const options = selections.find(({ key }) => key === "class")?.options ?? [];
    return classes.flatMap((name) => {
      const lines = treeLines(
        options.findLast(({ key }) => key === name),
        ["class", name],
        { places: false },
      );
      const subclasses = added.filter(({ record }) => record.classKey === name).map(({ key }) => `/${key}`);
      return srd.has(name) ? lines.filter((line) => subclasses.some((key) => `${line.split(" ")[0]}/`.includes(`${key}/`))) : lines;
    });
  };
  // The answer has the lines without the path of their parent, under that path.
  const old = answer<Record<string, string[]>>(`the trees of ${caseName}`);
  return {
    old: Object.entries(old)
      .flatMap(([parent, lines]) => lines.map((line) => `${parent}/${line}`))
      .sort(),
    here: linesOf(ours).sort(),
  };
}
