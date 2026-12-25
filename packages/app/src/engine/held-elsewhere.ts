// The sign of the Customize dialog of a race (ORC-246, docs/design/homebrew-forms.md "A value that the character has
// from another pick"): what the form adds to the race that the character has already, from its class, its background or
// another pick.

import { isStoredMap, setItems, tag, untag } from "@orc-alchemy/engine/2014/stored";
import type { BuilderChoices, Choice } from "./builder-choices.ts";
import type { CharacterBuild } from "./character-2014.ts";
import type { StoredMap } from "./engine-2014.ts";

type Contributions = CharacterBuild["contributions"];

/** The proficiencies that a race gives, by the field of the built character, with the place of their map in a stored race. */
const KINDS = {
  skillProficiencies: ["props", "skill-prof"],
  toolProficiencies: ["profs", "tool"],
  weaponProficiencies: ["props", "weapon-prof"],
} as const;
const FIELDS = Object.keys(KINDS) as (keyof typeof KINDS)[];

/** The keys that something other than the race gives the character in the field. */
function heldElsewhere(contributions: Contributions, field: keyof typeof KINDS | "languages"): Set<string> {
  const others = (contributions[field] ?? []).filter(
    ({ source, grant }) => source[0] !== "race" && grant?.choicePath[0] !== "race" && grant?.recordType !== "races" && grant?.recordType !== "subraces",
  );
  return new Set(
    others.flatMap(({ from, to, grant }) =>
      grant?.grantKey ? [grant.grantKey.slice(grant.grantKey.indexOf(":") + 1)] : to.filter((key) => !from.includes(key)),
    ),
  );
}

/** True when something other than the race gives the character a language or a proficiency. */
export const hasHeldElsewhere = (contributions: Contributions) =>
  ([...FIELDS, "languages"] as const).some((field) => heldElsewhere(contributions, field).size > 0);

/** The keys of the map in a stored race that are on. */
function keysAt(record: StoredMap, path: readonly string[]): string[] {
  const map = path.reduce<unknown>((value, key) => (isStoredMap(value) ? value[tag(key)] : undefined), record);
  return isStoredMap(map) ? Object.keys(map).flatMap((key) => (map[key] === true ? [untag(key)] : [])) : [];
}

/** The lists that give the names of the values. */
export type HeldLists = Pick<BuilderChoices, "languages"> & Record<keyof typeof KINDS, readonly Choice[]>;

/**
 * The names of the languages and the proficiencies that the stored race gives and `before` does not, and that the
 * character has without its race. A stored race has the name of a language, and the engine its key.
 */
export function addedHeldElsewhere(record: StoredMap, before: StoredMap, contributions: Contributions, lists: HeldLists): string[] {
  const held = heldElsewhere(contributions, "languages");
  const had = new Set(setItems(before[tag("languages")]));
  const languages = setItems(record[tag("languages")]).filter((name) => !had.has(name) && lists.languages.some((l) => l.name === name && held.has(l.key)));
  const proficiencies = FIELDS.flatMap((field) => {
    const others = heldElsewhere(contributions, field);
    const own = keysAt(before, KINDS[field]);
    return keysAt(record, KINDS[field]).flatMap((key) =>
      others.has(key) && !own.includes(key) ? [lists[field].find((choice) => choice.key === key)?.name ?? key] : [],
    );
  });
  return [...languages.map(String), ...proficiencies];
}
