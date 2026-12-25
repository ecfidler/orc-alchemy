// A mutation takes only the picks that it made invalid (docs/design/2014-engine.md § Cascade-safe mutations and
// previewChange), also for a character whose packs are off. packages/engine/src/core/cleanup.test.ts has each rule.
import { describe, expect, test } from "vitest";
import { importCharacter } from "../orcbrew/import-character.ts";
import { readStrict } from "../orcbrew/testing.ts";
import {
  addClass2014,
  deselect2014,
  type Entity2014,
  emptyCharacter2014,
  MutationError,
  removeClass2014,
  removedPicks,
  replaceClass2014,
  select2014,
  setAbilityScores,
  setChosenOption,
  setClassLevel2014,
} from "./index.ts";

const CANTRIPS = ["class", "warlock", "warlock-cantrips-known"];
/** The Warlock 10 of the fixture, with no pack: the engine does not know friends, sleep, dominate-person, crown-of-madness and faerie-fire. */
const warlock = () => importCharacter(readStrict("characters", "warlock-10-drow")).entity;
const lost = (before: Entity2014, after: Entity2014) => removedPicks(before, after).map((path) => path.join("/"));
const picks = (...pairs: [path: string[], key: string][]) => pairs.reduce((entity, [path, key]) => select2014(entity, path, key), emptyCharacter2014());
/** The character with more languages than a mutation allows. */
const withLanguages = (entity: Entity2014, keys: string[]) => keys.reduce((next, key) => setChosenOption(next, ["languages"], { key }, true), entity);

describe("a character whose pack is off", () => {
  test("keeps its spells when it picks another alignment, and removes one spell", () => {
    const entity = warlock();
    expect(lost(entity, select2014(entity, ["alignment"], "lawful-good"))).toEqual(["alignment/chaotic-neutral"]);
    expect(lost(entity, deselect2014(entity, [...CANTRIPS], "prestidigitation"))).toEqual([`${CANTRIPS.join("/")}/prestidigitation`]);
  });

  test("keeps its spells when a class level or a class changes", () => {
    const entity = warlock();
    const raised = setClassLevel2014(entity, "warlock", 11);
    expect(lost(entity, raised)).toEqual([]);
    // Level 11 gives one spell more, so nothing is over the maximum at level 10.
    expect(lost(raised, setClassLevel2014(raised, "warlock", 10))).toEqual(["class/warlock/levels/level-11"]);
    // Level 9 has one cantrip less: the last one goes.
    const lowered = ["warlock-cantrips-known/eldritch-blast", "levels/level-10", "levels/level-10/hit-points/average"];
    expect(lost(entity, setClassLevel2014(entity, "warlock", 9))).toEqual(lowered.map((path) => `class/warlock/${path}`));
  });

  test("keeps the languages and the class of a race and a class that no content has", () => {
    const entity: Entity2014 = {
      selections: [
        { key: "race", option: { key: "lost-race" } },
        { key: "class", options: [{ key: "lost-class", selections: [{ key: "levels", options: [{ key: "level-1" }] }] }] },
        { key: "languages", options: [{ key: "elvish" }, { key: "lost-tongue" }] },
      ],
    };
    expect(lost(entity, select2014(entity, ["alignment"], "lawful-good"))).toEqual([]);
    expect(lost(entity, select2014(entity, ["background"], "acolyte"))).toEqual([]);
    expect(lost(entity, setClassLevel2014(addClass2014(entity, "fighter"), "fighter", 2))).toEqual([]);
  });
});

describe("a character with too many picks", () => {
  test("keeps them when the change does not touch their pool", () => {
    const entity = withLanguages(picks([["race"], "human"], [["alignment"], "lawful-good"]), ["dwarvish", "elvish", "orc"]);
    expect(lost(entity, select2014(entity, ["alignment"], "chaotic-good"))).toEqual(["alignment/lawful-good"]);
    expect(lost(entity, addClass2014(entity, "wizard"))).toEqual([]);
  });

  test("loses only as many as the change adds", () => {
    // The Human gives 1 language and the Acolyte 2: one of the 4 is over the maximum.
    const entity = withLanguages(picks([["race"], "human"], [["background"], "acolyte"]), ["dwarvish", "elvish", "orc", "giant"]);
    const changed = select2014(entity, ["race"], "dragonborn");
    expect(lost(entity, changed)).toEqual(["race/human", "languages/giant"]);
  });

  test("loses the picks of a class that it removes or replaces", () => {
    const rogue = select2014(addClass2014(emptyCharacter2014(), "rogue"), ["class", "rogue", "skill-proficiency"], "stealth");
    const two = select2014(rogue, ["class", "rogue", "expertise"], "two-skills");
    const entity = select2014(two, ["skill-expertise"], "stealth");
    expect(lost(entity, removeClass2014(entity, "rogue"))).toContain("skill-expertise/stealth");
    expect(lost(entity, replaceClass2014(entity, "rogue", "fighter"))).toContain("skill-expertise/stealth");
  });
});

test("a replaced class has the level that the caller gives", () => {
  const entity = setClassLevel2014(addClass2014(emptyCharacter2014(), "rogue"), "rogue", 3);
  const levels = (next: Entity2014) => next.selections.find(({ key }) => key === "class")?.options?.[0].selections?.[0].options?.length;
  expect(levels(replaceClass2014(entity, "rogue", "fighter"))).toBe(3);
  expect(levels(replaceClass2014(entity, "rogue", "fighter", { rules: "2014", level: 1 }))).toBe(1);
});

test("a replaced class refuses a level that is not from 1, or that puts the character over 20", () => {
  const rogue = setClassLevel2014(addClass2014(emptyCharacter2014(), "rogue"), "rogue", 3);
  const replace = (entity: Entity2014, level: number) => () => replaceClass2014(entity, "rogue", "fighter", { rules: "2014", level });
  for (const level of [0, -1, 1.5, Number.NaN]) expect(replace(rogue, level)).toThrow("Class level must be a positive integer");
  expect(replace(rogue, 21)).toThrow(MutationError);
  expect(replace(rogue, 20)).not.toThrow();
  const two = setClassLevel2014(addClass2014(setAbilityScores(rogue, { str: 13, dex: 13, con: 13, int: 13, wis: 13, cha: 13 }), "wizard"), "wizard", 17);
  expect(replace(two, 4)).toThrow("Total character level cannot exceed 20");
  expect(replace(two, 3)).not.toThrow();
});
