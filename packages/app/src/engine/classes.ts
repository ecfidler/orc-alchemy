// The hit points of the Class step (ORC-58, ORC-351, docs/design/character-builder.md "Hit points"): the hit points of
// each level of a class, the method of the class (Average or By level), its total, and the mutations of the Hit points
// section.
//
// The hit points of a level are a pick in the hit-points selection of the level: "average", or "roll" or "manual-entry"
// with a number. A level with no pick counts the average, but the builder shows it as a pick left. Level 1 of the first
// class has no selection: the engine counts the maximum of the die. The method of a class is not stored: it is Average
// when each level with a selection has "average", and else By level.
import type { BuilderOption, BuilderSelection } from "./builder.ts";
import { type Built2014, type Entity2014, type EvaluateOptions2014, engine2014 } from "./engine-2014.ts";

/** The hit-points option keys: how a level's hit points were set. */
export type HitPointsMethod = "average" | "roll" | "manual-entry";

/** The method of the hit points of a class: the average at each level, or a number for each level. */
export type ClassHitPointsMethod = "average" | "by-level";

/** The hit points stored at a hit-points selection's actualPath; null when none are. The value of the average can be absent. */
export function storedHitPoints(entity: Entity2014, actualPath: readonly string[]): { method: HitPointsMethod; value: number | null } | null {
  const [option] = engine2014().optionsAt(entity, actualPath);
  if (option === undefined) return null;
  return { method: option.key as HitPointsMethod, value: typeof option.value === "number" ? option.value : null };
}

/** The average for a hit die: half the die, plus 1. */
export const averageHitPoints = (die: number) => engine2014().averageHitPoints(die);

/** A roll of the hit die, from 1 to die. */
export const rollHitPoints = (die: number, random: () => number = Math.random) => 1 + Math.floor(random() * die);

/** True for the hit points of a class level. */
export const isHitPoints = ({ kind }: Pick<BuilderSelection, "kind">) => kind === "hit-points";

/** The hit points of each picked level of the class option, in the order of the levels. Level 1 of the first class has none. */
export function hitPointSelections(option: BuilderOption): BuilderSelection[] {
  return option.selections
    .filter((s) => s.sequential)
    .flatMap((levels) => levels.options.filter((o) => o.selected).flatMap((o) => o.selections.filter(isHitPoints)));
}

/** The hit points of one level of a class. */
export interface LevelHitPoints {
  level: number;
  /** The actualPath of the hit-points selection of the level; null for level 1 of the first class, which cannot change. */
  path: string[] | null;
  /** The hit points that the die gives at the level; null when the level has none yet. */
  value: number | null;
  /** How the value was set; null for the level 1 of the first class and for a level with no value. */
  stored: HitPointsMethod | null;
}

/** The Hit points section of a class block. */
export interface ClassHitPoints {
  classKey: string;
  die: number;
  /** The method, from the stored levels; null when no level can change (level 1 of the first class only). */
  method: ClassHitPointsMethod | null;
  levels: LevelHitPoints[];
  /** The levels with no value: the picks left. */
  left: number;
  /** The Constitution modifier, which each level adds. */
  constitution: number;
  /** The other bonus of each level of the class, such as the feat Tough or Draconic Resilience. */
  otherPerLevel: number;
  /** The hit points of the class: its levels, its bonuses of each level, and for the first class the bonuses that are not per level. */
  total: number;
}

/** The value that a stored option counts: the average of the die for "average", else its number. */
const countOf = (stored: { method: HitPointsMethod; value: number | null }, die: number) =>
  stored.method === "average" ? averageHitPoints(die) : stored.value;

/**
 * The Hit points section of each class option, in the order of the options; the first is the first class. The totals
 * add up to the hit point maximum of the engine: each level adds its value and the bonus of each level (the
 * Constitution modifier, and bonuses such as the feat Tough and Draconic Resilience). The rest of the maximum, a bonus
 * that is not per level, is in the total of the first class.
 */
export function classHitPoints(entity: Entity2014, built: Built2014, options: BuilderOption[]): ClassHitPoints[] {
  const constitution = built.abilityModifiers.con;
  const sections = options.map((option, index): ClassHitPoints => {
    const die = built.hitDice[option.key] ?? 0;
    const count = built.classLevels[option.key] ?? 0;
    const selections = new Map(hitPointSelections(option).map((s) => [s.actualPath[3], s]));
    const levels: LevelHitPoints[] = [];
    for (let level = 1; level <= count; level++) {
      if (index === 0 && level === 1) {
        levels.push({ level, path: null, value: die, stored: null });
        continue;
      }
      const selection = selections.get(`level-${level}`);
      if (selection === undefined) continue;
      const stored = storedHitPoints(entity, selection.actualPath);
      const value = stored && countOf(stored, die);
      levels.push({ level, path: selection.actualPath, value, stored: value === null ? null : stored!.method });
    }
    const changeable = levels.filter((l) => l.path !== null);
    const method: ClassHitPointsMethod | null = changeable.length === 0 ? null : changeable.every((l) => l.stored === "average") ? "average" : "by-level";
    const otherPerLevel = built.hpPerLevelBonuses.reduce((sum, { classKey, amount }) => sum + (classKey === "*" || classKey === option.key ? amount : 0), 0);
    const dice = built.hitPointsPerLevel.reduce((sum, { classKey, base }) => sum + (classKey === option.key ? base : 0), 0);
    return {
      classKey: option.key,
      die,
      method,
      levels,
      left: changeable.filter((l) => l.value === null).length,
      constitution,
      otherPerLevel,
      total: dice + count * (constitution + otherPerLevel),
    };
  });
  const rest = built.maxHitPoints - sections.reduce((sum, s) => sum + s.total, 0);
  if (sections.length > 0 && rest !== 0) sections[0] = { ...sections[0], total: sections[0].total + rest };
  return sections;
}

const signed = (n: number) => (n < 0 ? `−${-n}` : `+${n}`);

/**
 * The text of the hit die beside the total: "Hit die d10, and +1 from Constitution at each level", or with a bonus of
 * each level other than Constitution, "Hit die d10, +1 from Constitution and +2 from other bonuses at each level".
 */
export function hitDieText({ die, constitution, otherPerLevel }: ClassHitPoints): string {
  const con = `${signed(constitution)} from Constitution`;
  return otherPerLevel === 0
    ? `Hit die d${die}, and ${con} at each level`
    : `Hit die d${die}, ${con} and ${signed(otherPerLevel)} from other bonuses at each level`;
}

/** The entity with the hit points of the level at `path`, in the place of its old ones. */
export const writeHitPoints = (entity: Entity2014, path: readonly string[], method: HitPointsMethod, value: number): Entity2014 =>
  engine2014().setChosenOption(entity, path, { key: method, value });

/**
 * The entity with the method of the class. Average writes the average at each level that can change. By level writes
 * the average as a typed number at each level that has the average, so that the fields show it and the total stays;
 * a number that was rolled or typed stays. `kept` are the levels of the class from before a change to Average: By
 * level puts back the rolled or typed number of each level in it, and a level that is new since then gets the average.
 */
export function setHitPointsMethod(entity: Entity2014, hp: ClassHitPoints, method: ClassHitPointsMethod, kept: LevelHitPoints[] = []): Entity2014 {
  const average = averageHitPoints(hp.die);
  let next = entity;
  for (const { level, path, stored } of hp.levels) {
    if (path === null) continue;
    const before = kept.find((l) => l.level === level);
    if (method === "average") next = writeHitPoints(next, path, "average", average);
    else if (before?.value != null && (before.stored === "roll" || before.stored === "manual-entry"))
      next = writeHitPoints(next, path, before.stored, before.value);
    else if (stored === "average") next = writeHitPoints(next, path, "manual-entry", average);
  }
  return next;
}

/**
 * The levels that a later change back to By level puts back (`kept` of setHitPointsMethod), after a change of the
 * method from `from` to `to`: at a change from By level to Average, the levels of now, with their rolled or typed
 * numbers; else the levels kept before.
 */
export function keptLevels(
  kept: LevelHitPoints[] | undefined,
  hp: ClassHitPoints,
  from: ClassHitPointsMethod,
  to: ClassHitPointsMethod,
): LevelHitPoints[] | undefined {
  return from === "by-level" && to === "average" ? hp.levels : kept;
}

/** The entity with a number typed in for the level at `path`. */
export const typeHitPoints = (entity: Entity2014, path: readonly string[], value: number): Entity2014 => writeHitPoints(entity, path, "manual-entry", value);

/**
 * The entity with a roll of the die at each of the levels (a roll button, or Roll all with each level that can
 * change). `random` gives a number from 0 to 1, as Math.random does; a test gives its own.
 */
export function rollLevels(entity: Entity2014, hp: ClassHitPoints, levels: number[], random: () => number = Math.random): Entity2014 {
  let next = entity;
  for (const { level, path } of hp.levels)
    if (path !== null && levels.includes(level)) next = writeHitPoints(next, path, "roll", rollHitPoints(hp.die, random));
  return next;
}

/** The levels of the class that can change: each level but level 1 of the first class. Roll all rolls them. */
export const changeableLevels = (hp: ClassHitPoints) => hp.levels.filter((l) => l.path !== null).map((l) => l.level);

/** The entity with the average at each level of the class that has no hit points: for a class with the method Average, after a new class or a new level. */
export function withAverageHitPoints(entity: Entity2014, classKey: string, options: EvaluateOptions2014): Entity2014 {
  const { built, selections } = engine2014().evaluate(entity, options);
  const average = averageHitPoints(built.hitDice[classKey] ?? 0);
  return selections
    .filter((s) => isHitPoints(s) && s.actualPath[1] === classKey && s.selected.length === 0)
    .reduce((next, { actualPath }) => writeHitPoints(next, actualPath, "average", average), entity);
}
