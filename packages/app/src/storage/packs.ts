// Homebrew pack storage (docs/design/2014-engine.md, "The homebrew
// store"): one record per pack, in the characters database's packs store,
// and one record per custom magic item, in its magicItems store. A stored
// record is read back as unknown, and the homebrew store checks each one
// before it uses it (shapeProblem for a pack).
import { isMap } from "../engine/content.ts";
import type { StoredMap, StoredPlugin } from "../engine/engine-2014.ts";
import type { PackFlags } from "../engine/import.ts";
import { run, write } from "./characters.ts";

export interface PackRecord extends PackFlags {
  /** The pack name. */
  id: string;
  /** .orcbrew is 2014 homebrew only (ORC-94). */
  rules: "2014";
  /** The pack's single-plugin map, as in parseOrcbrew's data. */
  plugin: StoredPlugin;
  updatedAt: string;
}

/** The name that the app shows for a pack: its display name, or its stored name when it has none (ORC-412). */
export const packName = ({ id, displayName }: Pick<PackRecord, "id" | "displayName">) => displayName ?? id;

/** The display name that a typed text gives the pack with the id: the text without the spaces at its ends, or undefined for an empty text or the stored name. */
export function displayNameOf(id: string, text: string): string | undefined {
  const name = text.trim();
  return name === "" || name === id ? undefined : name;
}

/** The flags of a pack, as a dmv-export bundle holds them. */
export const flagsOf = ({ enabled, disabledItems, displayName }: PackRecord): PackFlags => ({
  enabled,
  disabledItems,
  ...(displayName !== undefined && { displayName }),
});

/** The display name of each pack that has one, by its stored name. */
export const displayNames = (packs: PackRecord[]): Record<string, string> =>
  Object.fromEntries(packs.flatMap(({ id, displayName }) => (displayName === undefined ? [] : [[id, displayName]])));

/** Why the stored record is not a pack that the app can use; null for a good record. */
export function shapeProblem(record: unknown): string | null {
  const isItem = (item: unknown) => Array.isArray(item) && item.length === 2 && item.every((s) => typeof s === "string");
  if (
    !isMap(record) ||
    typeof record.id !== "string" ||
    !isMap(record.plugin) ||
    typeof record.enabled !== "boolean" ||
    !Array.isArray(record.disabledItems) ||
    !record.disabledItems.every(isItem) ||
    (record.displayName !== undefined && typeof record.displayName !== "string")
  ) {
    return "The record is not a stored pack.";
  }
  if (record.rules !== "2014") return `The record is for rules ${JSON.stringify(record.rules)}; only 2014 packs are used.`;
  return null;
}

/** Writes the records in one transaction. */
export function savePacks(records: PackRecord[]): Promise<void> {
  return write(records.map((put) => ({ store: "packs", put })));
}

export function deletePack(id: string): Promise<void> {
  return write([{ store: "packs", delete: id }]);
}

export function listPacks(): Promise<unknown[]> {
  return run((db) => db.getAll("packs"));
}

export interface MagicItemRecord {
  /** The item's key, from its name (magicItemKey). */
  id: string;
  /** An item turned off is left out of every character's build. */
  enabled: boolean;
  /** The item map in the old server's form, as validate.magicItem returned it. */
  item: StoredMap;
  updatedAt: string;
}

/** Writes the records in one transaction. */
export function saveMagicItems(records: MagicItemRecord[]): Promise<void> {
  return write(records.map((put) => ({ store: "magicItems", put })));
}

export function deleteMagicItem(id: string): Promise<void> {
  return write([{ store: "magicItems", delete: id }]);
}

export function listMagicItems(): Promise<unknown[]> {
  return run((db) => db.getAll("magicItems"));
}
