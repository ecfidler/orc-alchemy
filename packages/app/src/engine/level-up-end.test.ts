// The play state after a level up (ORC-599, docs/design/level-up.md "What happens in play").
import { beforeAll, expect, test } from "vitest";
import { STANDARD_SCORES, setBaseScores } from "./abilities.ts";
import { characterOf } from "./character-2014.ts";
import { withAverageHitPoints } from "./classes.ts";
import { strictValues } from "./content.ts";
import { engine, loadEngine, type StrictEntity } from "./engine.ts";
import type { LevelUpState } from "./level-up.ts";
import { levelUpEnd } from "./level-up-end.ts";
import { pickReplacement, replacementLists } from "./level-up-replacement.ts";
import { addAClass } from "./new-character.ts";
import {
  setConcentration,
  setConditions,
  setCurrentHitPoints,
  setDeathSaves,
  setExhaustion,
  setHitDiceSpent,
  setInspiration,
  setTempHitPoints,
} from "./play.ts";
import { slotsChange } from "./play-change.ts";
import { sheetOf } from "./sheet.ts";
import { preparedSpells, type SlotGroup, setPrepared } from "./spells.ts";
import { setSpentCounts } from "./spent.ts";
import { character, levelUp, type Picks, SRD, stateOf } from "./test-level-up.ts";
import { afterActions, playOf } from "./test-play.ts";

beforeAll(() => loadEngine());

/** The hit points in the record, or null for full hit points. */
const storedHitPoints = (entity: StrictEntity) => (strictValues(entity)["~:orcpub.dnd.e5.character/current-hit-points"] as number | undefined) ?? null;

const SCORES = { ...STANDARD_SCORES, con: 15 };

/** A level up of the character. The play state does not change what the engine builds, so one level up serves more than one play state. */
function level(entity: StrictEntity, classKey: string) {
  const { before, start } = levelUp(entity, classKey);
  const after = stateOf(start);
  return (play: (entity: StrictEntity) => unknown = (same) => same) => {
    const state = (s: LevelUpState): LevelUpState => ({ ...s, entity: play(s.entity) as StrictEntity });
    const draft = state(after);
    return { draft: draft.entity, end: levelUpEnd(engine(), state(before), draft, SRD), before: before.built, after: after.built };
  };
}

test("current hit points: a Cleric 5 of 38 goes to level 6 and 45", () => {
  const e = engine();
  const cleric = withAverageHitPoints(e, setBaseScores(character("cleric", 5), "standard-scores", SCORES), "cleric");
  const end = level(cleric, "cleric");
  const { before, after } = end();
  expect([before["max-hit-points"], after["max-hit-points"]]).toEqual([38, 45]);
  /** The stored hit points after the level. */
  const at = (hitPoints: number | null, exhaustion = 0) =>
    storedHitPoints(end((entity) => setExhaustion(e, setCurrentHitPoints(e, entity, hitPoints) as StrictEntity, exhaustion)).end);
  // 28 of 38 becomes 35 of 45.
  expect(at(28)).toBe(35);
  // Full stays full: also the number 38, which a record from elsewhere can have, and a number above the maximum.
  expect([at(null), at(38)]).toEqual([null, null]);
  expect(playOf(end((entity) => setCurrentHitPoints(e, entity, 50)).end).currentHp).toBe(45);
  // Exhaustion 4 halves the maximum: 15 of 19 becomes 18 of 22.
  expect([at(15, 4), at(15, 5), at(15, 3)]).toEqual([18, 18, 22]);
  // Full at the halved maximum has the number, so that the hit points do not come back with a lower level.
  expect(at(19, 4)).toBe(22);
  // At 0 with one failed death save: a level is not healing.
  const down = end((entity) => setDeathSaves(e, setCurrentHitPoints(e, entity, 0) as StrictEntity, { successes: 0, failures: 1 }));
  expect(down.end).toBe(down.draft);
  expect(playOf(down.end)).toMatchObject({ currentHp: 0, deathSaves: { successes: 0, failures: 1 } });
});

test("with a missing class the level adds to the stored hit points, also above the maximum that shows", () => {
  const partial = JSON.parse(JSON.stringify(classes(["fighter", 3], ["wizard", 2])).replaceAll('"~:wizard"', '"~:gone"')) as StrictEntity;
  const { before, start } = levelUp(partial, "fighter");
  const [from, to] = [before, stateOf(start)].map(({ entity }) => characterOf(entity).built.maxHitPoints);
  const at = (hitPoints: number) => {
    const state = (s: LevelUpState): LevelUpState => ({ ...s, entity: setCurrentHitPoints(engine(), s.entity, hitPoints) as StrictEntity });
    return storedHitPoints(levelUpEnd(engine(), state(before), state(stateOf(start)), SRD));
  };
  expect(to).toBeGreaterThan(from);
  expect([at(from + 2), at(to + 2), at(from - 2)]).toEqual([to + 2, to + 2 + to - from, to - 2]);
});

/** A character with each of the classes at its level, in that order. */
function classes(...list: [classKey: string, level: number][]): StrictEntity {
  const e = engine();
  const all = { str: 13, dex: 13, con: 13, int: 13, wis: 13, cha: 13 };
  let entity = setBaseScores(character(...list[0]), "standard-scores", all);
  for (const [key, to] of list.slice(1)) {
    entity = addAClass(e, entity, key);
    for (let n = 1; n < to; n++) entity = e.addLevel(entity, key) as StrictEntity;
  }
  return entity;
}

/** The slots of each group of a stored character: the level, or "pact". */
function pools(entity: StrictEntity) {
  const { slotsSpent } = playOf(entity);
  const { spellSlots, pactSlots } = characterOf(entity).built;
  return [
    ...spellSlots.flatMap((count, i) => (count > 0 ? [{ group: i + 1, count, spent: slotsSpent.regular[i + 1] ?? 0 }] : [])),
    ...(pactSlots ? [{ group: "pact" as const, count: pactSlots.count, spent: slotsSpent.pact }] : []),
  ];
}

/** The spent slots of each group after the level, for the spent slots before it. */
function slots(entity: StrictEntity, classKey: string, spent: [SlotGroup, number][]) {
  const start = afterActions(
    entity,
    spent.map(([group, n]) => slotsChange(group, n)),
  );
  const { before, start: draft } = levelUp(start, classKey);
  return Object.fromEntries(pools(levelUpEnd(engine(), before, stateOf(draft), SRD)).map(({ group, spent: n, count }) => [group, `${n}/${count}`]));
}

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

test("a pact slot that moves leaves no position: Warlock 3 and then Wizard 2 have no spent wizard slot", () => {
  const e = engine();
  const start = classes(["wizard", 1], ["warlock", 2]);
  const run = levelUp(afterActions(start, [slotsChange("pact", 2)]), "warlock");
  const end = levelUpEnd(e, run.before, stateOf(run.start), SRD);
  expect(slotsLeft(end)).toEqual([
    [1, 0],
    ["pact", 2],
  ]);
  const { before, start: next } = levelUp(end, "wizard");
  expect(slotsLeft(levelUpEnd(e, before, stateOf(next), SRD))).toEqual([
    [1, 0],
    ["pact", 2],
  ]);
});

const slotsLeft = (entity: StrictEntity) => pools(entity).map(({ group, spent }) => [group, spent]);

test("a Monk 4 with 3 of 4 ki points spent has 3 of 5, and spent hit dice stay spent", () => {
  const e = engine();
  const run = level(character("monk", 4), "monk");
  const { end } = run((entity) => setHitDiceSpent(e, setSpentCounts(e, entity, new Map([["resource/monk/ki", 3]])) as StrictEntity, new Map([[8, 3]])));
  const { resources } = sheetOf(end);
  expect(resources!.spent["resource/monk/ki"]).toBe(3);
  expect(JSON.stringify(resources)).toContain('"amount":5');
  expect(playOf(end).hitDiceSpent).toEqual({ d8: 3 });
});

test("the rest of the play state stays, also the mark on Faerie Fire when the level replaces it with Shatter", () => {
  const e = engine();
  const picks: Picks = { "class/bard/bard-spells-known": ["faerie-fire", "bane"] };
  let bard = setConcentration(e, character("bard", 4, picks), "faerie-fire") as StrictEntity;
  bard = setTempHitPoints(e, bard, 5) as StrictEntity;
  bard = setConditions(e, bard, ["poisoned"]) as StrictEntity;
  bard = setInspiration(e, bard, true) as StrictEntity;
  bard = setExhaustion(e, bard, 2) as StrictEntity;
  bard = setPrepared(e, bard, "Bard", "faerie-fire", true) as StrictEntity;
  const { before, start } = levelUp(bard, "bard");
  const [list] = replacementLists(before.steps, stateOf(start).steps, "bard", []);
  const { entity } = pickReplacement(e, bard, { entity: start, replacements: [] }, { ...list, old: "faerie-fire" }, { next: "shatter" }, SRD);
  const end = levelUpEnd(e, before, stateOf(entity), SRD);
  // No damage and no spent slot: the draft as it is.
  expect(end).toBe(entity);
  expect(playOf(end)).toMatchObject({ concentration: "faerie-fire", tempHp: 5, conditions: ["poisoned"], inspiration: true });
  expect(preparedSpells(end)).toEqual({ Bard: new Set(["faerie-fire"]) });
});
