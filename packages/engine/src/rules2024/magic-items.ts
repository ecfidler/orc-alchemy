// Magic items and attunement (ORC-258, SRD 5.2.1 p102 to p103, p205): converts
// `magicItems` records into template options. An item that requires attunement
// adds an optional "Attuned" child choice and gates its effects, traits, and
// prerequisites behind attunement. A character can attune to at most 3 items.

import { type Option, option, type Prereq, selection } from "../core/template.ts";
import type { MagicItemRecord } from "../format/schema.ts";
import { type Built2024, m } from "./built.ts";
import { type Content, recordsOf } from "./content.ts";
import { prerequisite } from "./record-values.ts";
import { type Context, effectParts, traitFeatures } from "./records.ts";

/** Maximum number of magic items a character can attune to at once (SRD 5.2.1 p102). */
export const MAX_ATTUNED_ITEMS = 3;

function attunementLimitPrereq(reference: string): Prereq<Built2024> {
  return {
    label: `at most ${MAX_ATTUNED_ITEMS} attuned magic items`,
    canChoose: (built) => built.attunedItems.length < MAX_ATTUNED_ITEMS,
    stillValid: (built) => {
      const index = built.attunedItems.indexOf(reference);
      return index !== -1 && index < MAX_ATTUNED_ITEMS;
    },
  };
}

/** A magic item record as an option of the Magic Items selection. */
export function magicItemOption(content: Content, reference: string, record: MagicItemRecord): Option<Built2024> {
  const traits = record.traits ?? [];
  const context: Context = { record: reference, recordType: "magicItems", content, traits, uses: new Map(), via: [] };
  const effects = effectParts(context, record.effects ?? [], ["effects"]);
  const features = traits.length ? traitFeatures(context, traits) : [];
  const modifiers = [...effects.modifiers, ...features];
  const prereqs = (record.prerequisites ?? []).map((p, i) => prerequisite(context, p, ["prerequisites", i]));

  if (!record.attunement) {
    return option({
      key: reference,
      name: record.name,
      ...(record.description ? { help: record.description } : {}),
      modifiers: [m.push("magicItems", reference), ...modifiers],
      selections: effects.selections,
      prereqs,
    });
  }

  // Name unnamed modifiers after the item so contributions show the item name rather than "Attuned".
  const namedModifiers = modifiers.map((modifier) => ("deferred" in modifier || modifier.name !== undefined ? modifier : { ...modifier, name: record.name }));

  return option({
    key: reference,
    name: record.name,
    ...(record.description ? { help: record.description } : {}),
    modifiers: [m.push("magicItems", reference)],
    selections: [
      selection({
        key: "attuned",
        name: "Attuned",
        min: 0,
        max: 1,
        options: [
          option({
            key: "yes",
            name: "Attuned",
            modifiers: [m.push("attunedItems", reference, { name: record.name }), ...namedModifiers],
            selections: effects.selections,
            prereqs: [attunementLimitPrereq(reference), ...prereqs],
          }),
        ],
      }),
    ],
  });
}

/** All magic item records in `content` as options of the Magic Items selection. */
export function magicItemOptions(content: Content): Option<Built2024>[] {
  return recordsOf(content, "magicItems").map(({ reference, record }) => magicItemOption(content, reference, record));
}
