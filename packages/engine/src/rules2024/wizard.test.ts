// The Wizard and the Evoker (ORC-254), SRD 5.2.1 p77 to p82. The character is
// the golden Wizard: a High Elf Sage with Int 17 at level 1, Scholar Expertise
// in Arcana, Evoker. golden/characters/wizard.ts has its full sheet at levels
// 1, 5 and 20.

import { describe, expect, it } from "vitest";
import { wizardAt } from "../../golden/characters/wizard.ts";
import { SRD52 } from "./built-in.ts";
import { type Entity2024, evaluate } from "./evaluate.ts";

const build = (entity: Entity2024) => evaluate(entity, { rules: "2024" });
type Built = ReturnType<typeof build>["built"];
const feature = (built: Built, name: string) => built.features.find((f) => f.name === name);
const wizard = (built: Built) => built.spellcasting.find((entry) => entry.class === "srd52:wizard");
const wizardSelection = (entity: Entity2024) => entity.selections?.find((s) => s.key === "class")?.options?.[0]?.selections;
const longRest = [{ on: "long-rest", amount: "all" }];
const shortOrLongRest = [
  { on: "short-rest", amount: "all" },
  { on: "long-rest", amount: "all" },
];

/** Evocation Savant count by Wizard level: 0 below 3, 2 at 3, +1 at each new slot level (p82). */
const savantCount = (level: number) => (level < 3 ? 0 : 2 + Math.floor((Math.min(level, 17) - 3) / 2));

/** The Wizard Features table (p77): the counts, spellbook size with Evoker, and spell slots at the checked levels. */
const TABLE = {
  1: { cantrips: 3, prepared: 4, book: 6, slots: [2, 0, 0, 0, 0, 0, 0, 0, 0] },
  3: { cantrips: 3, prepared: 6, book: 12, slots: [4, 2, 0, 0, 0, 0, 0, 0, 0] },
  5: { cantrips: 4, prepared: 9, book: 17, slots: [4, 3, 2, 0, 0, 0, 0, 0, 0] },
  11: { cantrips: 5, prepared: 16, book: 32, slots: [4, 3, 3, 3, 2, 1, 0, 0, 0] },
  20: { cantrips: 5, prepared: 25, book: 53, slots: [4, 3, 3, 3, 3, 2, 2, 1, 1] },
} as const;

describe("the spell slots, counts, and spellbook", () => {
  for (const [level, { cantrips, prepared, book, slots }] of Object.entries(TABLE)) {
    it(`at level ${level} match the Wizard table and Evocation Savant`, () => {
      const { built, problems } = build(wizardAt(Number(level)));
      expect(problems).toEqual([]);
      expect(built.spellSlots).toEqual(slots);
      const entry = wizard(built);
      expect(entry).toMatchObject({
        ability: "int",
        progression: "full",
        cantripCount: cantrips,
        preparedCount: prepared,
        cantripChange: "long-rest-one",
        preparedChange: "long-rest-any",
      });
      expect(entry?.cantrips).toHaveLength(cantrips);
      expect(entry?.prepared).toHaveLength(prepared);
      expect(entry?.spellbook?.count).toBe(book);
      expect(entry?.spellbook?.spells).toHaveLength(book);
    });
  }
});

describe("level 1", () => {
  it("has Arcane Recovery once a Long Rest and no armor training", () => {
    const { built } = build(wizardAt(1));
    expect(feature(built, "Arcane Recovery")?.uses).toEqual({ amount: 1, recover: longRest });
    expect(built.weaponProficiencies).toEqual(["simple"]);
    expect(built.armorTraining).toEqual([]);
    expect(built.savingThrowProficiencies).toEqual(["int", "wis"]);
  });

  it("tracks the spellbook apart from prepared spells and exposes Ritual Adept spells", () => {
    const { built } = build(wizardAt(1));
    const entry = wizard(built);
    const preparedKeys = entry?.prepared.map((s) => s.spell) ?? [];
    const bookKeys = entry?.spellbook?.spells.map((s) => s.spell) ?? [];
    // Find Familiar and Comprehend Languages are in the spellbook, not prepared, and castable as Rituals (p78).
    expect(bookKeys).toContain("srd52:find-familiar");
    expect(bookKeys).toContain("srd52:comprehend-languages");
    expect(preparedKeys).not.toContain("srd52:find-familiar");
    expect(preparedKeys).not.toContain("srd52:comprehend-languages");
    expect(entry?.spellbook?.ritualAdept).toBe(true);
    expect(entry?.spellbook?.ritualSpells.map((s) => s.spell)).toEqual(["srd52:find-familiar", "srd52:comprehend-languages"]);
    // Memorize Spell arrives at level 5 (p79).
    expect(entry?.spellbook?.shortRestPreparedSwap).toBe(0);
  });

  it("reports a problem when preparing a spell that is not in the spellbook", () => {
    const entity = wizardAt(1);
    const prepared = wizardSelection(entity)?.find((s) => s.key === "prepared-spells");
    if (prepared) prepared.options = [{ key: "srd52:burning-hands" }, { key: "srd52:mage-armor" }, { key: "srd52:shield" }, { key: "srd52:sleep" }];
    const { problems } = build(entity);
    expect(problems.map((p) => p.reason)).toEqual(['"Burning Hands" needs: In your spellbook']);
  });
});

describe("level 2: Scholar", () => {
  it("grants Expertise in one of the six Scholar skills in which the Wizard has proficiency", () => {
    const { built, selections } = build(wizardAt(2));
    const scholar = selections.find((s) => s.key === "scholar");
    expect(scholar).toMatchObject({ selected: ["arcana"], remaining: 0, optionCount: 6 });
    expect(built.expertise).toEqual(["arcana"]);
    // Int 3 + PB 2 x 2 = 7 (p182). History is proficient only: 3 + 2 = 5.
    expect(built.skillBonuses).toMatchObject({ arcana: 7, history: 5 });
  });

  it("refuses a proficient skill outside the six Scholar skills, such as Perception", () => {
    const { problems } = build(wizardAt(2, { scholar: "perception" }));
    expect(problems.map((p) => p.reason)).toEqual(['"perception" is not an option of "Scholar"']);
  });
});

describe("level 3: Evoker", () => {
  it("has Evocation Savant and Potent Cantrip, and adds two Evocation spells to the spellbook", () => {
    const { built, selections } = build(wizardAt(3));
    expect(built.subclasses).toEqual({ "srd52:wizard": "srd52:evoker" });
    expect(built.features.filter((f) => f.level === 3).map((f) => f.name)).toEqual(["Wizard Subclass", "Evocation Savant", "Potent Cantrip"]);
    const savant = selections.find((s) => s.key === "evocation-savant");
    expect(savant).toMatchObject({ min: 2, max: 2, remaining: 0, selected: ["srd52:scorching-ray", "srd52:shatter"] });
    // 6 + 2 + 2 base + 2 Evocation Savant = 12 (p77, p82).
    expect(wizard(built)?.spellbook?.count).toBe(12);
    expect(wizard(built)?.spellbook?.spells.map((s) => s.spell)).toEqual(expect.arrayContaining(["srd52:scorching-ray", "srd52:shatter"]));
  });

  it("refuses a non-Evocation spell in Evocation Savant", () => {
    const entity = wizardAt(3);
    const savant = wizardSelection(entity)?.find((s) => s.key === "evocation-savant");
    if (savant) savant.options = [{ key: "srd52:scorching-ray" }, { key: "srd52:misty-step" }];
    expect(build(entity).problems.map((p) => p.reason)).toEqual(['"srd52:misty-step" is not an option of "Evocation Savant"']);
  });
});

describe("level 5: Memorize Spell", () => {
  it("lets the Wizard replace one prepared spell from the spellbook on a Short Rest", () => {
    const { built } = build(wizardAt(4));
    expect(wizard(built)?.spellbook?.shortRestPreparedSwap).toBe(0);
    const level5 = build(wizardAt(5)).built;
    expect(feature(level5, "Memorize Spell")).toMatchObject({ level: 5 });
    expect(wizard(level5)?.spellbook?.shortRestPreparedSwap).toBe(1);
    // Evocation Savant adds a 3rd Evocation spell (Fireball) when gaining level 3 slots (p82).
    expect(wizard(level5)?.spellbook?.spells.map((s) => s.spell)).toContain("srd52:fireball");
  });
});

describe("level 11", () => {
  it("has Sculpt Spells, Empowered Evocation, and six Evocation Savant spells", () => {
    const { built, selections } = build(wizardAt(11));
    expect(feature(built, "Sculpt Spells")).toMatchObject({ level: 6 });
    expect(feature(built, "Empowered Evocation")).toMatchObject({ level: 10 });
    expect(selections.find((s) => s.key === "evocation-savant")).toMatchObject({ min: 6, max: 6, remaining: 0 });
    // 6 + 10 x 2 = 26 base + 6 Evocation Savant = 32 (p77, p82).
    expect(wizard(built)?.spellbook?.count).toBe(32);
  });
});

describe("levels 18 and 20: Spell Mastery and Signature Spells", () => {
  it("at level 18, Spell Mastery keeps a level 1 and level 2 Action spell from the spellbook always prepared at will", () => {
    const { built, problems } = build(wizardAt(18));
    expect(problems).toEqual([]);
    const mastered = built.spells.filter((s) => s.source === "srd52:wizard");
    expect(mastered.map((s) => [s.spell, s.level, s.atWill])).toEqual([
      ["srd52:magic-missile", 1, true],
      ["srd52:scorching-ray", 2, true],
    ]);
    // Always prepared spells do not count against the 23 prepared spells of level 18 (p77, p79).
    expect(wizard(built)?.prepared).toHaveLength(23);
    expect(wizard(built)?.prepared.map((s) => s.spell)).not.toContain("srd52:magic-missile");
  });

  it("refuses a non-Action spell or a spell outside the spellbook for Spell Mastery", () => {
    const nonAction = structuredClone(wizardAt(18));
    const level18 = wizardSelection(nonAction)
      ?.find((s) => s.key === "levels")
      ?.options?.find((o) => o.key === "level-18");
    const mastery1 = level18?.selections?.find((s) => s.key === "spell-mastery-level-1");
    if (mastery1) mastery1.option = { key: "srd52:shield" };
    // Shield is a Reaction, not an Action (p79, p161).
    expect(build(nonAction).problems.map((p) => p.reason)).toEqual(['"srd52:shield" is not an option of "Spell Mastery, Level 1"']);

    const notInBook = structuredClone(wizardAt(18));
    const l18 = wizardSelection(notInBook)
      ?.find((s) => s.key === "levels")
      ?.options?.find((o) => o.key === "level-18");
    const m1 = l18?.selections?.find((s) => s.key === "spell-mastery-level-1");
    if (m1) m1.option = { key: "srd52:burning-hands" };
    expect(build(notInBook).problems.map((p) => p.reason)).toEqual(['"Burning Hands" needs: In your spellbook']);
  });

  it("at level 20, Signature Spells keeps two level 3 spellbook spells always prepared with 1 free cast per Short or Long Rest", () => {
    const { built, problems } = build(wizardAt(20));
    expect(problems).toEqual([]);
    const signatures = built.spells.filter((s) => s.source === "srd52:wizard" && s.level === 3);
    expect(signatures.map((s) => [s.spell, s.uses])).toEqual([
      ["srd52:counterspell", { amount: 1, recover: shortOrLongRest }],
      ["srd52:fireball", { amount: 1, recover: shortOrLongRest }],
    ]);
    expect(wizard(built)?.prepared).toHaveLength(25);
    expect(wizard(built)?.prepared.map((s) => s.spell)).not.toContain("srd52:counterspell");
    expect(wizard(built)?.prepared.map((s) => s.spell)).not.toContain("srd52:fireball");
  });

  it("has the features of the table and Evoker at each level, and feat choices at 4, 8, 12, 16, 19", () => {
    const { built, selections } = build(wizardAt(20));
    const names = (level: number) => built.features.filter((f) => f.level === level).map((f) => f.name);
    expect([1, 2, 3, 5, 6, 10, 14, 18, 19, 20].map(names)).toEqual([
      ["Spellcasting", "Ritual Adept", "Arcane Recovery"],
      ["Scholar"],
      ["Wizard Subclass", "Evocation Savant", "Potent Cantrip"],
      ["Memorize Spell"],
      ["Sculpt Spells"],
      ["Empowered Evocation"],
      ["Overchannel"],
      ["Spell Mastery"],
      ["Epic Boon"],
      ["Signature Spells"],
    ]);
    const levelChoices = (level: number) =>
      selections.filter((s) => s.path.slice(0, 4).join("/") === `class/srd52:wizard/levels/level-${level}` && s.path.length === 5).map((s) => s.name);
    for (const level of [4, 8, 12, 16]) expect(levelChoices(level)).toContain("Ability Score Improvement");
    expect(levelChoices(19)).toEqual(["Epic Boon"]);
  });
});

describe("levels 1 to 20", () => {
  for (let level = 1; level <= 20; level++) {
    it(`builds level ${level} with no open selection and no problem`, () => {
      const { built, selections, problems } = build(wizardAt(level));
      expect(problems).toEqual([]);
      expect(selections.filter((s) => s.remaining !== 0)).toEqual([]);
      expect(built.classLevels).toEqual({ "srd52:wizard": level });
      expect(built.proficiencyBonus).toBe(2 + Math.floor((level - 1) / 4));
      const row = SRD52.classes.find((c) => c.key === "wizard")?.table?.[level - 1]?.spellcasting;
      expect(built.spellSlots).toEqual(row?.slots);
      expect(wizard(built)?.cantrips).toHaveLength(row?.cantrips ?? -1);
      expect(wizard(built)?.prepared).toHaveLength(row?.preparedSpells ?? -1);
      expect(wizard(built)?.spellbook?.count).toBe(6 + 2 * (level - 1) + savantCount(level));
      expect(wizard(built)?.spellbook?.spells).toHaveLength(6 + 2 * (level - 1) + savantCount(level));
      expect(wizard(built)?.spellbook?.shortRestPreparedSwap).toBe(level >= 5 ? 1 : 0);
    });
  }

  it("has the As a Multiclass Character list: no extra proficiencies (p77)", () => {
    expect(SRD52.classes.find((c) => c.key === "wizard")?.multiclass).toEqual({});
  });
});
