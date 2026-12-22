import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import type { Built2014, TemplateSelection } from "@pubdoor/dmv";
import * as dmv from "@pubdoor/dmv";
import { expect, test } from "vitest";
import { conditionMenu } from "./conditions.ts";
import { toSheet } from "./sheet.ts";
import { loadSheetContent, weaponDamage } from "./sheet-content.ts";

// expected.json is evaluate(strict).built, so the toSheet tests need no engine.
const charactersDir = join(import.meta.dirname, "../../../../fixtures/characters");
const readFixture = (file: string) => JSON.parse(readFileSync(join(charactersDir, file), "utf8"));
const builtOf = (name: string): Built2014 => readFixture(`${name}.expected.json`);

const srdGolden = readdirSync(charactersDir)
  .filter((file) => file.endsWith(".meta.json"))
  .map((file) => file.slice(0, -".meta.json".length))
  .filter((name) => readFixture(`${name}.meta.json`).orcbrew.length === 0);

test.each(srdGolden)("toSheet(%s) maps without throwing", (name) => {
  const sheet = toSheet(builtOf(name), {});
  expect(sheet.abilities).toHaveLength(6);
  expect(sheet.skills).toHaveLength(18);
});

test("fighter-20", () => {
  const built = builtOf("fighter-20");
  const sheet = toSheet(built, strictOf("fighter-20"));

  expect(sheet.name).toBe(built["character-name"]);
  expect(sheet.classes).toEqual([{ key: "fighter", name: "Fighter", level: 20, hitDie: 10, subclass: "Champion" }]);
  // Worn plate and a wielded shield.
  expect(sheet.armorClass).toBe(built["armor-class-with-armor"].find((o) => o.armor === "plate" && o.shield === "shield")!.ac);
  expect(sheet.armorClass).toBe(20);
  expect(sheet.armorClassOptions).toContainEqual({
    armor: { key: "chain-mail", name: "Chain Mail" },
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

  expect(sheet.weaponAttacks).toEqual([
    { key: "handaxe", name: "Handaxe", attackBonus: 11, damageModifier: 5, offHandDamageModifier: 0, proficient: true },
    { key: "longsword", name: "Longsword", attackBonus: 11, damageModifier: 5, offHandDamageModifier: null, proficient: true },
    { key: "longsword-1", name: "Longsword 1", attackBonus: 12, damageModifier: 6, offHandDamageModifier: null, proficient: true },
  ]);
  expect(sheet.numberOfAttacks).toBe(4);

  expect(sheet.features.actions).toEqual([
    {
      id: "class/fighter/Action Surge",
      source: { kind: "class", key: "fighter" },
      level: 2,
      type: "action",
      name: "Action Surge",
      text: "Take an extra action.",
      uses: { amount: 2, recharge: "Short rest", units: "orcpub.dnd.e5.units/rest", name: "Action Surge", spent: 0 },
    },
    {
      id: "feat/grappler/Grappler",
      source: { kind: "feat", key: "grappler" },
      level: null,
      type: "action",
      name: "Grappler",
      text: "Restrain a creature you are grappling.",
    },
  ]);
  expect(sheet.features.bonusActions.map((f) => f.name)).toEqual(["Second Wind"]);
  expect(sheet.features.reactions.map((f) => f.name)).toEqual(["Protection Fighting Style"]);
  expect(sheet.features.traits.map((f) => f.name)).toEqual(built.traits.map((t) => t.name).sort((a, b) => a.toLowerCase().localeCompare(b.toLowerCase())));

  expect(sheet.equipment.armor.map((i) => i.name)).toEqual(["Chain Mail", "Plate", "Shield"]);
  expect(sheet.equipment.magicItems.map((i) => i.key)).toEqual(["amulet-of-health", "longsword-1"]);
  expect(sheet.equipment.treasure).toEqual([{ key: "gp", name: "Gp", quantity: 15, equipped: true }]);
  expect(sheet.languages).toEqual(["Common", "Draconic", "Elvish"]);
  expect(sheet.weaponProficiencies).toEqual(["Simple", "Martial"]);
  expect(sheet.spellcasting).toBeNull();
  expect(sheet.xp).toBe(355000);
  expect(sheet.details.personalityTraits).toEqual([]);
  expect(sheet.details.ideals).toBeNull();
});

test("wizard-20 spellcasting", () => {
  const built = builtOf("wizard-20");
  const sheet = toSheet(built, {});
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
    alwaysPrepared: false,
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
  const casters = toSheet(builtOf("wizard-1"), {}).spellcasting!.casters;
  expect(casters.find((c) => c.name === "High Elf")).toMatchObject({ ability: "int", prepares: false, canPrepare: null });
});

test("barbarian-5 speed depends on armor", () => {
  expect(toSheet(builtOf("barbarian-5"), {}).speeds).toEqual([
    { feet: 40, label: "unarmored" },
    { feet: 30, label: "Chain Mail armor" },
    { feet: 40, label: "Hide armor" },
  ]);
});

test("fighter-1 armor class and hit points", () => {
  const sheet = toSheet(builtOf("fighter-1"), {});
  expect(sheet.armorClass).toBe(19);
  expect(sheet.maxHitPoints).toBe(12);
});

test("the play state: the hit points show at most the maximum, with the temporary hit points and the death saves (ORC-119, ORC-314)", () => {
  const values = (play: Record<string, unknown>) => ({ "~:orcpub.entity.strict/values": play });
  const empty = toSheet(builtOf("fighter-1"), {});
  expect([empty.currentHitPoints, empty.tempHitPoints, empty.deathSaves]).toEqual([null, 0, { successes: 0, failures: 0 }]);
  const hurt = toSheet(
    builtOf("fighter-1"),
    values({
      "~:orcpub.dnd.e5.character/current-hit-points": 5,
      "~:orc-alchemy.play/temp-hit-points": 4,
      "~:orc-alchemy.play/death-saves": { "~:successes": 1, "~:failures": 2 },
    }),
  );
  expect([hurt.currentHitPoints, hurt.tempHitPoints, hurt.deathSaves]).toEqual([5, 4, { successes: 1, failures: 2 }]);
  // A stored value above the maximum of 12, for example after a level goes, shows as the maximum. The record keeps it.
  expect(toSheet(builtOf("fighter-1"), values({ "~:orcpub.dnd.e5.character/current-hit-points": 30 })).currentHitPoints).toBe(12);
});

test("inspiration shows only for a stored true (ORC-324)", () => {
  const values = (play: Record<string, unknown>) => ({ "~:orcpub.entity.strict/values": play });
  const shown = (value: unknown) => toSheet(builtOf("fighter-1"), values({ "~:orc-alchemy.play/inspiration": value })).inspiration;
  expect([toSheet(builtOf("fighter-1"), {}).inspiration, shown(true), shown(false), shown("true")]).toEqual([false, true, false, false]);
});

test("with no worn pair stored, a stored AC pick is the worn pair; a pair that is not in the table is ignored (ORC-325, ORC-557)", () => {
  const withPick = (pick: unknown) => toSheet(builtOf("fighter-20"), { "~:orcpub.entity.strict/values": { "~:orc-alchemy.play/ac-pick": pick } });
  const marks = (sheet: ReturnType<typeof toSheet>) => sheet.armorClassOptions.flatMap((o, i) => (o.worn || o.shown ? [[i, o.worn, o.shown]] : []));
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
  expect(toSheet(builtOf("fighter-5"), {}).resistances).toEqual(["Poison"]);
  expect(toSheet(builtOf("wizard-1"), {}).immunities).toEqual(["Magical Sleep"]);
});

test("with nothing worn or wielded, AC is the best combination, as in the old app", () => {
  const built = { ...builtOf("fighter-1"), "worn-armor": null, "wielded-shield": null };
  expect(toSheet(built, {}).armorClass).toBe(19);
});

test("armor or a shield set to none counts as none, as in the old app", () => {
  const built = builtOf("fighter-1");
  // The worn pair is the stored one: the strict entity holds worn-armor and wielded-shield as keywords.
  const stored = (key: string | null) => (key === null ? undefined : `~:${key}`);
  const ac = (worn: string | null, shield: string | null) =>
    toSheet(
      { ...built, "worn-armor": worn, "wielded-shield": shield },
      { "~:orcpub.entity.strict/values": { "~:orcpub.dnd.e5.character/worn-armor": stored(worn), "~:orcpub.dnd.e5.character/wielded-shield": stored(shield) } },
    ).armorClass;
  const option = (armor: string | null, shield: string | null) => built["armor-class-with-armor"].find((o) => o.armor === armor && o.shield === shield)!.ac;
  expect(ac("none", "shield")).toBe(option(null, "shield"));
  expect(ac("chain-mail", "none")).toBe(option("chain-mail", null));
  expect(ac("none", "none")).toBe(option(null, null));
  expect(ac("none", "none")).toBeLessThan(ac(null, null));
});

// Prepared spells come from the strict entity (ORC-104).
const VALUES = "~:orcpub.entity.strict/values";
const BY_CLASS = "~:orcpub.dnd.e5.character/prepared-spells-by-class";
const CLASS_NAME = "~:orcpub.dnd.e5.character/class-name";
const SPELLS = "~:orcpub.dnd.e5.character/prepared-spells";
type PreparedEntry = { [CLASS_NAME]: string; [SPELLS]: { "~#set": string[] } };
const strictOf = (name: string) => readFixture(`${name}.strict.json`);
/** The spells the sheet marks prepared, as "Class/spell-key", sorted. */
const markedPrepared = (sheet: ReturnType<typeof toSheet>) =>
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
  const sheet = toSheet(builtOf(name), entity);
  expect(markedPrepared(sheet)).toEqual(fromEntity);
  expect(sheet.spellcasting!.byLevel[0]!.spells.some((s) => s.prepared)).toBe(false);
  // The entity as JSON text, which StrictEntity also allows, reads the same.
  expect(markedPrepared(toSheet(builtOf(name), JSON.stringify(entity)))).toEqual(fromEntity);
});

test("wizard-1 marks its four prepared spells, and none for an entity without prepared spells", () => {
  expect(markedPrepared(toSheet(builtOf("wizard-1"), strictOf("wizard-1")))).toEqual([
    "Wizard/alarm",
    "Wizard/burning-hands",
    "Wizard/charm-person",
    "Wizard/color-spray",
  ]);
  expect(markedPrepared(toSheet(builtOf("wizard-1"), {}))).toEqual([]);
});

test("a cantrip in the prepared spells is not marked", () => {
  const sheet = toSheet(builtOf("wizard-1"), preparing(strictOf("wizard-1"), "Wizard", ["acid-splash", "alarm"]));
  expect(markedPrepared(sheet)).toEqual(["Wizard/alarm"]);
});

test("a class that does not prepare never marks a spell", () => {
  // The warlock knows its spells. Its pack does not matter: expected.json needs no engine.
  const built = builtOf("warlock-10-drow");
  expect(built["prepares-spells"]).toBeNull();
  const keys = Object.values(built["spells-known"]).flatMap((level) => level.__entries.map(([[, key]]) => key));
  expect(markedPrepared(toSheet(built, preparing(strictOf("warlock-10-drow"), "Warlock", keys)))).toEqual([]);
});

test("a known spell's qualifier is its cast note; the domain qualifier and no qualifier give none (ORC-280)", () => {
  const built = builtOf("warlock-10-drow");
  const notes = Object.fromEntries(
    toSheet(built, {})
      .spellcasting!.byLevel.flatMap(({ spells }) => spells)
      .filter((s) => s.castNote !== null)
      .map((s) => [s.key, s.castNote]),
  );
  expect(notes).toEqual({
    "spare-the-dying": "uses Book of Shadows",
    "detect-poison-and-disease": "Book of Ancient Secrets Ritual",
    "illusory-script": "Book of Ancient Secrets Ritual",
    "speak-with-animals": "at will",
    slow: "at will",
  });
  // A Life cleric's domain spell has the qualifier "Domain" (options.cljc cleric-spell). SpellcastingBox.test.tsx checks it on a real one.
  const [[pair, spell]] = built["spells-known"][1]!.__entries;
  const domain = { ...built, "spells-known": { 1: { __entries: [[pair, { ...spell, qualifier: "Domain" }]] } } } as unknown as Built2014;
  expect(toSheet(domain, {}).spellcasting!.byLevel[0]!.spells[0]).toMatchObject({ castNote: null });
  const blank = { ...built, "spells-known": { 1: { __entries: [[pair, { ...spell, qualifier: " " }]] } } } as unknown as Built2014;
  expect(toSheet(blank, {}).spellcasting!.byLevel[0]!.spells[0]!.castNote).toBeNull();
});

// ORC-322 (sheet-interactivity.md, "Conditions and statuses"): only an immunity with no qualifier gives the note "immune".
test("conditionImmune holds the condition immunities with no qualifier; a qualified immunity is left out, and the list of immunities keeps it", () => {
  const built = {
    ...builtOf("fighter-1"),
    "condition-immunities": [{ value: "poisoned", qualifier: null }, { value: "charmed", qualifier: "by elementals or fey" }, { value: "frightened" }],
  } as unknown as Built2014;
  const sheet = toSheet(built, {});
  expect(sheet.conditionImmune).toEqual(["frightened", "poisoned"]);
  // The Add condition menu: "immune" only on the entries with no qualifier. Charmed is in the menu, so the user can add it.
  const notes = Object.fromEntries(conditionMenu([], sheet.conditionImmune, 0).map((entry) => [entry.condition, entry.note]));
  expect([notes.poisoned, notes.frightened, notes.charmed]).toEqual(["immune", "immune", ""]);
  // The defenses part of the sheet keeps the qualified immunity.
  expect(sheet.conditionImmunities).toContain("Charmed (by elementals or fey)");
});

// The sheet content (ORC-105): the names and the weapon dice from the content lists. These tests use the engine, for
// the template and the custom magic items.
const customItems = () => dmv.readServerEdn(readFileSync(join(charactersDir, "../magic-items/custom-items.edn"), "utf8")) as object[];

/** The name of each option of the template's equipment selections, by key: the names that the old app shows. */
const templateNames = (shape: TemplateSelection[]) =>
  new Map(shape.filter((s) => s.tags?.includes("equipment")).flatMap((s) => s.options.map((o): [string, string] => [o.key, o.name])));

test("the sheet content has the old app's names and the weapon dice of the SRD", async () => {
  const content = await loadSheetContent(builtOf("fighter-20"));
  expect(["crossbow-light", "gp", "rations-1-day-", "longsword-1", "smiths-tools"].map((key) => content.itemNames.get(key))).toEqual([
    "Crossbow, light",
    "Gold Pieces (GP)",
    "Rations (1 day)",
    "Longsword +1",
    "Smith's Tools",
  ]);
  expect(content.languageNames.get("deep-speech")).toBe("Deep Speech");
  expect(content.weaponDice.get("longsword")).toEqual({ count: 1, die: 8, type: "slashing", versatile: { count: 1, die: 10 } });
  expect(content.weaponDice.get("greatsword")).toEqual({ count: 2, die: 6, type: "slashing", versatile: null });
  // The Net has no damage die.
  expect(content.weaponDice.has("net")).toBe(false);
  // A magical damage type shows in the place of the type of the weapon.
  expect([...content.weaponDice].filter(([key]) => key.startsWith("sun-blade")).map(([, dice]) => dice.type)).toContain("radiant");
});

test("each item name of the sheet content is the name of its option in the template", async () => {
  const names = templateNames(dmv.buildTemplate().shape);
  const { itemNames } = await loadSheetContent(builtOf("fighter-20"));
  const different = [...names].filter(([key, name]) => itemNames.get(key) !== name);
  expect(different).toEqual([]);
});

test("a character with no magic item gets the content without the magic item list", async () => {
  const content = await loadSheetContent(builtOf("fighter-1"));
  expect(content.itemNames.get("longsword")).toBe("Longsword");
  expect(content.itemNames.has("longsword-1")).toBe(false);
});

test("the custom magic items give their names, and a custom weapon has the dice of its base weapon", async () => {
  const magicItems = customItems();
  const built = builtOf("fighter-5-custom-magic-items");
  const content = await loadSheetContent(built, { homebrew: undefined, magicItems });
  const names = templateNames(dmv.buildTemplate(undefined, { magicItems }).shape);
  const carried = Object.keys({ ...built["magic-weapons"], ...built["magic-armor"], ...built["magic-items"] });
  expect(carried.length).toBeGreaterThan(3);
  expect(carried.map((key) => content.itemNames.get(key))).toEqual(carried.map((key) => names.get(key)));
  expect(content.weaponDice.get("emberbrand-greatsword")).toEqual({ count: 2, die: 6, type: "slashing", versatile: null });
  // The same content object gives the same result, so each component of a page shares it.
  expect(await loadSheetContent(built, { homebrew: undefined, magicItems })).toBe(content);
});

test("a custom weapon of its own kind has the dice of its own fields", async () => {
  const W = "~:orcpub.dnd.e5.weapons/";
  const item = {
    "~:orcpub.dnd.e5.magic-items/name": "Thunder Maul",
    "~:orcpub.dnd.e5.magic-items/type": "~:weapon",
    "~:orcpub.dnd.e5.magic-items/subtypes": ["~:other"],
    [`${W}damage-die-count`]: 2,
    [`${W}damage-die`]: 6,
    [`${W}damage-type`]: "~:bludgeoning",
    [`${W}versatile`]: { [`${W}damage-die-count`]: 2, [`${W}damage-die`]: 8 },
  };
  const content = await loadSheetContent(builtOf("fighter-1"), { homebrew: undefined, magicItems: [item] });
  expect(content.itemNames.get("thunder-maul")).toBe("Thunder Maul");
  expect(content.weaponDice.get("thunder-maul")).toEqual({ count: 2, die: 6, type: "bludgeoning", versatile: { count: 2, die: 8 } });
});

test("a custom weapon with one base weapon keeps its key and has the dice of that base, with its magical damage type", async () => {
  const MI = "~:orcpub.dnd.e5.magic-items/";
  const weapon = (name: string, subtypes: string[], more: object = {}) => ({
    [`${MI}name`]: name,
    [`${MI}type`]: "~:weapon",
    [`${MI}subtypes`]: subtypes,
    ...more,
  });
  const magicItems = [weapon("Frost Fang", ["~:longsword"], { [`${MI}magical-damage-type`]: "~:cold" }), weapon("Twin Edge", ["~:longsword", "~:dagger"])];
  const content = await loadSheetContent(builtOf("fighter-1"), { homebrew: undefined, magicItems });
  const names = templateNames(dmv.buildTemplate(undefined, { magicItems }).shape);
  expect(content.weaponDice.get("frost-fang")).toEqual({ count: 1, die: 8, type: "cold", versatile: { count: 1, die: 10 } });
  expect(content.weaponDice.get("twin-edge-dagger")).toMatchObject({ die: 4, type: "piercing" });
  // Only the two bases of Twin Edge have dice, and each name is the engine's.
  expect([...content.weaponDice.keys()].filter((key) => key.startsWith("twin-edge"))).toEqual(["twin-edge-dagger", "twin-edge-longsword"]);
  for (const key of ["frost-fang", "twin-edge-longsword", "twin-edge-dagger"]) expect(content.itemNames.get(key)).toBe(names.get(key));
});

test("the languages of a loaded pack give their names", async () => {
  const homebrew = { "My Pack": { "~:orcpub.dnd.e5/languages": { "~:old-tongue": { "~:name": "The Old Tongue", "~:key": "~:old-tongue" } } } };
  const content = await loadSheetContent(builtOf("fighter-1"), { homebrew });
  expect(content.languageNames.get("old-tongue")).toBe("The Old Tongue");
  expect(content.languageNames.get("common")).toBe("Common");
});

test("weaponDamage writes the dice with the modifier and the damage type, and the off-hand dice with no type (ORC-485)", () => {
  const longsword = { count: 1, die: 8, type: "slashing", versatile: { count: 1, die: 10 } };
  expect(weaponDamage(longsword, 3)).toEqual({ damage: "1d8+3 Slashing", versatileDamage: "1d10+3", offHandDamage: null });
  expect(weaponDamage({ ...longsword, versatile: null }, -1, 0)).toEqual({ damage: "1d8−1 Slashing", versatileDamage: null, offHandDamage: "1d8" });
  expect(weaponDamage({ count: 2, die: 6, type: null, versatile: null }, 0, 2)).toEqual({ damage: "2d6", versatileDamage: null, offHandDamage: "2d6+2" });
  expect(weaponDamage(undefined, 3)).toBeNull();
});

test("toSheet with the sheet content shows the names and the weapon damage of fighter-20", async () => {
  const built = builtOf("fighter-20");
  const sheet = toSheet(built, {}, await loadSheetContent(built));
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
  expect(sheet.equipment.magicItems.map((item) => item.name)).toEqual(["Amulet of Health", "Longsword +1"]);
  expect(sheet.equipment.treasure.map((item) => item.name)).toContain("Gold Pieces (GP)");
  expect(sheet.armorClassOptions.map((option) => option.armor?.name ?? null)).toContain("Chain mail");
});

test.each(["barbarian-5", "fighter-5", "warlock-10-drow", "wizard-5"])("each weapon attack of %s has its damage dice and type", async (name) => {
  const built = builtOf(name);
  const sheet = toSheet(built, {}, await loadSheetContent(built));
  expect(sheet.weaponAttacks.length).toBeGreaterThan(0);
  for (const weapon of sheet.weaponAttacks) expect(weapon.damage).toMatch(/^\d+d\d+([+−]\d+)? (Slashing|Piercing|Bludgeoning)$/);
});
