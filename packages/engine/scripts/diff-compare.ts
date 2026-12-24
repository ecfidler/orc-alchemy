// Canonical sheet projection, field-by-field comparison, DMV weight
// calculation, and known intentional difference classification (ORC-239).

import type { Built2014 as DmvBuilt2014 } from "@pubdoor/dmv";
import dmvArmorList from "@pubdoor/dmv/content/armor.json" with { type: "json" };
import dmvEquipmentList from "@pubdoor/dmv/content/equipment.json" with { type: "json" };
import dmvMagicItemsList from "@pubdoor/dmv/content/magic-items.json" with { type: "json" };
import dmvWeaponsList from "@pubdoor/dmv/content/weapons.json" with { type: "json" };
import { ABILITIES_2014, COIN_KEYS, COINS_PER_POUND, type Built2014 as EngineBuilt2014, SKILLS_2014 } from "../src/rules2014/built.ts";
import { parseDmvWeight, SRD51_MISSING_ARMOR_WEIGHTS, SRD51_MISSING_EQUIPMENT_WEIGHTS } from "./srd51-weights.ts";

export const KNOWN_DIFFERENCE_DESCRIPTIONS = {
  "ORC-277": "SRD 5.1 spell fixes (tsunami, heroes-feast, rewritten spells, structured cantrip attacks)",
  "ORC-494": "Racial innate spell and Warlock Mystic Arcanum fixes",
  "ORC-495": "Dragonborn Breath Weapon damage scaling, save DC, and short-rest recharge fixes",
  "ORC-527": "Magic-item charges, uses, and consumed flags",
  "ORC-528": "Item weight fixes missing from @pubdoor/dmv (Shield 6 lb. and 33 tools/instruments)",
  "tie-break-first-use": "Tie-breaking by first use (identical values in different order)",
} as const;

export type KnownDifferenceCode = keyof typeof KNOWN_DIFFERENCE_DESCRIPTIONS;
export interface KnownDifferenceTag {
  code: KnownDifferenceCode;
  reason: string;
}

type ProjectedSpellEntry = { source: string; key: string };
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
  weaponAttacks: { key: string; attackBonus: number; damageModifier: number; proficient: boolean }[];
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
  itemUses: { id: string; key: string; consumed: boolean; uses: unknown }[];
}

const FIELDS_BY_GROUP = {
  abilities: ["abilities", "abilityModifiers", "proficiencyBonus"],
  classes: ["classLevels", "totalLevel"],
  ac: ["unarmoredArmorClass", "armorClass", "armorClassOptions"],
  hp: ["maxHitPoints"],
  hitDice: ["hitDice"],
  speeds: ["walk", "fly", "swim", "darkvision"],
  proficiencies: [
    "savingThrows",
    "saveBonuses",
    "skills",
    "expertise",
    "skillBonuses",
    "passivePerception",
    "armorProficiencies",
    "weaponProficiencies",
    "toolProficiencies",
    "languages",
  ],
  attacks: ["attacksPerAction", "initiative", "weaponAttacks", "specialAttacks"],
  cantripAttacks: ["cantripAttacks"],
  spells: ["spellsKnown", "spellModifiers"],
  slots: ["spellSlots"],
  pactSlots: ["pactSlots"],
  features: ["features"],
  classResources: ["classResources"],
  carryingCapacity: ["carryingCapacity", "totalWeight", "itemUses"],
} as const satisfies Record<string, readonly (keyof ProjectedSheet)[]>;

export type SheetGroup = keyof typeof FIELDS_BY_GROUP;

export interface FieldDiff {
  group: SheetGroup;
  field: string;
  dmv: unknown;
  engine: unknown;
  intentional?: KnownDifferenceTag;
}

export interface KnownDiffContext {
  missingWeightItems: readonly string[];
  expectedMissingWeightDelta: number;
  isDragonborn: boolean;
  mysticArcanumSpells: readonly string[];
  innateSources: readonly string[];
}

export const TRACKED_SHEET_FIELDS: readonly { group: SheetGroup; field: keyof ProjectedSheet }[] = (
  Object.entries(FIELDS_BY_GROUP) as [SheetGroup, readonly (keyof ProjectedSheet)[]][]
).flatMap(([group, fields]) => fields.map((field) => ({ group, field })));

const ORC_277_SPELL_KEYS = new Set([
  "tsunami",
  "heroes-feast",
  "animal-messenger",
  "antipathy-sympathy",
  "astral-projection",
  "call-lightning",
  "clone",
  "control-weather",
  "demiplane",
  "find-greater-steed",
  "simulacrum",
]);
const INNATE_RACE_SOURCES = new Set(["tiefling", "drow", "dark-elf", "dark-elf-drow-", "elf", "high-elf", "gnome", "forest-gnome", "dragonborn"]);
const COIN_KEY_SET: ReadonlySet<string> = new Set(COIN_KEYS);
const SORTED_SKILL_KEYS = Object.keys(SKILLS_2014).sort();

type RawWeightItem = { key?: unknown; weight?: unknown; type?: unknown; "base-armor"?: unknown };

function buildWeightMap(items: readonly RawWeightItem[]): Map<string, number> {
  const map = new Map<string, number>();
  for (const item of items) {
    if (typeof item.key !== "string") continue;
    const weight = parseDmvWeight(item.weight);
    if (weight !== undefined) map.set(item.key, weight);
  }
  return map;
}

const DMV_ARMOR_WEIGHTS = buildWeightMap(dmvArmorList as RawWeightItem[]);
const DMV_WEAPON_WEIGHTS = buildWeightMap(dmvWeaponsList as RawWeightItem[]);
const DMV_EQUIPMENT_WEIGHTS = buildWeightMap(dmvEquipmentList as RawWeightItem[]);
const DMV_MAGIC_ITEM_WEIGHTS = buildWeightMap(dmvMagicItemsList as RawWeightItem[]);
const DMV_MAGIC_SHIELD_KEYS = new Set(
  (dmvMagicItemsList as RawWeightItem[])
    .filter((item) => typeof item.key === "string" && (item.type === "shield" || item["base-armor"] === "shield"))
    .map((item) => item.key as string),
);

const stripNs = (key: string): string => (key.includes("/") ? key.slice(key.lastIndexOf("/") + 1) : key);
const sortedUnique = (values: readonly string[]): string[] => [...new Set(values)].sort();
const normalizeSourceName = (source: string): string => source.trim().toLowerCase().replace(/\s+/g, "-");
const sortedNumberRecord = (entries: readonly [string, number][]): Record<string, number> =>
  Object.fromEntries([...entries].sort(([a], [b]) => a.localeCompare(b)));
const projectSkillBonuses = (source: Readonly<Record<string, number>> | null | undefined): Record<string, number> =>
  Object.fromEntries(SORTED_SKILL_KEYS.map((skill) => [skill, source?.[skill] ?? 0]));
const projectDmvAbilities = (record: Record<string, number> | null | undefined): Record<string, number> =>
  Object.fromEntries(ABILITIES_2014.map((ab) => [ab, record?.[`orcpub.dnd.e5.character/${ab}`] ?? record?.[ab] ?? 0]));

function readInventoryQty(entry: unknown): number {
  if (!entry || typeof entry !== "object") return 1;
  const raw = (entry as Record<string, unknown>)["orcpub.dnd.e5.character.equipment/quantity"] ?? (entry as Record<string, unknown>).quantity;
  if (typeof raw === "number" && Number.isFinite(raw)) return Math.max(0, Math.trunc(raw));
  if (typeof raw === "string" && /^\d+$/.test(raw.trim())) return Number.parseInt(raw.trim(), 10);
  return 1;
}

function sumDmvInventoryWeights(inv: Record<string, unknown> | null | undefined, maps: readonly ReadonlyMap<string, number>[]): number {
  if (!inv || typeof inv !== "object") return 0;
  let total = 0;
  for (const [key, entry] of Object.entries(inv)) {
    const weight = maps.find((m) => m.has(key))?.get(key);
    if (weight !== undefined) total += weight * readInventoryQty(entry);
  }
  return total;
}

function sumDmvCustomEquipmentWeight(customEquipment: unknown): number {
  if (!Array.isArray(customEquipment)) return 0;
  let total = 0;
  for (const entry of customEquipment) {
    if (!entry || typeof entry !== "object") continue;
    const rec = entry as Record<string, unknown>;
    const weight = parseDmvWeight(rec["orcpub.dnd.e5.character.equipment/weight"] ?? rec.weight);
    if (weight !== undefined) total += weight * readInventoryQty(rec);
  }
  return total;
}

/** Computes total carried weight on a `@pubdoor/dmv` built sheet using DMV's own content weights + 1/50 lb per coin. */
export function computeDmvTotalWeight(dmv: DmvBuilt2014): number {
  let total =
    sumDmvInventoryWeights(dmv.armor, [DMV_ARMOR_WEIGHTS, DMV_EQUIPMENT_WEIGHTS]) +
    sumDmvInventoryWeights(dmv.weapons, [DMV_WEAPON_WEIGHTS, DMV_EQUIPMENT_WEIGHTS]) +
    sumDmvInventoryWeights(dmv.equipment, [DMV_EQUIPMENT_WEIGHTS, DMV_WEAPON_WEIGHTS, DMV_ARMOR_WEIGHTS]) +
    sumDmvInventoryWeights(dmv["magic-armor"], [DMV_MAGIC_ITEM_WEIGHTS, DMV_ARMOR_WEIGHTS]) +
    sumDmvInventoryWeights(dmv["magic-weapons"], [DMV_MAGIC_ITEM_WEIGHTS, DMV_WEAPON_WEIGHTS]) +
    sumDmvInventoryWeights(dmv["magic-items"], [DMV_MAGIC_ITEM_WEIGHTS, DMV_EQUIPMENT_WEIGHTS]) +
    sumDmvCustomEquipmentWeight(dmv["custom-equipment"]);

  if (dmv.treasure && typeof dmv.treasure === "object") {
    let coins = 0;
    for (const [key, entry] of Object.entries(dmv.treasure)) {
      if (COIN_KEY_SET.has(key)) coins += readInventoryQty(entry);
    }
    total += coins / COINS_PER_POUND;
  }
  return Math.round(total * 1_000_000) / 1_000_000;
}

function projectDmvHitDice(dmv: DmvBuilt2014): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const info of Object.values(dmv.levels ?? {})) {
    if (info["hit-die"] > 0 && info["class-level"] > 0) counts[`d${info["hit-die"]}`] = (counts[`d${info["hit-die"]}`] ?? 0) + info["class-level"];
  }
  return sortedNumberRecord(Object.entries(counts));
}

function projectDmvSlots(dmv: DmvBuilt2014): { spellSlots: number[]; pactSlots: { count: number; level: number } | null } {
  const slots = [0, 0, 0, 0, 0, 0, 0, 0, 0];
  for (const [lvlStr, count] of Object.entries(dmv["spell-slots"] ?? {})) {
    const idx = Number.parseInt(lvlStr, 10) - 1;
    if (idx >= 0 && idx < 9 && typeof count === "number") slots[idx] = count;
  }
  const warlockLevel = dmv["class-level"]?.warlock ?? 0;
  let pactSlots: { count: number; level: number } | null = null;
  if (dmv["pact-magic?"] && warlockLevel > 0) {
    const count = warlockLevel <= 1 ? 1 : warlockLevel <= 10 ? 2 : warlockLevel <= 16 ? 3 : 4;
    pactSlots = { count, level: Math.min(5, Math.ceil(warlockLevel / 2)) };
    slots[pactSlots.level - 1] = Math.max(0, slots[pactSlots.level - 1] - pactSlots.count);
  }
  return { spellSlots: slots, pactSlots };
}

function projectDmvSpells(dmv: DmvBuilt2014): { spellsKnown: ProjectedSpellEntry[]; spellModifiers: Record<string, ProjectedSpellModifier> } {
  const seen = new Set<string>();
  const spellsKnown: ProjectedSpellEntry[] = [];
  for (const bucket of Object.values(dmv["spells-known"] ?? {})) {
    for (const [tuple] of bucket?.__entries ?? []) {
      const source = normalizeSourceName(tuple[0]);
      const id = `${source}:${tuple[1]}`;
      if (seen.has(id)) continue;
      seen.add(id);
      spellsKnown.push({ source, key: tuple[1] });
    }
  }
  spellsKnown.sort((a, b) => a.source.localeCompare(b.source) || a.key.localeCompare(b.key));
  const spellModifiers: Record<string, ProjectedSpellModifier> = {};
  for (const [name, mod] of Object.entries(dmv["spell-modifiers"] ?? {}).sort(([a], [b]) => a.localeCompare(b))) {
    spellModifiers[normalizeSourceName(name)] = { ability: stripNs(mod.ability), saveDc: mod["spell-save-dc"], attackBonus: mod["spell-attack-modifier"] };
  }
  return { spellsKnown, spellModifiers };
}

function projectDmvFeaturesAndResources(dmv: DmvBuilt2014): { features: string[]; resources: ProjectedResource[] } {
  const all = [...(dmv.traits ?? []), ...(dmv.actions ?? []), ...(dmv["bonus-actions"] ?? []), ...(dmv.reactions ?? [])];
  const features = sortedUnique(all.map((f) => f.name).filter((name): name is string => typeof name === "string" && name.length > 0));
  const resourceMap = new Map<string, ProjectedResource>();
  for (const feat of all) {
    const freq = feat.frequency as { amount?: number | string; units?: string } | undefined;
    if (!freq || typeof feat.name !== "string" || freq.amount === undefined || !freq.units) continue;
    const bareUnit = stripNs(freq.units);
    resourceMap.set(feat.name, {
      name: feat.name,
      max: typeof freq.amount === "number" ? freq.amount : "unlimited",
      recharge: bareUnit === "rest" ? "short-rest" : bareUnit,
    });
  }
  return { features, resources: [...resourceMap.values()].sort((a, b) => a.name.localeCompare(b.name)) };
}

function projectDmvSpecialAttacks(dmv: DmvBuilt2014): ProjectedSheet["specialAttacks"] {
  return (dmv.attacks ?? [])
    .map((atk) => {
      const mod = atk["damage-modifier"] ?? 0;
      const signedMod = mod === 0 ? "" : mod > 0 ? `+${mod}` : `${mod}`;
      return {
        name: atk.name,
        damage: atk["damage-die-count"] && atk["damage-die"] ? `${atk["damage-die-count"]}d${atk["damage-die"]}${signedMod}` : null,
        damageType: atk["damage-type"] ?? null,
        save: atk.save ? stripNs(atk.save) : null,
        saveDc: atk["save-dc"] ?? null,
      };
    })
    .sort((a, b) => a.name.localeCompare(b.name));
}

function projectDmvArmorClass(dmv: DmvBuilt2014): number {
  const wornArmor = typeof dmv["worn-armor"] === "string" ? dmv["worn-armor"] : null;
  const wieldedShield = typeof dmv["wielded-shield"] === "string" ? dmv["wielded-shield"] : null;
  const match = (dmv["armor-class-with-armor"] ?? []).find((o) => o.armor === wornArmor && o.shield === wieldedShield);
  return match ? match.ac : dmv["armor-class"];
}

/** Projects a `@pubdoor/dmv` `Built2014` onto the canonical comparable sheet shape. */
export function projectDmvSheet(dmv: DmvBuilt2014): ProjectedSheet {
  const abilities = projectDmvAbilities(dmv.abilities);
  const { spellSlots, pactSlots } = projectDmvSlots(dmv);
  const { spellsKnown, spellModifiers } = projectDmvSpells(dmv);
  const { features, resources } = projectDmvFeaturesAndResources(dmv);
  const weaponAttacks = Object.entries(dmv["weapon-modifiers"] ?? {})
    .flatMap(([key, mod]) => (mod ? [{ key, attackBonus: mod["best-attack"], damageModifier: mod["best-damage"], proficient: mod["has-prof?"] }] : []))
    .sort((a, b) => a.key.localeCompare(b.key));
  return {
    abilities,
    abilityModifiers: projectDmvAbilities(dmv["ability-bonuses"]),
    proficiencyBonus: dmv["proficiency-bonus"],
    classLevels: sortedNumberRecord(Object.entries(dmv["class-level"] ?? {})),
    totalLevel: dmv["total-levels"],
    unarmoredArmorClass: dmv["armor-class"],
    armorClass: projectDmvArmorClass(dmv),
    armorClassOptions: (dmv["armor-class-with-armor"] ?? []).map((o) => ({ armor: o.armor, shield: o.shield, ac: o.ac })),
    maxHitPoints: dmv["max-hit-points"],
    hitDice: projectDmvHitDice(dmv),
    walk: dmv["base-land-speed"],
    fly: dmv["base-flying-speed"],
    swim: dmv["base-swimming-speed"],
    darkvision: dmv.darkvision,
    savingThrows: sortedUnique((dmv["saving-throws"] ?? []).map(stripNs)),
    saveBonuses: projectDmvAbilities(dmv["save-bonuses"]),
    skills: sortedUnique(Object.keys(dmv["skill-profs"] ?? {})),
    expertise: sortedUnique(dmv["skill-expertise"] ?? []),
    skillBonuses: projectSkillBonuses(dmv["skill-bonuses"]),
    passivePerception: dmv["passive-perception"],
    armorProficiencies: sortedUnique(dmv["armor-profs"] ?? []),
    weaponProficiencies: sortedUnique(dmv["weapon-profs"] ?? []),
    toolProficiencies: sortedUnique(Object.keys(dmv["tool-profs"] ?? {})),
    languages: sortedUnique(dmv.languages ?? []),
    attacksPerAction: dmv["number-of-attacks"],
    initiative: dmv.initiative,
    weaponAttacks,
    specialAttacks: projectDmvSpecialAttacks(dmv),
    cantripAttacks: [],
    spellsKnown,
    spellModifiers,
    spellSlots,
    pactSlots,
    features,
    classResources: resources,
    carryingCapacity: abilities.str * 15,
    totalWeight: computeDmvTotalWeight(dmv),
    itemUses: [],
  };
}

function projectEngineSpells(engine: EngineBuilt2014): { spellsKnown: ProjectedSpellEntry[]; spellModifiers: Record<string, ProjectedSpellModifier> } {
  const seen = new Set<string>();
  const spellsKnown: ProjectedSpellEntry[] = [];
  const mods: Record<string, ProjectedSpellModifier> = {};
  const add = (source: string, key: string) => {
    const norm = normalizeSourceName(source);
    if (seen.has(`${norm}:${key}`)) return;
    seen.add(`${norm}:${key}`);
    spellsKnown.push({ source: norm, key });
  };
  for (const sc of engine.spellcasting) {
    const source = normalizeSourceName(sc.classKey);
    mods[source] = { ability: sc.ability, saveDc: sc.saveDc, attackBonus: sc.attackBonus };
    for (const key of [...sc.cantrips, ...sc.spells, ...sc.alwaysPrepared, ...sc.ritualOnly, ...sc.atWill]) add(source, key);
  }
  for (const innate of engine.innateSpells) {
    const source = normalizeSourceName(innate.source);
    add(source, innate.spell);
    if (!(source in mods)) mods[source] = { ability: innate.ability, saveDc: innate.saveDc, attackBonus: innate.attackBonus };
  }
  spellsKnown.sort((a, b) => a.source.localeCompare(b.source) || a.key.localeCompare(b.key));
  return { spellsKnown, spellModifiers: Object.fromEntries(Object.entries(mods).sort(([a], [b]) => a.localeCompare(b))) };
}

function projectEngineResources(engine: EngineBuilt2014): ProjectedResource[] {
  const byName = new Map<string, ProjectedResource>();
  for (const res of engine.resources) byName.set(res.name, { name: res.name, max: res.max, recharge: res.recharge });
  for (const feat of engine.features) {
    if (feat.uses && !byName.has(feat.name)) byName.set(feat.name, { name: feat.name, max: feat.uses.amount, recharge: feat.uses.recharge });
  }
  return [...byName.values()].sort((a, b) => a.name.localeCompare(b.name));
}

function projectEngineUnarmoredAc(engine: EngineBuilt2014): number {
  const unarmored = engine.armorClassOptions.filter((o) => o.armor === null && o.shield === null);
  return unarmored.length > 0 ? Math.max(...unarmored.map((o) => o.ac)) : engine.baseArmorClass;
}

/** Projects a `packages/engine` `Built2014` onto the canonical comparable sheet shape. */
export function projectEngineSheet(engine: EngineBuilt2014): ProjectedSheet {
  const { spellsKnown, spellModifiers } = projectEngineSpells(engine);
  return {
    abilities: { ...engine.abilities },
    abilityModifiers: { ...engine.abilityModifiers },
    proficiencyBonus: engine.proficiencyBonus,
    classLevels: sortedNumberRecord(Object.entries(engine.classLevels)),
    totalLevel: engine.totalLevel,
    unarmoredArmorClass: projectEngineUnarmoredAc(engine),
    armorClass: engine.armorClass,
    armorClassOptions: engine.armorClassOptions.map((o) => ({ armor: o.armor, shield: o.shield, ac: o.ac })),
    maxHitPoints: engine.maxHitPoints,
    hitDice: sortedNumberRecord(Object.entries(engine.hitPointDice)),
    walk: engine.speed,
    fly: engine.speeds.fly ?? 0,
    swim: engine.speeds.swim ?? 0,
    darkvision: engine.darkvision,
    savingThrows: sortedUnique(engine.savingThrowProficiencies),
    saveBonuses: { ...engine.saveBonuses },
    skills: sortedUnique(engine.skillProficiencies),
    expertise: sortedUnique(engine.expertise),
    skillBonuses: projectSkillBonuses(engine.skillBonuses),
    passivePerception: engine.passivePerception,
    armorProficiencies: sortedUnique(engine.armorProficiencies),
    weaponProficiencies: sortedUnique(engine.weaponProficiencies),
    toolProficiencies: sortedUnique(engine.toolProficiencies),
    languages: sortedUnique(engine.languages),
    attacksPerAction: engine.attacksPerAction,
    initiative: engine.initiative,
    weaponAttacks: [...engine.weaponAttacks]
      .map((w) => ({ key: w.key, attackBonus: w.attackBonus, damageModifier: w.damageModifier, proficient: w.proficient }))
      .sort((a, b) => a.key.localeCompare(b.key)),
    specialAttacks: [...engine.specialAttacks]
      .map((a) => ({ name: a.name, damage: a.damage ?? null, damageType: a.damageType ?? null, save: a.save ?? null, saveDc: a.saveDc ?? null }))
      .sort((a, b) => a.name.localeCompare(b.name)),
    cantripAttacks: [...engine.cantripAttacks].sort((a, b) => a.key.localeCompare(b.key)),
    spellsKnown,
    spellModifiers,
    spellSlots: [...engine.spellSlots],
    pactSlots: engine.pactSlots ? { count: engine.pactSlots.count, level: engine.pactSlots.level } : null,
    features: sortedUnique(engine.features.map((f) => f.name)),
    classResources: projectEngineResources(engine),
    carryingCapacity: engine.carryingCapacity,
    totalWeight: engine.totalWeight,
    itemUses: [...engine.itemUses].map((u) => ({ id: u.id, key: u.key, consumed: u.consumed, uses: u.uses ?? null })).sort((a, b) => a.id.localeCompare(b.id)),
  };
}

function collectMissingWeightInfo(engine: EngineBuilt2014): { missingWeightItems: string[]; expectedMissingWeightDelta: number } {
  const matched = new Set<string>();
  let expectedDelta = 0;
  for (const item of engine.inventory) {
    if (item.custom || item.quantity <= 0) continue;
    const isMagicShield = DMV_MAGIC_SHIELD_KEYS.has(item.key) && !DMV_MAGIC_ITEM_WEIGHTS.has(item.key);
    const weight =
      SRD51_MISSING_ARMOR_WEIGHTS[item.key] ?? SRD51_MISSING_EQUIPMENT_WEIGHTS[item.key] ?? (isMagicShield ? SRD51_MISSING_ARMOR_WEIGHTS.shield : undefined);
    if (weight === undefined) continue;
    expectedDelta += weight * item.quantity;
    matched.add(`${item.key} (${weight} lb.)`);
  }
  return { missingWeightItems: [...matched].sort(), expectedMissingWeightDelta: Math.round(expectedDelta * 1_000_000) / 1_000_000 };
}

function collectMysticArcanumAndInnate(dmv: DmvBuilt2014): { mysticArcanumSpells: string[]; innateSources: string[] } {
  const mystic = new Set<string>();
  const innate = new Set<string>();
  for (const [lvlStr, bucket] of Object.entries(dmv["spells-known"] ?? {})) {
    const level = Number.parseInt(lvlStr, 10);
    for (const [tuple, entry] of bucket?.__entries ?? []) {
      const source = normalizeSourceName(tuple[0]);
      if (INNATE_RACE_SOURCES.has(source)) innate.add(source);
      if (entry?.qualifier === "uses Mystic Arcanum" || (source === "warlock" && level >= 6)) mystic.add(tuple[1]);
    }
  }
  return { mysticArcanumSpells: [...mystic].sort(), innateSources: [...innate].sort() };
}

/** Extracts context needed for classifying known intentional differences. */
export function extractKnownDiffContext(dmv: DmvBuilt2014, engine: EngineBuilt2014): KnownDiffContext {
  const { mysticArcanumSpells, innateSources } = collectMysticArcanumAndInnate(dmv);
  const { missingWeightItems, expectedMissingWeightDelta } = collectMissingWeightInfo(engine);
  const dmvRace = typeof dmv.race === "string" ? dmv.race.toLowerCase() : "";
  return {
    missingWeightItems,
    expectedMissingWeightDelta,
    isDragonborn: dmvRace.includes("dragonborn") || engine.race === "dragonborn",
    mysticArcanumSpells,
    innateSources,
  };
}

function isSameMultisetInDifferentOrder(a: unknown, b: unknown): boolean {
  if (!Array.isArray(a) || !Array.isArray(b) || a.length !== b.length || a.length < 2) return false;
  const serA = a.map((item) => JSON.stringify(item));
  const serB = b.map((item) => JSON.stringify(item));
  if (serA.every((item, idx) => item === serB[idx])) return false;
  serA.sort();
  serB.sort();
  return serA.every((item, idx) => item === serB[idx]);
}

function classifySpellDiff(dmv: unknown, engine: unknown, context: KnownDiffContext): KnownDifferenceTag | undefined {
  if (!Array.isArray(dmv) || !Array.isArray(engine)) return undefined;
  const dmvEntries = dmv as ProjectedSpellEntry[];
  const engineEntries = engine as ProjectedSpellEntry[];
  const dmvSet = new Set(dmvEntries.map((e) => `${e.source}:${e.key}`));
  const engineSet = new Set(engineEntries.map((e) => `${e.source}:${e.key}`));
  const symDiff = [...dmvEntries.filter((e) => !engineSet.has(`${e.source}:${e.key}`)), ...engineEntries.filter((e) => !dmvSet.has(`${e.source}:${e.key}`))];
  if (symDiff.length === 0) return undefined;
  if (symDiff.every((entry) => ORC_277_SPELL_KEYS.has(entry.key))) {
    return { code: "ORC-277", reason: `SRD 5.1 spell fixes: ${sortedUnique(symDiff.map((e) => e.key)).join(", ")} (ORC-277).` };
  }
  const mysticSet = new Set(context.mysticArcanumSpells);
  const innateSet = new Set(context.innateSources);
  const engineSources = new Set(engineEntries.map((e) => e.source));
  const engineKeys = new Set(engineEntries.map((e) => e.key));
  const matchesOrc494 = symDiff.every((entry) => {
    const isInnate = INNATE_RACE_SOURCES.has(entry.source) || innateSet.has(entry.source);
    return (isInnate && engineSources.has(entry.source)) || (mysticSet.has(entry.key) && engineKeys.has(entry.key));
  });
  return matchesOrc494 ? { code: "ORC-494", reason: "Racial innate spell / Warlock Mystic Arcanum representation fix (ORC-494)." } : undefined;
}

function classifySpellModifierDiff(dmv: unknown, engine: unknown): KnownDifferenceTag | undefined {
  if (!dmv || !engine || typeof dmv !== "object" || typeof engine !== "object") return undefined;
  const dmvMap = dmv as Record<string, unknown>;
  const engineMap = engine as Record<string, unknown>;
  const diffKeys = sortedUnique([...Object.keys(dmvMap), ...Object.keys(engineMap)]).filter((k) => JSON.stringify(dmvMap[k]) !== JSON.stringify(engineMap[k]));
  return diffKeys.length > 0 && diffKeys.every((k) => INNATE_RACE_SOURCES.has(k) && Object.hasOwn(engineMap, k) && engineMap[k] !== undefined)
    ? { code: "ORC-494", reason: `Racial innate spellcasting modifier fix for ${diffKeys.join(", ")} (ORC-494).` }
    : undefined;
}

function normalizeNamedMap(items: unknown): Map<string, string[]> | undefined {
  if (!Array.isArray(items)) return undefined;
  const map = new Map<string, string[]>();
  for (const item of items) {
    if (!item || typeof item !== "object" || typeof (item as { name?: unknown }).name !== "string") return undefined;
    const key = (item as { name: string }).name.trim().toLowerCase();
    const list = map.get(key) ?? [];
    list.push(JSON.stringify(item));
    map.set(key, list);
  }
  return map;
}

function isBreathWeaponOnlyDiff(dmv: unknown, engine: unknown): boolean {
  const mapA = normalizeNamedMap(dmv);
  const mapB = normalizeNamedMap(engine);
  if (!mapA || !mapB?.has("breath weapon")) return false;
  const diffNames = sortedUnique([...mapA.keys(), ...mapB.keys()]).filter((name) => JSON.stringify(mapA.get(name)) !== JSON.stringify(mapB.get(name)));
  return diffNames.length === 1 && diffNames[0] === "breath weapon";
}

function classifyWeightDiff(dmv: unknown, engine: unknown, context: KnownDiffContext): KnownDifferenceTag | undefined {
  return typeof dmv === "number" &&
    typeof engine === "number" &&
    context.expectedMissingWeightDelta > 0 &&
    Math.abs(engine - dmv - context.expectedMissingWeightDelta) < 1e-6
    ? { code: "ORC-528", reason: `Item weights missing from @pubdoor/dmv: ${context.missingWeightItems.join(", ")} (ORC-528).` }
    : undefined;
}

/** Classifies a single sheet field difference against known intentional differences. */
export function classifyKnownDifference(
  diff: { group: SheetGroup; field: string; dmv: unknown; engine: unknown },
  context: KnownDiffContext,
): KnownDifferenceTag | undefined {
  if (diff.field === "itemUses") return { code: "ORC-527", reason: "Magic-item charges, uses, and consumed flags resolved natively (ORC-527)." };
  if (diff.field === "totalWeight") return classifyWeightDiff(diff.dmv, diff.engine, context);
  if (diff.field === "specialAttacks" && isBreathWeaponOnlyDiff(diff.dmv, diff.engine)) {
    return { code: "ORC-495", reason: "Dragonborn Breath Weapon scaling, save DC, and short-rest recharge fix (ORC-495)." };
  }
  if (diff.field === "classResources" && context.isDragonborn && isBreathWeaponOnlyDiff(diff.dmv, diff.engine)) {
    return { code: "ORC-495", reason: "Dragonborn Breath Weapon short-rest recharge fix (ORC-495)." };
  }
  if (diff.field === "cantripAttacks") return { code: "ORC-277", reason: "Structured cantrip attacks derived from SRD 5.1 spell data (ORC-277)." };
  if (diff.field === "spellsKnown") return classifySpellDiff(diff.dmv, diff.engine, context);
  if (diff.field === "spellModifiers") return classifySpellModifierDiff(diff.dmv, diff.engine);
  if (isSameMultisetInDifferentOrder(diff.dmv, diff.engine)) {
    return { code: "tie-break-first-use", reason: "Identical options ordered by first-use tie-breaking." };
  }
  return undefined;
}

/** Compares a `@pubdoor/dmv` `Built2014` against a `packages/engine` `Built2014`, returning all differing fields. */
export function compareBuiltSheets(dmv: DmvBuilt2014, engine: EngineBuilt2014): FieldDiff[] {
  const projectedDmv = projectDmvSheet(dmv);
  const projectedEngine = projectEngineSheet(engine);
  const context = extractKnownDiffContext(dmv, engine);
  const diffs: FieldDiff[] = [];
  for (const { group, field } of TRACKED_SHEET_FIELDS) {
    const dmvValue = projectedDmv[field];
    const engineValue = projectedEngine[field];
    if (JSON.stringify(dmvValue) === JSON.stringify(engineValue)) continue;
    const intentional = classifyKnownDifference({ group, field, dmv: dmvValue, engine: engineValue }, context);
    diffs.push({ group, field, dmv: dmvValue, engine: engineValue, ...(intentional ? { intentional } : {}) });
  }
  return diffs;
}
