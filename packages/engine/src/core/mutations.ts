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

/** The paths of the pools that sources share (`ref`), of the active selections of an entity. */
export function collectRefPaths<S>(template: Template<S>, entity: ChoiceTree): Map<string, readonly string[]> {
  const refs = new Map<string, readonly string[]>();
  for (const selection of activeSelections(template, chosenPaths(flattenOptions(entity)))) {
    if (selection.ref) refs.set(pathKey(selection.ref), selection.ref);
  }
  return refs;
}

/** The path keys of the picks that a cleanup must not remove. */
type KeptPicks = ReadonlySet<string>;
const NONE_KEPT: KeptPicks = new Set();

function trimRefPool<S, E extends ChoiceTree>(current: E, refPath: readonly string[], pool: ActiveSelection<S>, keep: KeptPicks): E {
  const isKept = (key: string) => keep.has(pathKey([...refPath, key]));
  let next = current;
  const validKeys = new Set(pool.options.map((o) => o.key));
  for (const pick of optionsAt(next, refPath)) {
    if (!validKeys.has(pick.key) && !isKept(pick.key)) next = removeOption(next, refPath, pick.key);
  }
  const kept = optionsAt(next, refPath);
  if (pool.max === null || kept.length <= pool.max) return next;
  if (pool.allowDuplicates) {
    // The picks to keep are the oldest ones, thus the first.
    const limit = Math.max(pool.max, kept.filter((pick) => isKept(pick.key)).length);
    return kept.length <= limit ? next : withOptionsAt(next, refPath, (opts) => opts.slice(0, limit), true);
  }
  let over = kept.length - pool.max;
  for (const pick of kept.toReversed()) {
    if (over === 0) break;
    if (isKept(pick.key)) continue;
    next = removeOption(next, refPath, pick.key);
    over -= 1;
  }
  return next;
}

function cleanRefPools<S, E extends ChoiceTree>(
  current: E,
  offered: readonly ActiveSelection<S>[],
  knownRefs: Map<string, readonly string[]>,
  keep: KeptPicks,
): E {
  const offeredByRef = new Map<string, ActiveSelection<S>>();
  for (const selection of offered) {
    if (!selection.ref) continue;
    const key = pathKey(selection.ref);
    offeredByRef.set(key, selection);
    if (!knownRefs.has(key)) knownRefs.set(key, selection.ref);
  }

  let next = current;
  for (const [refKey, refPath] of knownRefs) {
    const pool = offeredByRef.get(refKey);
    if (!pool) {
      for (const pick of optionsAt(next, refPath)) if (!keep.has(pathKey([...refPath, pick.key]))) next = removeOption(next, refPath, pick.key);
      continue;
    }
    next = trimRefPool(next, refPath, pool, keep);
  }
  return next;
}

function collectFixedGrantKeys<S>(contributions: Contributions<S>): Set<string> {
  const fixedKeys = new Set<string>();
  for (const list of Object.values(contributions) as (readonly Contribution[] | undefined)[]) {
    if (!list) continue;
    for (const contribution of list) {
      if (contribution.grant?.grantMode === "fixed" && contribution.grant.grantKey) {
        fixedKeys.add(contribution.grant.grantKey);
      }
    }
  }
  return fixedKeys;
}

function isCollidingPickedGrant(contribution: Contribution, fixedKeys: ReadonlySet<string>): boolean {
  return contribution.grant?.grantMode === "picked" && Boolean(contribution.grant.grantKey && fixedKeys.has(contribution.grant.grantKey));
}

function cleanGrantCollisions<S, E extends ChoiceTree>(current: E, contributions: Contributions<S>, keep: KeptPicks, protectedOptionPath?: Path): E {
  const fixedKeys = collectFixedGrantKeys(contributions);
  if (fixedKeys.size === 0) return current;

  const allContributions: Contribution[] = [];
  const bySource = new Map<string, { path: readonly string[]; items: Contribution[] }>();
  for (const list of Object.values(contributions) as (readonly Contribution[] | undefined)[]) {
    if (!list) continue;
    for (const contribution of list) {
      allContributions.push(contribution);
      const source = contribution.grant?.choicePath ?? contribution.source;
      if (source.length < 2) continue;
      const key = pathKey(source);
      const group = bySource.get(key);
      if (group) group.items.push(contribution);
      else bySource.set(key, { path: source, items: [contribution] });
    }
  }

  let next = current;
  for (const { path: choicePath, items } of bySource.values()) {
    if (keep.has(pathKey(choicePath)) || (protectedOptionPath && samePath(choicePath, protectedOptionPath))) continue;
    if (!items.some((c) => isCollidingPickedGrant(c, fixedKeys))) continue;
    // Never remove a chosen option that has nested child selections on the entity.
    if (picksUnder(next, choicePath).length > 1) continue;
    // Only clear when every contribution from this option (and any descendant) is a colliding picked grant.
    const underPath = allContributions.filter((c) => {
      const cPath = c.grant?.choicePath ?? c.source;
      return startsWithPath(cPath, choicePath);
    });
    if (!underPath.every((c) => isCollidingPickedGrant(c, fixedKeys))) continue;
    next = removeOption(next, choicePath.slice(0, -1), choicePath[choicePath.length - 1]);
  }
  return next;
}

/**
 * Cleans up orphaned or over-max `ref` pool picks and fixed-vs-picked grant
 * collisions after a mutation, looping to a fixed point. A pick whose path key is in `keep` stays. `refPaths` are the
 * pools before the mutation (`collectRefPaths`), for a mutation that changes the template too.
 */
export function cascadeCleanup<S, E extends StrictEntity<NoInfer<S>>>(
  template: Template<S>,
  beforeEntity: E,
  afterEntity: E,
  protectedOptionPath?: Path,
  keep: KeptPicks = NONE_KEPT,
  refPaths: ReadonlyMap<string, readonly string[]> = collectRefPaths(template, beforeEntity),
): E {
  const knownRefs = new Map(refPaths);
  let current = afterEntity;
  for (let i = 0; i < MAX_CASCADE_ITERATIONS; i += 1) {
    const { built, contributions } = buildWithContributions(current, template);
    // A pick that repeats a fixed grant goes before the picks over the maximum are counted, so that a pool loses no other pick for it.
    const afterCollisions = cleanGrantCollisions(current, contributions, keep, protectedOptionPath);
    if (afterCollisions !== current) {
      current = afterCollisions;
      continue;
    }
    const offered = availableSelections(current, built, template);
    const afterRefs = cleanRefPools(current, offered, knownRefs, keep);
    if (afterRefs !== current) {
      current = afterRefs;
      continue;
    }
    break;
  }
  return current;
}

/**
 * Chooses `optionKey` in the selection at `path`. In a single-select, it
 * replaces the chosen option and its choices. Throws for an option that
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
  const built = build(entity, template);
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
          withOptionsAt(entity, path, () => [], false),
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
  if (!selection.multiselect) {
    const next = withOptionsAt(entity, path, () => [added], false);
    return cascadeCleanup(template, entity, next, protectedPath, keep);
  }
  if (selection.max !== null && existing.length >= selection.max) {
    throw new MutationError(`"${selection.name}" has its maximum of ${selection.max}`);
  }
  const next = withOptionsAt(entity, path, (options) => [...options, added], true);
  return cascadeCleanup(template, entity, next, protectedPath, keep);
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
  return cascadeCleanup(template, entity, next);
}

/** Removes `optionKey` and its nested choices, as `deselect` does, but also from a selection that needs a choice. The selection is then open. */
export const clearChoice = <S, E extends StrictEntity<NoInfer<S>>>(template: Template<S>, entity: E, path: Path, optionKey: string): E =>
  cascadeCleanup(template, entity, removeOption(entity, path, optionKey));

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
  const beforeFlat = flattenOptions(entity);
  const afterPaths = chosenPaths(flattenOptions(nextEntity));
  const missing = beforeFlat.filter((option) => !afterPaths.has(pathKey(option.path)));
  if (missing.length === 0) return { removedPicks: [], nextEntity };

  const active = activeSelections(template, chosenPaths(beforeFlat));
  const removedPicks: RemovedPick[] = missing.map(({ path }) => {
    const selectionPath = path.slice(0, -1);
    const optionKey = path[path.length - 1];
    const matching = active.filter((s) => samePath(actualPath(s), selectionPath));
    const selectionName = matching[0]?.name;
    const optionName = matching.flatMap((s) => s.options).find((o) => o.key === optionKey)?.name;
    return {
      path: [...path],
      selectionPath,
      optionKey,
      ...(selectionName !== undefined ? { selectionName } : {}),
      ...(optionName !== undefined ? { optionName } : {}),
    };
  });

  return { removedPicks, nextEntity };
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
