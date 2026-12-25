// The spells with a prepare box, and the text of a prepare count (ORC-287, docs/design/spells-panel.md "Preparing
// spells"). The engine says how a spell takes part in preparing and gives the counts: KnownSpell.prepareKind and
// Spellcasting.prepareCounts of the sheet. The Spells panel and the Spells step of the builder (ORC-288) use this file.
import type { PrepareKind } from "./engine-2014.ts";
import type { KnownSpell, PrepareCount, Spellcasting } from "./sheet.ts";
import { type SpellLookup, spellName } from "./spell-records.ts";

/** True for a spell that has a box in prepare mode: a spell that the user can change, or an always-prepared spell. */
export const hasPrepareBox = (kind: PrepareKind): kind is "can-change" | "always" => kind === "can-change" || kind === "always";

/** A spell with a prepare box, with its spell level and its display name. */
export type PrepareSpellRow = KnownSpell & { level: number };

/**
 * The spells of the class `className` that have a prepare box, in the order
 * of `byLevel`: the leveled spells that the user can change, and the
 * always-prepared spells. With a lookup, the name is the name of the spell
 * record (spellName); with none, the name from the key.
 */
export const prepareSpells = ({ byLevel }: Pick<Spellcasting, "byLevel">, className: string, lookup?: SpellLookup | null): PrepareSpellRow[] =>
  byLevel.flatMap(({ level, spells }) =>
    spells
      .filter((spell) => spell.source === className && hasPrepareBox(spell.prepareKind))
      .map((spell) => ({ ...spell, level, name: lookup ? spellName(lookup, spell.key, spell.name) : spell.name })),
  );

/**
 * The text of a prepare count: "5 of 8 prepared", "9 of 8 prepared. Remove 1
 * spell.", or "3 prepared" with no known limit. With `withClass`, the class
 * name is first: "Cleric: 8 of 8 prepared". A character with two classes
 * that prepare shows the class name.
 */
export function prepareCountText(count: PrepareCount, withClass: boolean): string {
  const name = withClass ? `${count.className}: ` : "";
  if (count.limit === null) return `${name}${count.prepared} prepared`;
  const text = `${name}${count.prepared} of ${count.limit} prepared`;
  if (count.remove === 0) return text;
  return `${text}. Remove ${count.remove} ${count.remove === 1 ? "spell" : "spells"}.`;
}
