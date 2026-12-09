// The Sorcerer and Draconic Sorcery (ORC-255), SRD 5.2.1 p65 to p69. The
// character is the golden Sorcerer: a Dragonborn Acolyte with Cha 17 at
// level 1, Draconic Sorcery. golden/characters/sorcerer.ts has its full
// sheet at levels 1, 6 and 20.

import { describe, expect, it } from "vitest";
import { sorcererAt } from "../../golden/characters/sorcerer.ts";
import { SRD52 } from "./built-in.ts";
import { type Entity2024, evaluate } from "./evaluate.ts";

const build = (entity: Entity2024) => evaluate(entity, { rules: "2024" });
type Built = ReturnType<typeof build>["built"];
const feature = (built: Built, name: string) => built.features.find((f) => f.name === name);
const sorcerer = (built: Built) => built.spellcasting.find((entry) => entry.class === "srd52:sorcerer");
const longRest = [{ on: "long-rest", amount: "all" }];

/** The Sorcerer Features table (p65): counts, Sorcery Points, and spell slots at the checked levels. */
const TABLE = {
  1: { cantrips: 4, prepared: 2, sorceryPoints: 0, slots: [2, 0, 0, 0, 0, 0, 0, 0, 0] },
  3: { cantrips: 4, prepared: 6, sorceryPoints: 3, slots: [4, 2, 0, 0, 0, 0, 0, 0, 0] },
  5: { cantrips: 5, prepared: 9, sorceryPoints: 5, slots: [4, 3, 2, 0, 0, 0, 0, 0, 0] },
  11: { cantrips: 6, prepared: 16, sorceryPoints: 11, slots: [4, 3, 3, 3, 2, 1, 0, 0, 0] },
  20: { cantrips: 6, prepared: 22, sorceryPoints: 20, slots: [4, 3, 3, 3, 3, 2, 2, 1, 1] },
} as const;

describe("the spell slots, counts, and Sorcery Points", () => {
  for (const [level, { cantrips, prepared, sorceryPoints, slots }] of Object.entries(TABLE)) {
    const n = Number(level);
    it(`at level ${level} match the Sorcerer Features table and fill the lists`, () => {
      const { built, problems } = build(sorcererAt(n));
      expect(problems).toEqual([]);
      expect(built.spellSlots).toEqual(slots);
      expect(built.classColumns["srd52:sorcerer"]).toEqual({ "sorcery-points": sorceryPoints });
      if (n >= 2) {
        expect(feature(built, "Font of Magic")?.uses).toEqual({ amount: sorceryPoints, recover: longRest });
      } else {
        expect(feature(built, "Font of Magic")).toBeUndefined();
      }
      const entry = sorcerer(built);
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
  it("has Sorcerer proficiencies, no armor training, Innate Sorcery 2/Long Rest, and empty multiclass proficiencies", () => {
    const { built } = build(sorcererAt(1));
    expect(built.weaponProficiencies).toEqual(["simple"]);
    expect(built.armorTraining).toEqual([]);
    expect(built.savingThrowProficiencies).toEqual(["con", "cha"]);
    expect(built.classColumns["srd52:sorcerer"]).toEqual({ "sorcery-points": 0 });
    expect(feature(built, "Innate Sorcery")?.uses).toEqual({ amount: 2, recover: longRest });
    expect(built.metamagic).toEqual([]);

    // SRD 5.2.1 p65: As a Multiclass Character gives only Hit Point Die and level 1 features.
    const record = SRD52.classes.find((c) => c.key === "sorcerer");
    expect(record?.multiclass).toEqual({});
  });
});

describe("level 2, 10, and 17: Font of Magic and Metamagic", () => {
  it("pools Metamagic options across levels (2 at 2, 4 at 10, 6 at 17) and allows replacing an option", () => {
    for (const [level, count] of [
      [2, 2],
      [10, 4],
      [17, 6],
    ] as const) {
      const { built, selections, problems } = build(sorcererAt(level));
      expect(problems).toEqual([]);
      expect(built.metamagic).toHaveLength(count);
      const pool = selections.find((s) => s.actualPath.join("/") === "metamagic");
      expect(pool).toMatchObject({ name: "Metamagic", min: count, max: count, remaining: 0, optionCount: 10 });
    }

    // Replacing Quickened Spell with Empowered Spell when leveling up to level 3 keeps all choices valid.
    const swapped = build(sorcererAt(3, { metamagic: ["empowered-spell", "subtle-spell"] }));
    expect(swapped.problems).toEqual([]);
    expect(swapped.built.metamagic).toEqual(["srd52:empowered-spell", "srd52:subtle-spell"]);
  });
});

describe("level 3: Draconic Sorcery", () => {
  it("adds Draconic Resilience HP (+Sorcerer level) and unarmored AC (10 + Dex + Cha)", () => {
    const { built, problems } = build(sorcererAt(3));
    expect(problems).toEqual([]);
    expect(built.subclasses).toEqual({ "srd52:sorcerer": "srd52:draconic-sorcery" });
    // Level 3 HP: L1 (6) + 2 x fixed 4 (8) + 3 x Con 1 (3) + Draconic Resilience 3 = 20 (p65, p68).
    expect(built.maxHitPoints).toBe(20);
    // Draconic Resilience AC: 10 + Dex 2 + Cha 3 = 15 (p68).
    expect(built.armorClassFormula).toBe("srd52:draconic-sorcery/draconic-resilience");
    expect(built.unarmoredArmorClass).toBe(15);
    expect(built.armorClass).toBe(15);
  });

  it("keeps Draconic Resilience with a Shield and overrides it when wearing armor", () => {
    // Draconic Resilience applies while not wearing armor, so a Shield keeps the formula (unlike Monk Unarmored Defense).
    const withShield = build(sorcererAt(3, { shield: true })).built;
    expect(withShield.shield).toBe(true);
    expect(withShield.armorClassFormula).toBe("srd52:draconic-sorcery/draconic-resilience");
    // Without Shield training (p92), the Shield does not add +2, so AC stays 15.
    expect(withShield.armorClass).toBe(15);

    // Worn armor overrides Draconic Resilience: Leather Armor 11 + Dex 2 = 13, and blocks spellcasting without Light armor training.
    const armored = build(sorcererAt(3, { armor: "srd52:leather-armor" })).built;
    expect(armored.armorClassFormula).toBe("armor");
    expect(armored.armorClass).toBe(13);
    expect(armored.armorWithoutTraining).toBe(true);
    expect(armored.spellcastingBlocked).toBe(true);
  });

  it("unlocks Draconic Spells at levels 3, 5, 7, and 9, always prepared and excluded from prepared choices", () => {
    const draconicAt = (level: number) =>
      build(sorcererAt(level))
        .built.spells.filter((s) => s.source === "srd52:draconic-sorcery")
        .map((s) => s.spell);

    expect(draconicAt(2)).toEqual([]);
    expect(draconicAt(3)).toEqual(["srd52:alter-self", "srd52:chromatic-orb", "srd52:command", "srd52:dragons-breath"]);
    expect(draconicAt(5)).toEqual(["srd52:alter-self", "srd52:chromatic-orb", "srd52:command", "srd52:dragons-breath", "srd52:fear", "srd52:fly"]);
    expect(draconicAt(7)).toEqual([
      "srd52:alter-self",
      "srd52:chromatic-orb",
      "srd52:command",
      "srd52:dragons-breath",
      "srd52:fear",
      "srd52:fly",
      "srd52:arcane-eye",
      "srd52:charm-monster",
    ]);
    expect(draconicAt(9)).toEqual([
      "srd52:alter-self",
      "srd52:chromatic-orb",
      "srd52:command",
      "srd52:dragons-breath",
      "srd52:fear",
      "srd52:fly",
      "srd52:arcane-eye",
      "srd52:charm-monster",
      "srd52:legend-lore",
      "srd52:summon-dragon",
    ]);

    // Draconic Spells do not count against the prepared count and are refused in the prepared pool (p65, p68).
    const l3 = build(sorcererAt(3));
    expect(sorcerer(l3.built)?.prepared).toHaveLength(6);
    const dupPrepared = build(sorcererAt(3, { prepared: ["burning-hands", "detect-magic", "magic-missile", "shield", "misty-step", "chromatic-orb"] }));
    expect(dupPrepared.problems.map((p) => p.reason)).toEqual(['"Chromatic Orb" needs: Not always prepared already']);
  });
});

describe("level 5, 6, 14, 18, and 20 features", () => {
  it("grants Sorcerous Restoration (1/Long Rest) at level 5", () => {
    expect(feature(build(sorcererAt(4)).built, "Sorcerous Restoration")).toBeUndefined();
    expect(feature(build(sorcererAt(5)).built, "Sorcerous Restoration")?.uses).toEqual({ amount: 1, recover: longRest });
  });

  it("grants Elemental Affinity resistance at level 6 for the chosen damage type", () => {
    expect(build(sorcererAt(5)).built.resistances).toEqual(["srd52:fire"]);
    expect(build(sorcererAt(6, { affinity: "cold" })).built.resistances).toEqual(["srd52:cold", "srd52:fire"]);
    expect(build(sorcererAt(6, { affinity: "lightning" })).built.resistances).toEqual(["srd52:lightning", "srd52:fire"]);
  });

  it("grants Dragon Wings (level 14) and Dragon Companion (level 18) with 1/Long Rest uses, plus feat choices at 4, 8, 12, 16, 19", () => {
    expect(feature(build(sorcererAt(13)).built, "Dragon Wings")).toBeUndefined();
    expect(feature(build(sorcererAt(14)).built, "Dragon Wings")?.uses).toEqual({ amount: 1, recover: longRest });
    expect(feature(build(sorcererAt(17)).built, "Dragon Companion")).toBeUndefined();
    expect(feature(build(sorcererAt(18)).built, "Dragon Companion")?.uses).toEqual({ amount: 1, recover: longRest });

    const { built, selections } = build(sorcererAt(20));
    const names = (level: number) => built.features.filter((f) => f.level === level).map((f) => f.name);
    expect([1, 2, 3, 5, 6, 7, 14, 18, 19, 20].map(names)).toEqual([
      ["Spellcasting", "Innate Sorcery"],
      ["Font of Magic", "Metamagic"],
      ["Sorcerer Subclass", "Draconic Resilience", "Draconic Spells"],
      ["Sorcerous Restoration"],
      ["Elemental Affinity"],
      ["Sorcery Incarnate"],
      ["Dragon Wings"],
      ["Dragon Companion"],
      ["Epic Boon"],
      ["Arcane Apotheosis"],
    ]);

    const levelChoices = (level: number) =>
      selections.filter((s) => s.path.slice(0, 4).join("/") === `class/srd52:sorcerer/levels/level-${level}` && s.path.length === 5).map((s) => s.name);
    for (const level of [4, 8, 12, 16]) expect(levelChoices(level)).toContain("Ability Score Improvement");
    expect(levelChoices(19)).toEqual(["Epic Boon"]);
  });
});

describe("levels 1 to 20", () => {
  for (let level = 1; level <= 20; level++) {
    it(`builds level ${level} with no open selection and no problem`, () => {
      const { built, selections, problems } = build(sorcererAt(level));
      expect(problems).toEqual([]);
      expect(selections.filter((s) => s.remaining !== 0)).toEqual([]);
      expect(built.classLevels).toEqual({ "srd52:sorcerer": level });
      expect(built.proficiencyBonus).toBe(2 + Math.floor((level - 1) / 4));
      const row = SRD52.classes.find((c) => c.key === "sorcerer")?.table?.[level - 1];
      expect(built.classColumns["srd52:sorcerer"]).toEqual(row?.columns);
      expect(built.spellSlots).toEqual(row?.spellcasting?.slots);
      expect(sorcerer(built)?.cantrips).toHaveLength(row?.spellcasting?.cantrips ?? -1);
      expect(sorcerer(built)?.prepared).toHaveLength(row?.spellcasting?.preparedSpells ?? -1);
      expect(built.metamagic).toHaveLength(level >= 17 ? 6 : level >= 10 ? 4 : level >= 2 ? 2 : 0);
      if (level >= 2) expect(feature(built, "Font of Magic")?.uses).toEqual({ amount: level, recover: longRest });
    });
  }
});
