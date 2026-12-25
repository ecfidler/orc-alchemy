// The stored packs in the 2014 options: each function of the facade, the
// precedence, the cache, the custom content of a character, and two parents
// with the same child key.
// Spec: docs/design/2014-engine.md ("`evaluate`" and "2014 homebrew format
// at rest").

import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  addClass,
  buildCharacter,
  contentFor,
  editableRecord,
  emptyCharacter,
  evaluate,
  getRecord,
  listRecords,
  needsMonsters,
  previewChange,
  select,
  setClassLevel,
} from "../facade.ts";
import type { Pack2014 } from "../format/srd51-schema.ts";
import { templateFor2014 } from "../rules2014/options.ts";
import * as template from "../rules2014/template.ts";
import * as converter from "./convert/index.ts";
import { type OrcbrewPack2014, pruneStoredCustom } from "./index.ts";
import type { StoredMap, StoredPlugin } from "./stored-helpers.ts";

const TYPE = "~:orcpub.dnd.e5/";
const item = (key: string, name: string, more: StoredMap = {}): [string, StoredMap] => [`~:${key}`, { "~:key": `~:${key}`, "~:name": name, ...more }];
const stored = (name: string, plugin: StoredPlugin): OrcbrewPack2014 => ({ format: "orcbrew", name, plugin });
const race = (speed: number): StoredPlugin => ({ [`${TYPE}races`]: Object.fromEntries([item("fox", "Fox", { "~:speed": speed })]) });
const classes: StoredPlugin = {
  [`${TYPE}classes`]: Object.fromEntries([item("tester", "Tester", { "~:hit-die": 10, "~:subclass-title": "Path", "~:subclass-level": 1 })]),
};
/** The class comes from another pack. */
const subclasses: StoredPlugin = { [`${TYPE}subclasses`]: Object.fromEntries([item("stored", "Own Sub", { "~:class": "~:tester" })]) };

/** The content pack of a stored pack, as a caller with the JSON format has it. */
const content = (pack: OrcbrewPack2014): Pack2014 => converter.convertHomebrew([pack]).packs[0];
const speedOf = (options: Parameters<typeof contentFor>[0]) => getRecord("races", "fox", options as { rules: "2014" })?.speed;

describe("a stored pack in the options", () => {
  const options = {
    rules: "2014",
    packs: [stored("Classes", classes), stored("Subclasses", subclasses)],
    characterCustom: stored("Custom", race(35)),
  } as const;

  it("works in each function of the facade", () => {
    const leveled = setClassLevel(addClass(emptyCharacter("2014"), "tester", options), "tester", 2, options);
    const chosen = select(leveled, ["class", "tester", "levels", "level-1", "path"], "own-sub", options);
    const entity = select(chosen, ["race"], "fox", options);
    const { built, problems } = evaluate(entity, options);
    expect(problems).toEqual([]);
    expect(built).toMatchObject({ race: "fox", speed: 35, classLevels: { tester: 2 }, subclasses: { tester: "own-sub" } });
    expect(buildCharacter(entity, options)).toEqual(built);
    expect(needsMonsters(entity, options)).toBe(false);
    expect(listRecords("classes", options).at(-1)?.key).toBe("tester");
    expect(getRecord("subclasses", "own-sub", options)?.name).toBe("Own Sub");
    expect(editableRecord("races", "fox", options)).toMatchObject({ name: "Fox" });
    expect(contentFor(options).packs.map(({ pack }) => pack.id)).toEqual(["srd51", "Classes", "Subclasses"]);
    const { nextEntity, removedPicks } = previewChange(entity, { type: "removeClass", classKey: "tester" }, options);
    expect(removedPicks.length).toBeGreaterThan(0);
    expect(evaluate(nextEntity, options).built.classLevels).toEqual({});
  });

  it("keeps its place between content packs", () => {
    const slow = stored("Slow", race(10));
    const fast = stored("Fast", race(60));
    expect(speedOf({ rules: "2014", packs: [content(slow), fast] })).toBe(60);
    expect(speedOf({ rules: "2014", packs: [fast, content(slow)] })).toBe(10);
    expect(speedOf({ rules: "2014", packs: [fast], characterCustom: content(slow) })).toBe(10);
    expect(speedOf({ rules: "2014", packs: [content(fast)], characterCustom: slow })).toBe(10);
  });

  it("can name the records of a content pack", () => {
    const base = content(
      stored("Base", {
        ...race(30),
        ...classes,
        [`${TYPE}spells`]: Object.fromEntries([item("zap", "Zap", { "~:level": 1, "~:spell-lists": { "~:wizard": true } })]),
      }),
    );
    const modifiers = [{ "~:type": "~:spell", "~:level": 1, "~:value": { "~:key": "~:zap", "~:level": 1, "~:ability": "~:orcpub.dnd.e5.character/int" } }];
    const plugin: StoredPlugin = {
      [`${TYPE}subclasses`]: Object.fromEntries([item("sub", "Sub", { "~:class": "~:tester", "~:level-modifiers": modifiers })]),
      [`${TYPE}subraces`]: Object.fromEntries([item("red", "Red", { "~:race": "~:fox" })]),
    };
    const more = stored("More", plugin);
    expect(converter.convertHomebrew([base, more]).issues).toEqual([]);
    expect(converter.convertHomebrew([more], { characterCustom: base }).issues).toEqual([]);
    expect(converter.convertHomebrew([more]).issues.map(({ reference }) => reference)).toEqual(["tester", "zap", "fox"]);
    const options = { rules: "2014", packs: [base, more] } as const;
    let entity = select(select(emptyCharacter("2014"), ["race"], "fox", options), ["race", "fox", "subrace"], "red", options);
    entity = select(addClass(entity, "tester", options), ["class", "tester", "levels", "level-1", "path"], "sub", options);
    expect(evaluate(entity, options).built).toMatchObject({ subrace: "red", subclasses: { tester: "sub" }, innateSpells: [{ spell: "zap" }] });
  });

  it("keep a spell of a class level that no content has, with its level (ORC-543)", () => {
    const modifiers = [{ "~:type": "~:spell", "~:level": 1, "~:value": { "~:key": "~:lost-spark", "~:level": 2 } }];
    const caster = { "~:hit-die": 8, "~:spellcasting": { "~:ability": "~:orcpub.dnd.e5.character/int", "~:level-factor": 1 } };
    const plugin = { [`${TYPE}classes`]: Object.fromEntries([item("tester", "Tester", { ...caster, "~:level-modifiers": modifiers })]) };
    const options = { rules: "2014", packs: [stored("Lost", plugin)] } as const;
    const { spellcasting } = evaluate(addClass(emptyCharacter("2014"), "tester", options), options).built;
    expect(spellcasting[0]?.specialSpells).toMatchObject([{ spell: "lost-spark", level: 2 }]);
  });

  it("can have the name of a content pack, and can be off", () => {
    const pack = stored("Same", race(10));
    expect(contentFor({ rules: "2014", packs: [content(pack), stored("Same", race(20))] }).packs.map(({ pack: { id } }) => id)).toEqual([
      ...["srd51", "Same", "Same 2"],
    ]);
    const off = stored("Off", { ...race(20), "~:disabled?": true });
    expect(speedOf({ rules: "2014", packs: [content(pack), off] })).toBe(10);
  });

  it("does not make a 2024 pack valid", () => {
    const other = { ...content(stored("New", race(10))), rules: "2024" } as unknown as Pack2014;
    expect(() => evaluate(emptyCharacter("2014"), { rules: "2014", packs: [stored("Old", race(10)), other] })).toThrow(/2014/);
    const empty = { rules: "2024", pack: { id: "new" } } as unknown as Pack2014;
    expect(() => contentFor({ rules: "2014", packs: [stored("Old", race(10)), empty] })).toThrow(/2014/);
  });
});

describe("the cache", () => {
  beforeEach(() => vi.restoreAllMocks());

  it("converts the same plugins one time and builds one template, also in new wrappers", () => {
    const convert = vi.spyOn(converter, "convertHomebrew");
    const create = vi.spyOn(template, "createTemplate2014");
    const plugins = [race(5), subclasses];
    const options = () => ({
      rules: "2014" as const,
      packs: plugins.map((plugin, i) => stored(`Pack ${i}`, plugin)),
      characterCustom: stored("Custom", classes),
    });
    const first = evaluate(emptyCharacter("2014"), options());
    const second = evaluate(emptyCharacter("2014"), options());
    expect(second.built).toEqual(first.built);
    expect(templateFor2014(options())).toBe(templateFor2014(options()));
    expect(contentFor(options())).toBe(contentFor(options()));
    expect(convert).toHaveBeenCalledTimes(1);
    expect(create).toHaveBeenCalledTimes(1);
  });

  it("converts again for a changed plugin, a new name and another order", () => {
    const a = stored("A", race(10));
    const b = stored("B", race(20));
    expect(speedOf({ rules: "2014", packs: [a, b] })).toBe(20);
    expect(speedOf({ rules: "2014", packs: [b, a] })).toBe(10);
    expect(speedOf({ rules: "2014", packs: [a, { ...b, plugin: race(30) }] })).toBe(30);
    expect(contentFor({ rules: "2014", packs: [{ ...a, name: "C" }] }).packs[1].pack.name).toBe("C");
  });

  it("keeps only the last contents", () => {
    const convert = vi.spyOn(converter, "convertHomebrew");
    const packs = Array.from({ length: 6 }, (_, i) => stored("One", race(i + 1)));
    for (const pack of [...packs, packs[5], packs[0]]) contentFor({ rules: "2014", packs: [pack] });
    expect(convert).toHaveBeenCalledTimes(7);
  });
});

describe("two parents with the same child key", () => {
  const child = (type: "race" | "class", parent: string, name: string) => ({
    "~:name": name,
    [`~:${type}`]: `~:${parent}`,
    "~:traits": [{ "~:name": `Trait of ${parent}` }],
  });
  const options = {
    rules: "2014",
    packs: [
      stored("Children", {
        [`${TYPE}subraces`]: { "~:a": child("race", "elf", "Twin"), "~:b": child("race", "dwarf", "Twin") },
        [`${TYPE}subclasses`]: { "~:a": child("class", "cleric", "Twin"), "~:b": child("class", "sorcerer", "Twin") },
      }),
    ],
  } as const;

  it("lists both, and finds each one with its parent", () => {
    expect(listRecords("subraces", options).filter(({ key }) => key === "twin")).toHaveLength(2);
    expect(listRecords("subclasses", options).filter(({ key }) => key === "twin")).toHaveLength(2);
    for (const raceKey of ["elf", "dwarf"]) {
      expect(getRecord("subraces", "twin", options, raceKey)?.raceKey).toBe(raceKey);
      expect(editableRecord("subraces", "twin", options, undefined, raceKey)?.raceKey).toBe(raceKey);
    }
    for (const classKey of ["cleric", "sorcerer"]) expect(getRecord("subclasses", "twin", options, classKey)?.classKey).toBe(classKey);
    expect(getRecord("subclasses", "twin", options)).toBeDefined();
  });

  it.each([
    ["elf", "cleric", "divine-domain"],
    ["dwarf", "sorcerer", "sorcerous-origin"],
  ])("gives the features of the child of the %s and the %s", (raceKey, classKey, selection) => {
    let entity = select(emptyCharacter("2014"), ["race"], raceKey, options);
    entity = select(entity, ["race", raceKey, "subrace"], "twin", options);
    entity = select(addClass(entity, classKey, options), ["class", classKey, "levels", "level-1", selection], "twin", options);
    const names = evaluate(entity, options).built.features.map(({ name }) => name);
    expect(names.filter((name) => name.startsWith("Trait of")).sort()).toEqual([`Trait of ${classKey}`, `Trait of ${raceKey}`].sort());
  });
});

describe("pruneStoredCustom", () => {
  const plugin: StoredPlugin = {
    ...race(30),
    [`${TYPE}backgrounds`]: Object.fromEntries([item("old-key", "Lamp Lighter"), item("other", "Other")]),
    [`${TYPE}feats`]: Object.fromEntries([item("quick", "Quick")]),
  };
  const chosen = (raceKey: string, background: string) => ({
    selections: [
      { key: "race", option: { key: raceKey } },
      { key: "background", option: { key: background } },
    ],
  });

  it("keeps the items that the character uses, in their stored form (ORC-402)", () => {
    for (const background of ["lamp-lighter", "old-key"]) {
      expect(pruneStoredCustom(chosen("fox", background), plugin)).toEqual({
        ...race(30),
        [`${TYPE}backgrounds`]: Object.fromEntries([item("old-key", "Lamp Lighter")]),
      });
    }
    expect(pruneStoredCustom(chosen("human", "quick"), plugin)).toEqual({ [`${TYPE}feats`]: plugin[`${TYPE}feats`] });
  });

  it("gives the same object when each item is in use, and undefined when none is", () => {
    const used = race(30);
    expect(pruneStoredCustom(chosen("fox", "acolyte"), used)).toBe(used);
    expect(pruneStoredCustom(chosen("human", "acolyte"), used)).toBeUndefined();
    expect(pruneStoredCustom(chosen("human", "acolyte"), undefined)).toBeUndefined();
  });
});
