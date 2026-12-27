// The identity of a feature on the sheet (features-and-traits.md, "The feature on the sheet"; ORC-466): its Feature
// source, its type, its group and its cost. SheetFeature in sheet.ts holds them; sheet-features-2014.ts reads them
// from a feature of the 2014 engine, and sheet-2024.ts from a 2024 feature. The id of a 2014 feature is the id of the
// engine, for example `class/fighter/second-wind`, `subrace/dwarf/hill-dwarf/dwarven-toughness`. A record from before the 2014 engine has ids
// with the name of the feature (`class/fighter/Second Wind`): currentId in character-2014.ts gives the id of the engine.
// Two features of one character with the same id share their state.

/**
 * The Feature source of a feature (features-and-traits.md, "The Feature source"): a kind, and a key for a class, a
 * feat or an item. A subclass feature has the kind "class", the key of its class, and the subclass key as `subclass`,
 * which no id uses. A subrace feature has the kind "race". A feature of a magic item has the kind "item", and its key is
 * the identity of the item, `<list>/<key>` (items/identity.ts). A feature with no known place has the kind "other". The
 * 2024 mapping gives the kind "race" to a species feature.
 */
export type FeatureSource =
  | { kind: "class"; key: string; subclass?: string }
  | { kind: "feat"; key: string }
  | { kind: "race" }
  | { kind: "background" }
  | { kind: "item"; key: string }
  | { kind: "other" };

/** The type of a feature: the section of the sheet that it is in. A trait and a special attack have the type "none". */
export type SheetFeatureType = "action" | "bonus action" | "reaction" | "none";

/**
 * The kind of a group (features-and-traits.md, "Groups"). A pick group holds the picks of one selection of one class.
 * A resource group holds the options of one resource, with the id `resource/<class key>/<resource key>`
 * (resources/resources.ts). An entry is in one group: a pick that a resource lists is in the resource group.
 */
export type SheetFeatureGroupKind = "pick" | "resource";

/** The group of a feature: one heading with the options of one ability below it. A group is not a feature. */
export interface SheetFeatureGroup {
  kind: SheetFeatureGroupKind;
  /** The id of the group, for example `pick/warlock/eldritch-invocations`. It is not the id of a feature. */
  id: string;
  /** The key of the group in its class: the selection key for a pick group, for example "eldritch-invocations", or the resource key, for example "ki". */
  key: string;
  /** The heading of the group: the selection name for a pick group, for example "Eldritch Invocations", or the name of the resource. */
  name: string;
}

/**
 * What an option spends (features-and-traits.md, "An option and its cost"): a fixed number, a number that the
 * player chooses, or a spell slot of each level. The 2014 engine gives it to the sheet (resources/sheet-resources.ts), and
 * characterResources (resources/resources.ts) to the previews of the homebrew forms.
 */
export type FeatureCost = { kind: "fixed"; amount: number } | { kind: "chosen" } | { kind: "slot" };
