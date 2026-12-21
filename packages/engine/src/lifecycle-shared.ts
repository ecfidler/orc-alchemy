// Shared lifecycle types and pure tree helpers used by both 2014 and 2024
// engines without coupling `core/` to D&D rules concepts.

import { type OptionValue, optionsAt, type Path, type StrictEntity, type StrictOption, type StrictSelection } from "./core/entity.ts";
import * as core from "./core/mutations.ts";
import { MutationError } from "./core/mutations.ts";

/** How Hit Points after level 1 of the first class are chosen. */
export type HitPointsMethod = "average" | "rolled";

/** Discriminated union of candidate changes supported by `previewChange`. */
export type ChangeSpec =
  | { type: "select"; path: Path; optionKey: string; value?: OptionValue }
  | { type: "deselect"; path: Path; optionKey: string }
  | { type: "addClass"; classKey: string }
  | { type: "setClassLevel"; classKey: string; level: number }
  | { type: "replaceClass"; fromClassKey: string; toClassKey: string }
  | { type: "removeClass"; classKey: string };

/** Replaces the chosen class option at `fromIndex` in place while keeping order intact. */
export function replaceClassOptionInPlace(selections: readonly StrictSelection[], fromIndex: number, replacement: StrictOption): StrictSelection[] {
  const classSelectionIndex = selections.findIndex((s) => s.key === "class");
  if (classSelectionIndex < 0) return [...selections];
  const classSelection = selections[classSelectionIndex];
  const updated: StrictSelection = classSelection.options
    ? { ...classSelection, options: classSelection.options.with(fromIndex, replacement) }
    : { ...classSelection, option: replacement };
  return selections.with(classSelectionIndex, updated);
}

/**
 * Sets `values.hitPointsMethod` on any edition's character entity.
 * Switching to `"average"` clears manual per-level HP roll values.
 */
export function setHitPointsMethodShared<V extends { hitPointsMethod?: HitPointsMethod }>(entity: StrictEntity<V>, method: HitPointsMethod): StrictEntity<V> {
  if (method !== "average" && method !== "rolled") {
    throw new MutationError(`Unsupported hitPointsMethod: ${String(method)}`);
  }
  let next = core.setValue(entity, "hitPointsMethod", method as V["hitPointsMethod"]);
  if (method === "average") {
    for (const cls of optionsAt(next, ["class"])) {
      for (const lvl of optionsAt(next, ["class", cls.key, "levels"])) {
        if (lvl.value !== undefined) {
          next = core.setOptionValue(next, ["class", cls.key, "levels", lvl.key], undefined);
        }
      }
    }
  }
  return next;
}

/** Sets or clears the rolled Hit Points value for `classKey` at `level`. */
export function setLevelHitPointsShared<V>(entity: StrictEntity<V>, classKey: string, level: number, hitPoints: number | undefined): StrictEntity<V> {
  if (!Number.isInteger(level) || level < 1) {
    throw new MutationError(`Class level must be a positive integer, got ${level}`);
  }
  if (hitPoints !== undefined && (!Number.isInteger(hitPoints) || hitPoints < 1)) {
    throw new MutationError(`Rolled Hit Points must be a positive integer, got ${hitPoints}`);
  }
  return core.setOptionValue(entity, ["class", classKey, "levels", `level-${level}`], hitPoints);
}
