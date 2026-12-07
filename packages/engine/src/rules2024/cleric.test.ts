// The Cleric and the Life Domain (ORC-232), SRD 5.2.1 p36 to p40. The
// character is the golden Cleric: a Dwarf Acolyte with Wis 17 at level 1,
// a Protector. golden/characters/cleric.ts has its full sheet at levels 1,
// 5 and 20.

import { describe, expect, it } from "vitest";
import { clericAt } from "../../golden/characters/cleric.ts";
import { SRD52 } from "./built-in.ts";
import { type Entity2024, evaluate } from "./evaluate.ts";
import { stepAt } from "./testing.ts";

const build = (entity: Entity2024) => evaluate(entity, { rules: "2024" });
type Built = ReturnType<typeof build>["built"];
const feature = (built: Built, name: string) => built.features.find((f) => f.name === name);
const cleric = (built: Built) => built.spellcasting.find((entry) => entry.class === "srd52:cleric");
const domainSpells = (built: Built) => built.spells.filter((s) => s.source === "srd52:life-domain").map((s) => s.spell);
/** The Channel Divinity column (p37): 2 at level 2, 3 at 6, 4 at 18. */
const channelDivinity = (level: number) =>
  stepAt(level, [
    [2, 2],
    [6, 3],
    [18, 4],
  ]);

/** The Cleric Features table (p37): the counts and the spell slots at the checked levels. */
const TABLE = {
  1: { cantrips: 3, prepared: 4, slots: [2, 0, 0, 0, 0, 0, 0, 0, 0] },
  3: { cantrips: 3, prepared: 6, slots: [4, 2, 0, 0, 0, 0, 0, 0, 0] },
  5: { cantrips: 4, prepared: 9, slots: [4, 3, 2, 0, 0, 0, 0, 0, 0] },
  11: { cantrips: 5, prepared: 16, slots: [4, 3, 3, 3, 2, 1, 0, 0, 0] },
  20: { cantrips: 5, prepared: 22, slots: [4, 3, 3, 3, 3, 2, 2, 1, 1] },
} as const;

describe("the spell slots and the counts", () => {
  for (const [level, { cantrips, prepared, slots }] of Object.entries(TABLE)) {
    it(`at level ${level} are the ones of the table, and the lists are full`, () => {
      const { built, problems } = build(clericAt(Number(level)));
      expect(problems).toEqual([]);
      expect(built.spellSlots).toEqual(slots);
      expect(cleric(built)).toMatchObject({ ability: "wis", progression: "full", cantripCount: cantrips, preparedCount: prepared });
      expect(cleric(built)?.cantrips).toHaveLength(cantrips);
      expect(cleric(built)?.prepared).toHaveLength(prepared);
    });
  }
});

describe("level 1", () => {
  it("is a Protector: Martial weapons and Heavy armor", () => {
    const { built, selections } = build(clericAt(1));
    expect(selections.find((s) => s.key === "divine-order")).toMatchObject({ selected: ["protector"], remaining: 0 });
    expect(built.weaponProficiencies).toEqual(["simple", "martial"]);
    expect(built.armorTraining).toEqual(["light", "medium", "shield", "heavy"]);
  });

  it("as a Thaumaturge, knows one more cantrip and adds Wis to Arcana and Religion", () => {
    const { built, problems } = build(clericAt(1, { extraCantrip: "mending" }));
    expect(problems).toEqual([]);
    expect(built.armorTraining).toEqual(["light", "medium", "shield"]);
    expect(cleric(built)?.cantripCount).toBe(4);
    expect(cleric(built)?.cantrips.map((c) => c.spell)).toContain("srd52:mending");
    // Wis 17: +3, at least +1 (p37). Arcana: Int -1 + 3 = 2. Religion: Int -1 + PB 2 + 3 = 4.
    expect(built.skillBonuses).toMatchObject({ arcana: 2, religion: 4, history: 1 });
  });
});

describe("level 3", () => {
  it("is a Life Domain Cleric with the domain spells of level 3", () => {
    const { built } = build(clericAt(3));
    expect(built.subclasses).toEqual({ "srd52:cleric": "srd52:life-domain" });
    expect(domainSpells(built)).toEqual(["srd52:aid", "srd52:bless", "srd52:cure-wounds", "srd52:lesser-restoration"]);
    expect(built.features.filter((f) => f.level === 3).map((f) => f.name)).toEqual([
      "Cleric Subclass",
      "Disciple of Life",
      "Life Domain Spells",
      "Preserve Life",
    ]);
  });
});

describe("level 5", () => {
  it("has Sear Undead, two uses of Channel Divinity, and the domain spells of level 5", () => {
    const { built } = build(clericAt(5));
    expect(feature(built, "Sear Undead")).toMatchObject({ level: 5 });
    expect(feature(built, "Channel Divinity")?.uses).toEqual({
      amount: 2,
      recover: [
        { on: "short-rest", amount: 1 },
        { on: "long-rest", amount: "all" },
      ],
    });
    expect(domainSpells(built)).toHaveLength(6);
  });

  it("as a Thaumaturge, has five cantrips", () => {
    const { built, problems } = build(clericAt(5, { extraCantrip: "resistance" }));
    expect(problems).toEqual([]);
    expect(cleric(built)?.cantrips).toHaveLength(5);
  });
});

describe("level 11", () => {
  it("has all the domain spells, Divine Intervention once a Long Rest, and Blessed Strikes", () => {
    const { built, selections } = build(clericAt(11));
    expect(domainSpells(built)).toHaveLength(10);
    expect(feature(built, "Divine Intervention")?.uses).toEqual({ amount: 1, recover: [{ on: "long-rest", amount: "all" }] });
    expect(selections.find((s) => s.key === "blessed-strikes")).toMatchObject({ selected: ["potent-spellcasting"], remaining: 0 });
  });
});

describe("level 20", () => {
  it("has the features of the table and the subclass at each level", () => {
    const { built } = build(clericAt(20));
    const names = (level: number) => built.features.filter((f) => f.level === level).map((f) => f.name);
    expect([1, 2, 5, 6, 7, 10, 14, 17, 19, 20].map(names)).toEqual([
      ["Spellcasting", "Divine Order"],
      ["Channel Divinity"],
      ["Sear Undead"],
      ["Blessed Healer"],
      ["Blessed Strikes"],
      ["Divine Intervention"],
      ["Improved Blessed Strikes"],
      ["Supreme Healing"],
      ["Epic Boon"],
      ["Greater Divine Intervention"],
    ]);
  });

  it("offers a feat at levels 4, 8, 12 and 16, and the Epic Boon at 19", () => {
    const { selections } = build(clericAt(20));
    const names = (level: number) =>
      selections.filter((s) => s.path.slice(0, 4).join("/") === `class/srd52:cleric/levels/level-${level}` && s.path.length === 5).map((s) => s.name);
    for (const level of [4, 8, 12, 16]) expect(names(level)).toContain("Ability Score Improvement");
    expect(names(19)).toEqual(["Epic Boon"]);
  });
});

describe("levels 1 to 20", () => {
  for (let level = 1; level <= 20; level++) {
    it(`builds level ${level} with no open selection and no problem`, () => {
      const { built, selections, problems } = build(clericAt(level));
      expect(problems).toEqual([]);
      expect(selections.filter((s) => s.remaining !== 0)).toEqual([]);
      expect(built.classLevels).toEqual({ "srd52:cleric": level });
      expect(built.proficiencyBonus).toBe(2 + Math.floor((level - 1) / 4));
      expect(feature(built, "Channel Divinity")?.uses?.amount).toBe(channelDivinity(level));
      const row = SRD52.classes.find((c) => c.key === "cleric")?.table?.[level - 1].spellcasting;
      expect(built.spellSlots).toEqual(row?.slots);
      expect(cleric(built)?.prepared).toHaveLength(row?.preparedSpells ?? -1);
    });
  }

  it("has the As a Multiclass Character list: Light and Medium armor and Shields (p36)", () => {
    expect(SRD52.classes.find((c) => c.key === "cleric")?.multiclass).toEqual({ armorTraining: ["light", "medium", "shield"] });
  });
});
