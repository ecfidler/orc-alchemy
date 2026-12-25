// A test for each hook of the engine.

import { describe, expect, it } from "vitest";
import { availableSelections, buildWithContributions, canChoose, findProblems } from "../../core/build.ts";
import { SRD52 } from "../built-in.ts";
import type { Entity2024 } from "../evaluate.ts";
import { loadContentPack } from "../packs.ts";
import { createTemplate } from "../template.ts";
import { loadTestPack, testClass, testPackFile } from "../testing.ts";
import { HOOKS } from "./index.ts";

const unarmoredClass = (key: string, args: Record<string, unknown>) =>
  testClass(key, { armorTraining: ["light", "shield"], effects: [{ hook: "armor-class", args }] });

describe("armor-class", () => {
  const loaded = loadTestPack([
    unarmoredClass("brute", { name: "Unarmored Defense", base: 10, abilities: ["dex", "con"] }),
    unarmoredClass("sage", { name: "Calm Defense", base: 10, abilities: ["dex", "wis"], shield: false }),
  ]);
  if (!loaded.pack) throw new Error("the test pack does not load");
  // The SRD pack gives the armor and the Shield.
  const template = createTemplate({ packs: [SRD52, loaded.pack] });

  // Dex 14: +2. Con 16: +3. Wis 12: +1.
  const build = (classKey: string, { armor, shield }: { armor?: string; shield?: boolean } = {}) => {
    const entity: Entity2024 = {
      selections: [
        { key: "ability-scores", option: { key: "manual", value: { str: 10, dex: 14, con: 16, int: 10, wis: 12, cha: 10 } } },
        { key: "class", options: [{ key: classKey, selections: [{ key: "levels", options: [{ key: "level-1" }] }] }] },
        ...(armor ? [{ key: "armor", option: { key: armor } }] : []),
        ...(shield ? [{ key: "shield", option: { key: "srd52:shield" } }] : []),
      ],
    };
    return buildWithContributions(entity, template);
  };

  it("is in the registry", () => {
    expect(HOOKS.has("armor-class")).toBe(true);
    expect(loaded.issues).toEqual([]);
  });

  it("gives the base Armor Class without armor when it is the best formula", () => {
    const { built, contributions } = build("test:brute");
    // 10 + Dex +2 + Con +3 = 15, more than 10 + Dex +2 = 12.
    expect(built.armorClass).toBe(15);
    expect(built.unarmoredArmorClass).toBe(15);
    expect(built.armorClassFormula).toBe("test:brute/unarmored-defense");
    expect(contributions.baseArmorClass).toEqual([{ name: "Unarmored Defense", source: ["class", "test:brute"], from: 0, to: 15 }]);
  });

  it("keeps a formula with a Shield when the formula allows one", () => {
    // 15 + Shield 2.
    expect(build("test:brute", { shield: true }).built.armorClass).toBe(17);
  });

  it("does not apply with armor", () => {
    // Leather Armor: 11 + Dex +2.
    const { built } = build("test:brute", { armor: "srd52:leather-armor" });
    expect(built.armorClass).toBe(13);
    expect(built.armorClassFormula).toBe("armor");
  });

  it("does not apply with a Shield when the formula does not allow one", () => {
    // 10 + Dex +2 + Wis +1 = 13.
    expect(build("test:sage").built.armorClass).toBe(13);
    // With a Shield: the base 10 + Dex +2 = 12, then the Shield +2.
    const { built } = build("test:sage", { shield: true });
    expect(built.armorClassFormula).toBe("unarmored");
    expect(built.armorClass).toBe(14);
  });

  it("takes the first formula on a tie", () => {
    // Dex 14, Con 10: 10 + 2 + 0 = 12, the same as the base calculation.
    const entity: Entity2024 = {
      selections: [
        { key: "ability-scores", option: { key: "manual", value: { str: 10, dex: 14, con: 10, int: 10, wis: 10, cha: 10 } } },
        { key: "class", options: [{ key: "test:brute", selections: [{ key: "levels", options: [{ key: "level-1" }] }] }] },
      ],
    };
    expect(buildWithContributions(entity, template).built.armorClassFormula).toBe("unarmored");
  });

  it("refuses arguments that are not valid, so the record loads without its effects", () => {
    const { issues } = loadTestPack([unarmoredClass("bad", { name: "Bad", base: "ten" })]);
    expect(issues).toEqual([
      { path: ["classes", 0, "effects", 0, "args"], message: expect.stringContaining("so the record loads without its effects"), dropped: "effects" },
    ]);
  });
});

/** A species of a test pack with one effect, at a character level. */
function speciesWith(effect: unknown) {
  const loaded = loadContentPack(
    testPackFile({
      classes: [testClass("plain")],
      species: [{ key: "thing", name: "Thing", creatureType: "humanoid", size: "medium", speed: 30, effects: [effect] }],
    }),
  );
  const template = loaded.pack && createTemplate({ packs: [loaded.pack] });
  const evalWith = (level: number, speciesSelections: Entity2024["selections"] = [], abilities?: Record<string, number>) =>
    template &&
    buildWithContributions(
      {
        selections: [
          { key: "ability-scores", option: { key: "manual", value: abilities ?? { str: 10, dex: 10, con: 14, int: 10, wis: 10, cha: 10 } } },
          {
            key: "class",
            options: [{ key: "test:plain", selections: [{ key: "levels", options: Array.from({ length: level }, (_, i) => ({ key: `level-${i + 1}` })) }] }],
          },
          { key: "species", option: { key: "test:thing", selections: speciesSelections } },
        ],
      },
      template,
    );
  const build = (level: number, speciesSelections: Entity2024["selections"] = []) => evalWith(level, speciesSelections)?.built;
  return { issues: loaded.issues, build, evalWith };
}

describe("always-prepared-spells", () => {
  const spells = [
    { spell: "test:light" },
    { spell: "test:shield", level: 3, uses: { amount: "proficiency-bonus", recover: [{ on: "long-rest", amount: "all" }] } },
  ];

  it("gives each spell from its character level, with one ability and no choice", () => {
    const { issues, build } = speciesWith({ hook: "always-prepared-spells", args: { abilities: ["wis"], spells } });
    expect(issues).toEqual([]);
    // The test pack has no spell records, so a spell has its key as its name, and no marks.
    const marks = (name: string) => ({ name, level: 0, ritual: false, concentration: false });
    // Wisdom +0 and a PB of +2: DC 10, attack bonus +2.
    const numbers = { saveDc: 10, attackBonus: 2 };
    expect(build(1)?.spells).toEqual([{ spell: "test:light", ...marks("light"), source: "test:thing", ability: "wis", ...numbers }]);
    // Level 3: the PB is +2, so two casts without a slot. Level 5: +3.
    expect(build(3)?.spells[1]).toEqual({
      spell: "test:shield",
      ...marks("shield"),
      source: "test:thing",
      ability: "wis",
      ...numbers,
      uses: { amount: 2, recover: [{ on: "long-rest", amount: "all" }] },
    });
    expect(build(5)?.spells[1].uses?.amount).toBe(3);
  });

  it("opens the ability choice for more than one ability", () => {
    const { build } = speciesWith({ hook: "always-prepared-spells", args: { abilities: ["int", "cha"], spells } });
    expect(build(1)?.spells).toEqual([]);
    expect(build(1, [{ key: "spellcasting-ability", option: { key: "cha" } }])?.spells.map((s) => s.ability)).toEqual(["cha"]);
  });

  it("marks atWill spells on the granted spell when atWill is true", () => {
    const { issues, build } = speciesWith({
      hook: "always-prepared-spells",
      args: { abilities: ["cha"], spells: [{ spell: "test:mage-armor", atWill: true }, { spell: "test:light" }] },
    });
    expect(issues).toEqual([]);
    expect(build(1)?.spells.map((s) => ({ spell: s.spell, atWill: s.atWill }))).toEqual([
      { spell: "test:mage-armor", atWill: true },
      { spell: "test:light", atWill: undefined },
    ]);
  });

  it("refuses an empty list", () => {
    expect(speciesWith({ hook: "always-prepared-spells", args: { abilities: [], spells } }).issues.map((i) => i.dropped)).toEqual(["effects"]);
  });

  it("with `class`, gives each spell from that class level, not the character level (ORC-232)", () => {
    const args = { abilities: ["wis"], class: "test:plain", spells: [{ spell: "test:shield", level: 3 }] };
    const loaded = loadContentPack(
      testPackFile({
        classes: [testClass("plain"), testClass("other")],
        species: [{ key: "thing", name: "Thing", creatureType: "humanoid", size: "medium", speed: 30, effects: [{ hook: "always-prepared-spells", args }] }],
      }),
    );
    expect(loaded.issues).toEqual([]);
    const template = loaded.pack && createTemplate({ packs: [loaded.pack] });
    const levels = (n: number) => [{ key: "levels", options: Array.from({ length: n }, (_, i) => ({ key: `level-${i + 1}` })) }];
    const spellsAt = (plain: number, other: number) =>
      template &&
      buildWithContributions(
        {
          selections: [
            {
              key: "class",
              options: [
                { key: "test:plain", selections: levels(plain) },
                { key: "test:other", selections: levels(other) },
              ],
            },
            { key: "species", option: { key: "test:thing" } },
          ],
        },
        template,
      ).built.spells.map((s) => s.spell);
    // Character level 5, but level 2 of the class: not yet.
    expect(spellsAt(2, 3)).toEqual([]);
    expect(spellsAt(3, 1)).toEqual(["test:shield"]);
  });
});

describe("skill-bonus", () => {
  const bonus = { sum: [{ read: "abilityModifiers", entry: "wis" }], min: 1 };

  it("adds the value to the skills, here Wis +0 with a minimum of +1", () => {
    const { issues, build } = speciesWith({ hook: "skill-bonus", args: { name: "Lore", skills: ["arcana", "religion"], bonus } });
    expect(issues).toEqual([]);
    // Int 10: +0, + 1. Nature stays +0.
    expect(build(1)?.skillBonuses).toMatchObject({ arcana: 1, religion: 1, nature: 0 });
  });

  it("refuses a skill that does not exist", () => {
    expect(speciesWith({ hook: "skill-bonus", args: { name: "Lore", skills: ["alchemy"], bonus } }).issues.map((i) => i.dropped)).toEqual(["effects"]);
  });
});

describe("save-bonus", () => {
  const chaMinOne = { sum: [{ read: "abilityModifiers", entry: "cha" }], min: 1 };

  it("defaults to all six abilities, clamps min: 1 for Cha <= 0, and records the named contribution", () => {
    const { issues, evalWith } = speciesWith({ hook: "save-bonus", args: { name: "Aura of Protection", bonus: chaMinOne } });
    expect(issues).toEqual([]);
    expect(HOOKS.has("save-bonus")).toBe(true);
    // Cha 16 (+3), PB +2 on dex/int, Con 14 (+2): +3 to all six saves.
    const high = evalWith(1, [], { str: 10, dex: 10, con: 14, int: 10, wis: 10, cha: 16 });
    expect(high?.built.saveBonuses).toEqual({ str: 3, dex: 5, con: 5, int: 5, wis: 3, cha: 6 });
    expect(high?.contributions.saveBonuses?.map((c) => c.name)).toEqual(["Proficiency Bonus", "Aura of Protection"]);
    // Cha 8 (-1) and Cha 10 (+0) both clamp to +1.
    expect(evalWith(1, [], { str: 10, dex: 10, con: 14, int: 10, wis: 10, cha: 8 })?.built.saveBonuses).toEqual({
      str: 1,
      dex: 3,
      con: 3,
      int: 3,
      wis: 1,
      cha: 0,
    });
    expect(evalWith(1)?.built.saveBonuses).toEqual({ str: 1, dex: 3, con: 3, int: 3, wis: 1, cha: 1 });
  });

  it("applies to a specific subset of abilities and refuses invalid abilities", () => {
    const { issues, build } = speciesWith({ hook: "save-bonus", args: { name: "Mind Shield", abilities: ["wis", "cha"], bonus: 2 } });
    expect(issues).toEqual([]);
    expect(build(1)?.saveBonuses).toEqual({ str: 0, dex: 2, con: 2, int: 2, wis: 2, cha: 2 });
    expect(speciesWith({ hook: "save-bonus", args: { name: "Bad", abilities: ["luck"], bonus: 1 } }).issues.map((i) => i.dropped)).toEqual(["effects"]);
    expect(speciesWith({ hook: "save-bonus", args: { name: "Empty", abilities: [], bonus: 1 } }).issues.map((i) => i.dropped)).toEqual(["effects"]);
  });
});

describe("wild-shape", () => {
  // druid.test.ts has the Beast Shapes of the Druid, where the class record calls the hook.
  const shapes = [
    { level: 2, knownForms: 4, maxChallengeRating: 0.25, flySpeed: false },
    { level: 4, knownForms: 6, maxChallengeRating: 0.5, flySpeed: true },
  ];

  it("gives the row of the highest level at most the class level, and null below the first row", () => {
    const { issues, build } = speciesWith({ hook: "wild-shape", args: { shapes, class: "test:plain" } });
    expect(issues).toEqual([]);
    expect(HOOKS.has("wild-shape")).toBe(true);
    expect(build(1)?.wildShape).toBeNull();
    expect(build(3)?.wildShape).toEqual({ knownForms: 4, maxChallengeRating: 0.25, flySpeed: false, forms: [] });
    expect(build(5)?.wildShape).toEqual({ knownForms: 6, maxChallengeRating: 0.5, flySpeed: true, forms: [] });
  });

  it("is null when the character has no level in the class", () => {
    const { build } = speciesWith({ hook: "wild-shape", args: { shapes, class: "test:other" } });
    expect(build(5)?.wildShape).toBeNull();
  });

  it("refuses rows that are not in the order of their levels", () => {
    const { issues } = speciesWith({ hook: "wild-shape", args: { shapes: [...shapes].reverse(), class: "test:plain" } });
    expect(issues.map((i) => i.dropped)).toEqual(["effects"]);
  });
});

describe("slot-recovery", () => {
  // play/rest.test.ts has the Wizard and the Circle of the Land.
  it("names the feature of the trait, and the class whose level sets the limit", () => {
    const { issues, build } = speciesWith({ hook: "slot-recovery", args: { trait: "arcane-recovery", class: "test:plain" } });
    expect(issues).toEqual([]);
    const [recovery] = build(1)?.shortRestRecoveries ?? [];
    expect(recovery).toEqual({ featureId: expect.stringMatching(/^test:.+\/arcane-recovery$/), classKey: "test:plain" });
  });
});

describe("saving-throw-attack", () => {
  const args = {
    name: "Spit",
    save: "con",
    dcAbility: "con",
    die: 6,
    dice: [
      [1, 1],
      [5, 3],
    ],
    damageType: "test:acid",
  };

  it("gives the DC and the dice of the character level", () => {
    const { issues, build } = speciesWith({ hook: "saving-throw-attack", args });
    expect(issues).toEqual([]);
    // DC 8 + Con +2 + PB +2 = 12, and 1d6.
    expect(build(1)?.savingThrowAttacks).toEqual([
      { key: "test:thing/spit", name: "Spit", source: "test:thing", save: "con", dc: 12, damage: "1d6", damageType: "test:acid" },
    ]);
    // Level 5: PB +3, so DC 13, and 3d6.
    expect(build(5)?.savingThrowAttacks[0]).toMatchObject({ dc: 13, damage: "3d6" });
  });

  it("refuses dice that do not start at level 1", () => {
    expect(speciesWith({ hook: "saving-throw-attack", args: { ...args, dice: [[5, 2]] } }).issues.map((i) => i.dropped)).toEqual(["effects"]);
  });
});

describe("ability-score-increase", () => {
  it("increases each ability of the list when the count is the whole list", () => {
    const { issues, build } = speciesWith({ hook: "ability-score-increase", args: { abilities: ["str", "con"], choose: 2, amount: 2, max: 30 } });
    expect(issues).toEqual([]);
    expect(build(1)?.abilityIncreases).toEqual([
      { ability: "str", amount: 2, max: 30, source: "test:thing" },
      { ability: "con", amount: 2, max: 30, source: "test:thing" },
    ]);
  });

  it("opens a choice of the abilities otherwise", () => {
    const { build } = speciesWith({ hook: "ability-score-increase", args: { abilities: ["str", "dex", "con"], choose: 2 } });
    expect(build(1)?.abilityIncreases).toEqual([]);
    // Con 14 + 1 = 15.
    expect(build(1, [{ key: "abilities", options: [{ key: "dex" }, { key: "con" }] }])?.abilities).toMatchObject({ dex: 11, con: 15 });
  });

  it("refuses a count above the number of abilities, and a cap above 30", () => {
    expect(speciesWith({ hook: "ability-score-increase", args: { abilities: ["str"], choose: 2 } }).issues.map((i) => i.dropped)).toEqual(["effects"]);
    expect(speciesWith({ hook: "ability-score-increase", args: { max: 31 } }).issues.map((i) => i.dropped)).toEqual(["effects"]);
  });
});

describe("feat-choice", () => {
  const feats = [
    { key: "keen", name: "Keen", category: "origin", repeatable: false },
    { key: "tough", name: "Tough", category: "general", repeatable: false },
  ];
  const withFeats = (args: unknown) =>
    loadContentPack(
      testPackFile({
        classes: [testClass("plain")],
        feats,
        species: [{ key: "thing", name: "Thing", creatureType: "humanoid", size: "medium", speed: 30, effects: [{ hook: "feat-choice", args }] }],
      }),
    );

  it("offers the feats of the categories in the content", () => {
    const loaded = withFeats({ name: "Gift", categories: ["origin"] });
    expect(loaded.issues).toEqual([]);
    if (!loaded.pack) throw new Error("the test pack does not load");
    const thing = createTemplate({ packs: [loaded.pack] }).selections.find((s) => s.key === "species")?.options[0];
    expect(thing?.selections.map((s) => [s.key, s.options.map((o) => o.key)])).toEqual([["gift", ["test:keen"]]]);
  });

  it("refuses a feat that offers a choice of its own category, so the pack still loads", () => {
    const loaded = loadContentPack(
      testPackFile({
        classes: [testClass("plain")],
        feats: [
          ...feats,
          {
            key: "gifted",
            name: "Gifted",
            category: "origin",
            repeatable: false,
            effects: [{ hook: "feat-choice", args: { name: "Gift", categories: ["origin"] } }],
          },
        ],
      }),
    );
    expect(loaded.issues).toEqual([
      {
        path: ["feats", 2, "effects", 0, "args"],
        message: "the feats offer each other in a loop: test:gifted > test:gifted, so the record loads without its effects",
        dropped: "effects",
      },
    ]);
  });

  it("refuses a category that does not exist", () => {
    expect(withFeats({ name: "Gift", categories: ["heroic"] }).issues.map((i) => i.dropped)).toEqual(["effects"]);
  });
});

// feats.test.ts has the choices of the hook through the Magic Initiate feat, and backgrounds.test.ts the list that a background fixes.
describe("magic-initiate", () => {
  it("refuses an empty list of spell lists", () => {
    expect(speciesWith({ hook: "magic-initiate", args: { lists: [] } }).issues.map((i) => i.dropped)).toEqual(["effects"]);
  });
});

describe("weapon-mastery", () => {
  const boomerang = {
    key: "boomerang",
    name: "Boomerang",
    category: "weapon",
    weapon: { category: "simple", ranged: true, damage: { count: 1, die: 4, type: "bludgeoning" }, properties: ["thrown"], mastery: "slow", range: [60, 120] },
  };
  const loaded = loadContentPack(
    testPackFile({
      classes: [
        testClass("duelist", {
          weaponProficiencies: ["simple"],
          levels: [
            { level: 1, effects: [{ hook: "weapon-mastery", args: { count: 2 } }] },
            { level: 2, effects: [{ hook: "weapon-mastery", args: { count: 1 } }] },
          ],
        }),
      ],
      equipment: [boomerang],
    }),
  );
  if (!loaded.pack) throw new Error("the test pack does not load");
  const template = createTemplate({ packs: [SRD52, loaded.pack] });
  const build = (levels: number, masteries: string[]) => {
    const entity: Entity2024 = {
      selections: [
        { key: "ability-scores", option: { key: "manual", value: { str: 10, dex: 14, con: 10, int: 10, wis: 10, cha: 10 } } },
        {
          key: "class",
          options: [{ key: "test:duelist", selections: [{ key: "levels", options: Array.from({ length: levels }, (_, i) => ({ key: `level-${i + 1}` })) }] }],
        },
        { key: "weapon-mastery", options: masteries.map((key) => ({ key })) },
        { key: "weapons", options: [{ key: "test:boomerang" }] },
      ],
    };
    const { built } = buildWithContributions(entity, template);
    return { built, pool: availableSelections(entity, built, template).find((s) => s.key === "weapon-mastery") };
  };

  it("adds the count of each call to one pool of the weapons of every pack", () => {
    expect(loaded.issues).toEqual([]);
    expect(build(1, ["srd52:dagger"]).pool).toMatchObject({ min: 2, max: 2 });
    const { pool, built } = build(2, ["test:boomerang", "srd52:dagger", "srd52:sling"]);
    expect(pool).toMatchObject({ min: 3, max: 3 });
    expect(built.weaponMasteries).toEqual(["test:boomerang", "srd52:dagger", "srd52:sling"]);
    expect(pool?.options).toHaveLength(39);
    // Boomerang, Ranged: Dex +2 + PB 2 = +4, and 1d4 + 2. The mastery is chosen.
    expect(built.weaponAttacks).toEqual([
      {
        weapon: "test:boomerang",
        name: "Boomerang",
        attackBonus: 4,
        damage: "1d4+2",
        damageType: "srd52:bludgeoning",
        properties: ["thrown"],
        range: [60, 120],
        mastery: "slow",
        disadvantage: false,
      },
    ]);
  });

  it("offers the Melee weapons only with melee, as for the Barbarian", () => {
    const brute = loadContentPack(
      testPackFile({
        classes: [testClass("brute", { levels: [{ level: 1, effects: [{ hook: "weapon-mastery", args: { count: 2, melee: true } }] }] })],
        equipment: [boomerang],
      }),
    );
    if (!brute.pack) throw new Error("the test pack does not load");
    const entity: Entity2024 = {
      selections: [{ key: "class", options: [{ key: "test:brute", selections: [{ key: "levels", options: [{ key: "level-1" }] }] }] }],
    };
    const bruteTemplate = createTemplate({ packs: [SRD52, brute.pack] });
    const pool = availableSelections(entity, buildWithContributions(entity, bruteTemplate).built, bruteTemplate).find((s) => s.key === "weapon-mastery");
    // The 38 SRD weapons less the 10 Ranged ones (p90, p91). The Boomerang is a Ranged weapon too.
    expect(pool).toMatchObject({ min: 2, max: 2 });
    expect(pool?.options).toHaveLength(28);
    expect(pool?.options.map((o) => o.key)).toContain("srd52:handaxe");
    expect(pool?.options.map((o) => o.key)).not.toContain("srd52:dart");
  });
});

// The hooks of the Rogue (ORC-252), on a test class with the skills Stealth and Perception and the Simple weapons.
describe("expertise, language-choice, and weapon-mastery with proficient", () => {
  const loaded = loadTestPack([
    testClass("sneak", {
      weaponProficiencies: ["simple"],
      levels: [
        {
          level: 1,
          effects: [
            { hook: "expertise", args: { count: 1 } },
            { hook: "language-choice", args: { name: "Cant" } },
            { hook: "weapon-mastery", args: { count: 1, proficient: true } },
          ],
        },
        { level: 2, effects: [{ hook: "expertise", args: { count: 1 } }] },
      ],
    }),
  ]);
  if (!loaded.pack) throw new Error("the test pack does not load");
  const template = createTemplate({ packs: [SRD52, loaded.pack] });
  const levelOne = (choices: { key: string; option: { key: string } }[], levels = 1, more: { key: string; option: { key: string } }[] = []): Entity2024 => ({
    selections: [
      {
        key: "class",
        options: [
          {
            key: "test:sneak",
            selections: [
              { key: "skill-proficiencies", options: [{ key: "stealth" }, { key: "perception" }] },
              {
                key: "levels",
                options: Array.from({ length: levels }, (_, i) => ({ key: `level-${i + 1}`, ...(i === 0 ? { selections: choices } : { selections: more }) })),
              },
            ],
          },
        ],
      },
      { key: "languages", options: [{ key: "srd52:elvish" }, { key: "srd52:dwarvish" }] },
    ],
  });
  const offered = (entity: Entity2024, key: string) => {
    const { built } = buildWithContributions(entity, template);
    const choice = availableSelections(entity, built, template).find((s) => s.key === key);
    return choice?.options.filter((o) => canChoose(o, built)).map((o) => o.key) ?? [];
  };

  it("are in the registry", () => {
    expect(["expertise", "language-choice"].every((name) => HOOKS.has(name))).toBe(true);
  });

  it("offers Expertise only in a skill with proficiency, and once for each skill", () => {
    expect(offered(levelOne([]), "expertise")).toEqual(["perception", "stealth"]);
    const stealth = levelOne([{ key: "expertise", option: { key: "stealth" } }], 2);
    const { built } = buildWithContributions(stealth, template);
    // Stealth: Dex 0 + two times the Proficiency Bonus 2 (p182).
    expect(built.skillBonuses.stealth).toBe(4);
    // The choice of level 2 offers Perception only.
    const second = availableSelections(stealth, built, template).filter((s) => s.key === "expertise")[1];
    expect(second?.options.filter((o) => canChoose(o, built)).map((o) => o.key)).toEqual(["perception"]);
    const twice = levelOne([{ key: "expertise", option: { key: "stealth" } }], 2, [{ key: "expertise", option: { key: "stealth" } }]);
    expect(findProblems(twice, buildWithContributions(twice, template).built, template).map((p) => p.reason)).toEqual([
      '"Stealth" needs: Not Expertise already',
      '"Stealth" needs: Not Expertise already',
    ]);
  });

  it("offers each language that the character does not know, the Rare languages too", () => {
    const languages = offered(levelOne([]), "cant");
    // Common, Elvish and Dwarvish are known. The SRD has 19 languages (p20).
    expect(languages).toHaveLength(16);
    expect(languages).toContain("srd52:thieves-cant");
    expect(languages).not.toContain("srd52:elvish");
    const { built } = buildWithContributions(levelOne([{ key: "cant", option: { key: "srd52:orc" } }]), template);
    expect(built.languages).toEqual(["srd52:common", "srd52:orc", "srd52:elvish", "srd52:dwarvish"]);
  });

  it("offers a Weapon Mastery only for a weapon with proficiency", () => {
    const weapons = offered(levelOne([]), "weapon-mastery");
    expect(weapons).toContain("srd52:dagger");
    expect(weapons).toContain("srd52:shortbow");
    expect(weapons).not.toContain("srd52:longsword");
  });

  it("restricts Expertise options to `skills` and names the choice with `name` (ORC-254)", () => {
    const limited = loadTestPack([
      testClass("scholar", {
        levels: [{ level: 1, effects: [{ hook: "expertise", args: { count: 1, name: "Scholar", skills: ["arcana", "history"] } }] }],
      }),
    ]);
    expect(limited.issues).toEqual([]);
    if (!limited.pack) throw new Error("the test pack does not load");
    const tmpl = createTemplate({ packs: [SRD52, limited.pack] });
    const entity: Entity2024 = {
      selections: [
        {
          key: "class",
          options: [
            {
              key: "test:scholar",
              selections: [
                { key: "skill-proficiencies", options: [{ key: "arcana" }, { key: "perception" }] },
                { key: "levels", options: [{ key: "level-1" }] },
              ],
            },
          ],
        },
      ],
    };
    const { built } = buildWithContributions(entity, tmpl);
    const choice = availableSelections(entity, built, tmpl).find((s) => s.key === "scholar");
    expect(choice?.options.map((o) => o.key)).toEqual(["arcana", "history"]);
    expect(choice?.options.filter((o) => canChoose(o, built)).map((o) => o.key)).toEqual(["arcana"]);
    // Refuses count > skills.length or an unknown skill.
    expect(
      loadTestPack([testClass("bad", { levels: [{ level: 1, effects: [{ hook: "expertise", args: { count: 2, skills: ["arcana"] } }] }] })]).issues,
    ).toHaveLength(1);
    expect(
      loadTestPack([testClass("bad", { levels: [{ level: 1, effects: [{ hook: "expertise", args: { count: 1, skills: ["alchemy"] } }] }] })]).issues,
    ).toHaveLength(1);
  });
});
