// Unit tests for the hooks added for the Bard and College of Lore (ORC-233):
// `jack-of-all-trades`, `extra-spell-lists`, and `always-prepared-choice`.

import { describe, expect, it } from "vitest";
import { availableSelections, buildWithContributions, countRemaining, findProblems } from "../../core/build.ts";
import type { StrictSelection } from "../../core/entity.ts";
import { SKILLS } from "../built.ts";
import type { Entity2024 } from "../evaluate.ts";
import { createTemplate } from "../template.ts";
import { levelOptions, loadTestPack, testClass, testSpell } from "../testing.ts";
import { HOOKS } from "./index.ts";

const fullTable = (levels: number, prepared: number) =>
  Array.from({ length: levels }, (_, i) => {
    const level = i + 1;
    const maxSlot = Math.ceil(level / 2);
    return {
      level,
      proficiencyBonus: 2 + Math.floor((level - 1) / 4),
      features: [],
      spellcasting: {
        cantrips: 1,
        preparedSpells: prepared,
        slots: Array.from({ length: 9 }, (_, s) => (s + 1 <= maxSlot ? 2 : 0)),
      },
    };
  });

describe("jack-of-all-trades", () => {
  const loaded = loadTestPack([
    testClass("minstrel", {
      skills: { choose: 1, from: ["acrobatics", "perception"] },
      levels: [{ level: 2, effects: [{ hook: "jack-of-all-trades" }] }],
    }),
    testClass("polymath", {
      skills: { choose: 18, from: Object.keys(SKILLS) },
      effects: [{ hook: "jack-of-all-trades", args: { name: "Half Proficiency" } }],
    }),
  ]);
  if (!loaded.pack) throw new Error("the test pack does not load");
  const template = createTemplate({ packs: [loaded.pack] });

  const buildAt = (level: number, skill: string) => {
    const entity: Entity2024 = {
      selections: [
        { key: "ability-scores", option: { key: "manual", value: { str: 10, dex: 14, con: 10, int: 10, wis: 12, cha: 10 } } },
        {
          key: "class",
          options: [
            {
              key: "test:minstrel",
              selections: [
                { key: "skill-proficiencies", option: { key: skill } },
                { key: "levels", options: levelOptions(level) },
              ],
            },
          ],
        },
      ],
    };
    return buildWithContributions(entity, template);
  };

  it("is in the registry and rejects invalid arguments", () => {
    expect(HOOKS.has("jack-of-all-trades")).toBe(true);
    expect(loaded.issues).toEqual([]);
    expect(loadTestPack([testClass("bad", { effects: [{ hook: "jack-of-all-trades", args: { name: "" } }] })]).issues.map((i) => i.dropped)).toEqual([
      "effects",
    ]);
  });

  it("adds floor(PB / 2) to non-proficient skills only, and never to Initiative", () => {
    // Level 1: before level 2, no Jack of All Trades.
    const l1 = buildAt(1, "acrobatics").built;
    expect(l1.skillBonuses).toMatchObject({ acrobatics: 4, athletics: 0, perception: 1 });
    expect(l1.passivePerception).toBe(11);

    // Level 2 (PB 2 -> +1), level 5 (PB 3 -> +1), level 9 (PB 4 -> +2), level 13 (PB 5 -> +2), level 17 (PB 6 -> +3).
    for (const [level, pb, half] of [
      [2, 2, 1],
      [5, 3, 1],
      [9, 4, 2],
      [13, 5, 2],
      [17, 6, 3],
    ] as const) {
      const { built, contributions } = buildAt(level, "acrobatics");
      // Proficient Acrobatics: Dex +2 + PB (no JoAT). Non-proficient Athletics: 0 + half. Perception: Wis +1 + half.
      expect(built.skillBonuses).toMatchObject({ acrobatics: 2 + pb, athletics: half, perception: 1 + half });
      expect(built.passivePerception).toBe(11 + half);
      // Initiative stays plain Dex +2 (SRD 5.2.1 p32).
      expect(built.initiative).toBe(2);
      expect(contributions.skillBonuses?.some((c) => c.name === "Jack of All Trades")).toBe(true);
    }

    // When proficient in Perception, Passive Perception gets full PB, not JoAT.
    const aware = buildAt(9, "perception").built;
    expect(aware.skillBonuses.perception).toBe(5);
    expect(aware.passivePerception).toBe(15);
  });

  it("omits the contribution when the character has proficiency in all 18 skills", () => {
    const entity: Entity2024 = {
      selections: [
        {
          key: "class",
          options: [
            {
              key: "test:polymath",
              selections: [
                { key: "skill-proficiencies", options: Object.keys(SKILLS).map((key) => ({ key })) },
                { key: "levels", options: [{ key: "level-1" }] },
              ],
            },
          ],
        },
      ],
    };
    const { contributions } = buildWithContributions(entity, template);
    expect(contributions.skillBonuses?.some((c) => c.name === "Half Proficiency")).toBe(false);
  });
});

describe("extra-spell-lists", () => {
  const loaded = loadTestPack(
    [
      testClass("singer", {
        table: fullTable(5, 2),
        effects: [{ hook: "spellcasting", args: { ability: "cha", progression: "full" } }],
        levels: [{ level: 3, effects: [{ hook: "extra-spell-lists", args: { lists: ["test:mage"] } }] }],
      }),
      testClass("mage"),
      testClass("fighter"),
    ],
    {
      spells: [
        testSpell("chord", 0, ["test:singer"]),
        testSpell("spark", 0, ["test:mage"]),
        testSpell("hum", 1, ["test:singer"]),
        testSpell("lullaby", 1, ["test:singer"]),
        testSpell("bolt", 1, ["test:mage"]),
        testSpell("flare", 2, ["test:mage"]),
        testSpell("nova", 3, ["test:mage"]),
      ],
    },
  );
  if (!loaded.pack) throw new Error("the test pack does not load");
  const template = createTemplate({ packs: [loaded.pack] });

  const evalWith = (classes: Record<string, number>, prepared: string[]) => {
    const entity: Entity2024 = {
      selections: [
        {
          key: "class",
          options: Object.entries(classes).map(([key, level]) => {
            const extra: StrictSelection[] = key === "singer" ? [{ key: "prepared-spells", options: prepared.map((p) => ({ key: `test:${p}` })) }] : [];
            return { key: `test:${key}`, selections: [{ key: "levels", options: levelOptions(level) }, ...extra] };
          }),
        },
      ],
    };
    const { built } = buildWithContributions(entity, template);
    return { entity, built, problems: findProblems(entity, built, template), selections: availableSelections(entity, built, template) };
  };

  it("is in the registry and rejects empty lists or non-class targets", () => {
    expect(HOOKS.has("extra-spell-lists")).toBe(true);
    expect(loaded.issues).toEqual([]);
    expect(loadTestPack([testClass("bad", { effects: [{ hook: "extra-spell-lists", args: { lists: [] } }] })]).issues.map((i) => i.dropped)).toEqual([
      "effects",
    ]);
    const onSpecies = loadTestPack([testClass("mage")], {
      species: [
        {
          key: "s",
          name: "S",
          creatureType: "humanoid",
          size: "medium",
          speed: 30,
          effects: [{ hook: "extra-spell-lists", args: { lists: ["test:mage"] } }],
        },
      ],
    });
    expect(onSpecies.issues.map((i) => i.dropped)).toEqual(["effects"]);
  });

  it("widens prepared spells at the class level only, respecting class level in multiclass, slot cap, and cantrip exclusion", () => {
    // Multiclass Fighter 3 / Singer 2 (total level 5, Singer level 2 < 3): extra list is not unlocked yet.
    const early = evalWith({ fighter: 3, singer: 2 }, ["hum", "bolt"]);
    expect(early.problems.map((p) => p.reason)).toEqual(['"test:bolt" is not an option of "Singer Prepared Spells"']);

    // Singer level 3: Bolt (L1) and Flare (L2) are unlocked; Nova (L3) exceeds maxSpellLevel 2; Spark (L0) is not in cantrips.
    const unlocked = evalWith({ singer: 3 }, ["hum", "flare"]);
    expect(unlocked.problems).toEqual([]);
    expect(unlocked.built.spellcasting[0].prepared.map((s) => s.spell)).toEqual(["test:hum", "test:flare"]);
    const preparedSel = unlocked.selections.find((s) => s.key === "prepared-spells");
    expect(preparedSel && countRemaining(unlocked.entity, preparedSel)).toBe(0);
    expect(unlocked.selections.find((s) => s.key === "cantrips")?.options.map((o) => o.key)).toEqual(["test:chord"]);

    const tooHigh = evalWith({ singer: 3 }, ["hum", "nova"]);
    expect(tooHigh.problems.map((p) => p.reason)).toEqual(['"nova" needs: A spell level for which the class has spell slots']);
  });
});

describe("always-prepared-choice", () => {
  const loaded = loadTestPack(
    [
      testClass("singer", {
        table: fullTable(6, 1),
        effects: [
          { hook: "spellcasting", args: { ability: "cha", progression: "full" } },
          { hook: "always-prepared-spells", args: { abilities: ["cha"], spells: [{ spell: "test:ward" }] } },
        ],
        levels: [
          {
            level: 3,
            effects: [
              {
                hook: "always-prepared-choice",
                args: { name: "Secrets", class: "test:singer", lists: ["test:mage", "test:priest"], count: 2, includeCantrips: true },
              },
            ],
          },
        ],
      }),
      testClass("mage"),
      testClass("priest"),
    ],
    {
      spells: [
        testSpell("spark", 0, ["test:mage"]),
        testSpell("ward", 1, ["test:priest"]),
        testSpell("bolt", 1, ["test:mage"]),
        testSpell("flare", 2, ["test:priest"]),
        testSpell("nova", 3, ["test:mage"]),
        testSpell("hum", 1, ["test:singer"]),
      ],
    },
  );
  if (!loaded.pack) throw new Error("the test pack does not load");
  const template = createTemplate({ packs: [loaded.pack] });

  const evalSecrets = (level: number, picks: string[]) => {
    const entity: Entity2024 = {
      selections: [
        { key: "ability-scores", option: { key: "manual", value: { str: 10, dex: 10, con: 10, int: 10, wis: 10, cha: 16 } } },
        {
          key: "class",
          options: [
            {
              key: "test:singer",
              selections: [
                {
                  key: "levels",
                  options: levelOptions(level).map((o) =>
                    o.key === "level-3" ? { ...o, selections: [{ key: "secrets", options: picks.map((p) => ({ key: `test:${p}` })) }] } : o,
                  ),
                },
              ],
            },
          ],
        },
      ],
    };
    const { built } = buildWithContributions(entity, template);
    return { built, problems: findProblems(entity, built, template) };
  };

  it("is in the registry and rejects invalid arguments", () => {
    expect(HOOKS.has("always-prepared-choice")).toBe(true);
    expect(loaded.issues).toEqual([]);
    expect(
      loadTestPack([testClass("bad", { effects: [{ hook: "always-prepared-choice", args: { name: "X", lists: [], count: 1 } }] })]).issues.map(
        (i) => i.dropped,
      ),
    ).toEqual(["effects"]);
    expect(
      loadTestPack([testClass("bad", { effects: [{ hook: "always-prepared-choice", args: { name: "X", lists: ["test:mage"], count: 0 } }] })]).issues.map(
        (i) => i.dropped,
      ),
    ).toEqual(["effects"]);
  });

  it("grants chosen spells always prepared with the class ability, enforces slot cap, and blocks duplicates", () => {
    // At level 3 (Cha +3, PB +2 -> DC 13, atk +5, maxSpellLevel 2): cantrip Spark + L2 Flare pass.
    const ok = evalSecrets(3, ["spark", "flare"]);
    expect(ok.problems).toEqual([]);
    expect(ok.built.spells.filter((s) => s.spell !== "test:ward")).toEqual([
      { spell: "test:spark", name: "spark", level: 0, ritual: false, concentration: false, source: "test:singer", ability: "cha", saveDc: 13, attackBonus: 5 },
      { spell: "test:flare", name: "flare", level: 2, ritual: false, concentration: false, source: "test:singer", ability: "cha", saveDc: 13, attackBonus: 5 },
    ]);

    // Level 3 spell Nova exceeds maxSpellLevel 2 at level 3, but passes at level 5.
    expect(evalSecrets(3, ["spark", "nova"]).problems.map((p) => p.reason)).toEqual(['"nova" needs: A spell level for which the class has spell slots']);
    expect(evalSecrets(5, ["spark", "nova"]).problems).toEqual([]);

    // Ward is already always prepared; Hum is not on mage or priest lists.
    expect(evalSecrets(3, ["spark", "ward"]).problems.map((p) => p.reason)).toEqual(['"ward" needs: Not always prepared already']);
    expect(evalSecrets(3, ["spark", "hum"]).problems.map((p) => p.reason)).toEqual(['"test:hum" is not an option of "Secrets"']);
  });

  it("supports exactLevel, ritualOnly, uses, omitted lists, and rejects spells already in class cantrips or prepared", () => {
    const ext = loadTestPack(
      [
        testClass("pactcaster", {
          table: fullTable(5, 1),
          effects: [{ hook: "spellcasting", args: { ability: "cha", progression: "pact" } }],
          levels: [
            {
              level: 1,
              effects: [
                { hook: "always-prepared-choice", args: { name: "Tome Cantrips", count: 1, exactLevel: 0 } },
                { hook: "always-prepared-choice", args: { name: "Tome Rituals", count: 1, exactLevel: 1, ritualOnly: true } },
                {
                  hook: "always-prepared-choice",
                  args: {
                    name: "Arcanum",
                    lists: ["test:pactcaster"],
                    count: 1,
                    exactLevel: 6,
                    uses: { amount: 1, recover: [{ on: "long-rest", amount: "all" }] },
                  },
                },
              ],
            },
          ],
        }),
        testClass("cleric"),
      ],
      {
        spells: [
          testSpell("zap", 0, ["test:pactcaster"]),
          testSpell("glow", 0, ["test:cleric"]),
          testSpell("detect", 1, ["test:cleric"], { ritual: true }),
          testSpell("blast", 1, ["test:cleric"]),
          testSpell("shield", 1, ["test:pactcaster"]),
          testSpell("doom", 6, ["test:pactcaster"]),
        ],
      },
    );
    expect(ext.issues).toEqual([]);
    if (!ext.pack) throw new Error("the test pack does not load");
    const tmpl = createTemplate({ packs: [ext.pack] });

    const run = (tomeCantrip: string, tomeRitual: string, arcanum: string) => {
      const entity: Entity2024 = {
        selections: [
          { key: "ability-scores", option: { key: "manual", value: { str: 10, dex: 10, con: 10, int: 10, wis: 10, cha: 16 } } },
          {
            key: "class",
            options: [
              {
                key: "test:pactcaster",
                selections: [
                  { key: "cantrips", options: [{ key: "test:zap" }] },
                  { key: "prepared-spells", options: [{ key: "test:shield" }] },
                  {
                    key: "levels",
                    options: [
                      {
                        key: "level-1",
                        selections: [
                          { key: "tome-cantrips", option: { key: `test:${tomeCantrip}` } },
                          { key: "tome-rituals", option: { key: `test:${tomeRitual}` } },
                          { key: "arcanum", option: { key: `test:${arcanum}` } },
                        ],
                      },
                    ],
                  },
                ],
              },
            ],
          },
        ],
      };
      const { built } = buildWithContributions(entity, tmpl);
      return { built, problems: findProblems(entity, built, tmpl) };
    };

    // Omitted lists allow spells from any class; exactLevel 6 works even when Pact Magic maxSpellLevel is 1; uses attach.
    const ok = run("glow", "detect", "doom");
    expect(ok.problems).toEqual([]);
    expect(ok.built.spells).toEqual([
      {
        spell: "test:glow",
        name: "glow",
        level: 0,
        ritual: false,
        concentration: false,
        source: "test:pactcaster",
        ability: "cha",
        saveDc: 13,
        attackBonus: 5,
      },
      {
        spell: "test:detect",
        name: "detect",
        level: 1,
        ritual: true,
        concentration: false,
        source: "test:pactcaster",
        ability: "cha",
        saveDc: 13,
        attackBonus: 5,
      },
      {
        spell: "test:doom",
        name: "doom",
        level: 6,
        ritual: false,
        concentration: false,
        source: "test:pactcaster",
        ability: "cha",
        saveDc: 13,
        attackBonus: 5,
        uses: { amount: 1, recover: [{ on: "long-rest", amount: "all" }] },
      },
    ]);

    // Non-ritual spell is excluded when ritualOnly is true.
    expect(run("glow", "blast", "doom").problems.map((p) => p.reason)).toEqual(['"test:blast" is not an option of "Tome Rituals"']);

    // Already-known class cantrip is rejected in both directions.
    expect(run("zap", "detect", "doom").problems.map((p) => p.reason)).toContain('"zap" needs: Not always prepared already');
  });
});
