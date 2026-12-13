// The import of the SRD 5.2.1 monsters pack (ORC-236). It converts
// 5e-SRD-Monsters.json from 5e-bits/5e-srd-api into the separate on-demand pack
// `srd52-monsters` (docs/design/2024-content-format.md, section 7).

import { readFileSync } from "node:fs";
import { join } from "node:path";
import { keyFromName, SRD_MONSTERS_PACK } from "../src/format/keys.ts";
import { type ABILITY_KEYS, CURRENT_VERSION, FORMAT, type MonsterRecord, type SKILL_KEYS, type Trait } from "../src/format/schema.ts";
import { CORRECTIONS, type Corrections } from "./srd-corrections.ts";

// biome-ignore lint/suspicious/noExplicitAny: the upstream JSON has no types, and each read names its field.
type UpstreamRecord = Record<string, any>;

type SizeValue = "tiny" | "small" | "medium" | "large" | "huge" | "gargantuan";
type AbilityKey = (typeof ABILITY_KEYS)[number];
type SkillKey = (typeof SKILL_KEYS)[number];

/** Joins upstream description text cleanly, removing mid-sentence PDF copy line breaks. */
function cleanText(value: unknown): string {
  const joined = Array.isArray(value) ? value.join("\n") : String(value ?? "");
  return joined
    .split("\n")
    .map((line) => line.trim())
    .join("\n")
    .replace(/\n(?=[a-z])/g, " ")
    .trim();
}

/** Drops undefined fields so JSON stays compact. */
function compact<T extends Record<string, unknown>>(record: T): T {
  return Object.fromEntries(Object.entries(record).filter(([, value]) => value !== undefined)) as T;
}

/** Parses a distance string such as "60 ft." or "120 ft. (unimpeded by magical darkness)" into feet. */
function parseFeet(value: unknown, context: string): number {
  const match = /^(\d+)\s*ft\./.exec(String(value ?? "").trim());
  if (!match) throw new Error(`Cannot parse feet "${String(value)}" for ${context}`);
  return Number(match[1]);
}

function parseSize(value: string): SizeValue | SizeValue[] {
  const parts = value
    .split(/\s+or\s+/i)
    .map((part) => part.trim().toLowerCase() as SizeValue)
    .filter(Boolean);
  if (parts.length === 1) return parts[0];
  if (parts.length >= 2) return parts;
  throw new Error(`Invalid monster size "${value}"`);
}

function parseSpeed(raw: UpstreamRecord, index: string): { speed: Record<string, number>; hover?: true } {
  const speed: Record<string, number> = {};
  let hover: true | undefined;
  for (const [key, value] of Object.entries(raw ?? {})) {
    if (key === "hover") {
      if (value === true) hover = true;
      continue;
    }
    speed[keyFromName(key)] = parseFeet(value, `${index}.speed.${key}`);
  }
  return hover ? { speed, hover } : { speed };
}

function parseProficiencies(raw: UpstreamRecord[] | undefined): {
  savingThrows?: Partial<Record<AbilityKey, number>>;
  skills?: Partial<Record<SkillKey, number>>;
} {
  const savingThrows: Partial<Record<AbilityKey, number>> = {};
  const skills: Partial<Record<SkillKey, number>> = {};
  for (const entry of raw ?? []) {
    const idx = String(entry.proficiency?.index ?? "");
    const value = Number(entry.value);
    if (idx.startsWith("saving-throw-")) {
      savingThrows[idx.slice("saving-throw-".length) as AbilityKey] = value;
    } else if (idx.startsWith("skill-")) {
      skills[idx.slice("skill-".length) as SkillKey] = value;
    } else {
      throw new Error(`Unknown monster proficiency "${idx}"`);
    }
  }
  return {
    ...(Object.keys(savingThrows).length ? { savingThrows } : {}),
    ...(Object.keys(skills).length ? { skills } : {}),
  };
}

function parseSenses(raw: UpstreamRecord | undefined, index: string): MonsterRecord["senses"] {
  if (!raw) return undefined;
  const senses = compact({
    blindsight: raw.blindsight !== undefined ? parseFeet(raw.blindsight, `${index}.senses.blindsight`) : undefined,
    darkvision: raw.darkvision !== undefined ? parseFeet(raw.darkvision, `${index}.senses.darkvision`) : undefined,
    tremorsense: raw.tremorsense !== undefined ? parseFeet(raw.tremorsense, `${index}.senses.tremorsense`) : undefined,
    truesight: raw.truesight !== undefined ? parseFeet(raw.truesight, `${index}.senses.truesight`) : undefined,
    passivePerception: Number(raw.passive_perception),
  });
  return senses;
}

function parseTraits(items: UpstreamRecord[] | undefined): Trait[] | undefined {
  if (!items?.length) return undefined;
  const seen = new Map<string, number>();
  return items.map((item) => {
    const baseKey = keyFromName(String(item.name));
    const count = (seen.get(baseKey) ?? 0) + 1;
    seen.set(baseKey, count);
    return {
      key: count === 1 ? baseKey : `${baseKey}-${count}`,
      name: String(item.name),
      text: cleanText(item.desc),
    };
  });
}

function nonEmptyStrings(values: unknown): string[] | undefined {
  if (!Array.isArray(values) || values.length === 0) return undefined;
  return values.map((v) => String(v));
}

function toMonsterRecord(m: UpstreamRecord): MonsterRecord {
  const index = String(m.index);
  const { speed, hover } = parseSpeed(m.speed, index);
  const { savingThrows, skills } = parseProficiencies(m.proficiencies);
  const conditionImmunities =
    Array.isArray(m.condition_immunities) && m.condition_immunities.length > 0
      ? (m.condition_immunities as UpstreamRecord[]).map((c) => String(c.index))
      : undefined;
  const languages = typeof m.languages === "string" && m.languages.trim() && m.languages.trim() !== "None" ? m.languages.trim() : undefined;
  const gear =
    typeof m.gear === "string" && m.gear.trim()
      ? m.gear
          .split(/,\s*/)
          .map((item) => item.trim())
          .filter(Boolean)
      : undefined;

  return compact({
    key: index,
    name: String(m.name),
    source: { index },
    size: parseSize(String(m.size)),
    creatureType: keyFromName(String(m.type)),
    alignment: typeof m.alignment === "string" && m.alignment.trim() ? m.alignment.trim() : undefined,
    challengeRating: Number(m.challenge_rating),
    armorClass: Number(m.armor_class[0].value),
    hitPoints: Number(m.hit_points),
    hitDice: typeof m.hit_points_roll === "string" && m.hit_points_roll.trim() ? m.hit_points_roll.trim() : undefined,
    speed,
    hover,
    abilities: {
      str: Number(m.strength),
      dex: Number(m.dexterity),
      con: Number(m.constitution),
      int: Number(m.intelligence),
      wis: Number(m.wisdom),
      cha: Number(m.charisma),
    },
    proficiencyBonus: m.proficiency_bonus !== undefined ? Number(m.proficiency_bonus) : undefined,
    xp: m.xp !== undefined ? Number(m.xp) : undefined,
    savingThrows,
    skills,
    damageVulnerabilities: nonEmptyStrings(m.damage_vulnerabilities),
    damageResistances: nonEmptyStrings(m.damage_resistances),
    damageImmunities: nonEmptyStrings(m.damage_immunities),
    conditionImmunities,
    senses: parseSenses(m.senses, index),
    languages,
    gear,
    traits: parseTraits(m.special_abilities),
    actions: parseTraits(m.actions),
    bonusActions: parseTraits(m.bonus_actions),
    reactions: parseTraits(m.reactions),
    legendaryActions: parseTraits(m.legendary_actions),
  });
}

/** The `srd52-monsters` pack from an upstream checkout's 2024 data directory. */
export function buildMonstersPack(dataDir: string, attribution: string, corrections: Corrections = CORRECTIONS) {
  const raw = JSON.parse(readFileSync(join(dataDir, "5e-SRD-Monsters.json"), "utf8")) as UpstreamRecord[];
  const monsters = corrections.monsters(raw.map(toMonsterRecord)).sort((a, b) => (a.key < b.key ? -1 : a.key > b.key ? 1 : 0));
  return {
    format: FORMAT,
    version: CURRENT_VERSION,
    rules: "2024",
    pack: { id: SRD_MONSTERS_PACK, name: "SRD 5.2.1 Monsters", license: "CC-BY-4.0", attribution, modified: true },
    monsters,
  };
}
