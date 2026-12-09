// The shared spellcasting rules (ORC-229): the slot tables, the counts, the
// class lists, the prepared spells and their problems. Most SRD classes have
// no `spellcasting` hook until their class tickets, so these tests give the
// hook to copies of the SRD class records that do not have it.

import { describe, expect, it } from "vitest";
import { druidAt } from "../../golden/characters/druid.ts";
import { wizardAt } from "../../golden/characters/wizard.ts";
import { availableSelections, buildWithContributions, countRemaining, findProblems } from "../core/build.ts";
import type { StrictSelection } from "../core/entity.ts";
import type { Effect, Pack } from "../format/schema.ts";
import { SRD52 } from "./built-in.ts";
import { type Entity2024, evaluate, select } from "./evaluate.ts";
import { classPactSlots, classSpellSlots } from "./spell-slots.ts";
import type { SpellcastingArgs } from "./spellcasting.ts";
import { createTemplate } from "./template.ts";

/** The hook arguments of each caster class (SRD 5.2.1 p104 for the change rules). */
const CASTERS: Record<string, Pick<SpellcastingArgs, "ability" | "progression"> & Partial<SpellcastingArgs>> = {
  bard: { ability: "cha", progression: "full", preparedChange: "level-one" },
  cleric: { ability: "wis", progression: "full", preparedChange: "long-rest-any" },
  druid: { ability: "wis", progression: "full", preparedChange: "long-rest-any" },
  paladin: { ability: "cha", progression: "half", preparedChange: "long-rest-one" },
  ranger: { ability: "wis", progression: "half", preparedChange: "long-rest-one" },
  sorcerer: { ability: "cha", progression: "full", preparedChange: "level-one" },
  warlock: { ability: "cha", progression: "pact", preparedChange: "level-one" },
  wizard: { ability: "int", progression: "full", cantripChange: "long-rest-one", preparedChange: "long-rest-any" },
};

/** The SRD pack with the hook `spellcasting` on each caster class, and `more` effects on the Wizard. */
function srdWithHooks(more: Effect[] = []): Pack {
  return {
    ...SRD52,
    classes: SRD52.classes.map((record) => {
      const args = CASTERS[record.key];
      const extra = record.key === "wizard" ? more : [];
      // A class that has the hook in its own record already, as the Cleric from ORC-232, keeps it.
      if (!args || record.effects?.some((effect) => "hook" in effect && effect.hook === "spellcasting")) {
        return extra.length > 0 ? { ...record, effects: [...(record.effects ?? []), ...extra] as Effect[] } : record;
      }
      return { ...record, effects: [...(record.effects ?? []), { hook: "spellcasting", args }, ...extra] as Effect[] };
    }),
  };
}

const template = createTemplate({ packs: [srdWithHooks()] });

const ref = (key: string) => `srd52:${key}`;

interface Spells {
  cantrips?: string[];
  spellbook?: string[];
  prepared?: string[];
}

/** A character of one or more classes, with Int, Wis and Cha 16 (+3) and the other scores 10. */
function character(classes: Record<string, number>, spellsByClass: Record<string, Spells> = {}): Entity2024 {
  return {
    selections: [
      { key: "ability-scores", option: { key: "manual", value: { str: 10, dex: 10, con: 10, int: 16, wis: 16, cha: 16 } } },
      {
        key: "class",
        options: Object.entries(classes).map(([key, level]) => {
          const { cantrips, spellbook, prepared } = spellsByClass[key] ?? {};
          const lists: StrictSelection[] = [
            ...(cantrips ? [{ key: "cantrips", options: cantrips.map((k) => ({ key: ref(k) })) }] : []),
            ...(spellbook ? [{ key: "spellbook", options: spellbook.map((k) => ({ key: ref(k) })) }] : []),
            ...(prepared ? [{ key: "prepared-spells", options: prepared.map((k) => ({ key: ref(k) })) }] : []),
          ];
          return { key: ref(key), selections: [{ key: "levels", options: Array.from({ length: level }, (_, i) => ({ key: `level-${i + 1}` })) }, ...lists] };
        }),
      },
    ],
  };
}

function evaluateWith(entity: Entity2024, tmpl = template) {
  const { built, contributions } = buildWithContributions(entity, tmpl);
  return { built, contributions, problems: findProblems(entity, built, tmpl), selections: availableSelections(entity, built, tmpl) };
}

const CHECKED_LEVELS = [1, 5, 11, 20];

describe("the slot tables", () => {
  it("equal the Spell Slots columns of the SRD caster classes at all 20 levels", () => {
    for (const [key, { progression }] of Object.entries(CASTERS)) {
      const table = SRD52.classes.find((record) => record.key === key)?.table ?? [];
      expect(table).toHaveLength(20);
      for (const row of table) {
        // The Warlock table has the pact slots at the pact slot level.
        const pact = classPactSlots(progression, row.level);
        const engine = pact ? Array.from({ length: 9 }, (_, i) => (i + 1 === pact.level ? pact.count : 0)) : classSpellSlots(progression, row.level);
        expect([key, row.level, engine]).toEqual([key, row.level, row.spellcasting?.slots]);
      }
    }
  });

  // The SRD tables, by hand, at the checked levels.
  const pad = (slots: number[]) => [...slots, ...Array(9 - slots.length).fill(0)];
  const FULL = [[2], [4, 3, 2], [4, 3, 3, 3, 2, 1], [4, 3, 3, 3, 3, 2, 2, 1, 1]].map(pad);
  const HALF = [[2], [4, 2], [4, 3, 3], [4, 3, 3, 3, 2]].map(pad);
  const PACT = [
    { count: 1, level: 1 },
    { count: 2, level: 3 },
    { count: 3, level: 5 },
    { count: 4, level: 5 },
  ];

  it.each(CHECKED_LEVELS.map((level, i) => [level, i]))("give the slots of each progression at level %i", (level, i) => {
    const wizard = evaluateWith(character({ wizard: level })).built;
    expect(wizard.spellSlots).toEqual(FULL[i]);
    expect(wizard.pactSlots).toBeNull();
    expect(evaluateWith(character({ paladin: level })).built.spellSlots).toEqual(HALF[i]);
    const warlock = evaluateWith(character({ warlock: level })).built;
    // Pact Magic slots are apart from the shared slots.
    expect(warlock.spellSlots).toEqual(pad([]));
    expect(warlock.pactSlots).toEqual(PACT[i]);
  });

  it("give no slots to a character without a caster class", () => {
    const { built } = evaluateWith(character({ fighter: 5 }));
    expect([built.spellcasting, built.spellSlots, built.pactSlots]).toEqual([[], pad([]), null]);
  });
});

describe("the counts", () => {
  // The Cantrips and Prepared Spells columns of each class table (SRD 5.2.1), at levels 1, 5, 11 and 20.
  const COUNTS: Record<string, { cantrips: number[]; prepared: number[] }> = {
    bard: { cantrips: [2, 3, 4, 4], prepared: [4, 9, 16, 22] },
    cleric: { cantrips: [3, 4, 5, 5], prepared: [4, 9, 16, 22] },
    druid: { cantrips: [2, 3, 4, 4], prepared: [4, 9, 16, 22] },
    paladin: { cantrips: [0, 0, 0, 0], prepared: [2, 6, 10, 15] },
    ranger: { cantrips: [0, 0, 0, 0], prepared: [2, 6, 10, 15] },
    sorcerer: { cantrips: [4, 5, 6, 6], prepared: [2, 9, 16, 22] },
    warlock: { cantrips: [2, 3, 4, 4], prepared: [2, 6, 11, 15] },
    wizard: { cantrips: [3, 4, 5, 5], prepared: [4, 9, 16, 25] },
  };

  it.each(Object.keys(COUNTS))("match the class table of the %s", (key) => {
    CHECKED_LEVELS.forEach((level, i) => {
      const { built, selections } = evaluateWith(character({ [key]: level }));
      const [entry] = built.spellcasting;
      expect([level, entry.cantripCount, entry.preparedCount]).toEqual([level, COUNTS[key].cantrips[i], COUNTS[key].prepared[i]]);
      // The selections ask for the counts of the class level, and nothing without a count.
      const asked = (k: string) => selections.find((s) => s.key === k)?.min ?? 0;
      expect([level, asked("cantrips"), asked("prepared-spells")]).toEqual([level, COUNTS[key].cantrips[i], COUNTS[key].prepared[i]]);
    });
  });

  it("do not depend on the ability modifier, and the DC and the attack bonus do", () => {
    const entity = character({ wizard: 5 });
    const low = {
      ...entity,
      selections: [{ key: "ability-scores", option: { key: "manual", value: { str: 10, dex: 10, con: 10, int: 8, wis: 10, cha: 10 } } }, entity.selections[1]],
    };
    const high = evaluateWith(entity).built.spellcasting[0];
    const lowEntry = evaluateWith(low).built.spellcasting[0];
    expect(lowEntry.preparedCount).toBe(high.preparedCount);
    // Int 16: 8 + 3 + PB 3 = 14, attack +6. Int 8: 8 - 1 + 3 = 10, attack +2.
    expect([high.saveDc, high.attackBonus, lowEntry.saveDc, lowEntry.attackBonus]).toEqual([14, 6, 10, 2]);
  });
});

describe("the class lists", () => {
  it("offer the cantrips and the spells of the class list, the prepared spells only of a level with slots", () => {
    const { selections } = evaluateWith(character({ wizard: 1 }));
    const cantrips = selections.find((s) => s.key === "cantrips");
    expect(cantrips?.options.map((o) => o.key)).toContain(ref("fire-bolt"));
    expect(cantrips?.options.map((o) => o.key)).not.toContain(ref("sacred-flame"));
    const prepared = selections.find((s) => s.key === "prepared-spells");
    expect(prepared?.options.map((o) => o.key)).toContain(ref("magic-missile"));
    expect(prepared?.options.every((o) => !o.key.endsWith("cure-wounds"))).toBe(true);
    expect(prepared?.ref).toEqual(["class", ref("wizard"), "prepared-spells"]);
  });

  it("give the prepared spells with their class, their ability and the marks of their records", () => {
    const entity = character(
      { wizard: 1 },
      {
        wizard: {
          cantrips: ["fire-bolt", "light", "mage-hand"],
          spellbook: ["detect-magic", "find-familiar", "mage-armor", "magic-missile", "shield", "sleep"],
          prepared: ["detect-magic", "magic-missile", "shield", "sleep"],
        },
      },
    );
    const { built, problems, selections } = evaluateWith(entity);
    expect(problems).toEqual([]);
    expect(selections.filter((s) => s.tags.includes("spells")).map((s) => countRemaining(entity, s))).toEqual([0, 0, 0]);
    const [entry] = built.spellcasting;
    expect(entry).toMatchObject({ class: ref("wizard"), level: 1, ability: "int", progression: "full", maxSpellLevel: 1 });
    expect(entry).toMatchObject({ cantripChange: "long-rest-one", preparedChange: "long-rest-any" });
    expect(entry.cantrips.map((s) => s.spell)).toEqual(["fire-bolt", "light", "mage-hand"].map(ref));
    expect(entry.prepared[0]).toEqual({ spell: ref("detect-magic"), name: "Detect Magic", level: 1, ritual: true, concentration: true });
    expect(entry.prepared[3]).toMatchObject({ spell: ref("sleep"), ritual: false, concentration: true });
  });

  it("give a problem for a spell of a level without slots", () => {
    const { problems } = evaluateWith(character({ sorcerer: 1 }, { sorcerer: { prepared: ["misty-step"] } }));
    expect(problems.map((p) => p.reason)).toEqual(['"Misty Step" needs: A spell level for which the class has spell slots']);
  });

  it("give Pact Magic spells up to the pact slot level", () => {
    const { built, problems } = evaluateWith(character({ warlock: 5 }, { warlock: { prepared: ["hex", "misty-step", "fly", "banishment"] } }));
    expect(built.spellcasting[0].maxSpellLevel).toBe(3);
    // Banishment is level 4.
    expect(problems.map((p) => p.reason)).toEqual(['"Banishment" needs: A spell level for which the class has spell slots']);
  });

  it("keep one entry and one list for each class", () => {
    const { built, problems } = evaluateWith(
      character({ wizard: 3, cleric: 1 }, { wizard: { spellbook: ["shield"], prepared: ["shield"] }, cleric: { prepared: ["bless"] } }),
    );
    expect(problems).toEqual([]);
    expect(built.spellcasting.map((e) => [e.class, e.ability, e.prepared.map((s) => s.spell)])).toEqual([
      [ref("wizard"), "int", [ref("shield")]],
      [ref("cleric"), "wis", [ref("bless")]],
    ]);
  });
});

describe("the prepared count", () => {
  it("gives a problem for each spell after the count", () => {
    const prepared = ["alarm", "burning-hands", "charm-person", "magic-missile", "shield"];
    const { problems } = evaluateWith(character({ wizard: 1 }, { wizard: { spellbook: prepared, prepared } }));
    expect(problems).toEqual([
      {
        kind: "prerequisite",
        path: ["class", ref("wizard"), "prepared-spells", ref("shield")],
        reason: '"Shield" needs: No more spells than the Prepared Spells count',
      },
    ]);
  });

  it("gives a problem for too many cantrips", () => {
    const { problems } = evaluateWith(character({ wizard: 1 }, { wizard: { cantrips: ["fire-bolt", "light", "mage-hand", "mending"] } }));
    expect(problems.map((p) => p.reason)).toEqual(['"Mending" needs: No more cantrips than the Cantrips count']);
  });

  describe("with a spell that is always prepared", () => {
    const withShield = createTemplate({
      packs: [srdWithHooks([{ hook: "always-prepared-spells", args: { abilities: ["int"], spells: [{ spell: ref("shield") }] } } as Effect])],
    });

    it("does not count it, and does not offer it", () => {
      const prepared = ["alarm", "burning-hands", "charm-person", "magic-missile"];
      const { built, problems, selections } = evaluateWith(character({ wizard: 1 }, { wizard: { spellbook: [...prepared, "shield"], prepared } }), withShield);
      expect(problems).toEqual([]);
      expect(built.spells.map((s) => [s.spell, s.level])).toEqual([[ref("shield"), 1]]);
      expect(built.spellcasting[0].prepared).toHaveLength(4);
      const shield = selections.find((s) => s.key === "prepared-spells")?.options.find((o) => o.key === ref("shield"));
      expect(shield?.prereqs.find((p) => p.hideIfFail && !p.canChoose(built))?.label).toBe("Not always prepared already");
    });

    it("gives a problem when the list has it too", () => {
      const { problems } = evaluateWith(character({ wizard: 1 }, { wizard: { spellbook: ["shield"], prepared: ["shield"] } }), withShield);
      expect(problems.map((p) => p.reason)).toEqual(['"Shield" needs: Not always prepared already']);
    });
  });
});

describe("casting in armor without training (ORC-438)", () => {
  it("blocks spellcasting for a Wizard wearing Chain Mail while keeping spells, save DC, and attack bonus", () => {
    const unarmored = evaluate(wizardAt(1), { rules: "2024" });
    const armored = evaluate(select(wizardAt(1), ["armor"], "srd52:chain-mail"), { rules: "2024" });

    expect(armored.built.armorWithoutTraining).toBe(true);
    expect(armored.built.spellcastingBlocked).toBe(true);
    expect(armored.contributions.spellcastingBlocked).toEqual([{ name: "Armor without training", source: [], from: false, to: true }]);
    expect(armored.built.spellcasting).toEqual(unarmored.built.spellcasting);
    expect(armored.built.spells).toEqual(unarmored.built.spells);
    expect(armored.built.spellSlots).toEqual(unarmored.built.spellSlots);
  });

  it("does not block spellcasting for a Wizard without armor", () => {
    const { built, contributions } = evaluate(wizardAt(1), { rules: "2024" });

    expect(built.armorWithoutTraining).toBe(false);
    expect(built.spellcastingBlocked).toBe(false);
    expect(contributions.spellcastingBlocked).toBeUndefined();
  });

  it("does not block spellcasting for a caster wearing trained armor", () => {
    const { built, contributions } = evaluate(druidAt(1), { rules: "2024" });

    expect(built.wornArmor).toBe("srd52:leather-armor");
    expect(built.armorWithoutTraining).toBe(false);
    expect(built.spellcastingBlocked).toBe(false);
    expect(contributions.spellcastingBlocked).toBeUndefined();
  });

  it("does not block spellcasting for a Wizard carrying a Shield without training", () => {
    const { built, contributions } = evaluate(select(wizardAt(1), ["shield"], "srd52:shield"), { rules: "2024" });

    expect(built.shield).toBe(true);
    expect(built.armorWithoutTraining).toBe(false);
    expect(built.spellcastingBlocked).toBe(false);
    expect(contributions.spellcastingBlocked).toBeUndefined();
  });
});
