// The names of the magical damage types in color on the character sheet (ORC-649, docs/design/notebook.md "Damage types in
// color"). The colors are the --damage-… tokens of sheet-colors.css. Bludgeoning, piercing and slashing stay ink.
import type { CSSProperties, ReactNode } from "react";

/** The damage types with a color, in lower case. */
export const COLORED_DAMAGE_TYPES = ["acid", "cold", "fire", "force", "lightning", "necrotic", "poison", "psychic", "radiant", "thunder"];

const colored = (word: string, key?: number) => (
  <span key={key} className="text-(color:--damage)" style={{ "--damage": `var(--damage-${word.toLowerCase()})` } as CSSProperties}>
    {word}
  </span>
);

/** The name of a damage type, "Fire", in its color. Another text shows as it is. */
export const damageType = (name: string): ReactNode => (COLORED_DAMAGE_TYPES.includes(name.toLowerCase()) ? colored(name) : name);

const COLORED = COLORED_DAMAGE_TYPES.join("|");
/** The rest of a list of damage types: ", Lightning, or Thunder" after "Fire". */
const MORE_TYPES = `(?:(?:,\\s+(?:(?:or|and)\\s+)?|\\s+(?:or|and)\\s+)(?:${COLORED}|bludgeoning|piercing|slashing)\\b)*`;
const BEFORE_DAMAGE = new RegExp(`\\b(?:${COLORED})\\b(?=${MORE_TYPES}\\s+damage\\b)`, "gi");

/** A text with each damage type before the word "damage", alone or in a list of types, in its color. The other words stay ink: "Fire Bolt". */
export function damageWords(text: string): ReactNode {
  const parts: ReactNode[] = [];
  let at = 0;
  for (const { 0: word, index } of text.matchAll(BEFORE_DAMAGE)) {
    parts.push(text.slice(at, index), colored(word, index));
    at = index + word.length;
  }
  return at === 0 ? text : [...parts, text.slice(at)];
}
