// The play state after a level up (ORC-599, docs/design/level-up.md "What happens in play").
import { flattenOptions } from "@orc-alchemy/engine/2014";
import { beforeAll, expect, test } from "vitest";
import { STANDARD_SCORES, setBaseScores } from "./abilities.ts";
import { characterOf, evaluationOf, optionsOf, type PlayedEntity } from "./character-2014.ts";
import { withAverageHitPoints } from "./classes.ts";
import { loadEngine } from "./engine.ts";
import { type Entity2014, engine2014, type StoredPlay } from "./engine-2014.ts";
import { levelUpEnd } from "./level-up-end.ts";
import { pickReplacement, replacementLists } from "./level-up-replacement.ts";
import { sheetOf } from "./sheet.ts";
import { type SlotGroup, setPrepared } from "./spells.ts";
import { strictCharacter } from "./test-characters.ts";
import { character, levelUp, type Picks, played, stateOf, withClassAt } from "./test-level-up.ts";
import { playOf, spendSlots, withPlay } from "./test-play.ts";

beforeAll(() => loadEngine());

const SCORES = { ...STANDARD_SCORES, con: 15 };

/** A level up of the class. The play state does not change what the engine builds, so one level up serves more than one play state. */
function level(entity: Entity2014, classKey: string) {
  const { before, start } = levelUp(entity, classKey);
  const after = stateOf(start);
  return {
    maximum: [before, after].map(({ build }) => build.built.maxHitPoints),
    end(play: Partial<StoredPlay>) {
      const state = { play: { ...engine2014().NEW_PLAY, ...play } };
      return levelUpEnd({ ...before, ...state }, { ...after, ...state });
    },
  };
}

/** The character at the end of a level up of the class with no pick. */
function next(start: PlayedEntity, classKey: string) {
  const { before, start: entity } = levelUp(start, classKey);
  return levelUpEnd(before, stateOf({ entity, play: before.play }));
}

test("current hit points: a Cleric 5 of 38 goes to level 6 and 45", () => {
  const cleric = withAverageHitPoints(setBaseScores(character("cleric", 5), "standard-scores", SCORES), "cleric", optionsOf());
  const { maximum, end } = level(cleric, "cleric");
  expect(maximum).toEqual([38, 45]);
  /** The stored hit points after the level. */
  const at = (currentHp: number | null, exhaustion = 0) => end({ currentHp, exhaustion }).play.currentHp;
  // 28 of 38 becomes 35 of 45.
  expect(at(28)).toBe(35);
  // Full stays full: also the number 38, which a record from elsewhere can have, and a number above the maximum.
  expect([at(null), at(38)]).toEqual([null, null]);
  expect(playOf(end({ currentHp: 50 })).currentHp).toBe(45);
  // Exhaustion 4 halves the maximum: 15 of 19 becomes 18 of 22.
  expect([at(15, 4), at(15, 5), at(15, 3)]).toEqual([18, 18, 22]);
  // Full at the halved maximum has the number, so that the hit points do not come back with a lower level.
  expect(at(19, 4)).toBe(22);
  // Full hit points with no number stay so.
  expect(at(null, 4)).toBeNull();
  // At 0 with one failed death save: a level is not healing.
  const down = { currentHp: 0, deathSaves: { successes: 0, failures: 1 } };
  expect(end(down).play).toEqual({ ...engine2014().NEW_PLAY, ...down });
});

test("with a missing class the level adds to the stored hit points, also above the maximum that shows", () => {
  const partial = JSON.parse(JSON.stringify(classes(["fighter", 3], ["wizard", 2])).replaceAll('"wizard"', '"gone"')) as Entity2014;
  const {
    maximum: [from, to],
    end,
  } = level(partial, "fighter");
  const at = (currentHp: number) => end({ currentHp }).play.currentHp;
  expect(to).toBeGreaterThan(from);
  expect([at(from + 2), at(to + 2), at(from - 2)]).toEqual([to + 2, to + 2 + to - from, to - 2]);
});

/** A character with each of the classes at its level, in that order. */
function classes(...[first, ...others]: [classKey: string, level: number][]): Entity2014 {
  const all = { str: 13, dex: 13, con: 13, int: 13, wis: 13, cha: 13 };
  return others.reduce((entity, [key, to]) => withClassAt(entity, key, to), setBaseScores(character(...first), "standard-scores", all));
}

/** The slots of each group of a stored character: the level, or "pact". */
function pools(start: PlayedEntity) {
  const { slotsSpent } = playOf(start);
  const { spellSlots, pactSlots } = characterOf(start).built;
  return [
    ...spellSlots.flatMap((count, i) => (count > 0 ? [{ group: i + 1, count, spent: slotsSpent.regular[i + 1] ?? 0 }] : [])),
    ...(pactSlots ? [{ group: "pact" as const, count: pactSlots.count, spent: slotsSpent.pact }] : []),
  ];
}

/** The spent slots of each group after the level, for the spent slots before it. */
const slots = (entity: Entity2014, classKey: string, spent: [SlotGroup, number][]) =>
  Object.fromEntries(pools(next(spendSlots(played(entity), ...spent), classKey)).map(({ group, spent: n, count }) => [group, `${n}/${count}`]));

test("spent slots keep their kind: each case of the pact slots", () => {
  expect(slots(classes(["warlock", 4]), "warlock", [["pact", 2]])).toEqual({ pact: "2/2" });
  expect(slots(classes(["warlock", 2]), "wizard", [["pact", 1]])).toEqual({ 1: "0/2", pact: "1/2" });
  expect(slots(classes(["warlock", 2]), "cleric", [["pact", 1]])).toEqual({ 1: "0/2", pact: "1/2" });
  expect(slots(classes(["paladin", 4], ["warlock", 1]), "paladin", [["pact", 1]])).toEqual({ 1: "0/4", 2: "0/2", pact: "1/1" });
  expect(slots(classes(["wizard", 2], ["warlock", 3]), "wizard", [["pact", 2]])).toEqual({ 1: "0/4", 2: "0/2", pact: "2/2" });
  expect(slots(classes(["wizard", 2], ["warlock", 2]), "wizard", [["pact", 2]])).toEqual({ 1: "0/4", 2: "0/2", pact: "2/2" });
  expect(slots(classes(["warlock", 10]), "warlock", [["pact", 2]])).toEqual({ pact: "2/3" });
  expect(slots(classes(["wizard", 4]), "warlock", [[1, 4]])).toEqual({ 1: "4/4", 2: "0/3", pact: "0/1" });
});

test("a stored count of spent slots above the slots before the level does not spend the new ones", () => {
  const wizard = withPlay(played(classes(["wizard", 1])), { slotsSpent: { regular: { 1: 4 }, pact: 0 } });
  expect(pools(next(wizard, "wizard"))).toEqual([{ group: 1, count: 3, spent: 2 }]);
});

test("spent pact slots stay pact slots over two levels: Warlock 3 and then Wizard 2 have no spent wizard slot", () => {
  const three = next(spendSlots(played(classes(["wizard", 1], ["warlock", 2])), ["pact", 2]), "warlock");
  const left = [
    [1, 0],
    ["pact", 2],
  ];
  expect(slotsLeft(three)).toEqual(left);
  expect(slotsLeft(next(three, "wizard"))).toEqual(left);
});

const slotsLeft = (start: PlayedEntity) => pools(start).map(({ group, spent }) => [group, spent]);

test("a Monk 4 with 3 of 4 ki points spent has 3 of 5, and spent hit dice stay spent", () => {
  const end = level(character("monk", 4), "monk").end({ spent: { "resource/monk/ki": 3 }, hitDiceSpent: { d8: 3 } });
  const { resources } = sheetOf(end);
  expect(resources!.spent["resource/monk/ki"]).toBe(3);
  expect(JSON.stringify(resources)).toContain('"amount":5');
  expect(playOf(end).hitDiceSpent).toEqual({ d8: 3 });
});

test("the rest of the play state stays, also the mark on Faerie Fire when the level replaces it with Shatter", () => {
  const picks: Picks = { "class/bard/bard-spells-known": ["faerie-fire", "bane"] };
  const entity = setPrepared(evaluationOf(character("bard", 4, picks)), "Bard", "faerie-fire", true);
  const play: StoredPlay = {
    ...engine2014().NEW_PLAY,
    concentration: "faerie-fire",
    tempHp: 5,
    conditions: ["poisoned"],
    inspiration: true,
    exhaustion: 2,
  };
  const { before, start } = levelUp({ entity, play }, "bard");
  const [list] = replacementLists(before.steps, stateOf(start).steps, "bard", []);
  const draft = pickReplacement(entity, { entity: start, replacements: [] }, { ...list, old: "faerie-fire" }, { next: "shatter" }, optionsOf());
  const end = levelUpEnd(before, stateOf({ entity: draft.entity, play }));
  // No damage and no spent slot: the draft as it is.
  expect(end).toEqual({ entity: draft.entity, play });
  expect(engine2014().getPreparedSpells(end.entity, "bard")).toEqual(["faerie-fire"]);
});

test("a Warlock 10 whose pack is off keeps each spell at the end of a level up", () => {
  const start = strictCharacter("warlock-10-drow");
  const after = new Set(flattenOptions(next(start, "warlock").entity).map(({ path }) => path.join("/")));
  expect(flattenOptions(start.entity).filter(({ path }) => !after.has(path.join("/")))).toEqual([]);
});
