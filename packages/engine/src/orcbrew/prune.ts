// The custom content of a character in its stored form, without the items
// that the character does not use.
// Spec: docs/design/2014-engine.md ("Custom Origin and editable built-in
// records" and "2014 homebrew format at rest").

import { pruneCharacterCustom } from "../core/custom.ts";
import type { ChoiceTree } from "../core/entity.ts";
import { optionKeyOf } from "./content.ts";
import { type StoredMap, type StoredPlugin, untag } from "./stored.ts";

/**
 * The stored custom content without the items that no choice of the entity
 * names. It is the same object when nothing is dropped, and undefined when no
 * item is left. An item stays by its key in the pack, by its own key, and by
 * the key that the engine gives its option (optionKeyOf).
 */
export const pruneStoredCustom = (entity: ChoiceTree, plugin: StoredPlugin | undefined): StoredPlugin | undefined =>
  pruneCharacterCustom(entity, plugin, {
    otherKeysOf: (type, key, item) => [item["~:key"], optionKeyOf(untag(type), item as StoredMap, key)],
  });
