// Import of the SRD 5.2.1 magic items (ORC-258). Converts
// 5e-SRD-Magic-Items.json from 5e-bits/5e-srd-api into `MagicItemRecord[]`,
// applies SRD 5.2.1 corrections, and attaches the authored rules layer.

import { readFileSync } from "node:fs";
import type { MagicItemRecord } from "../src/format/schema.ts";
import { ATTUNEMENT_PREREQUISITES, MAGIC_ITEM_EFFECTS } from "./magic-item-effects.ts";
import { CORRECTIONS, type Corrections } from "./srd-corrections.ts";
import { compact, head, text, type Upstream, type UpstreamRecord } from "./srd-import-helpers.ts";

const CATEGORY_MAP: Readonly<Record<string, MagicItemRecord["category"]>> = {
  armor: "armor",
  potions: "potion",
  rings: "ring",
  rods: "rod",
  scrolls: "scroll",
  staffs: "staff",
  wands: "wand",
  weapons: "weapon",
  "wondrous-items": "wondrous-item",
};

const RARITY_MAP: Readonly<Record<string, MagicItemRecord["rarity"]>> = {
  Common: "common",
  Uncommon: "uncommon",
  "Uncommon (+1)": "uncommon",
  Rare: "rare",
  "Rare (+2)": "rare",
  "Very Rare": "very-rare",
  "Very Rare (+3)": "very-rare",
  Legendary: "legendary",
  Artifact: "artifact",
};

const REDUNDANT_VARIANT_LINE = /^(Common|Uncommon|Rare|Very Rare|Legendary|Artifact)\s*\([^)]+\)$/;

function parseCategory(item: UpstreamRecord): MagicItemRecord["category"] {
  const index = String(item.equipment_category?.index ?? "");
  const mapped = CATEGORY_MAP[index];
  if (!mapped) throw new Error(`Unknown magic item category "${index}" for ${String(item.index)}`);
  return mapped;
}

function parseRarity(item: UpstreamRecord): MagicItemRecord["rarity"] {
  const name = String(item.rarity?.name ?? "").trim();
  const mapped = RARITY_MAP[name];
  if (mapped) return mapped;
  if (name === "Rarity Varies" || name.includes(",")) return "varies";
  throw new Error(`Unknown magic item rarity "${name}" for ${String(item.index)}`);
}

function parseSubtype(desc: readonly string[]): string | undefined {
  const first = desc[0] ?? "";
  const match = /\(([^)]+)\)/.exec(first);
  return match ? match[1].trim() : undefined;
}

function parseDescription(desc: readonly string[]): string | undefined {
  const body = desc.slice(1);
  const trimmed = body.length > 1 && REDUNDANT_VARIANT_LINE.test(body[0].trim()) ? body.slice(1) : body;
  const paragraphs = trimmed.map((part) => text(part)).filter(Boolean);
  return paragraphs.length ? paragraphs.join("\n\n") : undefined;
}

function toMagicItemRecord(item: UpstreamRecord): MagicItemRecord {
  const key = String(item.index);
  const desc = Array.isArray(item.desc) ? (item.desc as string[]) : [];
  const limitedTo = typeof item["limited-to"] === "string" && item["limited-to"].trim() ? item["limited-to"].trim() : undefined;
  const prerequisites = limitedTo ? ATTUNEMENT_PREREQUISITES[limitedTo] : undefined;
  if (limitedTo && !prerequisites) throw new Error(`No attunement prerequisite mapping for "${limitedTo}" on ${key}`);

  return compact({
    ...head(item),
    category: parseCategory(item),
    subtype: parseSubtype(desc),
    rarity: parseRarity(item),
    attunement: Boolean(item.attunement),
    attunementRequirement: limitedTo,
    description: parseDescription(desc),
    prerequisites,
    effects: MAGIC_ITEM_EFFECTS[key],
  });
}

/** Converts all SRD 5.2.1 magic items from an upstream reader and applies corrections. */
export function magicItemRecords(up: Upstream, corrections: Corrections = CORRECTIONS): MagicItemRecord[] {
  const items = up.read("Magic-Items").map(toMagicItemRecord);
  const knownKeys = new Set(items.map((item) => item.key));
  const unknownEffects = Object.keys(MAGIC_ITEM_EFFECTS).filter((key) => !knownKeys.has(key));
  if (unknownEffects.length) throw new Error(`Authored effects target unknown magic items: ${unknownEffects.join(", ")}`);
  return corrections.magicItems(items);
}

/** Merges freshly imported `magicItems` into an existing `srd52.json` without overwriting other sections. */
export function mergeSrdMagicItems(existingPath: string, items: MagicItemRecord[]): Record<string, unknown> {
  const existing = JSON.parse(readFileSync(existingPath, "utf8")) as Record<string, unknown>;
  const merged: Record<string, unknown> = {};
  let inserted = false;
  for (const [key, value] of Object.entries(existing)) {
    if (key === "magicItems") {
      merged.magicItems = items;
      inserted = true;
    } else {
      merged[key] = value;
      if (key === "equipment" && !inserted && !("magicItems" in existing)) {
        merged.magicItems = items;
        inserted = true;
      }
    }
  }
  if (!inserted) merged.magicItems = items;
  return merged;
}
