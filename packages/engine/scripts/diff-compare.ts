// Canonical sheet projection, field-by-field comparison, DMV weight
// calculation, and known intentional difference classification (ORC-239).

import type { Built2014 as DmvBuilt2014 } from "@pubdoor/dmv";
import dmvArmorList from "@pubdoor/dmv/content/armor.json" with { type: "json" };
import dmvEquipmentList from "@pubdoor/dmv/content/equipment.json" with { type: "json" };
import dmvMagicItemsList from "@pubdoor/dmv/content/magic-items.json" with { type: "json" };
import dmvWeaponsList from "@pubdoor/dmv/content/weapons.json" with { type: "json" };
import { parseDmvWeight } from "../src/orcbrew/dmv-weight.ts";
import { ABILITIES_2014, COIN_KEYS, COINS_PER_POUND, type Built2014 as EngineBuilt2014, SKILLS_2014 } from "../src/rules2014/built.ts";
import { isDuelingWeapon2014 } from "../src/rules2014/combat.ts";
import {
  classifyKnownDifference,
  INNATE_RACE_SOURCES,
  type KnownDiffContext,
  type KnownDifferenceTag,
  type ProjectedSpellEntry,
  type ProjectedWeaponAttack,
  sortedUnique,
} from "./diff-classify.ts";
import { ACCEPTED_DIFFERENCE_DESCRIPTIONS, type DmvItems, explainDifference } from "./diff-explain.ts";
import { SRD51_MISSING_ARMOR_WEIGHTS, SRD51_MISSING_EQUIPMENT_WEIGHTS } from "./srd51-weights.ts";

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
  carryingCapacity: ["carryingCapacity", "coins", "totalWeight", "itemUses"],
} as const satisfies Record<string, readonly (keyof ProjectedSheet)[]>;

export type SheetGroup = keyof typeof FIELDS_BY_GROUP;

export interface FieldDiff {
  group: SheetGroup;
  field: string;
  dmv: unknown;
  engine: unknown;
  intentional?: KnownDifferenceTag;
}

export const TRACKED_SHEET_FIELDS: readonly { group: SheetGroup; field: keyof ProjectedSheet }[] = (
  Object.entries(FIELDS_BY_GROUP) as [SheetGroup, readonly (keyof ProjectedSheet)[]][]
).flatMap(([group, fields]) => fields.map((field) => ({ group, field })));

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
const normalizeSourceName = (source: string | null): string => (source ?? "none").trim().toLowerCase().replace(/\s+/g, "-");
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

/** The count of each coin, which DMV keeps in the treasure. */
function projectDmvCoins(dmv: DmvBuilt2014): Record<string, number> {
  const treasure = (dmv.treasure ?? {}) as Record<string, unknown>;
  return Object.fromEntries(COIN_KEYS.map((coin) => [coin, coin in treasure ? readInventoryQty(treasure[coin]) : 0]));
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

  total += Object.values(projectDmvCoins(dmv)).reduce((sum, count) => sum + count, 0) / COINS_PER_POUND;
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

/** The AC with no armor and no shield. DMV has it in the AC table: its "armor-class" leaves out the other formulas and the item bonuses. */
function projectDmvUnarmoredAc(dmv: DmvBuilt2014): number {
  return (dmv["armor-class-with-armor"] ?? []).find((o) => o.armor === null && o.shield === null)?.ac ?? dmv["armor-class"];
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
    unarmoredArmorClass: projectDmvUnarmoredAc(dmv),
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
    coins: projectDmvCoins(dmv),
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
    // The spells of an invocation and of Mystic Arcanum, which DMV lists with the spells of the Warlock.
    for (const special of sc.specialSpells) add(source, special.spell);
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
  // DMV puts the use of an invocation spell on the invocation, and one count for all arcanum spells on Mystic Arcanum.
  const specials = engine.spellcasting.flatMap((sc) => sc.specialSpells);
  for (const { uses, invocationCost } of specials) {
    if (uses && invocationCost) byName.set(invocationCost.featureName, { name: invocationCost.featureName, max: uses.amount, recharge: uses.recharge });
  }
  const arcana = specials.filter((special) => special.mysticArcanumLevel !== undefined);
  if (arcana.length > 0) byName.set("Mystic Arcanum", { name: "Mystic Arcanum", max: arcana.length, recharge: "long-rest" });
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
    coins: { ...engine.coins },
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

/** The lb. of the custom items of the engine that DMV does not count. */
function collectCustomWeightDelta(dmv: DmvBuilt2014, engine: EngineBuilt2014): number {
  const total = engine.inventory.reduce((sum, item) => sum + (item.custom ? (item.weight ?? 0) * item.quantity : 0), 0);
  return Math.round((total - sumDmvCustomEquipmentWeight(dmv["custom-equipment"])) * 1_000_000) / 1_000_000;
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
    customWeightDelta: collectCustomWeightDelta(dmv, engine),
    duelingWeapons: engine.duelingBonus === 0 ? [] : engine.weapons.filter(isDuelingWeapon2014).map((w) => w.key),
    isDragonborn: dmvRace.includes("dragonborn") || engine.race === "dragonborn",
    mysticArcanumSpells,
    innateSources,
  };
}

/** Compares a `@pubdoor/dmv` `Built2014` against a `packages/engine` `Built2014`, returning all differing fields. */
export function compareBuiltSheets(dmv: DmvBuilt2014, engine: EngineBuilt2014): FieldDiff[] {
  const projectedDmv = projectDmvSheet(dmv);
  const projectedEngine = projectEngineSheet(engine);
  const context = extractKnownDiffContext(dmv, engine);
  const otherWeightDelta = context.expectedMissingWeightDelta + context.customWeightDelta;
  const carried = [dmv.equipment, dmv.weapons] as (Record<string, unknown> | undefined)[];
  const dmvItems: DmvItems = {
    quantityOf: (key) => carried.reduce((sum, items) => sum + (items && key in items ? readInventoryQty(items[key]) : 0), 0),
    weightOf: (key) => DMV_EQUIPMENT_WEIGHTS.get(key) ?? DMV_WEAPON_WEIGHTS.get(key) ?? 0,
  };
  const diffs: FieldDiff[] = [];
  for (const { group, field } of TRACKED_SHEET_FIELDS) {
    const dmvValue = projectedDmv[field];
    const engineValue = projectedEngine[field];
    if (JSON.stringify(dmvValue) === JSON.stringify(engineValue)) continue;
    const known = classifyKnownDifference({ group, field, dmv: dmvValue, engine: engineValue }, context);
    const accepted = known ? undefined : explainDifference({ field, dmv: projectedDmv, engine: projectedEngine, built: engine, otherWeightDelta, dmvItems });
    const intentional = known ?? (accepted && { code: accepted, reason: `${ACCEPTED_DIFFERENCE_DESCRIPTIONS[accepted]}.` });
    diffs.push({ group, field, dmv: dmvValue, engine: engineValue, ...(intentional ? { intentional } : {}) });
  }
  return diffs;
}
