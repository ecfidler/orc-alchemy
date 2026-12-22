// The option path of a feature (ORC-466, docs/design/features-and-traits.md, "The option path", "The Feature source",
// "The id of a feature" and "The level of a feature"): one test for each row of the path table, the rules of the
// level, and the level of each class feature of each SRD class at level 20, compared with the SRD text.
import type { AvailableSelection } from "@pubdoor/dmv";
import { beforeAll, describe, expect, test } from "vitest";
import { loadSrdClass, SRD_CLASS_KEYS } from "../compendium/srd-text.ts";
import { selectionLevel } from "../resources/srd-resources.ts";
import { subclassChoice } from "./class-detail.ts";
import { engine, loadEngine, type StrictEntity } from "./engine.ts";
import { featureId, featureSource, pickGroup, readFeaturePath } from "./feature-path.ts";
import { addFirstClass, newCharacter } from "./new-character.ts";
import { toSheet } from "./sheet.ts";

/** The subclasses of the character of the tests, as `built.levels` gives them. */
const levels = {
  wizard: { "class-name": "Wizard", "class-level": 2, "hit-die": 6, subclass: "school-of-evocation" },
  ranger: { "class-name": "Ranger", "class-level": 3, "hit-die": 10, subclass: "hunter" },
};
const selection = (path: string[], name: string) => ({ key: path[path.length - 1], name, path, actualPath: path }) as AvailableSelection;
const selections = [
  selection(["class", "warlock", "eldritch-invocations"], "Eldritch Invocations"),
  selection(["class", "warlock", "levels", "level-3", "pact-boon"], "Pact Boon"),
];
const read = (path: string[] | undefined, name: string, level?: number) => readFeaturePath({ "option-path": path, level }, name, { levels, selections });

describe("each row of the path table", () => {
  test("a class feature on the class: level 1", () => {
    expect(read(["class", "fighter"], "Second Wind")).toEqual({ source: { kind: "class", key: "fighter" }, id: "class/fighter/Second Wind", level: 1 });
  });

  test("a class feature of a level: the level of the path, or the level field first", () => {
    expect(read(["class", "fighter", "levels", "level-2"], "Action Surge")).toEqual({
      source: { kind: "class", key: "fighter" },
      id: "class/fighter/Action Surge",
      level: 2,
    });
    expect(read(["class", "monk", "levels", "level-2"], "Patient Defense", 2).level).toBe(2);
  });

  test("a subclass feature: the kind Class, the class key, and the subclass as a second value that no id uses", () => {
    const path = ["class", "wizard", "levels", "level-2", "arcane-tradition", "school-of-evocation"];
    expect(read(path, "Sculpt Spells")).toEqual({
      source: { kind: "class", key: "wizard", subclass: "school-of-evocation" },
      id: "class/wizard/Sculpt Spells",
      level: 2,
    });
    // The path has the level of the subclass pick; the level field of the engine wins (rule 1).
    expect(read(path, "Overchannel", 14).level).toBe(14);
  });

  test("a pick: the selection key, the selection name, and the level of the selection in the SRD data", () => {
    expect(read(["class", "warlock", "eldritch-invocations", "agonizing-blast"], "Eldritch Invocation: Agonizing Blast")).toEqual({
      source: { kind: "class", key: "warlock" },
      id: "class/warlock/Eldritch Invocation: Agonizing Blast",
      level: 2,
      pick: { key: "eldritch-invocations", name: "Eldritch Invocations", option: "agonizing-blast" },
    });
  });

  test("a pick below a level: the level of the path", () => {
    expect(read(["class", "warlock", "levels", "level-3", "pact-boon", "pact-of-the-tome"], "Pact Boon: Pact of the Tome")).toEqual({
      source: { kind: "class", key: "warlock" },
      id: "class/warlock/Pact Boon: Pact of the Tome",
      level: 3,
      pick: { key: "pact-boon", name: "Pact Boon", option: "pact-of-the-tome" },
    });
  });

  test("a pick below a subclass: the subclass, and the selection after it", () => {
    const path = ["class", "ranger", "levels", "level-3", "ranger-archetype", "hunter", "hunters-prey", "colossus-slayer"];
    // No selection of the evaluation has the path: the name comes from the key.
    expect(read(path, "Colossus Slayer")).toEqual({
      source: { kind: "class", key: "ranger", subclass: "hunter" },
      id: "class/ranger/Colossus Slayer",
      level: 3,
      pick: { key: "hunters-prey", name: "Hunters Prey", option: "colossus-slayer" },
    });
    expect(read(["class", "ranger", "levels", "level-3", "ranger-archetype", "hunter", "multiattack", "volley"], "Volley").level).toBe(11);
  });

  test("a race feature and a subrace feature: the kind Race, with no key", () => {
    expect(read(["race", "elf"], "Trance")).toEqual({ source: { kind: "race" }, id: "race/Trance", level: null });
    expect(read(["race", "elf", "subrace", "dark-elf-drow-"], "Sunlight Sensitivity")).toEqual({
      source: { kind: "race" },
      id: "race/Sunlight Sensitivity",
      level: null,
    });
  });

  test("a background feature: the kind Background, with no key", () => {
    expect(read(["background", "acolyte"], "Shelter of the Faithful")).toEqual({
      source: { kind: "background" },
      id: "background/Shelter of the Faithful",
      level: null,
    });
  });

  test("a feat: the kind Feat and the feat key", () => {
    expect(read(["feats", "keen-mind"], "Keen Mind")).toEqual({ source: { kind: "feat", key: "keen-mind" }, id: "feat/keen-mind/Keen Mind", level: null });
  });

  test("a magic item: the kind Item with the identity of the item, and the id form of Other (ORC-562)", () => {
    expect(read(["other-magic-items", "alchemy-jug"], "Alchemy Jug: Pour Liquid")).toEqual({
      source: { kind: "item", key: "other-magic-items/alchemy-jug" },
      id: "other/Alchemy Jug: Pour Liquid",
      level: null,
    });
    expect(featureSource(["magic-weapons", "staff-of-the-magi"])).toEqual({ kind: "item", key: "magic-weapons/staff-of-the-magi" });
    expect(featureSource(["magic-armor", "dragon-scale-mail-red"])).toEqual({ kind: "item", key: "magic-armor/dragon-scale-mail-red" });
  });

  test("another first key, and no path: the kind Other", () => {
    expect(featureSource(["weapons", "longsword"])).toEqual({ kind: "other" });
    expect(featureSource(["magic-weapons"])).toEqual({ kind: "other" });
    expect(read(undefined, "Darkvision")).toEqual({ source: { kind: "other" }, id: "other/Darkvision", level: null });
    expect(featureSource(["class"])).toEqual({ kind: "other" });
  });
});

test("a pick of a pack selection on the class option has no level, and a feature of another kind has no level field", () => {
  expect(read(["class", "artificer", "infusions", "enhanced-weapon"], "Enhanced Weapon").level).toBeNull();
  expect(read(["feats", "tough"], "Tough", 4).level).toBeNull();
});

test("without the levels of built, no feature is a subclass feature; without the selections, the name comes from the key", () => {
  const path = ["class", "warlock", "eldritch-invocations", "agonizing-blast"];
  expect(readFeaturePath({ "option-path": path }, "Agonizing Blast").pick).toEqual({
    key: "eldritch-invocations",
    name: "Eldritch Invocations",
    option: "agonizing-blast",
  });
  expect(featureSource(["class", "wizard", "levels", "level-2", "arcane-tradition", "school-of-evocation"])).toEqual({ kind: "class", key: "wizard" });
});

test("featureId and pickGroup", () => {
  expect(featureId({ kind: "class", key: "cleric", subclass: "life-domain" }, "Channel Divinity")).toBe("class/cleric/Channel Divinity");
  expect(featureId({ kind: "feat", key: "grappler" }, "Grappler")).toBe("feat/grappler/Grappler");
  expect(featureId({ kind: "background" }, "Shelter of the Faithful")).toBe("background/Shelter of the Faithful");
  expect(pickGroup("warlock", { key: "eldritch-invocations", name: "Eldritch Invocations", option: "agonizing-blast" })).toEqual({
    kind: "pick",
    id: "pick/warlock/eldritch-invocations",
    key: "eldritch-invocations",
    name: "Eldritch Invocations",
  });
});

test("the SRD data has the level of each selection of the spec, and a subclass selection only for its subclass", () => {
  const levelOf = (classKey: string, key: string, subclass?: string) => selectionLevel(classKey, key, subclass);
  expect([levelOf("fighter", "fighting-style"), levelOf("paladin", "fighting-style"), levelOf("ranger", "fighting-style")]).toEqual([1, 2, 2]);
  expect([levelOf("sorcerer", "metamagic"), levelOf("warlock", "eldritch-invocations")]).toEqual([3, 2]);
  expect(["defensive-tactics", "multiattack", "superior-hunters-defense"].map((key) => levelOf("ranger", key, "hunter"))).toEqual([7, 11, 15]);
  expect(levelOf("ranger", "multiattack", "beast-master")).toBeUndefined();
});

describe("the level of each class feature of each SRD class at level 20 is the level of the SRD text", () => {
  /** The names of the engine that differ from the SRD: features that the SRD has under another feature (srd-classes.test.ts). */
  const ENGINE_NAMES: Record<string, string> = {
    "Flurry of Blows": "Ki",
    "Patient Defense": "Ki",
    "Step of the Wind": "Ki",
    "Sorcery Points": "Font of Magic",
    "Flexible Casting": "Font of Magic",
  };
  /** One pick of each selection of the SRD data, and of the other selections of the SRD classes that give a feature. */
  const PICKS: Record<string, [string[], string][]> = {
    fighter: [[["class", "fighter", "fighting-style"], "archery"]],
    paladin: [[["class", "paladin", "fighting-style"], "defense"]],
    ranger: [
      [["class", "ranger", "fighting-style"], "archery"],
      ...(
        [
          ["hunters-prey", "colossus-slayer"],
          ["defensive-tactics", "steel-will"],
          ["multiattack", "volley"],
          ["superior-hunters-defense", "stand-against-the-tide"],
        ] as const
      ).map(([key, option]): [string[], string] => [["class", "ranger", "levels", "level-3", "ranger-archetype", "hunter", key], option]),
    ],
    sorcerer: [[["class", "sorcerer", "metamagic"], "extended-spell"]],
    warlock: [
      [["class", "warlock", "eldritch-invocations"], "beast-speech"],
      [["class", "warlock", "levels", "level-3", "pact-boon"], "pact-of-the-tome"],
    ],
  };
  const plain = (name: string) => name.replace("’", "'");
  /** For each class: the features of the sheet of level 20 with the SRD subclass, and the level of each feature name of the SRD text. */
  const classes = new Map<
    string,
    { features: { name: string; level: number | null; pick: boolean; srdName: string }[]; srdLevels: Map<string, number | undefined> }
  >();

  beforeAll(async () => {
    await loadEngine();
    const e = engine();
    for (const key of SRD_CLASS_KEYS) {
      const srd = (await loadSrdClass(key))!;
      const choice = subclassChoice(key, { homebrew: undefined })!;
      let entity = addFirstClass(e, newCharacter(e), key);
      for (let level = 2; level <= 20; level++) entity = e.addLevel(entity, key) as StrictEntity;
      entity = e.select(entity, ["class", key, "levels", `level-${choice.level}`, choice.key], srd.subclasses[0].key) as StrictEntity;
      for (const [path, option] of PICKS[key] ?? []) entity = e.select(entity, path, option) as StrictEntity;
      const evaluation = e.evaluate(entity);
      const srdLevels = new Map([...srd.features, ...srd.subclasses[0].features].map((f) => [plain(f.name), f.level]));
      const features = Object.values(toSheet(evaluation.built, entity, undefined, evaluation.selections).features)
        .flat()
        .filter((f) => f.source.kind === "class")
        .map(({ name, level, group }) => ({
          name,
          level,
          pick: group !== undefined,
          // A pick has the level of its selection: the SRD text has the selection, not the option.
          srdName: group ? plain(group.name) : (ENGINE_NAMES[name] ?? (srdLevels.has(name) ? name : name.split(":")[0])),
        }));
      classes.set(key, { features, srdLevels });
    }
    // 12 characters of level 20: about 2 s alone.
  }, 60_000);

  test.each(SRD_CLASS_KEYS)("%s", (key) => {
    const { features, srdLevels } = classes.get(key)!;
    expect(features.length).toBeGreaterThan(0);
    const wrong = features.filter(({ level, srdName }) => level === null || srdLevels.get(srdName) !== level);
    expect(wrong.map(({ name, level, srdName }) => `${name}: ${level}, SRD ${srdName}: ${srdLevels.get(srdName)}`)).toEqual([]);
    // Each pick of the test gives a feature of a pick group.
    expect(features.filter((f) => f.pick).length).toBeGreaterThanOrEqual((PICKS[key] ?? []).length);
  });
});
