// The builder's selection pane (ORC-55): the selections that the engine offers, nested under the option that opens
// them, and grouped into the ten steps of the step rail (ORC-339, docs/design/character-builder.md).

import { useMemo } from "react";
import type { AvailableOption, AvailableSelection, PrereqFailure } from "./engine-2014.ts";
import type { Spellcasting } from "./sheet.ts";

export interface BuilderOption {
  key: string;
  name: string;
  selected: boolean;
  /** The prerequisites that the character does not meet; empty when it can take the option. */
  unmet: PrereqFailure[];
  /** Set when the option has a prerequisite, met or not. */
  conditional?: true;
  /** The level of a spell, 0 for a cantrip; undefined for another option. */
  spellLevel?: number;
  /** The selections this option opens, when it is selected. */
  selections: BuilderSelection[];
}

export interface BuilderSelection {
  key: string;
  name: string;
  /** What the selection gives, such as "skill", "spell" or "hit-points". */
  kind: string;
  /** Where select and deselect write. */
  actualPath: string[];
  min: number;
  max: number | null;
  /** Picks still to make; negative for too many. */
  remaining: number;
  selected: string[];
  multiselect: boolean;
  /** Set when an option can be picked more than one time, such as an ability of an Ability Score Improvement. */
  repeats?: true;
  /** Levels: picked in order, one at a time. */
  sequential: boolean;
  /** The tags of the engine, such as starting-equipment; a merged selection has those of each position. */
  tags: string[];
  /**
   * The names of the class, subclass, background, race, subrace or feat
   * options that open the selection, such as ["Fighter"]: the nearest one
   * above each position. A merged selection has the source of each
   * position once, in the order class, background, race, feat. Empty for a
   * top-level selection.
   */
  sources: string[];
  options: BuilderOption[];
  /**
   * The selections that moved to a step from under this selection's options,
   * such as the tool of a background: shown on that step, not here. pickName
   * finds a pick in them; nodes does not walk them, so that each selection
   * shows once.
   */
  moved: BuilderSelection[];
}

/** The ten steps of the builder, in the order of the step rail (spec, "The step rail"). */
export const STEP_NAMES = ["Name", "Class", "Background", "Race", "Ability scores", "Proficiencies", "Feats", "Spells", "Equipment", "Description"] as const;
export type StepName = (typeof STEP_NAMES)[number];

/** The step that a new character opens on, with the focus in the name field (`/build/{id}#name`). */
export const NAME_STEP: StepName = "Name";

/**
 * The hash of the step in the URL of the builder, without the "#" (ORC-434): its name in lower case, with a hyphen for
 * each space. `/build/{id}#ability-scores` opens the Ability scores step.
 */
export const stepHash = (name: StepName) => name.toLowerCase().replaceAll(" ", "-");

/**
 * The step that a value of the URL names: a hash such as "ability-scores" (stepHash), or a step name such as "Spells",
 * as the old `?step=` value. Undefined when it names no step.
 */
export function stepFromUrl(value: string | null | undefined): StepName | undefined {
  if (!value) return undefined;
  let text: string;
  try {
    text = decodeURIComponent(value.replace(/^#/, ""));
  } catch {
    // A hash such as "#%zz" is not a valid escape: it names no step.
    return undefined;
  }
  const hash = text.toLowerCase().replaceAll(" ", "-");
  return STEP_NAMES.find((name) => stepHash(name) === hash);
}

/** The step that Enter in the name field goes to. */
export const CLASS_STEP: StepName = "Class";

/** The step of the skills, the expertise, the languages and the tools (ORC-346). */
export const PROFICIENCIES_STEP: StepName = "Proficiencies";

/** The step of the feats (ORC-352). Each feat selection names its sources in its heading. */
export const FEATS_STEP: StepName = "Feats";

/** The step of the spells and the eldritch invocations, for example for a link to it (`/build/{id}#spells`, stepHash). */
export const SPELLS_STEP: StepName = "Spells";

/** The step of the starting equipment and the Inventory. */
export const EQUIPMENT_STEP: StepName = "Equipment";

/** The step of Alignment and the other description fields, the last step (ORC-352). */
export const DESCRIPTION_STEP: StepName = "Description";

/** The class level of a key of the path under a class's "levels", such as "6" for "level-6"; else null. */
export const levelOfKey = (key: string | undefined): string | null => key?.match(/^level-(\d+)$/)?.[1] ?? null;

/**
 * The heading of a section that names its sources: what it gives, the sources, and a class level when it has one:
 * "Skills: Fighter", "Expertise: Rogue 6", "Ability Score Improvement: Fighter 4". Without a source, the name alone.
 */
export const sourcedHeading = (what: string, sources: string[], level?: string | null) =>
  sources.length === 0 ? what : `${what}: ${sources.join(", ")}${level ? ` ${level}` : ""}`;

export interface BuilderStep {
  name: StepName;
  selections: BuilderSelection[];
  /**
   * The step has nothing to pick for this character: no selection, or only
   * selections that allow no pick and have none, such as the feats of a
   * character with no feat to take. Name, Equipment and Description are never empty,
   * because they hold fields. Spells is not empty when a class of the
   * character prepares spells, because it has spells to prepare.
   */
  empty: boolean;
}

// The steps that hold fields, so they are never empty. Name has no selection, and Equipment has the Inventory.
const FIELD_STEPS: StepName[] = ["Name", "Equipment", "Description"];

// A selection with one of these tags shows on the step with it, at any depth
// in the tree, as the old builder moves a class's starting equipment
// (ORC-59) and a class's or a subrace's spells (ORC-60). It stays under its
// option when that option's selection shows on the same step, such as the
// choice a starting equipment option opens. The first tag that matches wins.
const MOVED_TO_STEP: [tag: string, step: StepName][] = [
  ["starting-equipment", "Equipment"],
  ["spells", "Spells"],
  ["spell", "Spells"],
  // Skills (skill-profs), expertise, languages (language-profs), tools (tool-profs), and the armor and weapons of a custom race.
  ["profs", "Proficiencies"],
  ["feats", "Feats"],
  // The ability scores and each choice of increases (asi). The Ability Score
  // Improvement or Feat choice of a class level is tagged ability-scores
  // too, but also level, and it stays on the Class step.
  ["ability-scores", "Ability scores"],
];

// The step of a top-level selection with no tag above, by its key. The inventory lists have none: the Inventory part of
// the Equipment step shows the items of the character, and not the picks of a list.
const TOP_LEVEL_STEP: Record<string, StepName> = {
  class: "Class",
  background: "Background",
  race: "Race",
  "ability-scores": "Ability scores",
  alignment: "Description",
};

// The engine lets a character have none of these, and the builder counts each one as a pick to make.
const NEEDED_KEYS = ["class", "background", "race"];

/** The step that a selection with these tags moves to, if any: else it shows under the option that opens it. */
export function movedStep(tags: string[]): StepName | undefined {
  return MOVED_TO_STEP.find(([tag]) => tags.includes(tag) && !(tag === "ability-scores" && tags.includes("level")))?.[1];
}

// The selections whose options are sources: a selection below one of their
// options has the option's name as its source, and the nearest one counts.
// They are the top-level class, background and race, and a subclass, a
// subrace (or a variant) and a feat at any depth. A choice of a class level,
// such as the pact boon, is tagged class too, so the class counts only at
// the top level.
const TOP_LEVEL_SOURCE_TAGS = ["class", "background", "race"];
const SOURCE_TAGS = ["subclass", "subrace", "feats"];
export const isSource = (selection: BuilderSelection) =>
  selection.tags.some((tag) => SOURCE_TAGS.includes(tag) || (selection.actualPath.length === 1 && TOP_LEVEL_SOURCE_TAGS.includes(tag)));
// The order of the sources of a merged selection: by the step of its
// position's top-level selection, as the Proficiencies step orders its
// sections (class, background, race, feat).
const SOURCE_ORDER = ["class", "background", "race", "feats"];

/** The tag of the slots of Custom Origin (CUSTOM_ORIGIN_TAG_2014 of the engine): only the dialog of Custom Origin shows them. */
const CUSTOM_ORIGIN_TAG = "custom-origin";

const pathId = (path: string[]) => path.join("/");

/** Remaining picks as the engine counts them: up to min, or down to max. */
export function remainingOf(min: number, max: number | null, count: number) {
  if (count < min) return min - count;
  if (max !== null && count > max) return max - count;
  return 0;
}

/** The name of the option that gives no item of a starting equipment choice: the builder shows it as the last option (ORC-488). */
const NO_ITEM = /^(<none>|None)$/;

/** The options in the order of the page: levels in the order of the engine, and else by order, by spell level and by name. */
function sortedOptions({ options, sequential, tags }: AvailableSelection): AvailableOption[] {
  if (sequential) return options;
  const isStarting = tags.includes("starting-equipment");
  const rankOf = ({ name, order }: AvailableOption) => (isStarting && NO_ITEM.test(name) ? Number.POSITIVE_INFINITY : (order ?? Number.NEGATIVE_INFINITY));
  const compare = (a: number, b: number) => (a === b ? 0 : a - b);
  return [...options].sort((a, b) => compare(rankOf(a), rankOf(b)) || (a.spellLevel ?? 0) - (b.spellLevel ?? 0) || a.name.localeCompare(b.name));
}

/** The name of a selection: its heading names the source of the feats and of the skills of a second class, thus their name does not. */
const nameOf = ({ key, name, tags }: AvailableSelection) =>
  key === "feats" && tags.includes("feats")
    ? "Feats"
    : key === "ability-scores"
      ? "Base Ability Scores"
      : key === "multiclass-skill-proficiency"
        ? "Skill Proficiency"
        : name;

/** The names that the builder gives to the options of the engine: "None" gives no item, and two are methods for the ability scores. */
const OPTION_NAMES: Record<string, string> = { "<none>": "None", "Standard Array": "Standard Scores", "4d6 Drop Lowest": "Standard Roll" };

/** The order of the selections of a step or an option, by key. The others come after them, and then the order is by name. */
const KEY_ORDER: [keys: RegExp, order: number][] = [
  [/^(class|race|ability-scores)$|^(multiclass-)?skill-proficiency$|-cantrips-known$/, 0],
  [/^(feats|expertise)$|-spells-known$|^starting-equipment-/, 1],
  [/^(skill-expertise|two-skills|one-skill-thieves-tools)$/, 2],
  [/^favored-enemy-\d+$/, 3],
  [/^favored-enemy-/, 4],
  [/^favored-terrain/, 5],
];
const orderOf = ({ key, order, tags }: AvailableSelection) =>
  order ?? (tags.includes("subclass") ? 2 : KEY_ORDER.find(([keys]) => keys.test(key))?.[1]) ?? 1000;

/** The node of a selection, with no selection under its options yet. */
function newNode(s: AvailableSelection): BuilderSelection {
  const isTop = s.actualPath.length === 1;
  const min = isTop && NEEDED_KEYS.includes(s.key) ? Math.max(1, s.min) : s.min;
  // The feats that no source gives: the character can lose them and not add one.
  const max = isTop && s.key === "feats" ? s.selected.length : s.max;
  return {
    key: s.key,
    name: nameOf(s),
    kind: s.kind,
    actualPath: s.actualPath,
    min,
    max,
    remaining: remainingOf(min, max, s.selected.length),
    selected: s.selected,
    multiselect: s.multiselect === true,
    ...(s.allowDuplicates && { repeats: true as const }),
    sequential: s.sequential === true,
    tags: s.tags,
    sources: [],
    options: sortedOptions(s)
      .filter(({ key, hidden }) => !hidden || s.selected.includes(key))
      .map(
        ({ key, name, spellLevel, conditional, unmetPrereqs }): BuilderOption => ({
          key,
          name: OPTION_NAMES[name] ?? name,
          selected: s.selected.includes(key),
          unmet: unmetPrereqs,
          ...(conditional && { conditional }),
          ...(spellLevel !== undefined && { spellLevel }),
          selections: [],
        }),
      ),
    moved: [],
  };
}

/** A place where a selection opens: the option, and the selection that has it. Both are undefined at the top level. */
interface Position {
  parent: BuilderSelection | undefined;
  optionKey: string | undefined;
  /** The place of its top-level selection in SOURCE_ORDER. */
  rank: number;
}

/** False for a selection that no step shows: an inventory list, a slot of the Custom Origin dialog, and feats at the root with no pick. */
function isShown({ key, tags, actualPath, selected }: AvailableSelection): boolean {
  if (tags.includes(CUSTOM_ORIGIN_TAG)) return false;
  if (actualPath.length > 1) return true;
  return key === "feats" ? selected.length > 0 : TOP_LEVEL_STEP[key] !== undefined || movedStep(tags) !== undefined;
}

/** Puts the selections of the steps, and those under each option, in their order, and marks the empty steps. */
function sortSteps(steps: BuilderStep[], byOrder: Map<BuilderSelection, number>): void {
  const sortSelections = (list: BuilderSelection[]) => list.sort((a, b) => byOrder.get(a)! - byOrder.get(b)! || a.name.localeCompare(b.name));
  for (const node of byOrder.keys()) for (const option of node.options) sortSelections(option.selections);
  for (const step of steps) {
    sortSelections(step.selections);
    step.empty = !FIELD_STEPS.includes(step.name) && step.selections.every((node) => node.max === 0 && node.selected.length === 0);
  }
}

/** The places of a selection: the option that opens it, for each of its sources. An inventory item, for its attunement, has no node. */
function positionsOf({ sources }: AvailableSelection, nodes: Map<string, BuilderSelection>): Position[] {
  return sources.flatMap(({ path }): Position[] => {
    // A choice of a feat is a source after those of the class, the background and the race, wherever the feat is from.
    const rank = SOURCE_ORDER.indexOf(path.length > 1 && path.slice(0, -1).includes("feats") ? "feats" : path[0]);
    if (path.length === 1) return [{ parent: undefined, optionKey: undefined, rank }];
    const parent = nodes.get(pathId(path.slice(0, -2)));
    return parent === undefined ? [] : [{ parent, optionKey: path.at(-2), rank }];
  });
}

/**
 * Builds the ten steps from the selections of the engine. A selection that
 * more than one option opens, such as the languages of a race and a
 * background, is one selection with each of them in its sources. A
 * selection shows under the option that opens it, or on the step of
 * MOVED_TO_STEP. The selections that no step shows are left out (isShown).
 */
export function builderSteps(selections: AvailableSelection[]): BuilderStep[] {
  const steps: BuilderStep[] = STEP_NAMES.map((name) => ({ name, selections: [], empty: false }));
  const nodes = new Map<string, BuilderSelection>();
  const places = new Map<BuilderSelection, Position[]>();
  const shown = selections.filter(isShown);
  for (const s of shown) nodes.set(pathId(s.actualPath), newNode(s));
  for (const s of shown) places.set(nodes.get(pathId(s.actualPath))!, positionsOf(s, nodes));

  /** The step that shows the selection, itself or under an option: the one of its first position for a merged one. */
  const homeOf = (node: BuilderSelection): StepName | undefined => {
    const [first] = places.get(node)!;
    if (first === undefined) return undefined;
    return movedStep(node.tags) ?? (first.parent === undefined ? TOP_LEVEL_STEP[node.key] : homeOf(first.parent));
  };
  /** The names of the sources of a position, with its rank: the option above it, or else the sources of the selection above. */
  const sourcesOf = ({ parent, optionKey, rank }: Position): { name: string; rank: number }[] => {
    if (parent === undefined) return [];
    if (isSource(parent)) return [{ name: parent.options.find((o) => o.key === optionKey)?.name ?? optionKey!, rank }];
    return places.get(parent)!.flatMap((place) => sourcesOf(place).map(({ name }) => ({ name, rank })));
  };

  for (const [node, list] of places) {
    node.sources = orderedSources(list.flatMap(sourcesOf));
    const home = homeOf(node);
    if (home === undefined) continue;
    const moves = movedStep(node.tags);
    for (const { parent, optionKey } of list) {
      if (parent && (moves === undefined || moves === homeOf(parent))) parent.options.find((o) => o.key === optionKey)?.selections.push(node);
      else {
        const { selections: onStep } = steps.find((step) => step.name === home)!;
        if (!onStep.includes(node)) onStep.push(node);
        if (parent && !parent.moved.includes(node)) parent.moved.push(node);
      }
    }
  }

  const byOrder = new Map(shown.map((s) => [nodes.get(pathId(s.actualPath))!, orderOf(s)]));
  sortSteps(steps, byOrder);
  return steps;
}

/** The names of the sources of a node's positions, once each, in the order class, background, race, feat, other. */
function orderedSources(list: { name: string; rank: number }[]): string[] {
  const ranked = list.map((source, i) => ({ ...source, i, rank: source.rank === -1 ? SOURCE_ORDER.length : source.rank }));
  ranked.sort((a, b) => a.rank - b.rank || a.i - b.i);
  return [...new Set(ranked.map(({ name }) => name))];
}

/**
 * Each node in the selections and the selections their options open, once, in tree order. `picked`: only the
 * selections of the selected options. `seen`: the nodes to leave out, which the walk adds to, so that walks of more
 * than one list give each node once.
 */
export function treeNodes(
  selections: BuilderSelection[],
  { picked = false, seen = new Set<BuilderSelection>() }: { picked?: boolean; seen?: Set<BuilderSelection> } = {},
): BuilderSelection[] {
  return selections.flatMap((node) => {
    if (seen.has(node)) return [];
    seen.add(node);
    return [node, ...node.options.flatMap((o) => (picked && !o.selected ? [] : treeNodes(o.selections, { picked, seen })))];
  });
}

const nodes = (selections: BuilderSelection[], seen?: Set<BuilderSelection>) => treeNodes(selections, { seen });

/**
 * The selections with picks to make or remove, as the old validate-selections: each merged selection once, in tree
 * order. Only tests use it now, as the count of the old validate-selections.
 */
export function unfilled(steps: BuilderStep[]): BuilderSelection[] {
  return nodes(steps.flatMap((step) => step.selections)).filter((node) => node.remaining !== 0);
}

/**
 * The name of the pick at path in the selection's tree, as "Subrace (Hill
 * Dwarf)": the name of its selection and of its option. path alternates
 * selection and option keys, as an UnresolvedKey's path does. The tree
 * has the selections that moved from it to a step, such as the languages
 * of a race. The bare option key when the tree does not have the pick.
 */
export function pickName(selection: BuilderSelection, path: string[]): string {
  const key = path.at(-1) ?? "";
  const parent = path.slice(0, -1).join("/");
  // With the selections that moved to a step from under the tree's options.
  const tree = (list: BuilderSelection[], seen = new Set<BuilderSelection>()): BuilderSelection[] =>
    nodes(list, seen).flatMap((node) => [node, ...tree(node.moved, seen)]);
  const node = tree([selection]).find((s) => s.actualPath.join("/") === parent);
  const option = node?.options.find((o) => o.key === key);
  return node && option ? `${node.name} (${option.name})` : key;
}

/**
 * The picks to make (toDo) and to remove (tooMany) in each step; the old
 * sum-remaining is their sum. Each pick counts one time, on the step that
 * shows its selection, such as a class's skills on Proficiencies and a
 * class's or a subrace's spells on Spells. A merged selection counts only in
 * the first step that shows it. Unlike the summary, this counts starting
 * equipment, as the old section headings do. With the sheet, the Spells step also counts the spells to prepare of each
 * class with a known limit, or the spells to remove over it (ORC-504): the `left` of its prepare count, the number
 * that the heading of its Prepared spells section shows.
 */
export function remainingByStep(steps: BuilderStep[], sheet: PrepareSheet | null = null): { toDo: number; tooMany: number }[] {
  const seen = new Set<BuilderSelection>();
  const toPrepare = (sheet?.spellcasting?.prepareCounts ?? []).flatMap(({ left }) => (left === null ? [] : [left]));
  return steps.map((step) => {
    const count = { toDo: 0, tooMany: 0 };
    if (step.name === "Spells")
      for (const left of toPrepare) {
        if (left > 0) count.toDo += left;
        else count.tooMany -= left;
      }
    for (const node of nodes(step.selections, seen)) {
      // Alignment is an optional field: it is not a pick left (ORC-488).
      if (isAlignment(node)) continue;
      const { remaining } = node;
      if (remaining > 0) count.toDo += remaining;
      else count.tooMany -= remaining;
    }
    return count;
  });
}

/** The alignment selection, which the Description step shows as a ui Select (ORC-352). It is optional (ORC-488). */
export const isAlignment = (selection: BuilderSelection) => selection.actualPath.length === 1 && selection.key === "alignment";

/**
 * The step that the Edit button of a sheet opens (spec, "The step that opens"): the first step with picks to make or
 * to remove, or Class when no step has one. A spell to prepare does not count here (ORC-504).
 */
export function openingStep(steps: BuilderStep[]): StepName {
  const counts = remainingByStep(steps);
  return steps.find((_, i) => counts[i].toDo > 0 || counts[i].tooMany > 0)?.name ?? "Class";
}

/** What withSpellsToPrepare takes from the sheet. */
type PrepareSheet = { spellcasting: Spellcasting | null };

/**
 * The steps with the Spells step not empty when a class of the character prepares spells: the step then has spells
 * to prepare, even with no spell to pick (spec, "The step rail"). A step that changes is a copy; steps does not change.
 */
export function withSpellsToPrepare(steps: BuilderStep[], sheet: PrepareSheet | null): BuilderStep[] {
  const prepares = (sheet?.spellcasting?.prepareCounts.length ?? 0) > 0;
  return prepares ? steps.map((step) => (step.name === "Spells" && step.empty ? { ...step, empty: false } : step)) : steps;
}

/**
 * The builder steps for a character's selections. `sheet` is the character's sheet, for the Spells step of a class that
 * prepares spells (withSpellsToPrepare).
 */
export function useBuilderSteps(selections: AvailableSelection[] | null, sheet: PrepareSheet | null = null): BuilderStep[] {
  const steps = useMemo(() => (selections === null ? [] : builderSteps(selections)), [selections]);
  return useMemo(() => withSpellsToPrepare(steps, sheet), [steps, sheet]);
}
