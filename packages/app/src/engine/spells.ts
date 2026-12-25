// The Spells step (ORC-60): the SRD spell records, which give the level
// filter its levels and the spell lookup its SRD records (ORC-280), and the
// prepared spells and the spent spell slots (ORC-282), with the Pact Magic
// slots apart (ORC-283), read from and written to the strict entity. Only
// this file knows their Transit keys.
import { useEffect, useState } from "react";
import { asSet, isMap, setItems, strictValues, tag, untag } from "./content.ts";
import type { Engine, Built2014 as OldBuilt2014, StrictEntity } from "./engine.ts";
import type { Built2014 } from "./engine-2014.ts";
import type { SpellRecord } from "./spell-records.ts";
import { srdList } from "./srd-lists.ts";

const BY_CLASS = "~:orcpub.dnd.e5.character/prepared-spells-by-class";
const CLASS_NAME = "~:orcpub.dnd.e5.character/class-name";
const PREPARED = "~:orcpub.dnd.e5.character/prepared-spells";

/** The SRD spells, as spell key to record. */
export type SpellContent = ReadonlyMap<string, SpellRecord>;

let loading: Promise<SpellContent> | undefined;
let loaded: SpellContent | undefined;

/**
 * Loads the SRD spells once, as their own chunk, as spell key to record. A
 * load that fails is not kept, so the next call tries again.
 */
export function loadSpellContent(): Promise<SpellContent> {
  loading ??= srdList("spells").then(
    (spells) => (loaded = new Map((spells as unknown as SpellRecord[]).map((spell) => [spell.key, spell]))),
    (error) => {
      loading = undefined;
      throw error;
    },
  );
  return loading;
}

const NO_SPELLS: SpellContent = new Map();

/** The spells that the built character knows, flat: each with its level and the source that gives it, such as "Wizard". */
export const knownSpells = (built: OldBuilt2014) =>
  Object.entries(built["spells-known"] ?? {}).flatMap(([level, known]) =>
    (known?.__entries ?? []).map(([[source, key], spell]) => ({ level: Number(level), source, key, spell })),
  );

/**
 * The SRD spells; null until they load. If the load fails, for example
 * offline or after a new deploy, it gives no SRD spells: the caller then
 * shows what it has without them, and the next mount tries the load again.
 */
export function useSpellContent(): SpellContent | null {
  const [content, setContent] = useState(loaded ?? null);
  useEffect(() => {
    if (content !== null) return;
    loadSpellContent().then(setContent, (error) => {
      console.error(error);
      setContent(NO_SPELLS);
    });
  }, [content]);
  return content;
}

/**
 * The level and the name of a spell option of a class list: the engine
 * names it with its level first, "1 - Alarm", which is level 1 and the name
 * "Alarm". A name with no such prefix has the level null and stays as it is.
 */
export function splitLevelPrefix(optionName: string): { level: number | null; name: string } {
  const prefix = /^(\d) - /.exec(optionName);
  return prefix ? { level: Number(prefix[1]), name: optionName.slice(prefix[0].length) } : { level: null, name: optionName };
}

/**
 * A spell's level: from the SRD content, or else from a "N - " prefix of
 * its option name, such as "1 - Alarm". A homebrew spell can have neither;
 * its level is then null.
 */
export function spellLevelOf(key: string, name: string, content: SpellContent | null): number | null {
  return content?.get(key)?.level ?? splitLevelPrefix(name).level;
}

/**
 * The entity's prepared-spells-by-class, as class name to spell keys. built
 * has it as null, so this reads the strict entity's verbose Transit-JSON:
 * [{ "~:…/class-name": "Wizard", "~:…/prepared-spells": { "~#set": ["~:alarm", …] } }].
 */
export function preparedSpells(entity: StrictEntity): Record<string, Set<string>> {
  const byClass = (strictValues(entity)[BY_CLASS] ?? []) as Record<string, unknown>[];
  return Object.fromEntries(
    byClass.map((entry) => {
      return [entry[CLASS_NAME] as string, new Set(setItems(entry[PREPARED]).map(untag))];
    }),
  );
}

/**
 * Prepares a class's spell, or stops preparing it. setValue cannot write the
 * stored list of records, but it takes a map of class name to a set and
 * stores that as the list. The value replaces the list, so this writes every
 * class.
 */
export function setPrepared(e: Engine, entity: StrictEntity, className: string, spellKey: string, prepared: boolean) {
  const byClass = preparedSpells(entity);
  byClass[className] ??= new Set();
  const spells = byClass[className];
  if (prepared) spells.add(spellKey);
  else spells.delete(spellKey);
  const value = Object.fromEntries(Object.entries(byClass).map(([name, keys]) => [name, asSet([...keys].map(tag))]));
  return e.setValue(entity, "prepared-spells-by-class", value);
}

// Spent spell slots (ORC-282, docs/design/spells-panel.md "The record").
// The strict entity holds them as a map of a level key to a set of slot
// positions from 0: { "~:…/slots-1": { "~#set": [0, 2] } }. built has only
// the slot totals.
//
// Pact Magic slots (ORC-283) are in the same totals, and in the same set as
// the other slots of their level: for a level with n other slots and p pact
// slots, the positions 0 to n - 1 are the other slots, and n to n + p - 1
// the pact slots. Only setSpentSlots knows these positions.

/** The number of slots of one spell level. */
export interface SlotTotal {
  level: number;
  count: number;
}

/** The Pact Magic slots: their number and their slot level. */
export interface PactSlots {
  slotLevel: number;
  count: number;
}

/** A group of slots: the other slots of a spell level, or the pact slots. */
export type SlotGroup = number | "pact";

const SLOTS_USED = "orcpub.dnd.e5.spells/slots-used";
const slotLevelKey = (level: number) => tag(`orcpub.dnd.e5.spells/slots-${level}`);

/** The slot groups with their spent slots: never more than the slots of the group. */
export interface SpentSlotGroups {
  /**
   * The slots of each level that are not pact slots, and their spent slots, from the strict entity. A level
   * whose slots are all pact slots is not here.
   */
  slots: (SlotTotal & { spent: number })[];
  /** The Pact Magic slots, apart from the other slots of their level, and their spent slots; null without Pact Magic. */
  pact: (PactSlots & { spent: number }) | null;
}

/** The stored positions of each level. A level can be a set or a vector, and its key a keyword or an integer, as in old records. */
function slotPositions(entity: StrictEntity): Map<number, number[]> {
  const value = strictValues(entity)[tag(SLOTS_USED)];
  const positions = new Map<number, number[]>();
  for (const [key, stored] of Object.entries(isMap(value) ? value : {})) {
    const level = Number(/(?:slots-|~i)([1-9])$/.exec(key)?.[1]);
    const list = (Array.isArray(stored) ? stored : setItems(stored)).filter((n) => Number.isInteger(n) && n >= 0) as number[];
    if (level > 0) positions.set(level, [...new Set([...(positions.get(level) ?? []), ...list])]);
  }
  return positions;
}

/** Writes the stored positions of each level. A level with none is left out; with none at all the value is {}, which removes the key. */
function writeSlotPositions(e: Engine, entity: StrictEntity, positions: ReadonlyMap<number, readonly number[]>) {
  const value = Object.fromEntries(
    [...positions]
      .filter(([, list]) => list.length > 0)
      .sort(([a], [b]) => a - b)
      .map(([level, list]) => [slotLevelKey(level), asSet([...list].sort((a, b) => a - b))]),
  );
  return e.setValue(entity, SLOTS_USED, value);
}

/** The entity with no spent slot. */
export const clearSpentSlots = (e: Engine, entity: StrictEntity) => writeSlotPositions(e, entity, new Map());

/**
 * Sets the number of spent slots of some groups: the other slots of a level,
 * or the pact slots. A group that is not in `spent` keeps its stored
 * positions, also those past its slots. A group in it is written as a clean
 * range from its first position: for k spent other slots and j spent pact
 * slots of a level with n other slots, the positions 0 to k - 1 and n to
 * n + j - 1. `built` gives n and the level of the pact slots.
 */
export function setSpentSlots(
  e: Engine,
  entity: StrictEntity,
  { spellSlots, pactSlots }: Pick<Built2014, "spellSlots" | "pactSlots">,
  spent: ReadonlyMap<SlotGroup, number>,
) {
  const positions = slotPositions(entity);
  for (const [group, count] of spent) {
    const level = group === "pact" ? pactSlots?.level : group;
    if (level === undefined) continue;
    const others = level === pactSlots?.level ? (spellSlots[level - 1] ?? 0) : Number.POSITIVE_INFINITY;
    const [from, end] = group === "pact" ? [others, others + (pactSlots?.count ?? 0)] : [0, others];
    const kept = (positions.get(level) ?? []).filter((position) => position < from || position >= end);
    positions.set(level, [...kept, ...Array.from({ length: Math.min(count, end - from) }, (_, i) => from + i)]);
  }
  return writeSlotPositions(e, entity, positions);
}
