// SRD 5.1 Eldritch Invocation and Pact Boon prerequisite and mechanical effect
// tests (ORC-541, docs/design/2014-engine.md).

import { describe, expect, it } from "vitest";
import { addClass, emptyCharacter, evaluate, select, setClassLevel } from "../facade.ts";
import type { AbilityScores2014, Entity2014 } from "./built.ts";
import { setAbilityScores } from "./template.ts";

const OPTS = { rules: "2014" } as const;

function makeHero(scores: Partial<AbilityScores2014> = {}): Entity2014 {
  const base: AbilityScores2014 = { str: 10, dex: 10, con: 10, int: 10, wis: 10, cha: 10, ...scores };
  return setAbilityScores(emptyCharacter("2014"), base, "manual-entry");
}

function warlockAt(level: number, cha = 16): Entity2014 {
  let next = addClass(makeHero({ cha }), "warlock", OPTS);
  if (level > 1) next = setClassLevel(next, "warlock", level, OPTS);
  return next;
}

describe("SRD 5.1 Eldritch Invocations and Pact Boons", () => {
  it("evaluates invocation prerequisites for Warlock 3 Pact of the Tome, cantrips, levels, and other Pact Boons", () => {
    // Spec scenario: Warlock 3 with Pact of the Tome -> book-of-ancient-secrets available, thirsting-blade unmet
    let w3 = warlockAt(3);
    w3 = select(w3, ["class", "warlock", "levels", "level-3", "pact-boon"], "pact-of-the-tome", OPTS);
    const invSel = evaluate(w3, OPTS).selections.find((s) => s.key === "eldritch-invocations")!;
    expect(invSel.options.find((o) => o.key === "book-of-ancient-secrets")).toMatchObject({ available: true, unmetPrereqs: [] });

    const thirsting = invSel.options.find((o) => o.key === "thirsting-blade")!;
    expect(thirsting.available).toBe(false);
    expect(thirsting.unmetPrereqs).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ code: "class-level", required: "warlock", minimum: 5, names: ["Warlock"] }),
        expect.objectContaining({ code: "pact-boon", required: "pact-of-the-blade", names: ["Pact of the Blade"] }),
      ]),
    );

    // Cantrip prereq (agonizing-blast requires eldritch-blast) & level prereq (ascendant-step requires L9)
    expect(invSel.options.find((o) => o.key === "agonizing-blast")?.unmetPrereqs).toContainEqual(
      expect.objectContaining({ code: "spell-known", required: "eldritch-blast", names: ["Eldritch Blast"] }),
    );
    expect(invSel.options.find((o) => o.key === "ascendant-step")?.unmetPrereqs).toContainEqual(expect.objectContaining({ code: "class-level", minimum: 9 }));
    expect(invSel.options.find((o) => o.key === "voice-of-the-chain-master")?.unmetPrereqs).toContainEqual(
      expect.objectContaining({ code: "pact-boon", required: "pact-of-the-chain" }),
    );

    // Adding eldritch-blast unlocks agonizing-blast
    const withEb = select(w3, ["class", "warlock", "warlock-cantrips-known"], "eldritch-blast", OPTS);
    expect(
      evaluate(withEb, OPTS)
        .selections.find((s) => s.key === "eldritch-invocations")
        ?.options.find((o) => o.key === "agonizing-blast")?.available,
    ).toBe(true);

    // Pact of the Chain unlocks voice-of-the-chain-master and grants find-familiar ritual
    let chain = warlockAt(3);
    chain = select(chain, ["class", "warlock", "levels", "level-3", "pact-boon"], "pact-of-the-chain", OPTS);
    const chainEv = evaluate(chain, OPTS);
    expect(chainEv.selections.find((s) => s.key === "eldritch-invocations")?.options.find((o) => o.key === "voice-of-the-chain-master")?.available).toBe(true);
    expect(chainEv.built.spellcasting[0].ritualOnly).toContain("find-familiar");
  });

  it("applies invocation and pact boon mechanical effects (cantrip damage, skills, darkvision, attacks, spells, rituals, cantrips)", () => {
    const invPath = ["class", "warlock", "eldritch-invocations"] as const;
    // Warlock 9 Pact of the Blade: agonizing-blast, beguiling-influence, devils-sight, thirsting-blade, armor-of-shadows
    let w9 = warlockAt(9, 18); // +4 CHA
    w9 = select(w9, ["class", "warlock", "warlock-cantrips-known"], "eldritch-blast", OPTS);
    w9 = select(w9, ["class", "warlock", "levels", "level-3", "pact-boon"], "pact-of-the-blade", OPTS);
    w9 = select(w9, [...invPath], "agonizing-blast", OPTS);
    w9 = select(w9, [...invPath], "beguiling-influence", OPTS);
    w9 = select(w9, [...invPath], "devils-sight", OPTS);
    w9 = select(w9, [...invPath], "thirsting-blade", OPTS);
    w9 = select(w9, [...invPath], "armor-of-shadows", OPTS);

    const b9 = evaluate(w9, OPTS).built;
    expect(b9.cantripAttacks.find((c) => c.key === "eldritch-blast")).toMatchObject({ damage: "1d10 + 4", damageModifier: 4, beams: 2 });
    expect(b9.skillProficiencies).toEqual(expect.arrayContaining(["deception", "persuasion"]));
    expect(b9.darkvision).toBe(120);
    expect(b9.attacksPerAction).toBe(2);
    expect(b9.spellcasting[0].atWill).toContain("mage-armor");
    expect(b9.spellcasting[0].specialSpells).toContainEqual(
      expect.objectContaining({ spell: "mage-armor", atWill: true, invocationCost: expect.objectContaining({ usesPactSlot: false }) }),
    );

    // Gate forwarding: a level-1 Warlock carrying a stale agonizing-blast pick gets no cantrip damage bonus
    const staleL1: Entity2014 = {
      selections: [
        { key: "ability-scores", option: { key: "manual-entry", value: { str: 10, dex: 10, con: 10, int: 10, wis: 10, cha: 18 } } },
        {
          key: "class",
          options: [
            {
              key: "warlock",
              selections: [
                { key: "levels", options: [{ key: "level-1" }] },
                { key: "warlock-cantrips-known", options: [{ key: "eldritch-blast" }] },
                { key: "eldritch-invocations", options: [{ key: "agonizing-blast" }] },
              ],
            },
          ],
        },
      ],
    };
    expect(evaluate(staleL1, OPTS).built.cantripDamageBonuses).toEqual([]);

    // Slot-cost invocation: bewitching-whispers (compulsion, usesPactSlot: true, 1/long-rest)
    const w7 = select(warlockAt(7), [...invPath], "bewitching-whispers", OPTS);
    expect(evaluate(w7, OPTS).built.spellcasting[0].specialSpells).toContainEqual(
      expect.objectContaining({
        spell: "compulsion",
        invocationCost: expect.objectContaining({ usesPactSlot: true, uses: { amount: 1, recharge: "long-rest" } }),
      }),
    );

    // Pact of the Tome (3 cantrips) + Book of Ancient Secrets (2 1st-level rituals from any class)
    let tome = warlockAt(3);
    tome = select(tome, ["class", "warlock", "levels", "level-3", "pact-boon"], "pact-of-the-tome", OPTS);
    tome = select(tome, ["class", "warlock", "levels", "level-3", "pact-boon", "pact-of-the-tome", "book-of-shadows-cantrips"], "guidance", OPTS);
    tome = select(tome, ["class", "warlock", "levels", "level-3", "pact-boon", "pact-of-the-tome", "book-of-shadows-cantrips"], "shillelagh", OPTS);
    tome = select(tome, ["class", "warlock", "levels", "level-3", "pact-boon", "pact-of-the-tome", "book-of-shadows-cantrips"], "vicious-mockery", OPTS);
    tome = select(tome, [...invPath], "book-of-ancient-secrets", OPTS);
    tome = select(tome, [...invPath, "book-of-ancient-secrets", "book-of-ancient-secrets-rituals"], "find-familiar", OPTS);
    tome = select(tome, [...invPath, "book-of-ancient-secrets", "book-of-ancient-secrets-rituals"], "detect-magic", OPTS);

    const tomeBuilt = evaluate(tome, OPTS).built;
    const sc = tomeBuilt.spellcasting[0];
    expect(sc.cantrips).toEqual(expect.arrayContaining(["guidance", "shillelagh", "vicious-mockery"]));
    expect(tomeBuilt.cantripAttacks.some((c) => c.key === "vicious-mockery")).toBe(true);
    expect(sc.specialSpells.map((s) => s.spell)).toEqual(expect.arrayContaining(["find-familiar", "detect-magic"]));
    expect(sc.ritualOnly).toEqual(expect.arrayContaining(["find-familiar", "detect-magic"]));
  });
});
