import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import type { Built2014 } from "@pubdoor/dmv";
import { beforeAll, expect, test } from "vitest";
import { withAcPick } from "../components/test-sheet.ts";
import { engine, loadEngine } from "./engine.ts";
import { type Sheet, sheetOf } from "./sheet.ts";

beforeAll(() => loadEngine());

const charactersDir = join(import.meta.dirname, "../../../../fixtures/characters");
const readFixture = (file: string) => JSON.parse(readFileSync(join(charactersDir, file), "utf8"));
const strictOf = (name: string) => readFixture(`${name}.strict.json`);
/** What the old engine builds from the character: the oracle of the numbers. */
const builtOf = (name: string): Built2014 => readFixture(`${name}.expected.json`);

const VALUES = "~:orcpub.entity.strict/values";

const srdGolden = readdirSync(charactersDir)
  .filter((file) => file.endsWith(".meta.json"))
  .map((file) => file.slice(0, -".meta.json".length))
  .filter((name) => readFixture(`${name}.meta.json`).orcbrew.length === 0);

test.each(srdGolden)("sheetOf(%s) maps without throwing", (name) => {
  const sheet = sheetOf(strictOf(name));
  expect(sheet.abilities).toHaveLength(6);
  expect(sheet.skills).toHaveLength(18);
});

test("fighter-20", () => {
  const built = builtOf("fighter-20");
  const sheet = sheetOf(strictOf("fighter-20"));

  expect(sheet.name).toBe(built["character-name"]);
  expect(sheet.classes).toEqual([{ key: "fighter", name: "Fighter", level: 20, hitDie: 10, subclass: "Champion" }]);
  // Worn plate and a wielded shield.
  expect(sheet.armorClass).toBe(built["armor-class-with-armor"].find((o) => o.armor === "plate" && o.shield === "shield")!.ac);
  expect(sheet.armorClass).toBe(20);
  expect(sheet.armorClassOptions).toContainEqual({
    armor: { key: "chain-mail", name: "Chain mail" },
    shield: null,
    ac: 16,
    worn: false,
    shown: false,
  });
  expect(sheet.armorClassOptions.filter((o) => o.worn || o.shown)).toEqual([
    { armor: { key: "plate", name: "Plate" }, shield: { key: "shield", name: "Shield" }, ac: 20, worn: true, shown: true },
  ]);
  expect(sheet.maxHitPoints).toBe(built["max-hit-points"]);
  expect(sheet.proficiencyBonus).toBe(built["proficiency-bonus"]);
  expect(sheet.initiative).toBe(built.initiative);
  expect(sheet.passivePerception).toBe(built["passive-perception"]);
  expect(sheet.speeds).toEqual([{ feet: 30, label: null }]);

  expect(sheet.abilities.map((a) => a.ability)).toEqual(["str", "dex", "con", "int", "wis", "cha"]);
  for (const a of sheet.abilities) {
    const key = `orcpub.dnd.e5.character/${a.ability}` as const;
    expect(a).toEqual({
      ability: a.ability,
      score: built.abilities[key],
      modifier: built["ability-bonuses"][key],
      save: built["save-bonuses"][key],
      saveProficient: built["saving-throws"].includes(key),
    });
  }
  expect(sheet.abilities.filter((a) => a.saveProficient).map((a) => a.ability)).toEqual(["str", "con"]);

  const skill = (key: string) => sheet.skills.find((s) => s.key === key)!;
  expect(skill("athletics")).toEqual({
    key: "athletics",
    name: "Athletics",
    ability: "str",
    bonus: built["skill-bonuses"].athletics,
    proficient: true,
    expertise: false,
  });
  expect(skill("sleight-of-hand")).toMatchObject({ name: "Sleight of Hand", bonus: 6, proficient: false });
  expect(skill("religion")).toMatchObject({ proficient: true, bonus: 7 });
  expect(sheet.skills.map((s) => s.name)).toEqual([...sheet.skills.map((s) => s.name)].sort());

  const hit = { attackBonus: 11, damageModifier: 5, proficient: true };
  expect(sheet.weaponAttacks).toEqual([
    { key: "handaxe", name: "Handaxe", ...hit, offHandDamageModifier: 0, damage: "1d6+5 Slashing", offHandDamage: "1d6" },
    { key: "longsword", name: "Longsword", ...hit, offHandDamageModifier: null, damage: "1d8+5 Slashing", versatileDamage: "1d10+5" },
    {
      key: "longsword-1",
      name: "Longsword +1",
      ...hit,
      attackBonus: 12,
      damageModifier: 6,
      offHandDamageModifier: null,
      damage: "1d8+6 Slashing",
      versatileDamage: "1d10+6",
    },
  ]);
  expect(sheet.numberOfAttacks).toBe(4);

  expect(sheet.features.actions.map((f) => f.name)).toEqual(["Action Surge", "Grappler: Pin"]);
  expect(sheet.features.bonusActions.map((f) => f.name)).toEqual(["Second Wind"]);
  expect(sheet.features.reactions.map((f) => f.name)).toEqual(["Protection"]);

  expect(sheet.equipment.armor.map((i) => i.name)).toEqual(["Chain mail", "Plate", "Shield"]);
  expect(sheet.equipment.magicItems.map((i) => i.key)).toEqual(["amulet-of-health", "longsword-1"]);
  expect(sheet.equipment.magicItems.map((i) => i.name)).toEqual(["Amulet of Health", "Longsword +1"]);
  expect(sheet.equipment.treasure).toEqual([{ key: "gp", name: "Gold Pieces (GP)", quantity: 15, equipped: false }]);
  expect(sheet.languages).toEqual(["Common", "Draconic", "Elvish"]);
  expect(sheet.weaponProficiencies).toEqual(["Simple", "Martial"]);
  expect(sheet.spellcasting).toBeNull();
  expect(sheet.xp).toBe(355000);
  expect(sheet.details.personalityTraits).toEqual([]);
  expect(sheet.details.ideals).toBeNull();
});

test("wizard-20 spellcasting", () => {
  const built = builtOf("wizard-20");
  const sheet = sheetOf(strictOf("wizard-20"));
  const spellcasting = sheet.spellcasting!;

  expect(spellcasting.slots).toEqual(Object.entries(built["spell-slots"]).map(([level, count]) => ({ level: Number(level), count, spent: 0 })));
  expect(spellcasting.slots.map((s) => s.count)).toEqual([4, 3, 3, 3, 3, 2, 2, 1, 1]);
  expect(spellcasting.byLevel.map((l) => [l.level, l.spells.length])).toEqual(
    Object.entries(built["spells-known"]).map(([level, spells]) => [Number(level), spells.__entries.length]),
  );
  expect(spellcasting.byLevel[0]!.spells[0]).toEqual({
    key: "acid-splash",
    name: "Acid Splash",
    source: "Wizard",
    ability: "int",
    prepareKind: "cantrip",
    ways: [{ kind: "free", reason: "cantrip" }],
    prepared: false,
    castNote: null,
  });
  for (const { spells } of spellcasting.byLevel) {
    expect(spells.map((s) => s.key)).toEqual(spells.map((s) => s.key).sort());
  }
  expect(spellcasting.casters).toEqual([
    {
      name: "Wizard",
      ability: "int",
      saveDc: built["spell-modifiers"].Wizard!["spell-save-dc"],
      attackBonus: built["spell-modifiers"].Wizard!["spell-attack-modifier"],
      prepares: true,
      canPrepare: built["prepare-spell-count"].Wizard,
    },
  ]);
  expect(spellcasting.casters[0]).toMatchObject({ saveDc: 19, attackBonus: 11, canPrepare: 25 });
  expect(sheet.classes[0]!.name).toBe("Wizard");
});

test("wizard-1 knows spells through its race, which does not prepare", () => {
  const casters = sheetOf(strictOf("wizard-1")).spellcasting!.casters;
  expect(casters.find((c) => c.name === "High Elf")).toMatchObject({ ability: "int", prepares: false, canPrepare: null });
});

test("barbarian-5 speed depends on armor", () => {
  expect(sheetOf(strictOf("barbarian-5")).speeds).toEqual([
    { feet: 40, label: "unarmored" },
    { feet: 30, label: "Chain mail armor" },
    { feet: 40, label: "Hide armor" },
  ]);
});

test("fighter-1 armor class and hit points", () => {
  const sheet = sheetOf(strictOf("fighter-1"));
  expect(sheet.armorClass).toBe(19);
  expect(sheet.maxHitPoints).toBe(12);
});

/** The entity with these stored values set. */
const withValues = (entity: Record<string, object>, values: Record<string, unknown>) => ({ ...entity, [VALUES]: { ...entity[VALUES], ...values } });

test("the play state: the hit points show at most the maximum, with the temporary hit points and the death saves (ORC-119, ORC-314)", () => {
  const values = (play: Record<string, unknown>) => withValues(strictOf("fighter-1"), play);
  const empty = sheetOf(strictOf("fighter-1"));
  expect([empty.currentHitPoints, empty.tempHitPoints, empty.deathSaves]).toEqual([null, 0, { successes: 0, failures: 0 }]);
  const hurt = sheetOf(
    values({
      "~:orcpub.dnd.e5.character/current-hit-points": 5,
      "~:orc-alchemy.play/temp-hit-points": 4,
      "~:orc-alchemy.play/death-saves": { "~:successes": 1, "~:failures": 2 },
    }),
  );
  expect([hurt.currentHitPoints, hurt.tempHitPoints, hurt.deathSaves]).toEqual([5, 4, { successes: 1, failures: 2 }]);
  // A stored value above the maximum of 12, for example after a level goes, shows as full hit points. The record keeps it.
  expect(sheetOf(values({ "~:orcpub.dnd.e5.character/current-hit-points": 30 })).currentHitPoints).toBeNull();
});

test("inspiration shows only for a stored true (ORC-324)", () => {
  const values = (play: Record<string, unknown>) => withValues(strictOf("fighter-1"), play);
  const shown = (value: unknown) => sheetOf(values({ "~:orc-alchemy.play/inspiration": value })).inspiration;
  expect([sheetOf(strictOf("fighter-1")).inspiration, shown(true), shown(false), shown("true")]).toEqual([false, true, false, false]);
});

test("with no worn pair stored, a stored AC pick is the worn pair; a pair that is not in the table is ignored (ORC-325, ORC-557)", () => {
  const withPick = (pick: unknown) => sheetOf(withAcPick(strictOf("fighter-20"), pick));
  const marks = (sheet: Sheet) => sheet.armorClassOptions.flatMap((o, i) => (o.worn || o.shown ? [[i, o.worn, o.shown]] : []));
  const picked = withPick({ "~:armor": "~:chain-mail", "~:shield": null });
  expect([picked.armorClass, marks(picked)]).toEqual([16, [[1, true, true]]]);
  const unarmored = withPick({ "~:armor": null, "~:shield": null });
  expect(unarmored.armorClass).toBe(13);
  expect(marks(unarmored)).toEqual([[unarmored.armorClassOptions.findIndex((o) => o.armor === null && o.shield === null), true, true]]);
  // A pair that is not in the table: the best pair shows, as with no pick, and no row is worn.
  for (const pick of [{ "~:armor": "~:leather", "~:shield": null }, { "~:armor": "~:plate", "~:shield": "~:buckler" }, "~:plate"]) {
    const ignored = withPick(pick);
    expect([ignored.armorClass, marks(ignored)], JSON.stringify(pick)).toEqual([20, [[2, false, true]]]);
  }
});

test("resistances and immunities become display strings", () => {
  expect(sheetOf(strictOf("fighter-5")).resistances).toEqual(["Poison"]);
  expect(sheetOf(strictOf("wizard-1")).immunities).toEqual(["Magical Sleep"]);
});

test("with nothing worn or wielded, AC is the best combination; armor or a shield set to none counts as none, as in the old app", () => {
  const worn = (armor: string | null, shield: string | null) => {
    const stored = { "~:orcpub.dnd.e5.character/worn-armor": armor, "~:orcpub.dnd.e5.character/wielded-shield": shield };
    const set = Object.entries(stored).flatMap(([key, value]) => (value === null ? [] : [[key, `~:${value}`]]));
    return sheetOf(withValues(withAcPick(strictOf("fighter-1")) as Record<string, object>, Object.fromEntries(set))).armorClass;
  };
  const option = (armor: string | null, shield: string | null) =>
    builtOf("fighter-1")["armor-class-with-armor"].find((o) => o.armor === armor && o.shield === shield)!.ac;
  expect(worn(null, null)).toBe(19);
  expect(worn("none", "shield")).toBe(option(null, "shield"));
  expect(worn("chain-mail", "none")).toBe(option("chain-mail", null));
  expect(worn("none", "none")).toBe(option(null, null));
});

// Prepared spells come from the strict entity (ORC-104).
const BY_CLASS = "~:orcpub.dnd.e5.character/prepared-spells-by-class";
const CLASS_NAME = "~:orcpub.dnd.e5.character/class-name";
const SPELLS = "~:orcpub.dnd.e5.character/prepared-spells";
type PreparedEntry = { [CLASS_NAME]: string; [SPELLS]: { "~#set": string[] } };
/** The spells the sheet marks prepared, as "Class/spell-key", sorted. */
const markedPrepared = (sheet: Sheet) =>
  (sheet.spellcasting?.byLevel ?? []).flatMap(({ spells }) => spells.filter((s) => s.prepared).map((s) => `${s.source}/${s.key}`)).sort();
/** The entity with its prepared spells replaced by these keys for one class. */
const preparing = (entity: Record<string, object>, className: string, keys: string[]) => ({
  ...entity,
  [VALUES]: { ...entity[VALUES], [BY_CLASS]: [{ [CLASS_NAME]: className, [SPELLS]: { "~#set": keys.map((key) => `~:${key}`) } }] },
});

const withPrepared = srdGolden.filter((name) => BY_CLASS in strictOf(name)[VALUES]);

test("the SRD golden characters with prepared spells are the wizards", () => {
  expect(withPrepared).toEqual(["fighter-3-wizard-2", "wizard-1", "wizard-11", "wizard-20", "wizard-5"]);
});

test.each(withPrepared)("%s marks exactly the entity's prepared spells, and no cantrip", (name) => {
  const entity = strictOf(name);
  const fromEntity = (entity[VALUES][BY_CLASS] as PreparedEntry[])
    .flatMap((entry) => entry[SPELLS]["~#set"].map((key) => `${entry[CLASS_NAME]}/${key.slice(2)}`))
    .sort();
  const sheet = sheetOf(entity);
  expect(markedPrepared(sheet)).toEqual(fromEntity);
  expect(sheet.spellcasting!.byLevel[0]!.spells.some((s) => s.prepared)).toBe(false);
  // The entity as JSON text, which StrictEntity also allows, reads the same.
  expect(markedPrepared(sheetOf(JSON.stringify(entity)))).toEqual(fromEntity);
});

test("wizard-1 marks its four prepared spells, and none for an entity without prepared spells", () => {
  expect(markedPrepared(sheetOf(strictOf("wizard-1")))).toEqual(["Wizard/alarm", "Wizard/burning-hands", "Wizard/charm-person", "Wizard/color-spray"]);
  expect(markedPrepared(sheetOf(preparing(strictOf("wizard-1"), "Wizard", [])))).toEqual([]);
});

test("a cantrip in the prepared spells is not marked", () => {
  const sheet = sheetOf(preparing(strictOf("wizard-1"), "Wizard", ["acid-splash", "alarm"]));
  expect(markedPrepared(sheet)).toEqual(["Wizard/alarm"]);
});

test("a class that does not prepare never marks a spell", () => {
  const built = builtOf("warlock-10-drow");
  expect(built["prepares-spells"]).toBeNull();
  const keys = Object.values(built["spells-known"]).flatMap((level) => level.__entries.map(([[, key]]) => key));
  expect(markedPrepared(sheetOf(preparing(strictOf("warlock-10-drow"), "Warlock", keys)))).toEqual([]);
});

test("the cast note of a spell with a rule of its own: a ritual only, at will, and once for each rest (ORC-280)", () => {
  const spells = sheetOf(strictOf("warlock-10-drow")).spellcasting!.byLevel.flatMap((level) => level.spells);
  expect(Object.fromEntries(spells.filter((s) => s.castNote !== null).map((s) => [s.key, s.castNote]))).toEqual({
    "detect-poison-and-disease": "ritual only",
    "illusory-script": "ritual only",
    "speak-with-animals": "at will",
    slow: "once per long rest",
  });
  // Only Mire the Mind has a count, and a pact slot goes with it.
  expect(spells.flatMap((s) => (s.uses ? [[s.key, s.uses.name, s.uses.amount, s.ways.map((way) => way.kind === "uses" && way.pactSlotsLeft)]] : []))).toEqual([
    ["slow", "Mire the Mind", 1, [2]],
  ]);
});

test("each Mystic Arcanum has a count of its own on its spell", () => {
  const warlock = JSON.parse(readFileSync(join(import.meta.dirname, "../../e2e/warlock-20.strict.json"), "utf8"));
  const spells = sheetOf(warlock).spellcasting!.byLevel.flatMap((level) => level.spells);
  const arcana = spells.filter((s) => s.castNote === "uses Mystic Arcanum");
  expect(arcana.length).toBeGreaterThan(0);
  expect(new Set(arcana.map((s) => s.uses?.id)).size).toBe(arcana.length);
  for (const { uses, ways } of arcana) {
    expect(uses).toMatchObject({ amount: 1, spent: 0, recharge: "Long rest" });
    expect(ways).toMatchObject([{ kind: "uses", id: uses?.id, left: 1, pactSlotsLeft: null }]);
  }
});

// ORC-322 (sheet-interactivity.md, "Conditions and statuses"): an immune condition has the note "immune" in the menu.
test("the menu of the conditions has the note immune for the condition immunities of the character", () => {
  const druid = JSON.parse(readFileSync(join(import.meta.dirname, "../../e2e/monk-20.strict.json"), "utf8"));
  const sheet = sheetOf(druid);
  expect(sheet.conditionImmunities).toContain("Poisoned");
  const notes = Object.fromEntries(sheet.conditionMenu.map((entry) => [entry.condition, entry.note]));
  expect([notes.poisoned, notes.charmed]).toEqual(["immune", ""]);
});

test("a weapon with no dice, the Net, has only its damage modifier", () => {
  const e = engine();
  const [net] = sheetOf(e.addInventoryItem(strictOf("fighter-1"), "weapons", "net")).weaponAttacks.filter((w) => w.key === "net");
  expect(net).toMatchObject({ name: "Net" });
  expect(net?.damage).toBeUndefined();
});

test("a custom magic weapon has its own name, and the dice of its base weapon with its magical damage type", () => {
  const MI = "~:orcpub.dnd.e5.magic-items/";
  const frostFang = {
    [`${MI}name`]: "Frost Fang",
    [`${MI}type`]: "~:weapon",
    [`${MI}subtypes`]: ["~:longsword"],
    [`${MI}magical-damage-type`]: "~:cold",
  };
  const content = { homebrew: undefined, magicItems: [frostFang] };
  const entity = engine().addInventoryItem(strictOf("fighter-1"), "magic-weapons", "frost-fang");
  expect(sheetOf(entity, content).weaponAttacks.find((w) => w.key === "frost-fang")).toMatchObject({
    name: "Frost Fang",
    damage: expect.stringMatching(/^1d8.* Cold$/),
  });
});

test("the languages of a loaded pack give their names", () => {
  const D = "~:orcpub.dnd.e5/";
  const more = { "~:option-pack": "My Pack" };
  const homebrew = {
    "My Pack": {
      [`${D}languages`]: { "~:old-tongue": { "~:name": "The Old Tongue", "~:key": "~:old-tongue", ...more } },
      [`${D}races`]: {
        "~:tidefolk": { "~:name": "Tidefolk", "~:key": "~:tidefolk", "~:size": "Medium", "~:speed": 30, "~:languages": ["old-tongue"], ...more },
      },
    },
  };
  const e = engine();
  expect(sheetOf(e.select(e.emptyCharacter(), ["race"], "tidefolk", { homebrew }), { homebrew }).languages).toEqual(["The Old Tongue"]);
});
