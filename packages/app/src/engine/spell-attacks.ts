// The attack cantrips of the sheet's Attacks box (ORC-497, docs/design/theme.md "Attacks"). The engine data of a 2014
// spell has only one field for this, `attack-roll?`. The save and the damage are in the text of the spell, which the
// engine content gives, so this module reads them from that text. It has no list of spell names.
import type { Ability, Spellcasting } from "./sheet.ts";
import { ABILITY_NAMES, byName, capitalized } from "./sheet-text.ts";
import { type SpellLookup, type SpellRecord, spellName } from "./spell-records.ts";

/** A row of Attacks for a cantrip: the spell attack bonus, or the save and its DC, and the damage for the character level. */
export interface CantripAttack {
  key: string;
  /** The name from the spell record. */
  name: string;
  /** The spell attack bonus of the source, for a cantrip with a spell attack roll; null for a save cantrip. */
  attackBonus: number | null;
  /** The save of the target and the spell save DC of the source, for a save cantrip; null for an attack roll. */
  save: { ability: Ability; dc: number } | null;
  /** The damage dice and type for the character level, such as "2d8 Radiant"; null when the text gives no damage. */
  damage: string | null;
  /** The number of beams for the character level, for a cantrip that makes more beams in place of more dice, such as Eldritch Blast. */
  beams: number | null;
}

/** How a spell attacks, from its record: null for a spell that is not an attack. */
interface SpellAttack {
  attackRoll: boolean;
  save: Ability | null;
  damage: { count: number; die: number; type: string } | null;
  /** The dice that the damage gets at 5th, 11th and 17th level, or "beams" for one more beam at each. null when it does not grow. */
  growth: number | "beams" | null;
}

const ABILITY_BY_NAME = new Map(Object.entries(ABILITY_NAMES).map(([ability, name]) => [name, ability as Ability]));
const SAVE = new RegExp(`\\b(${[...ABILITY_BY_NAME.keys()].join("|")}) (?:saving throw|save)\\b`);
const DAMAGE = /\b(\d+)d(\d+) ([a-z]+) damage\b/i;
const GROWTH = /\bincreases by (\d+)d\d+\b/i;
const BEAMS = /\bmore than one beam\b/i;

/**
 * A spell is an attack when its record has `attack-roll?`, or when its text names a save and gives damage, as "must
 * succeed on a Dexterity saving throw or take 1d8 radiant damage". A save with no damage, as the save of Light, is not
 * an attack.
 */
function spellAttack(record: SpellRecord): SpellAttack | null {
  const text = record.description ?? "";
  const damage = DAMAGE.exec(text);
  const attackRoll = record["attack-roll?"] === true;
  const saveName = attackRoll ? undefined : SAVE.exec(text)?.[1];
  const save = saveName === undefined ? null : (ABILITY_BY_NAME.get(saveName) ?? null);
  if (!attackRoll && (save === null || damage === null)) return null;
  const growth = GROWTH.exec(text);
  return {
    attackRoll,
    save,
    damage: damage === null ? null : { count: Number(damage[1]), die: Number(damage[2]), type: damage[3]!.toLowerCase() },
    growth: growth ? Number(growth[1]) : BEAMS.test(text) ? "beams" : null,
  };
}

/** The steps of cantrip damage that a character of `level` has: 1, and one more at 5th, 11th and 17th level, as the text of each SRD cantrip says. */
const cantripTier = (level: number) => 1 + [5, 11, 17].filter((step) => level >= step).length;

/** Each cantrip of the character, with the caster whose numbers it takes; undefined for a source with no caster numbers. */
function casterCantrips(spellcasting: Spellcasting) {
  const cantrips = spellcasting.byLevel.find((row) => row.level === 0)?.spells ?? [];
  return cantrips.map((spell) => ({ spell, caster: spellcasting.casters.find((c) => c.name === spell.source) }));
}

/** True when the character knows a cantrip through a caster, so that a cantrip can have a row of Attacks. */
export function hasCasterCantrips(spellcasting: Spellcasting | null): boolean {
  return spellcasting !== null && casterCantrips(spellcasting).some(({ caster }) => caster !== undefined);
}

/**
 * The attack cantrips of a 2014 character, by name: one row for each cantrip key. A cantrip takes the numbers of the
 * class that knows it. A cantrip of a source with no caster numbers, as a race cantrip, has no row, because the engine
 * gives that source no spell attack bonus and no DC. `level` is the character level. Empty until the spells load.
 */
export function cantripAttacks(spellcasting: Spellcasting | null, level: number, lookup: SpellLookup | null): CantripAttack[] {
  if (spellcasting === null || lookup === null) return [];
  const tier = cantripTier(level);
  const rows = new Map<string, CantripAttack>();
  for (const { spell, caster } of casterCantrips(spellcasting)) {
    const record = lookup(spell.key)?.record;
    const attack = record && spellAttack(record);
    if (rows.has(spell.key) || !caster || !attack) continue;
    const { damage, growth } = attack;
    const count = damage === null ? 0 : damage.count + (typeof growth === "number" ? growth * (tier - 1) : 0);
    rows.set(spell.key, {
      key: spell.key,
      name: spellName(lookup, spell.key, spell.name),
      attackBonus: attack.attackRoll ? caster.attackBonus : null,
      save: attack.save === null ? null : { ability: attack.save, dc: caster.saveDc },
      damage: damage === null ? null : `${count}d${damage.die} ${capitalized(damage.type)}`,
      beams: growth === "beams" ? tier : null,
    });
  }
  return byName([...rows.values()]);
}
