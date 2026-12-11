// The Ranger and the Hunter (ORC-257), SRD 5.2.1 p57 to p61. The character is
// the golden Ranger: a Wood Elf Criminal with Dex 16 and Wis 15 at level 1.
// golden/characters/ranger.ts has its full sheet at levels 1, 5 and 20.

import { describe, expect, it } from "vitest";
import { rangerAt } from "../../golden/characters/ranger.ts";
import { availableSelections } from "../core/build.ts";
import { SRD52 } from "./built-in.ts";
import { type Entity2024, evaluate } from "./evaluate.ts";
import { template2024 } from "./template.ts";
import { stepAt } from "./testing.ts";

const build = (entity: Entity2024) => evaluate(entity, { rules: "2024" });
type Built = ReturnType<typeof build>["built"];
const feature = (built: Built, name: string) => built.features.find((f) => f.name === name);
const ranger = (built: Built) => built.spellcasting.find((entry) => entry.class === "srd52:ranger");
const huntersMark = (built: Built) => built.spells.find((s) => s.spell === "srd52:hunters-mark");
const hiddenPrepareReason = (entity: Entity2024, built: Built, spell: string) =>
  availableSelections(entity, built, template2024)
    .find((s) => s.key === "prepared-spells")
    ?.options.find((o) => o.key === spell)
    ?.prereqs.find((p) => p.hideIfFail && !p.canChoose(built))?.label;

/** The Favored Enemy column (p58): 2 at 1–4, 3 at 5–8, 4 at 9–12, 5 at 13–16, 6 at 17–20. */
const favoredEnemyUses = (level: number) =>
  stepAt(level, [
    [1, 2],
    [5, 3],
    [9, 4],
    [13, 5],
    [17, 6],
  ]);

/** The Ranger Features table (p58): prepared spells and spell slots at the checked levels. */
const TABLE = {
  1: { prepared: 2, slots: [2, 0, 0, 0, 0, 0, 0, 0, 0] },
  3: { prepared: 4, slots: [3, 0, 0, 0, 0, 0, 0, 0, 0] },
  5: { prepared: 6, slots: [4, 2, 0, 0, 0, 0, 0, 0, 0] },
  11: { prepared: 10, slots: [4, 3, 3, 0, 0, 0, 0, 0, 0] },
  20: { prepared: 15, slots: [4, 3, 3, 3, 2, 0, 0, 0, 0] },
} as const;

describe("the spell slots and prepared counts", () => {
  for (const [level, { prepared, slots }] of Object.entries(TABLE)) {
    it(`at level ${level} match the Ranger Features table`, () => {
      const { built, problems } = build(rangerAt(Number(level)));
      expect(problems).toEqual([]);
      expect(built.spellSlots).toEqual(slots);
      expect(ranger(built)).toMatchObject({
        ability: "wis",
        progression: "half",
        cantripCount: 0,
        preparedCount: prepared,
        preparedChange: "long-rest-one",
      });
      expect(ranger(built)?.prepared).toHaveLength(prepared);
    });
  }
});

describe("level 1: Favored Enemy and Weapon Mastery", () => {
  it("keeps Hunter's Mark always prepared with 2/Long Rest free casts and grants two Weapon Masteries", () => {
    const level1 = rangerAt(1);
    const { built, selections, problems } = build(level1);
    expect(problems).toEqual([]);
    expect(huntersMark(built)).toEqual({
      spell: "srd52:hunters-mark",
      name: "Hunter's Mark",
      level: 1,
      ritual: false,
      concentration: true,
      source: "srd52:ranger",
      ability: "wis",
      saveDc: 12,
      attackBonus: 4,
      uses: { amount: 2, recover: [{ on: "long-rest", amount: "all" }] },
    });
    // Hunter's Mark is excluded from Ranger prepared-spell options because it is always prepared (p58, p104).
    expect(hiddenPrepareReason(level1, built, "srd52:hunters-mark")).toBe("Not always prepared already");
    expect(built.weaponMasteries).toEqual(["srd52:longbow", "srd52:shortsword"]);
    expect(selections.find((s) => s.key === "weapon-mastery")).toMatchObject({ selected: ["srd52:longbow", "srd52:shortsword"], remaining: 0 });
  });
});

describe("level 2: Deft Explorer and Fighting Style", () => {
  it("grants 1 Expertise, 2 languages (including Rare), and Archery (+2 Ranged weapon attack rolls)", () => {
    const { built, problems } = build(rangerAt(2));
    expect(problems).toEqual([]);
    expect(built.expertise).toEqual(["stealth"]);
    expect(built.languages).toEqual(["srd52:common", "srd52:sylvan", "srd52:primordial", "srd52:elvish", "srd52:dwarvish"]);
    expect(built.feats.map((f) => f.key)).toContain("srd52:archery");
    // Longbow: Dex 3 + PB 2 + Archery 2 = +7; Shortsword: Dex 3 + PB 2 = +5 (p87, p91).
    expect(built.weaponAttacks.find((w) => w.weapon === "srd52:longbow")?.attackBonus).toBe(7);
    expect(built.weaponAttacks.find((w) => w.weapon === "srd52:shortsword")?.attackBonus).toBe(5);
  });

  it("can choose Druidic Warrior for two Druid cantrips with Wisdom, refusing duplicate or already-known cantrips", () => {
    const { built, problems } = build(rangerAt(2, { druidicWarrior: ["guidance", "starry-wisp"] }));
    expect(problems).toEqual([]);
    expect(built.feats.map((f) => f.key)).not.toContain("srd52:archery");
    // Without Archery, Longbow is Dex 3 + PB 2 = +5.
    expect(built.weaponAttacks.find((w) => w.weapon === "srd52:longbow")?.attackBonus).toBe(5);
    // Wis +2, PB +2: save DC 12, attack bonus +4 (p59, p106).
    const rangerCantrips = built.spells.filter((s) => s.source === "srd52:ranger" && s.level === 0);
    expect(rangerCantrips).toEqual([
      {
        spell: "srd52:guidance",
        name: "Guidance",
        level: 0,
        ritual: false,
        concentration: true,
        source: "srd52:ranger",
        ability: "wis",
        saveDc: 12,
        attackBonus: 4,
      },
      {
        spell: "srd52:starry-wisp",
        name: "Starry Wisp",
        level: 0,
        ritual: false,
        concentration: false,
        source: "srd52:ranger",
        ability: "wis",
        saveDc: 12,
        attackBonus: 4,
      },
    ]);

    // Picking the same Druid cantrip twice produces a problem.
    expect(build(rangerAt(2, { druidicWarrior: ["guidance", "guidance"] })).problems.length).toBeGreaterThan(0);
    // Picking Druidcraft (already known from Wood Elf lineage) produces a problem.
    expect(build(rangerAt(2, { druidicWarrior: ["druidcraft", "guidance"] })).problems.length).toBeGreaterThan(0);
  });
});

describe("level 3 and level 7: Hunter subclass choices", () => {
  it("grants Hunter's Lore and Hunter's Prey at level 3 (Colossus Slayer or Horde Breaker), without Defensive Tactics yet", () => {
    const colossus = build(rangerAt(3, { huntersPrey: "colossus-slayer" }));
    expect(colossus.problems).toEqual([]);
    expect(colossus.built.subclasses).toEqual({ "srd52:ranger": "srd52:hunter" });
    expect(colossus.built.features.filter((f) => f.level === 3).map((f) => f.name)).toEqual(["Ranger Subclass", "Hunter's Lore", "Hunter's Prey"]);
    expect(colossus.selections.find((s) => s.key === "hunters-prey")).toMatchObject({ selected: ["colossus-slayer"], remaining: 0 });
    expect(colossus.selections.find((s) => s.key === "defensive-tactics")).toBeUndefined();

    const horde = build(rangerAt(3, { huntersPrey: "horde-breaker" }));
    expect(horde.problems).toEqual([]);
    expect(horde.selections.find((s) => s.key === "hunters-prey")).toMatchObject({ selected: ["horde-breaker"], remaining: 0 });
  });

  it("offers Defensive Tactics at level 7 (Escape the Horde or Multiattack Defense)", () => {
    expect(build(rangerAt(6)).selections.find((s) => s.key === "defensive-tactics")).toBeUndefined();

    const multiattack = build(rangerAt(7, { defensiveTactics: "multiattack-defense" }));
    expect(multiattack.problems).toEqual([]);
    expect(feature(multiattack.built, "Defensive Tactics")).toMatchObject({ level: 7 });
    expect(multiattack.selections.find((s) => s.key === "defensive-tactics")).toMatchObject({ selected: ["multiattack-defense"], remaining: 0 });

    const escapeHorde = build(rangerAt(7, { defensiveTactics: "escape-the-horde" }));
    expect(escapeHorde.problems).toEqual([]);
    expect(escapeHorde.selections.find((s) => s.key === "defensive-tactics")).toMatchObject({ selected: ["escape-the-horde"], remaining: 0 });
  });
});

describe("level 5 and level 6: Extra Attack, Favored Enemy scaling, and Roving", () => {
  it("gains Extra Attack and 3 free casts of Hunter's Mark at level 5", () => {
    const level4 = build(rangerAt(4));
    expect(level4.built.attacksPerAction).toBe(1);
    expect(huntersMark(level4.built)?.uses?.amount).toBe(2);

    const level5 = build(rangerAt(5));
    expect(level5.problems).toEqual([]);
    expect(level5.built.attacksPerAction).toBe(2);
    expect(huntersMark(level5.built)?.uses?.amount).toBe(3);
  });

  it("adds +10 ft Speed from Roving at level 6 unless wearing Heavy armor", () => {
    expect(build(rangerAt(5)).built.speed).toBe(35);

    const lightArmor = build(rangerAt(6));
    expect(lightArmor.problems).toEqual([]);
    // Wood Elf 35 + Roving 10 = 45 feet (p85, p59).
    expect(lightArmor.built.speed).toBe(45);
    expect(lightArmor.contributions.speed?.map((c) => c.name)).toContain("Roving");

    // Heavy armor without a Strength requirement (Ring Mail, p92) disables Roving without applying a Strength speed penalty.
    const heavyArmor = build(rangerAt(6, { armor: "srd52:ring-mail" }));
    expect(heavyArmor.problems).toEqual([]);
    expect(heavyArmor.built.speed).toBe(35);
    expect(heavyArmor.contributions.speed?.map((c) => c.name)).not.toContain("Roving");
  });
});

describe("levels 9 to 15: Expertise, Tireless, Hunter features, and Nature's Veil", () => {
  it("grants 2 more Expertise skills and 4 Favored Enemy uses at level 9", () => {
    const { built, problems } = build(rangerAt(9));
    expect(problems).toEqual([]);
    expect(built.expertise).toEqual(["stealth", "perception", "survival"]);
    expect(huntersMark(built)?.uses?.amount).toBe(4);
  });

  it("gives Tireless (level 10) and Nature's Veil (level 14) uses equal to Wis modifier, minimum 1", () => {
    expect(feature(build(rangerAt(9)).built, "Tireless")).toBeUndefined();

    // Level 10 with Wis 15 (+2): 2/Long Rest.
    const level10 = build(rangerAt(10));
    expect(level10.problems).toEqual([]);
    expect(feature(level10.built, "Tireless")?.uses).toEqual({ amount: 2, recover: [{ on: "long-rest", amount: "all" }] });

    // Level 14 with Wis 17 (+3 after L12 ASI): both Tireless and Nature's Veil have 3/Long Rest.
    const level14 = build(rangerAt(14));
    expect(level14.problems).toEqual([]);
    expect(feature(level14.built, "Tireless")?.uses).toEqual({ amount: 3, recover: [{ on: "long-rest", amount: "all" }] });
    expect(feature(level14.built, "Nature's Veil")?.uses).toEqual({ amount: 3, recover: [{ on: "long-rest", amount: "all" }] });

    // Low Wis (base 6 + 2 ASI at L12 = 8, mod -1): both clamp to 1 use per Long Rest (p59 to p60).
    const lowWis = build(rangerAt(14, { scores: { str: 10, dex: 14, con: 13, int: 8, wis: 6, cha: 12 } }));
    expect(lowWis.problems).toEqual([]);
    expect(lowWis.built.abilities.wis).toBe(8);
    expect(feature(lowWis.built, "Tireless")?.uses?.amount).toBe(1);
    expect(feature(lowWis.built, "Nature's Veil")?.uses?.amount).toBe(1);
  });

  it("grants Superior Hunter's Prey (11), Relentless Hunter (13), and Superior Hunter's Defense (15)", () => {
    expect(feature(build(rangerAt(11)).built, "Superior Hunter's Prey")).toMatchObject({ level: 11 });
    const level13 = build(rangerAt(13)).built;
    expect(feature(level13, "Relentless Hunter")).toMatchObject({ level: 13 });
    expect(huntersMark(level13)?.uses?.amount).toBe(5);
    expect(feature(build(rangerAt(15)).built, "Superior Hunter's Defense")).toMatchObject({ level: 15 });
  });
});

describe("levels 17 to 20: Precise Hunter, Feral Senses, Epic Boon, and Foe Slayer", () => {
  it("grants high-level features, ASIs at 4, 8, 12, 16, and Epic Boon at 19", () => {
    const { built, selections, problems } = build(rangerAt(20));
    expect(problems).toEqual([]);
    expect(feature(built, "Precise Hunter")).toMatchObject({ level: 17 });
    expect(feature(built, "Feral Senses")).toMatchObject({ level: 18, summary: expect.stringContaining("Blindsight with a range of 30 feet") });
    expect(feature(built, "Foe Slayer")).toMatchObject({ level: 20 });
    expect(huntersMark(built)?.uses?.amount).toBe(6);
    expect(feature(built, "Tireless")?.uses?.amount).toBe(5);
    expect(feature(built, "Nature's Veil")?.uses?.amount).toBe(5);

    const names = (level: number) =>
      selections.filter((s) => s.path.slice(0, 4).join("/") === `class/srd52:ranger/levels/level-${level}` && s.path.length === 5).map((s) => s.name);
    for (const level of [4, 8, 12, 16]) expect(names(level)).toContain("Ability Score Improvement");
    expect(names(19)).toEqual(["Epic Boon"]);
  });
});

describe("levels 1 to 20", () => {
  for (let level = 1; level <= 20; level++) {
    it(`builds level ${level} with no open selection and no problem`, () => {
      const { built, selections, problems } = build(rangerAt(level));
      expect(problems).toEqual([]);
      expect(selections.filter((s) => s.remaining !== 0)).toEqual([]);
      expect(built.classLevels).toEqual({ "srd52:ranger": level });
      expect(built.proficiencyBonus).toBe(2 + Math.floor((level - 1) / 4));
      const expectedUses = favoredEnemyUses(level);
      expect(huntersMark(built)?.uses?.amount).toBe(expectedUses);
      expect(built.classColumns["srd52:ranger"]).toEqual({ "favored-enemies": expectedUses });
      const row = SRD52.classes.find((c) => c.key === "ranger")?.table?.[level - 1].spellcasting;
      expect(built.spellSlots).toEqual(row?.slots);
      expect(ranger(built)?.prepared).toHaveLength(row?.preparedSpells ?? -1);
    });
  }

  it("has the As a Multiclass Character list: Martial weapons, Light and Medium armor, Shields, and 1 Ranger skill (p57)", () => {
    expect(SRD52.classes.find((c) => c.key === "ranger")?.multiclass).toEqual({
      weaponProficiencies: ["martial"],
      armorTraining: ["light", "medium", "shield"],
      skills: {
        choose: 1,
        from: ["animal-handling", "athletics", "insight", "investigation", "nature", "perception", "stealth", "survival"],
      },
    });
  });
});
