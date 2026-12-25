// The known intentional differences between @pubdoor/dmv and the 2014 engine, and the rules that find them in a sheet
// field (ORC-239).

import type { SheetGroup } from "./diff-compare.ts";
import { ACCEPTED_DIFFERENCE_DESCRIPTIONS } from "./diff-explain.ts";

export const KNOWN_DIFFERENCE_DESCRIPTIONS = {
  "ORC-277": "SRD 5.1 spell fixes (tsunami, heroes-feast, rewritten spells, structured cantrip attacks)",
  "ORC-494": "Racial innate spell and Warlock Mystic Arcanum fixes",
  "ORC-495": "Dragonborn Breath Weapon damage scaling, save DC, and short-rest recharge fixes",
  "ORC-527": "Magic-item charges, uses, and consumed flags",
  "ORC-528": "Item weight fixes missing from @pubdoor/dmv (Shield 6 lb. and 33 tools/instruments)",
  "ORC-571": "Item decisions of the Inventory (Dueling on each melee weapon that is not two-handed, weight of a custom item from its facts)",
  "tie-break-first-use": "Tie-breaking by first use (identical values in different order)",
  ...ACCEPTED_DIFFERENCE_DESCRIPTIONS,
} as const;

export type KnownDifferenceCode = keyof typeof KNOWN_DIFFERENCE_DESCRIPTIONS;
export interface KnownDifferenceTag {
  code: KnownDifferenceCode;
  reason: string;
}

export type ProjectedSpellEntry = { source: string; key: string };
export type ProjectedWeaponAttack = { key: string; attackBonus: number; damageModifier: number; proficient: boolean };

export interface KnownDiffContext {
  missingWeightItems: readonly string[];
  expectedMissingWeightDelta: number;
  /** The lb. of the custom items that DMV does not count: their weight is in the item facts. */
  customWeightDelta: number;
  /** The melee weapons that are not two-handed of a character with Dueling. */
  duelingWeapons: readonly string[];
  isDragonborn: boolean;
  mysticArcanumSpells: readonly string[];
  innateSources: readonly string[];
}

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
export const INNATE_RACE_SOURCES = new Set(["tiefling", "drow", "dark-elf", "dark-elf-drow-", "elf", "high-elf", "gnome", "forest-gnome", "dragonborn"]);

export const sortedUnique = (values: readonly string[]): string[] => [...new Set(values)].sort();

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
  if (typeof dmv !== "number" || typeof engine !== "number") return undefined;
  const { expectedMissingWeightDelta: missing, customWeightDelta: custom, missingWeightItems } = context;
  const isDelta = (delta: number) => delta !== 0 && Math.abs(engine - dmv - delta) < 1e-6;
  const missingReason = `Item weights missing from @pubdoor/dmv: ${missingWeightItems.join(", ")} (ORC-528).`;
  if (missing > 0 && isDelta(missing)) return { code: "ORC-528", reason: missingReason };
  if (custom === 0 || !isDelta(missing + custom)) return undefined;
  const reason = `Weight of the custom items from the item facts: ${custom} lb. (ORC-571).`;
  return { code: "ORC-571", reason: missing > 0 ? `${reason} ${missingReason}` : reason };
}

/** True when the rows differ only by the +2 of Dueling on the weapons that get it. */
function isDuelingOnlyDiff(dmv: unknown, engine: unknown, duelingWeapons: readonly string[]): boolean {
  if (!Array.isArray(dmv) || !Array.isArray(engine) || dmv.length !== engine.length) return false;
  return (dmv as ProjectedWeaponAttack[]).every((row, index) => {
    const other = (engine as ProjectedWeaponAttack[])[index];
    const withDueling = duelingWeapons.includes(row.key) ? { ...row, damageModifier: row.damageModifier + 2 } : row;
    return JSON.stringify(row) === JSON.stringify(other) || JSON.stringify(withDueling) === JSON.stringify(other);
  });
}

/** Classifies a single sheet field difference against known intentional differences. */
export function classifyKnownDifference(
  diff: { group: SheetGroup; field: string; dmv: unknown; engine: unknown },
  context: KnownDiffContext,
): KnownDifferenceTag | undefined {
  if (diff.field === "itemUses") return { code: "ORC-527", reason: "Magic-item charges, uses, and consumed flags resolved natively (ORC-527)." };
  if (diff.field === "totalWeight") return classifyWeightDiff(diff.dmv, diff.engine, context);
  if (diff.field === "weaponAttacks" && isDuelingOnlyDiff(diff.dmv, diff.engine, context.duelingWeapons)) {
    return { code: "ORC-571", reason: "Dueling adds 2 to each melee weapon that is not two-handed, with no hands (ORC-571)." };
  }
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
