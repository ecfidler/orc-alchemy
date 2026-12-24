// The picks that cannot stay in their selection after a change (ORC-354), and the reading of the picks and the
// selections that it shares with removed-picks.ts. This module reads no item data. The store of the characters loads it
// through custom.ts, and removed-picks.ts, which asks about the items too, does not load with the store.

import { type BuilderSelection, type BuilderStep, builderSteps, type StepName, templateShape, treeNodes } from "./builder.ts";
import type { Content, Engine, StrictEntity } from "./engine.ts";
import { keyOf, optionsOf, rootOf, type StrictNode, selectionsOf } from "./strict.ts";

/** What a plan of a change reads: the engine, the character, and the content that it builds against. */
export interface ChangeInput {
  engine: Engine;
  entity: StrictEntity;
  content: Content;
}

export const pathKey = (path: string[]) => path.join("/");

/** The path of each option of the entity, at any depth, as selection and option keys from the root. A pick comes before the picks under it. */
export function picksOf(entity: StrictEntity): string[][] {
  const walk = (node: StrictNode, at: string[]): string[][] =>
    selectionsOf(node).flatMap((selection) =>
      optionsOf(selection).flatMap((option) => {
        const path = [...at, keyOf(selection), keyOf(option)];
        return [path, ...walk(option, path)];
      }),
    );
  return walk(rootOf(entity), []);
}

/** The builder steps of the entity. */
export const stepsOf = ({ engine, entity, content }: ChangeInput): BuilderStep[] =>
  builderSteps(engine.evaluate(entity, content).selections, templateShape(content));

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

/** The selections of the steps of the entity by the text of their actualPath. */
export const selectionsByPath = (input: ChangeInput): Map<string, BuilderSelection> => byPath(stepsOf(input));

/** A top-level inventory list, such as Equipment: its items are not picks of an option. */
export const isInventory = (node: BuilderSelection) => node.actualPath.length === 1 && node.tags.includes("equipment");

/**
 * The picks that cannot stay in their selection after a change (ORC-354). `was` and `now` are the selections before and
 * after the change (selectionsByPath), and `after` is the entity after it.
 *
 * * A selection that has more picks than its max after the change loses its last picks, as many as the change adds.
 * * A selection that the change closes loses each of its picks, also when it had more picks than its max before. The
 *   change closes a selection when the selection is not in the steps after it, or when its max goes from more than 0
 *   to 0, as the top-level ["feats"] selection, which stays in the steps with a max of 0. Such a selection keeps its
 *   picks in the entity when its path is not under the old option, such as the languages of a High Elf at
 *   ["languages"].
 *
 * The items of an inventory list do not count.
 */
export function picksOverMax(was: Map<string, BuilderSelection>, now: Map<string, BuilderSelection>, after: StrictEntity): string[][] {
  const left = new Set(picksOf(after).map(pathKey));
  const over = (count: number, max: number | null) => (max === null ? 0 : Math.max(0, count - max));
  const result: string[][] = [];
  for (const path of new Set([...was.keys(), ...now.keys()])) {
    const before = was.get(path);
    const next = now.get(path);
    // The path is a key of one of the two maps.
    const node = (next ?? before)!;
    if (isInventory(node)) continue;
    const closed = next === undefined || (next.max === 0 && (before?.max ?? 0) > 0);
    const picks = next?.selected ?? node.selected.filter((key) => left.has(pathKey([...node.actualPath, key])));
    const extra = closed ? picks.length : over(picks.length, next.max) - (before === undefined ? 0 : over(before.selected.length, before.max));
    if (extra > 0) result.push(...picks.slice(-extra).map((key) => [...node.actualPath, key]));
  }
  return result;
}
