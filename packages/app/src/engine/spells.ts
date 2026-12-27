// The spells of a character: the records of the spells and the lookup of a record by its key (ORC-280,
// docs/design/spells-panel.md "Spell records"), the write of a prepared spell, and the groups of the spell slots
// (ORC-282), with the Pact Magic slots apart (ORC-283).

import { disabledInFile, isStoredMap, itemsAt, tag, untag } from "@orc-alchemy/engine/2014/stored";
import type { CharacterBuild } from "./character-2014.ts";
import { plainText } from "./content.ts";
import { type Entity2014, engine2014, type Homebrew, type SpellRecord2014, type StoredMap } from "./engine-2014.ts";
import { classNameOf } from "./sheet-records.ts";

/**
 * A spell record: the SRD record of the engine, or a pack spell as its pack stores it. An SRD spell has every display
 * field. A pack spell can lack any field but the key and the name, and the engine has no record of a spell that lacks too
 * much, so the app reads the stored record.
 */
export interface SpellRecord extends Partial<Pick<SpellRecord2014, "castingTime" | "range" | "duration" | "ritual" | "higherLevels" | "classes">> {
  key: string;
  name: string;
  /** 0 for a pack spell with no level. */
  level: number;
  /** Lower case, such as "evocation", and "unknown" for a pack spell with no school. */
  school: string;
  components?: Partial<SpellRecord2014["components"]>;
  /** Plain text with "\n" line breaks. That of a pack can have the "At Higher Levels" part in it (descriptionParts). */
  description?: string;
}

/** Where a record is from: the SRD, or the enabled pack with that name. */
export type SpellRecordSource = "SRD" | { pack: string };

export interface SpellRecordResult {
  record: SpellRecord;
  from: SpellRecordSource;
}

/** The record for a spell key, or undefined when no record has the key, as for `tsunami`. */
export type SpellLookup = (key: string) => SpellRecordResult | undefined;

/** The name to show for a spell: the name of its record, or else the name that the caller made from its key. */
export const spellName = (lookup: SpellLookup, key: string, nameFromKey: string) => lookup(key)?.record.name ?? nameFromKey;

const SPELLS = tag("orcpub.dnd.e5/spells");

/**
 * The lookup over the SRD spells and the enabled packs, with the engine rule for a key that has more than one record: a
 * pack wins over the SRD, and the last enabled pack wins over an earlier one. homebrew is the store's `homebrew`: only
 * the enabled packs, without their disabled items, in the order the engine reads them. A pack item with the old app's
 * off flag is still in it, and the engine leaves it out, so the lookup does too.
 */
export function spellLookup(homebrew: Homebrew | undefined): SpellLookup {
  const records = new Map<string, SpellRecordResult>();
  for (const [pack, plugin] of Object.entries(homebrew ?? {})) {
    if (disabledInFile(plugin)) continue;
    for (const [taggedKey, item] of Object.entries(itemsAt(plugin, SPELLS) ?? {})) {
      if (!isStoredMap(item) || disabledInFile(item)) continue;
      const record = packSpellRecord(untag(taggedKey), item);
      if (record !== null) records.set(record.key, { record, from: { pack } });
    }
  }
  return (key) => {
    const srd = records.has(key) ? undefined : engine2014().getRecord("spells", key);
    // The same key gives the same result.
    if (srd !== undefined) records.set(key, { record: srd, from: "SRD" });
    return records.get(key);
  };
}

/** A pack spell as a SpellRecord, keyed by its key in the pack; null for an item with no name, which is not a spell. */
export function packSpellRecord(key: string, item: StoredMap): SpellRecord | null {
  const text = (name: string) => plainText(item[tag(name)]);
  const [name, level] = [text("name"), item[tag("level")]];
  if (name === undefined) return null;
  return {
    key,
    name,
    level: typeof level === "number" ? level : 0,
    school: untag(text("school") ?? "unknown"),
    castingTime: text("casting-time"),
    range: text("range"),
    duration: text("duration"),
    ritual: Boolean(item[tag("ritual")]) || undefined,
    components: packComponents(item[tag("components")]),
    description: text("description"),
  };
}

function packComponents(value: unknown): SpellRecord["components"] {
  if (!isStoredMap(value)) return undefined;
  const has = (name: string) => Boolean(value[tag(name)]);
  const material = plainText(value[tag("material-component")]);
  return {
    verbal: has("verbal"),
    somatic: has("somatic"),
    material: has("material"),
    ...(material !== undefined && { materialComponent: material }),
  };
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
 * Prepares a spell of a class, or stops preparing it, and gives the new entity. `className` is the name of the class as
 * the sheet has it (KnownSpell.source). A class that the character does not have changes nothing.
 */
export function setPrepared(character: CharacterBuild, className: string, spellKey: string, prepared: boolean): Entity2014 {
  const { entity, built } = character;
  const classKey = built.classes.find((key) => classNameOf(character, key) === className);
  if (classKey === undefined) return entity;
  const others = engine2014()
    .getPreparedSpells(entity, classKey)
    .filter((key) => key !== spellKey);
  return engine2014().setPreparedSpells(entity, classKey, prepared ? [...others, spellKey] : others);
}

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

/** The slot groups with their spent slots: never more than the slots of the group. */
export interface SpentSlotGroups {
  /** The slots of each level that are not pact slots, and their spent slots. A level whose slots are all pact slots is not here. */
  slots: (SlotTotal & { spent: number })[];
  /** The Pact Magic slots, apart from the other slots of their level, and their spent slots; null without Pact Magic. */
  pact: (PactSlots & { spent: number }) | null;
}
