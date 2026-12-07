// The facts of a pack feat as text, from its record as the pack stores it (tagged keys): its prerequisite and its
// ability score increase. The Compendium entry of a feat (ORC-389, ORC-395) and the detail panel of the Feats step
// (ORC-435) show them.

import { isMap, setItems, tag, untag } from "./content.ts";
import { ABILITY_NAMES, abilityOfKey, FEAT_PREREQS, racePrereq } from "./sheet-text.ts";

/**
 * The prerequisite of a pack feat as text, in the words of the feat form: each of its :prereqs in the order of the form,
 * then each race of :path-prereqs, by the name of the race that a character gets. Absent without any.
 */
export function featPrereqText(record: Record<string, unknown>, raceName: (key: string) => string): string | undefined {
  const keys = setItems(record[tag("prereqs")]).map(untag);
  const paths = record[tag("path-prereqs")];
  const raceMap = isMap(paths) ? paths[tag("race")] : undefined;
  const races = isMap(raceMap) ? raceMap : {};
  const words = [
    ...FEAT_PREREQS.filter((prereq) => keys.includes(prereq.key)).map((prereq) => prereq.name),
    ...keys.filter((key) => !FEAT_PREREQS.some((prereq) => prereq.key === key)),
    ...Object.entries(races).flatMap(([key, on]) => (on === true ? [racePrereq(raceName(untag(key)))] : [])),
  ];
  return words.length === 0 ? undefined : words.join(", ");
}

/** The ability score increase of a pack feat: "+1 to Strength or Dexterity", and the saving throws when it gives them. */
export function featIncreaseText(record: Record<string, unknown>): string | undefined {
  const keys = setItems(record[tag("ability-increases")]).map(untag);
  const names = keys.flatMap((key) => {
    const ability = abilityOfKey(key);
    return ability === null ? [] : [ABILITY_NAMES[ability]];
  });
  if (names.length === 0) return undefined;
  return `+1 to ${names.join(" or ")}${keys.includes("saves?") ? ", and proficiency in saving throws with that ability" : ""}`;
}
