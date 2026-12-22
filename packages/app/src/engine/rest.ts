// The rules of the rests (ORC-318, ORC-319, docs/design/sheet-interactivity.md
// "Rests"): what a Short rest, a Long rest and Dawn can change, the limits of
// Arcane Recovery, the counts of the resources by their rest rules (ORC-471,
// resources/resource-rest.ts), the uses of the items (ORC-563,
// items/item-rest.ts), and the rows of the list "This rest will change". Each
// rule is a pure function of the sheet and of the picks of the dialog. No
// engine and no React: applyRest (rest-apply.ts) writes the changes with
// play.ts and spells.ts.

import { itemRestUses } from "../items/item-rest.ts";
import { UNLIMITED } from "../resources/amount.ts";
import { resourceRestUses } from "../resources/resource-rest.ts";
import { shownMaxHitPoints } from "./conditions.ts";
import { unqualify } from "./content.ts";
import { dieName, type HitDie, hitDieHealing, validRoll } from "./hit-dice.ts";
import { rechargeGroup } from "./play.ts";
import type { Sheet } from "./sheet.ts";
import { allFeatures, featureUses } from "./sheet-features.ts";
import { ordinal } from "./sheet-text.ts";

/** An entry of the Rest menu. */
export type RestKind = "short" | "long" | "dawn";

/** The name of each entry of the Rest menu, and the title of its dialog. */
export const REST_NAMES: Record<RestKind, string> = { short: "Short rest", long: "Long rest", dawn: "Dawn recharge" };

/** The unit name of the uses that come back at dawn. The sheet calls the unit `day` "Dawn". */
const DAWN_UNIT = "day";

/** True for a recharge group (play.ts rechargeGroup) whose uses come back at dawn. */
export const dawnGroup = (group: string) => unqualify(group) === DAWN_UNIT;

/** The parts of a sheet that the lists of uses of a rest read: the features, the resources with their classes, and the items. */
type UsesSheet = Pick<Sheet, "features" | "classes" | "resources" | "items">;

/** True when the character has one feature or more with Dawn uses, a resource with a dawn rule, or an item with Dawn uses, spent or not. */
export const hasDawnUses = (sheet: UsesSheet) => dawnUses(sheet).length > 0;

/** The entries of the Rest menu for a sheet, in their order: Dawn only with Dawn uses. */
export function restKinds(sheet: UsesSheet): RestKind[] {
  return hasDawnUses(sheet) ? ["short", "long", "dawn"] : ["short", "long"];
}

/** A hit die that the user spends in the Short rest dialog: its size and the number on the die. */
export interface SpentDie {
  die: number;
  roll: number;
}

/** The uses that come back at dawn, as the id of a RestUse to the number that comes back. */
export type DawnBack = ReadonlyMap<string, number>;

/**
 * The picks of a rest dialog, which Finish writes as one sheet change.
 *
 * - Short rest: the hit dice that the user spent, in their order, and the
 *   slots that Arcane Recovery gives back, as slot level to the number of
 *   slots.
 * - Long rest: the checkboxes "Ate and drank" and "Dawn came during the
 *   rest", and the numbers of the Dawn list. A checkbox that does not show
 *   changes nothing.
 * - Dawn: the numbers of the Dawn list.
 */
export type RestAction =
  | { kind: "short"; dice: readonly SpentDie[]; arcaneRecovery: ReadonlyMap<number, number> }
  | { kind: "long"; ate: boolean; dawn: boolean; back: DawnBack }
  | { kind: "dawn"; back: DawnBack };

/** The unit names of the uses that a Short rest gives back. A DMV "rest" is a short or a long rest. */
const SHORT_REST_UNITS = new Set(["short-rest", "rest"]);

/** The unit names of the uses that a Long rest gives back. Round, minute and hour uses do not come back at a rest. */
const LONG_REST_UNITS = new Set(["short-rest", "rest", "long-rest"]);

/** True for a recharge group (play.ts rechargeGroup) whose uses come back at a Short rest. */
export const shortRestGroup = (group: string) => SHORT_REST_UNITS.has(unqualify(group));

/** True for a recharge group (play.ts rechargeGroup) whose uses come back at a Long rest. */
export const longRestGroup = (group: string) => LONG_REST_UNITS.has(unqualify(group));

/** The name of the feature Arcane Recovery, as built gives it. */
export const ARCANE_RECOVERY = "Arcane Recovery";

/** The highest slot level that Arcane Recovery gives back: no slot of 6th level or higher. */
export const ARCANE_RECOVERY_TOP_LEVEL = 5;

/** The sum of the slot levels that Arcane Recovery gives back: half the wizard level, rounded up. */
export const arcaneRecoveryLimit = (wizardLevel: number) => Math.ceil(Math.max(0, wizardLevel) / 2);

/** Arcane Recovery in a Short rest: the id of its feature, its limit, and each slot level that it can give back. */
export interface ArcaneRecovery {
  /** The id of the feature: the key of its spent count (spent.ts). */
  id: string;
  /** The highest sum of the slot levels: half the wizard level, rounded up. */
  limit: number;
  /**
   * Each slot level that it can give back, the lowest first: a level with a
   * spent slot that is not a pact slot, of 5th level or lower, and not above
   * the limit. `spent` is the spent slots of that level.
   */
  slots: { level: number; spent: number }[];
}

/**
 * A spent use that a rest gives back: a plain use by feature id, or the count of a resource or of an item by the id of
 * its count.
 * Each feature has its own use, also with the name of another. A shared count is one use.
 */
export interface RestUse {
  /** The id of the feature, or of the count of the resource or item: the key of its spent count (spent.ts). No other use of the rest has it. */
  id: string;
  /** The feature name that the sheet shows, the name of the resource entry, or the name of the item, with the name of an option with its own uses. */
  name: string;
  /** The spent uses, from 0 to the amount. */
  spent: number;
  /**
   * What the rest gives back, from 0 to `spent`: all for a plain use, the number of a rest rule of a resource, or what
   * the recharge of an item gives back, for a roll its highest result. The field of the Dawn list starts at it.
   */
  back: number;
  /** The highest number that the field of the Dawn list takes: the spent count, for a roll of an item. Without it, `back`. */
  stop?: number;
  /** The roll of an item, as its data has it: "1d6 + 4". The Dawn list shows it. */
  roll?: string;
}

/** The highest number that the field of a use in the Dawn list takes. At 0 the row has no field. */
export const dawnStop = ({ back, stop }: RestUse) => stop ?? back;

/**
 * The uses that a rest gives back: the count of each resource with a rule of
 * `rest` (resource-rest.ts), then the plain use of each feature whose
 * recharge group passes `inGroup`, one for each feature id, in the order of
 * the sheet, then the uses of the items (item-rest.ts). The engine features
 * that a resource replaces are not in the list. The rest reads the features,
 * the resources and the items of the sheet, not the recharge groups of the
 * record. Without `all`, only the uses with a spent count.
 */
function restUses(sheet: UsesSheet, inGroup: (group: string) => boolean, rest: RestKind, all = false): RestUse[] {
  const replaced = new Set(sheet.resources?.replaced);
  const uses = new Map<string, RestUse>();
  for (const feature of allFeatures(sheet.features)) {
    const u = feature.uses;
    // Unlimited uses (ORC-476) have no count to give back.
    if (!u || u.amount === UNLIMITED || replaced.has(feature.id) || (!all && u.spent <= 0) || !inGroup(rechargeGroup(u.units))) continue;
    const known = uses.get(feature.id);
    const spent = Math.max(known?.spent ?? 0, u.spent);
    uses.set(feature.id, { id: feature.id, name: known?.name ?? feature.name, spent, back: spent });
  }
  return [...resourceRestUses(sheet, rest, all), ...uses.values(), ...itemRestUses(sheet, rest, all)];
}

/** What a Short rest can change, read from the sheet when the dialog opens. */
export interface ShortRest {
  /** The hit points before the rest, as the sheet shows them, and the maximum. */
  current: number;
  max: number;
  conModifier: number;
  /** The hit dice of each die size, with the dice left before the rest. */
  dice: HitDie[];
  /** The spent Pact Magic slots, which all come back; 0 without Pact Magic. */
  pactSpent: number;
  /** The spent counts of the resources with a short rest rule, then the spent uses of the groups `short-rest` and `rest`, by feature id, in the order of the sheet, then the item uses. */
  uses: RestUse[];
  /** null when the character has no Arcane Recovery, or when its use is spent. */
  arcaneRecovery: ArcaneRecovery | null;
}

/** Arcane Recovery of a sheet, or null: no wizard level, no feature, or its use spent. */
function arcaneRecoveryOf(sheet: Pick<Sheet, "classes" | "features" | "spellcasting">): ArcaneRecovery | null {
  const wizardLevel = sheet.classes.find((c) => c.key === "wizard")?.level ?? 0;
  const uses = featureUses(sheet).find((u) => u.name === ARCANE_RECOVERY);
  if (wizardLevel <= 0 || !uses || uses.spent >= uses.amount) return null;
  const limit = arcaneRecoveryLimit(wizardLevel);
  const slots = (sheet.spellcasting?.slots ?? [])
    .filter(({ level, spent }) => spent > 0 && level <= ARCANE_RECOVERY_TOP_LEVEL && level <= limit)
    .map(({ level, spent }) => ({ level, spent }));
  return { id: uses.id, limit, slots };
}

/** What a Short rest can change for a sheet. */
export function shortRest(
  sheet: Pick<Sheet, "currentHitPoints" | "maxHitPoints" | "abilities" | "hitDice" | "spellcasting" | "features" | "classes" | "resources" | "items">,
): ShortRest {
  return {
    current: sheet.currentHitPoints ?? sheet.maxHitPoints,
    max: sheet.maxHitPoints,
    conModifier: sheet.abilities.find((a) => a.ability === "con")?.modifier ?? 0,
    dice: sheet.hitDice,
    pactSpent: sheet.spellcasting?.pact?.spent ?? 0,
    uses: restUses(sheet, shortRestGroup, "short"),
    arcaneRecovery: arcaneRecoveryOf(sheet),
  };
}

/** The hit points that the spent dice heal, before the stop at the maximum. */
export const diceHealing = (dice: readonly SpentDie[], conModifier: number) => dice.reduce((sum, { roll }) => sum + hitDieHealing(roll, conModifier), 0);

/** The hit points after the spent dice: they stop at the maximum. */
export const hitPointsAfter = (rest: ShortRest, dice: readonly SpentDie[]) => Math.min(rest.max, rest.current + diceHealing(dice, rest.conModifier));

/** True when the dice can heal: the hit points are below the maximum and a die is left. The rows of hit points and hit dice show only then. */
export const canHeal = (rest: ShortRest) => rest.current < rest.max && rest.dice.some((d) => d.left > 0);

/** The dice of each size that are left after the spent dice of the dialog. */
export function diceLeft(rest: ShortRest, dice: readonly SpentDie[]): HitDie[] {
  return rest.dice.map((d) => ({ ...d, left: Math.max(0, d.left - dice.filter((s) => s.die === d.die).length) }));
}

/**
 * True when the user can spend one more die of a size: a die of that size
 * is left, and the hit points after the dice spent are below the maximum.
 */
export function canSpendDie(rest: ShortRest, dice: readonly SpentDie[], die: number): boolean {
  return (diceLeft(rest, dice).find((d) => d.die === die)?.left ?? 0) > 0 && hitPointsAfter(rest, dice) < rest.max;
}

/**
 * The dice of the picks that the rest can spend, in their order: a die
 * with a valid roll, while a die of its size is left and the hit points are
 * below the maximum. Another die is left out.
 */
export function validDice(rest: ShortRest, dice: readonly SpentDie[]): SpentDie[] {
  const kept: SpentDie[] = [];
  for (const d of dice) if (validRoll(d.roll, d.die) !== null && canSpendDie(rest, kept, d.die)) kept.push(d);
  return kept;
}

/** The sum of the slot levels of the picks of Arcane Recovery. */
export const slotLevelSum = (picks: ReadonlyMap<number, number>) => [...picks].reduce((sum, [level, n]) => sum + level * n, 0);

/** True when Arcane Recovery can give back one more slot of a level: a spent slot of that level is not picked yet, and the sum stays at the limit or below. */
export function canPickSlot(recovery: ArcaneRecovery, picks: ReadonlyMap<number, number>, level: number): boolean {
  const slot = recovery.slots.find((s) => s.level === level);
  return slot !== undefined && (picks.get(level) ?? 0) < slot.spent && slotLevelSum(picks) + level <= recovery.limit;
}

/**
 * The picks of Arcane Recovery that the rest can give back, as slot level to
 * the number of slots: only spent slots of the levels that it can give
 * back, while the sum stays at the limit or below. Another pick is left out.
 */
export function validSlotPicks(recovery: ArcaneRecovery | null, picks: ReadonlyMap<number, number>): Map<number, number> {
  const kept = new Map<number, number>();
  if (recovery === null) return kept;
  for (const [level, n] of [...picks].sort(([a], [b]) => a - b)) {
    for (let i = 0; i < n && canPickSlot(recovery, kept, level); i++) kept.set(level, (kept.get(level) ?? 0) + 1);
  }
  return kept;
}

/** A count that changes, with its sign: "+2", "−1" with the minus sign U+2212. */
export const signed = (n: number) => (n < 0 ? `−${-n}` : `+${n}`);

/** A value that changes, with an arrow: "20 → 24". */
export const arrow = (from: number, to: number) => `${from} → ${to}`;

/** A row of the list "This rest will change": a key that no other row of the list has, its name, and its change, or null for "No change". */
export interface RestRow {
  key: string;
  label: string;
  change: string | null;
}

/** True when no row of the list changes a value. */
export const nothingChanges = (rows: readonly RestRow[]) => rows.every((row) => row.change === null);

/** The row of a use that comes back: its key holds the id, so two features with the same name have two keys. An item can give back 0: no change. */
const featureUseRow = (use: RestUse): RestRow => ({ key: `use ${use.id}`, label: use.name, change: use.back > 0 ? signed(use.back) : null });

/** The name of the slots of a level in the list: "1st-level slots". */
export const slotsName = (level: number) => `${ordinal(level)}-level slots`;

/**
 * The rows of the list "This rest will change" of a Short rest. The set of
 * rows comes from the rest alone, so it does not change while the user
 * spends dice and picks slots: hit points and one row for each die size
 * with a die left, when the dice can heal; the Pact Magic slots when one is
 * spent; each spent resource count with a short rest rule, and each spent
 * use of the groups `short-rest` and `rest` and of the items, by name; and
 * with Arcane Recovery, one row for each slot level it can give back and
 * one for its use.
 */
export function shortRestRows(rest: ShortRest, action: Pick<Extract<RestAction, { kind: "short" }>, "dice" | "arcaneRecovery">): RestRow[] {
  const dice = validDice(rest, action.dice);
  const rows: RestRow[] = [];
  if (canHeal(rest)) {
    const after = hitPointsAfter(rest, dice);
    rows.push({ key: "hit points", label: "Hit points", change: dice.length > 0 ? `${arrow(rest.current, after)} / ${rest.max}` : null });
    for (const { die, left } of rest.dice) {
      if (left <= 0) continue;
      const n = dice.filter((d) => d.die === die).length;
      rows.push(hitDiceRow(die, n > 0 ? signed(-n) : null));
    }
  }
  if (rest.pactSpent > 0) rows.push(pactRow(rest.pactSpent));
  for (const use of rest.uses) rows.push(featureUseRow(use));
  const recovery = rest.arcaneRecovery;
  if (recovery) {
    const picks = validSlotPicks(recovery, action.arcaneRecovery);
    for (const { level } of recovery.slots) {
      const n = picks.get(level) ?? 0;
      rows.push(slotsRow(level, n > 0 ? signed(n) : null));
    }
    rows.push({ key: "arcane recovery", label: ARCANE_RECOVERY, change: picks.size > 0 ? signed(-1) : null });
  }
  return rows;
}

const hitDiceRow = (die: number, change: string | null): RestRow => ({ key: `hit dice ${die}`, label: `Hit dice (${dieName(die)})`, change });
const slotsRow = (level: number, change: string | null): RestRow => ({ key: `slots ${level}`, label: slotsName(level), change });
const pactRow = (spent: number): RestRow => ({ key: "pact slots", label: "Pact Magic slots", change: signed(spent) });

/**
 * True when the picks of a Short rest dialog can change whether the rest
 * changes nothing: with no picks it changes nothing, and the dice can heal or
 * Arcane Recovery has a slot to give back. The dialog then keeps the space of
 * the line "Nothing will change." while the user picks.
 */
export const shortRestPicks = (rest: ShortRest) =>
  nothingChanges(shortRestRows(rest, { dice: [], arcaneRecovery: new Map() })) && (canHeal(rest) || (rest.arcaneRecovery?.slots.length ?? 0) > 0);

// Long rest and Dawn.

/** The hit dice of one size that a Long rest gives back. */
export interface DiceBack {
  die: number;
  back: number;
}

/**
 * The spent hit dice that a Long rest gives back: up to half the total number
 * of hit dice, rounded down, and at least 1. The largest die comes back first.
 * Only the sizes with a die back are in the list.
 */
export function hitDiceBack(dice: readonly HitDie[]): DiceBack[] {
  let n = Math.max(1, Math.floor(dice.reduce((sum, d) => sum + d.total, 0) / 2));
  const back: DiceBack[] = [];
  for (const { die, total, left } of [...dice].sort((a, b) => b.die - a.die)) {
    const k = Math.min(n, total - left);
    if (k <= 0) continue;
    back.push({ die, back: k });
    n -= k;
  }
  return back;
}

/** What a Long rest can change, read from the sheet when the dialog opens. */
export interface LongRest {
  /** The hit points before the rest, as the sheet shows them. */
  current: number;
  /** The hit point maximum of the engine, before exhaustion. */
  baseMax: number;
  temp: number;
  /** The spent slots of each level that are not pact slots, the lowest level first. Only levels with a spent slot. */
  slots: { level: number; spent: number }[];
  /** The spent Pact Magic slots; 0 without Pact Magic. */
  pactSpent: number;
  /** The spent counts of the resources with a long rest rule (or a short rest rule only), then the spent uses of the groups `short-rest`, `rest` and `long-rest`, by feature id, then the item uses. */
  uses: RestUse[];
  /** The spent hit dice that come back, the largest die first. */
  dice: DiceBack[];
  /** True when a death save count is above 0. */
  deathSaves: boolean;
  /** True with a concentration mark. */
  concentration: boolean;
  /** The exhaustion level: "Ate and drank" shows when it is above 0. */
  exhaustion: number;
  /** Each use of the group `day` and each resource count and item count that comes back at dawn, spent or not: "Dawn came during the rest" shows when there is one. */
  dawn: RestUse[];
}

type LongRestSheet = Pick<
  Sheet,
  | "currentHitPoints"
  | "maxHitPoints"
  | "baseMaxHitPoints"
  | "tempHitPoints"
  | "spellcasting"
  | "features"
  | "classes"
  | "resources"
  | "items"
  | "hitDice"
  | "deathSaves"
  | "concentration"
  | "exhaustion"
>;

/** What a Long rest can change for a sheet. */
export function longRest(sheet: LongRestSheet): LongRest {
  return {
    current: sheet.currentHitPoints ?? sheet.maxHitPoints,
    baseMax: sheet.baseMaxHitPoints,
    temp: sheet.tempHitPoints,
    slots: (sheet.spellcasting?.slots ?? []).filter(({ spent }) => spent > 0).map(({ level, spent }) => ({ level, spent })),
    pactSpent: sheet.spellcasting?.pact?.spent ?? 0,
    uses: restUses(sheet, longRestGroup, "long"),
    dice: hitDiceBack(sheet.hitDice),
    deathSaves: sheet.deathSaves.successes > 0 || sheet.deathSaves.failures > 0,
    concentration: sheet.concentration !== null,
    exhaustion: sheet.exhaustion,
    dawn: dawnUses(sheet),
  };
}

/** Each resource count with a dawn rule, each use of the group `day` and each item count with the recharge dawn of a sheet, spent or not: the Dawn list. */
export const dawnUses = (sheet: UsesSheet) => restUses(sheet, dawnGroup, "dawn", true);

/** The fields of the Dawn list at the open: each starts at what comes back (RestUse.back), so all uses of a plain use come back. */
export const dawnStart = (uses: readonly RestUse[]): Map<string, number> => new Map(uses.map((u) => [u.id, u.back]));

/** The numbers of the Dawn list, as the id of a use to its field: null for an empty field. */
export type DawnFields = ReadonlyMap<string, number | null>;

/** The fields of the Dawn list as the picks of a rest: an empty field gives back 0. */
export const dawnBack = (fields: DawnFields): Map<string, number> => new Map([...fields].map(([key, n]) => [key, n ?? 0]));

/** True when the Dawn dialog with these numbers changes nothing: no use comes back. */
export const dawnChangesNothing = (uses: readonly RestUse[], back: DawnBack) => validBack(uses, back).size === 0;

/**
 * True when the numbers of the Dawn dialog can change whether it changes
 * nothing: a row has a field. The dialog then keeps the space of the line
 * "Nothing will change." while the user picks.
 */
export const dawnReserve = (uses: readonly RestUse[]) => uses.some((u) => dawnStop(u) > 0);

/**
 * The numbers of the Dawn list that the rest can give back, as the id of a
 * use to a number from 1 to the stop of its field (dawnStop). A field
 * above it stops at it; an empty field, a number of 0 or less, or an id of no
 * use is left out.
 */
export function validBack(uses: readonly RestUse[], back: DawnBack): Map<string, number> {
  const kept = new Map<string, number>();
  for (const use of uses) {
    const n = Math.min(dawnStop(use), Math.trunc(back.get(use.id) ?? 0));
    if (n > 0) kept.set(use.id, n);
  }
  return kept;
}

/** The exhaustion level after a Long rest: "Ate and drank" takes 1 off a level above 0. */
export const exhaustionAfter = (rest: Pick<LongRest, "exhaustion">, ate: boolean) => (ate && rest.exhaustion > 0 ? rest.exhaustion - 1 : rest.exhaustion);

/** The hit point maximum after a Long rest: the maximum of the exhaustion level after the rest. The hit points go to it. */
export const maxAfter = (rest: Pick<LongRest, "baseMax" | "exhaustion">, ate: boolean) => shownMaxHitPoints(rest.baseMax, exhaustionAfter(rest, ate));

/**
 * The rows of the list "This rest will change" of a Long rest, in the order
 * of the spec. The set of rows comes from the rest alone. The row "Hit
 * points" goes to the maximum after the rest, from the exhaustion level
 * after it; it shows when one of the two states of "Ate and drank" heals,
 * and says "No change" in the other. With "Ate and drank" (exhaustion above
 * 0), the row "Exhaustion" shows; it says "No change" when the checkbox is
 * off. The Dawn list has its own fields, so it has no rows here.
 */
export function longRestRows(rest: LongRest, action: Pick<Extract<RestAction, { kind: "long" }>, "ate">): RestRow[] {
  const rows: RestRow[] = [];
  // "Ate and drank" can only raise the maximum, so the row shows when the rest with it on heals.
  const after = maxAfter(rest, action.ate);
  if (rest.current < maxAfter(rest, true))
    rows.push({ key: "hit points", label: "Hit points", change: rest.current < after ? `${arrow(rest.current, after)} / ${after}` : null });
  if (rest.temp > 0) rows.push({ key: "temp hit points", label: "Temporary hit points", change: arrow(rest.temp, 0) });
  for (const { level, spent } of rest.slots) rows.push(slotsRow(level, signed(spent)));
  if (rest.pactSpent > 0) rows.push(pactRow(rest.pactSpent));
  for (const use of rest.uses) rows.push(featureUseRow(use));
  for (const { die, back } of rest.dice) rows.push(hitDiceRow(die, signed(back)));
  if (rest.deathSaves) rows.push({ key: "death saves", label: "Death saves", change: "cleared" });
  if (rest.concentration) rows.push({ key: "concentration", label: "Concentration", change: "cleared" });
  if (rest.exhaustion > 0)
    rows.push({ key: "exhaustion", label: "Exhaustion", change: action.ate ? arrow(rest.exhaustion, exhaustionAfter(rest, true)) : null });
  return rows;
}

/** True when a Long rest with these picks changes nothing: no row changes, and no Dawn use comes back. */
export const longRestChangesNothing = (rest: LongRest, action: Omit<Extract<RestAction, { kind: "long" }>, "kind">) =>
  nothingChanges(longRestRows(rest, action)) && (!action.dawn || validBack(rest.dawn, action.back).size === 0);

/** True when the Long rest dialog has a checkbox: "Ate and drank" or "Dawn came during the rest". */
export const longRestPicks = (rest: LongRest) => rest.exhaustion > 0 || rest.dawn.length > 0;

/**
 * True when the picks of a Long rest dialog can change whether the rest
 * changes nothing: with both checkboxes off it changes nothing, and with
 * them on, and the highest numbers in the Dawn list, it changes something.
 * The dialog then keeps the space of the line "Nothing will change." while
 * the user picks.
 */
export const longRestReserve = (rest: LongRest) =>
  longRestChangesNothing(rest, { ate: false, dawn: false, back: new Map() }) &&
  !longRestChangesNothing(rest, { ate: true, dawn: true, back: new Map(rest.dawn.map((use) => [use.id, dawnStop(use)])) });

/** The status text after a rest. */
export const restStatus = (kind: RestKind) => `${REST_NAMES[kind]} finished.`;
