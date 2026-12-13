// The SRD resources agree with the engine and with the SRD (ORC-468, docs/design/features-and-traits.md, "The SRD
// resources"). The test builds each SRD class at each level from 1 to 20, as srd-classes.test.ts does, and gives the
// sheet of each build to characterResources. It fails when a record names a feature that the engine does not give at
// a level of the SRD, and when a count, a die or a fact differs from the SRD values of the tables below.
import { beforeAll, describe, expect, test } from "vitest";
import { loadSrdClass, SRD_CLASS_KEYS } from "../compendium/srd-text.ts";
import { subclassChoice } from "../engine/class-detail.ts";
import { engine, loadEngine, type StrictEntity } from "../engine/engine.ts";
import { addFirstClass, newCharacter } from "../engine/new-character.ts";
import { type Sheet, type SheetFeature, toSheet } from "../engine/sheet.ts";
import { characterResources } from "./resources.ts";
import { SRD_RESOURCES } from "./srd-resources.ts";

/** A value for each level from 1 to 20, separated by spaces: "-" for no resource, "U" for Unlimited. */
const byLevel = (row: string) => row.split(" ").map((v) => (v === "-" ? undefined : v === "U" ? "unlimited" : /^\d+$/.test(v) ? Number(v) : v));
const LEVEL = byLevel(Array.from({ length: 20 }, (_, i) => i + 1).join(" "));
const from = (level: number, row: (string | number | undefined)[]) => row.map((v, i) => (i + 1 < level ? undefined : v));

/** The SRD values of each resource by level. An amount of `undefined` is a level that has no resource. */
interface Expected {
  amount: (string | number | undefined)[];
  die?: (string | number | undefined)[];
  facts?: Record<string, (string | number | undefined)[]>;
  /** The rests at each level, for example "long" or "long short". */
  rest: (string | number | undefined)[];
}
const SRD: Record<string, Expected> = {
  "resource/barbarian/rage": {
    amount: byLevel("2 2 3 3 3 4 4 4 4 4 4 5 5 5 5 5 6 6 6 U"),
    facts: { "Rage damage": byLevel("+2 +2 +2 +2 +2 +2 +2 +2 +3 +3 +3 +3 +3 +3 +3 +4 +4 +4 +4 +4") },
    rest: byLevel(Array(20).fill("long").join(" ")),
  },
  // The amount is the Charisma modifier, 1 at the minimum: the test checks it with the modifier of the sheet.
  "resource/bard/bardic-inspiration": {
    amount: byLevel(Array(20).fill("cha").join(" ")),
    die: byLevel("6 6 6 6 8 8 8 8 8 10 10 10 10 10 12 12 12 12 12 12"),
    rest: byLevel(`long long long long ${Array(16).fill("long+short").join(" ")}`),
  },
  "resource/cleric/channel-divinity": { amount: byLevel("- 1 1 1 1 2 2 2 2 2 2 2 2 2 2 2 2 3 3 3"), rest: from(2, byLevel(Array(20).fill("short").join(" "))) },
  "resource/paladin/channel-divinity": { amount: from(3, byLevel(Array(20).fill("1").join(" "))), rest: from(3, byLevel(Array(20).fill("short").join(" "))) },
  "resource/druid/wild-shape": {
    amount: byLevel("- 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 U"),
    facts: {
      "Max CR": byLevel("- 1/4 1/4 1/2 1/2 1/2 1/2 1 1 1 1 1 1 1 1 1 1 1 1 1"),
      Limit: byLevel(`- fly+swim fly+swim ${Array(4).fill("fly").join(" ")} ${Array(13).fill("none").join(" ")}`),
      Duration: from(
        2,
        LEVEL.map((level) => `${Math.floor(Number(level) / 2)}h`),
      ),
    },
    rest: from(2, byLevel(Array(20).fill("short").join(" "))),
  },
  "resource/monk/ki": { amount: from(2, LEVEL), rest: from(2, byLevel(Array(20).fill("short").join(" "))) },
  "resource/sorcerer/sorcery-points": { amount: from(2, LEVEL), rest: from(2, byLevel(`${Array(19).fill("long").join(" ")} long+short4`)) },
};

/** The SRD level of each feature that a record names: the replaced feature, each option and each feature with a slot cost. */
const SRD_LEVELS: Record<string, Record<string, number>> = {
  barbarian: { Rage: 1, Frenzy: 3, "Mindless Rage": 6, "Relentless Rage": 11, "Persistent Rage": 15 },
  bard: { "Bardic Inspiration": 1, "Cutting Words": 3, "Font of Inspiration": 5, "Peerless Skill": 14, "Superior Inspiration": 20 },
  cleric: { "Channel Divinity": 2, "Channel Divinity: Turn Undead": 2, "Channel Divinity: Preserve Life": 2, "Destroy Undead": 5 },
  paladin: { "Divine Smite": 2, "Channel Divinity": 3, "Channel Divinity: Sacred Weapon": 3, "Channel Divinity: Turn the Unholy": 3 },
  druid: { "Wild Shape": 2, "Beast Spells": 18, Archdruid: 20 },
  monk: {
    Ki: 2,
    "Flurry of Blows": 2,
    "Patient Defense": 2,
    "Step of the Wind": 2,
    "Deflect Missiles": 3,
    "Stunning Strike": 5,
    "Diamond Soul": 14,
    "Quivering Palm": 17,
    "Empty Body: Invisibility": 18,
    "Empty Body: Astral Projection": 18,
    "Perfect Self": 20,
  },
  ranger: { "Primeval Awareness": 3 },
  sorcerer: { "Sorcery Points": 2, "Flexible Casting": 2, "Elemental Affinity": 6, "Draconic Presence": 18 },
};

/** The Metamagic picks of the sorcerer of the test, by the level of their selection. */
const METAMAGIC_PICKS: Record<number, string[]> = { 3: ["twinned-spell", "heightened-spell"], 10: ["quickened-spell"], 17: ["careful-spell"] };
const METAMAGIC = [
  "careful-spell",
  "distant-spell",
  "empowered-spell",
  "extended-spell",
  "heightened-spell",
  "quickened-spell",
  "subtle-spell",
  "twinned-spell",
];

/** The sheet of each class at each level, 1 to 20, with the SRD subclass from the level of its choice. */
const sheets = new Map<string, Sheet[]>();

const sheetOf = (entity: StrictEntity) => {
  const { built, selections } = engine().evaluate(entity);
  return toSheet(built, entity, undefined, selections);
};

beforeAll(async () => {
  await loadEngine();
  const e = engine();
  for (const key of SRD_CLASS_KEYS) {
    const subclass = (await loadSrdClass(key))!.subclasses[0].key;
    const choice = subclassChoice(key, { homebrew: undefined })!;
    let entity = addFirstClass(e, newCharacter(e), key);
    const levels: Sheet[] = [];
    for (let level = 1; level <= 20; level++) {
      if (level > 1) entity = e.addLevel(entity, key) as StrictEntity;
      if (level === choice.level) entity = e.select(entity, ["class", key, "levels", `level-${level}`, choice.key], subclass) as StrictEntity;
      if (key === "sorcerer") for (const pick of METAMAGIC_PICKS[level] ?? []) entity = e.select(entity, ["class", key, "metamagic"], pick) as StrictEntity;
      levels.push(sheetOf(entity));
    }
    sheets.set(key, levels);
  }
  // 240 builds with a sheet each: about 12 s alone, and more when other test files run at the same time.
}, 60_000);

const allOf = (features: Sheet["features"]) => Object.values(features).flat();
/** A fact value of the data in the short form of the tables above. */
const short = (value: string) =>
  ({ "No flying or swimming speed": "fly+swim", "No flying speed": "fly", None: "none" })[value] ?? value.replace(/ hours?$/, "h");
const restOf = (rest: { rest: string; amount: "all" | number }[]) => rest.map((r) => (r.amount === "all" ? r.rest : `${r.rest}${r.amount}`)).join("+");

test("each record has the SRD values of the test, and its level is the SRD level of the feature that it replaces", () => {
  expect(SRD_RESOURCES.resources.map((r) => `resource/${r.class}/${r.key}`).sort()).toEqual(Object.keys(SRD).sort());
  for (const record of SRD_RESOURCES.resources) expect(record.level, record.key).toBe(SRD_LEVELS[record.class][record.replaces.name]);
});

describe("each SRD class at each level: the resources, their counts, dice and facts, and their options", () => {
  test.each(SRD_CLASS_KEYS)("%s", (key) => {
    const records = SRD_RESOURCES.resources.filter((r) => r.class === key);
    const named = SRD_LEVELS[key] ?? {};
    sheets.get(key)!.forEach((sheet, i) => {
      const level = i + 1;
      const at = `${key} level ${level}`;
      const features = allOf(sheet.features);
      // The engine gives each feature that a record names from its SRD level, and not before.
      for (const [name, start] of Object.entries(named))
        expect(
          features.some((f) => f.name === name && f.source.kind === "class"),
          `${at}: ${name}`,
        ).toBe(level >= start);
      const { resources, features: out } = characterResources(sheet);
      const cha = sheet.abilities.find((a) => a.ability === "cha")!.modifier;
      for (const record of records) {
        const id = `resource/${key}/${record.key}`;
        const expected = SRD[id];
        const resource = resources.find((r) => r.id === id);
        const amount = expected.amount[i] === "cha" ? Math.max(1, cha) : expected.amount[i];
        expect(resource?.count.amount, `${at}: ${id}`).toBe(amount);
        if (!resource) continue;
        expect(resource.die, `${at}: die`).toBe(expected.die?.[i]);
        expect(Object.fromEntries(resource.facts.map((f) => [f.label, short(f.value)])), `${at}: facts`).toEqual(
          Object.fromEntries(Object.entries(expected.facts ?? {}).flatMap(([label, row]) => (row[i] === undefined ? [] : [[label, String(row[i])]]))),
        );
        expect(restOf(resource.rest), `${at}: rest`).toBe(expected.rest[i]);
        // The options are the named features of the record that the character has at the level, with the cost of the record.
        const fixed = record.options.flatMap((o) => ("feature" in o ? [o] : []));
        const optionNames = fixed.filter((o) => level >= named[o.feature.name]).map((o) => o.feature.name);
        const picks = out.traits.concat(out.actions, out.bonusActions, out.reactions).filter((f) => f.group?.id === id && !optionNames.includes(f.name));
        expect([...resource.options].sort(), `${at}: options`).toEqual(
          [...optionNames, ...picks.map((f) => f.name)].map((name) => `class/${key}/${name}`).sort(),
        );
        for (const option of fixed.filter((o) => optionNames.includes(o.feature.name))) {
          const feature = allOf(out).find((f) => f.name === option.feature.name)!;
          expect(feature.group, `${at}: ${option.feature.name}`).toEqual({ kind: "resource", id, key: record.key, name: record.replaces.name });
          expect(feature.cost, `${at}: ${option.feature.name}`).toEqual(option.cost);
        }
        expect(resource.replaces).toBe(`class/${key}/${record.replaces.name}`);
      }
    });
  });
});

test("the Metamagic picks are options of Sorcery Points with their costs, and have no pick group", () => {
  const sheet = sheets.get("sorcerer")![16];
  const { resources, features } = characterResources(sheet);
  const sorceryPoints = resources.find((r) => r.id === "resource/sorcerer/sorcery-points")!;
  const picks = allOf(features).filter((f) => ["Twinned Spell", "Heightened Spell", "Quickened Spell", "Careful Spell"].includes(f.name));
  expect(picks.map((f) => [f.name, f.group?.id, f.cost])).toEqual(
    expect.arrayContaining([
      ["Twinned Spell", sorceryPoints.id, { kind: "chosen" }],
      ["Heightened Spell", sorceryPoints.id, { kind: "fixed", amount: 3 }],
      ["Quickened Spell", sorceryPoints.id, { kind: "fixed", amount: 2 }],
      ["Careful Spell", sorceryPoints.id, { kind: "fixed", amount: 1 }],
    ]),
  );
  expect(picks).toHaveLength(4);
  expect(sorceryPoints.options).toEqual(expect.arrayContaining(picks.map((f) => f.id)));
  // Before the change, each pick was in the pick group of Metamagic.
  expect(allOf(sheet.features).filter((f) => f.group?.id === "pick/sorcerer/metamagic")).toHaveLength(4);
});

test("each Metamagic pick of the record is a pick of the engine with that name", () => {
  const e = engine();
  const names = [METAMAGIC.slice(0, 4), METAMAGIC.slice(4)].flatMap((picks) => {
    let entity = addFirstClass(e, newCharacter(e), "sorcerer");
    for (let level = 2; level <= 20; level++) entity = e.addLevel(entity, "sorcerer") as StrictEntity;
    for (const pick of picks) entity = e.select(entity, ["class", "sorcerer", "metamagic"], pick) as StrictEntity;
    return allOf(sheetOf(entity).features).flatMap((f: SheetFeature) => (f.group?.id === "pick/sorcerer/metamagic" ? [f.name] : []));
  });
  const metamagic = SRD_RESOURCES.resources.flatMap((r) => r.options).find((o) => "selection" in o && o.selection === "metamagic");
  expect(names.sort()).toEqual(Object.keys(metamagic && "costs" in metamagic ? metamagic.costs : {}).sort());
});

test("a feature with a slot cost has the cost and no group", () => {
  for (const [key, name, level] of [
    ["paladin", "Divine Smite", 2],
    ["ranger", "Primeval Awareness", 3],
  ] as const) {
    const feature = allOf(characterResources(sheets.get(key)![level - 1]).features).find((f) => f.name === name);
    expect(feature?.cost, name).toEqual({ kind: "slot" });
    expect(feature?.group, name).toBeUndefined();
  }
});

test("a cleric 6 and paladin 4 has one Channel Divinity count with the larger amount, and two groups with their own options", () => {
  const e = engine();
  const q = (key: string) => `~:orcpub.dnd.e5.character/${key}`;
  const scores = Object.fromEntries(["str", "dex", "con", "int", "wis", "cha"].map((a) => [q(a), 15]));
  let entity = e.setField(e.emptyCharacter(), ["ability-scores", "standard-scores"], scores) as StrictEntity;
  entity = e.setClass(entity, 0, "cleric") as StrictEntity;
  for (let n = 2; n <= 6; n++) entity = e.addLevel(entity, "cleric") as StrictEntity;
  entity = e.addClass(entity, "paladin") as StrictEntity;
  for (let n = 2; n <= 4; n++) entity = e.addLevel(entity, "paladin") as StrictEntity;
  for (const [key, subclass] of [
    ["cleric", "life-domain"],
    ["paladin", "oath-of-devotion"],
  ]) {
    const choice = subclassChoice(key, { homebrew: undefined })!;
    entity = e.select(entity, ["class", key, "levels", `level-${choice.level}`, choice.key], subclass) as StrictEntity;
  }
  const { resources, counts } = characterResources(sheetOf(entity));
  expect(counts).toEqual([
    {
      id: "shared/channel-divinity",
      amount: 2,
      shared: "channel-divinity",
      resources: ["resource/cleric/channel-divinity", "resource/paladin/channel-divinity"],
    },
  ]);
  expect(resources.map((r) => [r.group.id, r.count.id, r.options])).toEqual([
    [
      "resource/cleric/channel-divinity",
      "shared/channel-divinity",
      ["class/cleric/Channel Divinity: Turn Undead", "class/cleric/Channel Divinity: Preserve Life", "class/cleric/Destroy Undead"],
    ],
    [
      "resource/paladin/channel-divinity",
      "shared/channel-divinity",
      ["class/paladin/Channel Divinity: Sacred Weapon", "class/paladin/Channel Divinity: Turn the Unholy"],
    ],
  ]);
});
