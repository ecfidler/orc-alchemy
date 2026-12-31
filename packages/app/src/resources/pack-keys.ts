// The stored keys of the app in a pack (features-and-traits.md, "A resource in a pack"; ORC-476). A pack stores its
// resources, the costs of its features, the costs of the picks of a selection, the app amount of a plain use and the Wild
// Shape limits of a druid circle (homebrew-forms.md, "Wild Shape limits"; ORC-658) under five keys of the namespace
// orc-alchemy.content. The readers (pack-resources.ts, forms/circle-limits.ts), the writer (pack-writer.ts) and the forms
// take the key names from here.
import { tag } from "@orc-alchemy/engine/2014/stored";

/** The namespace of the keys of the app in a pack. */
const NS = "orc-alchemy.content";

/** The field names of the five keys, for a path of the form editor (fields.tsx): it adds the "~:". */
export const RESOURCES_FIELD = `${NS}/resources`;
export const COST_FIELD = `${NS}/cost`;
export const PICK_COSTS_FIELD = `${NS}/pick-costs`;
export const AMOUNT_FIELD = `${NS}/amount`;
const WILD_SHAPE_FIELD = `${NS}/wild-shape`;

/** The five keys as a stored map has them, in the Transit-JSON form of the store: "~:orc-alchemy.content/resources". */
export const RESOURCES_KEY = tag(RESOURCES_FIELD);
export const COST_KEY = tag(COST_FIELD);
export const PICK_COSTS_KEY = tag(PICK_COSTS_FIELD);
export const AMOUNT_KEY = tag(AMOUNT_FIELD);
export const WILD_SHAPE_KEY = tag(WILD_SHAPE_FIELD);
