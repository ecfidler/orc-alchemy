import { describe, expect, it } from "vitest";
import { seededRandom } from "../core/autofill.ts";
import { MutationError } from "../core/mutations.ts";
import { setHitPointsMethod, setLevelHitPoints } from "../facade.ts";
import { CURRENT_VERSION, FORMAT } from "../format/schema.ts";
import { type Pack2014, RECORD_TYPES_2014 } from "../format/srd51-schema.ts";
import {
  ABILITY_CAP_2014,
  addClass2014,
  averageHitPoints2014,
  contentFor2014,
  type Entity2014,
  evaluate2014,
  getRecord2014,
  isMonstersLoaded2014,
  isSrd51Loaded,
  listRecords2014,
  loadMonsters2014,
  loadSrd51,
  NATURAL_ARMOR_LIZARDFOLK,
  NATURAL_ARMOR_TORTLE,
  POINT_BUDGET_2014,
  POINT_COSTS_2014,
  pointCost2014,
  previewChange2014,
  removeClass2014,
  replaceClass2014,
  resetMonsters2014ForTest,
  resetSrd51ForTest,
  roll4d6DropLowest,
  STANDARD_ARRAY_2014,
  select2014,
  setAbilityScores,
  setClassLevel2014,
  setValue2014,
  srd51Catalogs,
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

const TEST_CLASSES_PACK = makeTestPack("test-classes", {
  classes: [
    {
      key: "fighter",
      name: "Fighter",
      hitDie: 10,
      savingThrowProficiencies: ["str", "con"],
      weaponProficiencies: ["simple", "martial"],
      armorProficiencies: ["light", "medium", "heavy", "shield"],
    },
    {
      key: "wizard",
      name: "Wizard",
      hitDie: 6,
      savingThrowProficiencies: ["int", "wis"],
    },
    {
      key: "paladin",
      name: "Paladin",
      hitDie: 10,
    },
  ],
  races: [
    {
      key: "lizardfolk-tortle-hybrid",
      name: "Armored Hybrid",
      size: "medium",
      speed: 30,
      armorClassFormulas: [
        { ...NATURAL_ARMOR_LIZARDFOLK, abilities: [...NATURAL_ARMOR_LIZARDFOLK.abilities] },
        { ...NATURAL_ARMOR_TORTLE, abilities: [...NATURAL_ARMOR_TORTLE.abilities] },
      ],
    },
    {
      key: "dragonborn-test",
      name: "Red Dragonborn",
      size: "medium",
      speed: 30,
      specialAttacks: [
        {
          key: "breath-weapon-cone",
          name: "Breath Weapon (Cone)",
          source: "dragonborn-test",
          kind: "area",
          damage: "3d6",
          damageType: "fire",
          save: "dex",
          saveDc: 13,
          halfOnSave: true,
          area: { shape: "cone", size: 15 },
        },
        {
          key: "breath-weapon-line",
          name: "Breath Weapon (Line)",
          source: "dragonborn-test",
          kind: "area",
          damage: "3d6",
          damageType: "lightning",
          save: "dex",
          saveDc: 13,
          area: { shape: "line", size: 30, width: 5 },
        },
        {
          key: "thunder-cube",
          name: "Thunder Cube",
          source: "dragonborn-test",
          kind: "area",
          area: { shape: "cube", size: 15 },
        },
        {
          key: "flame-sphere",
          name: "Flame Sphere",
          source: "dragonborn-test",
          kind: "area",
          area: { shape: "sphere", size: 20, range: 150 },
        },
        {
          key: "flame-pillar",
          name: "Flame Pillar",
          source: "dragonborn-test",
          kind: "area",
          area: { shape: "cylinder", size: 10, height: 40, range: 60 },
        },
        {
          key: "bite-attack",
          name: "Bite",
          source: "dragonborn-test",
          kind: "melee",
          attackBonus: 5,
          reach: 5,
          damage: "1d6+3",
          damageType: "piercing",
        },
        {
          key: "radiant-bolt",
          name: "Radiant Bolt",
          source: "dragonborn-test",
          kind: "ranged",
          attackBonus: 6,
          range: [30, 120],
          damage: "1d8+3",
          damageType: "radiant",
        },
      ],
    },
  ],
  feats: [
    {
      key: "two-weapon-fighting-style",
      name: "Two-Weapon Fighting",
      twoWeaponFighting: true,
    },
    {
      key: "asi-str-2",
      name: "Strength +2",
      abilityIncreases: [{ ability: "str", amount: 2 }],
    },
    {
      key: "epic-str-2",
      name: "Epic Strength +2",
      abilityIncreases: [{ ability: "str", amount: 2, max: 22 }],
    },
  ],
});

describe("rules2014 base rules, HP, AC, and attacks", () => {
  it("computes level 5 Fighter with 16 CON on average HP (d10)", () => {
    let entity: Entity2014 = { selections: [] };
    entity = setAbilityScores(entity, { str: 16, dex: 12, con: 16, int: 10, wis: 10, cha: 8 }, "manual-entry");
    entity = addClass2014(entity, "fighter", { rules: "2014", packs: [TEST_CLASSES_PACK] });
    entity = setClassLevel2014(entity, "fighter", 5, { rules: "2014", packs: [TEST_CLASSES_PACK] });

    const { built, problems } = evaluate2014(entity, { rules: "2014", packs: [TEST_CLASSES_PACK] });
    expect(problems).toEqual([]);
    expect(averageHitPoints2014(10)).toBe(6);
    expect(built.totalLevel).toBe(5);
    expect(built.proficiencyBonus).toBe(3);
    expect(built.maxHitPoints).toBe(49);
    expect(built.classHitPoints).toEqual({ fighter: 49 });
    expect(built.hitPointDice).toEqual({ d10: 5 });
    expect(built.hitPointsPerLevel).toEqual([
      { classKey: "fighter", level: 1, die: 10, base: 10, conModifier: 3, total: 13 },
      { classKey: "fighter", level: 2, die: 10, base: 6, conModifier: 3, total: 9 },
      { classKey: "fighter", level: 3, die: 10, base: 6, conModifier: 3, total: 9 },
      { classKey: "fighter", level: 4, die: 10, base: 6, conModifier: 3, total: 9 },
      { classKey: "fighter", level: 5, die: 10, base: 6, conModifier: 3, total: 9 },
    ]);
  });

  it("supports rolled HP, multiclass Hit Dice aggregation, and min 1 HP per level", () => {
    const opts = { rules: "2014" as const, packs: [TEST_CLASSES_PACK] };
    let entity: Entity2014 = { selections: [] };
    entity = setAbilityScores(entity, { str: 10, dex: 10, con: 6, int: 14, wis: 10, cha: 10 }, "manual-entry");
    entity = addClass2014(entity, "fighter", opts);
    entity = setClassLevel2014(entity, "fighter", 2, opts);
    entity = addClass2014(entity, "wizard", opts);
    entity = setHitPointsMethod(entity, "rolled");
    entity = setLevelHitPoints(entity, "fighter", 2, 1);
    entity = setLevelHitPoints(entity, "wizard", 1, 2);

    const { built } = evaluate2014(entity, opts);
    expect(built.abilityModifiers.con).toBe(-2);
    // Fighter L1: max(1, 10 - 2) = 8; Fighter L2: max(1, 1 - 2) = 1; Wizard L1 (multiclass): max(1, 2 - 2) = 1.
    expect(built.maxHitPoints).toBe(10);
    expect(built.classHitPoints).toEqual({ fighter: 9, wizard: 1 });
    expect(built.hitPointDice).toEqual({ d10: 2, d6: 1 });
  });

  it("lists both Lizardfolk (13 + DEX) and Tortle (17) natural armor and Tortle wins at DEX 14, 18, and 20", () => {
    const opts = { rules: "2014" as const, packs: [TEST_CLASSES_PACK] };
    for (const [dex, expectedLizard] of [
      [14, 15],
      [18, 17],
      [20, 18],
    ] as const) {
      let entity: Entity2014 = { selections: [] };
      entity = setAbilityScores(entity, { str: 10, dex, con: 10, int: 10, wis: 10, cha: 10 }, "manual-entry");
      entity = select2014(entity, ["race"], "lizardfolk-tortle-hybrid", opts);

      const { built } = evaluate2014(entity, opts);
      const lizard = built.armorClassOptions.find((o) => o.key === NATURAL_ARMOR_LIZARDFOLK.key);
      const tortle = built.armorClassOptions.find((o) => o.key === NATURAL_ARMOR_TORTLE.key);
      expect(lizard).toMatchObject({ key: NATURAL_ARMOR_LIZARDFOLK.key, armor: null, shield: null, ac: expectedLizard });
      expect(tortle).toMatchObject({ key: NATURAL_ARMOR_TORTLE.key, armor: null, shield: null, ac: 17 });
      expect(built.armorClassFormula).toBe(NATURAL_ARMOR_TORTLE.key);
      expect(built.baseArmorClass).toBe(17);
      expect(built.armorClass).toBe(17);
    }
  });

  it("supports multiselect armor carrying multiple armors + shield, values overrides, and null unequip", () => {
    let entity: Entity2014 = { selections: [] };
    entity = setAbilityScores(entity, { str: 14, dex: 14, con: 10, int: 10, wis: 10, cha: 10 }, "manual-entry");
    entity = select2014(entity, ["armor"], "hide");
    entity = select2014(entity, ["armor"], "chain-mail");
    entity = select2014(entity, ["armor"], "shield");
    entity = select2014(entity, ["other-magic-items"], "cloak-of-protection");
    entity = select2014(entity, ["other-magic-items", "cloak-of-protection", "attuned"], "yes");

    const { built, selections } = evaluate2014(entity);
    const armorSel = selections.find((s) => s.key === "armor");
    expect(armorSel?.multiselect).toBe(true);
    expect(armorSel?.options).toHaveLength(14);
    expect(selections.some((s) => s.key === "shield")).toBe(false);
    expect(built.inventory.find((i) => i.key === "shield")?.list).toBe("armor");
    expect(built.wornArmor).toBe("chain-mail");
    expect(built.shield).toBe("shield");
    expect(built.armorClass).toBe(19);
    // Enumerates all armor/shield pairs: unarmored, hide, chain-mail x (none, shield).
    expect(built.armorClassOptions.some((o) => o.armor === "hide" && o.shield === null && o.ac === 15)).toBe(true);
    expect(built.armorClassOptions.some((o) => o.armor === "hide" && o.shield === "shield" && o.ac === 17)).toBe(true);
    expect(built.armorClassOptions.some((o) => o.armor === "chain-mail" && o.shield === null && o.ac === 17)).toBe(true);
    expect(built.armorClassOptions.some((o) => o.armor === "chain-mail" && o.shield === "shield" && o.ac === 19)).toBe(true);

    // values.wornArmor alone is the full worn pair: the missing shield is no shield.
    const overridden = setValue2014(entity, "wornArmor", "hide");
    expect(evaluate2014(overridden).built.wornArmor).toBe("hide");
    expect(evaluate2014(overridden).built.armorClass).toBe(15);

    // values.wornArmor: null and values.wieldedShield: null unequip selected armor/shield.
    const unequipped = setValue2014(setValue2014(entity, "wornArmor", null), "wieldedShield", null);
    const unequippedBuilt = evaluate2014(unequipped).built;
    expect(unequippedBuilt.wornArmor).toBeNull();
    expect(unequippedBuilt.shield).toBeNull();
    // Unarmored 10 + 2 DEX + 1 Cloak of Protection = 13.
    expect(unequippedBuilt.armorClass).toBe(13);
  });

  it("computes Longsword versatile 1d10 and the off-hand line of a Dagger, and stored hands change no damage", () => {
    let entity: Entity2014 = { selections: [], values: { mainHandWeapon: "longsword", offHandWeapon: "dagger" } };
    entity = setAbilityScores(entity, { str: 16, dex: 14, con: 10, int: 10, wis: 10, cha: 10 }, "manual-entry");
    entity = addClass2014(entity, "fighter", { rules: "2014", packs: [TEST_CLASSES_PACK] });
    entity = select2014(entity, ["weapons"], "longsword", { rules: "2014", packs: [TEST_CLASSES_PACK] });
    entity = select2014(entity, ["weapons"], "dagger", { rules: "2014", packs: [TEST_CLASSES_PACK] });

    const { built } = evaluate2014(entity, { rules: "2014", packs: [TEST_CLASSES_PACK] });
    const longsword = built.weaponAttacks.find((a) => a.key === "longsword");
    const dagger = built.weaponAttacks.find((a) => a.key === "dagger");

    expect(longsword).toMatchObject({
      key: "longsword",
      name: "Longsword",
      attackBonus: 5,
      damageDice: "1d8",
      damageModifier: 3,
      damage: "1d8+3",
      versatileDice: "1d10",
      versatileDamage: "1d10+3",
      damageType: "slashing",
      proficient: true,
    });
    expect(dagger).toMatchObject({
      key: "dagger",
      name: "Dagger",
      attackBonus: 5,
      damageDice: "1d4",
      damageModifier: 3,
      damage: "1d4+3",
      offHandDamage: "1d4",
      offHandDamageModifier: 0,
      damageType: "piercing",
      proficient: true,
    });

    // Enable Two-Weapon Fighting: positive modifier now adds to off-hand Dagger damage.
    const withTwf = select2014(entity, ["feats"], "two-weapon-fighting-style", { rules: "2014", packs: [TEST_CLASSES_PACK] });
    const builtTwf = evaluate2014(withTwf, { rules: "2014", packs: [TEST_CLASSES_PACK] }).built;
    const daggerTwf = builtTwf.weaponAttacks.find((a) => a.key === "dagger");
    expect(daggerTwf?.damage).toBe("1d4+3");
    expect(daggerTwf?.offHandDamage).toBe("1d4+3");

    // Negative modifier still applies to off-hand damage even without Two-Weapon Fighting.
    const weakEntity = setAbilityScores(entity, { str: 8, dex: 8, con: 10, int: 10, wis: 10, cha: 10 }, "manual-entry");
    const weakDagger = evaluate2014(weakEntity, { rules: "2014", packs: [TEST_CLASSES_PACK] }).built.weaponAttacks.find((a) => a.key === "dagger");
    expect(weakDagger?.damage).toBe("1d4-1");
    expect(weakDagger?.offHandDamage).toBe("1d4-1");
  });

  it("applies magic weapon attack and damage bonuses", () => {
    const opts = { rules: "2014" as const, packs: [TEST_CLASSES_PACK] };
    let entity: Entity2014 = { selections: [] };
    entity = setAbilityScores(entity, { str: 14, dex: 10, con: 10, int: 10, wis: 10, cha: 10 }, "manual-entry");
    entity = addClass2014(entity, "fighter", opts);
    entity = addClass2014(entity, "wizard", opts);
    entity = select2014(entity, ["magic-weapons"], "staff-of-power", opts);
    entity = select2014(entity, ["magic-weapons", "staff-of-power", "attuned"], "yes", opts);

    const { built } = evaluate2014(entity, opts);
    const staff = built.weaponAttacks.find((a) => a.key === "staff-of-power");
    // STR +2, proficiency +2, magic +2 => +6 attack; 1d6+4 damage, versatile 1d8+4.
    expect(staff).toMatchObject({
      attackBonus: 6,
      damage: "1d6+4",
      versatileDamage: "1d8+4",
      magicBonus: 2,
    });
  });

  it("emits typed melee, ranged, and area special attacks (cone, line, cube, sphere, cylinder)", () => {
    let entity: Entity2014 = { selections: [] };
    entity = select2014(entity, ["race"], "dragonborn-test", { rules: "2014", packs: [TEST_CLASSES_PACK] });

    const { built } = evaluate2014(entity, { rules: "2014", packs: [TEST_CLASSES_PACK] });
    expect(built.specialAttacks).toHaveLength(7);
    const areaShapes = built.specialAttacks.filter((a) => a.kind === "area").map((a) => a.area.shape);
    expect(areaShapes).toEqual(["cone", "line", "cube", "sphere", "cylinder"]);
    expect(built.specialAttacks.find((a) => a.kind === "melee")).toMatchObject({ key: "bite-attack", reach: 5 });
    expect(built.specialAttacks.find((a) => a.kind === "ranged")).toMatchObject({ key: "radiant-bolt", range: [30, 120] });
  });

  it("throws MutationError in setAbilityScores for manual scores outside 1..30 and invalid methods", () => {
    const empty: Entity2014 = { selections: [] };
    expect(() => setAbilityScores(empty, { str: 31, dex: 10, con: 10, int: 10, wis: 10, cha: 10 }, "manual-entry")).toThrow(MutationError);
    expect(() => setAbilityScores(empty, { str: 0, dex: 10, con: 10, int: 10, wis: 10, cha: 10 }, "manual-entry")).toThrow(MutationError);
    expect(() => setAbilityScores(empty, { str: 15, dex: 15, con: 15, int: 15, wis: 15, cha: 15 }, "point-buy")).toThrow(MutationError);
    expect(() => setAbilityScores(empty, { str: 16, dex: 10, con: 10, int: 10, wis: 10, cha: 8 }, "point-buy")).toThrow(MutationError);
    expect(() => setAbilityScores(empty, { str: 15, dex: 14, con: 13, int: 12, wis: 10, cha: 10 }, "standard-scores")).toThrow(MutationError);

    expect(STANDARD_ARRAY_2014).toEqual([15, 14, 13, 12, 10, 8]);
    expect(POINT_BUDGET_2014).toBe(27);
    expect(POINT_COSTS_2014[15]).toBe(9);
    expect(pointCost2014({ str: 15, dex: 15, con: 15, int: 8, wis: 8, cha: 8 })).toBe(27);
    expect(pointCost2014({ str: 16, dex: 8, con: 8, int: 8, wis: 8, cha: 8 })).toBeNull();

    const standard = setAbilityScores(empty, { str: 15, dex: 14, con: 13, int: 12, wis: 10, cha: 8 }, "standard-scores");
    expect(evaluate2014(standard).built.abilities.str).toBe(15);

    const pointBuy = setAbilityScores(empty, { str: 15, dex: 15, con: 15, int: 8, wis: 8, cha: 8 }, "point-buy");
    expect(evaluate2014(pointBuy).problems).toEqual([]);
  });

  it("clamps imported out-of-range ability scores to 1..30 and reports structured problems", () => {
    const imported: Entity2014 = {
      selections: [
        {
          key: "ability-scores",
          option: { key: "manual-entry", value: { str: 0, dex: 35, con: 12, int: 10, wis: 10, cha: 10 } },
        },
      ],
    };
    const { built, problems } = evaluate2014(imported);
    expect(built.baseAbilities.str).toBe(1);
    expect(built.abilities.str).toBe(1);
    expect(built.baseAbilities.dex).toBe(30);
    expect(built.abilities.dex).toBe(30);
    expect(problems).toHaveLength(2);
    expect(problems[0].path).toEqual(["ability-scores", "manual-entry", "str"]);
    expect(problems[1].path).toEqual(["ability-scores", "manual-entry", "dex"]);
  });

  it("rolls 4d6 drop lowest deterministically and enforces ASI cap 20 unless raised", () => {
    const r1 = seededRandom(42);
    const r2 = seededRandom(42);
    const rolls1 = Array.from({ length: 6 }, () => roll4d6DropLowest(r1));
    const rolls2 = Array.from({ length: 6 }, () => roll4d6DropLowest(r2));
    expect(rolls1).toEqual(rolls2);
    for (const score of rolls1) {
      expect(score).toBeGreaterThanOrEqual(3);
      expect(score).toBeLessThanOrEqual(18);
    }

    let entity: Entity2014 = setAbilityScores({ selections: [] }, { str: 19, dex: 10, con: 10, int: 10, wis: 10, cha: 10 }, "manual-entry");
    entity = select2014(entity, ["feats"], "asi-str-2", { rules: "2014", packs: [TEST_CLASSES_PACK] });
    expect(ABILITY_CAP_2014).toBe(20);
    const builtAsi = evaluate2014(entity, { rules: "2014", packs: [TEST_CLASSES_PACK] }).built;
    expect(builtAsi.abilities.str).toBe(20);
    expect(builtAsi.abilityIncreases[0]?.grant).toEqual({
      layer: "pack",
      packId: "test-classes",
      recordType: "feats",
      recordKey: "asi-str-2",
      choicePath: ["feats", "asi-str-2"],
    });

    const raised = select2014(entity, ["feats"], "epic-str-2", { rules: "2014", packs: [TEST_CLASSES_PACK] });
    expect(evaluate2014(raised, { rules: "2014", packs: [TEST_CLASSES_PACK] }).built.abilities.str).toBe(22);
  });

  it("supports lazy SRD 5.1 loading, 3-layer content precedence, bare DMV keys, and pack edition validation", async () => {
    resetSrd51ForTest();
    expect(isSrd51Loaded()).toBe(false);
    const pack = await loadSrd51();
    expect(isSrd51Loaded()).toBe(true);
    expect(pack.rules).toBe("2014");

    resetMonsters2014ForTest();
    expect(isMonstersLoaded2014()).toBe(false);
    await loadMonsters2014();
    expect(isMonstersLoaded2014()).toBe(true);

    // Bare DMV keys with no srd51: prefix.
    const longsword = getRecord2014("weapons", "longsword");
    expect(longsword?.key).toBe("longsword");
    const weapons = listRecords2014("weapons");
    expect(weapons.every((w) => !w.key.includes(":") && !w.reference.includes(":"))).toBe(true);

    // Reference catalogs.
    const catalogs = srd51Catalogs(contentFor2014());
    expect(catalogs.skills).toHaveLength(18);
    expect(catalogs.damageTypes).toHaveLength(13);
    expect(catalogs.conditions).toHaveLength(14);
    expect(catalogs.tools).toHaveLength(39);
    expect(catalogs.exhaustionLevels).toHaveLength(6);
    expect(catalogs.deathSaveRules.length).toBeGreaterThan(0);

    // 3-layer precedence: characterCustom > pack B > pack A > built-in SRD.
    const packA = makeTestPack("pack-a", {
      weapons: [{ key: "longsword", name: "Pack A Longsword", category: "martial", melee: true, ranged: false, properties: [] }],
    });
    const packB = makeTestPack("pack-b", {
      weapons: [{ key: "longsword", name: "Pack B Longsword", category: "martial", melee: true, ranged: false, properties: [] }],
    });
    const custom = makeTestPack("custom-char", {
      weapons: [{ key: "longsword", name: "Custom Longsword", category: "martial", melee: true, ranged: false, properties: [] }],
    });
    expect(getRecord2014("weapons", "longsword", { packs: [packA, packB] })?.name).toBe("Pack B Longsword");
    expect(getRecord2014("weapons", "longsword", { packs: [packA, packB], characterCustom: custom })?.name).toBe("Custom Longsword");

    // Rejects a 2024 pack passed to rules: "2014".
    const wrongPack = { ...packA, rules: "2024" } as unknown as Pack2014;
    expect(() => contentFor2014({ rules: "2014", packs: [wrongPack] })).toThrow(/2014/);
  });

  it("supports class lifecycle mutations and previewChange2014", () => {
    const opts = { rules: "2014" as const, packs: [TEST_CLASSES_PACK] };
    let entity: Entity2014 = setValue2014({ selections: [] }, "name", "Valen");
    entity = addClass2014(entity, "fighter", opts);
    entity = setClassLevel2014(entity, "fighter", 3, opts);
    entity = addClass2014(entity, "wizard", opts);

    const preview = previewChange2014(entity, { type: "removeClass", classKey: "fighter" }, opts);
    expect(preview.removedPicks.some((p) => p.optionKey === "fighter")).toBe(true);

    const replaced = replaceClass2014(entity, "fighter", "paladin", opts);
    const builtReplaced = evaluate2014(replaced, opts).built;
    expect(builtReplaced.classes).toEqual(["paladin", "wizard"]);
    expect(builtReplaced.classLevels).toEqual({ paladin: 3, wizard: 1 });

    const removed = removeClass2014(replaced, "paladin", opts);
    expect(evaluate2014(removed, opts).built.classes).toEqual(["wizard"]);
  });
});
