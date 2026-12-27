// 2014 mutation and class lifecycle wrappers around `core/mutations.ts`
// (ORC-539, docs/design/2014-engine.md § Entity lifecycle and tree mutations).

import { autofill as fillOpenSelections, seededRandom, shuffled } from "../core/autofill.ts";
import { availableSelections, build, canChoose } from "../core/build.ts";
import { chosenPaths, flattenOptions, type OptionValue, optionsAt, type Path, removeOption, type StrictEntity, type StrictOption } from "../core/entity.ts";
import * as core from "../core/mutations.ts";
import { MutationError, type PreviewResult } from "../core/mutations.ts";
import type { Template } from "../core/template.ts";
import { type ChangeSpec, replaceClassOptionInPlace } from "../lifecycle-shared.ts";
import { type Built2014, type Entity2014, type EntityValues2014, MAX_CHARACTER_LEVEL_2014 } from "./built.ts";
import { type MutationOptions2014, prepareBuild2014 } from "./evaluate.ts";
import { contentFor2014, DEFAULT_OPTIONS_2014, templateFor2014 } from "./options.ts";
import { moveStartingEquipment2014, valuesAfterMove2014 } from "./starting-equipment.ts";

export type ChangeSpec2014 = ChangeSpec;

type Change = (template: Template<Built2014>, buildEntity: StrictEntity<Built2014>) => StrictEntity<Built2014>;

/** The template and the entity to build, and `change` with the move of the fixed starting equipment after it. */
function buildContext(entity: Entity2014, options: MutationOptions2014) {
  const content = contentFor2014(options);
  const { buildEntity, template } = prepareBuild2014(entity, content, templateFor2014(options));
  const run = (change: Change, current: StrictEntity<Built2014> = buildEntity) => moveStartingEquipment2014(content, current, change(template, current));
  return { buildEntity, template, run };
}

function mergeSelections(entity: Entity2014, updated: StrictEntity<Built2014>): Entity2014 {
  const values = valuesAfterMove2014(entity, updated);
  return { ...entity, selections: updated.selections, ...(values ? { values } : {}) };
}

function mutate(entity: Entity2014, options: MutationOptions2014, change: Change): Entity2014 {
  const { buildEntity, run } = buildContext(entity, options);
  const next = run(change);
  return next === buildEntity ? entity : mergeSelections(entity, next);
}

/** Chooses `optionKey` in the selection at `path`. */
export function select2014(
  entity: Entity2014,
  path: Path,
  optionKey: string,
  options: MutationOptions2014 = DEFAULT_OPTIONS_2014,
  value?: OptionValue,
): Entity2014 {
  return mutate(entity, options, (template, current) => core.select(template, current, path, optionKey, value));
}

/** Removes `optionKey` and its nested choices from the selection at `path`. */
export function deselect2014(entity: Entity2014, path: Path, optionKey: string, options: MutationOptions2014 = DEFAULT_OPTIONS_2014): Entity2014 {
  return mutate(entity, options, (template, current) => core.deselect(template, current, path, optionKey));
}

/** Removes `optionKey` and its nested choices, also from a selection that needs a choice, which is then open. */
export function clearChoice2014(entity: Entity2014, path: Path, optionKey: string, options: MutationOptions2014 = DEFAULT_OPTIONS_2014): Entity2014 {
  return mutate(entity, options, (template, current) => core.clearChoice(template, current, path, optionKey));
}

/** A new character: no choices, thus no class and no starting equipment. */
export const emptyCharacter2014 = (): Entity2014 => ({ selections: [] });

interface AutofillOptions2014 extends MutationOptions2014 {
  /** A 32-bit integer. The same seed and the same entity give the same result. */
  seed: number;
}

export interface ReplaceClassOptions2014 extends MutationOptions2014 {
  /** The level of the new class. Without it, the class has the level of the old one. */
  level?: number;
}

/** The selections that a random character has a choice in, although the rules let each one stay empty. */
const RANDOM_CHARACTER_KEYS = ["race", "class", "background", "alignment"];

/** Chooses a random option in each selection of RANDOM_CHARACTER_KEYS that has none. */
function chooseOrigins(template: Template<Built2014>, entity: StrictEntity<Built2014>, random: () => number): StrictEntity<Built2014> {
  const keep = chosenPaths(flattenOptions(entity));
  return RANDOM_CHARACTER_KEYS.reduce((current, key) => {
    if (optionsAt(current, [key]).length > 0) return current;
    const built = build(current, template);
    const options = availableSelections(current, built, template).find((selection) => selection.key === key && selection.path.length === 1)?.options ?? [];
    const [option] = shuffled(options, random).filter((candidate) => canChoose(candidate, built));
    return option ? core.select(template, current, [key], option.key, undefined, keep) : current;
  }, entity);
}

/**
 * Completes the character at random: a race, a class, a background and an alignment when it has none, and then each open
 * selection. It stores the fixed starting equipment of a class and a background that it chooses. It never changes a
 * choice that the entity has.
 */
export function autofill2014(entity: Entity2014, options: AutofillOptions2014): Entity2014 {
  return mutate(entity, options, (template, current) =>
    fillOpenSelections(template, chooseOrigins(template, current, seededRandom(options.seed)), { seed: options.seed }),
  );
}

/** Sets or clears a free value on a 2014 character entity. */
export function setValue2014<K extends keyof EntityValues2014>(entity: Entity2014, key: K, value: EntityValues2014[K] | undefined): Entity2014 {
  return core.setValue(entity, key, value);
}

/** Sets or clears the value of the chosen option at `path`. */
export function setOptionValue2014(entity: Entity2014, path: Path, value: OptionValue | undefined): Entity2014 {
  return core.setOptionValue(entity, path, value);
}

function checkClassLevel(level: number): void {
  if (!Number.isInteger(level) || level < 1) throw new MutationError(`Class level must be a positive integer, got ${level}`);
}

function checkTotalLevel(total: number): void {
  if (total > MAX_CHARACTER_LEVEL_2014) throw new MutationError(`Total character level cannot exceed ${MAX_CHARACTER_LEVEL_2014}`);
}

function addClassWithTemplate(template: Template<Built2014>, buildEntity: StrictEntity<Built2014>, classKey: string): StrictEntity<Built2014> {
  checkTotalLevel(build<Built2014>(buildEntity, template).totalLevel + 1);
  const withClass = core.select(template, buildEntity, ["class"], classKey);
  const withLevel1 = core.select(template, withClass, ["class", classKey, "levels"], "level-1");
  return core.cascadeCleanup(template, core.cleanupStart(template, buildEntity), withLevel1);
}

/** Adds `classKey` at level 1, enforcing `MAX_CHARACTER_LEVEL_2014`. */
export function addClass2014(entity: Entity2014, classKey: string, options: MutationOptions2014 = DEFAULT_OPTIONS_2014): Entity2014 {
  return mutate(entity, options, (template, current) => addClassWithTemplate(template, current, classKey));
}

function setClassLevelWithTemplate(
  template: Template<Built2014>,
  buildEntity: StrictEntity<Built2014>,
  classKey: string,
  level: number,
): StrictEntity<Built2014> {
  checkClassLevel(level);
  if (!optionsAt(buildEntity, ["class"]).some((o) => o.key === classKey)) {
    throw new MutationError(`Class "${classKey}" is not chosen`);
  }

  const levelsPath: Path = ["class", classKey, "levels"];
  const currentLevels = optionsAt(buildEntity, levelsPath);
  const current = currentLevels.length;
  if (level === current) return buildEntity;

  let next = buildEntity;
  if (level > current) {
    checkTotalLevel(build<Built2014>(buildEntity, template).totalLevel + (level - current));
    for (let target = current + 1; target <= level; target += 1) {
      next = core.select(template, next, levelsPath, `level-${target}`);
    }
    return core.cascadeCleanup(template, core.cleanupStart(template, buildEntity), next);
  }

  for (let i = currentLevels.length - 1; i >= level; i -= 1) {
    next = removeOption(next, levelsPath, currentLevels[i].key);
  }
  return core.cascadeCleanup(template, core.cleanupStart(template, buildEntity), next);
}

/** Raises or lowers the level of `classKey` in one call. */
export function setClassLevel2014(entity: Entity2014, classKey: string, level: number, options: MutationOptions2014 = DEFAULT_OPTIONS_2014): Entity2014 {
  return mutate(entity, options, (template, current) => setClassLevelWithTemplate(template, current, classKey, level));
}

function replaceClassWithTemplate(
  template: Template<Built2014>,
  buildEntity: StrictEntity<Built2014>,
  fromClassKey: string,
  toClassKey: string,
  level?: number,
): StrictEntity<Built2014> {
  if (level !== undefined) checkClassLevel(level);
  const chosenClasses = optionsAt(buildEntity, ["class"]);
  const fromIndex = chosenClasses.findIndex((o) => o.key === fromClassKey);
  if (fromIndex < 0) throw new MutationError(`Class "${fromClassKey}" is not chosen`);
  if (fromClassKey === toClassKey) return buildEntity;
  if (chosenClasses.some((o) => o.key === toClassKey)) {
    throw new MutationError(`Class "${toClassKey}" is already chosen`);
  }

  const toOption = template.selections.find((s) => s.key === "class")?.options.find((o) => o.key === toClassKey);
  if (!toOption) throw new MutationError(`"${toClassKey}" is not an option of "Class"`);

  const withoutFrom = removeOption(buildEntity, ["class"], fromClassKey);
  const builtWithoutFrom = build<Built2014>(withoutFrom, template);
  if (!canChoose(toOption, builtWithoutFrom)) {
    const labels = toOption.prereqs.filter((p) => !p.canChoose(builtWithoutFrom)).map((p) => p.label);
    throw new MutationError(`"${toOption.name}" needs: ${labels.join(", ")}`);
  }

  const prevLevelCount = optionsAt(buildEntity, ["class", fromClassKey, "levels"]).length;
  // A character of an import can be over the maximum. Only a level above that of the old class is refused.
  if (level !== undefined && level > prevLevelCount) checkTotalLevel(build<Built2014>(buildEntity, template).totalLevel + (level - prevLevelCount));
  const targetLevel = level ?? Math.max(1, Math.min(MAX_CHARACTER_LEVEL_2014, prevLevelCount));
  const levels: StrictOption[] = Array.from({ length: targetLevel }, (_, i) => ({ key: `level-${i + 1}` }));
  const replacement: StrictOption = { key: toClassKey, selections: [{ key: "levels", options: levels }] };

  const replaced: StrictEntity<Built2014> = {
    ...buildEntity,
    selections: replaceClassOptionInPlace(buildEntity.selections, fromIndex, replacement),
  };
  return core.cascadeCleanup(template, core.cleanupStart(template, buildEntity), replaced);
}

/** Replaces `fromClassKey` with `toClassKey` in place. It keeps the level count, or gives the class `options.level`. The other classes stay. */
export function replaceClass2014(
  entity: Entity2014,
  fromClassKey: string,
  toClassKey: string,
  options: ReplaceClassOptions2014 = DEFAULT_OPTIONS_2014,
): Entity2014 {
  return mutate(entity, options, (template, current) => replaceClassWithTemplate(template, current, fromClassKey, toClassKey, options.level));
}

function removeClassWithTemplate(template: Template<Built2014>, buildEntity: StrictEntity<Built2014>, classKey: string): StrictEntity<Built2014> {
  if (!optionsAt(buildEntity, ["class"]).some((o) => o.key === classKey)) {
    throw new MutationError(`Class "${classKey}" is not chosen`);
  }
  const removed = removeOption(buildEntity, ["class"], classKey);
  return core.cascadeCleanup(template, core.cleanupStart(template, buildEntity), removed);
}

/** Removes `classKey` and all its nested selections from `entity`. */
export function removeClass2014(entity: Entity2014, classKey: string, options: MutationOptions2014 = DEFAULT_OPTIONS_2014): Entity2014 {
  return mutate(entity, options, (template, current) => removeClassWithTemplate(template, current, classKey));
}

function applyChangeWithTemplate(template: Template<Built2014>, buildEntity: StrictEntity<Built2014>, change: ChangeSpec): StrictEntity<Built2014> {
  switch (change.type) {
    case "select":
      return core.select(template, buildEntity, change.path, change.optionKey, change.value);
    case "deselect":
      return core.deselect(template, buildEntity, change.path, change.optionKey);
    case "addClass":
      return addClassWithTemplate(template, buildEntity, change.classKey);
    case "setClassLevel":
      return setClassLevelWithTemplate(template, buildEntity, change.classKey, change.level);
    case "replaceClass":
      return replaceClassWithTemplate(template, buildEntity, change.fromClassKey, change.toClassKey);
    case "removeClass":
      return removeClassWithTemplate(template, buildEntity, change.classKey);
  }
}

/** Previews a 2014 mutation in one pass, resolving `templateFor2014` once. */
export function previewChange2014(entity: Entity2014, change: ChangeSpec, options: MutationOptions2014 = DEFAULT_OPTIONS_2014): PreviewResult<Entity2014> {
  const { buildEntity, template, run } = buildContext(entity, options);
  const result = core.previewChange(template, buildEntity, (current) => run((_, before) => applyChangeWithTemplate(template, before, change), current));
  return {
    removedPicks: result.removedPicks,
    nextEntity: mergeSelections(entity, result.nextEntity),
  };
}
