// Tests of the feature helpers of the sheet; the features of a sheet: their uses, their sections and the special
// attacks (moved from sheet.test.ts); and the id, the Feature source, the level, the type and the pick group of each
// feature (ORC-466, docs/design/features-and-traits.md, "The feature on the sheet").
import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { Amount, Built2014 } from "@pubdoor/dmv";
import { beforeAll, expect, test } from "vitest";
import { characterContent, saveCopy } from "./custom.ts";
import { srdRaceRecord } from "./custom-race.ts";
import { engine, loadEngine, type StrictEntity } from "./engine.ts";
import { setCarried } from "./equipment.ts";
import type { SheetFeatureType } from "./feature-identity.ts";
import { type SheetFeature, toSheet } from "./sheet.ts";
import { sectionOf, usesDisplay } from "./sheet-features.ts";
import { UNNAMED_FEATURE } from "./sheet-text.ts";
import { RACE_TYPE, withHillDwarf, wizard1 } from "./test-races.ts";

// expected.json is evaluate(strict).built, so the toSheet tests of a fixture need no engine.
const charactersDir = join(import.meta.dirname, "../../../../fixtures/characters");
const readFixture = (file: string) => JSON.parse(readFileSync(join(charactersDir, file), "utf8"));
const builtOf = (name: string): Built2014 => readFixture(`${name}.expected.json`);
const strictOf = (name: string): StrictEntity => readFixture(`${name}.strict.json`);

beforeAll(() => loadEngine());

/** The id, the source, the level and the type of a feature with the source "other": a feature with no option path. */
const other = (name: string, type: SheetFeatureType) => ({ id: `other/${name}`, source: { kind: "other" }, level: null, type });

const allOf = (sheet: { features: Record<string, SheetFeature[]> }) => Object.values(sheet.features).flat();
/** The features of a sheet by name. */
const byNameOf = (sheet: { features: Record<string, SheetFeature[]> }) => new Map(allOf(sheet).map((f) => [f.name, f]));

const q = (key: string) => `~:orcpub.dnd.e5.character/${key}`;
const SCORES = Object.fromEntries(["str", "dex", "con", "int", "wis", "cha"].map((a) => [q(a), 15]));

/** A character of these classes and levels, with 15 in each ability so that each multiclass is allowed, and these picks. */
function build(classes: [key: string, level: number][], picks: [path: string[], key: string][] = []): StrictEntity {
  const e = engine();
  let entity = e.setField(e.emptyCharacter(), ["ability-scores", "standard-scores"], SCORES) as StrictEntity;
  classes.forEach(([key, level], i) => {
    entity = (i === 0 ? e.setClass(entity, 0, key) : e.addClass(entity, key)) as StrictEntity;
    for (let n = 2; n <= level; n++) entity = e.addLevel(entity, key) as StrictEntity;
  });
  for (const [path, key] of picks) entity = e.select(entity, path, key) as StrictEntity;
  return entity;
}

/** The sheet of an entity, with the selections of its evaluation. */
function sheetOf(entity: StrictEntity, custom?: object) {
  const { built, selections } = engine().evaluate(entity, custom ? characterContent({ homebrew: undefined }, custom) : undefined);
  return toSheet(built, entity, undefined, selections);
}

// ORC-203 (homebrew-forms.md, "On the sheet"): the engine puts every homebrew feature in traits, with its type.
test("a feature's type gives its section; no type, other, or an unknown type is a trait", () => {
  expect(sectionOf("action")).toBe("actions");
  expect(sectionOf("b-action")).toBe("bonusActions");
  expect(sectionOf("reaction")).toBe("reactions");
  expect(sectionOf("orcpub.dnd.e5/b-action")).toBe("bonusActions");
  expect(sectionOf("other")).toBe("traits");
  expect(sectionOf(undefined)).toBe("traits");
  expect(sectionOf(null)).toBe("traits");
  expect(sectionOf("legendary")).toBe("traits");
});

test("uses show as circles up to 8, a pool above 8, and plain text for none or 0 or fewer", () => {
  expect(usesDisplay(undefined)).toEqual({ kind: "plain" });
  expect(usesDisplay(null)).toEqual({ kind: "plain" });
  expect(usesDisplay({ amount: 0 })).toEqual({ kind: "plain" });
  expect(usesDisplay({ amount: -1 })).toEqual({ kind: "plain" });
  // A unit with no amount is 1 use.
  expect(usesDisplay({})).toEqual({ kind: "circles", count: 1 });
  expect(usesDisplay({ amount: null })).toEqual({ kind: "circles", count: 1 });
  expect(usesDisplay({ amount: 8 })).toEqual({ kind: "circles", count: 8 });
  expect(usesDisplay({ amount: 9 })).toEqual({ kind: "pool", max: 9 });
  expect(usesDisplay({ amount: 20 })).toEqual({ kind: "pool", max: 20 });
  // A turn has no circles, also with more than 8 uses (ORC-316).
  expect(usesDisplay({ amount: 1, units: "orcpub.dnd.e5.units/turn" })).toEqual({ kind: "turn" });
  expect(usesDisplay({ amount: 12, units: "~:orcpub.dnd.e5.units/turn" })).toEqual({ kind: "turn" });
  expect(usesDisplay({ amount: 0, units: "orcpub.dnd.e5.units/turn" })).toEqual({ kind: "plain" });
});

test("special attacks read like the old display's attack-description", () => {
  const built: Built2014 = {
    ...builtOf("fighter-1"),
    attacks: [
      {
        name: "Breath Weapon",
        "attack-type": "area",
        "area-type": "cone",
        length: 15,
        "damage-type": "fire",
        "damage-die": 6,
        "damage-die-count": 2,
        save: "orcpub.dnd.e5.character/dex",
        "save-dc": 13,
      } as NonNullable<Built2014["attacks"]>[number],
    ],
  };
  // An attack has no option path in engine 0.6.0: its source is "other", and its type is "none".
  expect(toSheet(built, {}).specialAttacks).toEqual([
    { ...other("Breath Weapon", "none"), name: "Breath Weapon", text: "15 ft. cone, 2d6 fire damage, DC13 dex save." },
  ]);
});

test("a special attack without damage dice or type prints only what it has", () => {
  const built: Built2014 = {
    ...builtOf("fighter-1"),
    attacks: [{ name: "Frightful Glare", summary: "frighten a creature", save: "orcpub.dnd.e5.character/wis", "save-dc": 12 }],
  };
  expect(toSheet(built, {}).specialAttacks[0].text).toBe("Frighten a creature, melee, DC12 wis save.");
});

test("a limited-use feature has its uses and when they come back", () => {
  const usesOf = (name: string, feature: string) => {
    const { features } = toSheet(builtOf(name), {});
    return [...features.actions, ...features.bonusActions, ...features.reactions, ...features.traits].find((f) => f.name === feature)!.uses;
  };
  expect(usesOf("barbarian-5", "Rage")).toEqual({ amount: 3, recharge: "Long rest", units: "orcpub.dnd.e5.units/long-rest", name: "Rage", spent: 0 });
  expect(usesOf("fighter-5", "Second Wind")).toEqual({ amount: 1, recharge: "Short rest", units: "orcpub.dnd.e5.units/rest", name: "Second Wind", spent: 0 });
  // The unit day is "Dawn"; the unit stays day (ORC-316).
  expect(usesOf("wizard-1", "Arcane Recovery")).toEqual({ amount: 1, recharge: "Dawn", units: "orcpub.dnd.e5.units/day", name: "Arcane Recovery", spent: 0 });
  expect(usesOf("fighter-5", "Dueling Fighting Style")).toBeUndefined();
  const relentless = usesOf("fighter-11", "Relentless Endurance"); // Engine 0.6.0 (ORC-307): the half-orc has 1 use.
  expect(relentless).toEqual({ amount: 1, recharge: "Long rest", units: "orcpub.dnd.e5.units/long-rest", name: "Relentless Endurance", spent: 0 });
});

// Engine 0.6.0 (ORC-307) added the action; the special attack stays.
test("a Dragonborn has the Breath Weapon action with 1 use, and the Breath Weapon attack with no use", () => {
  const e = engine();
  const entity = e.select(e.select(strictOf("fighter-1"), ["race"], "dragonborn"), ["race", "dragonborn", "draconic-ancestry"], "red") as StrictEntity;
  const sheet = toSheet(e.evaluate(entity).built as Built2014, entity);
  const actions = sheet.features.actions.filter((f) => f.name === "Breath Weapon");
  expect(actions.map((f) => f.uses)).toEqual([{ amount: 1, recharge: "Short rest", units: "orcpub.dnd.e5.units/rest", name: "Breath Weapon", spent: 0 }]);
  // The new action has the kind Race (features-and-traits.md, "The Feature source").
  expect(actions.map(({ id, source, level, type }) => ({ id, source, level, type }))).toEqual([
    { id: "race/Breath Weapon", source: { kind: "race" }, level: null, type: "action" },
  ]);
  expect(sheet.specialAttacks.filter((f) => f.name === "Breath Weapon")).toEqual([
    { ...other("Breath Weapon", "none"), name: "Breath Weapon", text: expect.stringContaining("fire damage, DC") },
  ]);
});

// ORC-177: engine 0.3.1 gave the Hunter's Evasion feature no name, and homebrew can leave one out.
test("a feature or special attack with no name gets a fallback name", () => {
  const built: Built2014 = {
    ...builtOf("fighter-1"),
    traits: [
      { name: "Darkvision", summary: "see in the dark" },
      { page: 93, summary: "you take no damage on a successful DEX save" } as NonNullable<Built2014["traits"]>[number],
    ],
    attacks: [{ summary: "a gust of wind" } as NonNullable<Built2014["attacks"]>[number]],
  };
  const sheet = toSheet(built, {});
  expect(sheet.features.traits.map((t) => t.name)).toEqual(["Darkvision", UNNAMED_FEATURE]);
  expect(sheet.features.traits[1]!.text).toBe("You take no damage on a successful DEX save.");
  expect(sheet.specialAttacks.map((a) => a.name)).toEqual([UNNAMED_FEATURE]);
});

test("toSheet: a feature with 0 uses or fewer is plain, and a unit with no amount is 1 use", () => {
  const built: Built2014 = {
    ...builtOf("fighter-1"),
    traits: [
      { name: "None Left", description: "zero", type: "action", frequency: { amount: 0, units: "orcpub.dnd.e5.units/long-rest" } },
      { name: "Below Zero", description: "negative", frequency: { amount: -2, units: "orcpub.dnd.e5.units/long-rest" } },
      { name: "Once", description: "no amount", type: "reaction", frequency: { units: "orcpub.dnd.e5.units/short-rest" } as Amount },
    ],
  };
  const { features } = toSheet(built, {});
  expect(features.actions.find((f) => f.name === "None Left")).toEqual({ ...other("None Left", "action"), name: "None Left", text: "Zero." });
  expect(features.traits.find((f) => f.name === "Below Zero")).toEqual({ ...other("Below Zero", "none"), name: "Below Zero", text: "Negative." });
  expect(features.reactions).toContainEqual({
    ...other("Once", "reaction"),
    name: "Once",
    text: "No amount.",
    uses: { amount: 1, recharge: "Short rest", units: "orcpub.dnd.e5.units/short-rest", name: "Once", spent: 0 },
  });
});

test("scaled-uses: each typed homebrew feature is in the section of its type, once, with its resolved uses", () => {
  const built = builtOf("scaled-uses-fighter-6-barbarian-1");
  const { features } = toSheet(built, {});
  const names = (list: { name: string }[]) => list.map((f) => f.name);
  // The engine's own actions keep their place; the typed pack features join them, sorted by name.
  expect(names(features.actions)).toEqual(["Action Surge", "Crashing Wave", "Stormcaller", "Undertow"]);
  expect(names(features.bonusActions)).toEqual(["Ebb and Flow", "Rage", "Rolling Gait", "Second Wind", "Tide Step"]);
  expect(names(features.reactions)).toEqual(["Brine Ward"]);
  expect(names(features.traits)).toEqual([
    "Deep Lungs",
    "Defense Fighting Style",
    "Riptide",
    "Salt Sense",
    "Sea Legs",
    "Shelter the Faithful",
    "Steady Footing",
  ]);
  // Each trait shows once, in one section.
  const all = [...features.actions, ...features.bonusActions, ...features.reactions, ...features.traits];
  expect(all).toHaveLength(built.traits.length + built.actions.length + built["bonus-actions"].length + (built.reactions ?? []).length);
  expect(new Set(names(all)).size).toBe(all.length);

  const uses = (name: string) => {
    const found = all.find((f) => f.name === name)!.uses;
    return found && { amount: found.amount, recharge: found.recharge };
  };
  // A scaled amount is a number already: CHA 10 gives 0, which the minimum of 1 replaces.
  expect(uses("Brine Ward")).toEqual({ amount: 1, recharge: "Long rest" });
  // INT 8 gives -1 with no minimum: no bubble.
  expect(uses("Undertow")).toBeUndefined();
  expect(uses("Crashing Wave")).toEqual({ amount: 30, recharge: "Long rest" });
  expect(uses("Deep Lungs")).toEqual({ amount: 15, recharge: "Dawn" });
  expect(uses("Tide Step")).toEqual({ amount: 2, recharge: "Short rest" });
  expect(uses("Sea Legs")).toBeUndefined();
  // The type is the section: a typed pack feature of a race and of a feat.
  expect([features.reactions[0].type, features.reactions[0].source]).toEqual(["reaction", { kind: "race" }]);
  expect(all.find((f) => f.name === "Rolling Gait")).toMatchObject({ id: "feat/sea-legs/Rolling Gait", type: "bonus action" });
});

// ORC-316 (sheet-interactivity.md, "Feature uses"): the tag of a turn, of the unit day, and of round, minute and hour.
test("a turn says how many and has no circles; day is Dawn; round, minute, hour and no unit keep their circles", () => {
  const unit = (name: string) => `orcpub.dnd.e5.units/${name}`;
  const built: Built2014 = {
    ...builtOf("fighter-1"),
    traits: [
      { name: "Strike", description: "once", frequency: { amount: 1, units: unit("turn") } },
      { name: "Flurry", description: "twice", frequency: { amount: 2, units: unit("turn") } },
      { name: "Glow", description: "dawn", frequency: { amount: 3, units: unit("day") } },
      { name: "Watch", description: "round", frequency: { amount: 2, units: unit("round") } },
      { name: "Gust", description: "hour", frequency: { amount: 1, units: unit("hour") } },
    ],
  };
  const uses = (name: string) => toSheet(built, {}).features.traits.find((f) => f.name === name)!.uses!;
  expect([uses("Strike").recharge, usesDisplay(uses("Strike")).kind]).toEqual(["Once per turn", "turn"]);
  expect([uses("Flurry").recharge, usesDisplay(uses("Flurry")).kind]).toEqual(["2 per turn", "turn"]);
  expect([uses("Glow").recharge, uses("Glow").units]).toEqual(["Dawn", unit("day")]);
  expect([uses("Watch").recharge, usesDisplay(uses("Watch")).kind]).toEqual(["Each round", "circles"]);
  expect([uses("Gust").recharge, usesDisplay(uses("Gust")).kind]).toEqual(["Each hour", "circles"]);
});

/** The id, the source, the level, the type and the group of a feature: the fields of ORC-466. */
const identityOf = ({ id, source, level, type, group }: SheetFeature) => ({ id, source, level, type, ...(group ? { group } : {}) });

test("a feature of each row of the path table has the id, the source, the level and the type of its path", () => {
  // fighter-3-wizard-2: a half-elf acolyte, a School of Evocation wizard.
  const fighterWizard = byNameOf(toSheet(builtOf("fighter-3-wizard-2"), {}));
  const of = (name: string) => identityOf(fighterWizard.get(name)!);
  expect(of("Second Wind")).toEqual({ id: "class/fighter/Second Wind", source: { kind: "class", key: "fighter" }, level: 1, type: "bonus action" });
  expect(of("Action Surge")).toEqual({ id: "class/fighter/Action Surge", source: { kind: "class", key: "fighter" }, level: 2, type: "action" });
  expect(of("Sculpt Spells")).toEqual({
    id: "class/wizard/Sculpt Spells",
    source: { kind: "class", key: "wizard", subclass: "school-of-evocation" },
    level: 2,
    type: "none",
  });
  // A pick on the class option: its level is in the SRD data. Without the selections, the name of the group comes from its key.
  expect(of("Defense Fighting Style")).toEqual({
    id: "class/fighter/Defense Fighting Style",
    source: { kind: "class", key: "fighter" },
    level: 1,
    type: "none",
    group: { kind: "pick", id: "pick/fighter/fighting-style", key: "fighting-style", name: "Fighting Style" },
  });
  expect(of("Fey Ancestry")).toEqual({ id: "race/Fey Ancestry", source: { kind: "race" }, level: null, type: "none" });
  expect(of("Shelter the Faithful")).toEqual({ id: "background/Shelter the Faithful", source: { kind: "background" }, level: null, type: "none" });

  // warlock-10-drow: a subrace feature, a feat, the picks of a selection on the class option and below a level. The
  // selections of the evaluation name the groups. (Here the evaluation of the strict file has no subrace, background
  // or feat feature, but the fixture has them; the selections of the warlock are the same.)
  const { selections } = engine().evaluate(strictOf("warlock-10-drow"));
  const warlock = byNameOf(toSheet(builtOf("warlock-10-drow"), {}, undefined, selections));
  const ofWarlock = (name: string) => identityOf(warlock.get(name)!);
  expect(ofWarlock("Sunlight Sensitivity")).toEqual({ id: "race/Sunlight Sensitivity", source: { kind: "race" }, level: null, type: "none" });
  expect(ofWarlock("Keen Mind")).toEqual({ id: "feat/keen-mind/Keen Mind", source: { kind: "feat", key: "keen-mind" }, level: null, type: "none" });
  expect(ofWarlock("Eldritch Invocation: Agonizing Blast")).toEqual({
    id: "class/warlock/Eldritch Invocation: Agonizing Blast",
    source: { kind: "class", key: "warlock" },
    level: 2,
    type: "none",
    group: { kind: "pick", id: "pick/warlock/eldritch-invocations", key: "eldritch-invocations", name: "Eldritch Invocations" },
  });
  expect(ofWarlock("Pact Boon: Pact of the Tome")).toMatchObject({ level: 3, group: { id: "pick/warlock/pact-boon", name: "Pact Boon" } });
  // Each pick of one selection is in the same group.
  const invocations = [...warlock.values()].filter((f) => f.name.startsWith("Eldritch Invocation:"));
  expect(invocations.length).toBeGreaterThan(1);
  expect(new Set(invocations.map((f) => f.group?.id))).toEqual(new Set(["pick/warlock/eldritch-invocations"]));
});

test("a pick below a subclass has the level of its selection in the SRD data, and the group of its selection", () => {
  const hunter = ["class", "ranger", "levels", "level-3", "ranger-archetype", "hunter"];
  const sheet = byNameOf(
    sheetOf(
      build(
        [["ranger", 15]],
        [
          [["class", "ranger", "levels", "level-3", "ranger-archetype"], "hunter"],
          [[...hunter, "hunters-prey"], "colossus-slayer"],
          [[...hunter, "defensive-tactics"], "steel-will"],
          [[...hunter, "multiattack"], "volley"],
          [[...hunter, "superior-hunters-defense"], "stand-against-the-tide"],
        ],
      ),
    ),
  );
  const levelAndGroup = (name: string) => [sheet.get(name)?.level, sheet.get(name)?.group?.id];
  expect(levelAndGroup("Colossus Slayer")).toEqual([3, "pick/ranger/hunters-prey"]);
  expect(levelAndGroup("Steel Will")).toEqual([7, "pick/ranger/defensive-tactics"]);
  expect(levelAndGroup("Volley")).toEqual([11, "pick/ranger/multiattack"]);
  expect(levelAndGroup("Stand Against the Tide")).toEqual([15, "pick/ranger/superior-hunters-defense"]);
  expect(sheet.get("Volley")?.source).toEqual({ kind: "class", key: "ranger", subclass: "hunter" });
});

test("a feature of a magic item has the kind Item and the id other/<name>", () => {
  const entity = engine().addInventoryItem(strictOf("fighter-1"), "other-magic-items", "alchemy-jug") as StrictEntity;
  const jug = allOf(sheetOf(entity)).filter((f) => f.name.startsWith("Alchemy Jug"));
  const source = { kind: "item", key: "other-magic-items/alchemy-jug" };
  expect(jug.map(identityOf)).toEqual([
    { id: "other/Alchemy Jug: Create Liquid", source, level: null, type: "action" },
    { id: "other/Alchemy Jug: Pour Liquid", source, level: null, type: "action" },
  ]);
});

// ORC-562 (inventory.md "The entries of an item"): the engine count of these two is not a count of the item.
test("the entries of the Staff of the Magi and of the Boots of Speed have no count", () => {
  for (const [list, key] of [
    ["magic-weapons", "staff-of-the-magi"],
    ["other-magic-items", "boots-of-speed"],
  ]) {
    const e = engine();
    const entity = setCarried(e, e.addInventoryItem(strictOf("fighter-1"), list, key) as StrictEntity, list, key, true);
    const entries = allOf(sheetOf(entity)).filter((f) => f.source.kind === "item");
    expect(entries.map((f) => [f.source, f.uses])).toEqual([[{ kind: "item", key: `${list}/${key}` }, undefined]]);
    expect(entries[0]?.text).not.toBe("");
  }
});

// ORC-552 (inventory.md "The item data"): the Driftglobe is outside SRD 5.1 and has no record in srd51.json, thus its
// engine entry stays.
test("the Daylight entry of a Driftglobe keeps its count of 1 at dawn", () => {
  const entity = engine().addInventoryItem(strictOf("fighter-1"), "other-magic-items", "driftglobe") as StrictEntity;
  const daylight = allOf(sheetOf(entity)).filter((f) => f.name === "Driftglobe Emanation (daylight)");
  expect(daylight).toHaveLength(1);
  expect(daylight[0]?.uses).toMatchObject({ amount: 1, recharge: "Dawn" });
});

test("a feature of a custom race from the Customize dialog has the id race/<name>, with no key", async () => {
  const record = (await srdRaceRecord("dwarf"))!;
  const base = withHillDwarf(wizard1());
  const { entity, custom } = saveCopy(
    base,
    undefined,
    { homebrew: undefined },
    { contentType: RACE_TYPE, path: ["race", "dwarf"], item: { ...record, "~:name": "Dwarf (Custom)" } },
  );
  const before = byNameOf(sheetOf(base)).get("Stonecunning")!;
  const after = byNameOf(sheetOf(entity, custom)).get("Stonecunning")!;
  // The copy has a new key, and the id does not change: the feature keeps its state.
  expect(identityOf(after)).toEqual({ id: "race/Stonecunning", source: { kind: "race" }, level: null, type: "none" });
  expect(after.id).toBe(before.id);
});

test("multiclass: the Channel Divinity of a cleric and of a paladin, and the Evasion of a rogue and of a monk, have different ids", () => {
  const clericPaladin = allOf(
    sheetOf(
      build([
        ["cleric", 2],
        ["paladin", 3],
      ]),
    ),
  );
  expect(clericPaladin.filter((f) => f.name === "Channel Divinity").map(({ id, level }) => [id, level])).toEqual([
    ["class/cleric/Channel Divinity", 2],
    ["class/paladin/Channel Divinity", 3],
  ]);
  const rogueMonk = allOf(
    sheetOf(
      build([
        ["rogue", 7],
        ["monk", 7],
      ]),
    ),
  );
  expect(rogueMonk.filter((f) => f.name === "Evasion").map(({ id, level }) => [id, level])).toEqual([
    ["class/rogue/Evasion", 7],
    ["class/monk/Evasion", 7],
  ]);
});

test("the Additional Fighting Style of a Champion of level 10 is in the same selection and the same group as the first", () => {
  const entity = build(
    [["fighter", 10]],
    [
      [["class", "fighter", "levels", "level-3", "martial-archetype"], "champion"],
      [["class", "fighter", "fighting-style"], "defense"],
      [["class", "fighter", "fighting-style"], "archery"],
    ],
  );
  // The selection of the Champion refers to the selection of the class: the picks of both are stored at one path.
  const champion = engine()
    .evaluate(entity)
    .selections.filter((s) => s.key === "fighting-style");
  expect(champion.map((s) => s.actualPath)).toEqual([
    ["class", "fighter", "fighting-style"],
    ["class", "fighter", "fighting-style"],
  ]);
  const styles = allOf(sheetOf(entity)).filter((f) => f.name.endsWith("Fighting Style"));
  expect(styles.map((f) => [f.name, f.level, f.group?.id])).toEqual([
    ["Archery Fighting Style", 1, "pick/fighter/fighting-style"],
    ["Defense Fighting Style", 1, "pick/fighter/fighting-style"],
  ]);
});
