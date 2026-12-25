// The check of the custom content of an imported character. The content
// comes from a file of any source, so each part of it is checked before the
// engine reads it. Spec: docs/design/2014-engine.md ("Legacy DMV character
// and magic-item import/export" and "Character-scoped custom content
// layer").

import { CONTENT_TYPES, type ContentType, KEYED_BY_NAME, optionKeyOf } from "./content.ts";
import type { FieldProblem } from "./record-specs.ts";
import { type RecordValidator, validate } from "./record-validators.ts";
import { isStoredKeyword, isStoredMap, isStoredText, type StoredMap, type StoredPlugin, type StoredValue, tag, textOf, untag } from "./stored.ts";

/** A part of the custom content that checkCustom left out. */
export interface CustomContentProblem {
  /**
   * - "not-a-map": the content, or the items of a type, are not a map.
   * - "unknown-type": a pack has no such content type.
   * - "not-an-item": the item is not a map, or its key is not a keyword.
   * - "other-key": the option of the item has the key `optionKey`, and not the key that the item has in the content.
   * - "invalid": the item has the `fields` that its validator refuses.
   */
  reason: "not-a-map" | "unknown-type" | "not-an-item" | "other-key" | "invalid";
  /** The content type, such as "orcpub.dnd.e5/feats". Absent when the content itself is wrong. */
  type?: string;
  /** The key of the item in the content. */
  key?: string;
  /** The name of the item, or its key when it has none. */
  name?: string;
  optionKey?: string;
  fields?: FieldProblem[];
}

/** The custom content that is left, and why each other part is not. */
export interface CheckedCustom {
  /** The valid items, as the file has them. Undefined when no item is left. */
  custom: StoredPlugin | undefined;
  problems: CustomContentProblem[];
}

const VALIDATORS: Readonly<Record<ContentType, RecordValidator>> = {
  "orcpub.dnd.e5/spells": validate.spell,
  "orcpub.dnd.e5/monsters": validate.monster,
  "orcpub.dnd.e5/encounters": validate.encounter,
  "orcpub.dnd.e5/backgrounds": validate.background,
  "orcpub.dnd.e5/races": validate.race,
  "orcpub.dnd.e5/subraces": validate.subrace,
  "orcpub.dnd.e5/classes": validate.class,
  "orcpub.dnd.e5/subclasses": validate.subclass,
  "orcpub.dnd.e5/invocations": validate.invocation,
  "orcpub.dnd.e5/boons": validate.boon,
  "orcpub.dnd.e5/feats": validate.feat,
  "orcpub.dnd.e5/languages": validate.language,
  "orcpub.dnd.e5/selections": validate.selection,
};

/** The validators need an option source, and the engine does not read it here: the content belongs to the character. */
const withOptionPack = (item: StoredMap): StoredMap => ({ ...item, "~:option-pack": "Custom" });

/** Why an item cannot stay, or undefined for a valid one. */
function problemOf(type: ContentType, tagged: string, item: StoredValue): Pick<CustomContentProblem, "reason" | "optionKey" | "fields"> | undefined {
  if (!isStoredKeyword(tagged) || !isStoredMap(item)) return { reason: "not-an-item" };
  // The converter finds an item of a type that is keyed by name by both of its keys (ORC-402). An item of another type
  // whose option has another key would change an option that the content does not name.
  const optionKey = optionKeyOf(type, item, tagged);
  if (!KEYED_BY_NAME.has(type) && optionKey !== untag(tagged)) return { reason: "other-key", optionKey };
  const { ok, problems } = VALIDATORS[type](withOptionPack(item));
  return ok ? undefined : { reason: "invalid", fields: problems };
}

function nameOf(tagged: string, item: StoredValue): string {
  const name = isStoredMap(item) ? item["~:name"] : undefined;
  return isStoredText(name) && name !== "" ? textOf(name) : untag(tagged);
}

/**
 * The custom content of a character from a file, checked as untrusted input. Each content type must be one that a pack
 * has. Each item must be a map with a keyword as its key, must give an option with that key, and must pass the validator
 * of its type. An item that does not is left out, with a problem. No value and null are no custom content.
 */
export function checkCustom(custom: unknown): CheckedCustom {
  if (custom === undefined || custom === null) return { custom: undefined, problems: [] };
  if (!isStoredMap(custom)) return { custom: undefined, problems: [{ reason: "not-a-map" }] };
  const kept: StoredPlugin = {};
  const problems: CustomContentProblem[] = [];
  for (const [taggedType, items] of Object.entries(custom)) {
    const type = CONTENT_TYPES.find((known) => tag(known.type) === taggedType)?.type;
    if (type === undefined || !isStoredMap(items)) {
      problems.push({ reason: type === undefined ? "unknown-type" : "not-a-map", type: untag(taggedType) });
      continue;
    }
    const valid = Object.entries(items).filter(([tagged, item]) => {
      const problem = problemOf(type, tagged, item);
      if (problem) problems.push({ type, key: untag(tagged), name: nameOf(tagged, item), ...problem });
      return problem === undefined;
    });
    if (valid.length > 0) kept[taggedType] = Object.fromEntries(valid);
  }
  return { custom: Object.keys(kept).length > 0 ? kept : undefined, problems };
}
