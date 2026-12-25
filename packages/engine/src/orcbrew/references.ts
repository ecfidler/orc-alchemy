// The static reference check of 2014 homebrew: the keys that a pack names
// and that no content has. It reports each one and changes nothing, so the
// engine can load the rest.
// Spec: docs/design/2014-engine.md ("`.orcbrew` pipeline, conflict
// settlement, and static validation"). The places come from spell_subs.cljs
// and options.cljc of the fork.

import { CONTENT_TYPES, type ContentType, disabledInFile, itemsAt, optionKeyOf, packEntries } from "./content.ts";
import { plainKey, plainPath, type StoredPath } from "./display.ts";
import { EACH, MAP_KEYS, type Place, REFERENCE_PLACES, type ReferenceType } from "./places.ts";
import {
  type Homebrew,
  isNothing,
  isStoredKeyword,
  isStoredMap,
  isStoredSet,
  listItems,
  type StoredMap,
  type StoredValue,
  setItems,
  tag,
  untag,
  valueAt,
} from "./stored.ts";

export type { ReferenceType } from "./places.ts";

/** The content outside of the homebrew, such as the SRD. */
export interface KnownContent {
  /** True for the key of a weapon or of a magic weapon, such as "defender-longsword". */
  hasWeapon(key: string): boolean;
  hasRecord(type: ReferenceType, key: string): boolean;
}

export type ReferenceKind = "unknown-weapon" | "unknown-class" | "unknown-race" | "unknown-spell" | "unknown-selection";

/** A key that an item names and that no content has. */
export interface ReferenceIssue {
  pack: string;
  contentType: ContentType;
  /** The key of the item. */
  key: string;
  /** The name of the item, or its key when it has none. */
  name: string;
  /** The place of the reference in the item: field names, and the indexes of vectors. */
  path: (string | number)[];
  /** The key that no content has. */
  reference: string;
  kind: ReferenceKind;
  message: string;
}

/** The content that an item can name: a record type, or the weapons, which no pack has. */
type NamedType = ReferenceType | "weapons";

interface Reference {
  type: NamedType;
  path: StoredPath;
  /** The stored key. */
  to: string;
}

const KINDS: Readonly<Record<NamedType, ReferenceKind>> = {
  weapons: "unknown-weapon",
  classes: "unknown-class",
  races: "unknown-race",
  spells: "unknown-spell",
  selections: "unknown-selection",
};

const NAMES: Readonly<Record<NamedType, string>> = { weapons: "weapon", classes: "class", races: "race", spells: "spell", selections: "selection" };

/** The weapon keys that name a group of weapons and have no record. */
export const WEAPON_GROUPS: ReadonlySet<string> = new Set(["simple", "martial"]);

/** A reference when the value is a keyword, and none for another value. */
const refer = (type: NamedType, path: StoredPath, to: StoredValue | undefined): Reference[] => (isStoredKeyword(to) ? [{ type, path, to }] : []);

/** The references at a place of a value, each with its path. */
function referencesAt(type: NamedType, value: StoredValue | undefined, [step, ...rest]: Place, path: StoredPath = []): Reference[] {
  const inside = (item: StoredValue | undefined, at: StoredPath) => referencesAt(type, item, rest, at);
  if (step === undefined) return refer(type, path, value);
  if (step === MAP_KEYS) return mapKeys(type, value, path, "on");
  if (typeof step === "function") return isStoredMap(value) && step(value) ? inside(value, path) : [];
  if (typeof step === "string") return isStoredMap(value) ? inside(value[step], [...path, step]) : [];
  const items = Array.isArray(value) ? value : listItems(value);
  if (items !== undefined) return items.flatMap((item, i) => inside(item, [...path, i]));
  if (step === EACH) return [];
  // The items of a set have no place of their own.
  if (isStoredSet(value)) return setItems(value).flatMap((item) => inside(item, path));
  return isStoredMap(value) ? Object.entries(value).flatMap(([key, item]) => inside(item, [...path, key])) : [];
}

/** The keys of a map as references. With "on", those with a value that is not false or nil. */
const mapKeys = (type: NamedType, map: StoredValue | undefined, path: StoredPath, which: "on" | "all"): Reference[] =>
  isStoredMap(map) ? Object.entries(map).flatMap(([key, value]) => (which === "on" && isNothing(value) ? [] : refer(type, [...path, key], key))) : [];

/** The weapons that an item names. The feats and the background have only some of the fields. */
function weaponReferences(item: StoredMap): Reference[] {
  const keysAt = (path: readonly string[], which: "on" | "all") => mapKeys("weapons", valueAt(item, path), path, which);
  const choice = ["~:profs", "~:weapon-proficiency-options", "~:options"];
  const anyWeapon = "~:any" in Object(valueAt(item, choice));
  const modifiers = item["~:level-modifiers"];
  return [
    ...(anyWeapon ? [] : keysAt(choice, "all")),
    ...keysAt(["~:profs", "~:weapon"], "all"),
    ...keysAt(["~:props", "~:weapon-prof"], "on"),
    ...(Array.isArray(modifiers) ? modifiers : []).flatMap((modifier, i) =>
      isStoredMap(modifier) && modifier["~:type"] === "~:weapon-prof" ? refer("weapons", ["~:level-modifiers", i, "~:value"], modifier["~:value"]) : [],
    ),
  ];
}

/** The content types whose items can name a weapon. */
const WITH_WEAPONS: ReadonlySet<ContentType> = new Set<ContentType>([
  "orcpub.dnd.e5/races",
  "orcpub.dnd.e5/subraces",
  "orcpub.dnd.e5/classes",
  "orcpub.dnd.e5/subclasses",
  "orcpub.dnd.e5/backgrounds",
  "orcpub.dnd.e5/feats",
]);

const referencesOf = (type: ContentType, item: StoredMap): Reference[] => [
  ...(WITH_WEAPONS.has(type) ? weaponReferences(item) : []),
  ...(REFERENCE_PLACES[type] ?? []).flatMap(({ place, to, checkedIn }) => (checkedIn?.(item) === false ? [] : referencesAt(to, item, place))),
];

/** The keys that the engine gives the enabled items of the homebrew, for each type that an item can name. */
function ownKeys(homebrew: Homebrew): Record<ReferenceType, Set<string>> {
  const keysOf = (type: ReferenceType) => {
    const contentType: ContentType = `orcpub.dnd.e5/${type}`;
    const keys = new Set<string>();
    for (const plugin of Object.values(homebrew)) {
      if (disabledInFile(plugin)) continue;
      for (const [key, item] of Object.entries(itemsAt(plugin, tag(contentType)) ?? {})) {
        if (isStoredMap(item) && !disabledInFile(item)) keys.add(optionKeyOf(contentType, item, key));
      }
    }
    return keys;
  };
  return { classes: keysOf("classes"), races: keysOf("races"), spells: keysOf("spells"), selections: keysOf("selections") };
}

/**
 * The references of the homebrew that name no content: a weapon, a class, a
 * race, a spell or a selection that is not in `known` and not in the
 * homebrew itself. A pack or an item that :disabled? turns off is not
 * examined, and a reference to such an item is an issue, because the engine
 * leaves it out.
 */
export function checkHomebrew(homebrew: Homebrew, known: KnownContent): ReferenceIssue[] {
  const own = ownKeys(homebrew);
  const exists = ({ type, to }: Reference) => {
    const key = untag(to);
    if (type === "weapons") return key === "any" || WEAPON_GROUPS.has(key) || known.hasWeapon(key);
    return own[type].has(key) || known.hasRecord(type, key);
  };
  return Object.entries(homebrew).flatMap(([pack, plugin]) => {
    if (!isStoredMap(plugin) || disabledInFile(plugin)) return [];
    return packEntries(plugin).flatMap(({ type, key, item }): ReferenceIssue[] => {
      const content = CONTENT_TYPES.find((entry) => tag(entry.type) === type);
      if (content === undefined || !isStoredMap(item) || disabledInFile(item)) return [];
      const name = typeof item["~:name"] === "string" && item["~:name"] !== "" ? plainKey(item["~:name"]) : plainKey(key);
      return referencesOf(content.type, item)
        .filter((reference) => !exists(reference))
        .map(({ type: named, path, to }) => ({
          pack: plainKey(pack),
          contentType: content.type,
          key: plainKey(key),
          name,
          path: plainPath(path) as (string | number)[],
          reference: untag(to),
          kind: KINDS[named],
          message: `The ${content.one} "${name}" of ${plainKey(pack)} names the ${NAMES[named]} "${untag(to)}", and no loaded content has it`,
        }));
    });
  });
}
