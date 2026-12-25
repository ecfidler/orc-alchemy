// The strict entity: the stored character. It records only the choices, as
// a tree of selections and options. Port of orcpub.entity.strict and the
// option walk in orcpub.entity (entity.cljc:274-300).
//
// The Clojure engine has two forms, the strict entity and a raw entity whose
// selections are a map. This port has one form. Selections stay arrays, so
// their order is kept without the array-map care that entity.cljc:176 needs.

/** The value an option carries, such as a rolled hit point number or a map of ability scores. */
export type OptionValue = number | string | { readonly [key: string]: unknown };

/** One chosen option. `selections` holds the choices that the option opens. */
export interface StrictOption {
  key: string;
  value?: OptionValue;
  selections?: StrictSelection[];
}

/** The choices made in one selection. A single-select uses `option`, and a multiselect uses `options`. */
export interface StrictSelection {
  key: string;
  option?: StrictOption;
  options?: StrictOption[];
}

/** A stored character. `V` is the type of the free values, such as the name. */
export interface StrictEntity<V = Record<string, unknown>> {
  selections: StrictSelection[];
  values?: Partial<V>;
}

/** The part of an entity that the option walks read. */
export type ChoiceTree = Pick<StrictEntity, "selections">;

/** Selection key, option key, selection key, and so on. */
export type Path = readonly string[];

/** A chosen option with its full path, which ends in the option key. */
export interface FlatOption {
  path: string[];
  value?: OptionValue;
}

// The unit separator cannot occur in a key that came from a name.
const PATH_SEPARATOR = "\u001f";

/** A path as one string, for use as a map key. */
export function pathKey(path: Path): string {
  return path.join(PATH_SEPARATOR);
}

/** The options that a strict selection holds, as a list. */
export function chosenOptions(selection: StrictSelection): StrictOption[] {
  if (selection.options) return selection.options;
  return selection.option ? [selection.option] : [];
}

/**
 * Every chosen option in the entity, parents before children
 * (entity/flatten-options). The order is the order of the entity.
 */
export function flattenOptions(entity: ChoiceTree): FlatOption[] {
  const flat: FlatOption[] = [];
  const walk = (selections: StrictSelection[], path: string[]) => {
    for (const selection of selections) {
      for (const option of chosenOptions(selection)) {
        const optionPath = [...path, selection.key, option.key];
        flat.push(option.value === undefined ? { path: optionPath } : { path: optionPath, value: option.value });
        if (option.selections) walk(option.selections, optionPath);
      }
    }
  };
  walk(entity.selections, []);
  return flat;
}

/** The set of chosen option paths (entity/make-path-map). */
export function chosenPaths(flatOptions: FlatOption[]): Set<string> {
  return new Set(flatOptions.map((option) => pathKey(option.path)));
}

/**
 * The options chosen in the selection at `path`, which ends in a selection
 * key (entity/get-option with a selection's actual path). Empty when a
 * parent option is not chosen.
 */
export function optionsAt(entity: ChoiceTree, path: Path): StrictOption[] {
  let selections: StrictSelection[] | undefined = entity.selections;
  for (let i = 0; i < path.length; i += 2) {
    const selection: StrictSelection | undefined = selections?.find((s) => s.key === path[i]);
    if (!selection) return [];
    const options = chosenOptions(selection);
    if (i === path.length - 1) return options;
    selections = options.find((o) => o.key === path[i + 1])?.selections;
  }
  return [];
}

function updateChildOption(selection: StrictSelection, optionKey: string, transform: (option: StrictOption) => StrictOption | null): StrictSelection | null {
  if (selection.option) {
    if (selection.option.key !== optionKey) return null;
    const next = transform(selection.option);
    return next ? { ...selection, option: next } : null;
  }
  if (selection.options) {
    const at = selection.options.findIndex((o) => o.key === optionKey);
    if (at < 0) return null;
    const next = transform(selection.options[at]);
    return next ? { ...selection, options: selection.options.with(at, next) } : null;
  }
  return null;
}

function remapInSelections(selections: readonly StrictSelection[], path: Path, fromKey: string, toKey: string): StrictSelection[] | null {
  if (path.length === 0) return null;
  const [key, optionKey, ...rest] = path;
  const index = selections.findIndex((s) => s.key === key);
  if (index < 0) return null;

  if (path.length === 1) {
    const next = updateChildOption(selections[index], fromKey, (opt) => ({ ...opt, key: toKey }));
    return next ? selections.with(index, next) : null;
  }
  if (rest.length === 0) return null;

  const next = updateChildOption(selections[index], optionKey, (opt) => {
    if (!opt.selections) return null;
    const updated = remapInSelections(opt.selections, rest, fromKey, toKey);
    return updated ? { ...opt, selections: updated } : null;
  });
  return next ? selections.with(index, next) : null;
}

/**
 * Renames chosen option `fromKey` to `toKey` in the selection at `selectionPath`,
 * preserving its `value` and nested `selections` in place. Returns `entity` unchanged
 * if `fromKey === toKey` or `fromKey` is not chosen at `selectionPath`.
 */
export function remapOption<E extends ChoiceTree>(entity: E, selectionPath: Path, fromKey: string, toKey: string): E {
  if (fromKey === toKey || selectionPath.length === 0) return entity;
  const updated = remapInSelections(entity.selections, selectionPath, fromKey, toKey);
  return updated ? { ...entity, selections: updated } : entity;
}

function removeFromLeaf(selection: StrictSelection, optionKey: string): { changed: boolean; next: StrictSelection | null } {
  if (selection.option) {
    if (selection.option.key !== optionKey) return { changed: false, next: selection };
    return { changed: true, next: null };
  }
  if (selection.options) {
    const nextOptions = selection.options.filter((o) => o.key !== optionKey);
    if (nextOptions.length === selection.options.length) return { changed: false, next: selection };
    return { changed: true, next: nextOptions.length === 0 ? null : { key: selection.key, options: nextOptions } };
  }
  return { changed: false, next: selection };
}

function removeInSelections(selections: readonly StrictSelection[], path: Path, optionKey: string): StrictSelection[] | null {
  if (path.length === 0) return null;
  const [key, parentOptionKey, ...rest] = path;
  const index = selections.findIndex((s) => s.key === key);
  if (index < 0) return null;

  if (path.length === 1) {
    const leaf = removeFromLeaf(selections[index], optionKey);
    if (!leaf.changed) return null;
    return leaf.next ? selections.with(index, leaf.next) : selections.toSpliced(index, 1);
  }
  if (rest.length === 0) return null;

  const next = updateChildOption(selections[index], parentOptionKey, (opt) => {
    if (!opt.selections) return null;
    const updated = removeInSelections(opt.selections, rest, optionKey);
    if (!updated) return null;
    if (updated.length === 0) {
      const { selections: _empty, ...withoutSelections } = opt;
      return withoutSelections;
    }
    return { ...opt, selections: updated };
  });
  return next ? selections.with(index, next) : null;
}

/**
 * Removes chosen option `optionKey` at `selectionPath` and prunes any empty
 * parent selection containers. Returns `entity` unchanged if not present.
 */
export function removeOption<E extends ChoiceTree>(entity: E, selectionPath: Path, optionKey: string): E {
  if (selectionPath.length === 0) return entity;
  const updated = removeInSelections(entity.selections, selectionPath, optionKey);
  return updated ? { ...entity, selections: updated } : entity;
}

function restoreInSelections(now: readonly StrictSelection[], earlier: readonly StrictSelection[], path: Path, optionKey: string): StrictSelection[] | null {
  const [key, parentKey, ...rest] = path;
  const place = earlier.findIndex((s) => s.key === key);
  if (place < 0) return null;
  const had = chosenOptions(earlier[place]);
  if (path.length === 1) {
    const at = had.findIndex((o) => o.key === optionKey);
    if (at < 0) return null;
    const current = now.find((s) => s.key === key);
    const others = current ? chosenOptions(current).filter((o) => o.key !== optionKey) : [];
    const restored: StrictSelection = earlier[place].options ? { key, options: others.toSpliced(at, 0, had[at]) } : { key, option: had[at] };
    return now.filter((s) => s.key !== key).toSpliced(place, 0, restored);
  }
  const index = now.findIndex((s) => s.key === key);
  const parent = had.find((o) => o.key === parentKey);
  if (index < 0 || !parent) return null;
  const next = updateChildOption(now[index], parentKey, (opt) => {
    const selections = restoreInSelections(opt.selections ?? [], parent.selections ?? [], rest, optionKey);
    return selections && { ...opt, selections };
  });
  return next ? now.with(index, next) : null;
}

/**
 * Puts the option `optionKey` of `selectionPath` back as `earlier` has it: with its value and its choices, at its place
 * in the selection, and the selection at its place. The other options stay. Returns `entity` unchanged when `earlier`
 * does not have the option.
 */
export function restoreOption<E extends ChoiceTree>(entity: E, earlier: ChoiceTree, selectionPath: Path, optionKey: string): E {
  const restored = restoreInSelections(entity.selections, earlier.selections, selectionPath, optionKey);
  return restored ? { ...entity, selections: restored } : entity;
}

/** Returns true when `path` begins with `prefix`. */
export function startsWithPath(path: Path, prefix: Path): boolean {
  return prefix.length <= path.length && prefix.every((key, i) => path[i] === key);
}

/** Returns all flattened chosen options whose `path` starts with `prefixPath`. */
export function picksUnder(entity: ChoiceTree, prefixPath: Path): FlatOption[] {
  return flattenOptions(entity).filter((option) => startsWithPath(option.path, prefixPath));
}

/**
 * The paths of the picks that `before` has and `after` does not, in the order of `before`. A pick that `before` has two
 * times is there two times when both go, and one time when one goes.
 */
export function removedPicks(before: ChoiceTree, after: ChoiceTree): string[][] {
  const left = new Map<string, number>();
  for (const { path } of flattenOptions(after)) left.set(pathKey(path), (left.get(pathKey(path)) ?? 0) + 1);
  return flattenOptions(before).flatMap(({ path }) => {
    const count = left.get(pathKey(path)) ?? 0;
    left.set(pathKey(path), count - 1);
    return count > 0 ? [] : [path];
  });
}

/** The paths without those under another path of the list: a pick stands for the picks under it. */
export const topPicks = (paths: readonly string[][]): string[][] =>
  paths.filter((path) => !paths.some((other) => other.length < path.length && startsWithPath(path, other)));
