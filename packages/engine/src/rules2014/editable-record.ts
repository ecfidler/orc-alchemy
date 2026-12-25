// Editable copies of built-in and pack records for the character's own custom
// layer (ORC-139, docs/design/2014-engine.md § Custom Origin and editable
// built-in records).

import type { RaceRecord2014, Records2014, SubraceRecord2014 } from "../format/srd51-schema.ts";
import { getRecord2014 } from "./evaluate.ts";
import type { EvaluateOptions2014 } from "./options.ts";
import { moveRefs2014, optionPath2014 } from "./record-refs.ts";

/** The record types that a player can copy and edit. */
export type EditableRecordType2014 = "races" | "subraces" | "backgrounds" | "feats";

/** The key and the name of a copy that stands next to its original. */
export interface EditableRecordIdentity2014 {
  key: string;
  name: string;
}

/**
 * A deep copy of the record that `options` resolve for `key`, or undefined when
 * there is none. In `characterCustom` under the same key, it takes the place of
 * the original. With `as`, the copy has that key and name and stands next to the
 * original. A race copy then names its original in `copyOf`, so it offers the
 * subraces of the original. `parentKey` is the race of a subrace, for two
 * races that have a subrace with the same key.
 */
export function editableRecord2014<T extends EditableRecordType2014>(
  type: T,
  key: string,
  options?: EvaluateOptions2014,
  as?: EditableRecordIdentity2014,
  parentKey?: string,
): Records2014[T] | undefined {
  const record = getRecord2014(type, key, options, parentKey);
  if (!record) return undefined;
  const copy = structuredClone(record);
  if (!as) return copy;
  const raceKey = (record as SubraceRecord2014).raceKey;
  moveRefs2014(copy, optionPath2014(type, record.key, raceKey), optionPath2014(type, as.key, raceKey));
  copy.key = as.key;
  copy.name = as.name;
  if (type === "races" && as.key !== record.key) {
    const race = copy as RaceRecord2014;
    // A copy of a copy names the first race: the one between them can leave the character's custom layer.
    race.copyOf ??= record.key;
  }
  return copy;
}
