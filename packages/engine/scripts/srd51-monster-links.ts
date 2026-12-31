// The marked links on the spells in the texts of the SRD 5.1 monsters that cast spells (ORC-87,
// docs/design/compendium.md "The monsters" and "A marked link"). Only the Compendium shows them as links.

import type { MonsterEntry2014, MonsterRecord2014 } from "../src/format/srd51-monster-schema.ts";

/** The traits that list spells: each spell name in them is a mention of the spell. */
const SPELL_LISTS = ["Spellcasting", "Innate Spellcasting"];

/**
 * The spells in the other entries of these monsters. They are listed by hand, because a name such as "sleep", "fly" or
 * "light" is a common word there.
 */
const MENTIONS: { monster: string; entry: string; spells: string[] }[] = [
  { monster: "couatl", entry: "Shielded Mind", spells: ["scrying"] },
  { monster: "druid", entry: "Quarterstaff", spells: ["shillelagh"] },
  { monster: "dryad", entry: "Club", spells: ["shillelagh"] },
  { monster: "guardian-naga", entry: "Rejuvenation", spells: ["wish"] },
  { monster: "mummy-lord", entry: "Rotting Fist", spells: ["remove curse"] },
  { monster: "night-hag", entry: "Nightmare Haunting", spells: ["protection from evil and good", "magic circle", "greater restoration"] },
  { monster: "rakshasa", entry: "Claw", spells: ["remove curse"] },
  { monster: "solar", entry: "Blinding Gaze", spells: ["lesser restoration"] },
  { monster: "spirit-naga", entry: "Rejuvenation", spells: ["wish"] },
];

/** Marks each of the names in the description. The longest name comes first, so "greater invisibility" is not a mark of "invisibility". */
function markNames(entry: MonsterEntry2014, names: readonly string[], keys: ReadonlyMap<string, string>): void {
  const longestFirst = [...names].sort((a, b) => b.length - a.length).map((name) => name.replace(/[/']/g, "\\$&"));
  entry.description = entry.description.replace(new RegExp(`\\b(?:${longestFirst.join("|")})\\b`, "g"), (name) => `[[spells:${keys.get(name)}|${name}]]`);
}

/** Gives copies of the records with the marks. Throws when an entry of MENTIONS does not have its spell. */
export function linkSpells(monsters: readonly MonsterRecord2014[], spells: readonly { key: string; name: string }[]): MonsterRecord2014[] {
  const linked = structuredClone(monsters) as MonsterRecord2014[];
  const keys = new Map(spells.map(({ key, name }) => [name.toLowerCase(), key]));
  for (const { traits = [] } of linked) for (const trait of traits) if (SPELL_LISTS.includes(trait.name)) markNames(trait, [...keys.keys()], keys);
  for (const { monster, entry: name, spells: names } of MENTIONS) {
    const record = linked.find(({ key }) => key === monster);
    const entry = [...(record?.traits ?? []), ...(record?.actions ?? []), ...(record?.legendaryActions?.actions ?? [])].find((one) => one.name === name);
    const missing = names.find((spell) => !keys.has(spell) || !entry?.description.includes(spell));
    if (entry === undefined || missing !== undefined)
      throw new Error(`srd51-monster-links: "${name}" of ${monster} does not have the spell ${missing ?? names[0]}`);
    markNames(entry, names, keys);
  }
  return linked;
}
