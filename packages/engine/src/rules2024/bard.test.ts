// The Bard and the College of Lore (ORC-233), SRD 5.2.1 p31 to p35. The
// character is the golden Bard: a Halfling Acolyte with Cha 17 at level 1,
// College of Lore. golden/characters/bard.ts has its full sheet at levels 1,
// 6 and 20.

import { describe, expect, it } from "vitest";
import { bardAt } from "../../golden/characters/bard.ts";
import { SRD52 } from "./built-in.ts";
import { type Entity2024, evaluate } from "./evaluate.ts";
import { stepAt } from "./testing.ts";

const build = (entity: Entity2024) => evaluate(entity, { rules: "2024" });
type Built = ReturnType<typeof build>["built"];
const feature = (built: Built, name: string) => built.features.find((f) => f.name === name);
const bard = (built: Built) => built.spellcasting.find((entry) => entry.class === "srd52:bard");
const longRest = [{ on: "long-rest", amount: "all" }];
const shortOrLongRest = [
  { on: "short-rest", amount: "all" },
  { on: "long-rest", amount: "all" },
];

/** The Bardic Die column (p31): d6 at 1, d8 at 5, d10 at 10, d12 at 15. */
const bardicDie = (level: number) =>
  stepAt(level, [
    [1, 6],
    [5, 8],
    [10, 10],
    [15, 12],
  ]);

/** The Bard Features table (p31): counts and spell slots at the checked levels. */
const TABLE = {
  1: { cantrips: 2, prepared: 4, slots: [2, 0, 0, 0, 0, 0, 0, 0, 0] },
  3: { cantrips: 2, prepared: 6, slots: [4, 2, 0, 0, 0, 0, 0, 0, 0] },
  5: { cantrips: 3, prepared: 9, slots: [4, 3, 2, 0, 0, 0, 0, 0, 0] },
  11: { cantrips: 4, prepared: 16, slots: [4, 3, 3, 3, 2, 1, 0, 0, 0] },
  20: { cantrips: 4, prepared: 22, slots: [4, 3, 3, 3, 3, 2, 2, 1, 1] },
} as const;

describe("the spell slots and the counts", () => {
  for (const [level, { cantrips, prepared, slots }] of Object.entries(TABLE)) {
    it(`at level ${level} match the Bard Features table and fill the lists`, () => {
      const { built, problems } = build(bardAt(Number(level)));
      expect(problems).toEqual([]);
      expect(built.spellSlots).toEqual(slots);
      const entry = bard(built);
      expect(entry).toMatchObject({
        ability: "cha",
        progression: "full",
        cantripCount: cantrips,
        preparedCount: prepared,
        cantripChange: "level-one",
        preparedChange: "level-one",
      });
      expect(entry?.cantrips).toHaveLength(cantrips);
      expect(entry?.prepared).toHaveLength(prepared);
    });
  }
});

describe("level 1", () => {
  it("has Bard proficiencies, three Musical Instruments, and Bardic Inspiration d6 on Long Rest", () => {
    const { built } = build(bardAt(1));
    expect(built.weaponProficiencies).toEqual(["simple"]);
    expect(built.armorTraining).toEqual(["light"]);
    expect(built.savingThrowProficiencies).toEqual(["dex", "cha"]);
    expect(built.toolProficiencies).toEqual(["srd52:lute", "srd52:flute", "srd52:lyre", "srd52:calligraphers-supplies"]);
    expect(built.classColumns["srd52:bard"]).toEqual({ "bardic-inspiration-die": 6 });
    // Cha 17 (+3) -> 3 uses, Long Rest recovery at level 1 (p31 to p32).
    expect(feature(built, "Bardic Inspiration")?.uses).toEqual({ amount: 3, recover: longRest });
  });

  it("gives at least 1 use of Bardic Inspiration when Charisma modifier is 0 or less", () => {
    const entity = structuredClone(bardAt(1));
    const abilities = entity.selections?.find((s) => s.key === "ability-scores");
    if (abilities?.option) abilities.option = { key: "manual", value: { str: 10, dex: 10, con: 10, int: 10, wis: 10, cha: 8 } };
    // Base Cha 8 + Acolyte +2 = 10 (mod 0) -> minimum 1 use (p32).
    expect(feature(build(entity).built, "Bardic Inspiration")?.uses).toEqual({ amount: 1, recover: longRest });
  });
});

describe("level 2: Expertise and Jack of All Trades", () => {
  it("grants Expertise in two proficient skills and adds half PB to non-proficient skills only", () => {
    const { built, problems } = build(bardAt(2));
    expect(problems).toEqual([]);
    expect(built.expertise).toEqual(["performance", "persuasion"]);
    // PB 2: Expertise (+4) on Performance/Persuasion (Cha 3+4=7), proficient (+2) Deception (3+2=5).
    // Jack of All Trades (+floor(2/2)=+1) on non-proficient skills: Athletics (Str -1+1=0), Perception (Wis 2+1=3).
    expect(built.skillBonuses).toMatchObject({ performance: 7, persuasion: 7, deception: 5, athletics: 0, perception: 3 });
    expect(built.passivePerception).toBe(13);
    // Jack of All Trades does not apply to Initiative in 2024 rules (p32).
    expect(built.initiative).toBe(2);
  });
});

describe("level 3: College of Lore", () => {
  it("adds three Bonus Proficiencies and Cutting Words, and Jack of All Trades stops adding to the new skills", () => {
    const { built, problems } = build(bardAt(3));
    expect(problems).toEqual([]);
    expect(built.subclasses).toEqual({ "srd52:bard": "srd52:college-of-lore" });
    expect(built.features.filter((f) => f.level === 3).map((f) => f.name)).toEqual(["Bard Subclass", "Bonus Proficiencies", "Cutting Words"]);
    expect(built.skillProficiencies).toEqual(["performance", "persuasion", "deception", "arcana", "history", "stealth", "insight", "religion"]);
    // Arcana, History (Int 0 + PB 2 = 2) and Stealth (Dex 2 + PB 2 = 4) get full PB, not PB + JoAT.
    expect(built.skillBonuses).toMatchObject({ arcana: 2, history: 2, stealth: 4, investigation: 1 });
  });
});

describe("level 5: Font of Inspiration", () => {
  it("upgrades Bardic Inspiration to d8 and Short or Long Rest recovery", () => {
    const level4 = build(bardAt(4)).built;
    expect(level4.classColumns["srd52:bard"]).toEqual({ "bardic-inspiration-die": 6 });
    expect(feature(level4, "Bardic Inspiration")?.uses).toEqual({ amount: 4, recover: longRest });

    const level5 = build(bardAt(5)).built;
    expect(level5.classColumns["srd52:bard"]).toEqual({ "bardic-inspiration-die": 8 });
    // Cha 19 (+4) -> 4 uses, Short or Long Rest via Font of Inspiration (p32).
    expect(feature(level5, "Bardic Inspiration")?.uses).toEqual({ amount: 4, recover: shortOrLongRest });
  });
});

describe("level 6: Magical Discoveries", () => {
  it("keeps two Cleric, Druid, or Wizard spells (or cantrips) always prepared with Charisma", () => {
    const { built, problems } = build(bardAt(6));
    expect(problems).toEqual([]);
    const discoveries = built.spells.filter((s) => s.source === "srd52:college-of-lore");
    expect(discoveries.map((s) => [s.spell, s.level, s.ability, s.saveDc, s.attackBonus])).toEqual([
      ["srd52:counterspell", 3, "cha", 15, 7],
      ["srd52:revivify", 3, "cha", 15, 7],
    ]);
    // Always prepared spells do not count against the 10 prepared spells of level 6 (p31, p35).
    expect(bard(built)?.prepared).toHaveLength(10);
  });

  it("allows a Cleric, Druid, or Wizard cantrip via Magical Discoveries", () => {
    const { built, problems } = build(bardAt(6, { discoveries: ["fire-bolt", "spirit-guardians"] }));
    expect(problems).toEqual([]);
    expect(built.spells.filter((s) => s.source === "srd52:college-of-lore").map((s) => [s.spell, s.level])).toEqual([
      ["srd52:fire-bolt", 0],
      ["srd52:spirit-guardians", 3],
    ]);
  });

  it("refuses a spell above the Bard's slot level, a Bard-only spell, or a duplicate always-prepared spell", () => {
    // Polymorph is level 4; a level 6 Bard has slots up to level 3 (p31, p35).
    expect(build(bardAt(6, { discoveries: ["counterspell", "polymorph"] })).problems.map((p) => p.reason)).toEqual([
      '"Polymorph" needs: A spell level for which the class has spell slots',
    ]);
    // Dissonant Whispers is Bard-only, not on Cleric, Druid, or Wizard lists.
    expect(build(bardAt(6, { discoveries: ["counterspell", "dissonant-whispers"] })).problems.map((p) => p.reason)).toEqual([
      '"srd52:dissonant-whispers" is not an option of "Magical Discoveries"',
    ]);
    // Bless is already always prepared from Acolyte Magic Initiate (Cleric).
    expect(build(bardAt(6, { discoveries: ["counterspell", "bless"] })).problems.map((p) => p.reason)).toEqual(['"Bless" needs: Not always prepared already']);
  });
});

describe("level 10: Magical Secrets", () => {
  const BASE_9 = [
    "charm-person",
    "dissonant-whispers",
    "healing-word",
    "faerie-fire",
    "thunderwave",
    "invisibility",
    "shatter",
    "hypnotic-pattern",
    "dispel-magic",
    "plant-growth",
    "dimension-door",
    "polymorph",
    "hold-monster",
    "greater-restoration",
  ];

  it("refuses a Wizard spell in prepared spells before level 10", () => {
    // At level 9, Wall of Force (Wizard-only) is not yet offered.
    const { problems } = build(bardAt(9, { prepared: [...BASE_9.slice(0, 13), "wall-of-force"] }));
    expect(problems.map((p) => p.reason)).toEqual(['"srd52:wall-of-force" is not an option of "Bard Prepared Spells"']);
  });

  it("allows preparing Wizard, Cleric, and Druid spells at level 10, while keeping cantrips Bard-only", () => {
    // Wall of Force (Wizard), Spirit Guardians (Cleric), Pass without Trace (Druid) prepared at level 10 (p33).
    const { built, problems } = build(bardAt(10, { prepared: [...BASE_9.slice(0, 12), "wall-of-force", "spirit-guardians", "pass-without-trace"] }));
    expect(problems).toEqual([]);
    const preparedKeys = bard(built)?.prepared.map((s) => s.spell) ?? [];
    expect(preparedKeys).toEqual(expect.arrayContaining(["srd52:wall-of-force", "srd52:spirit-guardians", "srd52:pass-without-trace"]));
    expect(built.classColumns["srd52:bard"]).toEqual({ "bardic-inspiration-die": 10 });

    // Cantrips remain strictly Bard cantrips (Fire Bolt is Wizard-only).
    const entity = structuredClone(bardAt(10));
    const cantrips = entity.selections?.find((s) => s.key === "class")?.options?.[0]?.selections?.find((s) => s.key === "cantrips");
    if (cantrips)
      cantrips.options = [{ key: "srd52:vicious-mockery" }, { key: "srd52:minor-illusion" }, { key: "srd52:mage-hand" }, { key: "srd52:fire-bolt" }];
    expect(build(entity).problems.map((p) => p.reason)).toEqual(['"srd52:fire-bolt" is not an option of "Bard Cantrips"']);
  });
});

describe("levels 11 to 20", () => {
  it("has Words of Creation always prepared at level 20, all class and subclass features, and feat choices at 4, 8, 12, 16, 19", () => {
    const { built, selections } = build(bardAt(20));
    const words = built.spells.filter((s) => s.source === "srd52:bard");
    expect(words.map((s) => [s.spell, s.level, s.ability, s.saveDc, s.attackBonus])).toEqual([
      ["srd52:power-word-heal", 9, "cha", 19, 11],
      ["srd52:power-word-kill", 9, "cha", 19, 11],
    ]);
    // Words of Creation spells do not count against the 22 prepared spells of level 20 (p31, p33).
    expect(bard(built)?.prepared).toHaveLength(22);

    const names = (level: number) => built.features.filter((f) => f.level === level).map((f) => f.name);
    expect([1, 2, 3, 5, 6, 7, 10, 14, 18, 19, 20].map(names)).toEqual([
      ["Bardic Inspiration", "Spellcasting"],
      ["Expertise", "Jack of All Trades"],
      ["Bard Subclass", "Bonus Proficiencies", "Cutting Words"],
      ["Font of Inspiration"],
      ["Magical Discoveries"],
      ["Countercharm"],
      ["Magical Secrets"],
      ["Peerless Skill"],
      ["Superior Inspiration"],
      ["Epic Boon"],
      ["Words of Creation"],
    ]);

    const levelChoices = (level: number) =>
      selections.filter((s) => s.path.slice(0, 4).join("/") === `class/srd52:bard/levels/level-${level}` && s.path.length === 5).map((s) => s.name);
    for (const level of [4, 8, 12, 16]) expect(levelChoices(level)).toContain("Ability Score Improvement");
    expect(levelChoices(19)).toEqual(["Epic Boon"]);
    expect(built.expertise).toEqual(["performance", "persuasion", "arcana", "deception"]);
  });
});

describe("levels 1 to 20", () => {
  for (let level = 1; level <= 20; level++) {
    it(`builds level ${level} with no open selection and no problem`, () => {
      const { built, selections, problems } = build(bardAt(level));
      expect(problems).toEqual([]);
      expect(selections.filter((s) => s.remaining !== 0)).toEqual([]);
      expect(built.classLevels).toEqual({ "srd52:bard": level });
      expect(built.proficiencyBonus).toBe(2 + Math.floor((level - 1) / 4));
      expect(built.classColumns["srd52:bard"]).toEqual({ "bardic-inspiration-die": bardicDie(level) });
      expect(feature(built, "Bardic Inspiration")?.uses).toEqual({
        amount: Math.max(1, built.abilityModifiers.cha),
        recover: level >= 5 ? shortOrLongRest : longRest,
      });
      const row = SRD52.classes.find((c) => c.key === "bard")?.table?.[level - 1]?.spellcasting;
      expect(built.spellSlots).toEqual(row?.slots);
      expect(bard(built)?.cantrips).toHaveLength(row?.cantrips ?? -1);
      expect(bard(built)?.prepared).toHaveLength(row?.preparedSpells ?? -1);
    });
  }

  it("has the As a Multiclass Character list: Light armor, 1 skill, and 1 Musical Instrument (p31)", () => {
    const bardClass = SRD52.classes.find((c) => c.key === "bard");
    expect(bardClass?.multiclass).toEqual({
      armorTraining: ["light"],
      skills: { choose: 1, from: bardClass?.skills.from },
      tools: { choose: 1, from: { category: "musical-instrument" } },
    });
  });
});
