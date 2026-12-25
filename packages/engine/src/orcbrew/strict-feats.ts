// The feats of an old strict entity. The old engine keeps the feats of every
// source in one selection at the root, and this engine has a feat selection
// under each source. Spec: docs/design/2014-engine.md ("Merged
// self-describing selections" and "Legacy DMV character and magic-item
// import/export").

import type { AvailableSelection } from "../core/availability.ts";
import { optionsAt, removeOption } from "../core/entity.ts";
import { setChosenOption } from "../core/mutations.ts";
import type { Entity2014 } from "../rules2014/built.ts";
import { recordsOf2014 } from "../rules2014/content.ts";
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

/**
 * The entity with each feat of the root, and the picks under it, in the first open feat selection that has it as an
 * option. A feat that no content has goes in the first open one: its pack can come back. A feat that no open selection
 * can take stays at the root. A feat can open one more feat selection, so the selections are read again after each move.
 */
export function placeRootFeats(entity: Entity2014, options: EvaluateOptions2014): Entity2014 {
  const known = new Set(recordsOf2014(contentFor2014(options), "feats").map(({ key }) => key));
  return optionsAt(entity, ROOT).reduce((next, feat) => {
    const target = openFeatSelections(next, options).find((selection) => !known.has(feat.key) || has(selection, feat.key));
    return target ? setChosenOption(removeOption(next, ROOT, feat.key), target.actualPath, feat, target.multiselect) : next;
  }, entity);
}
