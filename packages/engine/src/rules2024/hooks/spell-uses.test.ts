// Unit tests for Value-based `SpellUses.amount` across the spell hooks (ORC-257).

import { describe, expect, it } from "vitest";
import { buildWithContributions } from "../../core/build.ts";
import type { Entity2024 } from "../evaluate.ts";
import { createTemplate } from "../template.ts";
import { levelOptions, loadTestPack, testClass } from "../testing.ts";

const testSpell = (key: string, name: string, level: number, classes: string[] = ["test:tracker"]) => ({
  key,
  name,
  level,
  school: "divination",
  classes,
  castingTime: "Bonus Action",
  ritual: false,
  range: "90 feet",
  components: { verbal: true, somatic: false },
  duration: "up to 1 hour",
  concentration: true,
});

const LONG_REST = [{ on: "long-rest", amount: "all" }] as const;

describe("SpellUses with Value expressions", () => {
  it("scales uses by classLevels steps in always-prepared-spells, independent of other class levels", () => {
    const loaded = loadTestPack(
      [
        testClass("tracker", {
          levels: [
            {
              level: 1,
              effects: [
                {
                  hook: "always-prepared-spells",
                  args: {
                    abilities: ["wis"],
                    class: "test:tracker",
                    spells: [
                      {
                        spell: "test:mark",
                        level: 1,
                        uses: {
                          amount: {
                            steps: [
                              [1, 2],
                              [5, 3],
                              [9, 4],
                              [13, 5],
                              [17, 6],
                            ],
                            by: { read: "classLevels", entry: "test:tracker" },
                          },
                          recover: [...LONG_REST],
                        },
                      },
                    ],
                  },
                },
              ],
            },
          ],
        }),
        testClass("other"),
      ],
      { spells: [testSpell("mark", "Mark", 1)] },
    );
    expect(loaded.issues).toEqual([]);
    if (!loaded.pack) throw new Error("the test pack does not load");
    const template = createTemplate({ packs: [loaded.pack] });

    const usesAt = (trackerLevel: number, otherLevel = 0) => {
      const entity: Entity2024 = {
        selections: [
          {
            key: "class",
            options: [
              { key: "test:tracker", selections: [{ key: "levels", options: levelOptions(trackerLevel) }] },
              ...(otherLevel > 0 ? [{ key: "test:other", selections: [{ key: "levels", options: levelOptions(otherLevel) }] }] : []),
            ],
          },
        ],
      };
      return buildWithContributions(entity, template).built.spells.find((s) => s.spell === "test:mark")?.uses;
    };

    expect(usesAt(1)).toEqual({ amount: 2, recover: [...LONG_REST] });
    expect(usesAt(4)?.amount).toBe(2);
    // Multiclassing: total level 5 (tracker 4 + other 1) stays at tracker level 4 (2 uses).
    expect(usesAt(4, 1)?.amount).toBe(2);
    expect(usesAt(5)?.amount).toBe(3);
    expect(usesAt(9)?.amount).toBe(4);
    expect(usesAt(13)?.amount).toBe(5);
    expect(usesAt(17)?.amount).toBe(6);
    expect(usesAt(20)?.amount).toBe(6);
  });

  it("supports sum/read/min Value expressions and preserves integer and proficiency-bonus amounts", () => {
    const loaded = loadTestPack(
      [
        testClass("tracker", {
          effects: [
            {
              hook: "always-prepared-spells",
              args: {
                abilities: ["wis"],
                spells: [
                  { spell: "test:fixed", uses: { amount: 2, recover: [...LONG_REST] } },
                  { spell: "test:pb", uses: { amount: "proficiency-bonus", recover: [...LONG_REST] } },
                  {
                    spell: "test:wis",
                    uses: {
                      amount: { sum: [{ read: "abilityModifiers", entry: "wis" }], min: 1 },
                      recover: [...LONG_REST],
                    },
                  },
                ],
              },
            },
          ],
        }),
      ],
      {
        spells: [testSpell("fixed", "Fixed", 1), testSpell("pb", "PB", 1), testSpell("wis", "Wis", 1)],
      },
    );
    expect(loaded.issues).toEqual([]);
    if (!loaded.pack) throw new Error("the test pack does not load");
    const template = createTemplate({ packs: [loaded.pack] });

    const run = (level: number, wis: number) => {
      const entity: Entity2024 = {
        selections: [
          { key: "ability-scores", option: { key: "manual", value: { str: 10, dex: 10, con: 10, int: 10, wis, cha: 10 } } },
          { key: "class", options: [{ key: "test:tracker", selections: [{ key: "levels", options: levelOptions(level) }] }] },
        ],
      };
      const spells = buildWithContributions(entity, template).built.spells;
      return Object.fromEntries(spells.map((s) => [s.spell, s.uses?.amount]));
    };

    // Level 1 (PB 2), Wis 8 (mod -1 clamped to 1).
    expect(run(1, 8)).toEqual({ "test:fixed": 2, "test:pb": 2, "test:wis": 1 });
    // Level 5 (PB 3), Wis 18 (mod +4).
    expect(run(5, 18)).toEqual({ "test:fixed": 2, "test:pb": 3, "test:wis": 4 });
  });

  it("supports Value expressions in always-prepared-choice and spellbook-always-prepared", () => {
    const table = Array.from({ length: 20 }, (_, i) => ({
      level: i + 1,
      proficiencyBonus: 2 + Math.floor(i / 4),
      features: [],
      spellcasting: { cantrips: 0, preparedSpells: 2, slots: [2, 0, 0, 0, 0, 0, 0, 0, 0] },
    }));
    const loaded = loadTestPack(
      [
        testClass("scholar", {
          table,
          effects: [{ hook: "spellcasting", args: { ability: "int", progression: "full", spellbook: { initial: 1, perLevel: 0 } } }],
          levels: [
            {
              level: 1,
              effects: [
                {
                  hook: "always-prepared-choice",
                  args: {
                    name: "Gift",
                    lists: ["test:scholar"],
                    count: 1,
                    exactLevel: 1,
                    uses: {
                      amount: {
                        steps: [
                          [1, 1],
                          [5, 2],
                        ],
                        by: { read: "classLevels", entry: "test:scholar" },
                      },
                      recover: [...LONG_REST],
                    },
                  },
                },
                {
                  hook: "spellbook-always-prepared",
                  args: {
                    name: "Signature",
                    count: 1,
                    level: 1,
                    uses: {
                      amount: {
                        steps: [
                          [1, 1],
                          [5, 3],
                        ],
                        by: { read: "classLevels", entry: "test:scholar" },
                      },
                      recover: [...LONG_REST],
                    },
                  },
                },
              ],
            },
          ],
        }),
      ],
      { spells: [testSpell("mark", "Mark", 1, ["test:scholar"]), testSpell("spark", "Spark", 1, ["test:scholar"])] },
    );
    expect(loaded.issues).toEqual([]);
    if (!loaded.pack) throw new Error("the test pack does not load");
    const template = createTemplate({ packs: [loaded.pack] });

    const run = (level: number) => {
      const entity: Entity2024 = {
        selections: [
          {
            key: "class",
            options: [
              {
                key: "test:scholar",
                selections: [
                  {
                    key: "levels",
                    options: [
                      {
                        key: "level-1",
                        selections: [
                          { key: "gift", option: { key: "test:mark" } },
                          { key: "signature", option: { key: "test:spark" } },
                        ],
                      },
                      ...levelOptions(level).slice(1),
                    ],
                  },
                  { key: "spellbook", options: [{ key: "test:spark" }] },
                ],
              },
            ],
          },
        ],
      };
      const spells = buildWithContributions(entity, template).built.spells;
      return Object.fromEntries(spells.map((s) => [s.spell, s.uses?.amount]));
    };

    expect(run(1)).toEqual({ "test:mark": 1, "test:spark": 1 });
    expect(run(5)).toEqual({ "test:mark": 2, "test:spark": 3 });
  });

  it("refuses invalid amounts (0, negative, arbitrary string, boolean, non-numeric or unknown sheet value)", () => {
    const withAmount = (amount: unknown) =>
      loadTestPack(
        [
          testClass("bad", {
            effects: [
              {
                hook: "always-prepared-spells",
                args: { abilities: ["wis"], spells: [{ spell: "test:mark", uses: { amount, recover: [...LONG_REST] } }] },
              },
            ],
          }),
        ],
        { spells: [testSpell("mark", "Mark", 1, ["test:bad"])] },
      );

    for (const bad of [0, -1, "twice", true, { read: "size" }, { read: "notAField" }]) {
      expect(withAmount(bad).issues.map((i) => i.dropped)).toEqual(["effects"]);
    }
  });
});
