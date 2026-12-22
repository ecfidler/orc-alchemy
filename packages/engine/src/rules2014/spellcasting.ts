// 2014 (SRD 5.1) spellcasting rules: spell save DC / attack bonus, prepared
// spell counts, direct entity prepared-spell read/write (ORC-120), Mystic
// Arcanum selections across SRD + enabled packs (ORC-494), innate spells, and
// structured class spellcasting adapters (ORC-540).

import type { Modifier, ModifierOptions, Reader } from "../core/modifiers.ts";
import { setValue } from "../core/mutations.ts";
import { type Option, option, type Prereq, type Selection, selection } from "../core/template.ts";
import type { ClassSpellcastingRecord2014, SpellRecord2014 } from "../format/srd51-schema.ts";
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
import { type Content2014, findRecord2014, grantFor2014, recordsOf2014 } from "./content.ts";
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
  return { saveDc: 8 + mod + pb + q("spellSaveDcBonus"), attackBonus: mod + pb + q("spellAttackBonus") };
}

/** 2014 prepared spell count: `Math.max(1, abilityMod + Math.floor(classLevel / factor))` (1 Cleric/Druid/Wizard, 2 Paladin). */
export function preparedSpellCount2014(abilityMod: number, classLevel: number, factor: 1 | 2 = 1): number {
  return Math.max(1, abilityMod + Math.floor(classLevel / factor));
}

function dedupeKeys(keys: readonly string[]): string[] {
  return [...new Set(keys.filter(Boolean))];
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

function updateClassEntry(
  entries: readonly ClassSpellcasting2014[],
  classKey: string,
  update: (entry: ClassSpellcasting2014) => ClassSpellcasting2014,
): ClassSpellcasting2014[] {
  return entries.map((entry) => (entry.classKey === classKey ? update(entry) : entry));
}

function appendSpecialSpell(entries: readonly ClassSpellcasting2014[], classKey: string, special: ClassSpellEntry2014): ClassSpellcasting2014[] {
  return updateClassEntry(entries, classKey, (entry) => ({
    ...entry,
    alwaysPrepared: special.alwaysPrepared ? dedupeKeys([...entry.alwaysPrepared, special.spell]) : entry.alwaysPrepared,
    ritualOnly: special.ritualOnly ? dedupeKeys([...entry.ritualOnly, special.spell]) : entry.ritualOnly,
    atWill: special.atWill ? dedupeKeys([...entry.atWill, special.spell]) : entry.atWill,
    specialSpells: [...entry.specialSpells, special],
  }));
}

function appendKnownSpell(entries: readonly ClassSpellcasting2014[], classKey: string, spellKey: string, isCantrip: boolean): ClassSpellcasting2014[] {
  return updateClassEntry(entries, classKey, (entry) => {
    if (isCantrip) return { ...entry, cantrips: dedupeKeys([...entry.cantrips, spellKey]) };
    const spells = dedupeKeys([...entry.spells, spellKey]);
    return entry.knownMode === "acquire" ? { ...entry, spells, spellbook: dedupeKeys([...(entry.spellbook ?? []), spellKey]) } : { ...entry, spells };
  });
}

function appendAlwaysPreparedSpells(
  entries: readonly ClassSpellcasting2014[],
  content: Content2014,
  classKey: string,
  spellKeys: readonly string[],
): ClassSpellcasting2014[] {
  return updateClassEntry(entries, classKey, (entry) => {
    const active = spellKeys.filter((key) => {
      const record = findRecord2014(content, "spells", key);
      return record === undefined || record.level <= entry.maxSpellLevel;
    });
    return active.length === 0
      ? entry
      : { ...entry, spells: dedupeKeys([...entry.spells, ...active]), alwaysPrepared: dedupeKeys([...entry.alwaysPrepared, ...active]) };
  });
}

/** Modifier adding always-prepared subclass spells (Domain, Oath, Circle) gated by `maxSpellLevel`. */
export function alwaysPreparedSpellsModifier2014(
  content: Content2014,
  classKey: string,
  spellKeys: readonly string[],
  name: string,
  options?: ModifierOptions<Built2014>,
): Modifier<Built2014> {
  return m2014.update("spellcasting", (entries) => appendAlwaysPreparedSpells(entries, content, classKey, spellKeys), {
    ...options,
    order: ADD_ORDER_2014,
    name,
  });
}

/** Builds a spell `Option<Built2014>` that adds `spell` to `classKey`'s cantrips, spells/spellbook, or special spells. */
export function spellOption2014(
  content: Content2014,
  classKey: string,
  spell: SpellRecord2014,
  sourceName: string,
  opts?: {
    modOpts?: ModifierOptions<Built2014>;
    special?: ClassSpellEntry2014;
    alsoAddToKnown?: boolean;
  },
): Option<Built2014> {
  const mods: Modifier<Built2014>[] = [];
  const baseModOpts: ModifierOptions<Built2014> = { ...opts?.modOpts, order: ADD_ORDER_2014, name: sourceName };
  if (opts?.special) {
    const special = opts.special;
    mods.push(m2014.update("spellcasting", (entries) => appendSpecialSpell(entries, classKey, special), baseModOpts));
  }
  if (!opts?.special || opts.alsoAddToKnown) {
    mods.push(m2014.update("spellcasting", (entries) => appendKnownSpell(entries, classKey, spell.key, spell.level === 0), baseModOpts));
  }
  return option<Built2014>({
    key: spell.key,
    name: spell.name,
    spellLevel: spell.level,
    help: spell.description,
    grant: grantFor2014(content, spell.key, "spells", sourceName),
    modifiers: mods,
  });
}

function matchingSpellOptions(
  content: Content2014,
  classKey: string,
  title: string,
  predicate: (spell: SpellRecord2014) => boolean,
  opts?: { modOpts?: ModifierOptions<Built2014>; makeSpecial?: (spell: SpellRecord2014) => ClassSpellEntry2014 },
): Option<Built2014>[] {
  return recordsOf2014(content, "spells")
    .filter(({ record }) => predicate(record))
    .map(({ record }) =>
      spellOption2014(content, classKey, record, title, {
        modOpts: opts?.modOpts,
        ...(opts?.makeSpecial ? { special: opts.makeSpecial(record) } : {}),
      }),
    );
}

function makeSpellSelection(
  key: string,
  name: string,
  tags: readonly string[],
  options: readonly Option<Built2014>[],
  extra: { min?: number; max?: number | null; multiselect?: boolean; ref?: readonly string[]; prereq?: (built: Built2014) => boolean } = {},
): Selection<Built2014> {
  return selection<Built2014>({ key, name, kind: "spell", tags, options, ...extra });
}

/** Filters `content` spells for a `ClassOptionPool2014` spell pool and builds `Option<Built2014>[]`. */
export function spellPoolOptions2014(
  content: Content2014,
  classKey: string,
  selectionKey: string,
  selectionName: string,
  pool: { classKey?: string; maxLevel?: number; exactLevel?: number; cantripsOnly?: boolean; anyClass?: boolean; ritualOnly?: boolean },
  modOpts?: ModifierOptions<Built2014>,
): Option<Built2014>[] {
  const listKey = pool.classKey ?? classKey;
  return matchingSpellOptions(
    content,
    classKey,
    selectionName,
    (s) => {
      if (!pool.anyClass && !s.classes.includes(listKey)) return false;
      if (pool.cantripsOnly && s.level !== 0) return false;
      if (pool.exactLevel !== undefined && s.level !== pool.exactLevel) return false;
      if (pool.maxLevel !== undefined && s.level > pool.maxLevel) return false;
      if (!pool.cantripsOnly && !pool.anyClass && pool.exactLevel === undefined && pool.maxLevel !== undefined && s.level === 0) return false;
      return !pool.ritualOnly || s.ritual;
    },
    {
      modOpts,
      ...(pool.ritualOnly ? { makeSpecial: (s) => ({ spell: s.key, source: selectionKey, level: s.level, ritualOnly: true, castNote: "Ritual only" }) } : {}),
    },
  );
}

/** Builds a per-level cantrips-known selection merged into `["class", classKey, selectionKey]`. */
export function cantripsKnownSelection2014(
  content: Content2014,
  classKey: string,
  className: string,
  level: number,
  count: number,
  opts?: { selectionKey?: string; spellListKey?: string; prereq?: (built: Built2014) => boolean; modOpts?: ModifierOptions<Built2014> },
): Selection<Built2014> {
  const key = opts?.selectionKey ?? `${classKey}-cantrips-known`;
  const listKey = opts?.spellListKey ?? classKey;
  const title = `${className} Cantrips Known`;
  const options = matchingSpellOptions(content, classKey, title, (s) => s.level === 0 && s.classes.includes(listKey), { modOpts: opts?.modOpts });
  return makeSpellSelection(key, title, ["level", `level-${level}`, "spell", "spells", "cantrip"], options, {
    ref: ["class", classKey, key],
    min: count,
    max: count,
    multiselect: true,
    prereq: opts?.prereq,
  });
}

/** Builds a per-level spells-known or spellbook selection merged into `["class", classKey, selectionKey]`. */
export function spellsKnownSelection2014(
  content: Content2014,
  classKey: string,
  className: string,
  level: number,
  count: number,
  progression: SpellProgression2014,
  knownMode: KnownMode2014,
  opts?: { selectionKey?: string; spellListKey?: string },
): Selection<Built2014> {
  const key = opts?.selectionKey ?? `${classKey}-spells-known`;
  const listKey = opts?.spellListKey ?? classKey;
  const title = `${className} Spells Known`;
  const maxSpellLevel = highestSpellLevel2014(progression, level);
  const options = matchingSpellOptions(content, classKey, title, (s) => s.level >= 1 && s.level <= maxSpellLevel && s.classes.includes(listKey));
  return makeSpellSelection(key, title, ["level", `level-${level}`, "spell", "spells"], options, {
    ref: ["class", classKey, key],
    min: count,
    max: knownMode === "acquire" ? null : count,
    multiselect: true,
  });
}

/**
 * Adds subclass expanded spells (for example Fiend Warlock) into `["class", classKey, selectionKey]`
 * with `min: 0, max: 0`, gating each spell option on the class's `maxSpellLevel >= spell.level`.
 */
export function expandedSpellsSelection2014(
  content: Content2014,
  classKey: string,
  className: string,
  spellKeys: readonly string[],
  minClassLevel: number,
  spellSelectionKey?: string,
  progression?: SpellProgression2014,
): Selection<Built2014> {
  const key = spellSelectionKey ?? `${classKey}-spells-known`;
  const title = `${className} Spells Known`;
  const gateFor = (spellLevel: number): ModifierOptions<Built2014> => ({
    deps: ["classLevels"],
    when: (q) => {
      const lvl = q("classLevels")[classKey] ?? 0;
      return lvl >= minClassLevel && (!progression || spellLevel === 0 || highestSpellLevel2014(progression, lvl) >= spellLevel);
    },
  });
  const prereqFor = (spellLevel: number): Prereq<Built2014>[] =>
    spellLevel <= 0
      ? []
      : [
          {
            label: `${className} spell level ${spellLevel}`,
            hideIfFail: true,
            canChoose: (b) => (b.spellcasting.find((s) => s.classKey === classKey)?.maxSpellLevel ?? 0) >= spellLevel,
            failure: { code: "spell-level", label: `${className} spell level ${spellLevel}`, minimum: spellLevel },
          },
        ];
  const options = spellKeys.map((spellKey) => {
    const record = findRecord2014(content, "spells", spellKey);
    if (record) return { ...spellOption2014(content, classKey, record, title, { modOpts: gateFor(record.level) }), prereqs: prereqFor(record.level) };
    return option<Built2014>({
      key: spellKey,
      name: spellKey,
      modifiers: [
        m2014.update("spellcasting", (entries) => appendKnownSpell(entries, classKey, spellKey, false), { ...gateFor(0), order: ADD_ORDER_2014, name: title }),
      ],
    });
  });
  return makeSpellSelection(key, title, ["spell", "spells", "expanded-spells"], options, {
    ref: ["class", classKey, key],
    min: 0,
    max: 0,
    multiselect: true,
    prereq: (built) => (built.classLevels[classKey] ?? 0) >= minClassLevel,
  });
}

/** Builds a Bard Magical Secrets selection (`bard-magical-secrets`, `ref: ["class", classKey, "magical-secrets"]`). */
export function magicalSecretsSelection2014(
  content: Content2014,
  classKey: string,
  className: string,
  level: number,
  progression: SpellProgression2014,
  count = 2,
  prereq?: (built: Built2014) => boolean,
): Selection<Built2014> {
  const title = `${className} Magical Secrets`;
  const maxSpellLevel = highestSpellLevel2014(progression, level);
  const modOpts = prereq ? { deps: ["classLevels" as const], when: (q: Reader<Built2014>) => (q("classLevels")[classKey] ?? 0) >= level } : undefined;
  const options = matchingSpellOptions(content, classKey, title, (s) => s.level <= maxSpellLevel, { modOpts });
  return makeSpellSelection(`${classKey}-magical-secrets`, title, ["level", `level-${level}`, "spell", "spells", "magical-secrets"], options, {
    ref: ["class", classKey, "magical-secrets"],
    min: count,
    max: count,
    multiselect: true,
    prereq,
  });
}

/** Builds Wizard level-18 Spell Mastery selections (`spell-mastery-level-1-spell` and `spell-mastery-level-2-spell`). */
export function spellMasterySelections2014(content: Content2014, classKey: string, level: number, spellListKey = classKey): Selection<Built2014>[] {
  return ([1, 2] as const).map((spellLevel) => {
    const key = `spell-mastery-level-${spellLevel}-spell`;
    const title = `Spell Mastery Level ${spellLevel} Spell`;
    const options = matchingSpellOptions(content, classKey, title, (s) => s.level === spellLevel && s.classes.includes(spellListKey), {
      makeSpecial: (s) => ({ spell: s.key, source: key, level: spellLevel, atWill: true, alwaysPrepared: true, castNote: "At will (Spell Mastery)" }),
    });
    return makeSpellSelection(key, title, ["level", `level-${level}`, "spell", "spells", "spell-mastery"], options, { min: 1, max: 1 });
  });
}

/** Builds Wizard level-20 Signature Spells selection (`signature-spells`, 2 3rd-level spells). */
export function signatureSpellsSelection2014(content: Content2014, classKey: string, level: number, spellListKey = classKey): Selection<Built2014> {
  const title = "Signature Spells";
  const options = matchingSpellOptions(content, classKey, title, (s) => s.level === 3 && s.classes.includes(spellListKey), {
    makeSpecial: (s) => ({
      spell: s.key,
      source: "signature-spells",
      level: 3,
      alwaysPrepared: true,
      uses: { amount: 1, recharge: "short-rest" },
      castNote: "Always prepared; 1/short rest without a spell slot",
    }),
  });
  return makeSpellSelection("signature-spells", title, ["level", `level-${level}`, "spell", "spells", "signature-spells"], options, {
    min: 2,
    max: 2,
    multiselect: true,
  });
}

/** Builds a Mystic Arcanum selection for `spellLevel` (6..9) across SRD 5.1, packs, and `characterCustom` (ORC-494). */
export function mysticArcanumSelection2014(
  content: Content2014,
  spellLevel: number,
  classKey = "warlock",
  selectionKey = `mystic-arcanum-spell-level-${spellLevel}`,
  minClassLevel = spellLevel * 2 - 1,
  spellListKey = classKey,
): Selection<Built2014> {
  const title = `Mystic Arcanum: Spell Level ${spellLevel}`;
  const options = matchingSpellOptions(content, classKey, title, (s) => s.level === spellLevel && s.classes.includes(spellListKey), {
    modOpts: { deps: ["classLevels"], when: (q) => (q("classLevels")[classKey] ?? 0) >= minClassLevel },
    makeSpecial: (s) => ({
      spell: s.key,
      source: selectionKey,
      level: spellLevel,
      uses: { amount: 1, recharge: "long-rest" },
      mysticArcanumLevel: spellLevel,
      castNote: "1/long rest (no spell slot)",
    }),
  });
  return makeSpellSelection(selectionKey, title, ["level", `level-${minClassLevel}`, "spell", "spells", "mystic-arcanum"], options, { min: 1, max: 1 });
}

/** Structured spellcasting specification accepted on 2014 class records. */
export type ClassSpellcastingSpec2014 = ClassSpellcastingRecord2014;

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
  const listKey = spec.spellListKey ?? classKey;

  const specialSpells = spec.specialSpells ? [...spec.specialSpells] : [];
  const alwaysPrepared = dedupeKeys([...(spec.alwaysPrepared ?? []), ...specialSpells.filter((s) => s.alwaysPrepared).map((s) => s.spell)]);
  const ritualOnly = dedupeKeys([...(spec.ritualOnly ?? []), ...specialSpells.filter((s) => s.ritualOnly).map((s) => s.spell)]);
  const atWill = dedupeKeys([...(spec.atWill ?? []), ...specialSpells.filter((s) => s.atWill).map((s) => s.spell)]);
  const cantrips = dedupeKeys(spec.cantrips ?? []);

  const spellbook = spec.knownMode === "acquire" ? dedupeKeys(spec.spellbook ?? spec.spells ?? []) : undefined;
  const spells =
    spec.knownMode === "all"
      ? dedupeKeys([
          ...classSpellList2014(content, listKey, maxSpellLevel)
            .filter((s) => s.level >= 1)
            .map((s) => s.key),
          ...(spec.spells ?? []),
        ])
      : dedupeKeys([...(spec.spells ?? []), ...(spellbook ?? [])]);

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

function addLevelSelection(map: Map<number, Selection<Built2014>[]>, level: number, sel: Selection<Built2014>): void {
  const list = map.get(level);
  if (list) list.push(sel);
  else map.set(level, [sel]);
}

function addCumulativeEntries(
  map: Map<number, Selection<Built2014>[]>,
  table: Readonly<Record<string, number>> | undefined,
  make: (level: number, delta: number) => Selection<Built2014>,
): void {
  if (!table) return;
  let prev = 0;
  for (let level = 1; level <= 20; level += 1) {
    const total = table[String(level)];
    if (total === undefined) continue;
    const delta = total - prev;
    if (delta > 0) addLevelSelection(map, level, make(level, delta));
    if (total > prev) prev = total;
  }
}

function buildSpellLevelSelections(
  content: Content2014,
  classKey: string,
  className: string,
  spec: ClassSpellcastingSpec2014,
): Map<number, Selection<Built2014>[]> {
  const byLevel = new Map<number, Selection<Built2014>[]>();
  const listKey = spec.spellListKey ?? classKey;

  addCumulativeEntries(byLevel, spec.cantripsKnownByLevel, (level, delta) =>
    cantripsKnownSelection2014(content, classKey, className, level, delta, { selectionKey: spec.cantripSelectionKey, spellListKey: listKey }),
  );
  for (const level of spec.magicalSecretsLevels ?? []) {
    addLevelSelection(byLevel, level, magicalSecretsSelection2014(content, classKey, className, level, spec.progression));
  }
  for (const spellLevel of spec.mysticArcanumLevels ?? []) {
    const unlockLevel = spellLevel * 2 - 1;
    addLevelSelection(
      byLevel,
      unlockLevel,
      mysticArcanumSelection2014(content, spellLevel, classKey, `mystic-arcanum-spell-level-${spellLevel}`, unlockLevel, listKey),
    );
  }
  if (spec.spellMasteryLevel !== undefined) {
    for (const sel of spellMasterySelections2014(content, classKey, spec.spellMasteryLevel, listKey)) addLevelSelection(byLevel, spec.spellMasteryLevel, sel);
  }
  if (spec.signatureSpellsLevel !== undefined) {
    addLevelSelection(byLevel, spec.signatureSpellsLevel, signatureSpellsSelection2014(content, classKey, spec.signatureSpellsLevel, listKey));
  }
  addCumulativeEntries(byLevel, spec.spellsKnownByLevel, (level, delta) =>
    spellsKnownSelection2014(content, classKey, className, level, delta, spec.progression, spec.knownMode, {
      selectionKey: spec.spellSelectionKey,
      spellListKey: listKey,
    }),
  );
  return byLevel;
}

/** Compiles a `ClassSpellcastingSpec2014` into class modifiers and per-level spell selections. */
export function buildClassSpellcastingParts2014(
  content: Content2014,
  classKey: string,
  className: string,
  spec: ClassSpellcastingSpec2014,
): { modifiers: Modifier<Built2014>[]; selections: Selection<Built2014>[]; levelSelections: Map<number, Selection<Built2014>[]> } {
  const startLevel = spec.startLevel ?? spellcastingStartLevel2014(spec.progression);
  const label = `${className} Spellcasting`;
  const active = (q: Reader<Built2014>) => (q("classLevels")[classKey] ?? 0) >= startLevel;
  const modifiers: Modifier<Built2014>[] = [
    m2014.push("spellcasterSources", classKey, { deps: ["classLevels"], when: active, name: label }),
    m2014.push("spellcasting", (q) => buildClassSpellcastingEntry(content, classKey, spec, q), {
      deps: ["classLevels", "preparedSpells", ...SPELL_NUMBER_DEPS_2014],
      when: active,
      name: label,
    }),
  ];
  return { modifiers, selections: [], levelSelections: buildSpellLevelSelections(content, classKey, className, spec) };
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
export function buildCantripDamageBonusModifiers2014(sourceName: string, specs: readonly CantripDamageBonus2014[]): Modifier<Built2014>[] {
  return specs.map((spec) => m2014.push("cantripDamageBonuses", spec, { name: spec.source || sourceName }));
}
