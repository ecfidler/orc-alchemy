// Text-suggestion rules for magic-item uses (ORC-527).
// Inspects an item's SRD or homebrew description and suggests a structured
// ItemUses draft when one of the standard 5e charge or cooldown phrasings matches.

import type { ItemRecharge, ItemRecover } from "../format/srd51-schema.ts";

/** Suggested uses fields extracted from item prose. */
export interface SuggestedItemUses {
  unit: string;
  amount: number;
  recharge: ItemRecharge;
  recover: ItemRecover;
}

const NUMBER_WORDS: Readonly<Record<string, number>> = {
  one: 1,
  two: 2,
  three: 3,
  four: 4,
  five: 5,
  six: 6,
  seven: 7,
  eight: 8,
  nine: 9,
  ten: 10,
  eleven: 11,
  twelve: 12,
  fifteen: 15,
  twenty: 20,
  thirty: 30,
  fifty: 50,
};

function normalizeText(text: string): string {
  return text
    .replace(/[\u2018\u2019\u02bc]/g, "'")
    .replace(/[\u2013\u2014\u2212]/g, "-")
    .replace(/\s+/g, " ")
    .trim();
}

/** Parse a number word, integer, or dice roll (`1d8 + 1`, `1d4 - 1`), taking the max roll result. */
function parseAmount(token: string): number | null {
  const cleaned = token.trim().toLowerCase();
  const diceMatch = /^(\d+)d(\d+)(?:\s*([+-])\s*(\d+))?$/.exec(cleaned);
  if (diceMatch) {
    const count = Number(diceMatch[1]);
    const sides = Number(diceMatch[2]);
    const sign = diceMatch[3];
    const mod = diceMatch[4] ? Number(diceMatch[4]) : 0;
    const total = count * sides + (sign === "-" ? -mod : mod);
    return total >= 1 ? total : null;
  }
  if (/^\d+$/.test(cleaned)) {
    const n = Number(cleaned);
    return n >= 1 ? n : null;
  }
  return NUMBER_WORDS[cleaned] ?? null;
}

function normalizeRecover(raw: string): ItemRecover {
  const cleaned = raw.trim().toLowerCase();
  if (cleaned === "all") return "all";
  if (/^\d+$/.test(cleaned)) return Number(cleaned);
  const word = NUMBER_WORDS[cleaned];
  if (word !== undefined) return word;
  return cleaned.replace(/\s*([+-])\s*/g, " $1 ");
}

const AMOUNT_TOKEN = String.raw`(?:\d+d\d+(?:\s*[+-]\s*\d+)?|\d+|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|fifteen|twenty|thirty|fifty)`;

const CHARGES_RE = new RegExp(String.raw`(?:has|have|starts with|of its)\s+(${AMOUNT_TOKEN})\s+charges\b`, "i");

const DAWN_REGAIN_RE = new RegExp(String.raw`regains?\s+(all|${AMOUNT_TOKEN})\s+(?:of its\s+)?expended\s+charges\s+daily\s+at\s+dawn`, "i");

const DAYS_PASSED_RE = new RegExp(String.raw`until\s+(${AMOUNT_TOKEN})\s+days?\s+have\s+passed`, "i");

const BEADS_RE = new RegExp(String.raw`has\s+(${AMOUNT_TOKEN})\s+magic\s+beads?\b`, "i");

const ONCE_COUNT_DAWN_RE = new RegExp(String.raw`once\s+(${AMOUNT_TOKEN})\s+[^.]{1,80}can't be used(?:\s+this way)?\s+again\s+until\s+the\s+next\s+dawn`, "i");

const NEXT_DAWN_RE =
  /(?:can't|cannot|shouldn't)\s+(?:be used|use\s+[^.]{1,60})\s*(?:this way\s+)?again\s+until\s+the\s+next\s+dawn|choose a new one after the next dawn/i;

const REST_RE = /(?:can't|cannot)\s+be\s+used(?:\s+this way)?\s+again\s+until\s+you\s+finish\s+a\s+(short|long)\s+rest/i;

function matchCharges(normalized: string): SuggestedItemUses | null {
  const chargeMatch = CHARGES_RE.exec(normalized);
  if (!chargeMatch) return null;
  const amount = parseAmount(chargeMatch[1]);
  if (amount === null) return null;

  const dawnMatch = DAWN_REGAIN_RE.exec(normalized);
  if (dawnMatch) {
    return {
      unit: "charge",
      amount,
      recharge: "dawn",
      recover: normalizeRecover(dawnMatch[1]),
    };
  }

  const daysMatch = DAYS_PASSED_RE.exec(normalized);
  if (daysMatch && /regains?\s+all\s+its\s+charges/i.test(normalized)) {
    const days = parseAmount(daysMatch[1]);
    if (days !== null) {
      return { unit: "charge", amount, recharge: `${days} days`, recover: "all" };
    }
  }

  return { unit: "charge", amount, recharge: "none", recover: "all" };
}

function matchDaysCooldown(normalized: string): SuggestedItemUses | null {
  const daysMatch = DAYS_PASSED_RE.exec(normalized);
  if (!daysMatch) return null;
  const days = parseAmount(daysMatch[1]);
  if (days === null) return null;
  return { unit: "use", amount: 1, recharge: `${days} days`, recover: "all" };
}

function matchDawnCooldown(normalized: string): SuggestedItemUses | null {
  if (!NEXT_DAWN_RE.test(normalized)) return null;
  const beadsMatch = BEADS_RE.exec(normalized);
  if (beadsMatch) {
    const amount = parseAmount(beadsMatch[1]);
    if (amount !== null) return { unit: "bead", amount, recharge: "dawn", recover: "all" };
  }
  const countedMatch = ONCE_COUNT_DAWN_RE.exec(normalized);
  if (countedMatch) {
    const amount = parseAmount(countedMatch[1]);
    if (amount !== null) return { unit: "use", amount, recharge: "dawn", recover: "all" };
  }
  return { unit: "use", amount: 1, recharge: "dawn", recover: "all" };
}

function matchRestCooldown(normalized: string): SuggestedItemUses | null {
  const restMatch = REST_RE.exec(normalized);
  if (!restMatch) return null;
  const recharge: ItemRecharge = restMatch[1].toLowerCase() === "short" ? "short-rest" : "long-rest";
  return { unit: "use", amount: 1, recharge, recover: "all" };
}

/**
 * Suggest structured `ItemUses` fields from item description prose (ORC-527).
 * Returns `null` when the text does not match a supported charge or cooldown pattern.
 */
export function suggestItemUses(text: string): SuggestedItemUses | null {
  const normalized = normalizeText(text);
  if (!normalized) return null;
  return matchCharges(normalized) ?? matchDaysCooldown(normalized) ?? matchDawnCooldown(normalized) ?? matchRestCooldown(normalized);
}
