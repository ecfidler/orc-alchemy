// The seen forms of a character (docs/design/wild-shape.md "The seen forms in the record"): the value
// orc-alchemy.sheet/seen-forms of the entity holds a list of the creatures that the character has seen, each with its key
// and its name. Only this file reads and writes it. The name is there for a creature that the content does not have now.
import type { Entity2014 } from "../engine/engine-2014.ts";
import { keyToName } from "../engine/sheet-text.ts";
import { sheetValue, withSheetValue } from "../engine/sheet-value.ts";

const SEEN_FORMS = "orc-alchemy.sheet/seen-forms";

/** A creature that the character has seen. */
export interface SeenForm {
  key: string;
  name: string;
}

const isText = (value: unknown): value is string => typeof value === "string" && value !== "";

function seenFormOf(item: unknown): SeenForm[] {
  if (typeof item !== "object" || item === null) return [];
  const { key, name } = item as Partial<Record<keyof SeenForm, unknown>>;
  return isText(key) ? [{ key, name: isText(name) ? name : keyToName(key) }] : [];
}

/** The seen forms, each key once, in the order of the record. A value that is not valid gives none, and an item that has no key is left out. */
export function seenForms(entity: Entity2014): SeenForm[] {
  const value = sheetValue(entity, SEEN_FORMS);
  if (!Array.isArray(value)) return [];
  const forms = value.flatMap(seenFormOf);
  return forms.filter(({ key }, i) => forms.findIndex((form) => form.key === key) === i);
}

/** Checks a creature as seen, or unchecks it. With no seen form the value goes. */
export function setSeenForm(entity: Entity2014, { key, name }: SeenForm, seen: boolean): Entity2014 {
  const others = seenForms(entity).filter((form) => form.key !== key);
  const next = seen ? [...others, { key, name }] : others;
  return withSheetValue(entity, SEEN_FORMS, next.length > 0 ? next : undefined);
}
