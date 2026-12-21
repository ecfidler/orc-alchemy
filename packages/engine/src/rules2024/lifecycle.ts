// Entity lifecycle mutations, Hit Points helpers, and previewChange for the
// shared facade (ORC-538, docs/design/2014-engine.md § Entity lifecycle and
// tree mutations).

import { build, canChoose } from "../core/build.ts";
import { type OptionValue, optionsAt, type Path, removeOption, type StrictOption, type StrictSelection } from "../core/entity.ts";
import * as core from "../core/mutations.ts";
import { MutationError, type PreviewResult } from "../core/mutations.ts";
import type { Template } from "../core/template.ts";
import type { Built2024 } from "./built.ts";
import { averageHitPoints, MAX_CHARACTER_LEVEL } from "./class-frame.ts";
import { type Entity2024, type MutationOptions2024, templateFor } from "./evaluate.ts";

export { averageHitPoints, MAX_CHARACTER_LEVEL };

/** How Hit Points after level 1 of the first class are chosen. */
export type HitPointsMethod = "average" | "rolled";

const DEFAULT_OPTIONS: MutationOptions2024 = { rules: "2024" };

/** Creates a classless empty character with zero starting equipment. */
export function emptyCharacter(rules: "2014" | "2024"): Entity2024 {
  if (rules !== "2014" && rules !== "2024") {
    throw new Error(`Unsupported rules edition: ${String(rules)}`);
  }
  return { selections: [] };
}

/**
 * Adds a class to `entity` at level 1. The first class checks no multiclass
 * prerequisite and opens starting equipment; subsequent classes enforce
 * multiclass prerequisites and `MAX_CHARACTER_LEVEL`.
 */
export function addClass(entity: Entity2024, classKey: string, options: MutationOptions2024 = DEFAULT_OPTIONS): Entity2024 {
  const template = templateFor(options);
  const built = build<Built2024>(entity, template);
  if (built.totalLevel >= MAX_CHARACTER_LEVEL) {
    throw new MutationError(`Total character level cannot exceed ${MAX_CHARACTER_LEVEL}`);
  }
  const withClass = core.select(template, entity, ["class"], classKey);
  const withLevel1 = core.select(template, withClass, ["class", classKey, "levels"], "level-1");
  return core.cascadeCleanup(template, entity, withLevel1);
}

/**
 * Raises or lowers the level of `classKey` in one call. Raising enforces
 * `MAX_CHARACTER_LEVEL`; lowering allows an imported character above level 20
 * to drop levels without throwing, then runs cascade cleanup.
 */
export function setClassLevel(entity: Entity2024, classKey: string, level: number, options: MutationOptions2024 = DEFAULT_OPTIONS): Entity2024 {
  if (!Number.isInteger(level) || level < 1) {
    throw new MutationError(`Class level must be a positive integer, got ${level}`);
  }
  if (!optionsAt(entity, ["class"]).some((o) => o.key === classKey)) {
    throw new MutationError(`Class "${classKey}" is not chosen`);
  }

  const levelsPath: Path = ["class", classKey, "levels"];
  const currentLevels = optionsAt(entity, levelsPath);
  const current = currentLevels.length;
  if (level === current) return entity;

  const template = templateFor(options);
  let next = entity;

  if (level > current) {
    const built = build<Built2024>(entity, template);
    if (built.totalLevel + (level - current) > MAX_CHARACTER_LEVEL) {
      throw new MutationError(`Total character level cannot exceed ${MAX_CHARACTER_LEVEL}`);
    }
    for (let target = current + 1; target <= level; target += 1) {
      next = core.select(template, next, levelsPath, `level-${target}`);
    }
    return core.cascadeCleanup(template, entity, next);
  }

  for (let i = currentLevels.length - 1; i >= level; i -= 1) {
    next = removeOption(next, levelsPath, currentLevels[i].key);
  }
  return core.cascadeCleanup(template, entity, next);
}

function replaceClassOptionInPlace(selections: readonly StrictSelection[], fromIndex: number, replacement: StrictOption): StrictSelection[] {
  const classSelectionIndex = selections.findIndex((s) => s.key === "class");
  if (classSelectionIndex < 0) return [...selections];
  const classSelection = selections[classSelectionIndex];
  const updatedSelection: StrictSelection = classSelection.options
    ? { ...classSelection, options: classSelection.options.with(fromIndex, replacement) }
    : { ...classSelection, option: replacement };
  return selections.with(classSelectionIndex, updatedSelection);
}

/**
 * Replaces `fromClassKey` with `toClassKey` in place (preserving position,
 * level count, and `hitPointsMethod`), checking multiclass prerequisites when
 * other classes exist and leaving other classes' picks intact.
 */
export function replaceClass(entity: Entity2024, fromClassKey: string, toClassKey: string, options: MutationOptions2024 = DEFAULT_OPTIONS): Entity2024 {
  const chosenClasses = optionsAt(entity, ["class"]);
  const fromIndex = chosenClasses.findIndex((o) => o.key === fromClassKey);
  if (fromIndex < 0) {
    throw new MutationError(`Class "${fromClassKey}" is not chosen`);
  }
  if (fromClassKey === toClassKey) return entity;
  if (chosenClasses.some((o) => o.key === toClassKey)) {
    throw new MutationError(`Class "${toClassKey}" is already chosen`);
  }

  const template = templateFor(options);
  const classSelection = template.selections.find((s) => s.key === "class");
  const toOption = classSelection?.options.find((o) => o.key === toClassKey);
  if (!toOption) {
    throw new MutationError(`"${toClassKey}" is not an option of "Class"`);
  }

  const withoutFrom = removeOption(entity, ["class"], fromClassKey);
  const builtWithoutFrom = build<Built2024>(withoutFrom, template);
  if (!canChoose(toOption, builtWithoutFrom)) {
    const labels = toOption.prereqs.filter((p) => !p.canChoose(builtWithoutFrom)).map((p) => p.label);
    throw new MutationError(`"${toOption.name}" needs: ${labels.join(", ")}`);
  }

  const prevLevelCount = optionsAt(entity, ["class", fromClassKey, "levels"]).length;
  const targetLevel = Math.max(1, Math.min(MAX_CHARACTER_LEVEL, prevLevelCount));
  const levels: StrictOption[] = Array.from({ length: targetLevel }, (_, i) => ({ key: `level-${i + 1}` }));
  const replacement: StrictOption = { key: toClassKey, selections: [{ key: "levels", options: levels }] };

  const replaced: Entity2024 = {
    ...entity,
    selections: replaceClassOptionInPlace(entity.selections, fromIndex, replacement),
  };
  return core.cascadeCleanup(template, entity, replaced);
}

/** Removes `classKey` and all its levels, subclass, starting equipment, and nested choices. */
export function removeClass(entity: Entity2024, classKey: string, options: MutationOptions2024 = DEFAULT_OPTIONS): Entity2024 {
  if (!optionsAt(entity, ["class"]).some((o) => o.key === classKey)) {
    throw new MutationError(`Class "${classKey}" is not chosen`);
  }
  const template = templateFor(options);
  const removed = removeOption(entity, ["class"], classKey);
  return core.cascadeCleanup(template, entity, removed);
}

/**
 * Sets `values.hitPointsMethod`. Switching to `"average"` clears any manual
 * per-level HP roll values so fixed average HP applies cleanly.
 */
export function setHitPointsMethod(entity: Entity2024, method: HitPointsMethod): Entity2024 {
  if (method !== "average" && method !== "rolled") {
    throw new MutationError(`Unsupported hitPointsMethod: ${String(method)}`);
  }
  let next = core.setValue(entity, "hitPointsMethod", method);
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
export function setLevelHitPoints(entity: Entity2024, classKey: string, level: number, hitPoints: number | undefined): Entity2024 {
  if (!Number.isInteger(level) || level < 1) {
    throw new MutationError(`Class level must be a positive integer, got ${level}`);
  }
  if (hitPoints !== undefined && (!Number.isInteger(hitPoints) || hitPoints < 1)) {
    throw new MutationError(`Rolled Hit Points must be a positive integer, got ${hitPoints}`);
  }
  return core.setOptionValue(entity, ["class", classKey, "levels", `level-${level}`], hitPoints);
}

/** Discriminated union of candidate changes supported by `previewChange`. */
export type ChangeSpec =
  | { type: "select"; path: Path; optionKey: string; value?: OptionValue }
  | { type: "deselect"; path: Path; optionKey: string }
  | { type: "addClass"; classKey: string }
  | { type: "setClassLevel"; classKey: string; level: number }
  | { type: "replaceClass"; fromClassKey: string; toClassKey: string }
  | { type: "removeClass"; classKey: string };

function applyChange(template: Template<Built2024>, entity: Entity2024, change: ChangeSpec, options: MutationOptions2024): Entity2024 {
  switch (change.type) {
    case "select":
      return core.select(template, entity, change.path, change.optionKey, change.value);
    case "deselect":
      return core.deselect(template, entity, change.path, change.optionKey);
    case "addClass":
      return addClass(entity, change.classKey, options);
    case "setClassLevel":
      return setClassLevel(entity, change.classKey, change.level, options);
    case "replaceClass":
      return replaceClass(entity, change.fromClassKey, change.toClassKey, options);
    case "removeClass":
      return removeClass(entity, change.classKey, options);
  }
}

/** Previews a mutation in one pass, returning every pick it would remove and the resulting `nextEntity`. */
export function previewChange(entity: Entity2024, change: ChangeSpec, options: MutationOptions2024 = DEFAULT_OPTIONS): PreviewResult<Entity2024> {
  const template = templateFor(options);
  return core.previewChange(template, entity, (current) => applyChange(template, current, change, options));
}
