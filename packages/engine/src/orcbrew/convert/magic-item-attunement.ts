// Who can attune a custom magic item.
// Spec: docs/design/2014-engine.md ("Magic item charges, uses, and
// attunement").

import type { MagicItemPrerequisite2014, MagicItemRecord2014 } from "../../format/srd51-schema.ts";
import { type Content2014, findRecord2014 } from "../../rules2014/content.ts";
import { given, type StoredItem } from "./item.ts";
import { itemField, keysIn } from "./magic-item-fields.ts";

/** An alignment, or a part of one, as the old form stores it. */
const ALIGNMENT = /^(non-)?(good|evil|lawful|chaotic)$|^(lawful|chaotic)-(good|neutral|evil)$|^neutral(-good|-evil)?$/;

type Kind = MagicItemPrerequisite2014["kind"];

function kindOf(srd: Content2014, key: string): Kind {
  if (key === "spellcaster") return "spellcaster";
  if (findRecord2014(srd, "classes", key)) return "class";
  if (findRecord2014(srd, "races", key)) return "race";
  return ALIGNMENT.test(key) ? "alignment" : "custom";
}

const withArticle = (key: string) => `${/^[aeiou]/.test(key) ? "an" : "a"} ${key}`;
const labelOf = (kind: Kind, key: string) => (kind === "alignment" ? `a creature of ${key} alignment` : withArticle(key));

const orList = (parts: readonly string[]) => (parts.length < 2 ? parts.join() : `${parts.slice(0, -1).join(", ")} or ${parts.at(-1)}`);

function prerequisiteOf(kind: Kind, keys: string[], label: string): MagicItemPrerequisite2014 {
  if (kind === "class") return { kind, classes: keys, label };
  if (kind === "race") return { kind, races: keys, label };
  if (kind === "alignment") return { kind, alignments: keys, label };
  return { kind, label };
}

/**
 * The attunement of an item. An item with no list, or with an empty one, needs none, and "any" is each creature, as `true` is. A
 * creature needs only one of the keys, and a record needs each of its prerequisites. Thus keys of more than one kind
 * give a prerequisite with a text alone, which the engine does not check.
 */
export function attunementOf(item: StoredItem, srd: Content2014): Pick<MagicItemRecord2014, "attunement" | "attunementRequirement" | "prerequisites"> {
  if (item.data[itemField("attunement")] === true) return { attunement: true };
  const stored = keysIn(item, "attunement");
  if (stored.length === 0 || stored.includes("any")) return { attunement: stored.length > 0 };
  const kinds = new Set(stored.map((key) => kindOf(srd, key)));
  const label = orList(stored.map((key) => labelOf(kindOf(srd, key), key)));
  const [first = "custom", ...others] = kinds;
  return {
    attunement: true,
    attunementRequirement: `by ${label}`,
    ...given("prerequisites", [prerequisiteOf(others.length > 0 ? "custom" : first, stored, label)]),
  };
}
