// The rules of a class block that are not its Choices or its hit points (ORC-351, docs/design/character-builder.md
// "The class block" and "A second class"): the level of a class and of the character, a higher level of a class and
// the highest levels, the left mark of a closed block, the class that the character cannot take as a second class and
// what it needs, the character level at which no class can be added, and the class that Level up raises.

import type { BuilderOption, BuilderSelection, BuilderStep } from "./builder.ts";
import { choiceLevels, IMPROVEMENT_KEY } from "./class-choices.ts";
import { type ClassHitPointsMethod, hitPointSelections, withAverageHitPoints } from "./classes.ts";
import { type Entity2014, type EvaluateOptions2014, engine2014, type PrereqFailure } from "./engine-2014.ts";
import { type OtherStepLine, otherStepLines, stepMark } from "./other-steps.ts";
import { listText } from "./selection-control.ts";

/** The highest character level: the sum of the levels of the classes. */
export const MAX_CHARACTER_LEVEL = 20;

/** The highest level of a class. */
export const MAX_CLASS_LEVEL = 20;

/** The text of the status toast for a class level that is not from 1 to MAX_CLASS_LEVEL. */
const CLASS_LEVEL_TEXT = `A class level is from 1 to ${MAX_CLASS_LEVEL}.`;

/** The text of the status toast for a level that makes the character level more than MAX_CHARACTER_LEVEL. */
const CHARACTER_LEVEL_TEXT = `A character has ${MAX_CHARACTER_LEVEL} levels at most.`;

/** True when the character can have one more class: its level is below MAX_CHARACTER_LEVEL. "Add a class" is disabled else. */
export const canAddClass = (characterLevel: number) => characterLevel < MAX_CHARACTER_LEVEL;

/** The class selection of the builder steps of a character. */
export const classSelection = (steps: BuilderStep[]) => steps.find(({ name }) => name === "Class")?.selections.find(({ key }) => key === "class");

/**
 * The class options of the character, in the order of its picks and not of the options: the first pick is the first
 * class. A class of a pack that is not loaded has no option, so it is not in the list.
 */
export function characterClasses(steps: BuilderStep[]): BuilderOption[] {
  const selection = classSelection(steps);
  return (selection?.selected ?? []).flatMap((key) => selection!.options.find((option) => option.key === key) ?? []);
}

/** The level of a class option: the picks of its levels selection. */
export const classLevel = (option: BuilderOption) => option.selections.find((s) => s.key === "levels")?.selected.length ?? 1;

/** The character level: the sum of the levels of the picked class options. */
export const characterLevel = (options: BuilderOption[]) => options.reduce((sum, option) => sum + classLevel(option), 0);

/**
 * Why the class `classKey` of the picked class options cannot have the level, as the text of the status toast; null
 * when it can. A class level is from 1 to 20, and a higher level cannot make the character level more than 20. The
 * engine checks only the level of the one class. A lower level is always possible, also for an imported character
 * with more than 20 levels.
 */
export function levelRefusal(options: BuilderOption[], classKey: string, level: number): string | null {
  if (!Number.isInteger(level) || level < 1 || level > MAX_CLASS_LEVEL) return CLASS_LEVEL_TEXT;
  const option = options.find((o) => o.key === classKey);
  const now = option === undefined ? 0 : classLevel(option);
  if (level > now && characterLevel(options) - now + level > MAX_CHARACTER_LEVEL) return CHARACTER_LEVEL_TEXT;
  return null;
}

/** The class that the Level up popup opens with on the sheet: the one with the highest level, or the first of equals; null with none. */
export function defaultClass(classes: { key: string; level: number }[]): string | null {
  // A class of a pack that is not loaded has the level 0: the app cannot raise it.
  const [highest] = classes.filter(({ level }) => level > 0).sort((a, b) => b.level - a.level);
  return highest?.key ?? null;
}

/**
 * Why the character cannot get a level, as the tooltip of the disabled Level up button; null when it can. `classKey` is
 * the class that would get the level, null with none (defaultClass).
 */
export function levelUpRefusal(totalLevel: number, classKey: string | null): string | null {
  if (totalLevel >= MAX_CHARACTER_LEVEL) return `You cannot level up: level ${MAX_CHARACTER_LEVEL} is the highest level.`;
  return classKey === null ? "You cannot level up: choose a class in the character builder first." : null;
}

/**
 * The entity with the class raised to level `to`. With the method Average, the new levels get the average; By level
 * leaves them with no hit points. The caller checks the level with levelRefusal first.
 */
export function raiseLevel(entity: Entity2014, classKey: string, to: number, method: ClassHitPointsMethod, options: EvaluateOptions2014): Entity2014 {
  const next = engine2014().setClassLevel(entity, classKey, to, options);
  return method === "average" ? withAverageHitPoints(next, classKey, options) : next;
}

/**
 * The entity with one more class at level 1. The first class gives its starting equipment. A class after it gets the
 * average hit points: Average is the method of a new class.
 */
export function addAClass(entity: Entity2014, classKey: string, options: EvaluateOptions2014): Entity2014 {
  return withAverageHitPoints(engine2014().addClass(entity, classKey, options), classKey, options);
}

/** The entity with the class `from` replaced by the class `to` at level 1, in its place, with the average hit points as addAClass gives them. */
export function replaceClass(entity: Entity2014, from: string, to: string, options: EvaluateOptions2014): Entity2014 {
  const { replaceClass, setClassLevel } = engine2014();
  return withAverageHitPoints(setClassLevel(replaceClass(entity, from, to, options), to, 1, options), to, options);
}

/**
 * The left mark of a class block, for its header when it is closed: the picks left in its Choices and its hit points
 * (a level with no hit points), or else the picks to remove as a negative number, or 0 (LeftMark).
 */
export function blockMark(option: BuilderOption): number {
  const rows = choiceLevels(option).flatMap(({ rows }) => rows.map((row) => row.selection));
  return stepMark([...rows, ...hitPointSelections(option)]);
}

/**
 * The lines of the other-steps list of the class `optionKey` of the class selection: the kinds that the class gives
 * on another step, such as Skills, Expertise, Tools, Spells and Starting equipment. The points or the feat of an "Ability
 * Score Improvement or Feat" row are not lines: the row has its own line to that step.
 */
export function classStepLines(selection: BuilderSelection, steps: BuilderStep[], optionKey: string): OtherStepLine[] {
  return otherStepLines(selection, steps, optionKey, (node) => node.actualPath.includes(IMPROVEMENT_KEY));
}

const ABILITY_SHORT: [RegExp, string][] = [
  [/\b(strength|str)\b/gi, "Str"],
  [/\b(dexterity|dex)\b/gi, "Dex"],
  [/\b(constitution|con)\b/gi, "Con"],
  [/\b(intelligence|int)\b/gi, "Int"],
  [/\b(wisdom|wis)\b/gi, "Wis"],
  [/\b(charisma|cha)\b/gi, "Cha"],
];

/** A text with the short names of the abilities and with no "or higher": "Wisdom 13 or higher" is "Wis 13". */
function short(text: string): string {
  let result = text.replace(/ or higher/gi, "");
  for (const [name, abbreviation] of ABILITY_SHORT) result = result.replace(name, abbreviation);
  return result;
}

/**
 * What a class needs, in short (abilities with their short names, with no "or higher"). `needs` has what the class
 * asks for: "Wis 13 and Dex 13", "Cha 13". `others` has each other reason, such as "Fighter needs Str 13 or Dex 13" for a
 * class that the character has.
 */
export interface ClassNeeds {
  needs: string[];
  others: string[];
}

/** The ClassNeeds of the prerequisites that the character does not meet. */
export function classNeeds(unmet: readonly PrereqFailure[]): ClassNeeds {
  const isNeed = ({ code, classes }: PrereqFailure) => code === "ability-minimum" && classes === undefined;
  return {
    needs: unmet.filter(isNeed).map(({ label }) => short(label)),
    others: unmet.filter((failure) => !isNeed(failure)).map(({ label }) => short(label.trim().replace(/\.+$/, ""))),
  };
}

/** The small text of a class card that the character cannot take: "Needs Str 13 and Dex 13", then each other reason. */
export const needsText = ({ needs, others }: ClassNeeds) => [...(needs.length > 0 ? [`Needs ${listText(needs)}`] : []), ...others].join(". ");

/**
 * The class options that the character cannot add, by key, with what each needs (classNeeds). "Add a class" is disabled
 * at the highest character level (canAddClass), so that prerequisite is not in it.
 */
export function unavailableClasses(options: BuilderOption[]): Map<string, ClassNeeds> {
  return new Map(
    options.flatMap(({ key, selected, unmet }): [string, ClassNeeds][] => {
      const failures = unmet.filter(({ code }) => code !== "max-level");
      return selected || failures.length === 0 ? [] : [[key, classNeeds(failures)]];
    }),
  );
}

/**
 * The reason of the modal of a class that the character cannot take, beside the disabled "Add {class}": "It needs Str
 * 13 and Dex 13.", then each other reason as a sentence.
 */
export const needsReason = ({ needs, others }: ClassNeeds) =>
  [...(needs.length > 0 ? [`It needs ${listText(needs)}`] : []), ...others].map((text) => `${text}.`).join(" ");
