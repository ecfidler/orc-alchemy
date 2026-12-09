// Unit tests for the spellcasting and spellbook hooks: `spellcasting`,
// `extra-cantrips`, `spellbook-spells`, `memorize-spell`, and
// `spellbook-always-prepared` (ORC-229, ORC-232, ORC-254).

import { describe, expect, it } from "vitest";
import { availableSelections, buildWithContributions, canChoose, countRemaining, findProblems } from "../../core/build.ts";
import type { StrictSelection } from "../../core/entity.ts";
import type { Entity2024 } from "../evaluate.ts";
import { loadContentPack } from "../packs.ts";
import { createTemplate } from "../template.ts";
import { testClass, testPackFile } from "../testing.ts";
import { HOOKS } from "./index.ts";

const pack = (classes: unknown[], extra: Record<string, unknown> = {}) => loadContentPack(testPackFile({ classes, ...extra }));

const spell = (
  key: string,
  level: number,
  classes: string[],
  { school = "evocation", castingTime = "Action", ritual = false }: { school?: string; castingTime?: string; ritual?: boolean } = {},
) => ({
  key,
  name: key,
  level,
  school,
  classes,
  castingTime,
  ritual,
  range: "Self",
  components: { verbal: true, somatic: false },
  duration: "Instantaneous",
  concentration: false,
});

const speciesWith = (effect: unknown) =>
  loadContentPack(
    testPackFile({
      classes: [testClass("plain")],
      species: [{ key: "thing", name: "Thing", creatureType: "humanoid", size: "medium", speed: 30, effects: [effect] }],
    }),
  );

describe("spellcasting", () => {
  it("is in the registry, and a class can call it", () => {
    expect(HOOKS.has("spellcasting")).toBe(true);
    const loaded = pack([testClass("mage", { effects: [{ hook: "spellcasting", args: { ability: "int", progression: "half" } }] })]);
    expect(loaded.issues).toEqual([]);
  });

  it("refuses a progression that does not exist, and a record that is not a class", () => {
    const third = pack([testClass("mage", { effects: [{ hook: "spellcasting", args: { ability: "int", progression: "third" } }] })]);
    expect(third.issues.map((i) => i.dropped)).toEqual(["effects"]);
    expect(speciesWith({ hook: "spellcasting", args: { ability: "int", progression: "full" } }).issues.map((i) => i.dropped)).toEqual(["effects"]);
  });
});

describe("extra-cantrips", () => {
  it("is in the registry, and refuses a count of 0 and a record that is not a class", () => {
    expect(HOOKS.has("extra-cantrips")).toBe(true);
    expect(pack([testClass("mage", { effects: [{ hook: "extra-cantrips", args: { name: "More" } }] })]).issues).toEqual([]);
    expect(pack([testClass("mage", { effects: [{ hook: "extra-cantrips", args: { name: "More", count: 0 } }] })]).issues.map((i) => i.dropped)).toEqual([
      "effects",
    ]);
    expect(speciesWith({ hook: "extra-cantrips", args: { name: "More" } }).issues.map((i) => i.dropped)).toEqual(["effects"]);
  });

  it("adds `count` to the Cantrips count, and asks for and keeps that many more cantrips of the class list", () => {
    const table = [{ level: 1, proficiencyBonus: 2, features: [], spellcasting: { cantrips: 1, preparedSpells: 0, slots: [0, 0, 0, 0, 0, 0, 0, 0, 0] } }];
    const effects = [
      { hook: "spellcasting", args: { ability: "int", progression: "full" } },
      { hook: "extra-cantrips", args: { name: "More", count: 2 } },
    ];
    const loaded = pack([testClass("mage", { table, effects }), testClass("plain")], {
      spells: [...["spark", "glow", "chill", "hum"].map((key) => spell(key, 0, ["test:mage"])), spell("other", 0, ["test:plain"])],
    });
    expect(loaded.issues).toEqual([]);
    if (!loaded.pack) throw new Error("the test pack does not load");
    const template = createTemplate({ packs: [loaded.pack] });
    const evaluateWith = (cantrips: string[]) => {
      const entity: Entity2024 = {
        selections: [
          {
            key: "class",
            options: [
              {
                key: "test:mage",
                selections: [
                  { key: "levels", options: [{ key: "level-1" }] },
                  { key: "cantrips", options: cantrips.map((key) => ({ key: `test:${key}` })) },
                ],
              },
            ],
          },
        ],
      };
      const { built } = buildWithContributions(entity, template);
      return { entity, built, problems: findProblems(entity, built, template), selections: availableSelections(entity, built, template) };
    };

    const one = evaluateWith(["spark"]);
    expect(one.built.spellcasting[0].cantripCount).toBe(3);
    const offered = one.selections.filter((s) => s.key === "cantrips").flatMap((s) => s.options.map((o) => o.key));
    expect(new Set(offered)).toEqual(new Set(["test:spark", "test:glow", "test:chill", "test:hum"]));
    const remaining = ({ entity, selections }: typeof one) => selections.filter((s) => s.key === "cantrips").map((s) => countRemaining(entity, s));
    expect(remaining(one)).toEqual([2]);

    const three = evaluateWith(["spark", "glow", "chill"]);
    expect(remaining(three)).toEqual([0]);
    expect(three.problems).toEqual([]);
    expect(three.built.spellcasting[0].cantrips.map((c) => c.spell)).toEqual(["test:spark", "test:glow", "test:chill"]);
  });
});

describe("spellbook, spellbook-spells, memorize-spell, and spellbook-always-prepared", () => {
  const table = Array.from({ length: 5 }, (_, i) => ({
    level: i + 1,
    proficiencyBonus: i >= 4 ? 3 : 2,
    features: [],
    spellcasting: { cantrips: 0, preparedSpells: 2, slots: [2, i >= 2 ? 2 : 0, i >= 4 ? 2 : 0, 0, 0, 0, 0, 0, 0] },
  }));
  const spells = [
    spell("bolt", 1, ["test:mage"], { school: "evocation" }),
    spell("ward", 1, ["test:mage"], { school: "abjuration", castingTime: "Reaction" }),
    spell("rite", 1, ["test:mage"], { school: "divination", ritual: true }),
    spell("mist", 1, ["test:mage"], { school: "conjuration" }),
    spell("blast", 2, ["test:mage"], { school: "evocation" }),
    spell("veil", 2, ["test:mage"], { school: "illusion" }),
    spell("haze", 2, ["test:mage"], { school: "conjuration" }),
    spell("charm", 2, ["test:mage"], { school: "enchantment" }),
    spell("nova", 3, ["test:mage"], { school: "evocation" }),
    spell("snare", 3, ["test:mage"], { school: "abjuration" }),
  ];
  const mage = testClass("mage", {
    table,
    effects: [
      {
        hook: "spellcasting",
        args: { ability: "int", progression: "full", preparedChange: "long-rest-any", spellbook: { initial: 2, perLevel: 1, ritualAdept: true } },
      },
      {
        hook: "spellbook-spells",
        args: {
          name: "School Savant",
          school: "evocation",
          counts: [
            [3, 1],
            [5, 2],
          ],
        },
      },
    ],
    levels: [
      { level: 2, effects: [{ hook: "memorize-spell", args: { count: 1 } }] },
      { level: 4, effects: [{ hook: "spellbook-always-prepared", args: { name: "Mastered", level: 1, castingTime: "Action", atWill: true } }] },
      {
        level: 5,
        effects: [
          {
            hook: "spellbook-always-prepared",
            args: { name: "Signature", count: 2, level: 3, uses: { amount: 1, recover: [{ on: "short-rest", amount: "all" }] } },
          },
        ],
      },
    ],
  });
  const loaded = pack([mage], { spells });
  if (!loaded.pack) throw new Error("the test pack does not load");
  const template = createTemplate({ packs: [loaded.pack] });

  const buildMage = (
    level: number,
    {
      book = [],
      savant = [],
      prepared = [],
      levelChoices = {},
    }: { book?: string[]; savant?: string[]; prepared?: string[]; levelChoices?: Record<number, StrictSelection[]> } = {},
  ) => {
    const entity: Entity2024 = {
      selections: [
        { key: "ability-scores", option: { key: "manual", value: { str: 10, dex: 10, con: 10, int: 16, wis: 10, cha: 10 } } },
        {
          key: "class",
          options: [
            {
              key: "test:mage",
              selections: [
                {
                  key: "levels",
                  options: Array.from({ length: level }, (_, i) => ({
                    key: `level-${i + 1}`,
                    ...(levelChoices[i + 1] ? { selections: levelChoices[i + 1] } : {}),
                  })),
                },
                { key: "spellbook", options: book.map((key) => ({ key: `test:${key}` })) },
                ...(savant.length > 0 ? [{ key: "school-savant", options: savant.map((key) => ({ key: `test:${key}` })) }] : []),
                { key: "prepared-spells", options: prepared.map((key) => ({ key: `test:${key}` })) },
              ],
            },
          ],
        },
      ],
    };
    const { built } = buildWithContributions(entity, template);
    return { entity, built, problems: findProblems(entity, built, template), selections: availableSelections(entity, built, template) };
  };

  it("registers all three new hooks and validates their arguments", () => {
    expect(loaded.issues).toEqual([]);
    expect(["spellbook-spells", "memorize-spell", "spellbook-always-prepared"].every((name) => HOOKS.has(name))).toBe(true);
    // Out-of-order steps and non-class targets drop effects.
    expect(
      pack([
        testClass("bad", {
          effects: [
            {
              hook: "spellbook-spells",
              args: {
                name: "Bad",
                counts: [
                  [5, 2],
                  [3, 1],
                ],
              },
            },
          ],
        }),
      ]).issues.map((i) => i.dropped),
    ).toEqual(["effects"]);
    expect(
      pack([testClass("bad", { effects: [{ hook: "spellbook-spells", args: { name: "Bad", school: "chronurgy", counts: [[3, 1]] } }] })]).issues.map(
        (i) => i.dropped,
      ),
    ).toEqual(["effects"]);
    expect(speciesWith({ hook: "memorize-spell", args: {} }).issues.map((i) => i.dropped)).toEqual(["effects"]);
    expect(speciesWith({ hook: "spellbook-always-prepared", args: { name: "M", level: 1 } }).issues.map((i) => i.dropped)).toEqual(["effects"]);

    // A missing `class` reference on a subclass attributes the LoadIssue to the subclass's own effects.
    const missingClassHooks = [
      { hook: "spellbook-spells", args: { name: "Savant", class: "test:missing", counts: [[3, 1]] } },
      { hook: "memorize-spell", args: { class: "test:missing", count: 1 } },
      { hook: "spellbook-always-prepared", args: { name: "Mastered", class: "test:missing", level: 1 } },
    ];
    for (const effect of missingClassHooks) {
      const result = pack([testClass("mage")], {
        subclasses: [{ key: "sub", name: "Sub", class: "test:mage", effects: [effect] }],
      });
      expect(result.issues).toEqual([
        {
          path: ["subclasses", 0, "effects"],
          dropped: "effects",
          message: expect.stringContaining('no class "test:missing"'),
        },
      ]);
      expect(result.issues[0].message.startsWith("test:missing")).toBe(false);
    }
  });

  it("tracks spellbook count, unprepared ritual spells, and requires prepared spells to be in the spellbook", () => {
    const ok = buildMage(1, { book: ["bolt", "rite"], prepared: ["bolt"] });
    expect(ok.problems).toEqual([]);
    expect(ok.built.spellcasting[0].spellbook).toMatchObject({ count: 2, ritualAdept: true, shortRestPreparedSwap: 0 });
    expect(ok.built.spellcasting[0].spellbook?.ritualSpells.map((s) => s.spell)).toEqual(["test:rite"]);

    const outside = buildMage(1, { book: ["bolt", "rite"], prepared: ["mist"] });
    expect(outside.problems.map((p) => p.reason)).toEqual(['"mist" needs: In your spellbook']);
  });

  it("applies memorize-spell at its level and adds school-filtered spells via spellbook-spells", () => {
    const level2 = buildMage(2, { book: ["bolt", "rite", "mist"], prepared: ["bolt", "mist"] });
    expect(level2.built.spellcasting[0].spellbook?.shortRestPreparedSwap).toBe(1);

    const level3 = buildMage(3, { book: ["bolt", "rite", "mist", "veil"], savant: ["blast"], prepared: ["bolt", "blast"] });
    expect(level3.problems).toEqual([]);
    expect(level3.built.spellcasting[0].spellbook?.count).toBe(5);
    expect(level3.built.spellcasting[0].spellbook?.spells.map((s) => s.spell)).toContain("test:blast");
    const savantChoice = level3.selections.find((s) => s.key === "school-savant");
    expect(savantChoice?.options.map((o) => o.key)).toEqual(["test:blast", "test:bolt", "test:nova"]);
    // Duplicate spell already in base spellbook fails notAlready.
    const dup = buildMage(3, { book: ["bolt", "rite", "mist", "veil"], savant: ["bolt"], prepared: ["bolt"] });
    expect(dup.problems.map((p) => p.reason)).toEqual(['"bolt" needs: Not in your spellbook already', '"bolt" needs: Not in your spellbook already']);
  });

  it("enforces base spellbook and spellbook-spells caps independently, including on level drop", () => {
    // At level 3: base cap is 4, savant cap is 1 (total 5). Putting 5 base spells and 0 savant spells
    // flags the 5th base spell and does not block picking a savant spell.
    const excessBase = buildMage(3, { book: ["ward", "rite", "mist", "veil", "haze"], prepared: ["ward", "mist"] });
    expect(excessBase.problems.map((p) => p.reason)).toEqual(['"haze" needs: No more spells than the Spellbook count']);
    const savantOptions = excessBase.selections.find((s) => s.key === "school-savant")?.options ?? [];
    const blastOption = savantOptions.find((o) => o.key === "test:blast");
    expect(blastOption && canChoose(blastOption, excessBase.built)).toBe(true);

    const excessBaseWithSavant = buildMage(3, { book: ["ward", "rite", "mist", "veil", "haze"], savant: ["blast"], prepared: ["ward", "blast"] });
    expect(excessBaseWithSavant.problems.map((p) => p.reason)).toEqual(['"haze" needs: No more spells than the Spellbook count']);
    expect(excessBaseWithSavant.built.spellcasting[0].spellbook?.spells.find((s) => s.spell === "test:blast")?.from).toBe("school-savant");
    expect(excessBaseWithSavant.built.spellcasting[0].spellbook?.spells.find((s) => s.spell === "test:ward")?.from).toBeUndefined();

    // Level 5 (base cap 6, savant cap 2) dropped to level 3 (base cap 4, savant cap 1) with level <= 2 spells:
    // flags only the 2 excess base spells and 1 excess savant spell independently.
    const choices = { book: ["ward", "rite", "mist", "veil", "haze", "charm"], savant: ["bolt", "blast"], prepared: ["ward", "bolt"] };
    expect(buildMage(5, choices).problems).toEqual([]);
    const dropped = buildMage(3, choices);
    expect(dropped.problems.map((p) => p.reason)).toEqual([
      '"haze" needs: No more spells than the Spellbook count',
      '"charm" needs: No more spells than the Spellbook count',
      '"blast" needs: No more spells than the Spellbook count',
    ]);
  });

  it("grants always-prepared spells from the spellbook with atWill or uses, filtering by level and castingTime", () => {
    const level5 = buildMage(5, {
      book: ["bolt", "ward", "rite", "mist", "veil", "snare"],
      savant: ["blast", "nova"],
      prepared: ["ward", "mist"],
      levelChoices: {
        4: [{ key: "mastered", option: { key: "test:bolt" } }],
        5: [{ key: "signature", options: [{ key: "test:nova" }, { key: "test:snare" }] }],
      },
    });
    expect(level5.problems).toEqual([]);
    // Int +3, PB +3: DC 14, attack +6.
    expect(level5.built.spells).toEqual([
      {
        spell: "test:bolt",
        name: "bolt",
        level: 1,
        ritual: false,
        concentration: false,
        source: "test:mage",
        ability: "int",
        saveDc: 14,
        attackBonus: 6,
        atWill: true,
      },
      {
        spell: "test:nova",
        name: "nova",
        level: 3,
        ritual: false,
        concentration: false,
        source: "test:mage",
        ability: "int",
        saveDc: 14,
        attackBonus: 6,
        uses: { amount: 1, recover: [{ on: "short-rest", amount: "all" }] },
      },
      {
        spell: "test:snare",
        name: "snare",
        level: 3,
        ritual: false,
        concentration: false,
        source: "test:mage",
        ability: "int",
        saveDc: 14,
        attackBonus: 6,
        uses: { amount: 1, recover: [{ on: "short-rest", amount: "all" }] },
      },
    ]);
    // Mastered only offers Action level-1 spells that are in the spellbook (bolt, rite, mist — not Reaction `ward`).
    const masteredChoice = level5.selections.find((s) => s.key === "mastered");
    expect(masteredChoice?.options.filter((o) => canChoose(o, level5.built)).map((o) => o.key)).toEqual(["test:bolt", "test:rite", "test:mist"]);
  });

  it("resolves proficiency-bonus uses on spellbook-always-prepared", () => {
    const pbMage = testClass("mage", {
      table,
      effects: [
        { hook: "spellcasting", args: { ability: "int", progression: "full", spellbook: { initial: 2, perLevel: 1 } } },
        {
          hook: "spellbook-always-prepared",
          args: { name: "PB Spell", level: 1, uses: { amount: "proficiency-bonus", recover: [{ on: "long-rest", amount: "all" }] } },
        },
      ],
    });
    const pbLoaded = pack([pbMage], { spells });
    expect(pbLoaded.issues).toEqual([]);
    if (!pbLoaded.pack) throw new Error("the test pack does not load");
    const pbTemplate = createTemplate({ packs: [pbLoaded.pack] });
    const atLevel = (level: number) => {
      const entity: Entity2024 = {
        selections: [
          {
            key: "class",
            options: [
              {
                key: "test:mage",
                selections: [
                  { key: "levels", options: Array.from({ length: level }, (_, i) => ({ key: `level-${i + 1}` })) },
                  { key: "spellbook", options: [{ key: "test:bolt" }, { key: "test:ward" }] },
                  { key: "pb-spell", option: { key: "test:bolt" } },
                ],
              },
            ],
          },
        ],
      };
      return buildWithContributions(entity, pbTemplate).built;
    };
    expect(atLevel(1).spells[0].uses).toEqual({ amount: 2, recover: [{ on: "long-rest", amount: "all" }] });
    expect(atLevel(5).spells[0].uses).toEqual({ amount: 3, recover: [{ on: "long-rest", amount: "all" }] });
  });
});
