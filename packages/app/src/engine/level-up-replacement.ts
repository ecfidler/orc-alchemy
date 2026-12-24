// The replacement of a known spell or an invocation at a new level (ORC-599, docs/design/level-up.md "Replacing a spell
// or an invocation"). The engine allows any number at any time, so the limit and the lists are rules of the app.
//
// A replacement is in the draft only when it has its two sides. The caller holds the draft with its replacements
// (LevelUpDraft), and gives the replacements to levelUpChoices too, which then keeps them apart from the new picks.

import { type BuilderOption, type BuilderSelection, type BuilderStep, treeNodes } from "./builder.ts";
import { INVOCATIONS_KEY } from "./class-choices.ts";
import type { Content, Engine, StrictEntity } from "./engine.ts";
import { type LevelUpState, type Replacement, type ReplacementKind, replacedReason } from "./level-up.ts";
import { byPath, pathKey } from "./picks-over-max.ts";
import { changeOptionAt, findOption } from "./reconcile.ts";
import { type RemovedRow, rowsOf } from "./removed-picks.ts";
import { pickSources, topSources, unavailableOptions } from "./selection-control.ts";
import type { Replaced } from "./sheet-changes-spells.ts";
import { splitLevelPrefix } from "./spells.ts";
import { keyOf, OPTIONS, optionsOf, rootOf, SELECTIONS, type StrictNode, selectionsOf } from "./strict.ts";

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
  { kind: "invocation", limit: 1, isList: (key) => key === INVOCATIONS_KEY },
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

/** The draft after a pick. */
export interface PickedReplacement extends LevelUpDraft {
  /** The message of the engine when it refused the new side, which is then null. */
  refused?: string;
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
 * then wins: the new side is null here, and thus in the next pickReplacement. keptReplacements takes it out of the draft.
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
 * The replacements of the draft without each new side that became a new pick of the level. So it does not come back when
 * the user removes that pick. With no such side, it is the same array. `lists` are the replacementLists of the draft.
 */
export function keptReplacements(lists: ReplacementList[], replacements: Replacement[]): Replacement[] {
  const taken = (r: Replacement) => r.next !== null && lists.some((list) => pathKey(list.path) === pathKey(r.path) && list.next === null);
  return replacements.some(taken) ? replacements.map((r) => (taken(r) ? { ...r, next: null } : r)) : replacements;
}

/**
 * The options that cannot be the new side, with their reasons, by option key: the pick that goes, a pick that the list
 * has, also a new one of the level, and else the reason of the builder. A full list refuses each option, which is no
 * reason, so the engine gets a draft with one pick of the list less. It dry-runs each
 * invocation, and each spell that the character knows: the caller asks when the list opens, and keeps the answer for
 * the draft.
 */
export function replacementLocks(e: Engine, after: LevelUpState, list: ReplacementList, content: Content): Map<string, string> {
  const { kind, path, old, next } = list;
  const node = byPath(after.steps).get(pathKey(path))!;
  const has = (key: string) => key !== next && node.selected.includes(key);
  const reasons = new Map(
    node.options.filter(({ key }) => key === old || has(key)).map(({ key }) => [key, key === old ? replacedReason(kind) : `You know this ${kind} already.`]),
  );
  const less = old === null ? list.known.at(-1)!.key : (next ?? old);
  const entity = e.deselect(after.entity, path, less, content) as StrictEntity;
  const input = { engine: e, entity, built: after.built, content, tops: topSources(after.steps), picks: pickSources(after.steps) };
  const asked: BuilderSelection = { ...node, selected: [], options: list.options.filter(({ key }) => key !== next && !reasons.has(key)) };
  return new Map([...reasons, ...unavailableOptions(input, asked)]);
}

/**
 * The draft without the replacement of the list: the old pick is back in its place with all that was under it, and the
 * new picks of the level stay. The engine cannot do this, because a select gives an empty pick at the end of the list.
 */
function withoutReplacement(before: StrictEntity, draft: StrictEntity, { path, old, next }: Replacement): StrictEntity {
  if (old === null || next === null) return draft;
  const listKey = path.at(-1);
  const ownerPath = path.slice(0, -1);
  const were = selectionsOf(findOption(rootOf(before), ownerPath)!);
  const listAt = were.findIndex((s) => keyOf(s) === listKey);
  const picks = optionsOf(were[listAt]);
  const at = picks.findIndex((o) => keyOf(o) === old);
  const withOld = (owner: StrictNode): StrictNode => {
    const list = selectionsOf(owner).find((s) => keyOf(s) === listKey)!;
    const options = optionsOf(list).filter((o) => keyOf(o) !== next);
    options.splice(at, 0, picks[at]);
    // A list with one pick went with it, and came back as the last selection.
    const selections = selectionsOf(owner).filter((s) => s !== list);
    selections.splice(listAt, 0, { ...list, [OPTIONS]: options });
    return { ...owner, [SELECTIONS]: selections };
  };
  return changeOptionAt(rootOf(draft), ownerPath, withOld, () => {
    throw new Error(`The draft has no ${ownerPath.join(" / ")}`);
  });
}

/** One side of a replacement, with the option that the user picked for it. */
export type ReplacementSide = { old: string } | { next: string };

const otherReplacements = ({ replacements }: LevelUpDraft, { path }: Replacement) => replacements.filter((r) => pathKey(r.path) !== pathKey(path));

/**
 * The draft with a side of the replacement picked or changed. Nothing changes in the entity until both sides have a
 * pick. The old pick then goes first, because a full list refuses the new one. A new side that the engine refuses goes
 * back to null, with the message in `refused`. `before` is the character before the level. The caller gives no list that is closed, and no option of
 * replacementLocks.
 */
export function pickReplacement(
  e: Engine,
  before: StrictEntity,
  draft: LevelUpDraft,
  list: ReplacementList,
  side: ReplacementSide,
  content: Content,
): PickedReplacement {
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
  } catch (error) {
    return { ...result(entity, null), refused: error instanceof Error ? error.message : String(error) };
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
function replacementRows(steps: BuilderStep[], list: ReplacementList, key: string): RemovedRow[] {
  const under = pathKey([...list.path, key, ""]);
  const paths = [...byPath(steps).values()]
    .filter(({ actualPath }) => pathKey(actualPath).startsWith(under))
    .flatMap(({ actualPath, selected }) => selected.map((pick) => [...actualPath, pick]));
  return rowsOf(paths, steps, null);
}

/** The question before a change of a replacement that takes picks of the user: "Replace Book of Ancient Secrets with Devil's Sight?". */
export interface ReplacementQuestion {
  /** The name of the pick that goes, and of the one in its place. */
  goes: string;
  comes: string;
  rows: RemovedRow[];
}

/**
 * The question before a side is picked, or before the replacement is taken back (`side` null); null when no pick under
 * another one goes. The picks under the old side go when the replacement gets its two sides. Those under a new side go
 * with it, and also with another old side, because the new side is then picked again. `before` and `draft` are the steps
 * of the character before the level and of the draft.
 */
export function replacementQuestion(
  before: BuilderStep[],
  draft: BuilderStep[],
  list: ReplacementList,
  side: ReplacementSide | null,
): ReplacementQuestion | null {
  const now = { old: list.old, next: list.next };
  const to = side === null ? { old: null, next: null } : { ...now, ...side };
  const wasMade = now.old !== null && now.next !== null;
  const nameOf = (key: string) => optionName(list, key);
  if (wasMade && to.old === now.old && to.next === now.next) return null;
  const underNext = wasMade ? replacementRows(draft, list, now.next!) : [];
  // The old side stays out, or it comes back.
  if (to.old === null || to.next === null) return underNext.length === 0 ? null : { goes: nameOf(now.next!), comes: nameOf(now.old!), rows: underNext };
  if (wasMade && to.old === now.old) return underNext.length === 0 ? null : { goes: nameOf(now.next!), comes: nameOf(to.next), rows: underNext };
  const rows = [...replacementRows(before, list, to.old), ...underNext];
  return rows.length === 0 ? null : { goes: nameOf(to.old), comes: nameOf(to.next), rows };
}

/** The name of the option of a list, without the level that a spell has in some lists; the key for an option that is not there. */
export const optionName = (selection: Pick<BuilderSelection, "options"> | undefined, key: string) =>
  splitLevelPrefix(selection?.options.find((option) => option.key === key)?.name ?? key).name;

/** The replacements that have their two picks, with the names of the picks. `steps` are the steps of the draft. */
export function replacedPicks(steps: BuilderStep[], replacements: readonly Replacement[]): Replaced[] {
  const complete = replacements.flatMap(({ kind, path, old, next }) => (old === null || next === null ? [] : [{ kind, path: pathKey(path), old, next }]));
  if (complete.length === 0) return [];
  const nodes = byPath(steps);
  return complete.map(({ kind, path, old, next }) => {
    const named = (key: string) => ({ key, name: optionName(nodes.get(path), key) });
    return { kind, old: named(old), now: named(next) };
  });
}
