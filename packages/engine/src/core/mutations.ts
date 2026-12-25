// The changes that a builder makes to an entity. Each function returns a new
// entity and leaves its argument as it was. Each one throws with the reason
// where the change is not allowed, as the 2014 facade does
// (`@pubdoor/dmv` select, deselect, setValue, setField, addLevel and
// removeLevel).
//
// A path is the actual path of a selection: the path where its choices are
// stored. For a selection with a ref, that is the ref.

import { type ActiveSelection, activeSelections, actualPath, availableSelections, build, buildWithContributions, canChoose, samePath } from "./build.ts";
import {
  type ChoiceTree,
  chosenOptions,
  chosenPaths,
  flattenOptions,
  type OptionValue,
  optionsAt,
  type Path,
  pathKey,
  picksUnder,
  removedPicks,
  removeOption,
  type StrictEntity,
  type StrictOption,
  type StrictSelection,
  startsWithPath,
} from "./entity.ts";
import type { Contribution, Contributions } from "./modifiers.ts";
import type { Template } from "./template.ts";

/** A change that the template does not allow. */
export class MutationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "MutationError";
  }
}

const show = (path: Path) => path.join("/");

/**
 * Replaces the chosen options of the selection at `path` with the result of
 * `update`. A selection that is not in the entity yet is added, as a
 * multiselect (`options`) or a single-select (`option`). A selection that is
 * left with no options is removed. Throws when an option on the way to the
 * selection is not chosen.
 */
function updateOptionsAt(
  selections: readonly StrictSelection[] = [],
  path: Path,
  update: (options: StrictOption[]) => StrictOption[],
  multiselect: boolean,
): StrictSelection[] {
  const [key, optionKey, ...rest] = path;
  const index = selections.findIndex((s) => s.key === key);
  const current: StrictSelection = index >= 0 ? selections[index] : { key };
  const options = chosenOptions(current);
  let next: StrictSelection | null;

  if (path.length === 1) {
    const updated = update(options);
    // Keep the form that the entity has. A new selection takes the form of the template.
    const asList = current.options !== undefined || (current.option === undefined && multiselect);
    next = updated.length === 0 ? null : asList ? { key, options: updated } : { key, option: updated[0] };
  } else {
    const at = options.findIndex((o) => o.key === optionKey);
    if (at < 0) throw new MutationError(`The option "${optionKey}" of "${key}" is not chosen`);
    const child: StrictOption = { ...options[at], selections: updateOptionsAt(options[at].selections, rest, update, multiselect) };
    if (child.selections?.length === 0) delete child.selections;
    next = current.options ? { key, options: options.with(at, child) } : { key, option: child };
  }

  if (index < 0) return next ? [...selections, next] : [...selections];
  return next ? selections.with(index, next) : selections.toSpliced(index, 1);
}

function withOptionsAt<E extends ChoiceTree>(entity: E, path: Path, update: (options: StrictOption[]) => StrictOption[], multiselect: boolean): E {
  return { ...entity, selections: updateOptionsAt(entity.selections, path, update, multiselect) };
}

/**
 * Puts `option`, with its value and its choices, in the selection at `path`: in the place of the choice of a
 * single-select, and after the choices of a multiselect. It does not check the template. Throws when an option on the
 * way to the selection is not chosen.
 */
export function setChosenOption<E extends ChoiceTree>(entity: E, path: Path, option: StrictOption, multiselect = false): E {
  return withOptionsAt(entity, path, (options) => (multiselect ? [...options, option] : [option]), multiselect);
}

/** The offered selection whose choices are stored at `path`, with each ref pool as one selection. */
function offeredSelection<S>(template: Template<S>, entity: ChoiceTree, built: S, path: Path): ActiveSelection<S> {
  const found = availableSelections(entity, built, template).find((s) => samePath(actualPath(s), path));
  if (!found) throw new MutationError(`No selection is offered at "${show(path)}"`);
  return found;
}

/**
 * The selection at `path` for a removal: the offered selection with each ref
 * pool as one, or, when the template no longer offers it, the first active
 * selection at the path. Undefined for a choice that the template does not
 * have.
 */
function selectionToEdit<S>(template: Template<S>, entity: StrictEntity<NoInfer<S>>, path: Path): ActiveSelection<S> | undefined {
  const offered = availableSelections(entity, build(entity, template), template).find((s) => samePath(actualPath(s), path));
  return offered ?? activeSelections(template, chosenPaths(flattenOptions(entity))).find((s) => samePath(actualPath(s), path));
}

/** The first option of a sequential selection that is not chosen. */
function nextInSequence<S>(selection: ActiveSelection<S>, chosen: ReadonlySet<string>) {
  return selection.options.find((o) => !chosen.has(o.key));
}

const MAX_CASCADE_ITERATIONS = 16;

/** The path keys of the picks that a cleanup must not remove. */
type KeptPicks = ReadonlySet<string>;
const NONE_KEPT: KeptPicks = new Set();

/** The character before a change. A cleanup removes only what the change itself made invalid. */
export interface CleanupStart {
  entity: ChoiceTree;
  /** The pools that sources shared (`ref`) and that offered a pick, by the path key of the pool. */
  pools: ReadonlyMap<string, { path: Path; max: number | null; offered: ReadonlySet<string> }>;
  /** The path keys of the picks that repeated a fixed grant. */
  repeats: ReadonlySet<string>;
}

interface CleanupStartOptions<S> {
  /** For a change that also gives an option another key: the entity with that key, and the path that a path of the entity then has. */
  renamed?: { entity: ChoiceTree; path: (path: Path) => Path };
  /** The build of the entity, when the caller has it. */
  build?: ReturnType<typeof buildWithContributions<S>>;
}

/** What each step of a cleanup reads. */
interface CleanupContext {
  start: CleanupStart;
  keep: KeptPicks;
  /** The picks that repeat a fixed grant after the change, by their path key. */
  repeats: ReadonlyMap<string, Path>;
}

/** The start of a cleanup: the entity before the change. */
export function cleanupStart<S>(
  template: Template<S>,
  entity: StrictEntity<NoInfer<S>>,
  { renamed = { entity, path: (path) => path }, build: applied = buildWithContributions(entity, template) }: CleanupStartOptions<NoInfer<S>> = {},
): CleanupStart {
  const { built, contributions } = applied;
  const pools = availableSelections(entity, built, template).flatMap(({ ref, max, options }) => {
    if (!ref || max === 0) return [];
    const path = renamed.path(ref);
    return [[pathKey(path), { path, max, offered: new Set(options.map(({ key }) => key)) }] as const];
  });
  return { entity: renamed.entity, pools: new Map(pools), repeats: new Set(repeatedPicks(contributions).map((path) => pathKey(renamed.path(path)))) };
}

/**
 * The picks of a pool without those that the change made invalid, and without as many as it put over the maximum: first
 * those that repeat a fixed grant (`repeats`), because they give nothing, and then the last ones.
 */
function trimRefPool<S, E extends ChoiceTree>(current: E, path: Path, pool: ActiveSelection<S>, { start, keep, repeats }: CleanupContext): E {
  const earlier = start.pools.get(pathKey(path));
  const earlierPicks = optionsAt(start.entity, path).map(({ key }) => key);
  const isKept = (key: string) => keep.has(pathKey([...path, key]));
  const offered = new Set(pool.options.map((o) => o.key));
  const wasInvalid = (key: string) => earlierPicks.includes(key) && !earlier?.offered.has(key);
  let next = current;
  for (const { key } of optionsAt(next, path)) {
    if (!offered.has(key) && !isKept(key) && !wasInvalid(key)) next = removeOption(next, path, key);
  }
  const left = optionsAt(next, path);
  if (pool.max === null) return next;
  // How many picks the character had over the maximum. A pool that was closed had a maximum of 0.
  const excess = earlier?.max === null ? 0 : Math.max(0, earlierPicks.length - (earlier?.max ?? 0));
  const limit = pool.max + excess;
  if (left.length <= limit) return next;
  if (pool.allowDuplicates) {
    // The picks to keep are the oldest ones, thus the first.
    const count = Math.max(limit, left.filter((pick) => isKept(pick.key)).length);
    return left.length <= count ? next : withOptionsAt(next, path, (options) => options.slice(0, count), true);
  }
  let over = left.length - limit;
  const isRepeat = ({ key }: StrictOption) => repeats.has(pathKey([...path, key]));
  const fromLast = left.toReversed();
  for (const { key } of [...fromLast.filter(isRepeat), ...fromLast.filter((pick) => !isRepeat(pick))]) {
    if (over === 0) break;
    if (isKept(key)) continue;
    next = removeOption(next, path, key);
    over -= 1;
  }
  return next;
}

/**
 * Trims each shared pool. A pool that the change closed, because no source of it stays, loses each of its picks. A pool
 * that was closed before the change keeps them. A pool is open when a selection at its path is offered, also one of a
 * single source with no `ref`, as a copy of a record can have in its place.
 */
function cleanRefPools<S, E extends ChoiceTree>(
  current: E,
  offered: readonly ActiveSelection<S>[],
  knownRefs: ReadonlyMap<string, Path>,
  context: CleanupContext,
): E {
  const { start, keep } = context;
  const offeredByPath = new Map(offered.map((selection) => [pathKey(actualPath(selection)), selection]));
  let next = current;
  for (const [refKey, path] of knownRefs) {
    const pool = offeredByPath.get(refKey);
    if (pool && pool.max !== 0) {
      next = trimRefPool(next, path, pool, context);
      continue;
    }
    if (!start.pools.has(refKey)) continue;
    for (const { key } of optionsAt(next, path)) if (!keep.has(pathKey([...path, key]))) next = removeOption(next, path, key);
  }
  return next;
}

/** The paths of the picks that give nothing but values that the character also has as fixed. */
function repeatedPicks<S>(contributions: Contributions<S>): string[][] {
  const all = (Object.values(contributions) as (readonly Contribution[] | undefined)[]).flatMap((list) => list ?? []);
  const fixed = new Set(all.flatMap(({ grant }) => (grant?.grantMode === "fixed" && grant.grantKey ? [grant.grantKey] : [])));
  if (fixed.size === 0) return [];
  const isRepeat = ({ grant }: Contribution) => grant?.grantMode === "picked" && Boolean(grant.grantKey && fixed.has(grant.grantKey));
  const pathOf = ({ grant, source }: Contribution) => grant?.choicePath ?? source;
  const paths = new Map(all.filter((c) => isRepeat(c) && pathOf(c).length >= 2).map((c) => [pathKey(pathOf(c)), pathOf(c)]));
  // What the options under a pick give counts too.
  return [...paths.values()].filter((path) => all.every((c) => isRepeat(c) || !startsWithPath(pathOf(c), path))).map((path) => [...path]);
}

/** The entity without the picks that the change made a repeat of a fixed grant. A pick with choices under it stays. */
function cleanGrantCollisions<E extends ChoiceTree>(current: E, { start, keep, repeats }: CleanupContext, protectedOptionPath?: Path): E {
  let next = current;
  for (const [key, path] of repeats) {
    if (start.repeats.has(key) || keep.has(key) || (protectedOptionPath && samePath(path, protectedOptionPath))) continue;
    if (picksUnder(next, path).length > 1) continue;
    next = removeOption(next, path.slice(0, -1), path[path.length - 1]);
  }
  return next;
}

/**
 * Removes the picks that a change made invalid, looping to a fixed point: the picks of a shared pool (`ref`) that the
 * pool no longer offers or that are over its maximum, and the picks that repeat a fixed grant. `start` is the character
 * before the change (`cleanupStart`). What was invalid, over the maximum or a repeat there stays, because a pack can be
 * off. A pick whose path key is in `keep` stays too.
 */
export function cascadeCleanup<S, E extends StrictEntity<NoInfer<S>>>(
  template: Template<S>,
  start: CleanupStart,
  afterEntity: E,
  protectedOptionPath?: Path,
  keep: KeptPicks = NONE_KEPT,
): E {
  const knownRefs = new Map<string, Path>([...start.pools].map(([key, { path }]) => [key, path]));
  let current = afterEntity;
  for (let i = 0; i < MAX_CASCADE_ITERATIONS; i += 1) {
    const { built, contributions } = buildWithContributions(current, template);
    const repeats = new Map(repeatedPicks(contributions).map((path) => [pathKey(path), path] as const));
    const context: CleanupContext = { start, keep, repeats };
    // A pick that repeats a fixed grant goes before the picks over the maximum are counted, so that a pool loses no other pick for it.
    const afterCollisions = cleanGrantCollisions(current, context, protectedOptionPath);
    if (afterCollisions !== current) {
      current = afterCollisions;
      continue;
    }
    const offered = availableSelections(current, built, template);
    for (const { ref } of offered) if (ref) knownRefs.set(pathKey(ref), ref);
    const afterRefs = cleanRefPools(current, offered, knownRefs, context);
    if (afterRefs === current) break;
    current = afterRefs;
  }
  return current;
}

/**
 * Chooses `optionKey` in the selection at `path`. In a single-select, it
 * replaces the first chosen option and its choices, and the picks over the
 * maximum stay. Throws for an option that
 * is not in the selection, is already chosen, fails a prerequisite, or does
 * not fit because the selection has its maximum. In a sequential
 * selection, only the next option can be chosen. The cleanup after the choice
 * does not remove a pick whose path key is in `keep`.
 */
export function select<S, E extends StrictEntity<NoInfer<S>>>(
  template: Template<S>,
  entity: E,
  path: Path,
  optionKey: string,
  value?: OptionValue,
  keep?: KeptPicks,
): E {
  const applied = buildWithContributions(entity, template);
  const { built } = applied;
  const selection = offeredSelection(template, entity, built, path);
  const option = selection.options.find((o) => o.key === optionKey);
  if (!option) throw new MutationError(`"${optionKey}" is not an option of "${selection.name}"`);
  const existing = optionsAt(entity, path);
  const chosen = new Set(existing.map((o) => o.key));
  if (!selection.allowDuplicates && chosen.has(optionKey)) throw new MutationError(`"${option.name}" is already chosen in "${selection.name}"`);
  // "Can choose" reads the character without the option. In a single-select, the option replaces the current
  // choice, so the test reads the character without that choice too.
  const before =
    !selection.multiselect && chosen.size > 0
      ? build(
          withOptionsAt(entity, path, (options) => options.slice(1), false),
          template,
        )
      : built;
  if (!canChoose(option, before)) {
    const labels = option.prereqs.filter((p) => !p.canChoose(before)).map((p) => p.label);
    throw new MutationError(`"${option.name}" needs: ${labels.join(", ")}`);
  }
  if (selection.sequential && nextInSequence(selection, chosen) !== option) {
    throw new MutationError(`"${selection.name}" takes its options in order, and "${option.name}" is not the next one`);
  }
  const added: StrictOption = value === undefined ? { key: optionKey } : { key: optionKey, value };
  const protectedPath = [...path, optionKey];
  const start = cleanupStart(template, entity, { build: applied });
  if (!selection.multiselect) {
    const next = withOptionsAt(entity, path, (options) => [added, ...options.slice(1)], false);
    return cascadeCleanup(template, start, next, protectedPath, keep);
  }
  if (selection.max !== null && existing.length >= selection.max) {
    throw new MutationError(`"${selection.name}" has its maximum of ${selection.max}`);
  }
  const next = withOptionsAt(entity, path, (options) => [...options, added], true);
  return cascadeCleanup(template, start, next, protectedPath, keep);
}

/**
 * Removes `optionKey` and its choices from the selection at `path`. Throws
 * for an option that is not chosen, for a single-select that needs a
 * choice (choose another option instead), and in a sequential selection
 * for an option that is not the last one. A choice that the template no
 * longer offers can always be removed.
 */
export function deselect<S, E extends StrictEntity<NoInfer<S>>>(template: Template<S>, entity: E, path: Path, optionKey: string): E {
  const chosen = optionsAt(entity, path);
  if (!chosen.some((o) => o.key === optionKey)) throw new MutationError(`"${optionKey}" is not chosen at "${show(path)}"`);
  const selection = selectionToEdit(template, entity, path);
  if (selection && !selection.multiselect && selection.min >= 1) {
    throw new MutationError(`"${selection.name}" needs a choice: choose another option in place of "${optionKey}"`);
  }
  if (selection?.sequential && chosen[chosen.length - 1].key !== optionKey) {
    throw new MutationError(`"${selection.name}" removes its options from the last one`);
  }
  const next = withOptionsAt(
    entity,
    path,
    (options) => {
      if (!selection?.allowDuplicates) return options.filter((o) => o.key !== optionKey);
      const lastIndex = options.findLastIndex((o) => o.key === optionKey);
      return lastIndex < 0 ? options : options.toSpliced(lastIndex, 1);
    },
    true,
  );
  return cascadeCleanup(template, cleanupStart(template, entity), next);
}

/** Removes `optionKey` and its nested choices, as `deselect` does, but also from a selection that needs a choice. The selection is then open. */
export const clearChoice = <S, E extends StrictEntity<NoInfer<S>>>(template: Template<S>, entity: E, path: Path, optionKey: string): E =>
  cascadeCleanup(template, cleanupStart(template, entity), removeOption(entity, path, optionKey));

/** One choice that a candidate mutation would remove. */
export interface RemovedPick {
  path: string[];
  selectionPath: string[];
  optionKey: string;
  selectionName?: string;
  optionName?: string;
}

/** Result of previewing a mutation before committing it. */
export interface PreviewResult<E> {
  removedPicks: RemovedPick[];
  nextEntity: E;
}

/**
 * Runs `apply(entity)` once and reports every pick from `entity` that is
 * absent in `nextEntity`, enriched with selection and option names from
 * `entity`'s active selections.
 */
export function previewChange<S, E extends StrictEntity<NoInfer<S>>>(template: Template<S>, entity: E, apply: (entity: E) => E): PreviewResult<E> {
  const nextEntity = apply(entity);
  const missing = removedPicks(entity, nextEntity);
  if (missing.length === 0) return { removedPicks: [], nextEntity };

  const active = activeSelections(template, chosenPaths(flattenOptions(entity)));
  const named: RemovedPick[] = missing.map((path) => {
    const selectionPath = path.slice(0, -1);
    const optionKey = path[path.length - 1];
    const matching = active.filter((s) => samePath(actualPath(s), selectionPath));
    const selectionName = matching[0]?.name;
    const optionName = matching.flatMap((s) => s.options).find((o) => o.key === optionKey)?.name;
    return {
      path,
      selectionPath,
      optionKey,
      ...(selectionName !== undefined ? { selectionName } : {}),
      ...(optionName !== undefined ? { optionName } : {}),
    };
  });

  return { removedPicks: named, nextEntity };
}

/** Sets a free value of the entity, such as the name. `undefined` removes it. */
export function setValue<V, K extends keyof V & string>(entity: StrictEntity<V>, key: K, value: V[K] | undefined): StrictEntity<V> {
  const values: Partial<V> = { ...entity.values };
  if (value === undefined) delete values[key];
  else values[key] = value;
  return { ...entity, values };
}

/**
 * Sets the value of the chosen option at `path`, which is the actual path
 * of a selection and the option key: for example a rolled Hit Point number.
 * `undefined` removes the value.
 */
export function setOptionValue<E extends ChoiceTree>(entity: E, path: Path, value: OptionValue | undefined): E {
  const selectionPath = path.slice(0, -1);
  const optionKey = path[path.length - 1];
  if (!optionsAt(entity, selectionPath).some((o) => o.key === optionKey)) throw new MutationError(`"${optionKey}" is not chosen at "${show(selectionPath)}"`);
  return withOptionsAt(
    entity,
    selectionPath,
    (options) =>
      options.map((o) => {
        if (o.key !== optionKey) return o;
        const { value: _old, ...rest } = o;
        return value === undefined ? rest : { ...rest, value };
      }),
    true,
  );
}

/** Chooses the next option of the sequential selection at `path`, such as the next class level. */
export function addNext<S, E extends StrictEntity<NoInfer<S>>>(template: Template<S>, entity: E, path: Path): E {
  const selection = offeredSelection(template, entity, build(entity, template), path);
  if (!selection.sequential) throw new MutationError(`"${selection.name}" is not sequential`);
  const next = nextInSequence(selection, new Set(optionsAt(entity, path).map((o) => o.key)));
  if (!next) throw new MutationError(`"${selection.name}" has no more options`);
  return select(template, entity, path, next.key);
}

/** Removes the last chosen option of the sequential selection at `path`. It keeps the minimum of the selection. */
export function removeLast<S, E extends StrictEntity<NoInfer<S>>>(template: Template<S>, entity: E, path: Path): E {
  const chosen = optionsAt(entity, path);
  const selection = selectionToEdit(template, entity, path);
  if (!selection?.sequential) throw new MutationError(`No sequential selection is at "${show(path)}"`);
  if (chosen.length <= selection.min) throw new MutationError(`"${selection.name}" needs at least ${selection.min}`);
  return deselect(template, entity, path, chosen[chosen.length - 1].key);
}
