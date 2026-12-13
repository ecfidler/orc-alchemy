// The import of the SRD 5.2.1 monsters pack (ORC-236). It converts
// 5e-SRD-Monsters.json from 5e-bits/5e-srd-api into the separate on-demand pack
// `srd52-monsters` (docs/design/2024-content-format.md, section 7).

import { keyFromName, SRD_MONSTERS_PACK } from "../src/format/keys.ts";
import { type ABILITY_KEYS, CURRENT_VERSION, FORMAT, type MonsterRecord, type Size, type SKILL_KEYS, type Trait } from "../src/format/schema.ts";
import { CORRECTIONS, type Corrections } from "./srd-corrections.ts";
import { compact, head, text, Upstream, type UpstreamRecord } from "./srd-import-helpers.ts";

type AbilityKey = (typeof ABILITY_KEYS)[number];
type SkillKey = (typeof SKILL_KEYS)[number];

/** Parses a distance string such as "60 ft." or "120 ft. (unimpeded by magical darkness)" into feet. */
function parseFeet(value: unknown, context: string): number {
  const match = /^(\d+)\s*ft\./.exec(String(value ?? "").trim());
  if (!match) throw new Error(`Cannot parse feet "${String(value)}" for ${context}`);
  return Number(match[1]);
}

function parseSize(value: string): Size | Size[] {
  const parts = value
    .split(/\s+or\s+/i)
    .map((part) => part.trim().toLowerCase() as Size)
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

/** Formats an upstream usage object into the SRD 5.2.1 stat-block parenthetical label. */
function formatUsage(usage: UpstreamRecord): string {
  switch (usage.type) {
    case "per day": {
      const times = Number(usage.times);
      if (usage.times_in_lair !== undefined) {
        return `${times}/Day, or ${Number(usage.times_in_lair)}/Day in Lair`;
      }
      return `${times}/Day`;
    }
    case "recharge on roll": {
      const min = Number(usage.min_value);
      const maxMatch = /^1d(\d+)$/.exec(String(usage.dice ?? "1d6"));
      const max = maxMatch ? Number(maxMatch[1]) : 6;
      return min >= max ? `Recharge ${min}` : `Recharge ${min}–${max}`;
    }
    case "recharge after rest": {
      const rests = (usage.rest_types as string[]).map((r) => (r === "short" ? "Short" : r === "long" ? "Long" : r));
      return `Recharges after a ${rests.join(" or ")} Rest`;
    }
    default:
      throw new Error(`Unknown monster usage type "${String(usage.type)}"`);
  }
}

/** Appends a formatted usage parenthetical to a trait/action name without double-appending. */
function formatTraitName(baseName: string, usage: UpstreamRecord | undefined): string {
  if (!usage) return baseName;
  const suffix = formatUsage(usage);
  if (baseName.toLowerCase().includes(suffix.toLowerCase())) return baseName;
  const trailingParen = /^(.*?)\s*\(([^()]+)\)$/.exec(baseName);
  if (trailingParen) return `${trailingParen[1]} (${suffix}; ${trailingParen[2]})`;
  return `${baseName} (${suffix})`;
}

/** Formats grouped Spellcasting lines ("At Will: ...", "2/Day Each: ...", "1/Day: ...") from upstream spells. */
function formatSpellcastingLines(spellcasting: UpstreamRecord | undefined, baseSpellLevels: ReadonlyMap<string, number>): string[] {
  const spells = (spellcasting?.spells as UpstreamRecord[] | undefined)?.filter((sp) => sp.usage);
  if (!spells?.length) return [];

  const groups = new Map<string, { type: string; times?: number; entries: string[] }>();
  for (const sp of spells) {
    const usage = sp.usage as UpstreamRecord;
    const groupKey = usage.type === "at will" ? "at-will" : `${String(usage.times)}/day`;
    const group = groups.get(groupKey) ?? {
      type: String(usage.type),
      times: usage.times !== undefined ? Number(usage.times) : undefined,
      entries: [],
    };
    const extras: string[] = [];
    const baseLevel = baseSpellLevels.get(String(sp.index));
    if (typeof sp.level === "number" && baseLevel !== undefined && sp.level > baseLevel) {
      extras.push(`level ${sp.level} version`);
    }
    if (typeof sp.notes === "string" && sp.notes.trim()) {
      extras.push(sp.notes.trim());
    }
    group.entries.push(extras.length ? `${String(sp.name)} (${extras.join("; ")})` : String(sp.name));
    groups.set(groupKey, group);
  }

  return [...groups.values()].map(({ type, times, entries }) => {
    if (type === "at will") return `At Will: ${entries.join(", ")}`;
    if (type === "per day" && times !== undefined) {
      const label = entries.length > 1 ? `${times}/Day Each` : `${times}/Day`;
      return `${label}: ${entries.join(", ")}`;
    }
    throw new Error(`Unknown spellcasting spell usage type "${type}"`);
  });
}

function parseTraits(items: UpstreamRecord[] | undefined, baseSpellLevels: ReadonlyMap<string, number>): Trait[] | undefined {
  if (!items?.length) return undefined;
  const seen = new Map<string, number>();
  return items.map((item) => {
    const baseName = String(item.name);
    const baseKey = keyFromName(baseName);
    const count = (seen.get(baseKey) ?? 0) + 1;
    seen.set(baseKey, count);
    const baseText = text(item.desc);
    const spellLines = formatSpellcastingLines(item.spellcasting, baseSpellLevels);
    return {
      key: count === 1 ? baseKey : `${baseKey}-${count}`,
      name: formatTraitName(baseName, item.usage),
      text: spellLines.length ? `${baseText}\n${spellLines.join("\n")}` : baseText,
    };
  });
}

function nonEmptyStrings(values: unknown): string[] | undefined {
  if (!Array.isArray(values) || values.length === 0) return undefined;
  return values.map((v) => String(v));
}

function toMonsterRecord(m: UpstreamRecord, baseSpellLevels: ReadonlyMap<string, number>): MonsterRecord {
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
    ...head(m),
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
    traits: parseTraits(m.special_abilities, baseSpellLevels),
    actions: parseTraits(m.actions, baseSpellLevels),
    bonusActions: parseTraits(m.bonus_actions, baseSpellLevels),
    reactions: parseTraits(m.reactions, baseSpellLevels),
    legendaryActions: parseTraits(m.legendary_actions, baseSpellLevels),
  });
}

/** The `srd52-monsters` pack from an upstream checkout's 2024 data directory. */
export function buildMonstersPack(dataDir: string, attribution: string, corrections: Corrections = CORRECTIONS) {
  const up = new Upstream(dataDir);
  const baseSpellLevels = new Map(up.read("Spells").map((s) => [String(s.index), Number(s.level)]));
  const monsters = corrections
    .monsters(up.read("Monsters").map((m) => toMonsterRecord(m, baseSpellLevels)))
    .sort((a, b) => (a.key < b.key ? -1 : a.key > b.key ? 1 : 0));
  return {
    format: FORMAT,
    version: CURRENT_VERSION,
    rules: "2024",
    pack: { id: SRD_MONSTERS_PACK, name: "SRD 5.2.1 Monsters", license: "CC-BY-4.0", attribution, modified: true },
    monsters,
  };
}
