// The Paladin and the Oath of Devotion (ORC-231), SRD 5.2.1 p53 to p56. The
// character is the golden Paladin: an Orc Soldier with Str 17 and Cha 14 at
// level 1. golden/characters/paladin.ts has its full sheet at levels 1, 5 and 20.

import { describe, expect, it } from "vitest";
import { paladinAt } from "../../golden/characters/paladin.ts";
import { availableSelections } from "../core/build.ts";
import { SRD52 } from "./built-in.ts";
import { type Entity2024, evaluate } from "./evaluate.ts";
import { template2024 } from "./template.ts";
import { stepAt } from "./testing.ts";

const build = (entity: Entity2024) => evaluate(entity, { rules: "2024" });
type Built = ReturnType<typeof build>["built"];
const feature = (built: Built, name: string) => built.features.find((f) => f.name === name);
const paladin = (built: Built) => built.spellcasting.find((entry) => entry.class === "srd52:paladin");
const oathSpells = (built: Built) => built.spells.filter((s) => s.source === "srd52:oath-of-devotion").map((s) => s.spell);
const hiddenPrepareReason = (entity: Entity2024, built: Built, spell: string) =>
  availableSelections(entity, built, template2024)
    .find((s) => s.key === "prepared-spells")
    ?.options.find((o) => o.key === spell)
    ?.prereqs.find((p) => p.hideIfFail && !p.canChoose(built))?.label;

/** The Channel Divinity column (p53): absent at 1 to 2, 2 at 3 to 10, 3 at 11 to 20. */
const channelDivinity = (level: number) =>
  stepAt(level, [
    [3, 2],
    [11, 3],
  ]);

/** The Paladin Features table (p53): prepared spells and spell slots at the checked levels. */
const TABLE = {
  1: { prepared: 2, slots: [2, 0, 0, 0, 0, 0, 0, 0, 0] },
  3: { prepared: 4, slots: [3, 0, 0, 0, 0, 0, 0, 0, 0] },
  5: { prepared: 6, slots: [4, 2, 0, 0, 0, 0, 0, 0, 0] },
  11: { prepared: 10, slots: [4, 3, 3, 0, 0, 0, 0, 0, 0] },
  20: { prepared: 15, slots: [4, 3, 3, 3, 2, 0, 0, 0, 0] },
} as const;

describe("the spell slots and prepared counts", () => {
  for (const [level, { prepared, slots }] of Object.entries(TABLE)) {
    it(`at level ${level} match the Paladin Features table`, () => {
      const { built, problems } = build(paladinAt(Number(level)));
      expect(problems).toEqual([]);
      expect(built.spellSlots).toEqual(slots);
      expect(paladin(built)).toMatchObject({
        ability: "cha",
        progression: "half",
        cantripCount: 0,
        preparedCount: prepared,
        preparedChange: "long-rest-one",
      });
      expect(paladin(built)?.prepared).toHaveLength(prepared);
    });
  }
});

describe("level 1", () => {
  it("has Lay On Hands (5 HP), two Weapon Masteries, and no Channel Divinity", () => {
    const { built, selections, problems } = build(paladinAt(1));
    expect(problems).toEqual([]);
    expect(feature(built, "Lay On Hands")?.uses).toEqual({ amount: 5, recover: [{ on: "long-rest", amount: "all" }] });
    expect(feature(built, "Channel Divinity")).toBeUndefined();
    expect(built.weaponMasteries).toEqual(["srd52:longsword", "srd52:javelin"]);
    expect(selections.find((s) => s.key === "weapon-mastery")).toMatchObject({ selected: ["srd52:longsword", "srd52:javelin"], remaining: 0 });
  });
});

describe("level 2: Fighting Style and Paladin's Smite", () => {
  it("takes Defense Fighting Style feat (+1 AC in armor) and keeps Divine Smite always prepared", () => {
    const level1 = paladinAt(1);
    expect(hiddenPrepareReason(level1, build(level1).built, "srd52:divine-smite")).toBeUndefined();
    const level2 = paladinAt(2);
    const { built, problems } = build(level2);
    expect(problems).toEqual([]);
    expect(built.feats.map((f) => f.key)).toContain("srd52:defense");
    // Chain Mail 16 + Shield 2 + Defense 1 = 19 (p87, p92).
    expect(built.armorClass).toBe(19);
    // Paladin's Smite: Divine Smite always prepared with 1/Long Rest free cast (p54, p125).
    expect(built.spells).toEqual([
      {
        spell: "srd52:divine-smite",
        name: "Divine Smite",
        level: 1,
        ritual: false,
        concentration: false,
        source: "srd52:paladin",
        ability: "cha",
        saveDc: 12,
        attackBonus: 4,
        uses: { amount: 1, recover: [{ on: "long-rest", amount: "all" }] },
      },
    ]);
    // Divine Smite is excluded from Paladin prepared-spell options because it is always prepared (p54, p104).
    expect(hiddenPrepareReason(level2, built, "srd52:divine-smite")).toBe("Not always prepared already");
    expect(feature(built, "Channel Divinity")).toBeUndefined();
  });

  it("can choose Blessed Warrior for two Cleric cantrips with Charisma, refusing duplicate picks", () => {
    const { built, problems } = build(paladinAt(2, { blessedWarrior: ["guidance", "sacred-flame"] }));
    expect(problems).toEqual([]);
    // Without Defense, AC is Chain Mail 16 + Shield 2 = 18.
    expect(built.armorClass).toBe(18);
    expect(built.feats.map((f) => f.key)).not.toContain("srd52:defense");
    // Cha +2, PB +2: save DC 12, attack bonus +4 (p54, p106).
    const cantrips = built.spells.filter((s) => s.level === 0);
    expect(cantrips).toEqual([
      {
        spell: "srd52:guidance",
        name: "Guidance",
        level: 0,
        ritual: false,
        concentration: true,
        source: "srd52:paladin",
        ability: "cha",
        saveDc: 12,
        attackBonus: 4,
      },
      {
        spell: "srd52:sacred-flame",
        name: "Sacred Flame",
        level: 0,
        ritual: false,
        concentration: false,
        source: "srd52:paladin",
        ability: "cha",
        saveDc: 12,
        attackBonus: 4,
      },
    ]);

    // Picking the same Cleric cantrip twice produces a problem.
    const duplicate = build(paladinAt(2, { blessedWarrior: ["guidance", "guidance"] }));
    expect(duplicate.problems.length).toBeGreaterThan(0);
  });
});

describe("level 3: Channel Divinity and Oath of Devotion", () => {
  it("gains two uses of Channel Divinity and Oath of Devotion level 3 spells", () => {
    const { built, problems } = build(paladinAt(3));
    expect(problems).toEqual([]);
    expect(built.subclasses).toEqual({ "srd52:paladin": "srd52:oath-of-devotion" });
    expect(feature(built, "Channel Divinity")?.uses).toEqual({
      amount: 2,
      recover: [
        { on: "short-rest", amount: 1 },
        { on: "long-rest", amount: "all" },
      ],
    });
    expect(oathSpells(built)).toEqual(["srd52:protection-from-evil-and-good", "srd52:shield-of-faith"]);
    expect(built.features.filter((f) => f.level === 3).map((f) => f.name)).toEqual([
      "Channel Divinity",
      "Paladin Subclass",
      "Oath of Devotion Spells",
      "Sacred Weapon",
    ]);
  });
});

describe("level 5: Extra Attack, Faithful Steed, and Oath spells", () => {
  it("gains Extra Attack and Find Steed (1/Long Rest), excluded from prepared-spell options", () => {
    expect(build(paladinAt(4)).built.attacksPerAction).toBe(1);
    const level5 = paladinAt(5);
    const { built, problems } = build(level5);
    expect(problems).toEqual([]);
    expect(built.attacksPerAction).toBe(2);
    expect(built.spells.find((s) => s.spell === "srd52:find-steed")).toEqual({
      spell: "srd52:find-steed",
      name: "Find Steed",
      level: 2,
      ritual: false,
      concentration: false,
      source: "srd52:paladin",
      ability: "cha",
      saveDc: 14,
      attackBonus: 6,
      uses: { amount: 1, recover: [{ on: "long-rest", amount: "all" }] },
    });
    expect(hiddenPrepareReason(level5, built, "srd52:find-steed")).toBe("Not always prepared already");
    expect(oathSpells(built)).toEqual(["srd52:protection-from-evil-and-good", "srd52:shield-of-faith", "srd52:aid", "srd52:zone-of-truth"]);
  });
});

describe("auras: Protection (6), Devotion (7), Courage (10)", () => {
  it("adds Cha modifier (minimum +1) to all six saves from level 6, recorded in contributions", () => {
    const level5 = build(paladinAt(5));
    expect(level5.contributions.saveBonuses?.map((c) => c.name)).toEqual(["Proficiency Bonus"]);
    expect(level5.built.saveBonuses).toEqual({ str: 3, dex: 0, con: 2, int: -1, wis: 4, cha: 6 });

    // Level 6 with Cha 16 (+3): +3 to all six saves (p55).
    const level6 = build(paladinAt(6));
    expect(level6.problems).toEqual([]);
    expect(level6.built.saveBonuses).toEqual({ str: 6, dex: 3, con: 5, int: 2, wis: 7, cha: 9 });
    expect(level6.contributions.saveBonuses?.map((c) => c.name)).toEqual(["Proficiency Bonus", "Aura of Protection"]);

    // Low Cha (base 6 + 2 ASI at L4 = 8, mod -1): Aura of Protection clamps to +1 (p55).
    const lowCha = build(paladinAt(6, { scores: { str: 15, dex: 10, con: 13, int: 8, wis: 12, cha: 6 } }));
    expect(lowCha.problems).toEqual([]);
    expect(lowCha.built.abilities.cha).toBe(8);
    // Str +3+1=4, Dex 0+1=1, Con +2+1=3, Int -1+1=0, Wis +1+3+1=5, Cha -1+3+1=3.
    expect(lowCha.built.saveBonuses).toEqual({ str: 4, dex: 1, con: 3, int: 0, wis: 5, cha: 3 });
  });

  it("gains Immunity to Charmed at level 7 and Frightened at level 10", () => {
    expect(build(paladinAt(6)).built.conditionImmunities).toEqual([]);
    expect(build(paladinAt(7)).built.conditionImmunities).toEqual(["srd52:charmed"]);
    expect(build(paladinAt(9)).built.conditionImmunities).toEqual(["srd52:charmed"]);
    expect(build(paladinAt(10)).built.conditionImmunities).toEqual(["srd52:charmed", "srd52:frightened"]);
  });
});

describe("level 11 and Oath of Devotion spell tiers", () => {
  it("increases Channel Divinity to 3 uses at level 11 and grants Oath spells at 3, 5, 9, 13, and 17", () => {
    expect(feature(build(paladinAt(10)).built, "Channel Divinity")?.uses?.amount).toBe(2);
    const level11 = build(paladinAt(11));
    expect(level11.problems).toEqual([]);
    expect(feature(level11.built, "Channel Divinity")?.uses?.amount).toBe(3);
    expect(feature(level11.built, "Radiant Strikes")).toMatchObject({ level: 11 });

    expect(oathSpells(build(paladinAt(9)).built)).toHaveLength(6);
    expect(oathSpells(build(paladinAt(13)).built)).toHaveLength(8);
    expect(oathSpells(build(paladinAt(17)).built)).toEqual([
      "srd52:protection-from-evil-and-good",
      "srd52:shield-of-faith",
      "srd52:aid",
      "srd52:zone-of-truth",
      "srd52:beacon-of-hope",
      "srd52:dispel-magic",
      "srd52:freedom-of-movement",
      "srd52:guardian-of-faith",
      "srd52:commune",
      "srd52:flame-strike",
    ]);
  });
});

describe("level 20: Holy Nimbus, ASIs, and Epic Boon", () => {
  it("gains Holy Nimbus (1/Long Rest) at level 20 and offers ASIs at 4, 8, 12, 16 and Epic Boon at 19", () => {
    expect(feature(build(paladinAt(19)).built, "Holy Nimbus")).toBeUndefined();
    const { built, selections, problems } = build(paladinAt(20));
    expect(problems).toEqual([]);
    expect(feature(built, "Holy Nimbus")?.uses).toEqual({ amount: 1, recover: [{ on: "long-rest", amount: "all" }] });
    expect(feature(built, "Lay On Hands")?.uses?.amount).toBe(100);
    const names = (level: number) =>
      selections.filter((s) => s.path.slice(0, 4).join("/") === `class/srd52:paladin/levels/level-${level}` && s.path.length === 5).map((s) => s.name);
    for (const level of [4, 8, 12, 16]) expect(names(level)).toContain("Ability Score Improvement");
    expect(names(19)).toEqual(["Epic Boon"]);
  });
});

describe("levels 1 to 20", () => {
  for (let level = 1; level <= 20; level++) {
    it(`builds level ${level} with no open selection and no problem`, () => {
      const { built, selections, problems } = build(paladinAt(level));
      expect(problems).toEqual([]);
      expect(selections.filter((s) => s.remaining !== 0)).toEqual([]);
      expect(built.classLevels).toEqual({ "srd52:paladin": level });
      expect(built.proficiencyBonus).toBe(2 + Math.floor((level - 1) / 4));
      expect(feature(built, "Lay On Hands")?.uses?.amount).toBe(5 * level);
      expect(feature(built, "Channel Divinity")?.uses?.amount).toBe(channelDivinity(level));
      const row = SRD52.classes.find((c) => c.key === "paladin")?.table?.[level - 1].spellcasting;
      expect(built.spellSlots).toEqual(row?.slots);
      expect(paladin(built)?.prepared).toHaveLength(row?.preparedSpells ?? -1);
    });
  }

  it("has the As a Multiclass Character list: Martial weapons, Light and Medium armor, and Shields (p53)", () => {
    expect(SRD52.classes.find((c) => c.key === "paladin")?.multiclass).toEqual({
      weaponProficiencies: ["martial"],
      armorTraining: ["light", "medium", "shield"],
    });
  });
});
