// The spent counts by id (ORC-467, docs/design/features-and-traits.md, "The
// record" and "Spent uses move to the id"): the key
// orc-alchemy.play/spent holds a map of the id of a count to the number of
// its uses that are spent. The id is the one of the engine: of a feature, a
// resource, an item or a spell with uses of its own. Only this file reads and
// writes the key.
//
// An older record has other ids for the features ("class/fighter/Second
// Wind"), or the old key orc-alchemy.play/uses-spent (play.ts), which counts
// by unit and name. The engine reads each of them (character-2014.ts). The
// first write moves the record: it writes all counts by the ids of the engine
// and removes the old key. Opening the sheet writes nothing.
import { isMap } from "./content.ts";
import type { Engine, StrictEntity } from "./engine.ts";
import { count, escapeKey, removeOldUses, stored, unescapeKey } from "./play.ts";

/** The key, as setValue takes it. */
const SPENT = "orc-alchemy.play/spent";

/** Spent counts, as id to the number spent. Only counts above 0 are in it. */
export type SpentCounts = ReadonlyMap<string, number>;

/**
 * The spent counts by id. A value that is not a map gives no count, and an
 * entry that is not a count above 0 is left out. An id that no feature has
 * now stays in it. A count is as stored: the sheet shows it against the
 * amount of the feature.
 */
export function spentCounts(entity: StrictEntity): SpentCounts {
  const value = stored(entity, SPENT);
  const spent = new Map<string, number>();
  if (!isMap(value)) return spent;
  for (const [id, n] of Object.entries(value)) if (count(n) > 0) spent.set(unescapeKey(id), n as number);
  return spent;
}

/**
 * Writes the spent counts by id and removes the old key, in one change. The
 * value replaces the full map. An id with 0 spent is left out; with none at
 * all the key goes.
 */
export function setSpentCounts(e: Engine, entity: StrictEntity, spent: SpentCounts) {
  const entries = [...spent].filter(([, n]) => count(Math.trunc(n)) > 0).map(([id, n]) => [escapeKey(id), Math.trunc(n)]);
  return e.setValue(removeOldUses(e, entity), SPENT, Object.fromEntries(entries));
}
