// The play state of the sheet (ORC-313, docs/design/sheet-interactivity.md
// "The record"): the writers of hit points, death saves, spent hit dice, the
// concentration mark, conditions, exhaustion and inspiration to the strict
// entity. withPlay (character-2014.ts) calls them, and the import of the
// engine reads the same keys. The spent counts by id have their own writer in
// spent.ts (ORC-467). The old AC pick has a reader too.
//
// Each writer writes the empty state as null or as no entry, so that the
// record stays small: the old engine removes null and each empty collection,
// also in a nested map. It keeps 0 and false.
import { asSet, intKey, isMap, strictValues, tag, untag } from "./content.ts";
import type { Engine, StrictEntity } from "./engine.ts";
import type { ConditionKey, DeathSaves, Engine2014 } from "./engine-2014.ts";

/** The keys, as setValue takes them: with the full namespace and without "~:". */
// The limits are the ones of the engine, and the type checks it. A 2024 sheet shows them with no 2014 engine loaded.
/** The highest count of successes and of failures of the death saves. */
export const DEATH_SAVE_LIMIT: Engine2014["MAX_DEATH_SAVES"] = 3;
/** The highest exhaustion level: death. */
export const EXHAUSTION_LIMIT: Engine2014["MAX_EXHAUSTION"] = 6;

const CURRENT_HIT_POINTS = "orcpub.dnd.e5.character/current-hit-points";
const TEMP_HIT_POINTS = "orc-alchemy.play/temp-hit-points";
const DEATH_SAVES = "orc-alchemy.play/death-saves";
const HIT_DICE_SPENT = "orc-alchemy.play/hit-dice-spent";
const USES_SPENT = "orc-alchemy.play/uses-spent";
const CONCENTRATION = "orc-alchemy.play/concentration";
const CONDITIONS = "orc-alchemy.play/conditions";
const EXHAUSTION = "orc-alchemy.play/exhaustion";
const INSPIRATION = "orc-alchemy.play/inspiration";
export const AC_PICK = "orc-alchemy.play/ac-pick";

const SUCCESSES = "~:successes";
const FAILURES = "~:failures";
const ARMOR = "~:armor";
const SHIELD = "~:shield";

/** The stored value of a key. */
export const stored = (entity: StrictEntity, key: string): unknown => strictValues(entity)[tag(key)];

/** A count: an integer from 0 to the limit. A value that is not an integer reads as 0. */
export const count = (value: unknown, limit = Number.POSITIVE_INFINITY): number =>
  Number.isInteger(value) && (value as number) > 0 ? Math.min(value as number, Math.max(0, limit)) : 0;

/**
 * A string as a Transit map key. Transit gives a meaning to a first
 * character "~", "^" or "`", so such a string gets a "~" before it. The
 * engine reads "^x" as a cache reference and loses it.
 */
export const escapeKey = (text: string) => (/^[~^`]/.test(text) ? `~${text}` : text);
/** A Transit map key as its string: the inverse of escapeKey. */
export const unescapeKey = (key: string) => (/^~[~^`]/.test(key) ? key.slice(1) : key);

// Hit points.

/**
 * Writes the current hit points. null means full hit points and removes the
 * key. A number below 0 is written as 0, and a fraction is cut to an
 * integer. A number that the entity has already gives the same entity. The caller gives null at the maximum of the engine. At the
 * maximum that exhaustion level 4 halves, it gives the number, so that the
 * hit points do not come back when the level goes down (spec, "Exhaustion").
 */
export function setCurrentHitPoints(e: Engine, entity: StrictEntity, hitPoints: number | null) {
  const value = hitPoints === null || Number.isNaN(hitPoints) ? null : Math.max(0, Math.trunc(hitPoints));
  return (strictValues(entity)[tag(CURRENT_HIT_POINTS)] ?? null) === value ? entity : e.setValue(entity, CURRENT_HIT_POINTS, value);
}

/** Writes the temporary hit points. 0 or less removes the key. A fraction is cut to an integer. */
export function setTempHitPoints(e: Engine, entity: StrictEntity, hitPoints: number) {
  const value = Math.trunc(hitPoints);
  return e.setValue(entity, TEMP_HIT_POINTS, value > 0 ? value : null);
}

// Death saves.

/** Writes the death saves, each count kept from 0 to 3. Two counts of 0 remove the key. */
export function setDeathSaves(e: Engine, entity: StrictEntity, saves: DeathSaves) {
  const successes = count(Math.trunc(saves.successes), DEATH_SAVE_LIMIT);
  const failures = count(Math.trunc(saves.failures), DEATH_SAVE_LIMIT);
  return e.setValue(entity, DEATH_SAVES, successes === 0 && failures === 0 ? null : { [SUCCESSES]: successes, [FAILURES]: failures });
}

// Hit dice.

/** Spent hit dice, as die size (10 for a d10) to the number spent. Only counts above 0 are in it. */
export type HitDiceSpent = ReadonlyMap<number, number>;

/**
 * Writes the spent hit dice. The value replaces the full map, so give each
 * die. A die with 0 spent is left out; with none at all the key goes.
 */
export function setHitDiceSpent(e: Engine, entity: StrictEntity, spent: HitDiceSpent) {
  const value = Object.fromEntries(
    [...spent]
      .filter(([die, n]) => Number.isInteger(die) && die > 0 && count(Math.trunc(n)) > 0)
      .sort(([a], [b]) => b - a)
      .map(([die, n]) => [intKey(die), Math.trunc(n)]),
  );
  return e.setValue(entity, HIT_DICE_SPENT, value);
}

// Feature uses: the old key (ORC-316). Since ORC-467 the app writes the spent counts by id (spent.ts). The engine reads
// this key only when the record has no counts by id, and the first write of a count by id removes it.

export const removeOldUses = (e: Engine, entity: StrictEntity): StrictEntity => e.setValue(entity, USES_SPENT, null) as StrictEntity;

// Concentration.

/** Writes the concentration mark: a spell key, or null (or "") to remove it. */
export function setConcentration(e: Engine, entity: StrictEntity, spellKey: string | null) {
  return e.setValue(entity, CONCENTRATION, spellKey ? tag(spellKey) : null);
}

// Conditions.

/** Writes the conditions that are set. The value replaces the full set. With none the key goes. */
export const setConditions = (e: Engine, entity: StrictEntity, keys: readonly ConditionKey[]) => e.setValue(entity, CONDITIONS, asSet(keys.map(tag)));

// Exhaustion.

/** Writes the exhaustion level, kept from 0 to 6. Level 0 removes the key. */
export function setExhaustion(e: Engine, entity: StrictEntity, level: number) {
  const value = count(Math.trunc(level), EXHAUSTION_LIMIT);
  return e.setValue(entity, EXHAUSTION, value > 0 ? value : null);
}

// Inspiration.

/** Writes inspiration: true, or no key without it. */
export function setInspiration(e: Engine, entity: StrictEntity, on: boolean) {
  return e.setValue(entity, INSPIRATION, on ? true : null);
}

// AC pick.

/** The armor and shield that the Armor Class box shows, as item keys; null for none of the two. */
export interface AcPick {
  armor: string | null;
  shield: string | null;
}

/** An item key from its tagged value: undefined for a value that is not valid. */
const itemKey = (value: unknown): string | null | undefined =>
  value === null || value === undefined ? null : typeof value === "string" && value.startsWith("~:") && value.length > 2 ? untag(value) : undefined;

/**
 * The AC pick; null without one, which means the worn armor. A value that is
 * not a map with valid keys reads as null. This does not check that the
 * pair is in the table "AC by armor": the caller ignores a pair that is not.
 */
export function acPick(entity: StrictEntity): AcPick | null {
  const value = stored(entity, AC_PICK);
  if (!isMap(value) || !(ARMOR in value || SHIELD in value)) return null;
  const armor = itemKey(value[ARMOR]);
  const shield = itemKey(value[SHIELD]);
  return armor === undefined || shield === undefined ? null : { armor, shield };
}

/** Writes the AC pick; null removes it, so that the worn armor shows. */
export function setAcPick(e: Engine, entity: StrictEntity, pick: AcPick | null) {
  return e.setValue(entity, AC_PICK, pick === null ? null : { [ARMOR]: pick.armor ? tag(pick.armor) : null, [SHIELD]: pick.shield ? tag(pick.shield) : null });
}
