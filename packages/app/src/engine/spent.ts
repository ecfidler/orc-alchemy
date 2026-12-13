// The spent counts by id (ORC-467, docs/design/features-and-traits.md, "The
// record" and "Spent uses move to the id"): the key
// orc-alchemy.play/spent holds a map of the id of a feature to the number of
// its uses that are spent. Each feature has its own count, also when another
// feature has the same name and unit. Only this file reads and writes the
// key; importOldUsesSpent (play.ts) checks only that a record has it.
//
// A record that the app saved before ORC-467 has the old key
// orc-alchemy.play/uses-spent (play.ts) and not this key. The read then takes
// the count of a feature from the old key, by its unit and name. The first
// write moves the record: it writes this key with the count of each feature
// that the character has now, and removes the old key. Opening the sheet
// writes nothing. A resource (resources/sheet-resources.ts) reads its count with resourceSpent.
import { isMap, strictValues, tag } from "./content.ts";
import type { Engine, StrictEntity } from "./engine.ts";
import { count, escapeKey, featureUsesSpent, setUsesSpent, stored, unescapeKey } from "./play.ts";

/** The key, as setValue takes it. */
const SPENT = "orc-alchemy.play/spent";

/** Spent counts, as id to the number spent. Only counts above 0 are in it. */
export type SpentCounts = ReadonlyMap<string, number>;

/** A feature with uses, as the spent counts need it: its id, and its unit and name as built gives them (the old key). */
export interface SpentFeature {
  id: string;
  units: string | null;
  name: string;
}

/** True when the record has the key of the counts by id, also with a value that is not valid. */
const hasSpentKey = (entity: StrictEntity) => tag(SPENT) in strictValues(entity);

/**
 * The spent counts by id. A value that is not a map gives no count, and an
 * entry that is not a count above 0 is left out. An id that no feature has
 * now stays in it. A count is as stored: use featureSpent for a count
 * against the amount of a feature.
 */
export function spentCounts(entity: StrictEntity): SpentCounts {
  const value = stored(entity, SPENT);
  const spent = new Map<string, number>();
  if (!isMap(value)) return spent;
  for (const [id, n] of Object.entries(value)) if (count(n) > 0) spent.set(unescapeKey(id), n as number);
  return spent;
}

/**
 * The spent uses of one feature: from the counts by id, or, when the record
 * has no counts by id, from the old key by its unit and name. With `amount`,
 * a count above it reads as the amount ("all spent"); the stored count stays.
 */
export function featureSpent(entity: StrictEntity, feature: SpentFeature, amount?: number): number {
  if (!hasSpentKey(entity)) return featureUsesSpent(entity, feature.units, feature.name, amount);
  return count(spentCounts(entity).get(feature.id), amount);
}

/**
 * The counts that a write starts from, as a copy that the caller can change.
 * With the key of the counts by id: all its counts, also of an id that no
 * feature has now. Without it: the count of the old key of each of
 * `features`, the features with uses that the character has now. A count of
 * the old key for a feature that the character does not have now does not
 * move.
 */
export function spentToWrite(entity: StrictEntity, features: readonly SpentFeature[]): Map<string, number> {
  if (hasSpentKey(entity)) return new Map(spentCounts(entity));
  const spent = new Map<string, number>();
  for (const feature of features) {
    // Two features with one id (the engine features of a shared count) move the larger of their old counts.
    const n = featureUsesSpent(entity, feature.units, feature.name);
    if (n > (spent.get(feature.id) ?? 0)) spent.set(feature.id, n);
  }
  return spent;
}

/**
 * The spent count of a resource (features-and-traits.md, "Spent uses move to the id"): from the counts by id, by the
 * id of its count, or, when the record has no counts by id, from the old key of the engine features that the
 * resource replaces. `replaced` holds the unit and the name of each of them that had uses; give each the id of the
 * count, so that spentToWrite moves the same count.
 *
 * A shared count (the Channel Divinity of a cleric and a paladin) has two replaced features. Before ORC-467 the two
 * had one old key, the unit "rest" and the name "Channel Divinity", thus one old count; the read takes the larger
 * of their old counts, which is that one count. A replaced feature with no uses (Ki) had no old count.
 */
export function resourceSpent(entity: StrictEntity, id: string, replaced: readonly SpentFeature[], amount?: number): number {
  if (hasSpentKey(entity)) return count(spentCounts(entity).get(id), amount);
  return Math.max(0, ...replaced.map((feature) => featureUsesSpent(entity, feature.units, feature.name, amount)));
}

/**
 * Writes the spent counts by id and removes the old key, in one change. The
 * value replaces the full map, so start from spentToWrite. An id with 0
 * spent is left out; with none at all the key goes.
 */
export function setSpentCounts(e: Engine, entity: StrictEntity, spent: SpentCounts) {
  const entries = [...spent].filter(([, n]) => count(Math.trunc(n)) > 0).map(([id, n]) => [escapeKey(id), Math.trunc(n)]);
  return e.setValue(setUsesSpent(e, entity, new Map()), SPENT, Object.fromEntries(entries));
}

/**
 * Writes the spent uses of one feature by its id: the write of a use bubble
 * and of a cast. `features` are the features with uses of the sheet, for the
 * move of an old record. 0 or less removes the entry of the id.
 */
export function setFeatureSpent(e: Engine, entity: StrictEntity, features: readonly SpentFeature[], id: string, spent: number) {
  return setSpentCounts(e, entity, spentToWrite(entity, features).set(id, spent));
}
