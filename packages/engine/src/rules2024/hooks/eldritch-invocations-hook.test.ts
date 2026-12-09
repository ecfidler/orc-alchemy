// Unit tests for the `eldritch-invocations` hook (ORC-256, SRD 5.2.1 p70 to p74).

import { describe, expect, it } from "vitest";
import { availableSelections, buildWithContributions, countRemaining, findProblems } from "../../core/build.ts";
import type { StrictOption, StrictSelection } from "../../core/entity.ts";
import type { Entity2024 } from "../evaluate.ts";
import { loadContentPack } from "../packs.ts";
import { createTemplate } from "../template.ts";
import { levelOptions, loadTestPack, testClass, testPackEnvelope, testSpell } from "../testing.ts";
import { HOOKS } from "./index.ts";

const pactTable = Array.from({ length: 12 }, (_, i) => {
  const level = i + 1;
  return {
    level,
    proficiencyBonus: 2 + Math.floor((level - 1) / 4),
    features: [],
    spellcasting: { cantrips: 2, preparedSpells: 1, slots: [1, 0, 0, 0, 0, 0, 0, 0, 0] },
  };
});

const levelPrereq = (level: number) => ({
  label: `Warlock level ${level}`,
  test: { atLeast: [{ read: "classLevels", entry: "test:warlock" }, level] },
});

const invPrereq = (key: string, name: string) => ({
  label: `${name} invocation`,
  test: { has: "invocations", item: `test:${key}` },
});

describe("eldritch-invocations", () => {
  const loaded = loadTestPack(
    [
      testClass("warlock", {
        primaryAbility: ["cha"],
        table: pactTable,
        effects: [{ hook: "spellcasting", args: { ability: "cha", progression: "pact" } }],
        levels: [
          { level: 1, effects: [{ hook: "eldritch-invocations", args: { count: 1 } }] },
          { level: 2, effects: [{ hook: "eldritch-invocations", args: { count: 2 } }] },
          { level: 5, effects: [{ hook: "eldritch-invocations", args: { count: 2 } }] },
          { level: 12, effects: [{ hook: "eldritch-invocations", args: { count: 1 } }] },
        ],
      }),
      testClass("cleric"),
    ],
    {
      feats: [
        { key: "alert", name: "Alert", category: "origin", repeatable: false },
        { key: "tough", name: "Tough", category: "origin", repeatable: false },
        { key: "skilled", name: "Skilled", category: "origin", repeatable: true },
        { key: "war-caster", name: "War Caster", category: "general", repeatable: false },
      ],
      spells: [
        { ...testSpell("eldritch-blast", 0, ["test:warlock"]), name: "Eldritch Blast", range: "120 feet", dealsDamage: true, attackRoll: true },
        { ...testSpell("chill-touch", 0, ["test:warlock"]), name: "Chill Touch", range: "Touch", dealsDamage: true, attackRoll: true },
        { ...testSpell("mage-hand", 0, ["test:warlock"]), name: "Mage Hand", range: "30 feet" },
        { ...testSpell("minor-illusion", 0, ["test:warlock"]), name: "Minor Illusion", range: "30 feet" },
        { ...testSpell("sacred-flame", 0, ["test:cleric"]), name: "Sacred Flame", range: "60 feet", dealsDamage: true },
        { ...testSpell("fire-bolt", 0, ["test:cleric"]), name: "Fire Bolt", range: "120 feet", dealsDamage: true, attackRoll: true },
        { ...testSpell("hex", 1, ["test:warlock"]), name: "Hex" },
      ],
      invocations: [
        { key: "eldritch-mind", name: "Eldritch Mind", description: "Advantage on Concentration saves." },
        { key: "pact-of-the-blade", name: "Pact of the Blade", description: "Conjure a pact weapon." },
        {
          key: "thirsting-blade",
          name: "Thirsting Blade",
          prerequisites: [levelPrereq(5), invPrereq("pact-of-the-blade", "Pact of the Blade")],
          description: "Attack twice with your pact weapon.",
        },
        {
          key: "devouring-blade",
          name: "Devouring Blade",
          prerequisites: [levelPrereq(12), invPrereq("thirsting-blade", "Thirsting Blade")],
          description: "Attack three times with your pact weapon.",
        },
        {
          key: "pact-of-the-tome",
          name: "Pact of the Tome",
          description: "Conjure a Book of Shadows.",
          effects: [{ hook: "always-prepared-choice", args: { name: "Book Cantrips", class: "test:warlock", count: 1, exactLevel: 0 } }],
        },
        {
          key: "agonizing-blast",
          name: "Agonizing Blast",
          repeatable: true,
          prerequisites: [levelPrereq(2)],
          cantripRequirement: "damage",
          description: "Add Cha mod to cantrip damage.",
        },
        {
          key: "eldritch-spear",
          name: "Eldritch Spear",
          repeatable: true,
          prerequisites: [levelPrereq(2)],
          cantripRequirement: "damage-range-10",
          description: "Increase range of a 10+ ft damaging cantrip.",
        },
        {
          key: "repelling-blast",
          name: "Repelling Blast",
          repeatable: true,
          prerequisites: [levelPrereq(2)],
          cantripRequirement: "damage-attack",
          description: "Push a creature hit by an attack-roll cantrip.",
        },
        {
          key: "lessons-of-the-first-ones",
          name: "Lessons of the First Ones",
          repeatable: true,
          prerequisites: [levelPrereq(2)],
          description: "Gain an Origin feat.",
          effects: [{ hook: "feat-choice", args: { name: "Lessons of the First Ones", categories: ["origin"] } }],
        },
        {
          key: "ward-of-shadows",
          name: "Ward of Shadows",
          description: "Protect once per Long Rest.",
          effects: [{ uses: { trait: "ward-of-shadows", amount: 1, recover: [{ on: "long-rest", amount: "all" }] } }],
        },
      ],
    },
  );
  if (!loaded.pack) throw new Error("the test pack does not load");
  const basePack = loaded.pack;
  const template = createTemplate({ packs: [basePack] });

  const entityAt = (
    level: number,
    {
      cantrips = ["test:eldritch-blast", "test:chill-touch"],
      byLevel = {},
    }: { cantrips?: readonly string[]; byLevel?: Record<number, StrictSelection[]> } = {},
  ): Entity2024 => ({
    selections: [
      {
        key: "class",
        options: [
          {
            key: "test:warlock",
            selections: [
              { key: "skill-proficiencies", options: [{ key: "stealth" }, { key: "arcana" }] },
              { key: "cantrips", options: cantrips.map((key) => ({ key })) },
              { key: "prepared-spells", options: [{ key: "test:hex" }] },
              {
                key: "levels",
                options: levelOptions(level).map((o, i) => (byLevel[i + 1] ? { ...o, selections: byLevel[i + 1] } : o)),
              },
            ],
          },
        ],
      },
    ],
  });

  const inspect = (entity: Entity2024, tmpl = template) => {
    const { built } = buildWithContributions(entity, tmpl);
    const selections = availableSelections(entity, built, tmpl);
    const problems = findProblems(entity, built, tmpl);
    const invSelections = selections.filter((s) => s.tags.includes("eldritch-invocation"));
    return { built, problems, selections, invSelections };
  };

  it("is in the registry and rejects invalid arguments", () => {
    expect(HOOKS.has("eldritch-invocations")).toBe(true);
    expect(loaded.issues).toEqual([]);
    expect(loadTestPack([testClass("bad", { effects: [{ hook: "eldritch-invocations", args: { count: 0 } }] })]).issues.map((i) => i.dropped)).toEqual([
      "effects",
    ]);
    expect(
      loadTestPack([testClass("extra", { effects: [{ hook: "eldritch-invocations", args: { count: 1, extra: true } }] })]).issues.map((i) => i.dropped),
    ).toEqual(["effects"]);
  });

  it("opens individual invocation slots that scale across levels", () => {
    expect(inspect(entityAt(1)).invSelections.map((s) => s.key)).toEqual(["eldritch-invocation"]);
    expect(inspect(entityAt(2)).invSelections.map((s) => s.key)).toEqual(["eldritch-invocation", "eldritch-invocation-1", "eldritch-invocation-2"]);
    expect(inspect(entityAt(5)).invSelections).toHaveLength(5);
    expect(inspect(entityAt(12)).invSelections).toHaveLength(6);
  });

  it("enforces Warlock level and invocation chain prerequisites, including replacing a prerequisite invocation", () => {
    // Picking Thirsting Blade at level 1 fails both level 5 and Pact of the Blade prerequisites.
    const tooEarly = inspect(entityAt(1, { byLevel: { 1: [{ key: "eldritch-invocation", option: { key: "test:thirsting-blade" } }] } }));
    expect(tooEarly.problems.map((p) => p.reason)).toEqual([
      '"Thirsting Blade" needs: Warlock level 5',
      '"Thirsting Blade" needs: Pact of the Blade invocation',
    ]);

    // Full chain at level 12: Pact of the Blade -> Thirsting Blade -> Devouring Blade passes.
    const chain = inspect(
      entityAt(12, {
        byLevel: {
          1: [{ key: "eldritch-invocation", option: { key: "test:pact-of-the-blade" } }],
          2: [
            { key: "eldritch-invocation-1", option: { key: "test:eldritch-mind" } },
            { key: "eldritch-invocation-2", option: { key: "test:agonizing-blast", selections: [{ key: "cantrip", option: { key: "test:eldritch-blast" } }] } },
          ],
          5: [
            { key: "eldritch-invocation-1", option: { key: "test:thirsting-blade" } },
            { key: "eldritch-invocation-2", option: { key: "test:repelling-blast", selections: [{ key: "cantrip", option: { key: "test:eldritch-blast" } }] } },
          ],
          12: [{ key: "eldritch-invocation", option: { key: "test:devouring-blade" } }],
        },
      }),
    );
    expect(chain.problems).toEqual([]);
    expect(chain.built.invocations.map((i) => i.key)).toEqual([
      "test:pact-of-the-blade",
      "test:eldritch-mind",
      "test:agonizing-blast",
      "test:thirsting-blade",
      "test:repelling-blast",
      "test:devouring-blade",
    ]);

    // Replacing Pact of the Blade with Eldritch Mind while keeping Thirsting Blade fails Thirsting Blade's prerequisite.
    const brokenChain = inspect(
      entityAt(5, {
        byLevel: {
          1: [{ key: "eldritch-invocation", option: { key: "test:eldritch-mind" } }],
          5: [{ key: "eldritch-invocation-1", option: { key: "test:thirsting-blade" } }],
        },
      }),
    );
    expect(brokenChain.problems.map((p) => p.reason)).toEqual(['"Thirsting Blade" needs: Pact of the Blade invocation']);
  });

  it("enforces cantripRequirement (damage, damage-range-10, damage-attack) including Pact of the Tome cantrips", () => {
    const ab = (cantrip: string): StrictOption => ({
      key: "test:agonizing-blast",
      selections: [{ key: "cantrip", option: { key: cantrip } }],
    });

    // Only non-damaging cantrips known -> Agonizing Blast fails prerequisite.
    const noDamage = inspect(
      entityAt(2, {
        cantrips: ["test:mage-hand", "test:minor-illusion"],
        byLevel: {
          1: [{ key: "eldritch-invocation", option: { key: "test:eldritch-mind" } }],
          2: [{ key: "eldritch-invocation-1", option: { key: "test:agonizing-blast" } }],
        },
      }),
    );
    expect(noDamage.problems.map((p) => p.reason)).toEqual(['"Agonizing Blast" needs: A Warlock cantrip that deals damage']);

    // Pact of the Tome grants Sacred Flame (60 ft, save damage, no attack roll):
    // satisfies Agonizing Blast and Eldritch Spear, but NOT Repelling Blast (needs attackRoll).
    const withTome = (invKey: string, cantripKey: string) =>
      inspect(
        entityAt(2, {
          cantrips: ["test:mage-hand", "test:minor-illusion"],
          byLevel: {
            1: [
              {
                key: "eldritch-invocation",
                option: { key: "test:pact-of-the-tome", selections: [{ key: "book-cantrips", option: { key: "test:sacred-flame" } }] },
              },
            ],
            2: [
              { key: "eldritch-invocation-1", option: { key: invKey, selections: [{ key: "cantrip", option: { key: cantripKey } }] } },
              { key: "eldritch-invocation-2", option: { key: "test:eldritch-mind" } },
            ],
          },
        }),
      );
    expect(withTome("test:agonizing-blast", "test:sacred-flame").problems).toEqual([]);
    expect(withTome("test:eldritch-spear", "test:sacred-flame").problems).toEqual([]);
    expect(withTome("test:repelling-blast", "test:sacred-flame").problems.map((p) => p.reason)).toContain(
      '"Repelling Blast" needs: A Warlock cantrip that deals damage via an attack roll',
    );

    // Touch-range damaging cantrip (Chill Touch) satisfies Agonizing Blast and Repelling Blast, but NOT Eldritch Spear (needs 10+ ft).
    const touchOnly = inspect(
      entityAt(2, {
        cantrips: ["test:chill-touch", "test:mage-hand"],
        byLevel: {
          1: [{ key: "eldritch-invocation", option: { key: "test:eldritch-mind" } }],
          2: [
            { key: "eldritch-invocation-1", option: ab("test:chill-touch") },
            { key: "eldritch-invocation-2", option: { key: "test:eldritch-spear" } },
          ],
        },
      }),
    );
    expect(touchOnly.problems.map((p) => p.reason)).toEqual(['"Eldritch Spear" needs: A Warlock cantrip that deals damage with a range of 10+ feet']);
  });

  it("blocks duplicate non-repeatable invocations and supports repeatable invocations with distinct child choices", () => {
    // Non-repeatable Eldritch Mind picked twice fails.
    const dupNonRepeat = inspect(
      entityAt(2, {
        byLevel: {
          1: [{ key: "eldritch-invocation", option: { key: "test:eldritch-mind" } }],
          2: [{ key: "eldritch-invocation-1", option: { key: "test:eldritch-mind" } }],
        },
      }),
    );
    expect(dupNonRepeat.problems.map((p) => p.reason)).toEqual(['"Eldritch Mind" needs: Not taken already', '"Eldritch Mind" needs: Not taken already']);

    // Repeatable Lessons of the First Ones picked twice with two different Origin feats passes.
    const twoLessons = inspect(
      entityAt(2, {
        byLevel: {
          1: [{ key: "eldritch-invocation", option: { key: "test:eldritch-mind" } }],
          2: [
            {
              key: "eldritch-invocation-1",
              option: { key: "test:lessons-of-the-first-ones", selections: [{ key: "lessons-of-the-first-ones", option: { key: "test:alert" } }] },
            },
            {
              key: "eldritch-invocation-2",
              option: { key: "test:lessons-of-the-first-ones", selections: [{ key: "lessons-of-the-first-ones", option: { key: "test:tough" } }] },
            },
          ],
        },
      }),
    );
    expect(twoLessons.problems).toEqual([]);
    expect(twoLessons.built.feats.map((f) => f.key)).toEqual(["test:alert", "test:tough"]);
    expect(twoLessons.built.invocations).toEqual([
      { key: "test:eldritch-mind", name: "Eldritch Mind" },
      { key: "test:lessons-of-the-first-ones", name: "Lessons of the First Ones", feat: "test:alert" },
      { key: "test:lessons-of-the-first-ones", name: "Lessons of the First Ones", feat: "test:tough" },
    ]);

    // Picking a repeatable Origin feat (Skilled) twice via Lessons of the First Ones fails.
    const dupRepeatableFeat = inspect(
      entityAt(2, {
        byLevel: {
          1: [{ key: "eldritch-invocation", option: { key: "test:eldritch-mind" } }],
          2: [
            {
              key: "eldritch-invocation-1",
              option: { key: "test:lessons-of-the-first-ones", selections: [{ key: "lessons-of-the-first-ones", option: { key: "test:skilled" } }] },
            },
            {
              key: "eldritch-invocation-2",
              option: { key: "test:lessons-of-the-first-ones", selections: [{ key: "lessons-of-the-first-ones", option: { key: "test:skilled" } }] },
            },
          ],
        },
      }),
    );
    expect(dupRepeatableFeat.problems.map((p) => p.reason)).toEqual([
      '"Skilled" needs: Not already chosen for this invocation',
      '"Skilled" needs: Not already chosen for this invocation',
    ]);

    // Repeatable Agonizing Blast picked twice with two different cantrips passes and binds both cantrips.
    const twoAb = inspect(
      entityAt(2, {
        byLevel: {
          1: [{ key: "eldritch-invocation", option: { key: "test:eldritch-mind" } }],
          2: [
            { key: "eldritch-invocation-1", option: { key: "test:agonizing-blast", selections: [{ key: "cantrip", option: { key: "test:eldritch-blast" } }] } },
            { key: "eldritch-invocation-2", option: { key: "test:agonizing-blast", selections: [{ key: "cantrip", option: { key: "test:chill-touch" } }] } },
          ],
        },
      }),
    );
    expect(twoAb.problems).toEqual([]);
    expect(twoAb.built.invocations).toEqual([
      { key: "test:eldritch-mind", name: "Eldritch Mind" },
      { key: "test:agonizing-blast", name: "Agonizing Blast", cantrip: "test:eldritch-blast" },
      { key: "test:agonizing-blast", name: "Agonizing Blast", cantrip: "test:chill-touch" },
    ]);

    // Picking Agonizing Blast twice for the same cantrip fails.
    const dupCantrip = inspect(
      entityAt(2, {
        byLevel: {
          1: [{ key: "eldritch-invocation", option: { key: "test:eldritch-mind" } }],
          2: [
            { key: "eldritch-invocation-1", option: { key: "test:agonizing-blast", selections: [{ key: "cantrip", option: { key: "test:eldritch-blast" } }] } },
            { key: "eldritch-invocation-2", option: { key: "test:agonizing-blast", selections: [{ key: "cantrip", option: { key: "test:eldritch-blast" } }] } },
          ],
        },
      }),
    );
    expect(dupCantrip.problems.map((p) => p.reason)).toEqual([
      '"Eldritch Blast" needs: Not already chosen for this invocation',
      '"Eldritch Blast" needs: Not already chosen for this invocation',
    ]);
  });

  it("includes homebrew invocations from additional loaded packs", () => {
    const homebrew = loadContentPack(
      {
        ...testPackEnvelope("hb-pact"),
        invocations: [{ key: "void-step", name: "Void Step", description: "Step briefly into the Astral Sea." }],
      },
      { packs: [basePack] },
    );
    expect(homebrew.issues).toEqual([]);
    if (!homebrew.pack) throw new Error("homebrew pack failed to load");
    const withHomebrew = createTemplate({ packs: [basePack, homebrew.pack] });
    const entity = entityAt(1, { byLevel: { 1: [{ key: "eldritch-invocation", option: { key: "hb-pact:void-step" } }] } });
    const result = inspect(entity, withHomebrew);
    expect(result.problems).toEqual([]);
    expect(result.invSelections.map((s) => countRemaining(entity, s))).toEqual([0]);
    expect(result.built.invocations).toEqual([{ key: "hb-pact:void-step", name: "Void Step" }]);
  });

  it("attaches uses effects on an invocation to its feature and rejects cyclic eldritch-invocations hooks", () => {
    const withUses = inspect(entityAt(1, { byLevel: { 1: [{ key: "eldritch-invocation", option: { key: "test:ward-of-shadows" } }] } }));
    expect(withUses.problems).toEqual([]);
    expect(withUses.built.features.find((f) => f.key === "test:ward-of-shadows/ward-of-shadows")?.uses).toEqual({
      amount: 1,
      recover: [{ on: "long-rest", amount: "all" }],
    });

    // Direct loop: an invocation that calls eldritch-invocations loses its effects without overflowing the stack.
    const directLoop = loadContentPack(
      {
        ...testPackEnvelope("hb-direct"),
        invocations: [
          {
            key: "self-loop",
            name: "Self Loop",
            description: "Looping invocation.",
            effects: [{ hook: "eldritch-invocations", args: { count: 1 } }],
          },
        ],
      },
      { packs: [basePack] },
    );
    expect(directLoop.issues).toEqual([
      {
        path: ["invocations", 0, "effects", 0, "args"],
        message: expect.stringContaining("offer each other in a loop"),
        dropped: "effects",
      },
    ]);
    expect(directLoop.pack?.invocations[0].effects).toBeUndefined();

    // Indirect loop: an Origin feat calling eldritch-invocations loops via Lessons of the First Ones -> feat-choice.
    const featLoop = loadContentPack(
      {
        ...testPackEnvelope("hb-adept"),
        feats: [
          {
            key: "eldritch-adept",
            name: "Eldritch Adept",
            category: "origin",
            repeatable: false,
            effects: [{ hook: "eldritch-invocations", args: { count: 1 } }],
          },
        ],
      },
      { packs: [basePack] },
    );
    expect(featLoop.issues).toEqual([
      {
        path: ["feats", 0],
        message: expect.stringContaining("offer each other in a loop"),
        dropped: "effects",
      },
    ]);
    expect(featLoop.pack?.feats[0].effects).toBeUndefined();
  });
});
