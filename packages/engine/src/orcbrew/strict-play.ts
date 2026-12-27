// The play state of a strict entity, as the old app and the versions 1 and 2
// of the new app store it. Its counts have no ids and no limits yet:
// import-character.ts gives them, because they need the built character.
// Spec: docs/design/2014-engine.md ("Legacy DMV character and magic-item
// import/export").

import { CONDITION_KEYS, type ConditionKey, type DeathSaves, MAX_DEATH_SAVES, MAX_EXHAUSTION } from "../play/state.ts";
import { anyItems, isStoredMap, type StoredMap, type StoredValue, textOf, untag } from "./stored.ts";
import { bareKey, entriesOf, partsOf, readKey } from "./strict-parts.ts";
import { type PLAY_VALUES, valuesByName } from "./strict-values.ts";

/** The spent uses of one feature, by its name and the unit of its recharge: "long-rest", "rest", "day". */
export interface NamedUses {
  unit: string;
  /** The key of the unit in the record: "orcpub.dnd.e5.units/long-rest". */
  unitKey: string;
  name: string;
  /** The count, or the numbers of the old app after the name (readCircles). */
  uses: number | readonly number[];
}

/** The spent uses of a record: by the id of the feature, or by its name. `key` is the key of the value in the record. */
export type StoredUses = { by: "id"; counts: Readonly<Record<string, number>> } | { by: "name"; key: string; uses: readonly NamedUses[] };

type PlayValue = (typeof PLAY_VALUES)[number];

/** The play state as an old record holds it. */
export interface StoredPlay {
  /** Null for full hit points. */
  currentHp: number | null;
  tempHp: number;
  deathSaves: DeathSaves;
  hitDiceSpent: Record<string, number>;
  uses: StoredUses;
  /** The positions of the spent slots of each spell level, from 0. */
  slots: ReadonlyMap<number, ReadonlySet<number>>;
  concentration: string | null;
  conditions: ConditionKey[];
  exhaustion: number;
  inspiration: boolean;
}

/** A count from 0 to the limit. Another value is 0. */
const readCount = (value: unknown, limit = Number.MAX_SAFE_INTEGER): number =>
  typeof value === "number" && Number.isInteger(value) && value > 0 ? Math.min(value, limit) : 0;

const mapOf = (value: StoredValue | undefined): StoredMap => (isStoredMap(value) ? value : {});

/** The current hit points. A number below 0 is 0, and a value that is not a whole number is null. */
const readHitPoints = (value: StoredValue | undefined): number | null => (typeof value === "number" && Number.isInteger(value) ? readCount(value) : null);

/** The spent hit dice: the key "~i10" is "d10". */
function readHitDice(value: StoredValue | undefined): Record<string, number> {
  const dice = entriesOf(mapOf(value)).flatMap(([key, spent]) => {
    const die = /^~i(\d+)$/.exec(key)?.[1];
    return die !== undefined && readCount(spent) > 0 ? [[`d${die}`, readCount(spent)] as const] : [];
  });
  return Object.fromEntries(dice);
}

/** R3: the spent slots of each level. A level can be a set or a vector, and its key a keyword or an integer. */
function slotPositions(value: StoredValue | undefined): Map<number, Set<number>> {
  const positions = new Map<number, Set<number>>();
  for (const [key, stored] of entriesOf(mapOf(value))) {
    const level = /^(?:slots-|~i)([1-9])$/.exec(key.startsWith("~:") ? bareKey(key) : key)?.[1];
    if (level === undefined) continue;
    const spent = (anyItems(stored) ?? []).filter((item) => typeof item === "number" && Number.isInteger(item) && item >= 0);
    positions.set(Number(level), new Set([...(positions.get(Number(level)) ?? []), ...(spent as number[])]));
  }
  return positions;
}

/** The texts "<name>-<number>" of `features-used`, as the numbers of each name. R3: a value can be a set or a vector. */
function readCircles(value: StoredValue): NamedUses[] {
  return entriesOf(mapOf(value)).flatMap(([unit, stored]) => {
    const numbers = new Map<string, number[]>();
    for (const item of anyItems(stored) ?? []) {
      const [, name, number] = (typeof item === "string" && /^(.+)-(\d+)$/s.exec(textOf(item))) || [];
      if (name !== undefined) numbers.set(name, [...(numbers.get(name) ?? []), Number(number)]);
    }
    return [...numbers].map(([name, uses]) => ({ unit: bareKey(unit), unitKey: untag(unit), name, uses }));
  });
}

/** The counts of the app before ORC-467: { "~:orcpub.dnd.e5.units/long-rest": { "Channel Divinity": 1 } }. */
const readNamedCounts = (value: StoredValue): NamedUses[] =>
  entriesOf(mapOf(value)).flatMap(([unit, features]) =>
    entriesOf(mapOf(features)).flatMap(([name, spent]) =>
      readCount(spent) > 0 ? [{ unit: bareKey(unit), unitKey: untag(unit), name: textOf(name), uses: readCount(spent) }] : [],
    ),
  );

/** The spent uses: the newest of the three forms that the record has. A key with no valid value counts too. */
function readUses(byName: ReturnType<typeof valuesByName>): StoredUses {
  const byId = byName.get("orc-alchemy.play/spent" satisfies PlayValue);
  if (byId) {
    const counts = Object.entries(mapOf(byId.value)).flatMap(([id, spent]) => (readCount(spent) > 0 ? [[textOf(id), readCount(spent)] as const] : []));
    return { by: "id", counts: Object.fromEntries(counts) };
  }
  const named = byName.get("orc-alchemy.play/uses-spent" satisfies PlayValue);
  if (named) return { by: "name", key: named.key, uses: readNamedCounts(named.value) };
  const circles = byName.get("features-used" satisfies PlayValue);
  return { by: "name", key: circles?.key ?? "", uses: circles ? readCircles(circles.value) : [] };
}

function readConditions(value: StoredValue | undefined): ConditionKey[] {
  const keys = new Set((anyItems(value) ?? []).map(readKey));
  return CONDITION_KEYS.filter((key) => keys.has(key));
}

/** The play state of a strict entity. A value that is not valid gives the state of a rested character. */
export function storedPlayOf(raw: StoredMap): StoredPlay {
  const { values } = partsOf(raw);
  const byName = valuesByName(mapOf(values));
  const get = (name: PlayValue) => byName.get(name)?.value;
  const saves = partsOf(mapOf(get("orc-alchemy.play/death-saves")));
  return {
    currentHp: readHitPoints(get("current-hit-points")),
    tempHp: readCount(get("orc-alchemy.play/temp-hit-points")),
    deathSaves: { successes: readCount(saves.successes, MAX_DEATH_SAVES), failures: readCount(saves.failures, MAX_DEATH_SAVES) },
    hitDiceSpent: readHitDice(get("orc-alchemy.play/hit-dice-spent")),
    uses: readUses(byName),
    slots: slotPositions(get("slots-used")),
    concentration: readKey(get("orc-alchemy.play/concentration")) ?? null,
    conditions: readConditions(get("orc-alchemy.play/conditions")),
    exhaustion: readCount(get("orc-alchemy.play/exhaustion"), MAX_EXHAUSTION),
    inspiration: get("orc-alchemy.play/inspiration") === true,
  };
}
