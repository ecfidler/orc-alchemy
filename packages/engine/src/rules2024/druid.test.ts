// The Druid and the Circle of the Land (ORC-253), SRD 5.2.1 p41 to p46. The
// character is the golden Druid: a Rock Gnome Sage with Wis 17 at level 1, a
// Magician, Temperate land. golden/characters/druid.ts has its full sheet at
// levels 1, 5 and 20.

import { describe, expect, it } from "vitest";
import { druidAt } from "../../golden/characters/druid.ts";
import { SRD52 } from "./built-in.ts";
import { type Entity2024, evaluate } from "./evaluate.ts";
import { stepAt } from "./testing.ts";

const build = (entity: Entity2024) => evaluate(entity, { rules: "2024" });
type Built = ReturnType<typeof build>["built"];
const feature = (built: Built, name: string) => built.features.find((f) => f.name === name);
const druid = (built: Built) => built.spellcasting.find((entry) => entry.class === "srd52:druid");
const spellsFrom = (built: Built, source: string) => built.spells.filter((s) => s.source === source).map((s) => s.spell.replace("srd52:", ""));
const shortAndLong = [
  { on: "short-rest", amount: 1 },
  { on: "long-rest", amount: "all" },
];
const longRest = [{ on: "long-rest", amount: "all" }];
/** The Wild Shape column (p41): none at level 1, 2 at level 2, 3 at 6, 4 at 17. */
const wildShapeUses = (level: number) =>
  stepAt(level, [
    [1, 0],
    [2, 2],
    [6, 3],
    [17, 4],
  ]);

/** The Druid Features table (p41): the counts and the spell slots at the checked levels. The Magician adds one cantrip (p42). */
const TABLE = {
  1: { cantrips: 2, prepared: 4, slots: [2, 0, 0, 0, 0, 0, 0, 0, 0] },
  3: { cantrips: 2, prepared: 6, slots: [4, 2, 0, 0, 0, 0, 0, 0, 0] },
  5: { cantrips: 3, prepared: 9, slots: [4, 3, 2, 0, 0, 0, 0, 0, 0] },
  11: { cantrips: 4, prepared: 16, slots: [4, 3, 3, 3, 2, 1, 0, 0, 0] },
  20: { cantrips: 4, prepared: 22, slots: [4, 3, 3, 3, 3, 2, 2, 1, 1] },
} as const;

describe("the spell slots and the counts", () => {
  for (const [level, { cantrips, prepared, slots }] of Object.entries(TABLE)) {
    it(`at level ${level} are the ones of the table, and the lists are full`, () => {
      for (const warden of [false, true]) {
        const { built, problems } = build(druidAt(Number(level), { warden }));
        const count = cantrips + (warden ? 0 : 1);
        expect(problems).toEqual([]);
        expect(built.spellSlots).toEqual(slots);
        expect(druid(built)).toMatchObject({ ability: "wis", progression: "full", cantripCount: count, preparedCount: prepared });
        expect(druid(built)?.cantrips).toHaveLength(count);
        expect(druid(built)?.prepared).toHaveLength(prepared);
      }
    });
  }
});

describe("level 1", () => {
  it("knows Druidic and always has Speak with Animals prepared, a Druid spell", () => {
    const { built } = build(druidAt(1));
    expect(built.languages).toContain("srd52:druidic");
    const speakWithAnimals = built.spells.find((s) => s.spell === "srd52:speak-with-animals");
    expect(speakWithAnimals).toMatchObject({ source: "srd52:druid", ability: "wis" });
    // Always prepared, with no cast without a spell slot (p42).
    expect(speakWithAnimals?.uses).toBeUndefined();
    expect(druid(built)?.prepared.map((s) => s.spell)).not.toContain("srd52:speak-with-animals");
  });

  it("as a Magician, knows one more cantrip and adds Wis to Arcana and Nature", () => {
    const { built, selections } = build(druidAt(1));
    expect(selections.find((s) => s.key === "primal-order")).toMatchObject({ selected: ["magician"], remaining: 0 });
    expect(built.weaponProficiencies).toEqual(["simple"]);
    expect(built.armorTraining).toEqual(["light", "shield"]);
    // Wis 17: +3, at least +1 (p42). The golden Druid is proficient in both: Int 1 + PB 2 + 3 = 6.
    expect(built.skillBonuses).toMatchObject({ arcana: 6, nature: 6, history: 3 });
  });

  it("as a Warden, has Martial weapons and Medium armor, and no bonus", () => {
    const { built, problems } = build(druidAt(1, { warden: true }));
    expect(problems).toEqual([]);
    expect(built.weaponProficiencies).toEqual(["simple", "martial"]);
    expect(built.armorTraining).toEqual(["light", "shield", "medium"]);
    // Int 1 + PB 2 (p42).
    expect(built.skillBonuses).toMatchObject({ arcana: 3, nature: 3 });
    expect(druid(built)?.cantripCount).toBe(2);
  });

  it("has no Wild Shape", () => {
    const { built } = build(druidAt(1));
    expect(feature(built, "Wild Shape")).toBeUndefined();
    expect(built.wildShape).toBeNull();
  });
});

describe("level 2", () => {
  it("has Wild Shape twice, back one on a Short Rest, four known forms of CR 1/4 with no Fly Speed, and Wild Companion", () => {
    const { built } = build(druidAt(2));
    expect(feature(built, "Wild Shape")?.uses).toEqual({ amount: 2, recover: shortAndLong });
    expect(built.wildShape).toEqual({
      knownForms: 4,
      maxChallengeRating: 0.25,
      flySpeed: false,
      forms: ["srd52-monsters:rat", "srd52-monsters:riding-horse", "srd52-monsters:spider", "srd52-monsters:wolf"],
    });
    expect(feature(built, "Wild Companion")).toMatchObject({ level: 2 });
  });
});

describe("level 3", () => {
  it("is a Circle of the Land Druid with the Temperate spells of level 3", () => {
    const { built } = build(druidAt(3));
    expect(built.subclasses).toEqual({ "srd52:druid": "srd52:circle-of-the-land" });
    expect(spellsFrom(built, "srd52:circle-of-the-land")).toEqual(["misty-step", "shocking-grasp", "sleep"]);
    expect(built.features.filter((f) => f.level === 3).map((f) => f.name)).toEqual(["Druid Subclass", "Circle of the Land Spells", "Land's Aid"]);
  });

  // The four Circle Spells tables, and the Nature's Ward table (p46).
  const LANDS = {
    arid: { spells: ["blur", "burning-hands", "fire-bolt", "fireball", "blight", "wall-of-stone"], resistance: "srd52:fire" },
    polar: { spells: ["fog-cloud", "hold-person", "ray-of-frost", "sleet-storm", "ice-storm", "cone-of-cold"], resistance: "srd52:cold" },
    temperate: {
      spells: ["misty-step", "shocking-grasp", "sleep", "lightning-bolt", "freedom-of-movement", "tree-stride"],
      resistance: "srd52:lightning",
    },
    tropical: { spells: ["acid-splash", "ray-of-sickness", "web", "stinking-cloud", "polymorph", "insect-plague"], resistance: "srd52:poison" },
  };

  for (const [land, { spells, resistance }] of Object.entries(LANDS)) {
    it(`with ${land} land, gives its spells at Druid levels 3, 5, 7 and 9, and its resistance from 10`, () => {
      const at = (level: number) => build(druidAt(level, { land }));
      expect(at(3).problems).toEqual([]);
      expect(spellsFrom(at(3).built, "srd52:circle-of-the-land")).toEqual(spells.slice(0, 3));
      expect(spellsFrom(at(5).built, "srd52:circle-of-the-land")).toEqual(spells.slice(0, 4));
      expect(spellsFrom(at(7).built, "srd52:circle-of-the-land")).toEqual(spells.slice(0, 5));
      expect(spellsFrom(at(9).built, "srd52:circle-of-the-land")).toEqual(spells);
      expect(at(9).built.resistances).toEqual([]);
      expect(at(10).built.resistances).toEqual([resistance]);
    });
  }
});

describe("level 5", () => {
  it("has Wild Resurgence once a Long Rest, two uses of Wild Shape, and six known forms of CR 1/2", () => {
    const { built } = build(druidAt(5));
    expect(feature(built, "Wild Resurgence")).toMatchObject({ level: 5, uses: { amount: 1, recover: longRest } });
    expect(feature(built, "Wild Shape")?.uses?.amount).toBe(2);
    expect(built.wildShape).toEqual({
      knownForms: 6,
      maxChallengeRating: 0.5,
      flySpeed: false,
      forms: [
        "srd52-monsters:rat",
        "srd52-monsters:riding-horse",
        "srd52-monsters:spider",
        "srd52-monsters:wolf",
        "srd52-monsters:ape",
        "srd52-monsters:black-bear",
      ],
    });
  });
});

describe("level 11", () => {
  it("has three uses of Wild Shape, Elemental Fury, and Nature's Ward", () => {
    const { built, selections } = build(druidAt(11));
    expect(feature(built, "Wild Shape")?.uses?.amount).toBe(3);
    expect(built.wildShape).toEqual({
      knownForms: 8,
      maxChallengeRating: 1,
      flySpeed: true,
      forms: [
        "srd52-monsters:rat",
        "srd52-monsters:riding-horse",
        "srd52-monsters:spider",
        "srd52-monsters:wolf",
        "srd52-monsters:ape",
        "srd52-monsters:black-bear",
        "srd52-monsters:brown-bear",
        "srd52-monsters:owl",
      ],
    });
    expect(selections.find((s) => s.key === "elemental-fury")).toMatchObject({ selected: ["primal-strike"], remaining: 0 });
    expect(built.conditionImmunities).toEqual(["srd52:poisoned"]);
    expect(built.resistances).toEqual(["srd52:lightning"]);
  });
});

describe("level 20", () => {
  it("has the features of the table and the subclass at each level", () => {
    const { built } = build(druidAt(20));
    const names = (level: number) => built.features.filter((f) => f.level === level).map((f) => f.name);
    expect([1, 2, 5, 6, 7, 10, 14, 15, 18, 19, 20].map(names)).toEqual([
      ["Spellcasting", "Druidic", "Primal Order"],
      ["Wild Shape", "Wild Companion"],
      ["Wild Resurgence"],
      ["Natural Recovery"],
      ["Elemental Fury"],
      ["Nature's Ward"],
      ["Nature's Sanctuary"],
      ["Improved Elemental Fury"],
      ["Beast Spells"],
      ["Epic Boon"],
      ["Archdruid"],
    ]);
    expect(feature(built, "Archdruid")?.uses).toEqual({ amount: 1, recover: longRest });
  });

  it("offers a feat at levels 4, 8, 12 and 16, and the Epic Boon at 19", () => {
    const { selections } = build(druidAt(20));
    const names = (level: number) =>
      selections.filter((s) => s.path.slice(0, 4).join("/") === `class/srd52:druid/levels/level-${level}` && s.path.length === 5).map((s) => s.name);
    for (const level of [4, 8, 12, 16]) expect(names(level)).toContain("Ability Score Improvement");
    expect(names(19)).toEqual(["Epic Boon"]);
  });
});

describe("levels 1 to 20", () => {
  for (let level = 1; level <= 20; level++) {
    it(`builds level ${level} with no open selection and no problem`, () => {
      const { built, selections, problems } = build(druidAt(level));
      expect(problems).toEqual([]);
      expect(selections.filter((s) => s.remaining !== 0)).toEqual([]);
      expect(built.classLevels).toEqual({ "srd52:druid": level });
      expect(built.proficiencyBonus).toBe(2 + Math.floor((level - 1) / 4));
      expect(feature(built, "Wild Shape")?.uses?.amount).toBe(level >= 2 ? wildShapeUses(level) : undefined);
      // Beast Shapes (p42): 4 known forms at level 2, 6 at 4, 8 at 8.
      expect(built.wildShape?.knownForms).toBe(
        level >= 2
          ? stepAt(level, [
              [2, 4],
              [4, 6],
              [8, 8],
            ])
          : undefined,
      );
      const row = SRD52.classes.find((c) => c.key === "druid")?.table?.[level - 1];
      expect(built.classColumns["srd52:druid"]).toEqual({ "wild-shape-uses": wildShapeUses(level) });
      expect(built.spellSlots).toEqual(row?.spellcasting?.slots);
      expect(druid(built)?.prepared).toHaveLength(row?.spellcasting?.preparedSpells ?? -1);
    });
  }

  it("has the As a Multiclass Character list: Light armor and Shields (p41)", () => {
    expect(SRD52.classes.find((c) => c.key === "druid")?.multiclass).toEqual({ armorTraining: ["light", "shield"] });
  });
});
