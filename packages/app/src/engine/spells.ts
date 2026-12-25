// The spells of a character: the SRD spell records, which give the level
// filter its levels and the spell lookup its SRD records (ORC-280), the
// write of a prepared spell, and the groups of the spell slots (ORC-282),
// with the Pact Magic slots apart (ORC-283).
import { useEffect, useState } from "react";
import type { CharacterBuild } from "./character-2014.ts";
import { type Entity2014, engine2014 } from "./engine-2014.ts";
import { classNameOf } from "./sheet-records.ts";
import type { SpellRecord } from "./spell-records.ts";
import { srdList } from "./srd-lists.ts";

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
