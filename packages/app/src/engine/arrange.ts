// The "Arrange for {class}" button of the Ability scores step (ORC-505, docs/design/character-builder.md "The Ability
// scores step"): the order of the abilities for each SRD class, from the highest score to the lowest, and the rule for a
// pack class.
import type { Ability, Sheet } from "./sheet.ts";
import { ABILITIES } from "./sheet-text.ts";

/**
 * The abilities of each SRD class from the highest score to the lowest (ORC-505). The first is the key ability: the
 * spellcasting ability, or the main ability of a class with no spells, such as the Strength of a Paladin 1. The second
 * is Constitution, except where a second ability drives the class: the Wisdom of a Monk and a Ranger (Armor Class,
 * spells) and the Charisma of a Paladin (spells, Aura of Protection). Then Dexterity, for Armor Class and
 * initiative, or Strength for the classes in heavy armor. The Artificer is not SRD, but the engine has it.
 */
export const CLASS_ORDERS: Record<string, readonly Ability[]> = {
  artificer: ["int", "con", "dex", "wis", "str", "cha"],
  barbarian: ["str", "con", "dex", "wis", "cha", "int"],
  bard: ["cha", "dex", "con", "wis", "int", "str"],
  cleric: ["wis", "con", "str", "dex", "cha", "int"],
  druid: ["wis", "con", "dex", "int", "cha", "str"],
  fighter: ["str", "con", "dex", "wis", "cha", "int"],
  monk: ["dex", "wis", "con", "str", "int", "cha"],
  paladin: ["str", "cha", "con", "wis", "dex", "int"],
  ranger: ["dex", "wis", "con", "str", "int", "cha"],
  rogue: ["dex", "con", "wis", "int", "cha", "str"],
  sorcerer: ["cha", "con", "dex", "wis", "int", "str"],
  warlock: ["cha", "con", "dex", "wis", "int", "str"],
  wizard: ["int", "con", "dex", "wis", "cha", "str"],
};

/** The first class of the character, with the spellcasting ability that the sheet gives it, or null. */
function firstClass(sheet: Sheet | null) {
  const first = sheet?.classes[0];
  if (!first) return null;
  return { ...first, spellcasting: sheet.spellcasting?.casters.find((c) => c.name === first.name)?.ability ?? null };
}

/**
 * The order of the abilities for the "Arrange for {class}" button, from the highest score to the lowest, with the name
 * of the first class. An SRD class has its order (CLASS_ORDERS). A pack class has its spellcasting ability first (from
 * the sheet, or else `packSpellcasting`, the ability of the spellcasting of its record, for a class that casts from a
 * later level), or else its main ability: the first of its saving throws that is not Constitution. Then Constitution,
 * Dexterity, its other saving throws, and the rest from Strength to Charisma. Null with no class.
 */
export function arrangeOrder(sheet: Sheet | null, packSpellcasting: Ability | null = null): { order: Ability[]; className: string } | null {
  const first = firstClass(sheet);
  if (first === null || sheet === null) return null;
  const srd = CLASS_ORDERS[first.key];
  if (srd) return { order: [...srd], className: first.name };
  const saves = sheet.abilities.filter((a) => a.saveProficient).map((a) => a.ability);
  const main = first.spellcasting ?? packSpellcasting ?? saves.find((a) => a !== "con") ?? null;
  const order = [...new Set<Ability>([...(main ? [main] : []), "con", "dex", ...saves, ...ABILITIES])];
  return { order, className: first.name };
}

/** The base scores in the order: the highest score to the first ability of the order, and so on. */
export function arrangeScores(scores: Record<Ability, number>, order: readonly Ability[]): Record<Ability, number> {
  const values = ABILITIES.map((a) => scores[a]).sort((a, b) => b - a);
  return Object.fromEntries(order.map((ability, i) => [ability, values[i]])) as Record<Ability, number>;
}
