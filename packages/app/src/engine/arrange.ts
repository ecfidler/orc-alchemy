// The "Arrange for {class}" button of the Ability scores step (ORC-505, docs/design/character-builder.md "The Ability
// scores step"): the order of the abilities for each SRD class, from the highest score to the lowest, and the rule for a
// pack class.
import type { Ability, Sheet } from "./sheet.ts";
import { ABILITIES } from "./sheet-text.ts";

/**
 * The abilities of each SRD class from the highest score to the lowest (ORC-505). The first is the key ability
 * (keyAbility): the spellcasting ability, or the main ability of a class that fights with weapons, such as the Strength
 * of a Paladin. The second is Constitution, except where a second ability drives the class: the Dexterity of a Bard
 * (Armor Class in light armor), the Wisdom of a Monk and a Ranger (Armor Class, spells) and the Charisma of a Paladin
 * (spells, Aura of Protection). Then Dexterity, for Armor Class and initiative, or Strength for a Cleric, for heavy
 * armor. The Artificer is not SRD, but the engine has it.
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

/** What arrangeOrder reads from the record of a class: its spellcasting ability and its saving throws, in the order of the record. */
export interface ClassAbilities {
  spellcasting: Ability | null;
  saves: readonly Ability[];
}

/**
 * The order of the abilities for the "Arrange for {class}" button, from the highest score to the lowest, with the name
 * and key of the first class. An SRD class has its order (CLASS_ORDERS). A pack class has its spellcasting ability
 * first (from the sheet, or else from `pack`, its record), or else its main ability: the first of its saving throws
 * that is not Constitution. Then Constitution, Dexterity, its other saving throws, and the rest from Strength to
 * Charisma. The saving throws come from the record, or else from the sheet. Null with no class.
 */
export function arrangeOrder(sheet: Sheet | null, pack: ClassAbilities | null = null): { order: Ability[]; className: string; classKey: string } | null {
  const first = sheet?.classes[0];
  if (!first) return null;
  const named = { className: first.name, classKey: first.key };
  const srd = CLASS_ORDERS[first.key];
  if (srd) return { order: [...srd], ...named };
  const saves = pack?.saves ?? sheet.abilities.filter((a) => a.saveProficient).map((a) => a.ability);
  const spellcasting = sheet.spellcasting?.casters.find((c) => c.name === first.name)?.ability ?? null;
  const main = spellcasting ?? pack?.spellcasting ?? saves.find((a) => a !== "con") ?? null;
  return { order: [...new Set<Ability>([...(main ? [main] : []), "con", "dex", ...saves, ...ABILITIES])], ...named };
}

/** The base scores in the order: the highest score to the first ability of the order, and so on. */
export function arrangeScores(scores: Record<Ability, number>, order: readonly Ability[]): Record<Ability, number> {
  const values = ABILITIES.map((a) => scores[a]).sort((a, b) => b - a);
  return Object.fromEntries(order.map((ability, i) => [ability, values[i]])) as Record<Ability, number>;
}
