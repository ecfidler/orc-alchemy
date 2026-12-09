// The Warlock and Fiend Patron (ORC-256), SRD 5.2.1 p70 to p76. The character
// is the golden Warlock: a Tiefling Acolyte with Cha 17 at level 1, Fiend
// Patron. golden/characters/warlock.ts has its full sheet at levels 1, 5 and 20.

import { describe, expect, it } from "vitest";
import { warlockAt } from "../../golden/characters/warlock.ts";
import { SRD52 } from "./built-in.ts";
import { type Entity2024, evaluate } from "./evaluate.ts";

const build = (entity: Entity2024) => evaluate(entity, { rules: "2024" });
type Built = ReturnType<typeof build>["built"];
const feature = (built: Built, name: string) => built.features.find((f) => f.name === name);
const warlock = (built: Built) => built.spellcasting.find((entry) => entry.class === "srd52:warlock");
const longRest = [{ on: "long-rest", amount: "all" }];

/** The Warlock Features table (p71): Pact Magic slots, counts, and Eldritch Invocations at the checked levels. */
const TABLE = {
  1: { cantrips: 2, prepared: 2, invocations: 1, pact: { count: 1, level: 1 } },
  3: { cantrips: 2, prepared: 4, invocations: 3, pact: { count: 2, level: 2 } },
  5: { cantrips: 3, prepared: 6, invocations: 5, pact: { count: 2, level: 3 } },
  11: { cantrips: 4, prepared: 11, invocations: 7, pact: { count: 3, level: 5 } },
  20: { cantrips: 4, prepared: 15, invocations: 10, pact: { count: 4, level: 5 } },
} as const;

describe("Pact Magic slots, spell counts, and Eldritch Invocations", () => {
  for (const [level, { cantrips, prepared, invocations, pact }] of Object.entries(TABLE)) {
    const n = Number(level);
    it(`at level ${level} match the Warlock Features table and fill the lists`, () => {
      const { built, problems } = build(warlockAt(n));
      expect(problems).toEqual([]);
      expect(built.pactSlots).toEqual(pact);
      expect(built.spellSlots).toEqual([0, 0, 0, 0, 0, 0, 0, 0, 0]);
      expect(built.classColumns["srd52:warlock"]).toEqual({ "eldritch-invocations": invocations });
      expect(built.invocations).toHaveLength(invocations);
      const entry = warlock(built);
      expect(entry).toMatchObject({
        ability: "cha",
        progression: "pact",
        cantripCount: cantrips,
        preparedCount: prepared,
        maxSpellLevel: pact.level,
        cantripChange: "level-one",
        preparedChange: "level-one",
      });
      expect(entry?.cantrips).toHaveLength(cantrips);
      expect(entry?.prepared).toHaveLength(prepared);
    });
  }
});

describe("level 1 and level 2: proficiencies, multiclass, and Magical Cunning", () => {
  it("has Warlock proficiencies, Light armor training, and Light armor multiclass training", () => {
    const { built } = build(warlockAt(1));
    expect(built.weaponProficiencies).toEqual(["simple"]);
    expect(built.armorTraining).toEqual(["light"]);
    expect(built.savingThrowProficiencies).toEqual(["wis", "cha"]);
    expect(feature(built, "Magical Cunning")).toBeUndefined();

    // SRD 5.2.1 p70: As a Multiclass Character gives Hit Point Die, training with Light armor, and level 1 features.
    const record = SRD52.classes.find((c) => c.key === "warlock");
    expect(record?.multiclass).toEqual({ armorTraining: ["light"] });
  });

  it("grants Magical Cunning (1/Long Rest) at level 2", () => {
    expect(feature(build(warlockAt(2)).built, "Magical Cunning")?.uses).toEqual({ amount: 1, recover: longRest });
  });
});

describe("Fiend Patron subclass features", () => {
  it("unlocks Fiend Spells at levels 3, 5, 7, and 9, always prepared and excluded from prepared choices", () => {
    const fiendAt = (level: number) =>
      build(warlockAt(level))
        .built.spells.filter((s) => s.source === "srd52:fiend-patron")
        .map((s) => s.spell);

    expect(fiendAt(2)).toEqual([]);
    expect(fiendAt(3)).toEqual(["srd52:burning-hands", "srd52:command", "srd52:scorching-ray", "srd52:suggestion"]);
    expect(fiendAt(5)).toEqual(["srd52:burning-hands", "srd52:command", "srd52:scorching-ray", "srd52:suggestion", "srd52:fireball", "srd52:stinking-cloud"]);
    expect(fiendAt(7)).toEqual([
      "srd52:burning-hands",
      "srd52:command",
      "srd52:scorching-ray",
      "srd52:suggestion",
      "srd52:fireball",
      "srd52:stinking-cloud",
      "srd52:fire-shield",
      "srd52:wall-of-fire",
    ]);
    expect(fiendAt(9)).toEqual([
      "srd52:burning-hands",
      "srd52:command",
      "srd52:scorching-ray",
      "srd52:suggestion",
      "srd52:fireball",
      "srd52:stinking-cloud",
      "srd52:fire-shield",
      "srd52:wall-of-fire",
      "srd52:geas",
      "srd52:insect-plague",
    ]);

    // Fiend Spells do not count against prepared count and cannot be chosen again in prepared spells.
    const dupPrepared = build(warlockAt(3, { prepared: ["hex", "charm-person", "comprehend-languages", "suggestion"] }));
    expect(dupPrepared.problems.map((p) => p.reason)).toEqual(['"Suggestion" needs: Not always prepared already']);
  });

  it("grants Dark One's Own Luck uses equal to Cha modifier (minimum 1) at level 6", () => {
    expect(feature(build(warlockAt(5)).built, "Dark One's Own Luck")).toBeUndefined();
    // Level 6 golden Warlock has Cha 18 (+4).
    expect(feature(build(warlockAt(6)).built, "Dark One's Own Luck")?.uses).toEqual({ amount: 4, recover: longRest });
    // Level 8 ASI raises Cha to 20 (+5).
    expect(feature(build(warlockAt(8)).built, "Dark One's Own Luck")?.uses).toEqual({ amount: 5, recover: longRest });
    // With Cha 8 (-1) -> +2 Acolyte = 10 (+0) -> +1 L4 ASI = 11 (+0): minimum 1 use.
    const lowCha = build(warlockAt(6, { scores: { str: 10, dex: 14, con: 12, int: 10, wis: 10, cha: 8 } })).built;
    expect(lowCha.abilityModifiers.cha).toBe(0);
    expect(feature(lowCha, "Dark One's Own Luck")?.uses).toEqual({ amount: 1, recover: longRest });
  });

  it("grants Fiendish Resilience for any non-Force damage type at level 10 and refuses Force", () => {
    expect(build(warlockAt(9)).built.resistances).toEqual(["srd52:fire"]);
    expect(build(warlockAt(10, { resilience: "cold" })).built.resistances).toEqual(["srd52:cold", "srd52:fire"]);
    expect(build(warlockAt(10, { resilience: "psychic" })).built.resistances).toEqual(["srd52:psychic", "srd52:fire"]);
    expect(build(warlockAt(10, { resilience: "force" })).problems.map((p) => p.reason)).toEqual(['"force" is not an option of "Fiendish Resilience"']);
  });

  it("grants Hurl Through Hell (1/Long Rest) at level 14", () => {
    expect(feature(build(warlockAt(13)).built, "Hurl Through Hell")).toBeUndefined();
    expect(feature(build(warlockAt(14)).built, "Hurl Through Hell")?.uses).toEqual({ amount: 1, recover: longRest });
  });
});

describe("Contact Patron and Mystic Arcanum", () => {
  it("grants Contact Other Plane (1/Long Rest) at level 9 and Mystic Arcanum (levels 6 to 9) at 11, 13, 15, 17", () => {
    const warlockGranted = (level: number) =>
      build(warlockAt(level))
        .built.spells.filter((s) => s.source === "srd52:warlock")
        .map((s) => ({ spell: s.spell, level: s.level, uses: s.uses }));

    expect(warlockGranted(8)).toEqual([]);
    expect(warlockGranted(9)).toEqual([{ spell: "srd52:contact-other-plane", level: 5, uses: { amount: 1, recover: longRest } }]);
    expect(warlockGranted(11).map((s) => [s.spell, s.level])).toEqual([
      ["srd52:contact-other-plane", 5],
      ["srd52:true-seeing", 6],
    ]);
    expect(warlockGranted(13).map((s) => [s.spell, s.level])).toEqual([
      ["srd52:contact-other-plane", 5],
      ["srd52:true-seeing", 6],
      ["srd52:plane-shift", 7],
    ]);
    expect(warlockGranted(15).map((s) => [s.spell, s.level])).toEqual([
      ["srd52:contact-other-plane", 5],
      ["srd52:true-seeing", 6],
      ["srd52:plane-shift", 7],
      ["srd52:dominate-monster", 8],
    ]);
    expect(warlockGranted(17)).toEqual([
      { spell: "srd52:contact-other-plane", level: 5, uses: { amount: 1, recover: longRest } },
      { spell: "srd52:true-seeing", level: 6, uses: { amount: 1, recover: longRest } },
      { spell: "srd52:plane-shift", level: 7, uses: { amount: 1, recover: longRest } },
      { spell: "srd52:dominate-monster", level: 8, uses: { amount: 1, recover: longRest } },
      { spell: "srd52:foresight", level: 9, uses: { amount: 1, recover: longRest } },
    ]);
  });
});

describe("Eldritch Invocations prerequisites, repeatable choices, and Pact of the Tome", () => {
  it("reports prerequisite failures for level, missing invocation, replacing a prerequisite invocation, and missing damaging cantrip", () => {
    // Missing Warlock level 5 and Pact of the Blade at level 1.
    const l1Thirsting = build(warlockAt(1, { levelChoices: { 1: [{ key: "eldritch-invocation", option: { key: "srd52:thirsting-blade" } }] } }));
    expect(l1Thirsting.problems.map((p) => p.reason)).toEqual([
      '"Thirsting Blade" needs: Warlock level 5',
      '"Thirsting Blade" needs: Pact of the Blade invocation',
    ]);

    // Replacing Pact of the Blade at level 1 while keeping Thirsting Blade at level 5 reports a prerequisite problem.
    const replacedPrereq = build(warlockAt(5, { levelChoices: { 1: [{ key: "eldritch-invocation", option: { key: "srd52:eldritch-mind" } }] } }));
    expect(replacedPrereq.problems.map((p) => p.reason)).toEqual(['"Thirsting Blade" needs: Pact of the Blade invocation']);

    // Choosing Agonizing Blast or Repelling Blast when only non-damaging cantrips are known fails prerequisites.
    const nonDamaging = build(
      warlockAt(2, {
        cantrips: ["mage-hand", "minor-illusion"],
        levelChoices: {
          2: [
            { key: "eldritch-invocation-1", option: { key: "srd52:agonizing-blast" } },
            { key: "eldritch-invocation-2", option: { key: "srd52:repelling-blast" } },
          ],
        },
      }),
    );
    expect(nonDamaging.problems.map((p) => p.reason)).toEqual([
      '"Agonizing Blast" needs: A Warlock cantrip that deals damage',
      '"Repelling Blast" needs: A Warlock cantrip that deals damage via an attack roll',
    ]);
  });

  it("supports repeatable invocations (Lessons of the First Ones, Agonizing Blast) and rejects duplicate cantrips", () => {
    const l20 = build(warlockAt(20));
    expect(l20.problems).toEqual([]);
    // Lessons of the First Ones taken twice (Alert at L2, Savage Attacker at L15).
    expect(l20.built.feats.filter((f) => f.category === "origin").map((f) => f.key)).toEqual(["srd52:alert", "srd52:savage-attacker", "srd52:magic-initiate"]);
    // Agonizing Blast taken twice for two distinct cantrips (Eldritch Blast at L2, Chill Touch at L9).
    expect(l20.built.invocations.filter((i) => i.key === "srd52:agonizing-blast").map((i) => i.cantrip)).toEqual(["srd52:eldritch-blast", "srd52:chill-touch"]);

    // Picking Agonizing Blast twice for Eldritch Blast reports a prerequisite problem.
    const dupCantrip = build(
      warlockAt(9, {
        levelChoices: {
          9: [
            {
              key: "eldritch-invocation",
              option: { key: "srd52:agonizing-blast", selections: [{ key: "cantrip", option: { key: "srd52:eldritch-blast" } }] },
            },
          ],
        },
      }),
    );
    expect(dupCantrip.problems.map((p) => p.reason)).toEqual([
      '"Eldritch Blast" needs: Not already chosen for this invocation',
      '"Eldritch Blast" needs: Not already chosen for this invocation',
    ]);

    // Picking a repeatable Origin feat (Skilled) twice via Lessons of the First Ones reports a prerequisite problem (p73).
    const skilledChoice = (skills: readonly string[]) => ({
      key: "srd52:lessons-of-the-first-ones",
      selections: [
        {
          key: "lessons-of-the-first-ones",
          option: { key: "srd52:skilled", selections: [{ key: "skilled", options: skills.map((key) => ({ key })) }] },
        },
      ],
    });
    const dupSkilled = build(
      warlockAt(2, {
        levelChoices: {
          2: [
            { key: "eldritch-invocation-1", option: skilledChoice(["acrobatics", "athletics", "stealth"]) },
            { key: "eldritch-invocation-2", option: skilledChoice(["history", "nature", "perception"]) },
          ],
        },
      }),
    );
    expect(dupSkilled.problems.map((p) => p.reason)).toEqual([
      '"Skilled" needs: Not already chosen for this invocation',
      '"Skilled" needs: Not already chosen for this invocation',
    ]);
  });

  it("supports Pact of the Tome cantrips and level 1 rituals from any class, Gift of the Protectors uses, and qualifying for Agonizing Blast", () => {
    const tome = build(
      warlockAt(9, {
        cantrips: ["mage-hand", "minor-illusion", "chill-touch"],
        levelChoices: {
          1: [
            {
              key: "eldritch-invocation",
              option: {
                key: "srd52:pact-of-the-tome",
                selections: [
                  { key: "book-of-shadows-cantrips", options: [{ key: "srd52:vicious-mockery" }, { key: "srd52:ray-of-frost" }, { key: "srd52:light" }] },
                  { key: "book-of-shadows-rituals", options: [{ key: "srd52:identify" }, { key: "srd52:detect-magic" }] },
                ],
              },
            },
          ],
          2: [
            {
              key: "eldritch-invocation-1",
              option: { key: "srd52:agonizing-blast", selections: [{ key: "cantrip", option: { key: "srd52:vicious-mockery" } }] },
            },
            { key: "eldritch-invocation-2", option: { key: "srd52:armor-of-shadows" } },
          ],
          5: [
            { key: "eldritch-invocation-1", option: { key: "srd52:eldritch-mind" } },
            { key: "eldritch-invocation-2", option: { key: "srd52:devils-sight" } },
          ],
          9: [{ key: "eldritch-invocation", option: { key: "srd52:gift-of-the-protectors" } }],
        },
      }),
    );
    expect(tome.problems).toEqual([]);
    expect(tome.selections.filter((s) => s.remaining !== 0)).toEqual([]);
    expect(tome.built.spells.filter((s) => s.source === "srd52:pact-of-the-tome").map((s) => s.spell)).toEqual([
      "srd52:vicious-mockery",
      "srd52:ray-of-frost",
      "srd52:light",
      "srd52:identify",
      "srd52:detect-magic",
    ]);
    expect(tome.built.spells.find((s) => s.source === "srd52:armor-of-shadows")).toMatchObject({ spell: "srd52:mage-armor", atWill: true });
    expect(tome.built.invocations.find((i) => i.key === "srd52:agonizing-blast")?.cantrip).toBe("srd52:vicious-mockery");
    expect(feature(tome.built, "Gift of the Protectors")?.uses).toEqual({ amount: 1, recover: longRest });
  });
});

describe("levels 1 to 20", () => {
  for (let level = 1; level <= 20; level++) {
    it(`builds level ${level} with no open selection and no problem`, () => {
      const { built, selections, problems } = build(warlockAt(level));
      expect(problems).toEqual([]);
      expect(selections.filter((s) => s.remaining !== 0)).toEqual([]);
      expect(built.classLevels).toEqual({ "srd52:warlock": level });
      expect(built.proficiencyBonus).toBe(2 + Math.floor((level - 1) / 4));
      const row = SRD52.classes.find((c) => c.key === "warlock")?.table?.[level - 1];
      expect(built.classColumns["srd52:warlock"]).toEqual(row?.columns);
      expect(built.spellSlots).toEqual([0, 0, 0, 0, 0, 0, 0, 0, 0]);
      expect(warlock(built)?.cantrips).toHaveLength(row?.spellcasting?.cantrips ?? -1);
      expect(warlock(built)?.prepared).toHaveLength(row?.spellcasting?.preparedSpells ?? -1);
      expect(built.invocations).toHaveLength(Number(row?.columns?.["eldritch-invocations"] ?? -1));
    });
  }
});
