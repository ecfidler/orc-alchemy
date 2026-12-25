// The feats of an old strict entity. The old engine keeps the feats of every
// source in one selection at the root, and this engine has a feat selection
// under each source. Spec: docs/design/2014-engine.md ("Merged
// self-describing selections" and "Legacy DMV character and magic-item
// import/export").

import type { AvailableSelection } from "../core/availability.ts";
import { optionsAt, removeOption, type StrictOption } from "../core/entity.ts";
import { setChosenOption } from "../core/mutations.ts";
import type { Entity2014 } from "../rules2014/built.ts";
import { findRecord2014, recordsOf2014 } from "../rules2014/content.ts";
import { evaluate2014 } from "../rules2014/evaluate.ts";
import { contentFor2014, type EvaluateOptions2014 } from "../rules2014/options.ts";

const ROOT = ["feats"];

/** The order in which the old app names the sources of the feats. A source at another place comes after them. */
const SOURCES = ["class", "background", "race"];

const rankOf = ({ actualPath: [source] }: AvailableSelection) => (SOURCES.includes(source) ? SOURCES.indexOf(source) : SOURCES.length);

const has = ({ options }: AvailableSelection, key: string) => options.some((option) => option.key === key);

/** The feat selections of the sources that have a pick to make, in the order in which they open: the levels first to last, then the others. */
function openFeatSelections(entity: Entity2014, options: EvaluateOptions2014): AvailableSelection[] {
  return evaluate2014(entity, options)
    .selections.filter(({ tags, actualPath, remaining }) => tags.includes("feats") && actualPath.length > ROOT.length && remaining > 0)
    .sort((a, b) => rankOf(a) - rankOf(b));
}

/** The key in `values.other` of the feats that the conversion could not place, while a class of the character has no record. */
export const UNPLACED_FEATS = "orc-alchemy.content/unplaced-feats";

const unplacedOf = ({ values }: Entity2014): string[] => {
  const marked = values?.other?.[UNPLACED_FEATS];
  return Array.isArray(marked) ? marked.filter((key): key is string => typeof key === "string") : [];
};

/** The entity with the mark for these feats. With no feat, the mark goes. */
function withUnplaced(entity: Entity2014, feats: readonly string[]): Entity2014 {
  const { [UNPLACED_FEATS]: _mark, ...other } = entity.values?.other ?? {};
  const next = feats.length > 0 ? { ...other, [UNPLACED_FEATS]: [...feats] } : other;
  const { other: _other, ...known } = entity.values ?? {};
  const values = { ...known, ...(Object.keys(next).length > 0 ? { other: next } : {}) };
  const { values: _values, ...rest } = entity;
  return { ...rest, ...(Object.keys(values).length > 0 ? { values } : {}) };
}

/** True when each class of the character has a record: then each feat selection of its levels is there. */
function hasEachClass(entity: Entity2014, options: EvaluateOptions2014): boolean {
  const content = contentFor2014(options);
  return optionsAt(entity, ["class"]).every(({ key }) => findRecord2014(content, "classes", key) !== undefined);
}

/**
 * The entity with each of these feats of the root, and the picks under it, in the first open feat selection that has it
 * as an option. A feat that no content has goes in the first open one: its pack can come back. A feat that no open
 * selection can take stays at the root. A feat can open one more feat selection, so the selections are read again after
 * each move.
 */
function placeFeats(entity: Entity2014, feats: readonly StrictOption[], options: EvaluateOptions2014): Entity2014 {
  const known = new Set(recordsOf2014(contentFor2014(options), "feats").map(({ key }) => key));
  return feats.reduce((next, feat) => {
    const target = openFeatSelections(next, options).find((selection) => !known.has(feat.key) || has(selection, feat.key));
    return target ? setChosenOption(removeOption(next, ROOT, feat.key), target.actualPath, feat, target.multiselect) : next;
  }, entity);
}

/**
 * The entity of the conversion with the feats of the root in their places (placeFeats). While a class of the character
 * has no record, the feats that stay at the root get a mark, and placeMarkedFeats places them later.
 */
export function placeRootFeats(entity: Entity2014, options: EvaluateOptions2014): Entity2014 {
  const placed = placeFeats(entity, optionsAt(entity, ROOT), options);
  const left = optionsAt(placed, ROOT).map(({ key }) => key);
  return left.length === 0 || hasEachClass(placed, options) ? placed : withUnplaced(placed, left);
}

/**
 * A converted entity with its marked feats in their places, and without the mark, when each class has a record now. An
 * entity with no mark, or with a class that has no record, stays as it is: a feat at the root with no mark can be one
 * that the player added beyond the rules.
 */
export function placeMarkedFeats(entity: Entity2014, options: EvaluateOptions2014): Entity2014 {
  const marked = unplacedOf(entity);
  if (marked.length === 0 || !hasEachClass(entity, options)) return entity;
  const feats = optionsAt(entity, ROOT).filter(({ key }) => marked.includes(key));
  return withUnplaced(placeFeats(entity, feats, options), []);
}
