// The picks that a change removes, and the question before it (ORC-344, docs/design/character-builder.md "A change
// that removes picks"). One plan covers the six changes of the spec's table: a different class in the place of a
// class, a lower level, a removed class, a different background or race (any one-pick selection), a removed or replaced
// option that has picks of its own (ORC-594), and an option that gives a skill, a language or a tool that the player
// picked for a different source. The engine drops each of these picks with the change, and the plan names them from the
// character before it.

import { isStartingSelection, type LostItem, lostFixedItems, lostPickItems, withoutLostItems } from "../items/starting-picks.ts";
import { type BuilderSelection, type BuilderStep, EQUIPMENT_STEP, levelOfKey, STEP_NAMES, type StepName } from "./builder.ts";
import { evaluationOf, optionsOf, type UnbuiltCharacter } from "./character-2014.ts";
import { replaceClass } from "./class-block.ts";
import { isHitPoints } from "./classes.ts";
import { type Entity2014, type EvaluateOptions2014, engine2014 } from "./engine-2014.ts";
import { byPath, type ChangeInput, homes, pathKey, selectionsByPath, stepsOf } from "./picks-over-max.ts";
import { isExpertise } from "./proficiencies.ts";
import { isSoleSubracePick, withSoleSubrace } from "./race-step.ts";
import { proficiencyKind } from "./selection-control.ts";

/** A change that can remove picks. Each key is an option key, as the engine takes it. */
export type PickChange =
  /**
   * A pick in a selection of one pick, such as the race or the background: `to` in the place of the current pick. A
   * multiselect with one pick left to make gives its old picks in `remove`, because it keeps them else.
   */
  | { kind: "pick"; path: string[]; to: string; remove?: readonly string[] }
  /** The pick `option` removed, such as an eldritch invocation or a feat. */
  | { kind: "remove-pick"; path: string[]; option: string; multiselect: boolean }
  /** The class `from` replaced with `to`, at level 1, in its place. */
  | { kind: "replace-class"; from: string; to: string }
  /** The class lowered to `level` (setClassLevel). */
  | { kind: "lower-level"; classKey: string; level: number }
  /** The class removed. */
  | { kind: "remove-class"; classKey: string };

/**
 * A change of a starting equipment pick (ORC-565): `remove` are the picks that go first, and `add` the new pick, null
 * for a click that only removes a pick. A selection of one pick loses its old pick to the new one by itself. `heading`
 * is the heading of its section, such as "Cleric Weapon".
 */
export interface StartingPickChange {
  kind: "starting-pick";
  path: string[];
  remove: string[];
  add: string | null;
  heading: string;
}

/** The button of the question that makes the change. */
export type ChangeAction = "Replace" | "Remove" | "Change";

/** A row of the question: the step or the level at the left, the selection and its picks that go at the right. */
export interface RemovedRow {
  /**
   * The step, such as "Proficiencies", or the level of a class's level choice, such as "Level 4"; for a class other
   * than the class of the change, with its name: "Wizard level 2".
   */
  place: string;
  /**
   * The selection's name: "Skills", "Tools", "Languages" or "Expertise" for a selection of skills, tools, languages
   * or expertise, and else the engine's name, such as "Fighting Style".
   */
  selection: string;
  /** The names of the picks that go, in the order of the selection's picks. */
  picks: string[];
}

/** The question before a change that removes picks: "Replace Half-Elf with Dwarf?", the rows, and the action. */
export interface ChangeQuestion {
  title: string;
  action: ChangeAction;
  /** In the order of the steps of the rail, and of the levels on the Class step. */
  rows: RemovedRow[];
}

/** The question before a change of a starting equipment pick: "Change Weapon to Warhammer?", and the items whose changes are lost. */
export interface LostChangesQuestion {
  title: string;
  action: ChangeAction;
  items: LostItem[];
}

export interface ChangePlan {
  /** The entity that the plan is for. */
  entity: Entity2014;
  /**
   * The question to ask, or null when the change asks nothing: no pick goes, and no item goes that the user changed in
   * the Inventory.
   */
  question: ChangeQuestion | LostChangesQuestion | null;
  /** The entity paths of the picks that go (selection and option keys from the root). */
  removed: string[][];
  /** What the change loses besides picks, as a text for each: an item with its changes, or a fixed starting item. */
  lost: string[];
  /** The character after the change. Throws as the engine does. For another entity, make a new plan. */
  apply: () => UnbuiltCharacter;
}

/** The entity without the pick. The removal of the pick of a selection of one, such as a feat, leaves the selection open. */
export function removePick(entity: Entity2014, path: string[], key: string, multiselect: boolean, options: EvaluateOptions2014): Entity2014 {
  const { clearChoice, deselect } = engine2014();
  return (multiselect ? deselect : clearChoice)(entity, path, key, options);
}

/** The engine's change. */
function mutate(entity: Entity2014, options: EvaluateOptions2014, change: PickChange): Entity2014 {
  const { deselect, select, removeClass, setClassLevel } = engine2014();
  switch (change.kind) {
    // The pick of a race with one subrace picks the subrace too (ORC-348).
    case "pick": {
      const less = (change.remove ?? []).reduce((next, key) => deselect(next, change.path, key, options), entity);
      return withSoleSubrace(select(less, change.path, change.to, options), change.path, change.to, options);
    }
    case "remove-pick":
      return removePick(entity, change.path, change.option, change.multiselect, options);
    case "replace-class":
      return replaceClass(entity, change.from, change.to, options);
    case "remove-class":
      return removeClass(entity, change.classKey, options);
    case "lower-level":
      return setClassLevel(entity, change.classKey, change.level, options);
  }
}

/** The character after a change, or null when the engine refuses it: then `apply` of the plan makes it again, so that it throws with the message. */
function attempt(change: () => Entity2014): Entity2014 | null {
  try {
    return change();
  } catch {
    return null;
  }
}

/** Each skill, tool and language that the character has with no pick, as "{kind}:{key}". */
function fixedGrants({ entity, content }: ChangeInput): Set<string> {
  const { skillProficiencies = [], toolProficiencies = [], languages = [] } = evaluationOf(entity, content).contributions;
  const grants = [...skillProficiencies, ...toolProficiencies, ...languages].map(({ grant }) => grant);
  return new Set(grants.flatMap((grant) => (grant?.grantMode === "fixed" && grant.grantKey ? [grant.grantKey] : [])));
}

/** The entity without the picks at the paths and the picks under them. */
const without = (entity: Entity2014, paths: readonly string[][]) =>
  paths.reduce((next, path) => engine2014().removeOption(next, path.slice(0, -1), path.at(-1)!), entity);

/**
 * The place of a pick: its step, or for a level choice on the Class step its level ("Level 4"). A level of a class
 * other than `own`, the class of the change, names its class ("Wizard level 2"), such as the next class when the first
 * goes. With no `own`, a level has no class name. `className` gives the name of a class by its key.
 */
function placeOf(step: StepName, path: string[], own: string | null, className: (key: string) => string): { place: string; rank: number } {
  const level = step === "Class" && path[2] === "levels" ? levelOfKey(path[3]) : null;
  const rank = STEP_NAMES.indexOf(step) * 1000;
  if (!level) return { place: step, rank };
  // The levels of the class of the change come first, then those of each other class.
  if (own === null || path[1] === own) return { place: `Level ${level}`, rank: rank + Number(level) };
  return { place: `${className(path[1])} level ${level}`, rank: rank + 100 + Number(level) };
}

/** The names, with a count for a name that repeats, such as two picks of Strength: "Strength ×2". */
function counted(names: string[]): string[] {
  const counts = new Map<string, number>();
  for (const name of names) counts.set(name, (counts.get(name) ?? 0) + 1);
  return [...counts].map(([name, count]) => (count > 1 ? `${name} ×${count}` : name));
}

// The name of a row of a selection of these kinds (spec: "Skills: Perception, Stealth").
const KIND_NAMES = { skill: "Skills", tool: "Tools", language: "Languages" } as const;

/** The name of the selection in a row: the kind of its picks, such as "Skills", or the engine's name. */
function rowName(node: BuilderSelection): string {
  if (isExpertise(node)) return "Expertise";
  const kind = proficiencyKind(node);
  return kind === null ? node.name : KIND_NAMES[kind];
}

/**
 * The rows of the picks at the paths, named from the steps of the entity that has them. The picks of a row are in the
 * order of the selection's picks.
 */
export function rowsOf(paths: string[][], steps: BuilderStep[], own: string | null): RemovedRow[] {
  const home = homes(steps);
  const nodes = byPath(steps);
  const className = (key: string) => nodes.get("class")?.options.find((option) => option.key === key)?.name ?? key;
  const groups = new Map<BuilderSelection, { place: string; rank: number; order: number; keys: string[] }>();
  for (const path of paths) {
    const node = nodes.get(path.slice(0, -1).join("/"));
    const step = node && home.get(node);
    if (!node || !step) continue;
    const group = groups.get(node) ?? { ...placeOf(step, path, own, className), order: groups.size, keys: [] };
    group.keys.push(path.at(-1)!);
    groups.set(node, group);
  }
  // An option of an expertise selection, such as "Two Skills", is not a row's pick when a pick of the selection that
  // it opens goes too: the row names the skills.
  const isRowPick = (node: BuilderSelection, key: string) =>
    !isExpertise(node) || !node.options.find((option) => option.key === key)?.selections.some((under) => groups.has(under));
  for (const [node, group] of groups) group.keys = group.keys.filter((key) => isRowPick(node, key));
  const shown = [...groups].filter(([, { keys }]) => keys.length > 0);
  // Two rows of one place and one name, such as two skill selections, name the sources of each, when their sources
  // are not the same. A group with no pick left after the filter above is not a row, so it does not count.
  const sources = new Map<string, Set<string>>();
  const nameKey = (node: BuilderSelection, place: string) => `${place}|${rowName(node)}`;
  for (const [node, { place }] of shown) sources.set(nameKey(node, place), (sources.get(nameKey(node, place)) ?? new Set()).add(node.sources.join(", ")));
  const rows = shown
    .sort(([, a], [, b]) => a.rank - b.rank || a.order - b.order)
    .map(([node, { place, keys }]): RemovedRow => {
      const name = rowName(node);
      // A key that is not in the selection's picks, which no plan gives, comes last.
      const rank = (key: string) => {
        const at = node.selected.indexOf(key);
        return at === -1 ? node.selected.length : at;
      };
      const ordered = keys.map((key, i) => ({ key, i })).sort((a, b) => rank(a.key) - rank(b.key) || a.i - b.i);
      return {
        place,
        selection: (sources.get(nameKey(node, place))?.size ?? 0) > 1 && node.sources.length > 0 ? `${name} (${node.sources.join(", ")})` : name,
        picks: counted(ordered.map(({ key }) => node.options.find((option) => option.key === key)?.name ?? key)),
      };
    });
  // Two selections of one kind and one source in one place, such as a Monk's tool choice and the tool that it opens,
  // are one row: "Tools: Artisans Tools, Smith's Tools".
  const merged: RemovedRow[] = [];
  for (const row of rows) {
    const same = merged.find((other) => other.place === row.place && other.selection === row.selection);
    if (same) same.picks.push(...row.picks);
    else merged.push(row);
  }
  return merged;
}

/**
 * The plan of a change: the picks that it removes, the question that names them, and the character after it.
 *
 * The picks that go are:
 *
 * * each pick under the old option at any depth, also the picks that moved to other steps, such as the skills of a race
 *   on Proficiencies or a class's starting equipment on Equipment. The option itself, a class's levels and the hit
 *   points of a level do not count;
 * * in a selection of more than one source that then has more picks than its max, such as the languages of a race and a
 *   background, the last picks over the max, as many as the change adds. With no source left, each of its picks (ORC-354);
 * * a skill, a tool or a language that the new option gives as fixed, and that the player picked (`collisions`).
 *
 * The fixed starting items of the old class or background go too, with their facts (ORC-565). The question lists them
 * beside the picks. A fixed item opens the question by itself only when the user changed it in the Inventory.
 *
 * The question is null when no pick and no changed item goes. `apply` gives the character after the change, without what
 * the lost starting items leave (withoutLostItems).
 */
export function planChange(input: ChangeInput, change: PickChange): ChangePlan & { question: ChangeQuestion | null } {
  const { entity, content } = input;
  const options = optionsOf(content);
  const steps = stepsOf(input);
  const nodes = byPath(steps);
  const nodeOf = (path: readonly string[]) => nodes.get(pathKey(path.slice(0, -1)));
  const nameIn = (path: string, key: string) => nodes.get(path)?.options.find((option) => option.key === key)?.name ?? key;

  // The option that the change takes away, which the question names in its title.
  const old = (() => {
    switch (change.kind) {
      case "pick":
        return change.remove?.[0] ?? nodes.get(pathKey(change.path))?.selected[0];
      case "remove-pick":
        return change.option;
      case "replace-class":
        return change.from;
      default:
        return change.classKey;
    }
  })();
  const selectionPath = "path" in change ? change.path : ["class"];
  const target = pathKey([...selectionPath, old ?? ""]);
  const counts = (path: string[]) => {
    const node = nodeOf(path);
    // The one subrace of a race is part of the race, not a pick of the player (ORC-348).
    return node !== undefined && pathKey(path) !== target && node.key !== "levels" && !isHitPoints(node) && !isSoleSubracePick(path, options);
  };

  const made = () => mutate(entity, options, change);
  const after = attempt(made);
  const lostPicks = after === null ? [] : engine2014().removedPicks(entity, after).filter(counts);
  const given = after === null || lostPicks.length === 0 ? new Set<string>() : fixedGrants({ entity: after, content });
  const isCollision = (path: string[]) => given.has(`${proficiencyKind(nodeOf(path)!)}:${path.at(-1)}`);
  const collisions = lostPicks.filter(isCollision);
  const dropped = lostPicks.filter((path) => !isCollision(path));

  // The starting equipment of the old option: its fixed items, and the character that keeps only its other picks.
  const fixed = after === null ? [] : lostFixedItems(input, after);
  const startingPicks = dropped.filter((path) => isStartingSelection(nodeOf(path)!));
  const apply = () => withoutLostItems({ before: input, after: after ?? made(), kept: without(entity, startingPicks) }, fixed);
  const removed = [...dropped, ...collisions];
  const lost = fixed.map(({ identity, name, changed }) => `${identity ?? name}: ${changed}`);
  if (removed.length === 0 && !fixed.some((item) => item.changed)) return { entity, question: null, removed, lost, apply };

  const replaced = dropped.length + fixed.length > 0;
  const [title, action] = ((): [title: string, action: ChangeAction] => {
    switch (change.kind) {
      case "pick": {
        const to = nameIn(pathKey(change.path), change.to);
        return old !== undefined && replaced
          ? [`Replace ${nameIn(pathKey(change.path), old)} with ${to}?`, "Replace"]
          : [`Change to ${to}?`, replaced ? "Replace" : "Change"];
      }
      case "remove-pick":
        return [`Remove ${nameIn(pathKey(change.path), change.option)}?`, "Remove"];
      case "replace-class":
        return [`Replace ${nameIn("class", change.from)} with ${nameIn("class", change.to)}?`, "Replace"];
      case "lower-level":
        return [`Lower ${nameIn("class", change.classKey)} to level ${change.level}?`, "Remove"];
      case "remove-class":
        return [`Remove ${nameIn("class", change.classKey)}?`, "Remove"];
    }
  })();
  // The class of the change: its levels need no class name in the question.
  const own = "path" in change ? (selectionPath[0] === "class" ? selectionPath[1] : null) : (old ?? null);
  return {
    entity,
    question: {
      title,
      action,
      rows: withFixedItems(
        rowsOf(removed, steps, own),
        fixed.map(({ name }) => name),
      ),
    },
    removed,
    lost,
    apply,
  };
}

/** The rows with the fixed starting items after the rows of the Equipment step, in the order of the steps: "Starting equipment: Shield". */
function withFixedItems(rows: RemovedRow[], names: string[]): RemovedRow[] {
  if (names.length === 0) return rows;
  const row: RemovedRow = { place: EQUIPMENT_STEP, selection: "Starting equipment", picks: names };
  const later = STEP_NAMES.slice(STEP_NAMES.indexOf(EQUIPMENT_STEP) + 1) as string[];
  const at = rows.findIndex(({ place }) => later.includes(place));
  return at < 0 ? [...rows, row] : [...rows.slice(0, at), row, ...rows.slice(at)];
}

/** The heading of a starting equipment section in a title, without the name of its class or background: "Cleric Weapon" is "Weapon". */
function titleHeading(heading: string, sources: string[]): string {
  const source = sources.find((name) => heading.startsWith(`${name} `));
  return source === undefined ? heading : heading.slice(source.length + 1);
}

/**
 * The plan of a change of a starting equipment pick (ORC-565, character-builder.md "The starting equipment"). The
 * question lists the items that the character loses with a change from the Inventory, and is null when there is none:
 * the picks under the old pick go with no question. `apply` makes the change and takes away what the lost items leave.
 */
export function planStartingPick(input: ChangeInput, change: StartingPickChange): ChangePlan & { question: LostChangesQuestion | null } {
  const { entity, content } = input;
  const options = optionsOf(content);
  const { path, remove, add } = change;
  const made = () => {
    const { deselect, select } = engine2014();
    const less = remove.reduce((next, key) => deselect(next, path, key, options), entity);
    return add === null ? less : select(less, path, add, options);
  };
  const after = attempt(made);
  const items = after === null ? [] : lostPickItems({ before: input, after });
  const apply = () => withoutLostItems({ before: input, after: after ?? made() });
  const lost = items.map(({ identity, changes }) => `${identity}: ${changes}`);
  if (items.length === 0) return { entity, question: null, removed: [], lost, apply };
  const selection = selectionsByPath(input).get(pathKey(path));
  const nameOf = (key: string) => selection?.options.find((option) => option.key === key)?.name ?? key;
  const title =
    add === null ? `Remove ${remove.map(nameOf).join(", ")}?` : `Change ${titleHeading(change.heading, selection?.sources ?? [])} to ${nameOf(add)}?`;
  return { entity, question: { title, action: add === null ? "Remove" : "Change", items }, removed: [], lost, apply };
}
