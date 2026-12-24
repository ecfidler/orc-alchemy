// The picks that a change removes, and the question before it (ORC-344, docs/design/character-builder.md "A change
// that removes picks"). One plan covers the five changes of the spec's table: a different class in the place of a
// class, a lower level, a removed class, a different background or race (any one-pick selection), and an option that
// gives a skill, a language or a tool that the player picked for a different source. The plan names the picks that go,
// and gives the entity with those picks removed before the engine gets the change, so the engine never gets the two
// picks together (the dead end of the ORC-329 research: a Cleric with Insight and Religion takes Acolyte).

import { isStartingSelection, type LostItem, lostFixedItems, lostPickItems, withoutLostItems } from "../items/starting-picks.ts";
import { type BuilderSelection, type BuilderStep, EQUIPMENT_STEP, levelOfKey, STEP_NAMES, type StepName } from "./builder.ts";
import { replaceClass } from "./class-block.ts";
import type { Content, Engine, StrictEntity } from "./engine.ts";
import { byPath, type ChangeInput, homes, isInventory, pathKey, picksOf, picksOverMax, selectionsByPath, stepsOf } from "./picks-over-max.ts";
import { isExpertise } from "./proficiencies.ts";
import { isSoleSubracePick, withSoleSubrace } from "./race-step.ts";
import { withoutOption } from "./reconcile.ts";
import { proficiencyKind } from "./selection-control.ts";

/** A change that can remove picks. Each key is an option key, as the engine takes it. */
export type PickChange =
  /** A pick in a selection of one pick, such as the race or the background: `to` in the place of the current pick. */
  | { kind: "pick"; path: string[]; to: string }
  /** The class `from` replaced with `to`, at level 1, in its place (setClass). */
  | { kind: "replace-class"; from: string; to: string }
  /** The class lowered to `level` (removeLevel until it is there). */
  | { kind: "lower-level"; classKey: string; level: number }
  /** The class removed (removeClass). */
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
  entity: StrictEntity;
  /**
   * The question to ask, or null when the change asks nothing: no pick goes, and no item goes that the user changed in
   * the Inventory.
   */
  question: ChangeQuestion | LostChangesQuestion | null;
  /**
   * The entity paths of the picks that go (selection and option keys from the root): the picks that the change
   * itself removes, and the picks that the builder removes before it.
   */
  removed: string[][];
  /** What the change loses besides picks, as a text for each: an item with its changes, or a fixed starting item. */
  lost: string[];
  /**
   * The entity of the plan with the picks removed that the engine keeps, and then with the change. Throws as the engine
   * does. For another entity, make a new plan.
   */
  apply: () => StrictEntity;
}

/** The number of levels of the class in the entity. */
const levelsOf = (entity: StrictEntity, classKey: string) =>
  picksOf(entity).filter((path) => path.length === 4 && path[0] === "class" && path[1] === classKey && path[2] === "levels").length;

/** The engine's change, with no pick removed first. */
function mutate(e: Engine, entity: StrictEntity, content: Content, change: PickChange): StrictEntity {
  switch (change.kind) {
    // The pick of a race with one subrace picks the subrace too (ORC-348).
    case "pick":
      return withSoleSubrace(e, e.select(entity, change.path, change.to, content) as StrictEntity, change.path, change.to, content);
    case "replace-class":
      return replaceClass(e, entity, change.from, change.to, content);
    case "remove-class":
      return e.removeClass(entity, change.classKey, content) as StrictEntity;
    case "lower-level": {
      let next = entity;
      for (let count = levelsOf(entity, change.classKey); count > change.level; count--) next = e.removeLevel(next, change.classKey, content) as StrictEntity;
      return next;
    }
  }
}

/** The kind and key of each skill, tool and language of the built character, as "{kind}:{key}". */
function proficiencies(e: Engine, entity: StrictEntity, content: Content): Set<string> {
  const built = e.evaluate(entity, content).built;
  return new Set([
    ...Object.keys(built["skill-profs"] ?? {}).map((key) => `skill:${key}`),
    ...Object.keys(built["tool-profs"] ?? {}).map((key) => `tool:${key}`),
    ...(built.languages ?? []).map((key) => `language:${key}`),
  ]);
}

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
 * The plan of a change: the picks that it removes, the question that names them, and the entity after it.
 *
 * The picks that go are:
 *
 * * the picks that the engine's change removes: each pick under the old option at any depth, also the picks that
 *   moved to other steps, such as the skills of a race on Proficiencies or a class's starting equipment on Equipment.
 *   The option itself, a class's levels, the hit-point method of a level and the items of an inventory list do not
 *   count;
 * * in a selection that has more picks than its max after the change, such as the languages of a race and a
 *   background, the last picks over the max, as many as the change adds. A top-level selection that the old option
 *   opened, such as the extra language of a High Elf at ["languages"] or the Expertise of a Rogue at
 *   ["skill-expertise"], keeps its picks in the entity when the option goes. With no source left, the change closes
 *   the selection: the selection is not in the steps after the change, or its max goes from more than 0 to 0. Then
 *   each of its picks goes (ORC-354);
 * * a skill, a tool or a language that the new option gives as fixed, and that the player picked in a selection of
 *   a different source. The fixed ones are the proficiencies that the change adds to the character with no picked
 *   skill, tool or language.
 *
 * The fixed starting items of the old class or background go too, with their facts (ORC-565). The question lists them
 * beside the picks. A fixed item opens the question by itself only when the user changed it in the Inventory.
 *
 * The question is null when no pick and no changed item goes. `apply` removes the picks that the engine keeps from the
 * entity of the plan, makes the change, and takes away what the lost starting items leave (withoutLostItems).
 */
export function planChange(input: ChangeInput, change: PickChange): ChangePlan & { question: ChangeQuestion | null } {
  const { engine: e, entity, content } = input;
  const steps = stepsOf(input);
  const nodes = byPath(steps);
  const nameIn = (path: string, key: string) => nodes.get(path)?.options.find((option) => option.key === key)?.name ?? key;

  // The option that the change takes away, which the question names in its title.
  const old = change.kind === "pick" ? nodes.get(pathKey(change.path))?.selected[0] : change.kind === "replace-class" ? change.from : change.classKey;
  const target = change.kind === "pick" ? (old === undefined ? null : [...change.path, old]) : ["class", old!];
  // The one subrace of a race is part of the race, not a pick of the player (ORC-348).
  const counts = (path: string[]) => {
    const node = nodes.get(pathKey(path.slice(0, -1)));
    return node !== undefined && !isInventory(node) && node.key !== "levels" && node.key !== "hit-points" && !isSoleSubracePick(path, content);
  };

  // The picks of a skill, a tool or a language, and the fixed ones that the change gives.
  const proficiencyPicks = [...nodes.values()].flatMap((node) => {
    const kind = proficiencyKind(node);
    return kind === null ? [] : node.selected.map((key) => ({ path: [...node.actualPath, key], id: `${kind}:${key}` }));
  });
  let collisions: string[][] = [];
  if ((change.kind === "pick" || change.kind === "replace-class") && proficiencyPicks.length > 0) {
    const bare = proficiencyPicks.reduce((result, { path }) => withoutOption(result, path), entity);
    const before = proficiencies(e, bare, content);
    let gained: string[] = [];
    try {
      gained = [...proficiencies(e, mutate(e, bare, content, change), content)].filter((id) => !before.has(id));
    } catch {
      // The engine refuses the change: apply throws with its message.
    }
    collisions = proficiencyPicks.filter(({ id }) => gained.includes(id)).map(({ path }) => path);
  }

  // The picks that the engine's change removes, and the picks over the max after it.
  const first = collisions.reduce((result, path) => withoutOption(result, path), entity);
  let dropped: string[][] = [];
  let overMax: string[][] = [];
  let after: StrictEntity | null = null;
  try {
    after = mutate(e, first, content, change);
    const left = new Set(picksOf(after).map(pathKey));
    const isTarget = (path: string[]) => target !== null && pathKey(path) === pathKey(target);
    dropped = picksOf(first).filter((path) => !left.has(pathKey(path)) && !isTarget(path) && counts(path));
    overMax = picksOverMax(nodes, selectionsByPath({ engine: e, entity: after, content }), after).filter((path) => counts(path));
  } catch {
    // The engine refuses the change: apply throws with its message.
  }

  // The engine keeps these picks: the builder removes them before it gives the change to the engine.
  const kept = [...collisions, ...overMax];
  // With no pick over a max, the change is the one made above. A change that the engine refuses is made again, so that
  // apply throws with its message.
  const changed = () =>
    overMax.length === 0 && after !== null
      ? after
      : mutate(
          e,
          kept.reduce((result, path) => withoutOption(result, path), entity),
          content,
          change,
        );
  // The starting equipment of the old option: its fixed items, and the character that keeps only its other picks.
  const fixed = after === null ? [] : lostFixedItems(input, after);
  const startingPicks = dropped.filter((path) => isStartingSelection(nodes.get(pathKey(path.slice(0, -1)))!));
  const apply = () => {
    const next = changed();
    const keeps = startingPicks.reduce((result, path) => withoutOption(result, path), entity);
    return withoutLostItems({ before: input, after: next, kept: keeps }, fixed);
  };
  const removed = [...dropped, ...overMax, ...collisions];
  const lost = fixed.map(({ identity, name, changed }) => `${identity ?? name}: ${changed}`);
  if (removed.length === 0 && !fixed.some((item) => item.changed)) return { entity, question: null, removed, lost, apply };

  const replaced = dropped.length + overMax.length + fixed.length > 0;
  const title = (() => {
    switch (change.kind) {
      case "pick":
        return old !== undefined && replaced
          ? `Replace ${nameIn(pathKey(change.path), old)} with ${nameIn(pathKey(change.path), change.to)}?`
          : `Change to ${nameIn(pathKey(change.path), change.to)}?`;
      case "replace-class":
        return `Replace ${nameIn("class", change.from)} with ${nameIn("class", change.to)}?`;
      case "lower-level":
        return `Lower ${nameIn("class", change.classKey)} to level ${change.level}?`;
      case "remove-class":
        return `Remove ${nameIn("class", change.classKey)}?`;
    }
  })();
  const action: ChangeAction =
    change.kind === "lower-level" || change.kind === "remove-class" ? "Remove" : change.kind === "replace-class" || replaced ? "Replace" : "Change";
  // The class of the change: its levels need no class name in the question.
  const own = change.kind === "pick" ? (change.path[0] === "class" ? change.path[1] : null) : change.kind === "replace-class" ? change.from : change.classKey;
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
  const { engine: e, entity, content } = input;
  const { path, remove, add } = change;
  const made = () => {
    const less = remove.reduce((next, key) => e.deselect(next, path, key, content) as StrictEntity, entity);
    return add === null ? less : (e.select(less, path, add, content) as StrictEntity);
  };
  let after: StrictEntity | null = null;
  try {
    after = made();
  } catch {
    // The engine refuses the change: apply makes it again, so that it throws with the message.
  }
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
