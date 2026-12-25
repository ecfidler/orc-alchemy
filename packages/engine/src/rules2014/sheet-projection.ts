// The sheet of a built 2014 character in a small stable form, for the tests that compare it with a recorded one: the
// accepted sheets of the fixtures (golden/2014/) and the sheets of the old engine (golden/2014-oracle/).

import { type Built2014, SKILLS_2014 } from "./built.ts";

type ProjectedSpellEntry = { source: string; key: string };
type ProjectedWeaponAttack = { key: string; attackBonus: number; damageModifier: number; proficient: boolean };
type ProjectedSpellModifier = { ability: string; saveDc: number; attackBonus: number };
type ProjectedResource = { name: string; max: number | "unlimited"; recharge: string };

export interface ProjectedSheet {
  abilities: Record<string, number>;
  abilityModifiers: Record<string, number>;
  proficiencyBonus: number;
  classLevels: Record<string, number>;
  totalLevel: number;
  unarmoredArmorClass: number;
  armorClass: number;
  armorClassOptions: { armor: string | null; shield: string | null; ac: number }[];
  maxHitPoints: number;
  hitDice: Record<string, number>;
  walk: number;
  fly: number;
  swim: number;
  darkvision: number;
  savingThrows: string[];
  saveBonuses: Record<string, number>;
  skills: string[];
  expertise: string[];
  skillBonuses: Record<string, number>;
  passivePerception: number;
  armorProficiencies: string[];
  weaponProficiencies: string[];
  toolProficiencies: string[];
  languages: string[];
  attacksPerAction: number;
  initiative: number;
  weaponAttacks: ProjectedWeaponAttack[];
  specialAttacks: { name: string; damage: string | null; damageType: string | null; save: string | null; saveDc: number | null }[];
  cantripAttacks: unknown[];
  spellsKnown: ProjectedSpellEntry[];
  spellModifiers: Record<string, ProjectedSpellModifier>;
  spellSlots: number[];
  pactSlots: { count: number; level: number } | null;
  features: string[];
  classResources: ProjectedResource[];
  carryingCapacity: number;
  totalWeight: number;
  coins: Record<string, number>;
  itemUses: { id: string; key: string; consumed: boolean; uses: unknown }[];
}

const normalizeSourceName = (source: string): string => source.trim().toLowerCase().replace(/\s+/g, "-");
const sortedUnique = (values: readonly string[]): string[] => [...new Set(values)].sort();
const sortedNumberRecord = (entries: readonly [string, number][]): Record<string, number> =>
  Object.fromEntries([...entries].sort(([a], [b]) => a.localeCompare(b)));
const SORTED_SKILL_KEYS = Object.keys(SKILLS_2014).sort();
const projectSkillBonuses = (source: Built2014["skillBonuses"]): Record<string, number> =>
  Object.fromEntries(SORTED_SKILL_KEYS.map((skill) => [skill, source[skill as keyof typeof source]]));

function projectSpells(built: Built2014): { spellsKnown: ProjectedSpellEntry[]; spellModifiers: Record<string, ProjectedSpellModifier> } {
  const seen = new Set<string>();
  const spellsKnown: ProjectedSpellEntry[] = [];
  const mods: Record<string, ProjectedSpellModifier> = {};
  const add = (source: string, key: string) => {
    const norm = normalizeSourceName(source);
    if (seen.has(`${norm}:${key}`)) return;
    seen.add(`${norm}:${key}`);
    spellsKnown.push({ source: norm, key });
  };
  for (const sc of built.spellcasting) {
    const source = normalizeSourceName(sc.classKey);
    mods[source] = { ability: sc.ability, saveDc: sc.saveDc, attackBonus: sc.attackBonus };
    for (const key of [...sc.cantrips, ...sc.spells, ...sc.alwaysPrepared, ...sc.ritualOnly, ...sc.atWill]) add(source, key);
    // The spells of an invocation and of Mystic Arcanum, which the old engine lists with the spells of the Warlock.
    for (const special of sc.specialSpells) add(source, special.spell);
  }
  for (const innate of built.innateSpells) {
    const source = normalizeSourceName(innate.source);
    add(source, innate.spell);
    if (!(source in mods)) mods[source] = { ability: innate.ability, saveDc: innate.saveDc, attackBonus: innate.attackBonus };
  }
  spellsKnown.sort((a, b) => a.source.localeCompare(b.source) || a.key.localeCompare(b.key));
  return { spellsKnown, spellModifiers: Object.fromEntries(Object.entries(mods).sort(([a], [b]) => a.localeCompare(b))) };
}

function projectResources(built: Built2014): ProjectedResource[] {
  const byName = new Map<string, ProjectedResource>();
  for (const res of built.resources) byName.set(res.name, { name: res.name, max: res.max, recharge: res.recharge });
  for (const feat of built.features) {
    if (feat.uses && !byName.has(feat.name)) byName.set(feat.name, { name: feat.name, max: feat.uses.amount, recharge: feat.uses.recharge });
  }
  // As the old engine does: it puts the use of an invocation spell on the invocation, and one count for all arcanum spells on Mystic Arcanum.
  const specials = built.spellcasting.flatMap((sc) => sc.specialSpells);
  for (const { uses, invocationCost } of specials) {
    if (uses && invocationCost) byName.set(invocationCost.featureName, { name: invocationCost.featureName, max: uses.amount, recharge: uses.recharge });
  }
  const arcana = specials.filter((special) => special.mysticArcanumLevel !== undefined);
  if (arcana.length > 0) byName.set("Mystic Arcanum", { name: "Mystic Arcanum", max: arcana.length, recharge: "long-rest" });
  return [...byName.values()].sort((a, b) => a.name.localeCompare(b.name));
}

function projectUnarmoredAc(built: Built2014): number {
  const unarmored = built.armorClassOptions.filter((o) => o.armor === null && o.shield === null);
  return unarmored.length > 0 ? Math.max(...unarmored.map((o) => o.ac)) : built.baseArmorClass;
}

/** The values of a built character that its sheet shows, with each list in a stable order. */
export function projectSheet(built: Built2014): ProjectedSheet {
  const { spellsKnown, spellModifiers } = projectSpells(built);
  return {
    abilities: { ...built.abilities },
    abilityModifiers: { ...built.abilityModifiers },
    proficiencyBonus: built.proficiencyBonus,
    classLevels: sortedNumberRecord(Object.entries(built.classLevels)),
    totalLevel: built.totalLevel,
    unarmoredArmorClass: projectUnarmoredAc(built),
    armorClass: built.armorClass,
    armorClassOptions: built.armorClassOptions.map((o) => ({ armor: o.armor, shield: o.shield, ac: o.ac })),
    maxHitPoints: built.maxHitPoints,
    hitDice: sortedNumberRecord(Object.entries(built.hitPointDice)),
    walk: built.speed,
    fly: built.speeds.fly ?? 0,
    swim: built.speeds.swim ?? 0,
    darkvision: built.darkvision,
    savingThrows: sortedUnique(built.savingThrowProficiencies),
    saveBonuses: { ...built.saveBonuses },
    skills: sortedUnique(built.skillProficiencies),
    expertise: sortedUnique(built.expertise),
    skillBonuses: projectSkillBonuses(built.skillBonuses),
    passivePerception: built.passivePerception,
    armorProficiencies: sortedUnique(built.armorProficiencies),
    weaponProficiencies: sortedUnique(built.weaponProficiencies),
    toolProficiencies: sortedUnique(built.toolProficiencies),
    languages: sortedUnique(built.languages),
    attacksPerAction: built.attacksPerAction,
    initiative: built.initiative,
    weaponAttacks: [...built.weaponAttacks]
      .map((w) => ({ key: w.key, attackBonus: w.attackBonus, damageModifier: w.damageModifier, proficient: w.proficient }))
      .sort((a, b) => a.key.localeCompare(b.key)),
    specialAttacks: [...built.specialAttacks]
      .map((a) => ({ name: a.name, damage: a.damage ?? null, damageType: a.damageType ?? null, save: a.save ?? null, saveDc: a.saveDc ?? null }))
      .sort((a, b) => a.name.localeCompare(b.name)),
    cantripAttacks: [...built.cantripAttacks].sort((a, b) => a.key.localeCompare(b.key)),
    spellsKnown,
    spellModifiers,
    spellSlots: [...built.spellSlots],
    pactSlots: built.pactSlots ? { count: built.pactSlots.count, level: built.pactSlots.level } : null,
    features: sortedUnique(built.features.map((f) => f.name)),
    classResources: projectResources(built),
    carryingCapacity: built.carryingCapacity,
    totalWeight: built.totalWeight,
    coins: { ...built.coins },
    itemUses: [...built.itemUses].map((u) => ({ id: u.id, key: u.key, consumed: u.consumed, uses: u.uses ?? null })).sort((a, b) => a.id.localeCompare(b.id)),
  };
}
