// The replacement of a known spell or an invocation at a new level (ORC-599, docs/design/level-up.md "Replacing a spell
// or an invocation"). The engine allows any number at any time, so the limit and the lists are rules of the app.
//
// A replacement is in the draft only when it has its two sides. The caller holds the draft with its replacements
// (LevelUpDraft), and gives the replacements to levelUpChoices too, which then keeps them apart from the new picks.

import { type BuilderOption, type BuilderSelection, type BuilderStep, treeNodes } from "./builder.ts";
import type { Content, Engine, StrictEntity } from "./engine.ts";
import { type LevelUpState, type Replacement, type ReplacementKind, replacedReason } from "./level-up.ts";
import { byPath, homes, pathKey } from "./picks-over-max.ts";
import type { RemovedRow } from "./removed-picks.ts";
import { pickSources, topSources, unavailableOptions } from "./selection-control.ts";
import { keyOf, OPTION, OPTIONS, optionsOf, rootOf, SELECTIONS, type StrictNode, selectionsOf } from "./strict.ts";

interface KindRule {
  kind: ReplacementKind;
  /** The number of replacements for each level, in all the lists of the kind. */
  limit: number;
  /** Whether a list of the class has picks of the kind, by the last key of its path. */
  isList: (key: string) => boolean;
}

// The engine gives "spells-known" in the key of each list of known spells: bard-spells-known, that of a homebrew class,
// and the two lists of a homebrew fighter or rogue subclass (spells-known-any-school). Cantrips, Magical Secrets,
// Metamagic and Mystic Arcanum have other keys.
const KINDS: KindRule[] = [
  { kind: "spell", limit: 1, isList: (key) => key.includes("spells-known") },
  { kind: "invocation", limit: 1, isList: (key) => key === "eldritch-invocations" },
];

/** A list in which the level can replace a pick, with the sides picked so far. */
export interface ReplacementList extends Replacement {
  /** The options of the old side: the picks from before the level. */
  known: BuilderOption[];
  /** The options of the new side: those of the list at the new level. replacementLocks gives the ones that cannot be picked. */
  options: BuilderOption[];
  /** True when another list of the kind has the replacement of the level, so this one takes no pick. */
  closed: boolean;
}

/** The draft of the popup with its replacements. */
export interface LevelUpDraft {
  entity: StrictEntity;
  replacements: Replacement[];
}

/** The options with one of them picked or none, and with no selections: what a pick opens is a choice of the level. */
const sideOptions = (options: BuilderOption[], picked: string | null) =>
  options.map((o): BuilderOption => ({ ...o, selected: o.key === picked, selections: [] }));

/**
 * The lists of the class in which the level can replace a pick: those with a pick from before the level. That leaves
 * out a new class, and it gives the first level of each class with no table. A spellbook, which has no maximum, only
 * grows. A list with too many picks has no room for the new one. `replacements` are those of the draft.
 *
 * A new side with no old side can become a new pick of the level through the list of new spells. The pick of the level
 * then wins: the new side is null here, and thus in the next pickReplacement.
 */
export function replacementLists(before: BuilderStep[], after: BuilderStep[], classKey: string, replacements: Replacement[]): ReplacementList[] {
  const old = byPath(before);
  const nodes = after.filter(({ name }) => name === "Spells").flatMap(({ selections }) => treeNodes(selections, { picked: true }));
  const lists = nodes.flatMap((node): ReplacementList[] => {
    const path = node.actualPath;
    const rule = KINDS.find(({ isList }) => isList(path.at(-1)!));
    if (rule === undefined || path[0] !== "class" || path[1] !== classKey) return [];
    if (node.max === null || node.selected.length > node.max) return [];
    const had = old.get(pathKey(path))?.selected ?? [];
    const known = node.options.filter(({ key }) => had.includes(key));
    if (known.length === 0) return [];
    const made = replacements.find((r) => pathKey(r.path) === pathKey(path));
    const goes = made?.old ?? null;
    const comes = made?.next ?? null;
    const next = goes === null && comes !== null && nodes.some(({ selected }) => selected.includes(comes)) ? null : comes;
    return [{ kind: rule.kind, path, old: goes, next, known: sideOptions(known, goes), options: sideOptions(node.options, next), closed: false }];
  });
  const isUsed = (list: ReplacementList) => list.old !== null || list.next !== null;
  return lists.map((list) => {
    const others = lists.filter((other) => other !== list && other.kind === list.kind && isUsed(other));
    return { ...list, closed: others.length >= KINDS.find(({ kind }) => kind === list.kind)!.limit };
  });
}

/**
 * The options that cannot be the new side, with their reasons, by option key: the pick that goes, a pick that the list
 * has, also a new one of the level, and else the reason of the builder. A full list refuses each option, which is no
 * reason, so the engine gets a draft with one pick of the list less. It dry-runs each option: the caller asks when the
 * list opens, and keeps the answer for the draft.
 */
export function replacementLocks(e: Engine, draft: LevelUpState, list: ReplacementList, content: Content): Map<string, string> {
  const { kind, path, old, next } = list;
  const node = byPath(draft.steps).get(pathKey(path))!;
  const has = (key: string) => key !== next && node.selected.includes(key);
  const reasons = new Map(
    node.options.filter(({ key }) => key === old || has(key)).map(({ key }) => [key, key === old ? replacedReason(kind) : `You know this ${kind} already.`]),
  );
  const less = old === null ? list.known.at(-1)!.key : (next ?? old);
  const entity = e.deselect(draft.entity, path, less, content) as StrictEntity;
  const input = { engine: e, entity, built: draft.built, content, tops: topSources(draft.steps), picks: pickSources(draft.steps) };
  const asked: BuilderSelection = { ...node, selected: [], options: list.options.filter(({ key }) => key !== next && !reasons.has(key)) };
  return new Map([...reasons, ...unavailableOptions(input, asked)]);
}

/** The node with its selection `path` changed by `change`, which gets the node that has it. `path` ends with a selection key. */
function changeOwner(node: StrictNode, path: string[], change: (owner: StrictNode) => StrictNode): StrictNode {
  const [selectionKey, optionKey, ...rest] = path;
  if (optionKey === undefined) return change(node);
  const inside = (option: StrictNode) => (keyOf(option) === optionKey ? changeOwner(option, rest, change) : option);
  const selections = selectionsOf(node).map((selection) => {
    if (keyOf(selection) !== selectionKey) return selection;
    const options = optionsOf(selection).map(inside);
    return OPTION in selection ? { ...selection, [OPTION]: options[0] } : { ...selection, [OPTIONS]: options };
  });
  return { ...node, [SELECTIONS]: selections };
}

/**
 * The draft without the replacement of the list: the old pick is back in its place with all that was under it, and the
 * new picks of the level stay. The engine cannot do this, because a select gives an empty pick at the end of the list.
 */
function withoutReplacement(before: StrictEntity, draft: StrictEntity, { path, old, next }: Replacement): StrictEntity {
  if (old === null || next === null) return draft;
  const listKey = path.at(-1);
  // The owner of the list before the level, which the walk gives.
  let owner: StrictNode = {};
  changeOwner(rootOf(before), path, (node) => {
    owner = node;
    return node;
  });
  const listAt = selectionsOf(owner).findIndex((s) => keyOf(s) === listKey);
  const picks = optionsOf(selectionsOf(owner)[listAt]);
  const at = picks.findIndex((o) => keyOf(o) === old);
  return changeOwner(rootOf(draft), path, (node) => {
    const list = selectionsOf(node).find((s) => keyOf(s) === listKey)!;
    const options = optionsOf(list).filter((o) => keyOf(o) !== next);
    options.splice(at, 0, picks[at]);
    // A list with one pick went with it, and came back as the last selection.
    const selections = selectionsOf(node).filter((s) => s !== list);
    selections.splice(listAt, 0, { ...list, [OPTIONS]: options });
    return { ...node, [SELECTIONS]: selections };
  });
}

const otherReplacements = ({ replacements }: LevelUpDraft, { path }: Replacement) => replacements.filter((r) => pathKey(r.path) !== pathKey(path));

/**
 * The draft with a side of the replacement picked or changed. Nothing changes in the entity until both sides have a
 * pick. The old pick then goes first, because a full list refuses the new one. A new side that the engine refuses goes
 * back to null. `before` is the character before the level. The caller gives no list that is closed, and no option of
 * replacementLocks.
 */
export function pickReplacement(
  e: Engine,
  before: StrictEntity,
  draft: LevelUpDraft,
  list: ReplacementList,
  side: { old: string } | { next: string },
  content: Content,
): LevelUpDraft {
  const { kind, path } = list;
  const { old, next } = { old: list.old, next: list.next, ...side };
  const entity = withoutReplacement(before, draft.entity, list);
  const result = (to: StrictEntity, comes: string | null): LevelUpDraft => ({
    entity: to,
    replacements: [...otherReplacements(draft, list), { kind, path, old, next: comes }],
  });
  if (old === null || next === null) return result(entity, next);
  const less = e.deselect(entity, path, old, content) as StrictEntity;
  try {
    return result(e.select(less, path, next, content) as StrictEntity, next);
  } catch {
    return result(entity, null);
  }
}

/** The draft as it would be without the replacement of the list ("Keep the old spell"). */
export const keepOldPick = (before: StrictEntity, draft: LevelUpDraft, list: ReplacementList): LevelUpDraft => ({
  entity: withoutReplacement(before, draft.entity, list),
  replacements: otherReplacements(draft, list),
});

/**
 * The picks under a pick of a list, as the rows of the question of the builder (ChangeQuestion): "This removes these
 * picks:". For the old side, `steps` are those before the level. For a new side that the user changes, they are those
 * of the draft.
 */
export function picksUnder(steps: BuilderStep[], list: ReplacementList, key: string): RemovedRow[] {
  const under = pathKey([...list.path, key, ""]);
  return [...homes(steps)]
    .filter(([node]) => node.selected.length > 0 && pathKey(node.actualPath).startsWith(under))
    .map(([node, place]) => ({ place, selection: node.name, picks: node.selected.map((pick) => node.options.find((o) => o.key === pick)?.name ?? pick) }));
}
