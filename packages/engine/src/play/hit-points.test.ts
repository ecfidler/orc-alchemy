// Spec: docs/design/2014-engine.md ("Concentration" and "Hit points, death
// saves, and Hit Dice") and docs/design/sheet-interactivity.md ("Hit points"
// and "Hit dice").

import { describe, expect, it } from "vitest";
import { concentrationSaveDc, endConcentration } from "./concentration.ts";
import { hitDice, isHitDieRoll, regainHitDie, spendHitDie } from "./hit-dice.ts";
import { damage, heal, setDeathSaves, setHitPoints, setTempHitPoints } from "./hit-points.ts";
import type { PlayState } from "./state.ts";
import { classCharacter2014, played2014, played2024, playedEntity, playOf } from "./testing.ts";

const old = played2014({ maxHitPoints: 44 });
const current = played2024({ maxHitPoints: 44 });
const hurt = (changes: Partial<PlayState> = {}) => playOf(old, { currentHp: 26, ...changes });
const saves = (successes: number, failures: number) => ({ successes, failures });
const abilityModifiers = (con: number) => ({ str: 0, dex: 0, con, int: 0, wis: 0, cha: 0 });

describe("damage", () => {
  it("takes the temporary hit points first", () => {
    const character = played2014({ maxHitPoints: 20 });
    const { play, fromTemp, outcome } = damage(playOf(character, { currentHp: 10, tempHp: 5 }), 12, character);
    expect(play).toMatchObject({ tempHp: 0, currentHp: 3 });
    expect({ fromTemp, outcome }).toEqual({ fromTemp: 5, outcome: "hurt" });
    expect(damage(hurt({ tempHp: 8 }), 5, old).play).toMatchObject({ tempHp: 3, currentHp: 26 });
  });

  it("takes only the temporary hit points of a character with no maximum, and healing changes nothing", () => {
    const none = played2014({ maxHitPoints: 0 });
    const play = playOf(none, { currentHp: 35, tempHp: 2, concentration: "bless", deathSaves: saves(1, 1) });
    expect(damage(play, 12, none)).toMatchObject({ outcome: "hurt", fromTemp: 2, concentrationEnded: null, play: { ...play, tempHp: 0 } });
    expect(heal(play, 5, none)).toBe(play);
    expect(setHitPoints(play, 0, none)).toBe(play);
  });

  it("stops at 0 hit points, and adds no failure there", () => {
    expect(damage(hurt(), 30, old)).toMatchObject({ outcome: "down", play: { currentHp: 0, deathSaves: saves(0, 0) } });
  });

  it("of 0 changes nothing", () => {
    const play = hurt({ tempHp: 4, concentration: "bless" });
    expect(damage(play, 0, old)).toEqual({
      play,
      outcome: "none",
      fromTemp: 0,
      concentrationSave: null,
      concentrationEnded: null,
      formEnded: null,
      leftover: 0,
    });
    expect(damage(play, 0, old).play).toBe(play);
  });

  it("kills at once when the damage past 0 is the maximum or more", () => {
    for (const character of [old, current]) {
      expect(damage(hurt({ deathSaves: saves(1, 0) }), 70, character)).toMatchObject({ outcome: "instant-death", play: { deathSaves: saves(0, 3) } });
      expect(damage(hurt(), 69, character).outcome).toBe("down");
      expect(damage(hurt({ tempHp: 5 }), 74, character).outcome).toBe("down");
      expect(damage(hurt({ tempHp: 5 }), 75, character).outcome).toBe("instant-death");
      expect(damage(hurt({ currentHp: 0 }), 44, character).outcome).toBe("instant-death");
    }
  });

  it("uses the halved maximum of 2014 exhaustion 4 for instant death", () => {
    const character = played2014({ maxHitPoints: 20 });
    const exhausted = playOf(character, { currentHp: 4, exhaustion: 4 });
    expect(damage(exhausted, 14, character)).toMatchObject({ outcome: "instant-death", play: { currentHp: 0, deathSaves: saves(0, 3) } });
    expect(damage(exhausted, 14, played2024({ maxHitPoints: 20 })).outcome).toBe("down");
  });

  it("at 0 hit points adds one failure, or two for a critical hit", () => {
    expect(damage(hurt({ currentHp: 0, deathSaves: saves(1, 1) }), 3, old)).toMatchObject({
      outcome: "death-save-failure",
      play: { deathSaves: saves(1, 2) },
    });
    const critical = (failures: number) => damage(hurt({ currentHp: 0, deathSaves: saves(0, failures) }), 3, old, { critical: true }).play.deathSaves.failures;
    expect([critical(0), critical(1), critical(2)]).toEqual([2, 3, 3]);
    expect(damage(hurt(), 3, old, { critical: true }).play.deathSaves).toEqual(saves(0, 0));
  });

  it("at 0 hit points adds no failure when the temporary hit points take it, or for a dead character", () => {
    expect(damage(hurt({ currentHp: 0, tempHp: 5, deathSaves: saves(1, 0) }), 4, old)).toMatchObject({
      outcome: "hurt",
      play: { tempHp: 1, deathSaves: saves(1, 0) },
    });
    expect(damage(hurt({ currentHp: 0, deathSaves: saves(0, 3) }), 3, old)).toMatchObject({ outcome: "hurt", play: { deathSaves: saves(0, 3) } });
    expect(damage(hurt({ currentHp: 0, exhaustion: 6 }), 3, old).play.deathSaves).toEqual(saves(0, 0));
  });

  it("clears the successes of a Stable character", () => {
    expect(damage(hurt({ currentHp: 0, deathSaves: saves(3, 1) }), 2, old)).toMatchObject({
      outcome: "no-longer-stable",
      play: { deathSaves: saves(0, 2) },
    });
  });

  it("counts from the maximum when it went down below the stored hit points", () => {
    expect(damage(playOf(old, { currentHp: 60 }), 4, old).play.currentHp).toBe(40);
  });
});

describe("concentration", () => {
  it("needs a save against half the damage, at least 10, and at most 30 in 2024", () => {
    expect([1, 21, 22, 45, 70].map((amount) => concentrationSaveDc(amount, "2014"))).toEqual([10, 10, 11, 22, 35]);
    expect([1, 21, 22, 45, 70].map((amount) => concentrationSaveDc(amount, "2024"))).toEqual([10, 10, 11, 22, 30]);
  });

  it("has the DC of all the damage, also of the part that the temporary hit points take", () => {
    const play = hurt({ tempHp: 24, concentration: "bless" });
    expect(damage(play, 24, old)).toMatchObject({ concentrationSave: { spell: "bless", dc: 12 }, concentrationEnded: null, play: { concentration: "bless" } });
    expect(damage(hurt(), 24, old).concentrationSave).toBeNull();
  });

  it("ends at 0 hit points, with no save", () => {
    const play = hurt({ concentration: "bless" });
    expect(damage(play, 26, old)).toMatchObject({ concentrationSave: null, concentrationEnded: "bless", play: { concentration: null } });
    expect(setHitPoints(play, 0, old).concentration).toBeNull();
    expect(setHitPoints(play, 5, old).concentration).toBe("bless");
  });

  it("ends when the user ends it", () => {
    const play = hurt({ concentration: "bless" });
    expect(endConcentration(play)).toEqual({ ...play, concentration: null });
    expect(endConcentration(hurt())).toEqual(hurt());
  });
});

describe("healing and set hit points", () => {
  it("stop at the maximum, also at the halved one", () => {
    expect(heal(hurt(), 8, old).currentHp).toBe(34);
    expect(heal(hurt(), 100, old).currentHp).toBe(44);
    expect(heal(hurt({ currentHp: 4, exhaustion: 4 }), 100, old).currentHp).toBe(22);
    expect(setHitPoints(hurt(), 60, old).currentHp).toBe(44);
    expect(setHitPoints(hurt({ currentHp: 5, exhaustion: 4 }), 999, old).currentHp).toBe(22);
    expect(setHitPoints(hurt(), 20, old).currentHp).toBe(20);
  });

  it("clear the death saves above 0 hit points, also from Dead", () => {
    const dead = hurt({ currentHp: 0, tempHp: 6, deathSaves: saves(0, 3) });
    expect(heal(dead, 4, old)).toEqual({ ...dead, currentHp: 4, deathSaves: saves(0, 0) });
    expect(setHitPoints(dead, 1, old).deathSaves).toEqual(saves(0, 0));
    expect(setHitPoints(dead, 0, old).deathSaves).toEqual(saves(0, 3));
    expect(heal(dead, 0, old)).toBe(dead);
  });

  it("replace the temporary hit points, also with fewer, and 0 takes them away", () => {
    const play = hurt({ tempHp: 8 });
    expect(setTempHitPoints(play, 3)).toEqual({ ...play, tempHp: 3 });
    expect(setTempHitPoints(play, 0)).toEqual({ ...play, tempHp: 0 });
    // Stored hit points above the maximum stay, as after the pack of a race goes.
    expect(setTempHitPoints(hurt({ currentHp: 60 }), 6)).toEqual(hurt({ currentHp: 60, tempHp: 6 }));
  });

  it("set each count of the death saves from 0 to 3", () => {
    expect(setDeathSaves(hurt({ currentHp: 0 }), saves(5, -1)).deathSaves).toEqual(saves(3, 0));
  });
});

describe("Hit Dice", () => {
  const con = (modifier: number) => ({ maxHitPoints: 44, hitPointDice: { d6: 3, d10: 2 }, abilityModifiers: abilityModifiers(modifier) });

  it("are listed the largest first, with a count for each size", () => {
    const character = playedEntity(classCharacter2014({ cleric: 2, wizard: 3, warlock: 1 }));
    expect(hitDice(playOf(character, { hitDiceSpent: { d8: 1, d6: 9 } }), character)).toEqual([
      { die: "d8", size: 8, total: 3, left: 2 },
      { die: "d6", size: 6, total: 3, left: 0 },
    ]);
  });

  it("heal the roll plus the Constitution modifier: at least 0 in 2014, and at least 1 in 2024", () => {
    const weak = played2014(con(-2));
    expect(spendHitDie(hurt(), { die: "d6", roll: 1 }, weak)).toEqual({ healing: 0, play: { ...hurt(), hitDiceSpent: { d6: 1 } } });
    const weak2024 = played2024(con(-2));
    expect(spendHitDie(hurt(), { die: "d6", roll: 1 }, weak2024)).toEqual({ healing: 1, play: { ...hurt(), currentHp: 27, hitDiceSpent: { d6: 1 } } });
    expect(spendHitDie(hurt(), { die: "d10", roll: 7 }, played2014(con(2)))).toMatchObject({ healing: 9, play: { currentHp: 35 } });
  });

  it("are spent also at full hit points, and clear the death saves when they heal", () => {
    const character = played2014(con(2));
    expect(spendHitDie(playOf(character), { die: "d10", roll: 1 }, character)?.play).toMatchObject({ currentHp: 44, hitDiceSpent: { d10: 1 } });
    expect(spendHitDie(hurt({ currentHp: 0, deathSaves: saves(1, 1) }), { die: "d6", roll: 1 }, character)?.play.deathSaves).toEqual(saves(0, 0));
  });

  it("refuse a die that is not left, a die that the character does not have, and a wrong roll", () => {
    const character = played2014(con(0));
    const spent = hurt({ hitDiceSpent: { d10: 2 } });
    for (const [die, roll] of [
      ["d10", 1],
      ["d8", 1],
      ["d6", 0],
      ["d6", 7],
      ["d6", 1.5],
    ] as const) {
      expect(spendHitDie(spent, { die, roll }, character)).toBeNull();
    }
    expect([1, 6, 7].map((roll) => isHitDieRoll(roll, "d6"))).toEqual([true, true, false]);
  });

  it("come back one at a time with no healing", () => {
    const character = played2014(con(0));
    const play = hurt({ hitDiceSpent: { d10: 9, d6: 1 } });
    expect(regainHitDie(play, "d10", character)).toEqual({ ...play, hitDiceSpent: { d10: 1, d6: 1 } });
    expect(regainHitDie(play, "d6", character).hitDiceSpent).toEqual({ d10: 9 });
    expect(regainHitDie(hurt(), "d6", character)).toEqual(hurt());
  });
});
