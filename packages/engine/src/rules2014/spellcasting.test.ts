// 2014 (SRD 5.1) spellcasting, spell slots, Pact Magic, innate spells,
// prepared spells (ORC-120), Mystic Arcanum (ORC-494), structured invocation
// metadata, and structured cantrip attacks (ORC-509, ORC-540).

import { describe, expect, it } from "vitest";
import { emptyCharacter, evaluate, select, setClassLevel, setValue } from "../facade.ts";
import { CURRENT_VERSION, FORMAT } from "../format/schema.ts";
import { type Pack2014, RECORD_TYPES_2014, type SpellRecord2014 } from "../format/srd51-schema.ts";
import {
  addClass2014,
  cantripTier2014,
  classPactSlots2014,
  classSpellList2014,
  classSpellSlots2014,
  contentFor2014,
  type Entity2014,
  evaluate2014,
  getPreparedSpells,
  highestSpellLevel2014,
  multiclassCasterLevel2014,
  PACT_SLOTS_2014,
  pactSlots2014,
  preparedSpellCount2014,
  SCHEDULES,
  SUBCLASS_SPELL_LEVELS,
  select2014,
  setAbilityScores,
  setClassLevel2014,
  setPreparedSpells,
  spellSlots2014,
  togglePreparedSpell,
} from "./index.ts";

function makeTestPack(id: string, overrides: Partial<Pack2014> = {}): Pack2014 {
  const emptyLists = Object.fromEntries(RECORD_TYPES_2014.map((type) => [type, []]));
  return {
    format: FORMAT,
    version: CURRENT_VERSION,
    rules: "2014",
    pack: { id, name: `Test Pack ${id}`, version: "1.0.0" },
    ...emptyLists,
    exhaustionLevels: [],
    deathSaveRules: [],
    ...overrides,
  } as Pack2014;
}

const SPELLCASTING_TEST_PACK = makeTestPack("test-spellcasting", {
  classes: [
    { key: "fighter", name: "Fighter", hitDie: 10 },
    {
      key: "wizard",
      name: "Wizard",
      hitDie: 6,
      spellcasting: {
        ability: "int",
        progression: "full",
        knownMode: "acquire",
        preparedFactor: 1,
        cantrips: ["fire-bolt", "mage-hand"],
        spellbook: ["alarm", "charm-person", "burning-hands", "color-spray", "detect-magic", "magic-missile"],
      },
    },
    {
      key: "cleric",
      name: "Cleric",
      hitDie: 8,
      spellcasting: {
        ability: "wis",
        progression: "full",
        knownMode: "all",
        preparedFactor: 1,
        cantrips: ["sacred-flame", "guidance"],
        alwaysPrepared: ["bless", "cure-wounds"],
      },
    },
    {
      key: "paladin",
      name: "Paladin",
      hitDie: 10,
      spellcasting: { ability: "cha", progression: "half", knownMode: "all", preparedFactor: 2 },
    },
    {
      key: "sorcerer",
      name: "Sorcerer",
      hitDie: 6,
      spellcasting: {
        ability: "cha",
        progression: "full",
        knownMode: "schedule",
        cantrips: ["fire-bolt", "ray-of-frost"],
        spells: ["magic-missile", "shield", "misty-step"],
      },
    },
    {
      key: "eldritch-knight",
      name: "Eldritch Knight",
      hitDie: 10,
      spellcasting: { ability: "int", progression: "third", knownMode: "schedule", cantrips: ["fire-bolt"], spells: ["shield", "magic-missile"] },
    },
    {
      key: "warlock",
      name: "Warlock",
      hitDie: 8,
      spellcasting: {
        ability: "cha",
        progression: "pact",
        knownMode: "schedule",
        mysticArcanumLevels: [6, 7, 8, 9],
        cantrips: ["eldritch-blast"],
        spells: ["hex", "hellish-rebuke"],
        specialSpells: [
          {
            spell: "disguise-self",
            source: "mask-of-many-faces",
            atWill: true,
            invocationCost: { featureId: "mask-of-many-faces", featureName: "Mask of Many Faces", usesPactSlot: false },
            castNote: "At will (no spell slot)",
          },
          {
            spell: "polymorph",
            source: "sculptor-of-flesh",
            invocationCost: {
              featureId: "sculptor-of-flesh",
              featureName: "Sculptor of Flesh",
              usesPactSlot: true,
              uses: { amount: 1, recharge: "long-rest" },
            },
            castNote: "1/long rest using a Warlock spell slot",
          },
          { spell: "find-familiar", source: "book-of-ancient-secrets", ritualOnly: true, castNote: "Ritual only" },
        ],
      },
    },
  ],
  races: [
    {
      key: "tiefling",
      name: "Tiefling",
      size: "medium",
      speed: 30,
      innateSpells: [
        { spell: "thaumaturgy", ability: "cha", minLevel: 1, atWill: true },
        {
          spell: "hellish-rebuke",
          ability: "cha",
          minLevel: 3,
          castLevel: 2,
          uses: { amount: 1, recharge: "long-rest" },
          castNote: "Cast as a 2nd-level spell",
        },
        { spell: "darkness", ability: "cha", minLevel: 5, uses: { amount: 1, recharge: "long-rest" } },
      ],
    },
    {
      key: "drow",
      name: "Drow",
      size: "medium",
      speed: 30,
      innateSpells: [
        { spell: "dancing-lights", ability: "cha", minLevel: 1, atWill: true },
        { spell: "faerie-fire", ability: "cha", minLevel: 3, uses: { amount: 1, recharge: "long-rest" } },
        { spell: "darkness", ability: "cha", minLevel: 5, uses: { amount: 1, recharge: "long-rest" } },
      ],
    },
    { key: "high-elf", name: "High Elf", size: "medium", speed: 30, innateSpells: [{ spell: "fire-bolt", ability: "int", minLevel: 1, atWill: true }] },
  ],
  feats: [
    { key: "agonizing-blast", name: "Agonizing Blast", cantripDamageBonuses: [{ spell: "eldritch-blast", ability: "cha", source: "Agonizing Blast" }] },
    {
      key: "magic-initiate-cleric",
      name: "Magic Initiate (Cleric)",
      innateSpells: [
        { spell: "sacred-flame", ability: "wis", minLevel: 1, atWill: true },
        { spell: "bless", ability: "wis", minLevel: 1, uses: { amount: 1, recharge: "long-rest" } },
      ],
    },
    { key: "spell-sniper-fire-bolt", name: "Spell Sniper (Fire Bolt)", innateSpells: [{ spell: "fire-bolt", ability: "cha", minLevel: 1, atWill: true }] },
  ],
});

const PACK_OPTIONS = { rules: "2014" as const, packs: [SPELLCASTING_TEST_PACK] };

function makeCharacter(scores: { str?: number; dex?: number; con?: number; int?: number; wis?: number; cha?: number } = {}): Entity2014 {
  return setAbilityScores(emptyCharacter("2014"), {
    str: scores.str ?? 10,
    dex: scores.dex ?? 10,
    con: scores.con ?? 10,
    int: scores.int ?? 10,
    wis: scores.wis ?? 10,
    cha: scores.cha ?? 10,
  });
}

function withClassLevels(entity: Entity2014, classes: readonly [string, number][], options = PACK_OPTIONS): Entity2014 {
  let next = entity;
  for (const [key, level] of classes) {
    next = addClass2014(next, key, options);
    if (level > 1) next = setClassLevel2014(next, key, level, options);
  }
  return next;
}

describe("2014 spell slot tables, Pact Magic, multiclassing, and schedules", () => {
  it("computes single-class full, half, and third caster tables accurately", () => {
    expect(classSpellSlots2014("full", 1)).toEqual([2, 0, 0, 0, 0, 0, 0, 0, 0]);
    expect(classSpellSlots2014("full", 5)).toEqual([4, 3, 2, 0, 0, 0, 0, 0, 0]);
    expect(classSpellSlots2014("full", 20)).toEqual([4, 3, 3, 3, 3, 2, 2, 1, 1]);

    // 2014 half-casters unlock at level 2; third-casters unlock at level 3.
    expect(classSpellSlots2014("half", 1)).toEqual([0, 0, 0, 0, 0, 0, 0, 0, 0]);
    expect(classSpellSlots2014("half", 2)).toEqual([2, 0, 0, 0, 0, 0, 0, 0, 0]);
    expect(classSpellSlots2014("half", 3)).toEqual([3, 0, 0, 0, 0, 0, 0, 0, 0]);
    expect(classSpellSlots2014("half", 5)).toEqual([4, 2, 0, 0, 0, 0, 0, 0, 0]);
    expect(classSpellSlots2014("half", 20)).toEqual([4, 3, 3, 3, 2, 0, 0, 0, 0]);

    expect(classSpellSlots2014("third", 1)).toEqual([0, 0, 0, 0, 0, 0, 0, 0, 0]);
    expect(classSpellSlots2014("third", 2)).toEqual([0, 0, 0, 0, 0, 0, 0, 0, 0]);
    expect(classSpellSlots2014("third", 3)).toEqual([2, 0, 0, 0, 0, 0, 0, 0, 0]);
    expect(classSpellSlots2014("third", 4)).toEqual([3, 0, 0, 0, 0, 0, 0, 0, 0]);
    expect(classSpellSlots2014("third", 7)).toEqual([4, 2, 0, 0, 0, 0, 0, 0, 0]);
    expect(classSpellSlots2014("third", 20)).toEqual([4, 3, 3, 1, 0, 0, 0, 0, 0]);
    expect(classSpellSlots2014("pact", 5)).toEqual([0, 0, 0, 0, 0, 0, 0, 0, 0]);

    expect(highestSpellLevel2014("half", 1)).toBe(0);
    expect(highestSpellLevel2014("half", 2)).toBe(1);
    expect(highestSpellLevel2014("half", 5)).toBe(2);
    expect(highestSpellLevel2014("third", 2)).toBe(0);
    expect(highestSpellLevel2014("third", 3)).toBe(1);
    expect(highestSpellLevel2014("pact", 5)).toBe(3);
    expect(highestSpellLevel2014("pact", 9)).toBe(5);
  });

  it("exposes PACT_SLOTS_2014, SCHEDULES, SUBCLASS_SPELL_LEVELS, and preparedSpellCount2014", () => {
    expect(PACT_SLOTS_2014).toHaveLength(20);
    expect(classPactSlots2014("pact", 1)).toEqual({ count: 1, level: 1 });
    expect(classPactSlots2014("pact", 2)).toEqual({ count: 2, level: 1 });
    expect(classPactSlots2014("pact", 5)).toEqual({ count: 2, level: 3 });
    expect(classPactSlots2014("pact", 11)).toEqual({ count: 3, level: 5 });
    expect(classPactSlots2014("pact", 17)).toEqual({ count: 4, level: 5 });
    expect(classPactSlots2014("full", 5)).toBeNull();

    expect(SCHEDULES[1][1]).toBe(2);
    expect(SCHEDULES[2][2]).toBe(2);
    expect(SCHEDULES[3][3]).toBe(3);
    expect(SUBCLASS_SPELL_LEVELS).toEqual({ cleric: [1, 3, 5, 7, 9], paladin: [3, 5, 9, 13, 17], warlock: [1, 3, 5, 7, 9] });

    expect(preparedSpellCount2014(3, 5, 1)).toBe(8);
    expect(preparedSpellCount2014(2, 5, 2)).toBe(4);
    expect(preparedSpellCount2014(-2, 1, 1)).toBe(1);
    expect(preparedSpellCount2014(-3, 2, 2)).toBe(1);
  });

  it("Spec scenario: Paladin 3 / Wizard 2 multiclass has caster level 3 and level-3 full caster slots", () => {
    const contribs = [
      { classKey: "paladin", progression: "half" as const, level: 3 },
      { classKey: "wizard", progression: "full" as const, level: 2 },
    ];
    expect(multiclassCasterLevel2014(contribs)).toBe(3);
    expect(spellSlots2014(contribs)).toEqual([4, 2, 0, 0, 0, 0, 0, 0, 0]);

    const entity = withClassLevels(makeCharacter({ int: 16, cha: 14 }), [
      ["paladin", 3],
      ["wizard", 2],
    ]);
    const { built } = evaluate(entity, PACK_OPTIONS);
    expect(built.spellSlots).toEqual([4, 2, 0, 0, 0, 0, 0, 0, 0]);
    expect(built.pactSlots).toBeNull();

    // Paladin 1 / Wizard 2: Paladin 1 has not unlocked Spellcasting yet -> Wizard 2 single-class slots.
    const pal1Wiz2 = setClassLevel2014(entity, "paladin", 1, PACK_OPTIONS);
    const { built: builtPal1 } = evaluate(pal1Wiz2, PACK_OPTIONS);
    expect(builtPal1.spellcasting.map((s) => s.classKey)).toEqual(["wizard"]);
    expect(builtPal1.spellSlots).toEqual([3, 0, 0, 0, 0, 0, 0, 0, 0]);
  });

  it("truncates third-caster levels in multiclass caster level", () => {
    const contribs = [
      { classKey: "eldritch-knight", progression: "third" as const, level: 4 },
      { classKey: "wizard", progression: "full" as const, level: 2 },
    ];
    expect(multiclassCasterLevel2014(contribs)).toBe(3);
    expect(spellSlots2014(contribs)).toEqual([4, 2, 0, 0, 0, 0, 0, 0, 0]);

    const entity = withClassLevels(makeCharacter({ int: 14 }), [
      ["eldritch-knight", 4],
      ["wizard", 2],
    ]);
    expect(evaluate(entity, PACK_OPTIONS).built.spellSlots).toEqual([4, 2, 0, 0, 0, 0, 0, 0, 0]);
  });

  it("Spec scenario: Warlock 5 / Sorcerer 3 keeps Sorcerer spellSlots separate from Warlock pactSlots", () => {
    const contribs = [
      { classKey: "warlock", progression: "pact" as const, level: 5 },
      { classKey: "sorcerer", progression: "full" as const, level: 3 },
    ];
    expect(spellSlots2014(contribs)).toEqual([4, 2, 0, 0, 0, 0, 0, 0, 0]);
    expect(pactSlots2014(contribs)).toEqual({ count: 2, level: 3 });

    const entity = withClassLevels(makeCharacter({ cha: 16 }), [
      ["warlock", 5],
      ["sorcerer", 3],
    ]);
    const { built } = evaluate(entity, PACK_OPTIONS);
    expect(built.spellSlots).toEqual([4, 2, 0, 0, 0, 0, 0, 0, 0]);
    expect(built.pactSlots).toEqual({ count: 2, level: 3 });
  });
});

describe("knownMode, prepared spells (ORC-120), and structured invocation metadata", () => {
  it("supports all three knownMode values: all (Cleric/Paladin), acquire (Wizard), and schedule (Sorcerer)", () => {
    const cleric = withClassLevels(makeCharacter({ wis: 16 }), [["cleric", 3]]);
    const clericCasting = evaluate2014(cleric, PACK_OPTIONS).built.spellcasting[0];
    expect(clericCasting).toMatchObject({ knownMode: "all", preparedFactor: 1, preparedCount: 6, maxSpellLevel: 2, alwaysPrepared: ["bless", "cure-wounds"] });
    expect(clericCasting.spells).toContain("guiding-bolt");
    expect(clericCasting.spells).toContain("spiritual-weapon");
    expect(clericCasting.spells).not.toContain("spirit-guardians");

    const paladin = withClassLevels(makeCharacter({ cha: 14 }), [["paladin", 5]]);
    const paladinCasting = evaluate2014(paladin, PACK_OPTIONS).built.spellcasting[0];
    expect(paladinCasting).toMatchObject({ knownMode: "all", preparedFactor: 2, preparedCount: 4 });
    expect(paladinCasting.spells).toContain("branding-smite");

    const sorcerer = withClassLevels(makeCharacter({ cha: 16 }), [["sorcerer", 3]]);
    const sorcCasting = evaluate2014(sorcerer, PACK_OPTIONS).built.spellcasting[0];
    expect(sorcCasting.knownMode).toBe("schedule");
    expect(sorcCasting.preparedCount).toBeUndefined();
    expect(sorcCasting.spells).toEqual(["magic-missile", "shield", "misty-step"]);
  });

  it("round-trips fighter-3-wizard-2 prepared spells directly on Entity2014 and Built2014 (ORC-120)", () => {
    const expectedPrepared = ["alarm", "charm-person", "burning-hands", "color-spray"];
    let entity = withClassLevels(makeCharacter({ str: 16, int: 14 }), [
      ["fighter", 3],
      ["wizard", 2],
    ]);

    entity = setPreparedSpells(entity, "wizard", [...expectedPrepared, "alarm"]);
    expect(getPreparedSpells(entity, "wizard")).toEqual(expectedPrepared);
    expect(entity.values?.preparedSpells?.wizard).toEqual(expectedPrepared);

    const { built } = evaluate(entity, PACK_OPTIONS);
    const wiz = built.spellcasting.find((s) => s.classKey === "wizard");
    expect(wiz?.knownMode).toBe("acquire");
    expect(wiz?.preparedCount).toBe(4);
    expect(wiz?.spellbook).toEqual(["alarm", "charm-person", "burning-hands", "color-spray", "detect-magic", "magic-missile"]);
    expect(wiz?.prepared).toEqual(expectedPrepared);
    expect(built.preparedSpells.wizard).toEqual(expectedPrepared);

    const toggledOff = togglePreparedSpell(entity, "wizard", "alarm");
    expect(getPreparedSpells(toggledOff, "wizard")).toEqual(["charm-person", "burning-hands", "color-spray"]);
    const toggledOn = togglePreparedSpell(toggledOff, "wizard", "magic-missile");
    expect(evaluate(toggledOn, PACK_OPTIONS).built.spellcasting[0].prepared).toEqual(["charm-person", "burning-hands", "color-spray", "magic-missile"]);

    const viaSetValue = setValue(entity, "preparedSpells", { wizard: expectedPrepared });
    expect(evaluate(viaSetValue, PACK_OPTIONS).built.spellcasting[0].prepared).toEqual(expectedPrepared);
  });

  it("tracks structured invocation costs, atWill, and ritualOnly with zero qualifier regexes", () => {
    const entity = withClassLevels(makeCharacter({ cha: 16 }), [["warlock", 7]]);
    const warlock = evaluate(entity, PACK_OPTIONS).built.spellcasting[0];
    expect(warlock.atWill).toEqual(["disguise-self"]);
    expect(warlock.ritualOnly).toEqual(["find-familiar"]);

    const disguise = warlock.specialSpells.find((s) => s.spell === "disguise-self");
    expect(disguise?.invocationCost).toEqual({ featureId: "mask-of-many-faces", featureName: "Mask of Many Faces", usesPactSlot: false });
    expect(disguise?.atWill).toBe(true);

    const polymorph = warlock.specialSpells.find((s) => s.spell === "polymorph");
    expect(polymorph?.invocationCost).toEqual({
      featureId: "sculptor-of-flesh",
      featureName: "Sculptor of Flesh",
      usesPactSlot: true,
      uses: { amount: 1, recharge: "long-rest" },
    });
    expect(polymorph?.castNote).toBe("1/long rest using a Warlock spell slot");
  });
});

describe("Innate spells (ORC-494, ORC-509 gap 1)", () => {
  it("Spec scenario: Level 5 Tiefling with Charisma 14 gets Thaumaturgy, 2nd-level Hellish Rebuke, and Darkness with DC 13 and +5 attack", () => {
    let entity = withClassLevels(makeCharacter({ cha: 14 }), [["fighter", 5]]);
    entity = select2014(entity, ["race"], "tiefling", PACK_OPTIONS);

    const { built } = evaluate(entity, PACK_OPTIONS);
    expect(built.proficiencyBonus).toBe(3);
    expect(built.innateSpells).toEqual([
      { spell: "thaumaturgy", source: "tiefling", ability: "cha", saveDc: 13, attackBonus: 5, atWill: true },
      {
        spell: "hellish-rebuke",
        source: "tiefling",
        ability: "cha",
        saveDc: 13,
        attackBonus: 5,
        castLevel: 2,
        uses: { amount: 1, recharge: "long-rest" },
        castNote: "Cast as a 2nd-level spell",
      },
      { spell: "darkness", source: "tiefling", ability: "cha", saveDc: 13, attackBonus: 5, uses: { amount: 1, recharge: "long-rest" } },
    ]);

    expect(evaluate(setClassLevel(entity, "fighter", 1, PACK_OPTIONS), PACK_OPTIONS).built.innateSpells.map((s) => s.spell)).toEqual(["thaumaturgy"]);
    expect(evaluate(setClassLevel(entity, "fighter", 3, PACK_OPTIONS), PACK_OPTIONS).built.innateSpells.map((s) => s.spell)).toEqual([
      "thaumaturgy",
      "hellish-rebuke",
    ]);
  });

  it("supports Drow racial innate spells and Magic Initiate feat innate spells", () => {
    let entity = withClassLevels(makeCharacter({ cha: 16, wis: 14 }), [["fighter", 5]]);
    entity = select2014(entity, ["race"], "drow", PACK_OPTIONS);
    entity = select2014(entity, ["feats"], "magic-initiate-cleric", PACK_OPTIONS);

    const { built } = evaluate(entity, PACK_OPTIONS);
    const drowSpells = built.innateSpells.filter((s) => s.source === "drow");
    expect(drowSpells.map((s) => s.spell)).toEqual(["dancing-lights", "faerie-fire", "darkness"]);
    expect(drowSpells[1].saveDc).toBe(14);

    const featSpells = built.innateSpells.filter((s) => s.source === "magic-initiate-cleric");
    expect(featSpells.map((s) => s.spell)).toEqual(["sacred-flame", "bless"]);
    expect(featSpells[0]).toMatchObject({ saveDc: 13, attackBonus: 5 });
  });
});

describe("Structured cantrip attacks (ORC-509, ORC-540)", () => {
  it("Spec scenario: Warlock 5 with Eldritch Blast, Charisma 18, and Agonizing Blast reports 2 beams of 1d10 + 4 force damage", () => {
    let entity = withClassLevels(makeCharacter({ cha: 18 }), [["warlock", 5]]);
    entity = select2014(entity, ["feats"], "agonizing-blast", PACK_OPTIONS);

    const { built } = evaluate(entity, PACK_OPTIONS);
    expect(built.cantripAttacks).toEqual([
      {
        key: "eldritch-blast",
        name: "Eldritch Blast",
        source: "warlock",
        attackType: "ranged",
        attackBonus: 7,
        damage: "1d10 + 4",
        damageDice: "1d10",
        damageModifier: 4,
        damageType: "force",
        beams: 2,
      },
    ]);

    expect([1, 4, 5, 11, 17].map((lvl) => cantripTier2014(lvl))).toEqual([1, 1, 2, 3, 4]);
    expect(evaluate(setClassLevel2014(entity, "warlock", 1, PACK_OPTIONS), PACK_OPTIONS).built.cantripAttacks[0].beams).toBe(1);
    expect(evaluate(setClassLevel2014(entity, "warlock", 11, PACK_OPTIONS), PACK_OPTIONS).built.cantripAttacks[0].beams).toBe(3);
    expect(evaluate(setClassLevel2014(entity, "warlock", 17, PACK_OPTIONS), PACK_OPTIONS).built.cantripAttacks[0].beams).toBe(4);

    const lowCha = setAbilityScores(entity, { str: 10, dex: 10, con: 10, int: 10, wis: 10, cha: 8 });
    expect(evaluate(lowCha, PACK_OPTIONS).built.cantripAttacks[0].damage).toBe("1d10 - 1");
  });

  it("scales dice cantrips by total character level and emits rows for racial and feat cantrips", () => {
    let entity = withClassLevels(makeCharacter({ int: 16, wis: 14 }), [["fighter", 5]]);
    entity = select2014(entity, ["race"], "high-elf", PACK_OPTIONS);
    entity = select2014(entity, ["feats"], "magic-initiate-cleric", PACK_OPTIONS);

    const { built } = evaluate(entity, PACK_OPTIONS);
    expect(built.cantripAttacks).toEqual([
      {
        key: "fire-bolt",
        name: "Fire Bolt",
        source: "high-elf",
        attackType: "ranged",
        attackBonus: 6,
        damage: "2d10",
        damageDice: "2d10",
        damageModifier: 0,
        damageType: "fire",
      },
      {
        key: "sacred-flame",
        name: "Sacred Flame",
        source: "magic-initiate-cleric",
        save: "dex",
        saveDc: 13,
        damage: "2d8",
        damageDice: "2d8",
        damageModifier: 0,
        damageType: "radiant",
      },
    ]);

    const wiz = withClassLevels(makeCharacter({ int: 16 }), [["wizard", 11]]);
    const wizAttacks = evaluate(wiz, PACK_OPTIONS).built.cantripAttacks;
    expect(wizAttacks).toHaveLength(1);
    expect(wizAttacks[0]).toMatchObject({ key: "fire-bolt", damage: "3d10", damageType: "fire" });
  });
});

describe("Mystic Arcanum across SRD 5.1 and enabled user packs (ORC-494)", () => {
  const customWarlockSpell: SpellRecord2014 = {
    key: "void-collapse",
    name: "Void Collapse",
    level: 6,
    school: "evocation",
    castingTime: "1 action",
    range: "120 feet",
    components: { verbal: true, somatic: true, material: false },
    duration: "Instantaneous",
    concentration: false,
    ritual: false,
    description: "A rift of crushing void opens at a point you choose within range.",
    classes: ["warlock"],
  };

  const homebrewSpellPack = makeTestPack("homebrew-warlock-spells", { spells: [customWarlockSpell] });
  const multiPackOptions = { rules: "2014" as const, packs: [SPELLCASTING_TEST_PACK, homebrewSpellPack] };

  it("Spec scenario: Warlock 11 Mystic Arcanum (6th level) offers both SRD 5.1 and enabled pack spells", () => {
    let entity = withClassLevels(makeCharacter({ cha: 18 }), [["warlock", 10]], multiPackOptions);
    expect(evaluate(entity, multiPackOptions).selections.find((s) => s.key === "mystic-arcanum-spell-level-6")).toBeUndefined();

    entity = setClassLevel2014(entity, "warlock", 11, multiPackOptions);
    const arcanum = evaluate(entity, multiPackOptions).selections.find((s) => s.key === "mystic-arcanum-spell-level-6");
    expect(arcanum).toBeDefined();
    const optionKeys = arcanum!.options.map((o) => o.key);
    expect(optionKeys).toContain("circle-of-death");
    expect(optionKeys).toContain("mass-suggestion");
    expect(optionKeys).toContain("void-collapse");
    expect(optionKeys).not.toContain("heal");

    const picked = select(entity, ["class", "warlock", "levels", "level-11", "mystic-arcanum-spell-level-6"], "void-collapse", multiPackOptions);
    const warlockCasting = evaluate(picked, multiPackOptions).built.spellcasting[0];
    expect(warlockCasting.specialSpells.find((s) => s.spell === "void-collapse")).toEqual({
      spell: "void-collapse",
      source: "mystic-arcanum-spell-level-6",
      level: 6,
      uses: { amount: 1, recharge: "long-rest" },
      mysticArcanumLevel: 6,
      castNote: "1/long rest (no spell slot)",
    });

    const list = classSpellList2014(contentFor2014(multiPackOptions), "warlock", 6);
    expect(list.some((s) => s.key === "void-collapse")).toBe(true);
    expect(list.some((s) => s.key === "eldritch-blast")).toBe(true);
  });

  it("gates Mystic Arcanum modifiers on Warlock class level for imported/un-cleaned entities", () => {
    const arcanum11 = { key: "level-11", selections: [{ key: "mystic-arcanum-spell-level-6", option: { key: "circle-of-death" } }] };
    const warlockWith = (levels: Array<{ key: string; selections?: { key: string; option: { key: string } }[] }>): Entity2014 => ({
      selections: [{ key: "class", options: [{ key: "warlock", selections: [{ key: "levels", options: levels }] }] }],
    });
    // Put level-11 (with a 6th-level arcanum pick) before levels 1..5 so the option is active while classLevels.warlock === 5.
    const at5 = evaluate(warlockWith([arcanum11, ...Array.from({ length: 5 }, (_, i) => ({ key: `level-${i + 1}` }))]), PACK_OPTIONS);
    expect(at5.built.classLevels.warlock).toBe(5);
    expect(at5.problems.filter((p) => p.kind === "unknown-choice")).toEqual([]);
    expect(at5.built.spellcasting[0].specialSpells.some((s) => s.spell === "circle-of-death")).toBe(false);

    const at11 = evaluate(warlockWith([...Array.from({ length: 10 }, (_, i) => ({ key: `level-${i + 1}` })), arcanum11]), PACK_OPTIONS);
    expect(at11.problems).toEqual([]);
    expect(at11.built.spellcasting[0].specialSpells.some((s) => s.spell === "circle-of-death")).toBe(true);
  });
});

describe("Magic-item attunement with spellcasting and innate spells (cycle regression)", () => {
  const attune = (entity: Entity2014, key: string): Entity2014 =>
    select2014(select2014(entity, ["other-magic-items"], key, PACK_OPTIONS), ["other-magic-items", key, "attuned"], "yes", PACK_OPTIONS);

  it("applies Wand of the War Mage +1 and Robe of the Archmagi bonuses to a Wizard with no DependencyCycleError", () => {
    let wizard = withClassLevels(makeCharacter({ int: 16 }), [["wizard", 5]]);
    wizard = attune(attune(wizard, "wand-of-the-war-mage-1"), "robe-of-the-archmagi");

    const { built, problems } = evaluate(wizard, PACK_OPTIONS);
    expect(problems).toEqual([]);
    expect(built.attunedItems).toEqual(["wand-of-the-war-mage-1", "robe-of-the-archmagi"]);
    expect(built.spellcasting[0]).toMatchObject({ attackBonus: 9, saveDc: 16 });
    expect(built.cantripAttacks[0]).toMatchObject({ key: "fire-bolt", attackBonus: 9 });
  });

  it("lets a Tiefling Fighter with innate spells attune to Wand of the War Mage +1 and applies +1 to innateSpells and cantripAttacks", () => {
    let fighter = withClassLevels(makeCharacter({ cha: 14 }), [["fighter", 5]]);
    fighter = attune(select2014(fighter, ["race"], "tiefling", PACK_OPTIONS), "wand-of-the-war-mage-1");

    const baseEval = evaluate(fighter, PACK_OPTIONS);
    expect(baseEval.problems).toEqual([]);
    expect(baseEval.built.attunedItems).toEqual(["wand-of-the-war-mage-1"]);
    expect(baseEval.built.innateSpells.every((s) => s.attackBonus === 6 && s.saveDc === 13)).toBe(true);

    const cantripEval = evaluate(select2014(fighter, ["feats"], "spell-sniper-fire-bolt", PACK_OPTIONS), PACK_OPTIONS);
    expect(cantripEval.problems).toEqual([]);
    expect(cantripEval.built.cantripAttacks).toMatchObject([{ key: "fire-bolt", attackBonus: 6 }]);
  });
});
