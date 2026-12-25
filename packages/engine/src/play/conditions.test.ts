// Spec: docs/design/2014-engine.md ("Exhaustion and conditions") and
// docs/design/sheet-interactivity.md ("Conditions and statuses").

import { describe, expect, it } from "vitest";
import { activeConditions, addCondition, conditionMenu, isDead, playValues, removeCondition, setExhaustion } from "./conditions.ts";
import { CONDITION_KEYS, type ConditionKey, type PlayState } from "./state.ts";
import { played2014, played2024, playOf } from "./testing.ts";

const fields = { maxHitPoints: 45, speed: 25, speeds: { swim: 30 } };
const old = played2014(fields);
const current = played2024(fields);
const BOTH = [old, current];
const NO_SAVES = { str: [], dex: [], con: [], int: [], wis: [], cha: [] };
const allSaves = (cause: string) => ({ str: [cause], dex: [cause], con: [cause], int: [cause], wis: [cause], cha: [cause] });

describe("exhaustion", () => {
  it("gives the speed, the hit point maximum and death of each 2014 level", () => {
    const rows = [0, 1, 2, 3, 4, 5, 6].map((exhaustion) => {
      const { speed, speeds, speedCause, maxHitPoints, dead, d20Modifier } = playValues(playOf(old, { exhaustion }), old);
      return [speed, speeds.swim, speedCause, maxHitPoints, dead, d20Modifier];
    });
    expect(rows).toEqual([
      [25, 30, null, 45, false, 0],
      [25, 30, null, 45, false, 0],
      [12, 15, "exhaustion", 45, false, 0],
      [12, 15, "exhaustion", 45, false, 0],
      [12, 15, "exhaustion", 22, false, 0],
      [0, 0, "exhaustion", 22, false, 0],
      [0, 0, "dead", 22, true, 0],
    ]);
  });

  it("takes 5 feet and 2 from each D20 Test for each 2024 level", () => {
    const rows = [0, 1, 2, 3, 4, 5, 6].map((exhaustion) => {
      const { speed, speeds, speedCause, maxHitPoints, dead, d20Modifier } = playValues(playOf(current, { exhaustion }), current);
      return [speed, speeds.swim, speedCause, maxHitPoints, dead, d20Modifier];
    });
    expect(rows).toEqual([
      [25, 30, null, 45, false, 0],
      [20, 25, "exhaustion", 45, false, -2],
      [15, 20, "exhaustion", 45, false, -4],
      [10, 15, "exhaustion", 45, false, -6],
      [5, 10, "exhaustion", 45, false, -8],
      [0, 5, "exhaustion", 45, false, -10],
      [0, 0, "dead", 45, true, -12],
    ]);
  });

  it("gives a 2024 character with speed 30 at level 3 a speed of 15 and -6", () => {
    const character = played2024({ maxHitPoints: 35, speed: 30 });
    expect(playValues(playOf(character, { exhaustion: 3 }), character)).toMatchObject({ speed: 15, d20Modifier: -6, maxHitPoints: 35 });
  });

  it("brings the hit points down to the halved 2014 maximum, and they do not come back", () => {
    const character = played2014({ maxHitPoints: 35 });
    const tired = playOf(character, { currentHp: 30, exhaustion: 3 });
    const exhausted = setExhaustion(tired, 4, character);
    expect(exhausted).toMatchObject({ exhaustion: 4, currentHp: 17 });
    expect(playValues(exhausted, character).maxHitPoints).toBe(17);
    expect(setExhaustion(exhausted, 3, character)).toMatchObject({ exhaustion: 3, currentHp: 17 });
    expect(setExhaustion({ ...tired, currentHp: 9 }, 4, character).currentHp).toBe(9);
  });

  it("keeps the hit points of a 2024 character", () => {
    expect(setExhaustion(playOf(current, { exhaustion: 3 }), 4, current).currentHp).toBe(45);
  });

  it("is death at level 6: the concentration ends, and the hit points and the death saves stay", () => {
    for (const character of BOTH) {
      const play = playOf(character, { currentHp: 10, exhaustion: 5, concentration: "bless" });
      expect(setExhaustion(play, 6, character)).toEqual({ ...play, exhaustion: 6, concentration: null });
    }
  });

  it("ends concentration when the lower maximum takes the hit points to 0", () => {
    const frail = played2014({ maxHitPoints: 1 });
    const play = playOf(frail, { exhaustion: 3, concentration: "bless" });
    expect(setExhaustion(play, 4, frail)).toEqual({ ...play, exhaustion: 4, currentHp: 0, concentration: null });
  });

  it("does not change the hit points when the maximum does not go down, or is not known", () => {
    const above = playOf(old, { currentHp: 60 });
    expect(setExhaustion(above, 1, old).currentHp).toBe(60);
    expect(setExhaustion(above, 4, old).currentHp).toBe(22);
    const none = played2014({ maxHitPoints: 0 });
    const play = playOf(none, { currentHp: 35, concentration: "bless" });
    expect(setExhaustion(play, 4, none)).toEqual({ ...play, exhaustion: 4 });
  });

  it("stays from 0 to 6, and the same level changes nothing", () => {
    const play = playOf(old, { exhaustion: 1 });
    expect(setExhaustion(play, 9, old).exhaustion).toBe(6);
    expect(setExhaustion(play, -2, old).exhaustion).toBe(0);
    expect(setExhaustion(play, 1, old)).toBe(play);
  });
});

describe("the conditions", () => {
  it("are stored in the order of the list, and removed", () => {
    const play = addCondition(addCondition(playOf(old), "prone"), "blinded");
    expect(play.conditions).toEqual(["blinded", "prone"]);
    expect(addCondition(play, "prone")).toBe(play);
    expect(removeCondition(play, "blinded").conditions).toEqual(["prone"]);
    expect(removeCondition(play, "stunned")).toBe(play);
  });

  it("end concentration when they incapacitate", () => {
    const play = playOf(old, { concentration: "bless" });
    const ending = CONDITION_KEYS.filter((condition) => addCondition(play, condition).concentration === null);
    expect(ending).toEqual(["incapacitated", "paralyzed", "petrified", "stunned", "unconscious"]);
  });

  it("add Unconscious at 0 hit points, also for a Stable character, and not for a dead one", () => {
    for (const character of BOTH) {
      const down = playOf(character, { currentHp: 0 });
      const active = (changes: Partial<PlayState>) => activeConditions({ ...down, ...changes }, character);
      const unconscious = { condition: "unconscious", automatic: true };
      expect(active({})).toEqual([unconscious]);
      expect(active({ conditions: ["prone"], deathSaves: { successes: 3, failures: 0 } })).toEqual([{ condition: "prone", automatic: false }, unconscious]);
      expect(active({ conditions: ["unconscious"] })).toEqual([{ condition: "unconscious", automatic: false }]);
      expect(active({ deathSaves: { successes: 0, failures: 3 } })).toEqual([]);
      expect(active({ exhaustion: 6 })).toEqual([]);
      expect(active({ currentHp: 1 })).toEqual([]);
    }
  });

  it("make a character with three failed death saves dead", () => {
    const play = playOf(old, { currentHp: 0, deathSaves: { successes: 0, failures: 3 } });
    expect(isDead(play)).toBe(true);
    expect(playValues(play, old)).toMatchObject({ dead: true, conditions: [], speed: 0, speedCause: "dead" });
  });

  it("do not make a character with no class unconscious", () => {
    const character = played2014({ maxHitPoints: 0 });
    expect(activeConditions(playOf(character), character)).toEqual([]);
  });
});

describe("the menu of the conditions", () => {
  it.each([
    ["2014", played2014({ ...fields, conditionImmunities: ["poisoned"] })],
    ["2024", played2024({ ...fields, conditionImmunities: ["srd52:poisoned"] })],
  ])("marks an immunity of a %s character, which the user can still add", (_, character) => {
    const play = playOf(character);
    expect(conditionMenu(play, character).filter(({ notes }) => notes.includes("immune"))).toEqual([{ condition: "poisoned", notes: ["immune"] }]);
    expect(addCondition(play, "poisoned").conditions).toEqual(["poisoned"]);
  });

  it("lists what is not set, with Exhaustion last at level 0", () => {
    const names = (changes: Partial<PlayState>) => conditionMenu(playOf(old, changes), old).map(({ condition }) => condition);
    expect(names({ conditions: ["blinded", "prone"] })).toEqual([...CONDITION_KEYS.filter((key) => key !== "blinded" && key !== "prone"), "exhaustion"]);
    expect(names({ exhaustion: 1 })).toEqual([...CONDITION_KEYS]);
  });

  it("notes the conditions with speed 0: Stunned only in 2014", () => {
    const speedZero = (character: (typeof BOTH)[number]) =>
      conditionMenu(playOf(character), character).flatMap(({ condition, notes }) => (notes.includes("speed-0") ? [condition] : []));
    expect(speedZero(old)).toEqual(["grappled", "paralyzed", "petrified", "restrained", "stunned", "unconscious"]);
    expect(speedZero(current)).toEqual(["grappled", "paralyzed", "petrified", "restrained", "unconscious"]);
  });
});

describe("the speed", () => {
  const speedOf = (character: (typeof BOTH)[number], changes: Partial<PlayState>) => {
    const { speed, speeds, speedCause } = playValues(playOf(character, changes), character);
    return [speed, speeds.swim, speedCause];
  };

  it("is 0 with a condition that says so", () => {
    for (const condition of ["grappled", "paralyzed", "petrified", "restrained", "unconscious"] satisfies ConditionKey[]) {
      for (const character of BOTH) expect(speedOf(character, { conditions: [condition] })).toEqual([0, 0, condition]);
    }
    expect(speedOf(old, { conditions: ["stunned"] })).toEqual([0, 0, "stunned"]);
    expect(speedOf(current, { conditions: ["stunned"] })).toEqual([25, 30, null]);
    expect(speedOf(old, { currentHp: 0 })).toEqual([0, 0, "unconscious"]);
  });

  it("has the cause with the lowest result, and of two the same, the first condition, then exhaustion", () => {
    expect(speedOf(old, { conditions: ["restrained", "grappled"] })).toEqual([0, 0, "grappled"]);
    expect(speedOf(old, { conditions: ["restrained"], exhaustion: 2 })).toEqual([0, 0, "restrained"]);
    expect(speedOf(old, { conditions: ["restrained"], exhaustion: 5 })).toEqual([0, 0, "restrained"]);
    expect(speedOf(old, { conditions: ["restrained"], exhaustion: 6 })).toEqual([0, 0, "dead"]);
  });
});

describe("the disadvantage on rolls", () => {
  const of = (character: (typeof BOTH)[number], changes: Partial<PlayState>) => playValues(playOf(character, changes), character).disadvantage;

  it("comes from the conditions in both editions", () => {
    for (const character of BOTH) {
      expect(of(character, { conditions: ["blinded"] })).toEqual({ checks: [], attacks: ["blinded"], saves: NO_SAVES });
      expect(of(character, { conditions: ["frightened"] })).toEqual({ checks: ["frightened"], attacks: ["frightened"], saves: NO_SAVES });
      expect(of(character, { conditions: ["poisoned"] })).toEqual({ checks: ["poisoned"], attacks: ["poisoned"], saves: NO_SAVES });
      expect(of(character, { conditions: ["prone"] })).toEqual({ checks: [], attacks: ["prone"], saves: NO_SAVES });
      expect(of(character, { conditions: ["restrained"] })).toEqual({ checks: [], attacks: ["restrained"], saves: { ...NO_SAVES, dex: ["restrained"] } });
      expect(of(character, { conditions: ["charmed", "paralyzed", "stunned"] })).toEqual({ checks: [], attacks: [], saves: NO_SAVES });
    }
  });

  it("comes from exhaustion only in 2014", () => {
    expect(of(old, { exhaustion: 1 })).toEqual({ checks: ["exhaustion"], attacks: [], saves: NO_SAVES });
    expect(of(old, { exhaustion: 2 }).attacks).toEqual([]);
    expect(of(old, { exhaustion: 3 })).toEqual({ checks: ["exhaustion"], attacks: ["exhaustion"], saves: allSaves("exhaustion") });
    expect(of(current, { exhaustion: 5 })).toEqual({ checks: [], attacks: [], saves: NO_SAVES });
  });

  it("names each cause, the conditions first", () => {
    expect(of(old, { conditions: ["blinded", "poisoned", "restrained"], exhaustion: 3 })).toEqual({
      checks: ["poisoned", "exhaustion"],
      attacks: ["blinded", "poisoned", "restrained", "exhaustion"],
      saves: { ...allSaves("exhaustion"), dex: ["restrained", "exhaustion"] },
    });
  });
});
