// Structured 2014 cantrip attack computation (ORC-540, ORC-509).
// Reads only structured `SpellRecord2014.attack` metadata — zero prose regexes
// at runtime. Covers class, racial, and feat cantrips, character-level tier
// scaling (1, 5, 11, 17), and feature bonuses such as Agonizing Blast.

import type { SpellAttackData2014, SpellRecord2014 } from "../format/srd51-schema.ts";
import type { AbilityScores2014, CantripAttack2014, CantripDamageBonus2014, ClassSpellcasting2014, InnateSpell2014 } from "./built.ts";
import { type Content2014, findRecord2014 } from "./content.ts";

/** Standard 2014 cantrip scaling thresholds (levels 1, 5, 11, 17). */
export const DEFAULT_CANTRIP_TIERS_2014: readonly number[] = [1, 5, 11, 17];

/** Returns the 1-based cantrip scaling tier for `characterLevel` (1 at 1-4, 2 at 5-10, 3 at 11-16, 4 at 17+). */
export function cantripTier2014(characterLevel: number, tiers: readonly number[] = DEFAULT_CANTRIP_TIERS_2014): number {
  const level = Math.max(1, characterLevel);
  let tier = 0;
  for (const threshold of tiers) {
    if (level >= threshold) tier += 1;
  }
  return Math.max(1, tier);
}

interface CantripSource {
  spellKey: string;
  source: string;
  attackBonus: number;
  saveDc: number;
}

function formatCantripDamage(dice: string, modifier: number): string {
  if (!dice) return "";
  if (modifier > 0) return `${dice} + ${modifier}`;
  if (modifier < 0) return `${dice} - ${Math.abs(modifier)}`;
  return dice;
}

function sumDamageBonus(spellKey: string, abilityModifiers: AbilityScores2014, bonuses: readonly CantripDamageBonus2014[]): number {
  let total = 0;
  for (const bonus of bonuses) {
    if (bonus.spell !== undefined && bonus.spell !== spellKey) continue;
    if (bonus.ability) total += abilityModifiers[bonus.ability];
    if (bonus.flat !== undefined) total += bonus.flat;
  }
  return total;
}

function buildCantripRow(
  record: SpellRecord2014,
  attack: SpellAttackData2014,
  src: CantripSource,
  totalLevel: number,
  abilityModifiers: AbilityScores2014,
  bonuses: readonly CantripDamageBonus2014[],
): CantripAttack2014 {
  const tier = cantripTier2014(totalLevel, attack.scaling?.tiers ?? DEFAULT_CANTRIP_TIERS_2014);
  const baseCount = attack.damage?.count ?? 0;
  const die = attack.damage?.die ?? 0;

  let diceCount = baseCount;
  let beams: number | undefined;
  if (attack.scaling?.mode === "dice") {
    diceCount = baseCount + (tier - 1) * attack.scaling.perTier;
  } else if (attack.scaling?.mode === "beams") {
    beams = 1 + (tier - 1) * attack.scaling.perTier;
  }

  const damageDice = baseCount > 0 && die > 0 ? (die === 1 ? `${diceCount}` : `${diceCount}d${die}`) : "";
  const damageModifier = damageDice ? sumDamageBonus(record.key, abilityModifiers, bonuses) : 0;
  const damage = formatCantripDamage(damageDice, damageModifier);
  const damageType = attack.damage?.type ?? "";

  return {
    key: record.key,
    name: record.name,
    source: src.source,
    ...(attack.kind === "attack" ? { ...(attack.attackType ? { attackType: attack.attackType } : {}), attackBonus: src.attackBonus } : {}),
    ...(attack.kind === "save" ? { ...(attack.save ? { save: attack.save } : {}), saveDc: src.saveDc } : {}),
    damage,
    damageDice,
    damageModifier,
    damageType,
    ...(beams !== undefined ? { beams } : {}),
  };
}

function collectCantripSources(spellcasting: readonly ClassSpellcasting2014[], innateSpells: readonly InnateSpell2014[]): CantripSource[] {
  const seen = new Set<string>();
  const out: CantripSource[] = [];
  const push = (spellKey: string, source: string, attackBonus: number, saveDc: number) => {
    const id = `${spellKey}::${source}`;
    if (seen.has(id)) return;
    seen.add(id);
    out.push({ spellKey, source, attackBonus, saveDc });
  };

  for (const entry of spellcasting) {
    for (const key of entry.cantrips) push(key, entry.classKey, entry.attackBonus, entry.saveDc);
    for (const key of entry.atWill) push(key, entry.classKey, entry.attackBonus, entry.saveDc);
    for (const special of entry.specialSpells) push(special.spell, entry.classKey, entry.attackBonus, entry.saveDc);
  }
  for (const innate of innateSpells) {
    push(innate.spell, innate.source, innate.attackBonus, innate.saveDc);
  }
  return out;
}

/** Computes structured `CantripAttack2014` rows across all class, racial, and feat cantrips. */
export function computeCantripAttacks2014(
  content: Content2014,
  input: {
    spellcasting: readonly ClassSpellcasting2014[];
    innateSpells: readonly InnateSpell2014[];
    totalLevel: number;
    abilityModifiers: AbilityScores2014;
    cantripDamageBonuses: readonly CantripDamageBonus2014[];
  },
): CantripAttack2014[] {
  const rows: CantripAttack2014[] = [];
  for (const src of collectCantripSources(input.spellcasting, input.innateSpells)) {
    const record = findRecord2014(content, "spells", src.spellKey);
    if (record?.level !== 0 || !record.attack) continue;
    rows.push(buildCantripRow(record, record.attack, src, input.totalLevel, input.abilityModifiers, input.cantripDamageBonuses));
  }
  return rows;
}
