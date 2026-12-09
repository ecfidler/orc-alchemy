// Unit tests for the `metamagic` hook (ORC-255, SRD 5.2.1 p66).

import { describe, expect, it } from "vitest";
import { availableSelections, buildWithContributions, countRemaining, findProblems } from "../../core/build.ts";
import type { Entity2024 } from "../evaluate.ts";
import { loadContentPack } from "../packs.ts";
import { createTemplate } from "../template.ts";
import { loadTestPack, testClass, testPackEnvelope } from "../testing.ts";
import { HOOKS } from "./index.ts";

const metamagicRecord = (key: string, name: string, cost = 1) => ({ key, name, cost });

const levelOpts = (n: number) => Array.from({ length: n }, (_, i) => ({ key: `level-${i + 1}` }));

describe("metamagic", () => {
  const loaded = loadTestPack(
    [
      testClass("caster", {
        levels: [
          { level: 2, effects: [{ hook: "metamagic", args: { count: 2 } }] },
          { level: 10, effects: [{ hook: "metamagic", args: { count: 2 } }] },
          { level: 17, effects: [{ hook: "metamagic", args: { count: 2 } }] },
        ],
      }),
    ],
    {
      metamagic: [
        metamagicRecord("careful-spell", "Careful Spell", 1),
        metamagicRecord("distant-spell", "Distant Spell", 1),
        metamagicRecord("empowered-spell", "Empowered Spell", 1),
        metamagicRecord("extended-spell", "Extended Spell", 1),
        metamagicRecord("heightened-spell", "Heightened Spell", 2),
        metamagicRecord("quickened-spell", "Quickened Spell", 2),
      ],
    },
  );
  if (!loaded.pack) throw new Error("the test pack does not load");
  const basePack = loaded.pack;
  const template = createTemplate({ packs: [basePack] });

  const entityAt = (level: number, picks: readonly string[] = []): Entity2024 => ({
    selections: [
      {
        key: "class",
        options: [
          {
            key: "test:caster",
            selections: [
              { key: "skill-proficiencies", options: [{ key: "stealth" }, { key: "arcana" }] },
              { key: "levels", options: levelOpts(level) },
            ],
          },
        ],
      },
      ...(picks.length > 0 ? [{ key: "metamagic", options: picks.map((key) => ({ key })) }] : []),
    ],
  });

  const inspect = (entity: Entity2024, tmpl = template) => {
    const { built } = buildWithContributions(entity, tmpl);
    const selections = availableSelections(entity, built, tmpl);
    const problems = findProblems(entity, built, tmpl);
    const metamagic = selections.find((s) => (s.ref ?? s.path).join("/") === "metamagic");
    return { built, problems, metamagic, remaining: metamagic ? countRemaining(entity, metamagic) : undefined };
  };

  it("is in the registry and rejects invalid arguments", () => {
    expect(HOOKS.has("metamagic")).toBe(true);
    expect(loaded.issues).toEqual([]);
    expect(loadTestPack([testClass("bad", { effects: [{ hook: "metamagic", args: { count: 0 } }] })]).issues.map((i) => i.dropped)).toEqual(["effects"]);
    expect(loadTestPack([testClass("extra", { effects: [{ hook: "metamagic", args: { count: 2, unknown: true } }] })]).issues.map((i) => i.dropped)).toEqual([
      "effects",
    ]);
  });

  it("offers no selection before the hook level and pools counts across levels into one selection", () => {
    expect(inspect(entityAt(1)).metamagic).toBeUndefined();

    for (const [level, count] of [
      [2, 2],
      [10, 4],
      [17, 6],
    ] as const) {
      const { metamagic, remaining } = inspect(entityAt(level));
      expect(metamagic).toMatchObject({ name: "Metamagic", min: count, max: count, multiselect: true, tags: ["metamagic"] });
      expect(metamagic?.options).toHaveLength(6);
      expect(remaining).toBe(count);
    }
  });

  it("puts chosen references into built.metamagic, lets options be replaced across levels, and tracks over-selection", () => {
    const valid = inspect(entityAt(2, ["test:quickened-spell", "test:distant-spell"]));
    expect(valid.problems).toEqual([]);
    expect(valid.built.metamagic).toEqual(["test:quickened-spell", "test:distant-spell"]);
    expect(valid.remaining).toBe(0);

    // Replacing one option at a higher level keeps all choices valid in the single pool.
    const replaced = inspect(entityAt(10, ["test:careful-spell", "test:extended-spell", "test:heightened-spell", "test:empowered-spell"]));
    expect(replaced.problems).toEqual([]);
    expect(replaced.remaining).toBe(0);
    expect(replaced.built.metamagic).toEqual(["test:careful-spell", "test:extended-spell", "test:heightened-spell", "test:empowered-spell"]);

    // Picking 3 at level 2 leaves remaining = -1 (over the pool maximum of 2).
    const tooMany = inspect(entityAt(2, ["test:careful-spell", "test:distant-spell", "test:quickened-spell"]));
    expect(tooMany.remaining).toBe(-1);

    // An unknown Metamagic reference reports a problem.
    const unknown = inspect(entityAt(2, ["test:quickened-spell", "test:unknown-spell"]));
    expect(unknown.problems).toHaveLength(1);
  });

  it("includes homebrew metamagic options from additional loaded packs", () => {
    const homebrew = loadContentPack({
      ...testPackEnvelope("hb-arcane"),
      metamagic: [metamagicRecord("ricochet-spell", "Ricochet Spell", 2)],
    });
    expect(homebrew.issues).toEqual([]);
    if (!homebrew.pack) throw new Error("homebrew pack failed to load");
    const withHomebrew = createTemplate({ packs: [basePack, homebrew.pack] });
    const result = inspect(entityAt(2, ["test:quickened-spell", "hb-arcane:ricochet-spell"]), withHomebrew);
    expect(result.problems).toEqual([]);
    expect(result.remaining).toBe(0);
    expect(result.built.metamagic).toEqual(["test:quickened-spell", "hb-arcane:ricochet-spell"]);
  });
});
