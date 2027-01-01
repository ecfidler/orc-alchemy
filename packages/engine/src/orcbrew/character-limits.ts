// What the content says of a character: the keys that it does not have, and
// the limits of the play state. The importer reads a play state with them,
// and so does the app at each change of a character.
// Spec: docs/design/2014-engine.md ("Legacy DMV character and magic-item
// import/export").

import { formWithinLimits } from "../play/form.ts";
import { withinLimits2014 } from "../play/limits.ts";
import type { PlayState, StoredPlay } from "../play/state.ts";
import type { Built2014, Entity2014 } from "../rules2014/built.ts";
import type { Evaluation2014 } from "../rules2014/evaluate.ts";
import { itemCountId2014, storedItemFlags2014 } from "../rules2014/item-facts.ts";
import { contentFor2014, type EvaluateOptions2014 } from "../rules2014/options.ts";
import { withValidForm } from "./play-form.ts";
import { type SpentCount, spentCountsOf } from "./spent-ids.ts";
import { type UnresolvedKey, type UnresolvedKind, unresolvedOf } from "./unresolved.ts";

/** The missing kinds that change no limit of the play state. */
const NO_LIMITS_FROM: ReadonlySet<UnresolvedKind> = new Set(["item", "option", "background"]);

/** What a character has not, and the limits of its play state. */
export interface CharacterLimits {
  /** The keys that neither the packs nor the custom content have. */
  unresolved: UnresolvedKey[];
  /** False when a class, a subclass, a race, a subrace or a feat of the character is missing: the limits are not known. */
  hasLimits: boolean;
  /** Each count that the character can spend. */
  counts: SpentCount[];
}

/** The limits of an evaluated character. `options` are the ones of the evaluation. */
export function characterLimits(entity: Entity2014, evaluation: Evaluation2014, options: EvaluateOptions2014): CharacterLimits {
  const unresolved = unresolvedOf(entity, evaluation);
  const items = new Set([...storedItemFlags2014(entity).keys()].map((identity) => itemCountId2014(identity)));
  return {
    unresolved,
    hasLimits: unresolved.every(({ kind }) => NO_LIMITS_FROM.has(kind)),
    counts: spentCountsOf(evaluation.built, contentFor2014(options), items),
  };
}

/**
 * The play state of a record as the character has it: full hit points as a number, and no count above a known limit. The
 * limits of a form are always known, because it has its stat block. A form that is not valid reads as no form.
 */
export function readStoredPlay(stored: StoredPlay, built: Built2014, { hasLimits, counts }: Omit<CharacterLimits, "unresolved">): PlayState {
  const { form, ...normal } = withValidForm(stored);
  const play: PlayState = {
    ...normal,
    currentHp: stored.currentHp ?? built.maxHitPoints,
    ...(form && { form: formWithinLimits(form, stored.exhaustion) }),
  };
  if (!hasLimits) return play;
  const amounts = new Map(counts.flatMap(({ id, amount }) => (amount === undefined ? [] : [[id, amount] as const])));
  return withinLimits2014(play, { ...built, amounts });
}
