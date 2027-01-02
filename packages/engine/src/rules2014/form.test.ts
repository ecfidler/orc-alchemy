// A character in the form of a creature: docs/design/wild-shape.md ("The table of the values" and "Merged items"). The names
// of the tests are those scenarios and the rows of the table. The Armor Class is in form-armor.test.ts.

import { describe, expect, it } from "vitest";
import type { MonsterRecord2014 } from "../format/srd51-monster-schema.ts";
import type { OriginMechanics2014, Pack2014 } from "../format/srd51-schema.ts";
import { creature } from "../play/testing.ts";
import { getSrd51Monsters } from "./built-in.ts";
import { built, character, formOf, optionsWith } from "./form-testing.ts";
import { addClass2014, type Built2014, type Entity2014, evaluate2014, select2014 } from "./index.ts";

const { monsters = [] } = getSrd51Monsters();
const names = (rows: readonly { name: string }[]) => rows.map(({ name }) => name);

const RING = "other-magic-items/ring-of-protection";
const BELT = "other-magic-items/belt-of-hill-giant-strength";
const SHIELD = "armor/shield";
const SOURCES = ["wild-shape", "shapechange", "polymorph", "true-polymorph", "animal-shapes"] as const;
const REPLACING = ["polymorph", "true-polymorph", "animal-shapes"] as const;

const druid = character({ druid: 5 }, { scores: { wis: 18, dex: 14 }, race: "dwarf" });
const barbarian = character({ barbarian: 1, druid: 4 }, { scores: { con: 16, dex: 14, str: 15, wis: 13 } });

describe("the scenarios of the table of the values", () => {
  it("a level 5 druid with Wisdom 18 and Dexterity 14 as a Wolf has Perception +4 and Stealth +4", () => {
    const wolf = built(druid, formOf("wolf"));
    expect(built(druid).skillBonuses).toMatchObject({ perception: 4, stealth: 2 });
    expect(wolf.skillBonuses).toMatchObject({ perception: 4, stealth: 4 });
    expect(wolf.passivePerception).toBe(14);
  });

  it("a level 9 wizard as a Giant Ape by Polymorph has Intelligence 7 and the normal spell save DC", () => {
    const wizard = character({ wizard: 9 }, { scores: { int: 18 } });
    const ape = built(wizard, formOf("giant-ape", { source: "polymorph" }));
    expect(ape.abilities).toEqual(creature("giant-ape").abilities);
    expect(ape.spellcasting.map(({ saveDc }) => saveDc)).toEqual([16]);
  });

  it("a dwarf druid as an Eagle has no Darkvision", () => {
    expect(built(druid).darkvision).toBe(60);
    const eagle = built(druid, formOf("eagle"));
    expect(eagle).toMatchObject({ darkvision: 0, speed: 10, speeds: { fly: 60 }, form: { senses: {} } });
  });
});

describe("a keeping form", () => {
  it("has the body of the creature and the mind of the character", () => {
    for (const source of ["wild-shape", "shapechange"] as const)
      expect(built(druid, formOf("wolf", { source })).abilities).toEqual({ str: 12, dex: 15, con: 12, int: 10, wis: 18, cha: 10 });
  });

  it("does not add the ability increases of the character to the body", () => {
    const halfOrc = character({ druid: 5 }, { race: "half-orc" });
    expect(built(halfOrc).abilities).toMatchObject({ str: 12, con: 11 });
    expect(built(halfOrc, formOf("wolf")).abilities).toMatchObject({ str: 12, con: 12 });
  });

  it("has the higher save of the character and of the stat block", () => {
    // The druid has proficiency in Intelligence and Wisdom, and the Knight in Constitution and Wisdom.
    expect(built(druid, formOf("knight", { source: "shapechange" })).saveBonuses).toEqual({ str: 3, dex: 0, con: 4, int: 3, wis: 7, cha: 2 });
  });

  it("uses the proficiency bonus of the character, and its proficiencies with the scores of the form", () => {
    const wolf = built(character({ rogue: 9 }), formOf("wolf"));
    expect(wolf.proficiencyBonus).toBe(4);
    expect(wolf.saveBonuses.dex).toBe(2 + 4);
  });

  it("has the initiative of the Dexterity of the form with the bonuses of the character", () => {
    const bard = character({ bard: 5 });
    expect(built(bard, formOf("wolf")).initiative).toBe(2 + 1);
    expect(built(bard, formOf("wolf", { source: "polymorph" })).initiative).toBe(2);
  });

  it("has the speeds of the form, and a class feature adds to the walking speed", () => {
    const monk = character({ monk: 2 }, { items: { [SHIELD]: true }, values: { wornArmor: null, wieldedShield: "shield" } });
    expect(built(monk, formOf("brown-bear"))).toMatchObject({ speed: 50, speeds: { climb: 30 } });
    expect(built(monk, formOf("brown-bear", { unmerged: [SHIELD] })).speed).toBe(40);
    expect(built(monk, formOf("brown-bear", { source: "polymorph" })).speed).toBe(40);
    expect(built(character({ barbarian: 5 }), formOf("wolf")).speed).toBe(50);
  });

  it("has the resistances and the immunities of the character and of the form, each one time", () => {
    const tiefling = character({ druid: 20 }, { race: "tiefling" });
    const text = "bludgeoning, piercing, and slashing from nonmagical attacks";
    const elemental = built(tiefling, formOf(creature("air-elemental", { damageResistances: `Fire, lightning; ${text}` })));
    expect(elemental.resistances).toEqual(["fire", "lightning", text]);
    expect(elemental.immunities).toEqual(["poison"]);
    expect(elemental.conditionImmunities).toContain("grappled");
  });

  it("keeps the critical hits of a Champion, but not in a form that replaces the character", () => {
    const champion = select2014(
      character({ fighter: 15, druid: 2 }, { scores: { str: 13, wis: 13 } }),
      ["class", "fighter", "levels", "level-3", "martial-archetype"],
      "champion",
    );
    expect(built(champion).criticalHitMinimum).toBe(18);
    expect(built(champion, formOf("wolf")).criticalHitMinimum).toBe(18);
    expect(built(champion, formOf("wolf", { source: "polymorph" })).criticalHitMinimum).toBe(20);
  });

  it("keeps Extra Attack and a breath weapon with the Constitution of the form", () => {
    const dragonborn = select2014(character({ fighter: 5 }, { race: "dragonborn" }), ["race", "dragonborn", "draconic-ancestry"], "red");
    const normal = built(dragonborn);
    expect(normal.specialAttacks).toMatchObject([{ saveDc: 11 }]);
    expect(built(dragonborn, formOf("brown-bear"))).toMatchObject({ attacksPerAction: 2, specialAttacks: [{ saveDc: 14 }] });
    expect(built(dragonborn, formOf("brown-bear", { source: "polymorph" }))).toMatchObject({ attacksPerAction: 1, specialAttacks: [] });
  });
});

describe("a replacing form", () => {
  it.each(REPLACING)("by %s has the stat block", (source) => {
    const ape = built(barbarian, formOf("giant-ape", { source }));
    expect(ape).toMatchObject({
      proficiencyBonus: 3,
      armorClass: 12,
      armorClassFormula: "form",
      armorClassOptions: [{ key: "form", name: "Giant Ape", armor: null, shield: null, ac: 12 }],
      wornArmor: null,
      speed: 40,
      speeds: { climb: 40 },
      initiative: 2,
      weaponAttacks: [],
    });
    expect(ape.abilities).toMatchObject({ str: 23, dex: 14, con: 18 });
    expect(ape.saveBonuses).toMatchObject({ str: 6, dex: 2, con: 4 });
    expect(ape.skillBonuses).toMatchObject({ athletics: 9, perception: 4, acrobatics: 2 });
    expect(ape.passivePerception).toBe(14);
  });

  it.each([
    ["wolf", 2],
    ["eagle", 2],
    ["giant-ape", 3],
    ["tarrasque", 9],
  ])("%s has the proficiency bonus +%i", (key, bonus) => {
    expect(built(druid, formOf(key, { source: "true-polymorph" })).proficiencyBonus).toBe(bonus);
  });

  it("by Animal Shapes keeps the mental scores, and a skill or a save on one has the higher number", () => {
    const wise = built(druid, formOf("wolf", { source: "animal-shapes" }));
    expect(wise.abilities).toEqual({ str: 12, dex: 15, con: 12, int: 10, wis: 18, cha: 10 });
    // Without the proficiency of the druid in the Wisdom save.
    expect(wise.saveBonuses).toMatchObject({ int: 0, wis: 4 });
    expect(wise.skillBonuses).toMatchObject({ perception: 4, insight: 4, stealth: 4 });
    const dull = built(character({ druid: 5 }), formOf("wolf", { source: "animal-shapes" }));
    expect(dull.skillBonuses).toMatchObject({ perception: 3, insight: 1 });
  });

  it("of the Cloak of the Bat keeps Wisdom 14", () => {
    const rogue = character({ rogue: 5 }, { scores: { wis: 14, int: 12 } });
    const bat = built(rogue, formOf("bat", { source: "polymorph", keeps: ["int", "wis", "cha"] }));
    expect(bat.abilities).toEqual({ str: 2, dex: 15, con: 8, int: 12, wis: 14, cha: 10 });
    expect(bat).toMatchObject({ passivePerception: 12, speed: 5, speeds: { fly: 30 }, form: { senses: { blindsight: { range: 60 } } } });
  });

  it("has only the defenses of the creature", () => {
    const tiefling = character({ druid: 5 }, { race: "tiefling" });
    expect(built(tiefling).resistances).toEqual(["fire"]);
    expect(built(tiefling, formOf("wolf", { source: "polymorph" })).resistances).toEqual([]);
    expect(built(druid, formOf("wolf", { source: "polymorph" })).saveAdvantages).toEqual([]);
    expect(built(druid, formOf("wolf")).saveAdvantages).toEqual(built(druid).saveAdvantages);
  });

  it("wears no item, also one in the list of the unmerged items", () => {
    const ringed = character({ druid: 5 }, { items: { [RING]: true } });
    const wolf = formOf("wolf", { source: "polymorph" });
    expect(built(ringed, { ...wolf, unmerged: [RING] })).toEqual(built(ringed, wolf));
  });
});

describe("Merged items", () => {
  it("a Ring of Protection that the form wears adds to the Armor Class and the saves", () => {
    const ringed = character({ druid: 5 }, { items: { [RING]: true } });
    const merged = built(ringed, formOf("wolf"));
    const worn = built(ringed, formOf("wolf", { unmerged: [RING] }));
    expect([merged.armorClass, worn.armorClass]).toEqual([13, 14]);
    expect(worn.saveBonuses.wis).toBe(merged.saveBonuses.wis + 1);
    expect(worn.saveBonuses.dex).toBe(merged.saveBonuses.dex + 1);
  });

  it("a ring of the attunement list alone merges too", () => {
    const listed = character({ druid: 5 }, { items: { [RING]: true }, values: { attunedItems: ["ring-of-protection"] } });
    listed.selections = listed.selections.map((selection) =>
      selection.key === "other-magic-items" ? { key: selection.key, options: [{ key: "ring-of-protection", value: 1 }] } : selection,
    );
    expect(built(listed).armorClass).toBe(11);
    expect(built(listed, formOf("wolf")).armorClass).toBe(13);
    expect(built(listed, formOf("wolf", { unmerged: [RING] })).armorClass).toBe(14);
  });

  it("a Belt of Hill Giant Strength raises the Strength of the form when the form wears it and it is higher", () => {
    const belted = character({ druid: 5 }, { items: { [BELT]: true } });
    const strength = (key: string, unmerged: string[]) => built(belted, formOf(key, { unmerged })).abilities.str;
    expect(strength("wolf", [])).toBe(12);
    expect(strength("wolf", [BELT])).toBe(21);
    expect(strength("giant-ape", [BELT])).toBe(23);
  });

  it("an item that is no longer equipped is not worn", () => {
    const off = character({ druid: 5 }, { items: { [RING]: false, [SHIELD]: true }, values: { wornArmor: null, wieldedShield: null } });
    expect(built(off, formOf("wolf", { unmerged: [RING, SHIELD, "weapons/scimitar"] })).armorClass).toBe(13);
  });

  it("a weapon has an attack only when the form wears it, with the scores of the form", () => {
    const armed = character({ druid: 5 }, { items: { "weapons/scimitar": true, "weapons/club": true } });
    expect(built(armed, formOf("wolf")).weaponAttacks).toEqual([]);
    expect(built(armed, formOf("wolf", { unmerged: ["weapons/scimitar"] })).weaponAttacks).toMatchObject([{ name: "Scimitar", attackBonus: 5 }]);
  });

  it("a weapon of a starting equipment pick merges", () => {
    const picks = [{ key: "starting-equipment-additional-weapons", option: { key: "two-handaxes" } }];
    const fighter = { selections: [{ key: "class", options: [{ key: "fighter", selections: picks }] }] } as Entity2014;
    expect(names(built(fighter).weaponAttacks)).toEqual(["Handaxe"]);
    expect(built(fighter, formOf("wolf")).weaponAttacks).toEqual([]);
    expect(names(built(fighter, formOf("wolf", { unmerged: ["weapons/handaxe"] })).weaponAttacks)).toEqual(["Handaxe"]);
  });

  it("a Ring of Protection that a Wolf wears adds 1 to each save, also to the number of the stat block", () => {
    const ringed = character({ druid: 5 }, { items: { [RING]: true } });
    const knight = (unmerged: string[]) => built(ringed, formOf("knight", { source: "shapechange", unmerged })).saveBonuses;
    const wolf = (unmerged: string[]) => built(ringed, formOf("wolf", { unmerged })).saveBonuses;
    for (const saves of [knight, wolf]) {
      const plusOne = Object.fromEntries(Object.entries(saves([])).map(([ability, bonus]) => [ability, bonus + 1]));
      expect(saves([RING])).toEqual(plusOne);
    }
    // The stat block of the Knight has +4, and the druid with its Constitution 14 has +2.
    expect(knight([RING]).con).toBe(5);
  });

  it("Aura of Protection adds to the save of the stat block, and Jack of All Trades does not add to its skill", () => {
    const paladin = character({ paladin: 6 }, { scores: { cha: 16 } });
    expect(built(paladin, formOf("knight", { source: "shapechange" })).saveBonuses.con).toBe(4 + 3);
    expect(built(character({ bard: 5 }), formOf("wolf")).skillBonuses).toMatchObject({ perception: 3, stealth: 4 });
  });

  it("Boots of Striding and Springing and Goggles of Night that the form wears change its speed and its Darkvision", () => {
    const BOOTS = "other-magic-items/boots-of-striding-and-springing";
    const GOGGLES = "other-magic-items/goggles-of-night";
    const MANTA = "other-magic-items/cloak-of-the-manta-ray";
    // The Darkvision and the speed of the dwarf are not in the numbers of the form.
    const dwarf = character({ druid: 5 }, { race: "dwarf", items: { [BOOTS]: true, [GOGGLES]: true, [MANTA]: true } });
    expect(built(dwarf, formOf("eagle"))).toMatchObject({ speed: 10, speeds: { fly: 60 }, darkvision: 0 });
    const eagle = built(dwarf, formOf("eagle", { unmerged: [BOOTS, GOGGLES, MANTA] }));
    expect(eagle).toMatchObject({ speed: 30, speeds: { fly: 60, swim: 60 }, darkvision: 60 });
    expect(built(dwarf, formOf("wolf", { unmerged: [BOOTS] })).speed).toBe(40);
    const replaced = formOf("eagle", { source: "polymorph", unmerged: [BOOTS, GOGGLES] });
    expect(built(dwarf, replaced)).toMatchObject({ speed: 10, darkvision: 0 });
    const odd = formOf(creature("eagle", { speed: "like the wind", senses: "keen" }), { unmerged: [BOOTS, GOGGLES, MANTA] });
    expect(built(dwarf, odd)).toMatchObject({ speed: 0, speeds: {}, darkvision: 0 });
  });

  it("an item with a flying speed equal to the walking speed uses that of the form, also with a class feature", () => {
    const modifiers = [{ kind: "speed-equals-walking", mode: "fly" }];
    const wings = { key: "wings", name: "Wings", list: "other-magic-items", modifiers };
    const options = optionsWith({ magicItems: [wings] } as unknown as Partial<Pack2014>);
    const barbarian5 = character({ barbarian: 5 }, { items: { "other-magic-items/wings": true } });
    expect(built(barbarian5, formOf("wolf", { unmerged: ["other-magic-items/wings"] }), options)).toMatchObject({ speed: 50, speeds: { fly: 50 } });
  });

  it("a Headband of Intellect that merged still gives the normal Intelligence", () => {
    const wizard = character({ wizard: 9 }, { items: { "other-magic-items/headband-of-intellect": true } });
    const wolf = built(wizard, formOf("wolf", { source: "shapechange" }));
    expect(wolf.abilities).toMatchObject({ str: 12, int: 19 });
    expect([wolf.saveBonuses.int, wolf.skillBonuses.arcana, wolf.spellcasting[0]?.saveDc]).toEqual([8, 4, 16]);
  });

  it("an Ioun Stone of Mastery that merged still gives the normal proficiency bonus", () => {
    const wizard = character({ wizard: 9 }, { scores: { int: 16 }, items: { "other-magic-items/ioun-stone-mastery-": true } });
    const ape = built(wizard, formOf("giant-ape", { source: "shapechange" }));
    expect(ape).toMatchObject({ proficiencyBonus: 5, saveBonuses: { int: 8 }, spellcasting: [{ saveDc: 16 }] });
  });

  it("a tome that the character read still counts", () => {
    const reader = character({ druid: 5 }, { items: { "other-magic-items/tome-of-understanding-read-with-modifiers-": true } });
    expect(built(reader, formOf("wolf")).abilities.wis).toBe(12);
  });
});

describe("the class features and the feats of a homebrew pack in a keeping form", () => {
  const CIRCLE = ["class", "druid", "levels", "level-2", "druid-circle"];
  const FEAT = ["class", "druid", "levels", "level-4", "asi-or-feat"];
  const withCircle = (mechanics: OriginMechanics2014) => {
    const circle = { key: "herd", name: "Circle of the Herd", classKey: "druid", levelMechanics: [{ level: 2, mechanics }] };
    const options = optionsWith({ subclasses: [circle] } as Partial<Pack2014>);
    return { options, entity: select2014(druid, CIRCLE, "herd", options) };
  };

  it("a subclass that adds to the speed and gives a swimming speed does it for a Wolf too", () => {
    const { entity, options } = withCircle({ speedBonus: 10, speeds: { swim: 30 } });
    expect(built(entity, formOf("wolf"), options)).toMatchObject({ speed: 50, speeds: { swim: 30 } });
    expect(built(entity, formOf("wolf", { source: "polymorph" }), options)).toMatchObject({ speed: 40, speeds: {} });
  });

  it("a speed that a subclass gives counts when it is higher, and its Darkvision does not count", () => {
    const { entity, options } = withCircle({ speed: 35, speeds: { climb: 10 }, darkvision: 60 });
    expect(built(entity, formOf("wolf"), options)).toMatchObject({ speed: 40, darkvision: 0 });
    expect(built(entity, formOf("eagle"), options).speed).toBe(35);
    expect(built(entity, formOf("brown-bear"), options).speeds).toEqual({ climb: 30 });
  });

  it("a class of a pack counts too", () => {
    const runner = { key: "runner", name: "Runner", hitDie: 8, levelMechanics: [{ level: 1, mechanics: { speedBonus: 5, speedsEqualWalking: ["climb"] } }] };
    const options = optionsWith({ classes: [runner] } as unknown as Partial<Pack2014>);
    const entity = addClass2014({ selections: [] }, "runner", options);
    expect(built(entity, formOf("wolf"), options)).toMatchObject({ speed: 45, speeds: { climb: 45 } });
  });

  it("a feat of a class level adds nothing to the speed and gives no Armor Class", () => {
    const formula = { key: "scales", name: "Scales", base: 18, abilities: [], shield: true };
    const feat = { key: "swift", name: "Swift", speedBonus: 10, speeds: { fly: 30 }, armorClassFormulas: [formula] };
    const options = optionsWith({ feats: [feat] } as Partial<Pack2014>);
    const entity = select2014(select2014(druid, FEAT, "feat", options), [...FEAT, "feat", "feats"], "swift", options);
    expect(built(entity, undefined, options)).toMatchObject({ speed: 35, speeds: { fly: 30 }, armorClass: 18 });
    expect(built(entity, formOf("wolf"), options)).toMatchObject({ speed: 40, speeds: {}, armorClass: 13 });
  });

  it("the Armor Class of a subclass counts", () => {
    const formula = { key: "bark", name: "Bark", base: 16, abilities: [], shield: true };
    const { entity, options } = withCircle({ armorClassFormulas: [formula] });
    expect(built(entity, formOf("wolf"), options)).toMatchObject({ armorClass: 16, armorClassFormula: "bark" });
  });
});

it("Fast Movement of a barbarian counts in a form with other armor than heavy armor", () => {
  const speed = (key: string) => built(character({ barbarian: 5 }), formOf(key, { source: "shapechange" })).speed;
  expect([speed("wolf"), speed("knight"), speed("scout")]).toEqual([50, 30, 40]);
});

describe("a monk as a Knight, whose stat block has plate", () => {
  const monk = character({ monk: 2 }, { scores: { wis: 18 } });

  it("has no Unarmored Movement, no Martial Arts and no row for Unarmored Defense", () => {
    const knight = built(monk, formOf("knight", { source: "shapechange" }));
    expect(knight).toMatchObject({ speed: 30, armorClass: 18, armorClassOptions: [{ key: "form" }], weaponAttacks: [] });
  });

  it("has them as a creature without armor", () => {
    const mage = built(monk, formOf("mage", { source: "shapechange" }));
    expect(mage).toMatchObject({ speed: 40, armorClass: 16, weaponAttacks: [{ key: "unarmed-strike" }] });
    expect(names(mage.armorClassOptions)).toEqual(["Mage (15 with mage armor)", "Unarmored Defense (10 + DEX + WIS)"]);
  });

  it("has neither with the shield of the stat block", () => {
    const azer = built(monk, formOf("azer", { source: "shapechange" }));
    expect(azer).toMatchObject({ speed: 30, armorClass: 17, armorClassOptions: [{ key: "form" }] });
  });
});

describe("the normal values", () => {
  const items = { [RING]: true, [BELT]: true, "other-magic-items/amulet-of-health": true, "other-magic-items/staff-of-fire": true, [SHIELD]: true };
  const packed = character({ druid: 5, monk: 4 }, { scores: { wis: 16, dex: 14, con: 14 }, race: "dwarf", items, values: { wieldedShield: "shield" } });
  const NORMAL = [
    "maxHitPoints",
    "hitPointDice",
    "spellcasting",
    "innateSpells",
    "spellSlots",
    "pactSlots",
    "features",
    "resources",
    "itemUses",
    "inventory",
    "size",
    "totalWeight",
    "carryingCapacity",
    "encumbranceStatus",
    "languages",
    "toolProficiencies",
    "skillProficiencies",
    "cantripAttacks",
  ] as const satisfies readonly (keyof Built2014)[];

  it.each(SOURCES)("stay the same in a form by %s", (source) => {
    const normal = evaluate2014(packed);
    const before = JSON.stringify(packed);
    const inForm = evaluate2014(packed, undefined, formOf("wolf", { source, unmerged: [RING] }));
    for (const key of NORMAL) expect(inForm.built[key], key).toEqual(normal.built[key]);
    expect(inForm.selections).toEqual(normal.selections);
    expect(inForm.problems).toEqual(normal.problems);
    expect(inForm.contributions.languages).toEqual(normal.contributions.languages);
    expect(JSON.stringify(packed)).toBe(before);
  });

  it("come from the evaluation that the caller has", () => {
    const normal = evaluate2014(packed);
    const given = evaluate2014(packed, undefined, formOf("wolf"), normal);
    expect(given.selections).toBe(normal.selections);
    expect(given).toEqual(evaluate2014(packed, undefined, formOf("wolf")));
  });

  it("have no field of a form without one", () => {
    expect(built(packed)).not.toHaveProperty("form");
  });

  it("have contributions, and a value of the stat block has none", () => {
    const { contributions } = evaluate2014(packed, undefined, formOf("wolf"));
    expect(contributions.languages).toBeDefined();
    expect(contributions.speed).toMatchObject([{ name: "Speed Bonus", from: 40, to: 50 }]);
    expect(contributions).not.toHaveProperty("darkvision");
  });
});

describe("the texts of a creature", () => {
  it("show in place of a number that the engine cannot read", () => {
    const odd = creature("wolf", { speed: "as a horse", senses: "a keen nose" });
    for (const source of SOURCES) {
      const strange = built(character({ barbarian: 5 }), formOf(odd, { source }));
      expect(strange).toMatchObject({ speed: 0, speeds: {}, darkvision: 0 });
      expect(strange.form).toEqual({ senses: {}, speedText: "as a horse", sensesText: "a keen nose" });
    }
  });

  it("have the hover and the notes of the senses", () => {
    expect(built(druid, formOf("air-elemental")).form).toEqual({ hover: true, senses: { darkvision: { range: 60 } } });
    expect(built(druid, formOf("wererat", { source: "true-polymorph" })).form?.senses.darkvision).toEqual({ range: 60, note: "rat form only" });
  });

  it("can be odd or missing in a homebrew creature", () => {
    const { savingThrows: _, skills: _skills, senses: _senses, actions: _actions, ...bare } = creature("wolf");
    const odd: MonsterRecord2014 = { ...bare, speed: "", armorNotes: "((", damageResistances: ";;", conditionImmunities: "all", challenge: 0 };
    for (const source of SOURCES) expect(built(druid, formOf(odd, { source })).conditionImmunities).toEqual(["all"]);
  });

  it("each SRD creature gives a form by each source", () => {
    const normal = evaluate2014(druid);
    for (const monster of monsters) {
      for (const source of ["polymorph", "wild-shape"] as const) {
        const { armorClass, saveBonuses } = evaluate2014(druid, undefined, formOf(monster, { source }), normal).built;
        expect(armorClass).toBeGreaterThanOrEqual(monster.armorClass);
        expect(Object.values(saveBonuses).every(Number.isInteger)).toBe(true);
      }
    }
  }, 30_000);
});
