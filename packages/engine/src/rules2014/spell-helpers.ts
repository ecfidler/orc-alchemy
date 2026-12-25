// Shared 2014 (SRD 5.1) spellcasting helpers: spell numbers, prepared-spell
// map read/write (ORC-120), innate spells, cantrip damage bonuses, and special
// class spell entry modifiers (ORC-540, ORC-541).

import type { Modifier, ModifierOptions, Reader } from "../core/modifiers.ts";
import { setValue } from "../core/mutations.ts";
import type { Prereq } from "../core/template.ts";
import {
  type Ability2014,
  ADD_ORDER_2014,
  type Built2014,
  type CantripDamageBonus2014,
  type ClassSpellcasting2014,
  type ClassSpellEntry2014,
  type Entity2014,
  type FeatureUses2014,
  type InnateSpell2014,
  m2014,
} from "./built.ts";

/** Spell save DC and spell attack bonus for one spellcasting ability. */
export interface SpellNumbers2014 {
  saveDc: number;
  attackBonus: number;
}

/** Structured innate spell specification accepted on 2014 race, feat, or class records. */
export interface InnateSpellSpec2014 {
  spell: string;
  ability: Ability2014;
  minLevel?: number;
  castLevel?: number;
  atWill?: boolean;
  ritualOnly?: boolean;
  uses?: FeatureUses2014;
  castNote?: string;
}

/** Dependencies required when calling `spellNumbers2014`. */
export const SPELL_NUMBER_DEPS_2014 = ["abilityModifiers", "proficiencyBonus", "spellAttackBonus", "spellSaveDcBonus"] as const;

/** Computes `saveDc` (`8 + mod + pb + spellSaveDcBonus`) and `attackBonus` (`mod + pb + spellAttackBonus`). */
export function spellNumbers2014(q: Reader<Built2014>, ability: Ability2014): SpellNumbers2014 {
  const mod = q("abilityModifiers")[ability];
  const pb = q("proficiencyBonus");
  return { saveDc: 8 + mod + pb + q("spellSaveDcBonus"), attackBonus: mod + pb + q("spellAttackBonus") };
}

/** 2014 prepared spell count: `Math.max(1, abilityMod + Math.floor(classLevel / factor))` (1 Cleric/Druid/Wizard, 2 Paladin). */
export function preparedSpellCount2014(abilityMod: number, classLevel: number, factor: 1 | 2 = 1): number {
  return Math.max(1, abilityMod + Math.floor(classLevel / factor));
}

/** Deduplicates a list of spell keys while filtering out empty strings. */
export function dedupeSpellKeys2014(keys: readonly string[]): string[] {
  return [...new Set(keys.filter(Boolean))];
}

/** Normalizes and deduplicates a `preparedSpells` map from entity values. */
export function normalizePreparedSpellsMap(raw: Readonly<Record<string, readonly string[]>> | undefined): Record<string, string[]> {
  if (!raw) return {};
  const out: Record<string, string[]> = {};
  for (const [classKey, spells] of Object.entries(raw)) {
    if (Array.isArray(spells)) out[classKey] = dedupeSpellKeys2014(spells);
  }
  return out;
}

/** Reads the directly prepared spell keys for `classKey` on `entity` (ORC-120). */
export function getPreparedSpells(entity: Entity2014, classKey: string): readonly string[] {
  const list = entity.values?.preparedSpells?.[classKey];
  return list ? dedupeSpellKeys2014(list) : [];
}

/** Replaces the directly prepared spell keys for `classKey` on `entity` (ORC-120). */
export function setPreparedSpells(entity: Entity2014, classKey: string, spells: readonly string[]): Entity2014 {
  const current = entity.values?.preparedSpells ?? {};
  const deduped = dedupeSpellKeys2014(spells);
  if (deduped.length === 0) {
    const { [classKey]: _, ...rest } = current;
    return setValue(entity, "preparedSpells", Object.keys(rest).length > 0 ? rest : undefined);
  }
  return setValue(entity, "preparedSpells", { ...current, [classKey]: deduped });
}

/** Toggles `spellKey` in the prepared spell list for `classKey` on `entity` (ORC-120). */
export function togglePreparedSpell(entity: Entity2014, classKey: string, spellKey: string): Entity2014 {
  const current = getPreparedSpells(entity, classKey);
  const next = current.includes(spellKey) ? current.filter((k) => k !== spellKey) : [...current, spellKey];
  return setPreparedSpells(entity, classKey, next);
}

/** Maps a single class's `ClassSpellcasting2014` entry in place. */
export function updateClassSpellEntry2014(
  entries: readonly ClassSpellcasting2014[],
  classKey: string,
  update: (entry: ClassSpellcasting2014) => ClassSpellcasting2014,
): ClassSpellcasting2014[] {
  return entries.map((entry) => (entry.classKey === classKey ? update(entry) : entry));
}

/** Appends a known cantrip or leveled spell (and spellbook entry when `knownMode === "acquire"`). */
export function appendKnownSpell2014(
  entries: readonly ClassSpellcasting2014[],
  classKey: string,
  spellKey: string,
  isCantrip: boolean,
): ClassSpellcasting2014[] {
  return updateClassSpellEntry2014(entries, classKey, (entry) => {
    if (isCantrip) return { ...entry, cantrips: dedupeSpellKeys2014([...entry.cantrips, spellKey]) };
    const spells = dedupeSpellKeys2014([...entry.spells, spellKey]);
    return entry.knownMode === "acquire" ? { ...entry, spells, spellbook: dedupeSpellKeys2014([...(entry.spellbook ?? []), spellKey]) } : { ...entry, spells };
  });
}

export function appendSpecialSpell(entries: readonly ClassSpellcasting2014[], classKey: string, special: ClassSpellEntry2014): ClassSpellcasting2014[] {
  return updateClassSpellEntry2014(entries, classKey, (entry) => ({
    ...entry,
    alwaysPrepared: special.alwaysPrepared ? dedupeSpellKeys2014([...entry.alwaysPrepared, special.spell]) : entry.alwaysPrepared,
    ritualOnly: special.ritualOnly ? dedupeSpellKeys2014([...entry.ritualOnly, special.spell]) : entry.ritualOnly,
    atWill: special.atWill ? dedupeSpellKeys2014([...entry.atWill, special.spell]) : entry.atWill,
    specialSpells: [...entry.specialSpells, special],
  }));
}

/** Modifier adding a special spell (invocation, boon, ritual-only, at-will) onto `classKey`'s spellcasting entry. */
export function classSpellEntryModifier2014(
  classKey: string,
  special: ClassSpellEntry2014,
  name: string,
  opts?: { modOpts?: ModifierOptions<Built2014>; alsoAddToKnown?: boolean },
): Modifier<Built2014> {
  return m2014.update(
    "spellcasting",
    (entries) =>
      opts?.alsoAddToKnown
        ? appendKnownSpell2014(appendSpecialSpell(entries, classKey, special), classKey, special.spell, special.level === 0)
        : appendSpecialSpell(entries, classKey, special),
    { ...opts?.modOpts, order: ADD_ORDER_2014, name },
  );
}

/** Compiles innate spell specs on a race, feat, or class into `innateSpells` modifiers. */
export function buildInnateSpellModifiers2014(sourceKey: string, sourceName: string, specs: readonly InnateSpellSpec2014[]): Modifier<Built2014>[] {
  return specs.flatMap((spec) => {
    const when = (q: Reader<Built2014>) => Math.max(1, q("totalLevel")) >= (spec.minLevel ?? 1);
    return [
      m2014.push("spellcasterSources", `${sourceKey}:${spec.spell}`, { deps: ["totalLevel"], when, name: sourceName }),
      m2014.push(
        "innateSpells",
        (q): InnateSpell2014 => ({
          spell: spec.spell,
          source: sourceKey,
          ability: spec.ability,
          ...spellNumbers2014(q, spec.ability),
          ...(spec.castLevel !== undefined ? { castLevel: spec.castLevel } : {}),
          ...(spec.atWill ? { atWill: true } : {}),
          ...(spec.ritualOnly ? { ritualOnly: true } : {}),
          ...(spec.uses ? { uses: spec.uses } : {}),
          ...(spec.castNote ? { castNote: spec.castNote } : {}),
        }),
        { deps: ["totalLevel", ...SPELL_NUMBER_DEPS_2014], when, name: sourceName },
      ),
    ];
  });
}

/** Compiles cantrip damage bonus specs on a class, race, or feat into `cantripDamageBonuses` modifiers. */
export function buildCantripDamageBonusModifiers2014(
  sourceName: string,
  specs: readonly CantripDamageBonus2014[],
  modOpts?: ModifierOptions<Built2014>,
): Modifier<Built2014>[] {
  return specs.map((spec) => m2014.push("cantripDamageBonuses", spec, { ...modOpts, name: spec.source || sourceName }));
}

/** Whether a class or another source gives the spell to the character. */
export function knowsSpellOrCantrip2014(built: Pick<Built2014, "spellcasting" | "innateSpells">, spellKey: string): boolean {
  return (
    built.spellcasting.some(
      (sc) =>
        sc.cantrips.includes(spellKey) ||
        sc.spells.includes(spellKey) ||
        sc.atWill.includes(spellKey) ||
        sc.specialSpells.some((entry) => entry.spell === spellKey),
    ) || built.innateSpells.some((innate) => innate.spell === spellKey)
  );
}

/**
 * A pick of a spell that the character knows already would do nothing. A class that prepares from its whole list knows
 * only the cantrips here: another class can learn a spell of that list.
 */
export function unknownSpellPrereq2014(spell: { key: string; name: string }): Prereq<Built2014> {
  return {
    label: `Does not know ${spell.name} already`,
    canChoose: (b) =>
      !knowsSpellOrCantrip2014(
        { innateSpells: b.innateSpells, spellcasting: b.spellcasting.map((sc) => (sc.knownMode === "all" ? { ...sc, spells: [] } : sc)) },
        spell.key,
      ),
    stillValid: () => true,
    failure: { code: "already-known", required: spell.key },
  };
}

/** Spell Mastery and Signature Spells take a spell of the spellbook. */
export function inSpellbookPrereq2014(classKey: string, spell: { key: string; name: string }): Prereq<Built2014> {
  return {
    label: `${spell.name} in the spellbook`,
    canChoose: (b) => b.spellcasting.every((sc) => sc.classKey !== classKey || !sc.spellbook || sc.spellbook.includes(spell.key)),
    failure: { code: "spellbook", required: spell.key },
  };
}
