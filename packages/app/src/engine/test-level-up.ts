// The setup of the Level up tests (ORC-596): a character with a class and picks, and the states that the popup compares.
import { expect } from "vitest";
import { STANDARD_SCORES, setBaseScores } from "./abilities.ts";
import { optionsOf, type PlayedEntity } from "./character-2014.ts";
import { type HitPointsMethod, writeHitPoints } from "./classes.ts";
import type { Content } from "./engine.ts";
import { type Entity2014, engine2014 } from "./engine-2014.ts";
import {
  type LevelUpChoice,
  type LevelUpState,
  levelUpChoices,
  levelUpHitPoints,
  levelUpPages,
  levelUpState,
  type Replacement,
  startLevelUp,
} from "./level-up.ts";

export const SRD: Content = { homebrew: undefined };

/** An entity, which then has full hit points and nothing spent, or an entity with its play state. */
type Start = Entity2014 | PlayedEntity;

export const played = (start: Start): PlayedEntity => ("entity" in start ? start : { entity: start, play: engine2014().NEW_PLAY });

/** The state of a character (levelUpState). */
export const stateOf = (start: Start, content: Content = SRD): LevelUpState => levelUpState(played(start), content);

/** Picks: the path of a selection, with slashes, and the keys of its options. */
export type Picks = Record<string, string[]>;

export function pick(entity: Entity2014, picks: Picks, content: Content = SRD): Entity2014 {
  const { select } = engine2014();
  return Object.entries(picks).reduce((next, [path, keys]) => keys.reduce((now, key) => select(now, path.split("/"), key, optionsOf(content)), next), entity);
}

/** The character with the class at the level, with no hit points on the new levels. */
export function withClassAt(entity: Entity2014, classKey: string, level: number, content: Content = SRD): Entity2014 {
  const { addClass, optionsAt, setClassLevel } = engine2014();
  const has = optionsAt(entity, ["class"]).some(({ key }) => key === classKey);
  return setClassLevel(has ? entity : addClass(entity, classKey, optionsOf(content)), classKey, level, optionsOf(content));
}

/** A character with the class at the level, the standard scores, no hit points after level 1, and the picks. */
export const character = (classKey: string, level: number, picks: Picks = {}, content: Content = SRD): Entity2014 =>
  pick(withClassAt(setBaseScores(engine2014().emptyCharacter(), "standard-scores", STANDARD_SCORES), classKey, level, content), picks, content);

/** The entity with the hit points of a level of a class, as the builder stores them. */
export const withHitPoints = (entity: Entity2014, classKey: string, level: number, method: HitPointsMethod, value: number): Entity2014 =>
  writeHitPoints(entity, ["class", classKey, "levels", `level-${level}`, "hit-points"], method, value);

/** The popup of a level up of the class: the draft at its start, and what the module gives for a draft. */
export function levelUp(character: Start, classKey: string, content: Content = SRD) {
  const before = stateOf(character, content);
  const start = startLevelUp(before, classKey);
  const show = (draft: Entity2014 = start, replacements: Replacement[] = []) => {
    const after = stateOf({ entity: draft, play: before.play }, content);
    const choices = levelUpChoices(before.steps, after.steps, replacements);
    const hitPoints = levelUpHitPoints(before, after, classKey);
    const pages = levelUpPages(choices, hitPoints, []);
    return { after, choices, hitPoints, pages, marks: Object.fromEntries(pages.map(({ name, left }) => [name, left])) };
  };
  return { before, start, show };
}

/** The choice whose picks are at the path, with slashes; it fails the test when there is none. */
export function choice(choices: LevelUpChoice[], path: string): LevelUpChoice {
  const paths = choices.map(({ selection }) => selection.actualPath.join("/"));
  const found = choices[paths.indexOf(path)];
  expect(found, `${path} in ${paths.join(", ")}`).toBeDefined();
  return found;
}
