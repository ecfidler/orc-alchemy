// The draft of one level up (ORC-596, docs/design/level-up.md): the character with one more level of a class or with a
// new class, the choices that only the new level gives, the pages of the popup with their marks, and the hit points of
// the new level.
//
// A pick has no level stamp in the record, so the new choices come from a comparison of the builder steps before and
// after the level (spec, "Only the choices of the new level"). The caller builds each state one time (levelUpState).

import {
  type BuilderOption,
  type BuilderSelection,
  type BuilderStep,
  builderSteps,
  DESCRIPTION_STEP,
  EQUIPMENT_STEP,
  remainingByStep,
  remainingOf,
  type StepName,
  treeNodes,
} from "./builder.ts";
import { type CharacterBuild, evaluationOf, type PlayedEntity } from "./character-2014.ts";
import { addAClass, characterClasses, raiseLevel } from "./class-block.ts";
import { IMPROVEMENT_KEY } from "./class-choices.ts";
import {
  averageHitPoints,
  type ClassHitPoints,
  type ClassHitPointsMethod,
  classHitPoints,
  type HitPointsMethod,
  isHitPoints,
  rollHitPoints,
  typeHitPoints,
  writeHitPoints,
} from "./classes.ts";
import type { Content } from "./engine.ts";
import type { Entity2014 } from "./engine-2014.ts";
import { validRoll } from "./hit-dice.ts";
import { stepMark } from "./other-steps.ts";
import { byPath, pathKey } from "./picks-over-max.ts";
import { classNameOf } from "./sheet-records.ts";

/** A character and what the engine makes of it: the saved character before the level, or the draft. */
export interface LevelUpState extends PlayedEntity {
  /** What the character builds against (characterContent). */
  content: Content;
  build: CharacterBuild;
  /** The builderSteps of the character. */
  steps: BuilderStep[];
}

/** The state of a character. */
export function levelUpState({ entity, play }: PlayedEntity, content: Content): LevelUpState {
  const build = evaluationOf(entity, content);
  return { entity, play, content, build, steps: builderSteps(build.selections) };
}

// The start of the draft.

/** The hit points of the class of a state; undefined when the character does not have the class. */
const classSection = ({ entity, build, steps }: LevelUpState, classKey: string): ClassHitPoints | undefined =>
  classHitPoints(entity, build.built, characterClasses(steps)).find((section) => section.classKey === classKey);

const hitPointsPath = (classKey: string, level: number) => ["class", classKey, "levels", `level-${level}`, "hit-points"];

/**
 * The entity of the draft at its start: one more level of the class, or the new class at level 1. The new level has the
 * average when each earlier level of the class has it, or when no earlier level can have another number (a new class, or
 * level 2 of the first class). Else it has no hit points (spec, "Hit points"). An older level with no hit points stays as
 * it is, so raiseLevel does not get the method Average here: it fills each empty level. The caller checks the level with
 * levelRefusal first.
 */
export function startLevelUp(before: LevelUpState, classKey: string): Entity2014 {
  const { entity, build } = before;
  const section = classSection(before, classKey);
  if (section === undefined) return addAClass(entity, classKey, build.options);
  const level = build.built.classLevels[classKey] + 1;
  const draft = raiseLevel(entity, classKey, level, "by-level", build.options);
  return section.method === "by-level" ? draft : writeHitPoints(draft, hitPointsPath(classKey, level), "average", averageHitPoints(section.die));
}

// The choices of the new level.

/** The key of each selection of feats. */
const FEATS_KEY = "feats";

/** A page of the popup. */
export type LevelUpPageId = "class" | "hit-points" | "class-choices" | "improvement" | "proficiencies" | "spells" | "summary";

/** One choice that the new level gives. */
export interface LevelUpChoice {
  /**
   * The selection with its new part only: min, max, remaining, selected and options. A pick writes to its actualPath,
   * as in the builder. Each choice is in the list one time, so its options have no selections: a selection that a pick
   * opens is a choice of its own, after this one.
   */
  selection: BuilderSelection;
  /** The builder step that shows the selection. */
  step: StepName;
  page: LevelUpPageId;
  /**
   * The picks of the selection that are not picks of the level, and not in `selection`: those from before the level,
   * with the new side of a replacement in the place of its old side.
   */
  had: string[];
  /** The options that a replacement of the level locks, with their reasons. The caller shows them before the reasons of the builder. */
  locked: Map<string, string>;
}

/** A kind of pick that a level can replace. 2024 has more of them (spec, "What 2024 needs"). */
export type ReplacementKind = "spell" | "invocation";

/**
 * A replacement of the level (spec, "Replacing a spell or an invocation"): the pick that goes and the pick that comes,
 * each null until it is picked. It is in the draft when it has both. level-up-replacement.ts has its rules.
 */
export interface Replacement {
  kind: ReplacementKind;
  /** The actualPath of the list that has the two picks. */
  path: string[];
  old: string | null;
  next: string | null;
}

/** The reason of the pick that goes, in each list that could take it again. */
export const replacedReason = (kind: ReplacementKind) => `This is the ${kind} you replace.`;

// A level gives no choice on these steps (spec, "The pages").
const OTHER_STEPS: StepName[] = ["Name", "Equipment", "Description"];
// The picks of the character itself, which are not choices of a level. A new class is a pick in the first one.
const CHARACTER_PICKS = ["class", "race", "background", "ability-scores"];

const isLevelChoice = (node: BuilderSelection) =>
  !node.sequential && !isHitPoints(node) && !(node.actualPath.length === 1 && CHARACTER_PICKS.includes(node.key));

/**
 * The page of a choice: the page for its builder step, or Class choices for a step with no page. The improvement, its
 * points, a feat, and the points of a feat are on ASI or Feat.
 */
function pageOf({ actualPath }: BuilderSelection, step: StepName): LevelUpPageId {
  // A feat can give a skill or a spell, and its path has the improvement in it.
  if (step === "Proficiencies") return "proficiencies";
  if (step === "Spells") return "spells";
  if (step === "Feats" || actualPath.includes(IMPROVEMENT_KEY) || (step === "Ability scores" && actualPath.includes(FEATS_KEY))) return "improvement";
  return "class-choices";
}

/** The picks of `list` without one of each pick of `less`: a list can hold one key more than one time. */
function without(list: string[], less: string[]): string[] {
  const left = [...less];
  return list.filter((key) => {
    const at = left.indexOf(key);
    if (at === -1) return true;
    left.splice(at, 1);
    return false;
  });
}

/** The minimum and the maximum of the new part of a selection that was there before; `kept` is the number of old picks in it. */
function newRange(was: BuilderSelection, now: BuilderSelection, kept: number): { min: number; max: number | null } {
  const minRise = Math.max(0, (now.min ?? 0) - (was.min ?? 0));
  if (now.max === null) {
    // A spellbook has no maximum before and after: the level gives the rise of the minimum and no more. A maximum that
    // goes away gives free picks.
    return { min: minRise, max: was.max === null ? minRise : null };
  }
  const rise = was.max === null ? minRise : now.max - was.max;
  // An imported character can have too many old picks. They take the room of the new ones.
  const max = Math.max(0, Math.min(rise, now.max - kept));
  return { min: Math.min(minRise, max), max };
}

/** The selection with only its new part. `gone` has the old picks that a replacement takes: they are options, not picks. */
function newPart(now: BuilderSelection, was: BuilderSelection | undefined, gone: string[]): BuilderSelection {
  const old = was?.selected ?? [];
  const selected = without(now.selected, old);
  // The spellbook of a new class has only a minimum: the level gives that number and no more.
  const all = { min: now.min, max: now.max ?? (now.min ? now.min : null) };
  const { min, max } = was === undefined ? all : newRange(was, now, now.selected.length - selected.length);
  return {
    ...now,
    min,
    max,
    remaining: remainingOf(min, max, selected.length),
    selected,
    options: now.options
      .filter((o) => !old.includes(o.key) || selected.includes(o.key) || gone.includes(o.key))
      .map((o): BuilderOption => ({ ...o, selected: selected.includes(o.key), selections: [] })),
  };
}

/** The selection from before the level as if the replacement was made then: the new pick is not a pick of the level, and the old one gives no room. */
function withReplacement(was: BuilderSelection, { old, next }: Replacement): BuilderSelection {
  return old === null || next === null ? was : { ...was, selected: [...without(was.selected, [old]), next] };
}

/**
 * The choices that the draft `after` has and the character `before` did not have, in the order of the builder steps. A
 * choice that an earlier level left open does not count. A choice with picks and no room is in the list with a negative
 * `remaining`, as in the builder. `replacements` are those
 * of the draft: the old side of each is a locked option of the choices of spells, also before the new side is picked.
 */
export function levelUpChoices(before: BuilderStep[], after: BuilderStep[], replacements: Replacement[]): LevelUpChoice[] {
  const id = (node: BuilderSelection) => node.actualPath.join("/");
  const old = new Map(before.flatMap((step) => treeNodes(step.selections, { picked: true })).map((node) => [id(node), node]));
  for (const replacement of replacements) {
    const was = old.get(replacement.path.join("/"));
    if (was !== undefined) old.set(id(was), withReplacement(was, replacement));
  }
  const reasons = new Map(replacements.flatMap(({ kind, old: key }) => (key === null ? [] : [[key, replacedReason(kind)]])));
  const seen = new Set<BuilderSelection>();
  return after
    .filter(({ name }) => !OTHER_STEPS.includes(name))
    .flatMap(({ name: step, selections }) =>
      treeNodes(selections, { picked: true, seen })
        .filter(isLevelChoice)
        .flatMap((node): LevelUpChoice[] => {
          const was = old.get(id(node));
          // Each list of spells locks the spell that goes, also Magical Secrets, which can have the spells of the class.
          const gone = step === "Spells" ? [...reasons.keys()] : [];
          const selection = newPart(node, was, gone);
          if (selection.max === 0 && selection.selected.length === 0) return [];
          const locked = new Map(selection.options.flatMap(({ key }) => (gone.includes(key) ? [[key, reasons.get(key)!]] : [])));
          return [{ selection, step, page: pageOf(node, step), had: was?.selected ?? [], locked }];
        }),
    );
}

// The pages.

/** The names of the pages, in the order of the popup. */
const PAGE_NAMES: [id: LevelUpPageId, name: string][] = [
  ["class", "Class"],
  ["hit-points", "Hit points"],
  ["class-choices", "Class choices"],
  ["improvement", "ASI or Feat"],
  ["proficiencies", "Proficiencies"],
  ["spells", "Spells"],
  ["summary", "Summary"],
];

export interface LevelUpPage {
  id: LevelUpPageId;
  name: string;
  /** The left mark: the choices left on the page, or else the picks to remove as a negative number, or 0 (LeftMark). */
  left: number;
}

/**
 * The pages with something to do, in order (spec, "The pages"). Hit points and Summary always show. `also` has the
 * pages that show for a reason that is not a choice: Class when the popup opened from the sheet, and Spells when a
 * replacement is possible.
 */
export function levelUpPages(choices: LevelUpChoice[], hitPoints: LevelUpHitPoints, also: LevelUpPageId[]): LevelUpPage[] {
  const shows = new Set<LevelUpPageId>(["hit-points", "summary", ...also, ...choices.map(({ page }) => page)]);
  return PAGE_NAMES.filter(([id]) => shows.has(id)).map(([id, name]) => ({
    id,
    name,
    left: id === "hit-points" ? Number(hitPoints.value === null) : stepMark(choices.filter(({ page }) => page === id).map(({ selection }) => selection)),
  }));
}

/** The selections of the choices on the page, in order, each with its new part only. */
export const pageSelections = (choices: LevelUpChoice[], page: LevelUpPageId) => choices.filter((c) => c.page === page).map(({ selection }) => selection);

/**
 * The selections of the choices on the page as a tree: a selection that a pick opens is under that pick, as in the
 * builder, and not in the list. For example, the skills of an Expertise are under the pick "Two Skills", and the ability
 * point of a feat is under the feat. `steps` are those of the draft.
 */
export function pageTree(choices: LevelUpChoice[], steps: BuilderStep[], page: LevelUpPageId): BuilderSelection[] {
  const selections = pageSelections(choices, page);
  const nodes = byPath(steps);
  // The builder moves the points of an improvement and of a feat to another step, so there only the path tells their pick.
  // The feats have their own heading, and are not under the pick of the improvement.
  const opens = (parent: BuilderSelection, key: string, { actualPath }: BuilderSelection) => {
    const path = pathKey(actualPath);
    const isUnder = path.startsWith(pathKey([...parent.actualPath, key, ""]));
    if (isUnder && !actualPath.slice(parent.actualPath.length).includes(FEATS_KEY)) return true;
    const option = nodes.get(pathKey(parent.actualPath))?.options.find((o) => o.key === key);
    return option?.selections.some((opened) => pathKey(opened.actualPath) === path) ?? false;
  };
  const isOpened = (child: BuilderSelection) => selections.some((parent) => parent.selected.some((key) => opens(parent, key, child)));

  // Two picks can open one selection: it is under the first.
  const placed = new Set<BuilderSelection>();
  const withOpened = (parent: BuilderSelection): BuilderSelection => {
    const options = parent.options.map((option) => {
      if (!option.selected) return option;
      const opened = selections.filter((child) => !placed.has(child) && opens(parent, option.key, child));
      for (const child of opened) placed.add(child);
      return { ...option, selections: opened.map(withOpened) };
    });
    return { ...parent, options };
  };
  return selections.filter((selection) => !isOpened(selection)).map(withOpened);
}

/**
 * The first builder step with a choice that the character had open before the level; null with none. The starting
 * equipment and the fields of the description do not count (spec, "Choices that are left").
 */
export function firstOpenStep(before: BuilderStep[]): StepName | null {
  const counts = remainingByStep(before);
  const step = before.find(({ name }, i) => counts[i].toDo > 0 && name !== EQUIPMENT_STEP && name !== DESCRIPTION_STEP);
  return step?.name ?? null;
}

/** The class of the level: its name, its new level, and the key of its subclass. `isNew` is true when the character did not have it before the level. */
export function levelUpClass(
  before: LevelUpState,
  after: LevelUpState,
  classKey: string,
): { classKey: string; className: string; subclassKey: string | undefined; level: number; isNew: boolean } {
  const { classLevels, subclasses } = after.build.built;
  return {
    classKey,
    className: classNameOf(after.build, classKey),
    subclassKey: subclasses[classKey],
    level: classLevels[classKey],
    isNew: before.build.built.classLevels[classKey] === undefined,
  };
}

// The hit points of the new level.

/** The figures of the page Hit points. */
export interface LevelUpHitPoints {
  /** Where the hit points of the new level are in the record. */
  path: string[];
  die: number;
  /** The hit points from the die; null when none are set. */
  value: number | null;
  /** How the value was set; null when none are set. */
  stored: HitPointsMethod | null;
  /** The hit points of the level that are not from the die: the Constitution modifier and the other bonuses of each level. */
  bonus: number;
  /** True for the label "Constitution and other bonuses", false for "Constitution". */
  otherBonuses: boolean;
  /** The hit point maximum of the character before the level, and with the picks made so far. */
  from: number;
  to: number;
}

/** The figures of the new level of the class, from the character before the level and the draft. */
export function levelUpHitPoints(before: LevelUpState, after: LevelUpState, classKey: string): LevelUpHitPoints {
  const section = classSection(after, classKey);
  if (section === undefined) throw new Error(`The draft has no class ${classKey}.`);
  const level = after.build.built.classLevels[classKey];
  const { value = null, stored = null } = section.levels.find((l) => l.level === level) ?? {};
  return {
    path: hitPointsPath(classKey, level),
    die: section.die,
    value,
    stored,
    bonus: section.constitution + section.otherPerLevel,
    otherBonuses: section.otherPerLevel !== 0,
    from: before.build.built.maxHitPoints,
    to: after.build.built.maxHitPoints,
  };
}

/**
 * The draft with the method of the toggle for the new level: Average, or By level for "Roll or type", which starts at
 * the average as a typed number. A number that was rolled or typed stays when "Roll or type" is picked again.
 */
export function setLevelUpMethod(draft: Entity2014, hp: LevelUpHitPoints, method: ClassHitPointsMethod): Entity2014 {
  if (method === "average") return writeHitPoints(draft, hp.path, "average", averageHitPoints(hp.die));
  if (hp.stored === "roll" || hp.stored === "manual-entry") return draft;
  return typeHitPoints(draft, hp.path, averageHitPoints(hp.die));
}

/** The draft with a roll of the die for the new level. `random` is as in rollLevels. */
export const rollLevelUp = (draft: Entity2014, hp: LevelUpHitPoints, random: () => number = Math.random) =>
  writeHitPoints(draft, hp.path, "roll", rollHitPoints(hp.die, random));

/** The draft with a typed number for the new level. A number that is not from 1 to the die changes nothing. */
export function typeLevelUp(draft: Entity2014, hp: LevelUpHitPoints, value: number): Entity2014 {
  const roll = validRoll(value, hp.die);
  return roll === null ? draft : typeHitPoints(draft, hp.path, roll);
}
