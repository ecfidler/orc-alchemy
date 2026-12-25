// Deterministic importer for packages/engine/content/srd51.json and
// srd51.provenance.json from @pubdoor/dmv content JSONs + curated SRD 5.1
// weights (ORC-528), item uses/fixes (ORC-527), and reference catalogs (ORC-539).

import { readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import * as dmv from "@pubdoor/dmv";
import { CURRENT_VERSION, FORMAT } from "../src/format/schema.ts";
import { loadPack2014 } from "../src/format/srd51-load.ts";
import {
  type ArmorRecord2014,
  type EquipmentCategory2014,
  type EquipmentRecord2014,
  type MagicItemModifier2014,
  type MagicItemPrerequisite2014,
  type MagicItemRecord2014,
  type Pack2014,
  SRD51_PACK,
  type TreasureRecord2014,
  type WeaponRecord2014,
} from "../src/format/srd51-schema.ts";
import { parseDmvWeight } from "../src/orcbrew/dmv-weight.ts";
import { COIN_GP, type CoinType } from "../src/rules2014/constants.ts";
import {
  ABILITIES_2014,
  ALIGNMENTS_2014,
  CHALLENGE_RATINGS_2014,
  CONDITIONS_2014,
  CREATURE_TYPES_2014,
  DAMAGE_TYPES_2014,
  DEATH_SAVE_RULES_2014,
  EXHAUSTION_LEVELS_2014,
  EXOTIC_LANGUAGES_2014,
  FEAT_PREREQUISITES_2014,
  MAGIC_ITEM_RARITIES_2014_CATALOG,
  MAGIC_ITEM_TYPES_2014_CATALOG,
  SIZES_2014,
  SKILLS_2014,
  SRD51_EQUIPMENT_NAMES,
  TOOL_CATEGORY_BY_KEY,
  TOOLS_2014,
  WEAPON_PROPERTIES_2014,
} from "./srd51-catalogs.ts";
import { buildSrd51ClassesAndSubclasses } from "./srd51-classes.ts";
import { SRD51_MISSING_ARMOR_COSTS, SRD51_MISSING_EQUIPMENT_COSTS, SRD51_MISSING_WEAPON_COSTS } from "./srd51-costs.ts";
import { ARMOR_TEXTS, EQUIPMENT_GROUPS, EQUIPMENT_TEXTS, WEAPON_PROPERTY_TEXTS, WEAPON_TEXTS } from "./srd51-item-texts.ts";
import { MAGIC_ITEM_EXTRA_MODIFIERS, MAGIC_ITEM_TRAITS } from "./srd51-magic-item-modifiers.ts";
import {
  CONSUMED_EQUIPMENT_SET,
  CONSUMED_MAGIC_ITEM_SET,
  EQUIPMENT_USES,
  EXCLUDED_NON_SRD_SET,
  MAGIC_ITEM_USES,
  REPLACED_ENGINE_FEATURES,
} from "./srd51-magic-item-uses.ts";
import { SRD51_ATTRIBUTION, writeSrd51MonstersPack } from "./srd51-monsters.ts";
import { buildSrd51Origins } from "./srd51-origins.ts";
import { SRD51_SPELL_CLASSES } from "./srd51-spell-classes.ts";
import { convertSpells } from "./srd51-spells.ts";
import { SRD51_MISSING_ARMOR_WEIGHTS, SRD51_MISSING_EQUIPMENT_WEIGHTS } from "./srd51-weights.ts";

const ENGINE_DIR = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const REPO_ROOT = resolve(ENGINE_DIR, "../..");
const DMV_DIR = resolve(REPO_ROOT, "node_modules/@pubdoor/dmv");
const DMV_CONTENT_DIR = resolve(DMV_DIR, "dist/content");
const OUT_PACK = resolve(ENGINE_DIR, "content/srd51.json");
const OUT_PROVENANCE = resolve(ENGINE_DIR, "content/srd51.provenance.json");

type RawRecord = Record<string, unknown>;

const ARCANE_FOCI = new Set(["crystal", "orb", "rod", "staff", "wand"]);
const DRUIDIC_FOCI = new Set(["sprig-of-mistletoe", "totem", "wooden-staff", "yew-wand"]);
const HOLY_SYMBOLS = new Set(["amulet", "emblem", "reliquary"]);
const CLASS_ATTUNEMENT_KEYS = new Set("barbarian bard cleric druid fighter monk paladin ranger rogue sorcerer warlock wizard".split(" "));
const RACE_ATTUNEMENT_KEYS = new Set("dragonborn dwarf elf gnome half-elf half-orc halfling human tiefling".split(" "));
const ALIGNMENT_ATTUNEMENT_KEYS = new Set(
  "good evil lawful chaotic neutral non-good non-evil non-lawful non-chaotic lawful-good lawful-neutral lawful-evil neutral-good neutral-evil chaotic-good chaotic-neutral chaotic-evil".split(
    " ",
  ),
);

function readDmvJson(filename: string): RawRecord[] {
  return JSON.parse(readFileSync(resolve(DMV_CONTENT_DIR, filename), "utf8")) as RawRecord[];
}

function roundWeight(value: number): number {
  return Math.round(value * 10000) / 10000;
}

function isCoinKey(key: string): key is CoinType {
  return key in COIN_GP;
}

function parseDmvCost(raw: unknown): number | undefined {
  if (typeof raw !== "object" || raw === null) return undefined;
  const obj = raw as { num?: unknown; type?: unknown };
  if (typeof obj.num !== "number" || typeof obj.type !== "string" || !isCoinKey(obj.type)) return undefined;
  return roundWeight(obj.num * COIN_GP[obj.type]);
}

function extractArmorDetails(raw: RawRecord): NonNullable<MagicItemRecord2014["armor"]> {
  const category = String(raw.type) as "light" | "medium" | "heavy" | "shield";
  const baseAc = category === "shield" ? 2 : Number(raw["base-ac"]);
  const dexLimit =
    category === "light" || category === "shield" ? null : typeof raw["max-dex-mod"] === "number" ? raw["max-dex-mod"] : category === "heavy" ? 0 : 2;
  return {
    category,
    baseAc,
    dexLimit,
    ...(typeof raw["min-str"] === "number" ? { strength: raw["min-str"] } : {}),
    ...(raw["stealth-disadvantage?"] === true ? { stealthDisadvantage: true } : {}),
  };
}

function convertArmor(rawList: RawRecord[]): ArmorRecord2014[] {
  return rawList.map((raw) => {
    const key = String(raw.key);
    const details = extractArmorDetails(raw);
    const weight = parseDmvWeight(raw.weight) ?? SRD51_MISSING_ARMOR_WEIGHTS[key];
    const cost = parseDmvCost(raw.cost) ?? SRD51_MISSING_ARMOR_COSTS[key];
    const record: ArmorRecord2014 = { key, name: String(raw.name), ...details };
    if (weight !== undefined) record.weight = weight;
    if (cost !== undefined) record.cost = cost;
    return { ...record, ...ARMOR_TEXTS[key] };
  });
}

const WEAPON_PROP_FIELDS: readonly [field: string, key: string][] = [
  ["orcpub.dnd.e5.weapons/ammunition?", "ammunition"],
  ["orcpub.dnd.e5.weapons/finesse?", "finesse"],
  ["orcpub.dnd.e5.weapons/heavy?", "heavy"],
  ["orcpub.dnd.e5.weapons/light?", "light"],
  ["orcpub.dnd.e5.weapons/loading?", "loading"],
  ["orcpub.dnd.e5.weapons/reach", "reach"],
  ["orcpub.dnd.e5.weapons/special?", "special"],
  ["orcpub.dnd.e5.weapons/thrown", "thrown"],
  ["orcpub.dnd.e5.weapons/two-handed?", "two-handed"],
];

function extractWeaponProperties(raw: RawRecord): string[] {
  const props: string[] = [];
  for (const [field, propKey] of WEAPON_PROP_FIELDS) {
    if (raw[field]) props.push(propKey);
  }
  if (raw["orcpub.dnd.e5.weapons/versatile"]) props.push("versatile");
  return props;
}

function extractWeaponFields(raw: RawRecord) {
  const melee = Boolean(raw["orcpub.dnd.e5.weapons/melee?"]);
  const ranged = Boolean(raw["orcpub.dnd.e5.weapons/ranged?"]);
  const dieCount = raw["orcpub.dnd.e5.weapons/damage-die-count"];
  const die = raw["orcpub.dnd.e5.weapons/damage-die"];
  const dmgType = raw["orcpub.dnd.e5.weapons/damage-type"];
  const damage = typeof dieCount === "number" && typeof die === "number" && typeof dmgType === "string" ? { count: dieCount, die, type: dmgType } : undefined;
  const rawVersatile = raw["orcpub.dnd.e5.weapons/versatile"] as RawRecord | undefined;
  const versatile =
    rawVersatile && typeof rawVersatile["orcpub.dnd.e5.weapons/damage-die"] === "number"
      ? {
          count: Number(rawVersatile["orcpub.dnd.e5.weapons/damage-die-count"] ?? 1),
          die: Number(rawVersatile["orcpub.dnd.e5.weapons/damage-die"]),
        }
      : undefined;
  const rawRange = raw["orcpub.dnd.e5.weapons/range"] as RawRecord | undefined;
  const parsedRange: [number, number] | undefined =
    rawRange && typeof rawRange["orcpub.dnd.e5.weapons/min"] === "number" && typeof rawRange["orcpub.dnd.e5.weapons/max"] === "number"
      ? [Number(rawRange["orcpub.dnd.e5.weapons/min"]), Number(rawRange["orcpub.dnd.e5.weapons/max"])]
      : undefined;
  const thrown = Boolean(raw["orcpub.dnd.e5.weapons/thrown"]);
  return {
    melee,
    ranged,
    damage,
    versatile,
    properties: extractWeaponProperties(raw),
    range: ranged ? parsedRange : undefined,
    thrownRange: thrown ? parsedRange : undefined,
    subtype: typeof raw["orcpub.dnd.e5.weapons/subtype"] === "string" ? String(raw["orcpub.dnd.e5.weapons/subtype"]) : undefined,
  };
}

function convertWeapons(rawList: RawRecord[]): WeaponRecord2014[] {
  return rawList.map((raw) => {
    const fields = extractWeaponFields(raw);
    const weight = parseDmvWeight(raw.weight);
    const cost = parseDmvCost(raw.cost) ?? SRD51_MISSING_WEAPON_COSTS[String(raw.key)];
    const record: WeaponRecord2014 = {
      key: String(raw.key),
      name: String(raw.name),
      category: String(raw["orcpub.dnd.e5.weapons/type"]) as "simple" | "martial",
      melee: fields.melee,
      ranged: fields.ranged,
      properties: fields.properties,
    };
    if (fields.damage) record.damage = fields.damage;
    if (fields.versatile) record.versatile = fields.versatile;
    if (fields.range) record.range = fields.range;
    if (fields.thrownRange) record.thrownRange = fields.thrownRange;
    if (fields.subtype) record.subtype = fields.subtype;
    if (weight !== undefined) record.weight = weight;
    if (cost !== undefined) record.cost = cost;
    return { ...record, ...WEAPON_TEXTS[record.key] };
  });
}

function equipmentCategory(key: string, raw: RawRecord): EquipmentCategory2014 {
  if (raw.items) return "pack";
  if (raw["orcpub.dnd.e5.weapons/type"] === "ammunition") return "ammunition";
  const toolCat = TOOL_CATEGORY_BY_KEY.get(key);
  if (toolCat) return toolCat;
  if (key === "cart") return "vehicle";
  if (key === "mule") return "mount";
  if (ARCANE_FOCI.has(key)) return "arcane-focus";
  if (DRUIDIC_FOCI.has(key)) return "druidic-focus";
  if (HOLY_SYMBOLS.has(key)) return "holy-symbol";
  if (key.startsWith("clothes-")) return "clothes";
  return "adventuring-gear";
}

function convertEquipment(rawList: RawRecord[]): EquipmentRecord2014[] {
  return rawList.map((raw) => {
    const key = String(raw.key);
    const category = equipmentCategory(key, raw);
    const bundleQty = typeof raw["sell-qty"] === "number" && raw["sell-qty"] >= 1 ? raw["sell-qty"] : undefined;
    let weight = parseDmvWeight(raw.weight) ?? SRD51_MISSING_EQUIPMENT_WEIGHTS[key];
    if (category === "ammunition" && weight !== undefined && bundleQty && bundleQty > 1) {
      weight = roundWeight(weight / bundleQty);
    }
    const cost = parseDmvCost(raw.cost) ?? SRD51_MISSING_EQUIPMENT_COSTS[key];
    const record: EquipmentRecord2014 = { key, name: SRD51_EQUIPMENT_NAMES[key] ?? String(raw.name), category };
    if (weight !== undefined) record.weight = weight;
    if (bundleQty !== undefined) record.bundleQuantity = bundleQty;
    if (cost !== undefined) record.cost = cost;
    if (raw.items && typeof raw.items === "object") record.contents = raw.items as Record<string, number>;
    const uses = EQUIPMENT_USES[key];
    if (uses) record.uses = uses;
    if (CONSUMED_EQUIPMENT_SET.has(key)) record.consumed = true;
    return { ...record, ...EQUIPMENT_TEXTS[key] };
  });
}

function convertTreasure(rawList: RawRecord[]): TreasureRecord2014[] {
  return rawList.map((raw) => {
    const key = String(raw.key);
    if (isCoinKey(key)) {
      return { key, name: String(raw.name), kind: "coin", gpValue: COIN_GP[key] };
    }
    const gemMatch = /^gem-(\d+)-gp$/.exec(key);
    return { key, name: String(raw.name), kind: "gem", gpValue: gemMatch ? Number(gemMatch[1]) : 0 };
  });
}

function formatList(items: readonly string[]): string {
  if (items.length === 1) return items[0];
  return `${items.slice(0, -1).join(", ")} or ${items[items.length - 1]}`;
}

function formatAttunementRequirement(rawAtt: unknown, details: unknown): string | undefined {
  if (typeof details === "string" && details.trim()) return details.trim();
  if (!Array.isArray(rawAtt) || rawAtt.length === 0) return undefined;
  const items = rawAtt.map((x) => String(x)).filter((x) => x !== "any");
  if (items.length === 0) return undefined;
  return `by a ${formatList(items)}`;
}

function extractAttunementPrerequisites(rawAtt: unknown): MagicItemPrerequisite2014[] {
  if (!Array.isArray(rawAtt) || rawAtt.length === 0) return [];
  const tokens = rawAtt.map((x) => String(x)).filter((x) => x !== "any");
  if (tokens.length === 0) return [];

  const classes = tokens.filter((t) => CLASS_ATTUNEMENT_KEYS.has(t));
  const races = tokens.filter((t) => RACE_ATTUNEMENT_KEYS.has(t));
  const alignments = tokens.filter((t) => ALIGNMENT_ATTUNEMENT_KEYS.has(t));
  const hasSpellcaster = tokens.includes("spellcaster");
  const unknown = tokens.filter(
    (t) => t !== "spellcaster" && !CLASS_ATTUNEMENT_KEYS.has(t) && !RACE_ATTUNEMENT_KEYS.has(t) && !ALIGNMENT_ATTUNEMENT_KEYS.has(t),
  );

  const prereqs: MagicItemPrerequisite2014[] = [];
  if (classes.length > 0) prereqs.push({ kind: "class", classes, label: `a ${formatList(classes)}` });
  if (hasSpellcaster) prereqs.push({ kind: "spellcaster", label: "a spellcaster" });
  if (races.length > 0) prereqs.push({ kind: "race", races, label: `a ${formatList(races)}` });
  if (alignments.length > 0) prereqs.push({ kind: "alignment", alignments, label: `a creature of ${formatList(alignments)} alignment` });
  for (const text of unknown) prereqs.push({ kind: "custom", label: text });
  return prereqs;
}

function extractDmvDamageModifiers(raw: RawRecord): MagicItemModifier2014[] {
  const rawMods = raw["orcpub.dnd.e5.magic-items/modifiers"];
  if (!Array.isArray(rawMods)) return [];
  const flat = rawMods.flatMap((entry) => (Array.isArray(entry) ? entry : [entry])) as RawRecord[];
  const out: MagicItemModifier2014[] = [];
  for (const mod of flat) {
    const modKey = mod["orcpub.modifiers/key"];
    const name = mod["orcpub.modifiers/name"];
    if (typeof name !== "string" || !name) continue;
    const dmg = name.toLowerCase();
    if (modKey === "damage-resistances") out.push({ kind: "damage-resistance", damageType: dmg });
    else if (modKey === "damage-immunities") out.push({ kind: "damage-immunity", damageType: dmg });
    else if (modKey === "damage-vulnerabilities") out.push({ kind: "damage-vulnerability", damageType: dmg });
  }
  return out;
}

function mergeModifiers(dmvMods: MagicItemModifier2014[], extraMods: MagicItemModifier2014[] | undefined): MagicItemModifier2014[] {
  if (!extraMods || extraMods.length === 0) return dmvMods;
  const seen = new Set(dmvMods.map((m) => JSON.stringify(m)));
  const merged = [...dmvMods];
  for (const mod of extraMods) {
    const sig = JSON.stringify(mod);
    if (!seen.has(sig)) {
      seen.add(sig);
      merged.push(mod);
    }
  }
  return merged;
}

function fixDescription(key: string, raw: RawRecord): string | undefined {
  // ORC-527 fix #4: Wand of the War Mage +1/+2/+3 use typo key `decription`.
  const rawDesc = raw["orcpub.dnd.e5.magic-items/description"] ?? raw["orcpub.dnd.e5.magic-items/decription"];
  if (typeof rawDesc !== "string" || !rawDesc.trim()) return undefined;
  let text = rawDesc.trim();
  // ORC-527 fix #5: Cloak of Arachnidia -> Cloak of Arachnida.
  text = text.replace(/Cloak of Arachnidia/g, "Cloak of Arachnida");
  // ORC-527 fix #6: Staff of Charming typo "1 of pits 10 charges".
  if (key === "staff-of-charming") {
    text = text.replace("1 of pits 10 charges", "1 of its 10 charges");
  }
  return text;
}

function buildMagicItemListMap(): Map<string, MagicItemRecord2014["list"]> {
  const template = dmv.buildTemplate({}) as { shape?: { key: string; options?: { key: string }[] }[] };
  const map = new Map<string, MagicItemRecord2014["list"]>();
  for (const section of template.shape ?? []) {
    if (section.key === "magic-weapons" || section.key === "magic-armor" || section.key === "other-magic-items") {
      for (const option of section.options ?? []) map.set(option.key, section.key);
    }
  }
  return map;
}

function resolveMagicItemWeight(
  raw: RawRecord,
  armorByKey: ReadonlyMap<string, ArmorRecord2014>,
  weaponByKey: ReadonlyMap<string, WeaponRecord2014>,
  equipByKey: ReadonlyMap<string, EquipmentRecord2014>,
): number | undefined {
  const weight = parseDmvWeight(raw.weight);
  const wType = raw["orcpub.dnd.e5.weapons/type"];
  const sellQty = typeof raw["sell-qty"] === "number" ? raw["sell-qty"] : undefined;
  if (weight !== undefined && wType === "ammunition" && sellQty && sellQty > 1) {
    return roundWeight(weight / sellQty);
  }
  if (weight !== undefined) return weight;
  const baseArmor = typeof raw["base-armor"] === "string" ? raw["base-armor"] : undefined;
  if (baseArmor) return armorByKey.get(baseArmor)?.weight;
  const baseKey = typeof raw["base-key"] === "string" ? raw["base-key"] : undefined;
  if (baseKey) {
    return weaponByKey.get(baseKey)?.weight ?? armorByKey.get(baseKey)?.weight ?? equipByKey.get(baseKey)?.weight;
  }
  return undefined;
}

function buildMagicWeaponDetails(raw: RawRecord): MagicItemRecord2014["weapon"] {
  const wf = extractWeaponFields(raw);
  const wCat = raw["orcpub.dnd.e5.weapons/type"];
  return {
    ...(wCat === "simple" || wCat === "martial" || wCat === "ammunition" ? { category: wCat } : {}),
    melee: wf.melee,
    ranged: wf.ranged,
    properties: wf.properties,
    ...(wf.damage ? { damage: wf.damage } : {}),
    ...(wf.versatile ? { versatile: wf.versatile } : {}),
    ...(wf.range ? { range: wf.range } : {}),
    ...(wf.thrownRange ? { thrownRange: wf.thrownRange } : {}),
    ...(wf.subtype ? { subtype: wf.subtype } : {}),
  };
}

function attachMagicItemEquipmentDetails(record: MagicItemRecord2014, raw: RawRecord): void {
  const baseArmor = typeof raw["base-armor"] === "string" ? raw["base-armor"] : undefined;
  const baseKey = typeof raw["base-key"] === "string" ? raw["base-key"] : undefined;
  if (baseArmor) record.baseArmor = baseArmor;
  if (baseKey) record.baseKey = baseKey;
  if (record.list === "magic-weapons" && baseKey) record.baseWeapon = baseKey;
  if (record.list === "magic-armor") record.armor = extractArmorDetails(raw);
  if (record.list === "magic-weapons") record.weapon = buildMagicWeaponDetails(raw);
}

function attachMagicItemBonuses(record: MagicItemRecord2014, raw: RawRecord): void {
  const acBonus = raw["orcpub.dnd.e5.magic-items/magical-ac-bonus"];
  const atkBonus = raw["orcpub.dnd.e5.magic-items/magical-attack-bonus"];
  const dmgBonus = raw["orcpub.dnd.e5.magic-items/magical-damage-bonus"];
  const dmgType = raw["orcpub.dnd.e5.magic-items/magical-damage-type"];
  if (typeof acBonus === "number") record.magicalAcBonus = acBonus;
  if (typeof atkBonus === "number") record.magicalAttackBonus = atkBonus;
  if (typeof dmgBonus === "number") record.magicalDamageBonus = dmgBonus;
  if (typeof dmgType === "string") record.magicalDamageType = dmgType;
  if (raw["orcpub.dnd.e5.magic-items/magical-finesse?"] === true) record.magicalFinesse = true;
}

function attachMagicItemCuratedData(record: MagicItemRecord2014, key: string, raw: RawRecord): void {
  const modifiers = mergeModifiers(extractDmvDamageModifiers(raw), MAGIC_ITEM_EXTRA_MODIFIERS[key]);
  if (MAGIC_ITEM_USES[key]) record.uses = MAGIC_ITEM_USES[key];
  if (CONSUMED_MAGIC_ITEM_SET.has(key)) record.consumed = true;
  if (REPLACED_ENGINE_FEATURES[key]) record.replacesEngineFeatures = REPLACED_ENGINE_FEATURES[key];
  if (MAGIC_ITEM_TRAITS[key]) record.traits = MAGIC_ITEM_TRAITS[key];
  if (modifiers.length > 0) record.modifiers = modifiers;
}

function convertOneMagicItem(
  raw: RawRecord,
  list: MagicItemRecord2014["list"],
  armorByKey: ReadonlyMap<string, ArmorRecord2014>,
  weaponByKey: ReadonlyMap<string, WeaponRecord2014>,
  equipByKey: ReadonlyMap<string, EquipmentRecord2014>,
): MagicItemRecord2014 {
  const key = String(raw.key);
  // An item that is made for each base item has the name of its base only here: "Longsword +1", not "Weapon, +1".
  const rawName = String(raw.name ?? raw["orcpub.dnd.e5.magic-items/name"]);
  const name = rawName.replace(/Cloak of Arachnidia/g, "Cloak of Arachnida");
  const rawAtt = raw["orcpub.dnd.e5.magic-items/attunement"];
  const attReq = formatAttunementRequirement(rawAtt, raw["orcpub.dnd.e5.magic-items/attunement-details"]);
  const description = fixDescription(key, raw);
  const rawSummary = raw["orcpub.dnd.e5.magic-items/summary"];
  const summary = typeof rawSummary === "string" ? rawSummary.trim() : undefined;
  const weight = resolveMagicItemWeight(raw, armorByKey, weaponByKey, equipByKey);
  const cost = parseDmvCost(raw.cost);

  const record: MagicItemRecord2014 = {
    key,
    name,
    list,
    type: String(raw["orcpub.dnd.e5.magic-items/type"]) as MagicItemRecord2014["type"],
    rarity: String(raw["orcpub.dnd.e5.magic-items/rarity"]) as MagicItemRecord2014["rarity"],
    attunement: Array.isArray(rawAtt) && rawAtt.length > 0,
  };

  const subtype = raw["orcpub.dnd.e5.magic-items/item-subtype"];
  const prerequisites = extractAttunementPrerequisites(rawAtt);
  if (typeof subtype === "string") record.subtype = subtype;
  if (attReq) record.attunementRequirement = attReq;
  if (prerequisites.length > 0) record.prerequisites = prerequisites;
  if (description) record.description = description;
  if (summary) record.summary = summary;
  if (weight !== undefined) record.weight = weight;
  if (cost !== undefined) record.cost = cost;

  attachMagicItemEquipmentDetails(record, raw);
  attachMagicItemBonuses(record, raw);
  attachMagicItemCuratedData(record, key, raw);
  return record;
}

function convertMagicItems(
  rawList: RawRecord[],
  armorByKey: ReadonlyMap<string, ArmorRecord2014>,
  weaponByKey: ReadonlyMap<string, WeaponRecord2014>,
  equipByKey: ReadonlyMap<string, EquipmentRecord2014>,
): MagicItemRecord2014[] {
  const listByKey = buildMagicItemListMap();
  const out: MagicItemRecord2014[] = [];
  for (const raw of rawList) {
    const key = String(raw.key);
    if (EXCLUDED_NON_SRD_SET.has(key)) continue;
    const list = listByKey.get(key);
    if (!list) throw new Error(`Magic item "${key}" has no template list`);
    out.push(convertOneMagicItem(raw, list, armorByKey, weaponByKey, equipByKey));
  }
  return out;
}

function main(): void {
  const armor = convertArmor(readDmvJson("armor.json"));
  const weapons = convertWeapons(readDmvJson("weapons.json"));
  const equipment = convertEquipment(readDmvJson("equipment.json"));
  const treasure = convertTreasure(readDmvJson("treasure.json"));
  const languages = readDmvJson("languages.json").map((raw) => {
    const key = String(raw.key);
    return { key, name: String(raw.name), exotic: EXOTIC_LANGUAGES_2014.has(key) };
  });

  const armorByKey = new Map(armor.map((a) => [a.key, a]));
  const weaponByKey = new Map(weapons.map((w) => [w.key, w]));
  const equipByKey = new Map(equipment.map((e) => [e.key, e]));
  const magicItems = convertMagicItems(readDmvJson("magic-items.json"), armorByKey, weaponByKey, equipByKey);
  const spells = convertSpells(readDmvJson("spells.json"), SRD51_SPELL_CLASSES);
  const { classes, subclasses } = buildSrd51ClassesAndSubclasses();
  const { races, subraces, backgrounds, feats, invocations, boons } = buildSrd51Origins();

  const pack: Pack2014 = {
    format: FORMAT,
    version: CURRENT_VERSION,
    rules: "2014",
    pack: {
      id: SRD51_PACK,
      name: "System Reference Document 5.1",
      license: "CC-BY-4.0",
      attribution: SRD51_ATTRIBUTION,
      modified: true,
    },
    equipment,
    weapons,
    armor,
    treasure,
    magicItems,
    abilities: ABILITIES_2014,
    skills: SKILLS_2014,
    damageTypes: DAMAGE_TYPES_2014,
    conditions: CONDITIONS_2014,
    languages,
    tools: TOOLS_2014,
    weaponProperties: WEAPON_PROPERTIES_2014.map((property) => ({ ...property, text: WEAPON_PROPERTY_TEXTS[property.key] })),
    equipmentGroups: EQUIPMENT_GROUPS,
    sizes: SIZES_2014,
    creatureTypes: CREATURE_TYPES_2014,
    alignments: ALIGNMENTS_2014,
    challengeRatings: CHALLENGE_RATINGS_2014,
    magicItemTypes: MAGIC_ITEM_TYPES_2014_CATALOG,
    magicItemRarities: MAGIC_ITEM_RARITIES_2014_CATALOG,
    featPrerequisites: FEAT_PREREQUISITES_2014,
    exhaustionLevels: EXHAUSTION_LEVELS_2014,
    deathSaveRules: DEATH_SAVE_RULES_2014,
    classes,
    subclasses,
    races,
    subraces,
    backgrounds,
    feats,
    spells,
    invocations,
    boons,
    monsters: [],
  };

  const loaded = loadPack2014(pack);
  if (!loaded.pack || loaded.issues.length > 0) {
    console.error("srd51.json validation failed:", JSON.stringify(loaded.issues.slice(0, 20), null, 2));
    process.exit(1);
  }

  const dmvPkg = JSON.parse(readFileSync(resolve(DMV_DIR, "package.json"), "utf8")) as { name: string; version: string };
  const provenance = {
    sourcePackage: dmvPkg.name,
    sourceVersion: dmvPkg.version,
    srd: "SRD 5.1 (CC-BY-4.0)",
    counts: {
      equipment: equipment.length,
      weapons: weapons.length,
      armor: armor.length,
      treasure: treasure.length,
      magicItems: magicItems.length,
      magicItemsWithUses: magicItems.filter((m) => m.uses !== undefined).length,
      magicItemsConsumed: magicItems.filter((m) => m.consumed === true).length,
      equipmentWithUses: equipment.filter((e) => e.uses !== undefined).length,
      equipmentConsumed: equipment.filter((e) => e.consumed === true).length,
      languages: languages.length,
      tools: TOOLS_2014.length,
      classes: classes.length,
      subclasses: subclasses.length,
      races: races.length,
      subraces: subraces.length,
      backgrounds: backgrounds.length,
      feats: feats.length,
      spells: spells.length,
      invocations: invocations.length,
      boons: boons.length,
      cantripsWithAttack: spells.filter((s) => s.level === 0 && s.attack !== undefined).length,
    },
  };

  writeFileSync(OUT_PACK, `${JSON.stringify(loaded.pack, null, 2)}\n`, "utf8");
  writeFileSync(OUT_PROVENANCE, `${JSON.stringify(provenance, null, 2)}\n`, "utf8");
  console.log("Wrote srd51.json and srd51.provenance.json:", JSON.stringify(provenance.counts));
  writeSrd51MonstersPack(readDmvJson("monsters.json"), ENGINE_DIR, dmvPkg);
}

main();
