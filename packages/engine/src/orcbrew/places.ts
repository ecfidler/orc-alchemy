// The places where the items of a pack name other items by key. The new
// keys of a rename and the reference check read the same table.
// Spec: docs/design/2014-engine.md ("`.orcbrew` pipeline, conflict
// settlement, and static validation"). The places come from
// key-reference-map of import_validation.cljs (patch D4), and from
// spell_subs.cljs and options.cljc of the fork.

import type { ContentType } from "./content.ts";
import type { StoredMap } from "./stored.ts";

/** The content types that an item of a pack can name by key. */
export type ReferenceType = "classes" | "races" | "spells" | "selections";

/** In a place: each item of a vector. */
export const EACH = Symbol("each item of a vector");
/** In a place: each value of a map, or each item of a vector or a set. */
export const INSIDE = Symbol("each value of a collection");
/** At the end of a place: the keys of a map are the references. */
export const MAP_KEYS = Symbol("the keys of a map");

/** In a place: the map itself, when it passes the test. */
export type MapTest = (map: StoredMap) => boolean;

/** Where an item names another item: field names and the steps above. A value that does not fit a step has no reference. */
export type Place = readonly (string | symbol | MapTest)[];

export interface ReferencePlace {
  place: Place;
  /** The content type of the item that the place names. */
  to: ReferenceType;
  /** The items in which the reference check reads the place. Absent: each item. */
  checkedIn?: (item: StoredMap) => boolean;
}

/** The value of another kind of level modifier can have a key too, which names no spell. */
const isSpellModifier: MapTest = (modifier) => modifier["~:type"] === "~:spell";

/** The places of a class and of a subclass. */
const CLASS_PLACES: readonly ReferencePlace[] = [
  { place: ["~:level-modifiers", EACH, isSpellModifier, "~:value", "~:key"], to: "spells" },
  { place: ["~:level-selections", EACH, "~:type"], to: "selections" },
  { place: ["~:spellcasting", "~:spell-list-kw"], to: "classes" },
  // The list is the key of a class, or the spells of each level.
  { place: ["~:spellcasting", "~:spell-list"], to: "classes" },
  { place: ["~:spellcasting", "~:spell-list", INSIDE, INSIDE], to: "spells" },
];

/** The spells of a subclass, which the engine reads for one class only. */
const subclassSpells = (classKey: string): ReferencePlace => ({
  place: [`~:${classKey}-spells`, INSIDE, INSIDE],
  to: "spells",
  checkedIn: (item) => item["~:class"] === `~:${classKey}`,
});

const RACIAL_SPELLS: ReferencePlace = { place: ["~:spells", EACH, "~:value", "~:key"], to: "spells" };

/** The places of each content type that name another item. */
export const REFERENCE_PLACES: Partial<Record<ContentType, readonly ReferencePlace[]>> = {
  "orcpub.dnd.e5/classes": CLASS_PLACES,
  "orcpub.dnd.e5/subclasses": [
    { place: ["~:class"], to: "classes" },
    ...CLASS_PLACES,
    subclassSpells("cleric"),
    subclassSpells("paladin"),
    subclassSpells("warlock"),
  ],
  "orcpub.dnd.e5/races": [RACIAL_SPELLS],
  "orcpub.dnd.e5/subraces": [{ place: ["~:race"], to: "races" }, RACIAL_SPELLS],
  // A spell keeps the lists of classes from packs that are not loaded, and that is no mistake in the spell: a rename reads
  // them, and the check does not.
  "orcpub.dnd.e5/spells": [{ place: ["~:spell-lists", MAP_KEYS], to: "classes", checkedIn: () => false }],
  "orcpub.dnd.e5/feats": [{ place: ["~:path-prereqs", "~:race", MAP_KEYS], to: "races" }],
};
