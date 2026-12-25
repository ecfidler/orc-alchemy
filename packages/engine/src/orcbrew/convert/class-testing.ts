// What the tests of the converted classes share: one character of a class on
// the old engine and on this one, from the same picks.
// Spec: docs/design/2014-engine.md ("`.orcbrew` pipeline, conflict
// settlement, and static validation").

import * as dmv from "@pubdoor/dmv";
import { compareBuiltSheets } from "../../../scripts/diff-compare.ts";
import { transitToEntity2014 } from "../../../scripts/diff-transit.ts";
import { evaluate, listRecords } from "../../facade.ts";
import type { Homebrew, StoredMap } from "../stored.ts";
import { type OldBuilt, type OldEntity, OTHER_FIELDS, packsOf, type Step, type TreeSelection, treeLines } from "./testing.ts";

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

/** A character on the two engines: the sheets, the problems, and the fields of the sheets that are not the same. */
export function classCharacter(homebrew: Homebrew, classKey: string, level: number, steps: readonly Step[] = [], seed?: number) {
  const theirs = { homebrew } as never;
  let old = dmv.setClass(dmv.emptyCharacter(), 0, classKey, theirs) as OldEntity;
  old = dmv.select(old, ["race"], "half-orc", theirs) as OldEntity;
  for (let next = 1; next < level; next++) old = dmv.addLevel(old, classKey, theirs) as OldEntity;
  for (const [path, key] of steps) old = dmv.select(old, path as never, key, theirs) as OldEntity;
  if (seed !== undefined) old = dmv.autofill(old, { homebrew, seed, keepAll: true } as never) as OldEntity;
  const oldBuilt = (dmv.evaluate(old, theirs) as unknown as { built: OldBuilt }).built;
  const result = evaluate(transitToEntity2014(old), { rules: "2014", packs: packsOf(homebrew) });
  const differences = compareBuiltSheets(oldBuilt as never, result.built)
    .filter(({ field, intentional }) => !intentional && !OTHER_FIELDS.has(field) && field !== "classResources")
    .map(({ field }) => field as string);
  return { ...result, oldBuilt, differences };
}

/**
 * The trees of the pack classes and subclasses, on the old engine and on this one: for an SRD class, only the lines
 * that hold a subclass of the pack.
 */
export function classTrees(homebrew: Homebrew, ours: readonly TreeSelection[]) {
  const theirs = (dmv.buildTemplate(homebrew as never) as unknown as { shape: TreeSelection[] }).shape;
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
  return { old: linesOf(theirs).sort(), here: linesOf(ours).sort() };
}
