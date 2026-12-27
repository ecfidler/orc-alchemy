// Tests of the features of a 2014 character on the sheet (sheet-features-2014.ts): their id, Feature source, level, type,
// pick group and uses, their sections, the special attacks, and the features that the sheet leaves out (ORC-466, ORC-543,
// docs/design/features-and-traits.md, "The feature on the sheet").
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { beforeAll, describe, expect, test } from "vitest";
import { loadSrdClass, SRD_CLASS_KEYS } from "../compendium/srd-text.ts";
import { subclassChoice } from "./class-detail.ts";
import { characterContent, saveCopy } from "./custom.ts";
import { srdRaceRecord } from "./custom-race.ts";
import { engine, loadEngine, type StrictEntity } from "./engine.ts";
import { type SheetFeature, sheetOf } from "./sheet.ts";
import { FEATURE_SECTIONS } from "./sheet-features.ts";
import { RACE_TYPE, withHillDwarf, wizard1 } from "./test-races.ts";

const fixtures = join(import.meta.dirname, "../../../../fixtures");
const strictOf = (name: string): StrictEntity => JSON.parse(readFileSync(join(fixtures, `characters/${name}.strict.json`), "utf8"));

beforeAll(() => loadEngine());

type WithFeatures = { features: Record<string, SheetFeature[]> };
const allOf = (sheet: WithFeatures) => Object.values(sheet.features).flat();
const byNameOf = (sheet: WithFeatures) => new Map(allOf(sheet).map((f) => [f.name, f]));
const namesOf = (features: readonly { name: string }[]) => features.map((f) => f.name);
/** The id, the source, the level, the type and the group of a feature. */
const identityOf = ({ id, source, level, type, group }: SheetFeature) => ({ id, source, level, type, ...(group ? { group } : {}) });

const SCORES = Object.fromEntries(["str", "dex", "con", "int", "wis", "cha"].map((a) => [`~:orcpub.dnd.e5.character/${a}`, 15]));

/** A character of these classes and levels, with 15 in each ability so that each multiclass is allowed, and these picks. */
function build(classes: [key: string, level: number][], picks: [path: string[], key: string][] = []): StrictEntity {
  const e = engine();
  let entity = e.setField(e.emptyCharacter(), ["ability-scores", "standard-scores"], SCORES) as StrictEntity;
  classes.forEach(([key, level], i) => {
    // An empty character has the class barbarian.
    if (i > 0) entity = e.addClass(entity, key) as StrictEntity;
    else if (key !== "barbarian") entity = e.setClass(entity, 0, key) as StrictEntity;
    for (let n = 2; n <= level; n++) entity = e.addLevel(entity, key) as StrictEntity;
  });
  for (const [path, key] of picks) entity = e.select(entity, path, key) as StrictEntity;
  return entity;
}

test("a feature of each source has the id, the source, the level and the type of the engine", () => {
  // A half-elf acolyte, a School of Evocation wizard.
  const features = byNameOf(sheetOf(strictOf("fighter-3-wizard-2")));
  const of = (name: string) => identityOf(features.get(name)!);
  expect(of("Second Wind")).toEqual({ id: "class/fighter/second-wind", source: { kind: "class", key: "fighter" }, level: 1, type: "bonus action" });
  expect(of("Sculpt Spells")).toEqual({
    id: "subclass/wizard/school-of-evocation/sculpt-spells",
    source: { kind: "class", key: "wizard", subclass: "school-of-evocation" },
    level: 2,
    type: "none",
  });
  expect(of("Defense")).toEqual({
    id: "class/fighter/defense",
    source: { kind: "class", key: "fighter" },
    level: 1,
    type: "none",
    group: { kind: "pick", id: "pick/fighter/fighting-style", key: "fighting-style", name: "Fighting Style" },
  });
  expect(of("Fey Ancestry")).toEqual({ id: "race/half-elf/fey-ancestry", source: { kind: "race" }, level: null, type: "none" });
  expect(of("Shelter of the Faithful")).toEqual({
    id: "background/acolyte/shelter-of-the-faithful",
    source: { kind: "background" },
    level: null,
    type: "none",
  });
  const fighter20 = byNameOf(sheetOf(strictOf("fighter-20")));
  expect(identityOf(fighter20.get("Grappler: Pin")!)).toEqual({
    id: "feat/grappler/pin",
    source: { kind: "feat", key: "grappler" },
    level: null,
    type: "action",
  });
});

test("the picks of a selection have one group, with the level of their choice", () => {
  const warlock = byNameOf(sheetOf(strictOf("warlock-10-drow")));
  expect(identityOf(warlock.get("Agonizing Blast")!)).toEqual({
    id: "class/warlock/invocation/agonizing-blast",
    source: { kind: "class", key: "warlock" },
    level: 2,
    type: "none",
    group: { kind: "pick", id: "pick/warlock/eldritch-invocations", key: "eldritch-invocations", name: "Eldritch Invocations" },
  });
  expect(identityOf(warlock.get("Pact of the Tome")!)).toMatchObject({ level: 3, group: { id: "pick/warlock/pact-boon", name: "Pact Boon" } });

  // The picks of a subclass, each at the level of its own feature.
  const hunter = ["class", "ranger", "levels", "level-3", "ranger-archetype", "hunter"];
  const ranger = byNameOf(
    sheetOf(
      build(
        [["ranger", 15]],
        [
          [hunter.slice(0, -1), "hunter"],
          [[...hunter, "hunters-prey"], "colossus-slayer"],
          [[...hunter, "defensive-tactics"], "steel-will"],
          [[...hunter, "multiattack"], "volley"],
          [[...hunter, "superior-hunters-defense"], "stand-against-the-tide"],
        ],
      ),
    ),
  );
  const levelAndGroup = (name: string) => [ranger.get(name)?.level, ranger.get(name)?.group?.id];
  expect(levelAndGroup("Colossus Slayer")).toEqual([3, "pick/ranger/hunters-prey"]);
  expect(levelAndGroup("Steel Will")).toEqual([7, "pick/ranger/defensive-tactics"]);
  expect(levelAndGroup("Volley")).toEqual([11, "pick/ranger/multiattack"]);
  expect(levelAndGroup("Stand Against the Tide")).toEqual([15, "pick/ranger/superior-hunters-defense"]);
});

test("both Fighting Styles of a Champion of level 10 are in one group, at the level of the first", () => {
  const style = ["class", "fighter", "fighting-style"];
  const champion = build(
    [["fighter", 10]],
    [
      [["class", "fighter", "levels", "level-3", "martial-archetype"], "champion"],
      [style, "defense"],
      [style, "archery"],
    ],
  );
  const picks = allOf(sheetOf(champion)).filter((f) => f.group);
  expect(picks.map((f) => [f.name, f.level, f.group?.id])).toEqual([
    ["Archery", 1, "pick/fighter/fighting-style"],
    ["Defense", 1, "pick/fighter/fighting-style"],
  ]);
});

test("a feature with uses has their count and when they come back", () => {
  const usesOf = (name: string, feature: string) => byNameOf(sheetOf(strictOf(name))).get(feature)!.uses;
  expect(usesOf("fighter-5", "Second Wind")).toEqual({ amount: 1, recharge: "Short rest", units: "short-rest", name: "Second Wind", spent: 0 });
  expect(usesOf("fighter-11", "Relentless Endurance")).toMatchObject({ amount: 1, recharge: "Long rest" });
  expect(usesOf("fighter-3-wizard-2", "Defense")).toBeUndefined();
});

test("a Dragonborn has the Breath Weapon action with 1 use, and the Breath Weapon attack with no use", () => {
  const e = engine();
  const entity = e.select(e.select(strictOf("fighter-1"), ["race"], "dragonborn"), ["race", "dragonborn", "draconic-ancestry"], "red") as StrictEntity;
  const sheet = sheetOf(entity);
  expect(sheet.features.actions.map((f) => [f.id, f.source, f.uses?.amount, f.uses?.recharge])).toEqual([
    ["race/dragonborn/breath-weapon", { kind: "race" }, 1, "Short rest"],
  ]);
  expect(sheet.specialAttacks).toEqual([
    {
      id: "attack/dragonborn/breath-weapon",
      source: { kind: "race" },
      level: null,
      type: "none",
      name: "Breath Weapon",
      text: "Fire, 15 ft. cone, 2d6 fire damage, DC11 dex save.",
    },
  ]);
});

test("scaled-uses: each typed homebrew feature is in the section of its type, once, with its resolved uses", () => {
  const name = "scaled-uses";
  const { data } = engine().parseOrcbrew(readFileSync(join(fixtures, `orcbrew/${name}.orcbrew`), "utf8"), { name });
  const sheet = sheetOf(strictOf("scaled-uses-fighter-6-barbarian-1"), { homebrew: data! });
  const sections = Object.fromEntries(FEATURE_SECTIONS.map((section) => [section, namesOf(sheet.features[section])]));
  expect(sections.actions).toEqual(["Action Surge", "Crashing Wave", "Stormcaller", "Undertow"]);
  expect(sections.bonusActions).toEqual(expect.arrayContaining(["Ebb and Flow", "Rolling Gait", "Second Wind", "Tide Step"]));
  expect(sections.reactions).toEqual(["Brine Ward"]);
  expect(sections.traits).toEqual(expect.arrayContaining(["Deep Lungs", "Riptide", "Salt Sense", "Sea Legs", "Steady Footing"]));
  const all = byNameOf(sheet);
  expect(all.size).toBe(allOf(sheet).length);
  const uses = (feature: string) => all.get(feature)!.uses && [all.get(feature)!.uses!.amount, all.get(feature)!.uses!.recharge];
  // CHA 10 gives 0, which the minimum of 1 replaces. INT 8 gives -1 with no minimum: no uses.
  expect(uses("Brine Ward")).toEqual([1, "Long rest"]);
  expect(uses("Undertow")).toBeUndefined();
  expect(uses("Crashing Wave")).toEqual([30, "Long rest"]);
  expect(uses("Deep Lungs")).toEqual([15, "Dawn"]);
  expect(uses("Tide Step")).toEqual([2, "Short rest"]);
  expect(all.get("Rolling Gait")).toMatchObject({ source: { kind: "feat", key: "sea-legs" }, type: "bonus action" });
});

test("a feature of a magic item has the kind Item, and no count where the item has none", () => {
  const entries = (list: string, key: string) =>
    allOf(sheetOf(engine().addInventoryItem(strictOf("fighter-1"), list, key) as StrictEntity))
      .filter((f) => f.source.kind === "item")
      .map((f) => [f.name, f.source, f.level, f.uses]);
  const jug = { kind: "item", key: "other-magic-items/alchemy-jug" };
  expect(entries("other-magic-items", "alchemy-jug")).toEqual([
    ["Alchemy Jug: Create Liquid", jug, null, undefined],
    ["Alchemy Jug: Pour Liquid", jug, null, undefined],
  ]);
  expect(entries("other-magic-items", "boots-of-speed")).toEqual([
    ["Boots of Speed", { kind: "item", key: "other-magic-items/boots-of-speed" }, null, undefined],
  ]);
});

test("a feature of a custom race from the Customize dialog keeps the kind Race", async () => {
  const record = (await srdRaceRecord("dwarf"))!;
  const { entity, custom } = saveCopy(
    withHillDwarf(wizard1()),
    undefined,
    { homebrew: undefined },
    { contentType: RACE_TYPE, path: ["race", "dwarf"], item: { ...record, "~:name": "Dwarf (Custom)" } },
  );
  const stonecunning = byNameOf(sheetOf(entity, characterContent({ homebrew: undefined }, custom))).get("Stonecunning")!;
  expect(identityOf(stonecunning)).toMatchObject({ source: { kind: "race" }, level: null, type: "none" });
});

test("multiclass: the Evasion of a rogue and of a monk have different ids", () => {
  const entity = build([
    ["rogue", 7],
    ["monk", 7],
  ]);
  const evasions = allOf(sheetOf(entity)).filter((f) => f.name === "Evasion");
  expect(evasions.map(({ id, level }) => [id, level])).toEqual([
    ["class/rogue/evasion", 7],
    ["class/monk/evasion", 7],
  ]);
});

describe("each SRD class at level 20, with its SRD subclass", () => {
  /** The features that only announce a choice or a rule that the sheet shows elsewhere. */
  const LEFT_OUT = [
    "Ability Score Improvement",
    "Additional Fighting Style",
    "Expertise",
    "Spellcasting",
    "Pact Magic",
    "Primal Path",
    "Bard College",
    "Divine Domain",
    "Druid Circle",
    "Martial Archetype",
    "Monastic Tradition",
    "Sacred Oath",
    "Ranger Archetype",
    "Roguish Archetype",
    "Sorcerous Origin",
    "Otherworldly Patron",
    "Arcane Tradition",
  ];
  /** Picks of the selections of the classes, whose own heading is then left out too. */
  const PICKS: Record<string, [string[], string][]> = {
    fighter: [[["class", "fighter", "fighting-style"], "archery"]],
    paladin: [[["class", "paladin", "fighting-style"], "defense"]],
    ranger: [[["class", "ranger", "fighting-style"], "archery"]],
    sorcerer: [[["class", "sorcerer", "metamagic"], "extended-spell"]],
    warlock: [
      [["class", "warlock", "eldritch-invocations"], "beast-speech"],
      [["class", "warlock", "levels", "level-3", "pact-boon"], "pact-of-the-tome"],
    ],
  };
  const plain = (name: string) => name.replaceAll("\u2019", "'").toLowerCase();

  test.each(SRD_CLASS_KEYS)("%s: the sheet has no announcement, and each other feature has the level of the SRD text", async (key) => {
    const srd = (await loadSrdClass(key))!;
    const choice = subclassChoice(key, { homebrew: undefined })!;
    const subclass: [string[], string] = [["class", key, "levels", `level-${choice.level}`, choice.key], srd.subclasses[0].key];
    const features = allOf(sheetOf(build([[key, 20]], [subclass, ...(PICKS[key] ?? [])]))).filter((f) => f.source.kind === "class");
    expect(features.length).toBeGreaterThan(0);
    expect(namesOf(features).filter((name) => LEFT_OUT.includes(name))).toEqual([]);
    const groups = new Set(features.flatMap((f) => (f.group ? [f.group.name] : [])));
    expect(groups.size).toBe((PICKS[key] ?? []).length);
    expect(namesOf(features).filter((name) => groups.has(name))).toEqual([]);

    // The SRD text has the selection of a pick, not the pick, and a part of a feature under the feature.
    const srdLevels = new Map([...srd.features, ...srd.subclasses[0].features].map((f) => [plain(f.name), f.level]));
    const wrong = features.flatMap(({ name, level, group }) => {
      const expected = srdLevels.get(plain(group?.name ?? name)) ?? srdLevels.get(plain(name.split(":")[0]));
      return level !== null && (expected === undefined || expected === level) ? [] : [`${name}: ${level}, SRD ${expected}`];
    });
    expect(wrong).toEqual([]);
  });
});
