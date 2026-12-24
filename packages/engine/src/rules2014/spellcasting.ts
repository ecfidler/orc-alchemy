// 2014 (SRD 5.1) spellcasting rules: spell save DC / attack bonus, prepared
// spell counts, direct entity prepared-spell read/write (ORC-120), Mystic
// Arcanum selections across SRD + enabled packs (ORC-494), innate spells, and
// structured class spellcasting adapters (ORC-540).

import type { Modifier, Reader } from "../core/modifiers.ts";
import { setValue } from "../core/mutations.ts";
import { option, type Selection, selection } from "../core/template.ts";
import type { SpellRecord2014 } from "../format/srd51-schema.ts";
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
  type KnownMode2014,
  m2014,
} from "./built.ts";
import { type Content2014, grantFor2014, recordsOf2014 } from "./content.ts";
import { highestSpellLevel2014, type SpellProgression2014, spellcastingStartLevel2014 } from "./spell-slots.ts";

/** Spell save DC and spell attack bonus for one spellcasting ability. */
export interface SpellNumbers2014 {
  saveDc: number;
  attackBonus: number;
}

/** Dependencies required when calling `spellNumbers2014`. */
export const SPELL_NUMBER_DEPS_2014 = ["abilityModifiers", "proficiencyBonus", "spellAttackBonus", "spellSaveDcBonus"] as const;

/** Computes `saveDc` (`8 + mod + pb + spellSaveDcBonus`) and `attackBonus` (`mod + pb + spellAttackBonus`). */
export function spellNumbers2014(q: Reader<Built2014>, ability: Ability2014): SpellNumbers2014 {
  const mod = q("abilityModifiers")[ability];
  const pb = q("proficiencyBonus");
  return {
    saveDc: 8 + mod + pb + q("spellSaveDcBonus"),
    attackBonus: mod + pb + q("spellAttackBonus"),
  };
}

/**
 * 2014 prepared spell count: `Math.max(1, abilityMod + Math.floor(classLevel / factor))`.
 * `factor` is `1` for Cleric, Druid, and Wizard, and `2` for Paladin.
 */
export function preparedSpellCount2014(abilityMod: number, classLevel: number, factor: 1 | 2 = 1): number {
  return Math.max(1, abilityMod + Math.floor(classLevel / factor));
}

function dedupeKeys(keys: readonly string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const key of keys) {
    if (!key || seen.has(key)) continue;
    seen.add(key);
    out.push(key);
  }
  return out;
}

/** Normalizes and deduplicates a `preparedSpells` map from entity values. */
export function normalizePreparedSpellsMap(raw: Readonly<Record<string, readonly string[]>> | undefined): Record<string, string[]> {
  if (!raw) return {};
  const out: Record<string, string[]> = {};
  for (const [classKey, spells] of Object.entries(raw)) {
    if (Array.isArray(spells)) out[classKey] = dedupeKeys(spells);
  }
  return out;
}

/** Reads the directly prepared spell keys for `classKey` on `entity` (ORC-120). */
export function getPreparedSpells(entity: Entity2014, classKey: string): readonly string[] {
  const list = entity.values?.preparedSpells?.[classKey];
  return list ? dedupeKeys(list) : [];
}

/** Replaces the directly prepared spell keys for `classKey` on `entity` (ORC-120). */
export function setPreparedSpells(entity: Entity2014, classKey: string, spells: readonly string[]): Entity2014 {
  const current = entity.values?.preparedSpells ?? {};
  const deduped = dedupeKeys(spells);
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

/** Returns every spell in `content` (SRD 5.1 + enabled packs + `characterCustom`) whose `classes` includes `classKey`. */
export function classSpellList2014(content: Content2014, classKey: string, maxLevel?: number): SpellRecord2014[] {
  return recordsOf2014(content, "spells")
    .map((entry) => entry.record)
    .filter((spell) => spell.classes.includes(classKey) && (maxLevel === undefined || spell.level <= maxLevel));
}

function appendSpecialSpell(entries: readonly ClassSpellcasting2014[], classKey: string, special: ClassSpellEntry2014): ClassSpellcasting2014[] {
  return entries.map((entry) => {
    if (entry.classKey !== classKey) return entry;
    return {
      ...entry,
      alwaysPrepared: special.alwaysPrepared ? dedupeKeys([...entry.alwaysPrepared, special.spell]) : entry.alwaysPrepared,
      ritualOnly: special.ritualOnly ? dedupeKeys([...entry.ritualOnly, special.spell]) : entry.ritualOnly,
      atWill: special.atWill ? dedupeKeys([...entry.atWill, special.spell]) : entry.atWill,
      specialSpells: [...entry.specialSpells, special],
    };
  });
}

function ordinal(n: number): string {
  if (n === 1) return "1st";
  if (n === 2) return "2nd";
  if (n === 3) return "3rd";
  return `${n}th`;
}

/**
 * Builds a Mystic Arcanum selection for `spellLevel` (6..9) offering every spell
 * of `level === spellLevel` whose `classes` includes `classKey` across built-in
 * SRD 5.1, enabled user packs, and `characterCustom` (ORC-494).
 */
export function mysticArcanumSelection2014(
  content: Content2014,
  spellLevel: number,
  classKey = "warlock",
  selectionKey = `mystic-arcanum-${spellLevel}`,
  minClassLevel = spellLevel * 2 - 1,
): Selection<Built2014> {
  const title = `Mystic Arcanum (${ordinal(spellLevel)} Level)`;
  const options = recordsOf2014(content, "spells")
    .filter(({ record }) => record.level === spellLevel && record.classes.includes(classKey))
    .map(({ key, record }) =>
      option<Built2014>({
        key,
        name: record.name,
        spellLevel: record.level,
        help: record.description,
        grant: grantFor2014(content, key, "spells", title),
        modifiers: [
          m2014.update(
            "spellcasting",
            (entries) =>
              appendSpecialSpell(entries, classKey, {
                spell: key,
                source: selectionKey,
                level: spellLevel,
                uses: { amount: 1, recharge: "long-rest" },
                mysticArcanumLevel: spellLevel,
                castNote: "1/long rest (no spell slot)",
              }),
            {
              deps: ["classLevels"],
              when: (q) => (q("classLevels")[classKey] ?? 0) >= minClassLevel,
              order: ADD_ORDER_2014,
              name: title,
            },
          ),
        ],
      }),
    );

  return selection<Built2014>({
    key: selectionKey,
    name: title,
    kind: "spell",
    tags: ["spell", "spells", "mystic-arcanum"],
    min: 1,
    max: 1,
    options,
  });
}

/** Structured spellcasting specification accepted on 2014 class records. */
export interface ClassSpellcastingSpec2014 {
  ability: Ability2014;
  progression: SpellProgression2014;
  knownMode: KnownMode2014;
  preparedFactor?: 1 | 2;
  startLevel?: number;
  mysticArcanumLevels?: readonly number[];
  cantrips?: readonly string[];
  spells?: readonly string[];
  spellbook?: readonly string[];
  alwaysPrepared?: readonly string[];
  ritualOnly?: readonly string[];
  atWill?: readonly string[];
  specialSpells?: readonly ClassSpellEntry2014[];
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

function buildClassSpellcastingEntry(content: Content2014, classKey: string, spec: ClassSpellcastingSpec2014, q: Reader<Built2014>): ClassSpellcasting2014 {
  const classLevel = q("classLevels")[classKey] ?? 0;
  const maxSpellLevel = highestSpellLevel2014(spec.progression, classLevel);
  const numbers = spellNumbers2014(q, spec.ability);
  const preparedFactor: 1 | 2 | undefined = spec.knownMode === "schedule" ? undefined : (spec.preparedFactor ?? 1);
  const preparedCount = preparedFactor !== undefined ? preparedSpellCount2014(q("abilityModifiers")[spec.ability], classLevel, preparedFactor) : undefined;

  const specialSpells = spec.specialSpells ? [...spec.specialSpells] : [];
  const alwaysPrepared = dedupeKeys([...(spec.alwaysPrepared ?? []), ...specialSpells.filter((s) => s.alwaysPrepared).map((s) => s.spell)]);
  const ritualOnly = dedupeKeys([...(spec.ritualOnly ?? []), ...specialSpells.filter((s) => s.ritualOnly).map((s) => s.spell)]);
  const atWill = dedupeKeys([...(spec.atWill ?? []), ...specialSpells.filter((s) => s.atWill).map((s) => s.spell)]);
  const cantrips = dedupeKeys(spec.cantrips ?? []);

  let spells: string[];
  let spellbook: string[] | undefined;
  if (spec.knownMode === "all") {
    const classListKeys = classSpellList2014(content, classKey, maxSpellLevel)
      .filter((s) => s.level >= 1)
      .map((s) => s.key);
    spells = dedupeKeys([...classListKeys, ...(spec.spells ?? [])]);
  } else if (spec.knownMode === "acquire") {
    spellbook = dedupeKeys(spec.spellbook ?? spec.spells ?? []);
    spells = dedupeKeys([...(spec.spells ?? []), ...spellbook]);
  } else {
    spells = dedupeKeys(spec.spells ?? []);
  }

  return {
    classKey,
    ability: spec.ability,
    progression: spec.progression,
    saveDc: numbers.saveDc,
    attackBonus: numbers.attackBonus,
    knownMode: spec.knownMode,
    ...(preparedFactor !== undefined ? { preparedFactor } : {}),
    ...(preparedCount !== undefined ? { preparedCount } : {}),
    maxSpellLevel,
    cantrips,
    spells,
    ...(spellbook !== undefined ? { spellbook } : {}),
    prepared: dedupeKeys(q("preparedSpells")[classKey] ?? []),
    alwaysPrepared,
    ritualOnly,
    atWill,
    specialSpells,
  };
}

/** Compiles a `ClassSpellcastingSpec2014` into modifiers and Mystic Arcanum selections for `classOption2014`. */
export function buildClassSpellcastingParts2014(
  content: Content2014,
  classKey: string,
  className: string,
  spec: ClassSpellcastingSpec2014,
): { modifiers: Modifier<Built2014>[]; selections: Selection<Built2014>[] } {
  const startLevel = spec.startLevel ?? spellcastingStartLevel2014(spec.progression);
  const modifiers: Modifier<Built2014>[] = [
    m2014.push("spellcasterSources", classKey, {
      deps: ["classLevels"],
      when: (q) => (q("classLevels")[classKey] ?? 0) >= startLevel,
      name: `${className} Spellcasting`,
    }),
    m2014.push("spellcasting", (q) => buildClassSpellcastingEntry(content, classKey, spec, q), {
      deps: ["classLevels", "preparedSpells", ...SPELL_NUMBER_DEPS_2014],
      when: (q) => (q("classLevels")[classKey] ?? 0) >= startLevel,
      name: `${className} Spellcasting`,
    }),
  ];

  const selections: Selection<Built2014>[] = (spec.mysticArcanumLevels ?? []).map((spellLevel) => {
    const unlockLevel = spellLevel * 2 - 1;
    const base = mysticArcanumSelection2014(content, spellLevel, classKey, `mystic-arcanum-${spellLevel}`, unlockLevel);
    return selection<Built2014>({
      ...base,
      prereq: (built) => (built.classLevels[classKey] ?? 0) >= unlockLevel,
    });
  });

  return { modifiers, selections };
}

/** Compiles innate spell specs on a race, feat, or class into `innateSpells` modifiers. */
export function buildInnateSpellModifiers2014(sourceKey: string, sourceName: string, specs: readonly InnateSpellSpec2014[]): Modifier<Built2014>[] {
  return specs.flatMap((spec) => {
    const minLevel = spec.minLevel ?? 1;
    return [
      m2014.push("spellcasterSources", `${sourceKey}:${spec.spell}`, {
        deps: ["totalLevel"],
        when: (q) => Math.max(1, q("totalLevel")) >= minLevel,
        name: sourceName,
      }),
      m2014.push(
        "innateSpells",
        (q): InnateSpell2014 => {
          const numbers = spellNumbers2014(q, spec.ability);
          return {
            spell: spec.spell,
            source: sourceKey,
            ability: spec.ability,
            saveDc: numbers.saveDc,
            attackBonus: numbers.attackBonus,
            ...(spec.castLevel !== undefined ? { castLevel: spec.castLevel } : {}),
            ...(spec.atWill ? { atWill: true } : {}),
            ...(spec.ritualOnly ? { ritualOnly: true } : {}),
            ...(spec.uses ? { uses: spec.uses } : {}),
            ...(spec.castNote ? { castNote: spec.castNote } : {}),
          };
        },
        {
          deps: ["totalLevel", ...SPELL_NUMBER_DEPS_2014],
          when: (q) => Math.max(1, q("totalLevel")) >= minLevel,
          name: sourceName,
        },
      ),
    ];
  });
}

/** Compiles cantrip damage bonus specs on a class, race, or feat into `cantripDamageBonuses` modifiers. */
export function buildCantripDamageBonusModifiers2014(sourceName: string, specs: readonly CantripDamageBonus2014[]): Modifier<Built2014>[] {
  return specs.map((spec) => m2014.push("cantripDamageBonuses", spec, { name: spec.source || sourceName }));
}
