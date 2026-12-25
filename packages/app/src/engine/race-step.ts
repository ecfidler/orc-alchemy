// The subrace rule of the Race step (ORC-348, docs/design/character-builder.md "The list and the panel"): a race with
// one subrace has no Subrace choice. The pick of the race also picks its subrace, the detail panel shows the subrace as
// a fact, and the block of the race has no Subrace row in Choices. A race with more than one subrace gets a Subrace
// row in Choices.

import type { BuilderOption, BuilderSelection } from "./builder.ts";
import { type Entity2014, type EvaluateOptions2014, engine2014 } from "./engine-2014.ts";

/** The key of the Subrace selection under a race option. */
export const SUBRACE_KEY = "subrace";

/** The subraces that a player can pick for the race. [] for a race with no subrace. */
export function subracesOf(race: string, options: EvaluateOptions2014): { key: string; name: string }[] {
  const { getRecord, listRecords } = engine2014();
  // A copy of a race has the subraces of the race too.
  const races = [race, getRecord("races", race, options)?.copyOf];
  return listRecords("subraces", options)
    .filter(({ record }) => races.includes(record.raceKey))
    .map(({ key, record }) => ({ key, name: record.name }));
}

/** The one subrace of a race, or null for a race with no subrace or with more than one. */
export function soleSubraceOf(race: string, options: EvaluateOptions2014): { key: string; name: string } | null {
  const subraces = subracesOf(race, options);
  return subraces.length === 1 ? subraces[0] : null;
}

/** True when the selection is the Subrace choice of a race: ["race", <race>, "subrace"]. */
export const isSubraceChoice = ({ actualPath }: { actualPath: string[] }) =>
  actualPath.length === 3 && actualPath[0] === "race" && actualPath[2] === SUBRACE_KEY;

/**
 * The entity after the pick of `race` at the path ["race"]: with the one subrace of the race picked too, when the race
 * has one subrace and the entity has no subrace for it. Another path, and a race with no subrace or with more than one,
 * give the entity as it is.
 */
export function withSoleSubrace(entity: Entity2014, path: readonly string[], race: string, options: EvaluateOptions2014): Entity2014 {
  if (path.length !== 1 || path[0] !== "race") return entity;
  const sole = soleSubraceOf(race, options);
  const subrace = ["race", race, SUBRACE_KEY];
  const { optionsAt, select } = engine2014();
  return sole === null || optionsAt(entity, subrace).length > 0 ? entity : select(entity, subrace, sole.key, options);
}

/**
 * True when the path (selection and option keys from the root) is the pick of the one subrace of a race:
 * ["race", "dwarf", "subrace", "hill-dwarf"]. The pick of the race picks it (withSoleSubrace), so the question before a
 * change does not name it as a pick that goes.
 */
export function isSoleSubracePick(path: readonly string[], options: EvaluateOptions2014): boolean {
  if (path.length !== 4 || path[0] !== "race" || path[2] !== SUBRACE_KEY) return false;
  return soleSubraceOf(path[1], options)?.key === path[3];
}

/**
 * True when the selection is the Subrace selection of a race with one subrace, and the character has it: the panel
 * shows the subrace as a fact, so Choices has no row for it. A Subrace selection with its one subrace not picked, as in
 * a character from before ORC-348, keeps its row, so that the player can pick it.
 */
export function isSubraceFact(selection: BuilderSelection): boolean {
  if (selection.key !== SUBRACE_KEY || selection.actualPath[0] !== "race") return false;
  return selection.options.length === 1 && selection.options[0].selected;
}

/** The name of the one subrace of a race option that the character has (isSubraceFact), or undefined (ORC-488). */
export const soleSubraceName = (option: BuilderOption): string | undefined => option.selections.find(isSubraceFact)?.options.find((o) => o.selected)?.name;

/**
 * The selections of the section Choices of the block of a picked option: the selections that the option opens on this
 * step. The Subrace selection of a race with one subrace (isSubraceFact) has no row: the selections that its subrace
 * opens on this step take its place.
 */
export function choiceSelections(option: BuilderOption): BuilderSelection[] {
  return option.selections.flatMap((selection) =>
    isSubraceFact(selection) ? selection.options.filter((o) => o.selected).flatMap((o) => o.selections) : [selection],
  );
}
