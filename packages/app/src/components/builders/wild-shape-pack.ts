// The creatures for the suggested Wild Shape limits of a stored pack (ORC-658; docs/design/homebrew-forms.md, "Rules for
// the Wild Shape limits"): whether a pack needs them, and those of the pack itself, which count when the pack is off too.
import { disabledInFile, isStoredMap, itemsAt, tag, untag } from "@orc-alchemy/engine/2014/stored";
import { plainText } from "../../engine/content.ts";
import type { StoredMap, StoredPlugin } from "../../engine/engine-2014.ts";
import type { CreatureName } from "../../engine/monsters.ts";
import { canNameForms } from "./suggested-wild-shape.ts";

const needs = new WeakMap<object, boolean>();

/** True when a circle of the pack can name other forms, so that its rows need the creatures of the content. */
export function needsCreatures(plugin: StoredPlugin): boolean {
  const known = needs.get(plugin);
  if (known !== undefined) return known;
  const value = Object.values(itemsAt(plugin as StoredMap, tag("orcpub.dnd.e5/subclasses")) ?? {}).some((item) => isStoredMap(item) && canNameForms(item));
  needs.set(plugin, value);
  return value;
}

/** The creatures of the content with those of the pack before them: a creature of the pack replaces the one with its key. */
export function withPackCreatures(plugin: StoredMap, creatures: readonly CreatureName[]): readonly CreatureName[] {
  const own = Object.entries(itemsAt(plugin, tag("orcpub.dnd.e5/monsters")) ?? {}).flatMap(([key, item]): CreatureName[] => {
    if (!isStoredMap(item) || disabledInFile(item)) return [];
    const name = plainText(item[tag("name")])?.trim();
    return name ? [{ key: untag(key), name }] : [];
  });
  if (own.length === 0) return creatures;
  const keys = new Set(own.map(({ key }) => key));
  return [...own, ...creatures.filter(({ key }) => !keys.has(key))];
}
