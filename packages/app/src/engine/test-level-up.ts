// The setup of the Level up tests (ORC-596): a character with a class and picks, and the states that the popup compares.
import { expect } from "vitest";
import { builderSteps, templateShape } from "./builder.ts";
import { type Built2014, type Content, engine, type StrictEntity } from "./engine.ts";
import { type LevelUpChoice, type LevelUpState, levelUpChoices, levelUpHitPoints, levelUpPages, type Replacement, startLevelUp } from "./level-up.ts";
import { addFirstClass, newCharacter } from "./new-character.ts";

export const SRD: Content = { homebrew: undefined };

/** The state of an entity: one evaluate. */
export function stateOf(entity: StrictEntity, content: Content = SRD): LevelUpState {
  const { built, selections } = engine().evaluate(entity, content);
  return { entity, built: built as Built2014, steps: builderSteps(selections, templateShape(content)) };
}

/** Picks: the path of a selection, with slashes, and the keys of its options. */
export type Picks = Record<string, string[]>;

export function pick(entity: StrictEntity, picks: Picks, content: Content = SRD): StrictEntity {
  const e = engine();
  let next = entity;
  for (const [path, keys] of Object.entries(picks))
    for (const key of keys) {
      // The points of an improvement have their own call.
      const write = path.endsWith("/asi") ? e.increaseAbility : e.select;
      next = write(next, path.split("/"), key, content) as StrictEntity;
    }
  return next;
}

/** A character with the class at the level, with no hit points after level 1, and with the picks. */
export function character(classKey: string, level: number, picks: Picks = {}, content: Content = SRD): StrictEntity {
  const e = engine();
  let entity = addFirstClass(e, newCharacter(e), classKey, content);
  for (let n = 1; n < level; n++) entity = e.addLevel(entity, classKey, content) as StrictEntity;
  return pick(entity, picks, content);
}

/** The popup of a level up of the class: the draft at its start, and what the module gives for a draft. */
export function levelUp(entity: StrictEntity, classKey: string, content: Content = SRD) {
  const before = stateOf(entity, content);
  const start = startLevelUp(engine(), before, classKey, content);
  const show = (draft: StrictEntity = start, replacements: Replacement[] = []) => {
    const after = stateOf(draft, content);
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
