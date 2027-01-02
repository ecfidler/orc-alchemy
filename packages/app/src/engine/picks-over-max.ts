// The reading of the picks and the selections of a character, for the plans of a change (removed-picks.ts and the level-up).

import { type BuilderSelection, type BuilderStep, builderSteps, type StepName, treeNodes } from "./builder.ts";
import { evaluationOf } from "./character-2014.ts";
import type { Content, Entity2014, StoredPlay } from "./engine-2014.ts";

/** What a plan of a change reads: the character, and the content that it builds against. */
export interface ChangeInput {
  entity: Entity2014;
  play?: StoredPlay;
  content: Content;
}

export const pathKey = (path: readonly string[]) => path.join("/");

/** The builder steps of the entity. */
export const stepsOf = ({ entity, content }: ChangeInput): BuilderStep[] => builderSteps(evaluationOf(entity, content).selections);

/**
 * Each selection of the steps, and the selections under its options, with the step that shows it. A selection that
 * moved to a step is in the selections of that step.
 */
export function homes(steps: BuilderStep[]): Map<BuilderSelection, StepName> {
  const home = new Map<BuilderSelection, StepName>();
  const seen = new Set<BuilderSelection>();
  for (const step of steps) for (const node of treeNodes(step.selections, { seen })) home.set(node, step.name);
  return home;
}

/** The selections of the steps by the text of their actualPath. */
export function byPath(steps: BuilderStep[]): Map<string, BuilderSelection> {
  return new Map([...homes(steps).keys()].map((node) => [node.actualPath.join("/"), node]));
}

/** True when the option at the path has picks of its own on a step, such as the rituals of Book of Ancient Secrets (ORC-594). */
export function holdsPicks(steps: BuilderStep[], option: readonly string[]): boolean {
  const under = `${pathKey(option)}/`;
  return [...byPath(steps)].some(([path, { selected }]) => path.startsWith(under) && selected.length > 0);
}

/** The selections of the steps of the entity by the text of their actualPath. */
export const selectionsByPath = (input: ChangeInput): Map<string, BuilderSelection> => byPath(stepsOf(input));
