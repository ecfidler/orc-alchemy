import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { beforeAll, expect, test } from "vitest";
import { withAcPick } from "../components/test-sheet.ts";
import type { PlayedEntity } from "./character-2014.ts";
import { type Entity2014, engine2014, loadEngine2014 } from "./engine-2014.ts";
import type { AcPick } from "./play.ts";
import { type Ability, type Sheet, sheetOf } from "./sheet.ts";
import { ALL_15, buildCharacter, fromStrict, strictCharacter, strictEntity, withItem, withOldValues } from "./test-characters.ts";
import { withPlay } from "./test-play.ts";

beforeAll(() => loadEngine2014());

const charactersDir = join(import.meta.dirname, "../../../../fixtures/characters");
const readFixture = (file: string) => JSON.parse(readFileSync(join(charactersDir, file), "utf8"));
type AbilityKey = `orcpub.dnd.e5.character/${Ability}`;
/** What the old engine builds from the character: the oracle of the numbers. */
interface OldBuilt {
  "character-name": string;
  "max-hit-points": number;
  "proficiency-bonus": number;
  initiative: number;
  "passive-perception": number;
  abilities: Record<AbilityKey, number>;
  "ability-bonuses": Record<AbilityKey, number>;
  "save-bonuses": Record<AbilityKey, number>;
  "saving-throws": AbilityKey[];
  "skill-bonuses": Record<string, number>;
  "armor-class-with-armor": { armor: string | null; shield: string | null; ac: number }[];
  "spell-slots": Record<string, number>;
  "spells-known": Record<string, { __entries: [[ability: string, key: string], unknown][] }>;
  "spell-modifiers": Record<string, { "spell-save-dc": number; "spell-attack-modifier": number }>;
  "prepare-spell-count": Record<string, number>;
  "prepares-spells": unknown;
}
const builtOf = (name: string): OldBuilt => readFixture(`${name}.expected.json`);

const srdGolden = readdirSync(charactersDir)
  .filter((file) => file.endsWith(".meta.json"))
  .map((file) => file.slice(0, -".meta.json".length))
  .filter((name) => readFixture(`${name}.meta.json`).orcbrew.length === 0);

test("a Champion at level 5 has a critical hit on 19, and a level 1 fighter on 20 only (ORC-593)", () => {
  expect(sheetOf(strictCharacter("fighter-5")).criticalHitMinimum).toBe(19);
  expect(sheetOf(strictCharacter("fighter-1")).criticalHitMinimum).toBe(20);
});

test.each(srdGolden)("sheetOf(%s) maps without throwing", (name) => {
  const sheet = sheetOf(strictCharacter(name));
  expect(sheet.abilities).toHaveLength(6);
  expect(sheet.skills).toHaveLength(18);
});

test("fighter-20", () => {
  const built = builtOf("fighter-20");
  const sheet = sheetOf(strictCharacter("fighter-20"));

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
    { key: "handaxe", name: "Handaxe", ...hit, offHandDamageModifier: 0, damage: { dice: "1d6+5", type: "Slashing" }, offHandDamage: "1d6" },
    { key: "longsword", name: "Longsword", ...hit, offHandDamageModifier: null, damage: { dice: "1d8+5", type: "Slashing" }, versatileDamage: "1d10+5" },
    {
      key: "longsword-1",
      name: "Longsword +1",
      ...hit,
      attackBonus: 12,
      damageModifier: 6,
      offHandDamageModifier: null,
      damage: { dice: "1d8+6", type: "Slashing" },
      versatileDamage: "1d10+6",
    },
  ]);
  expect(sheet.numberOfAttacks).toBe(4);
  expect(sheet.criticalHitMinimum).toBe(18);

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
  const sheet = sheetOf(strictCharacter("wizard-20"));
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
  const casters = sheetOf(strictCharacter("wizard-1")).spellcasting!.casters;
  expect(casters.find((c) => c.name === "High Elf")).toMatchObject({ ability: "int", prepares: false, canPrepare: null });
});

test("barbarian-5 speed depends on armor", () => {
  expect(sheetOf(strictCharacter("barbarian-5")).speeds).toEqual([
    { feet: 40, label: "unarmored" },
    { feet: 30, label: "Chain mail armor" },
    { feet: 40, label: "Hide armor" },
  ]);
});

test("fighter-1 armor class and hit points", () => {
  const sheet = sheetOf(strictCharacter("fighter-1"));
  expect(sheet.armorClass).toBe(19);
  expect(sheet.maxHitPoints).toBe(12);
});

test("the play state: the hit points show at most the maximum, with the temporary hit points and the death saves (ORC-119, ORC-314)", () => {
  const empty = sheetOf(strictCharacter("fighter-1"));
  expect([empty.currentHitPoints, empty.tempHitPoints, empty.deathSaves]).toEqual([null, 0, { successes: 0, failures: 0 }]);
  const hurt = sheetOf(withPlay(strictCharacter("fighter-1"), { currentHp: 5, tempHp: 4, deathSaves: { successes: 1, failures: 2 } }));
  expect([hurt.currentHitPoints, hurt.tempHitPoints, hurt.deathSaves]).toEqual([5, 4, { successes: 1, failures: 2 }]);
  // A stored value above the maximum of 12, for example after a level goes, shows as full hit points. The record keeps it.
  expect(sheetOf(withPlay(strictCharacter("fighter-1"), { currentHp: 30 })).currentHitPoints).toBeNull();
});

test("inspiration shows only for a stored true (ORC-324)", () => {
  const shown = (value: unknown) => sheetOf(fromStrict(withOldValues(strictEntity("fighter-1"), { "orc-alchemy.play/inspiration": value }))).inspiration;
  expect([sheetOf(strictCharacter("fighter-1")).inspiration, shown(true), shown(false), shown("true")]).toEqual([false, true, false, false]);
});

test("with no worn pair stored, a stored AC pick is the worn pair; a pair that is not in the table is ignored (ORC-325, ORC-557)", () => {
  const withPick = (pick: AcPick) => sheetOf(withAcPick(strictCharacter("fighter-20"), pick));
  const marks = (sheet: Sheet) => sheet.armorClassOptions.flatMap((o, i) => (o.worn || o.shown ? [[i, o.worn, o.shown]] : []));
  const picked = withPick({ armor: "chain-mail", shield: null });
  expect([picked.armorClass, marks(picked)]).toEqual([16, [[1, true, true]]]);
  const unarmored = withPick({ armor: null, shield: null });
  expect(unarmored.armorClass).toBe(13);
  expect(marks(unarmored)).toEqual([[unarmored.armorClassOptions.findIndex((o) => o.armor === null && o.shield === null), true, true]]);
  // A pair that is not in the table: the best pair shows, as with no pick, and no row is worn.
  for (const pick of [
    { armor: "leather", shield: null },
    { armor: "plate", shield: "buckler" },
  ]) {
    const ignored = withPick(pick);
    expect([ignored.armorClass, marks(ignored)], JSON.stringify(pick)).toEqual([20, [[2, false, true]]]);
  }
});

test("resistances and immunities become display strings", () => {
  expect(sheetOf(strictCharacter("fighter-5")).resistances).toEqual(["Poison"]);
  expect(sheetOf(strictCharacter("wizard-1")).immunities).toEqual(["Magical Sleep"]);
});

test("with nothing worn or wielded, AC is the best combination; armor or a shield set to none counts as none, as in the old app", () => {
  const worn = (armor: string | null | undefined, shield: string | null | undefined) => {
    const { entity, play } = withAcPick(strictCharacter("fighter-1"));
    return sheetOf({ entity: { ...entity, values: { ...entity.values, wornArmor: armor, wieldedShield: shield } }, play }).armorClass;
  };
  const option = (armor: string | null, shield: string | null) =>
    builtOf("fighter-1")["armor-class-with-armor"].find((o) => o.armor === armor && o.shield === shield)!.ac;
  expect(worn(undefined, undefined)).toBe(19);
  expect(worn(null, "shield")).toBe(option(null, "shield"));
  expect(worn("chain-mail", null)).toBe(option("chain-mail", null));
  expect(worn(null, null)).toBe(option(null, null));
});

// Prepared spells come from the entity (ORC-104).
/** The spells the sheet marks prepared, as "Class/spell-key", sorted. */
const markedPrepared = (sheet: Sheet) =>
  (sheet.spellcasting?.byLevel ?? []).flatMap(({ spells }) => spells.filter((s) => s.prepared).map((s) => `${s.source}/${s.key}`)).sort();
/** The character with its prepared spells replaced by these keys for one class. */
const preparing = ({ entity, play }: PlayedEntity, classKey: string, keys: string[]) => ({
  entity: engine2014().setValue(entity, "preparedSpells", { [classKey]: keys }),
  play,
});
const preparedOf = (entity: Entity2014) => Object.entries(entity.values?.preparedSpells ?? {});

test("the SRD golden characters with prepared spells are the wizards", () => {
  expect(srdGolden.filter((name) => preparedOf(strictCharacter(name).entity).length > 0)).toEqual(WIZARDS);
});

const WIZARDS = ["fighter-3-wizard-2", "wizard-1", "wizard-11", "wizard-20", "wizard-5"];
test.each(WIZARDS)("%s marks exactly the entity's prepared spells, and no cantrip", (name) => {
  const character = strictCharacter(name);
  const fromEntity = preparedOf(character.entity)
    .flatMap(([, keys]) => keys.map((key) => `Wizard/${key}`))
    .sort();
  const sheet = sheetOf(character);
  expect(fromEntity.length).toBeGreaterThan(0);
  expect(markedPrepared(sheet)).toEqual(fromEntity);
  expect(sheet.spellcasting!.byLevel[0]!.spells.some((s) => s.prepared)).toBe(false);
});

test("wizard-1 marks its four prepared spells, and none for an entity without prepared spells", () => {
  expect(markedPrepared(sheetOf(strictCharacter("wizard-1")))).toEqual(["Wizard/alarm", "Wizard/burning-hands", "Wizard/charm-person", "Wizard/color-spray"]);
  expect(markedPrepared(sheetOf(preparing(strictCharacter("wizard-1"), "wizard", [])))).toEqual([]);
});

test("a cantrip in the prepared spells is not marked", () => {
  const sheet = sheetOf(preparing(strictCharacter("wizard-1"), "wizard", ["acid-splash", "alarm"]));
  expect(markedPrepared(sheet)).toEqual(["Wizard/alarm"]);
});

test("a class that does not prepare never marks a spell", () => {
  const built = builtOf("warlock-10-drow");
  expect(built["prepares-spells"]).toBeNull();
  const keys = Object.values(built["spells-known"]).flatMap((level) => level.__entries.map(([[, key]]) => key));
  expect(markedPrepared(sheetOf(preparing(strictCharacter("warlock-10-drow"), "warlock", keys)))).toEqual([]);
});

test("the cast note of a spell with a rule of its own: a ritual only, at will, and once for each rest (ORC-280)", () => {
  const spells = sheetOf(strictCharacter("warlock-10-drow")).spellcasting!.byLevel.flatMap((level) => level.spells);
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
  const warlock = strictCharacter("warlock-20");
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
  const druid = strictCharacter("monk-20");
  const sheet = sheetOf(druid);
  expect(sheet.conditionImmunities).toContain("Poisoned");
  const notes = Object.fromEntries(sheet.conditionMenu.map((entry) => [entry.condition, entry.note]));
  expect([notes.poisoned, notes.charmed]).toEqual(["immune", ""]);
});

test("a weapon with no dice, the Net, has only its damage modifier", () => {
  const [net] = sheetOf(withItem(strictCharacter("fighter-1"), "weapons", "net", true)).weaponAttacks.filter((w) => w.key === "net");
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
  const armed = withItem(strictCharacter("fighter-1"), "magic-weapons", "frost-fang", true, content);
  expect(sheetOf(armed, content).weaponAttacks.find((w) => w.key === "frost-fang")).toMatchObject({
    name: "Frost Fang",
    damage: { dice: expect.stringMatching(/^1d8/), type: "Cold" },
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
  const content = { homebrew };
  expect(sheetOf(buildCharacter([], [[["race"], "tidefolk"]], ALL_15, content), content).languages).toEqual(["The Old Tongue"]);
});
