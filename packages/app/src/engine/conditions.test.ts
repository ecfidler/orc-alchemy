import { beforeAll, describe, expect, test } from "vitest";
import type { PlayedEntity } from "./character-2014.ts";
import {
  type ConditionAction,
  concentrationNoteText,
  conditionsChange,
  disadvantageName,
  exhaustionEffects,
  exhaustionValueText,
  isIncapacitating,
  maxCaption,
  statusOf,
  statusTokens,
} from "./conditions.ts";
import { loadEngine } from "./engine.ts";
import { type ConditionKey, engine2014, type PlayState } from "./engine-2014.ts";
import { sheetOf } from "./sheet.ts";
import { strictCharacter } from "./test-characters.ts";
import { applied, testCharacter, withPlay } from "./test-play.ts";

beforeAll(() => loadEngine());

/** The status part of the sheet of a character with this play state. */
const status = (play: Partial<PlayState> = {}) => {
  const character = testCharacter(play);
  return statusOf(character.play, character);
};

test("the tokens: the concentration mark, the conditions in the order of the menu, Unconscious at 0 hit points, then Exhaustion", () => {
  expect(statusTokens(status({ conditions: ["prone", "blinded"], currentHp: 0, concentration: "bless", exhaustion: 3 }))).toEqual([
    { kind: "concentration", spell: "bless" },
    { kind: "condition", condition: "blinded", automatic: false },
    { kind: "condition", condition: "prone", automatic: false },
    { kind: "condition", condition: "unconscious", automatic: true },
    { kind: "exhaustion", level: 3 },
  ]);
  expect(statusTokens(status())).toEqual([]);
});

test("the conditions that incapacitate have the heavy token border (ORC-486)", () => {
  expect(engine2014().CONDITION_KEYS.filter(isIncapacitating)).toEqual(["incapacitated", "paralyzed", "petrified", "stunned", "unconscious"]);
});

test("the cause of the speed is the name of the condition, Exhaustion or Dead (ORC-486)", () => {
  expect(status().speedCause).toBeNull();
  expect(status({ conditions: ["stunned", "grappled"] }).speedCause).toBe("Grappled");
  expect(status({ currentHp: 0 }).speedCause).toBe("Unconscious");
  expect(status({ exhaustion: 2 }).speedCause).toBe("Exhaustion");
  expect(status({ currentHp: 0, conditions: ["grappled"], deathSaves: { successes: 0, failures: 3 } }).speedCause).toBe("Dead");
});

test("the disadvantage of each roll has the names of its causes, in the order of the tokens", () => {
  const all = (names: string[]) => ({ str: names, dex: names, con: names, int: names, wis: names, cha: names });
  expect(status({ conditions: ["charmed", "paralyzed", "stunned"] }).disadvantage).toEqual({ checks: [], attacks: [], saves: all([]) });
  expect(status({ conditions: ["blinded", "poisoned", "restrained"], exhaustion: 3 }).disadvantage).toEqual({
    checks: ["Poisoned", "Exhaustion"],
    attacks: ["Blinded", "Poisoned", "Restrained", "Exhaustion"],
    saves: { ...all(["Exhaustion"]), dex: ["Restrained", "Exhaustion"] },
  });
  expect(disadvantageName(["Poisoned", "Exhaustion"])).toBe("Disadvantage: Poisoned, Exhaustion");
});

test("the caption of a halved maximum", () => {
  expect(maxCaption({ maxHitPoints: 45, baseMaxHitPoints: 45 })).toBeNull();
  expect(maxCaption({ maxHitPoints: 22, baseMaxHitPoints: 45 })).toBe("Maximum halved\u00a0· Exhaustion");
});

test("the text of the concentration note", () => {
  expect(concentrationNoteText("Bless", 10)).toBe("Concentration on Bless: Constitution save, DC 10.");
});

test("the popup of the token: the six levels, the levels that apply in bold", () => {
  const effects = exhaustionEffects(2);
  expect(effects.map((effect) => effect.text)).toEqual([
    "Disadvantage on ability checks",
    "Speed halved",
    "Disadvantage on attack rolls and saving throws",
    "Hit point maximum halved",
    "Speed reduced to 0",
    "Death",
  ]);
  expect(effects.filter((effect) => effect.applies).map((effect) => effect.level)).toEqual([1, 2]);
  expect(exhaustionEffects(0).some((effect) => effect.applies)).toBe(false);
  expect(exhaustionValueText(2, 6)).toBe("level 2 of 6");
});

const warlock = () => strictCharacter("warlock-10-drow");
const apply = (character: PlayedEntity, action: ConditionAction) => applied(character, conditionsChange(action));

describe("the conditions", () => {
  test("add and remove write the whole set of conditions in the order of the list, and the rest of the record stays", () => {
    const added = apply(withPlay(warlock(), { conditions: ["prone"] }), { kind: "add", condition: "blinded" });
    expect(added).toEqual({ character: withPlay(warlock(), { conditions: ["blinded", "prone"] }), status: "Blinded added." });
    const removed = apply(added.character, { kind: "remove", condition: "prone" });
    expect(removed).toEqual({ character: withPlay(warlock(), { conditions: ["blinded"] }), status: "Prone removed." });
    // The last condition takes the key away: the record is as it was.
    expect(apply(removed.character, { kind: "remove", condition: "blinded" })).toEqual({ character: warlock(), status: "Blinded removed." });
  });

  test("an action that changes nothing keeps the record and gives no status", () => {
    const character = withPlay(warlock(), { conditions: ["prone"] });
    expect(apply(character, { kind: "add", condition: "prone" })).toEqual({ character, status: "" });
    expect(apply(character, { kind: "remove", condition: "poisoned" })).toEqual({ character, status: "" });
    expect(apply(character, { kind: "end-concentration", name: "Bless" })).toEqual({ character, status: "" });
  });

  test("the X of the concentration mark removes the mark and nothing else", () => {
    const character = withPlay(warlock(), { conditions: ["prone"], concentration: "hold-person" });
    expect(apply(character, { kind: "end-concentration", name: "Hold Person" })).toEqual({
      character: withPlay(warlock(), { conditions: ["prone"] }),
      status: "Concentration on Hold Person ended.",
    });
  });

  test("a condition that incapacitates ends the concentration, and the status says so", () => {
    const character = withPlay(warlock(), { concentration: "bless" });
    expect(apply(character, { kind: "add", condition: "stunned" })).toEqual({
      character: withPlay(warlock(), { conditions: ["stunned"] }),
      status: "Stunned added. Concentration on Bless ended.",
    });
    expect(apply(character, { kind: "add", condition: "prone" }).status).toBe("Prone added.");
  });

  test("the sheet shows the conditions and speed 0 with its cause; Unconscious at 0 hit points is not in the record", () => {
    const plain = sheetOf(warlock());
    expect(plain).toMatchObject({ conditions: [], speedCause: null });
    expect(plain.speeds[0]?.feet).toBeGreaterThan(0);
    const stored = (condition: ConditionKey) => ({ condition, automatic: false });
    const restrained = sheetOf(withPlay(warlock(), { conditions: ["restrained", "poisoned"] }));
    expect(restrained.conditions).toEqual([stored("poisoned"), stored("restrained")]);
    expect(restrained.speedCause).toBe("Restrained");
    expect(restrained.speeds.map((speed) => speed.feet)).toEqual(plain.speeds.map(() => 0));
    expect(restrained.speeds.map((speed) => speed.label)).toEqual(plain.speeds.map((speed) => speed.label));
    const down = sheetOf(withPlay(warlock(), { currentHp: 0 }));
    expect(down).toMatchObject({ conditions: [{ condition: "unconscious", automatic: true }], speedCause: "Unconscious" });
  });
});

/** The hit point maximum of the engine for the warlock, and its half. */
const full = () => sheetOf(warlock()).baseMaxHitPoints;
const half = () => Math.floor(full() / 2);

describe("exhaustion (ORC-323)", () => {
  const exhaust = (character: PlayedEntity, level: number) => apply(character, { kind: "exhaustion", level });

  test("the menu adds exhaustion at level 1; the circles change it; level 0 takes the key away", () => {
    expect(exhaust(warlock(), 1)).toEqual({ character: withPlay(warlock(), { exhaustion: 1 }), status: "Exhaustion added." });
    expect(exhaust(withPlay(warlock(), { exhaustion: 1 }), 2)).toEqual({ character: withPlay(warlock(), { exhaustion: 2 }), status: "Exhaustion 1 → 2." });
    expect(exhaust(withPlay(warlock(), { exhaustion: 2 }), 0)).toEqual({ character: warlock(), status: "Exhaustion removed." });
    // The same level, or a level past 6, changes nothing past the limit.
    const two = withPlay(warlock(), { exhaustion: 2 });
    expect(exhaust(two, 2)).toEqual({ character: two, status: "" });
    expect(exhaust(withPlay(warlock(), { exhaustion: 6 }), 7)).toEqual({ character: withPlay(warlock(), { exhaustion: 6 }), status: "" });
  });

  test("level 4 writes the current hit points down to the halved maximum; they do not come back below level 4", () => {
    const four = exhaust(withPlay(warlock(), { exhaustion: 3 }), 4);
    expect(four).toEqual({
      character: withPlay(warlock(), { exhaustion: 4, currentHp: half() }),
      status: `Exhaustion 3 → 4, hit points ${full()} → ${half()}.`,
    });
    expect(sheetOf(four.character)).toMatchObject({ currentHitPoints: null, maxHitPoints: half(), baseMaxHitPoints: full() });
    const three = exhaust(four.character, 3);
    expect(three.character).toEqual(withPlay(warlock(), { exhaustion: 3, currentHp: half() }));
    expect(sheetOf(three.character)).toMatchObject({ currentHitPoints: half(), maxHitPoints: full() });
    // Hit points at the halved maximum or below stay.
    const low = withPlay(warlock(), { exhaustion: 3, currentHp: 10 });
    expect(exhaust(low, 4)).toEqual({ character: withPlay(warlock(), { exhaustion: 4, currentHp: 10 }), status: "Exhaustion 3 → 4." });
  });

  test("level 6 shows Dead and changes no hit points and no death saves; it ends the concentration", () => {
    const at = (level: number) => withPlay(warlock(), { exhaustion: level, currentHp: 7, deathSaves: { successes: 1, failures: 1 } });
    const six = exhaust(at(5), 6);
    expect(six.character).toEqual(at(6));
    expect(sheetOf(six.character)).toMatchObject({ exhaustion: 6, currentHitPoints: 7, deathSaves: { successes: 1, failures: 1 } });
    expect(sheetOf(six.character).speeds.every((speed) => speed.feet === 0)).toBe(true);
    expect(exhaust(withPlay(at(5), { concentration: "bless" }), 6)).toEqual({ character: at(6), status: "Exhaustion 5 → 6. Concentration on Bless ended." });
  });

  test("the sheet at each level from 0 to 6: the speed halves from 2 and is 0 from 5, the maximum halves from 4", () => {
    const speed = sheetOf(warlock()).speeds[0]?.feet ?? 0;
    const rows = [0, 1, 2, 3, 4, 5, 6].map((level) => {
      const sheet = sheetOf(withPlay(warlock(), { exhaustion: level }));
      return [sheet.speeds[0]?.feet, sheet.speedCause, sheet.maxHitPoints];
    });
    const h = Math.floor(speed / 2);
    expect(rows).toEqual([
      [speed, null, full()],
      [speed, null, full()],
      [h, "Exhaustion", full()],
      [h, "Exhaustion", full()],
      [h, "Exhaustion", half()],
      [0, "Exhaustion", half()],
      [0, "Dead", half()],
    ]);
  });
});
