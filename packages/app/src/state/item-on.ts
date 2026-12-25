// Whether a pack and an item of a pack are on, and the change that turns items on or off (ORC-427).
import { disabledInFile, isStoredMap, itemAt, withItem } from "@orc-alchemy/engine/2014/stored";
import { withoutDisabledFlag } from "../engine/content.ts";
import type { PackRecord } from "../storage/packs.ts";

/**
 * True if the pack is on: its own flag is on, and its data does not carry
 * the old app's off flag, which an .orcbrew file can have.
 */
export const packOn = ({ enabled, plugin }: PackRecord) => enabled && !disabledInFile(plugin);

/**
 * True if the item is on: it is not in the pack's disabled items, and it
 * does not carry the old app's off flag. contentType and key are tagged.
 */
export const itemOn = ({ plugin, disabledItems }: Pick<PackRecord, "plugin" | "disabledItems">, contentType: string, key: string) =>
  !disabledItems.some((item) => sameItem(item, contentType, key)) && !disabledInFile(itemAt(plugin, contentType, key));

/** An item of a pack: its tagged content type and its tagged key, as in a pack's disabled items. */
export type ItemRef = readonly [contentType: string, key: string];

/** True if the item is the one of the content type and key. */
export const sameItem = ([t, k]: ItemRef, contentType: string, key: string) => t === contentType && k === key;

/**
 * The fields of a pack record with the items turned on or off, or null when each is already so. Turning an item on
 * also removes the old app's off flag from it, if it has one. An item is a pair of its tagged content type and key.
 */
export function withItemsEnabled(
  record: PackRecord,
  items: readonly ItemRef[],
  enabled: boolean,
): (Pick<PackRecord, "disabledItems"> & Partial<PackRecord>) | null {
  let { disabledItems, plugin } = record;
  for (const [contentType, key] of items) {
    if (itemOn({ disabledItems, plugin }, contentType, key) === enabled) continue;
    disabledItems = disabledItems.filter((item) => !sameItem(item, contentType, key));
    if (!enabled) {
      disabledItems = [...disabledItems, [contentType, key]];
      continue;
    }
    const item = itemAt(plugin, contentType, key);
    if (isStoredMap(item) && disabledInFile(item)) plugin = withItem(plugin, contentType, key, withoutDisabledFlag(item));
  }
  if (disabledItems === record.disabledItems && plugin === record.plugin) return null;
  return plugin === record.plugin ? { disabledItems } : { disabledItems, plugin };
}
