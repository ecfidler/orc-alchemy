// Applies a rest to the strict entity (ORC-318, ORC-319): it reads what the
// rest can change (rest.ts), keeps only the picks that the rules allow, and
// writes all the changes together with play.ts, spent.ts and spells.ts, for
// one sheet change. A rest reads the features, the resources and the items of
// the sheet: a use comes back by the unit of its feature, the count of a
// resource by its rest rules (ORC-471), the count of an item by its recharge
// (ORC-563), and the count of an id that the sheet does not have now, such as
// a removed item, does not change (ORC-467).
import { sheetSpentFeatures } from "../resources/sheet-resources.ts";
import { maxHalved } from "./conditions.ts";
import type { Engine, StrictEntity } from "./engine.ts";
import { applyHitPoints } from "./hit-points-apply.ts";
import { hitDiceSpent, setConcentration, setCurrentHitPoints, setDeathSaves, setExhaustion, setHitDiceSpent, setTempHitPoints } from "./play.ts";
import {
  type DawnBack,
  dawnUses,
  diceHealing,
  exhaustionAfter,
  type LongRest,
  longRest,
  maxAfter,
  type RestAction,
  type RestUse,
  restStatus,
  type ShortRest,
  shortRest,
  validBack,
  validDice,
  validSlotPicks,
} from "./rest.ts";
import type { Sheet } from "./sheet.ts";
import { setSpentSlots } from "./spells.ts";
import { setSpentCounts, spentToWrite } from "./spent.ts";

type RestSheet = Parameters<typeof shortRest>[0] & Parameters<typeof longRest>[0];

/**
 * The spent counts by id before the rest (spent.ts spentToWrite, with the features and the resource counts of the
 * sheet: sheet-resources.ts sheetSpentFeatures), and `uses`: a copy that the caller can change, with each use of
 * `back` (rest.ts) less the units that the rest gives back. A count of an id that the sheet does not have now stays.
 */
function usesAfter(entity: StrictEntity, sheet: Pick<Sheet, "features" | "resources">, back: readonly RestUse[]) {
  const before: ReadonlyMap<string, number> = spentToWrite(entity, sheetSpentFeatures(sheet));
  const uses = new Map(before);
  for (const { id, spent, back: n } of back) uses.set(id, spent - n);
  return { before, uses };
}

/**
 * `next` with the spent counts `uses`. When the rest changes no count of `before`, the record stays as it is: a
 * record saved before ORC-467 keeps its old key, because a rest that changes nothing writes nothing.
 */
function withUses(e: Engine, next: StrictEntity, before: ReadonlyMap<string, number>, uses: ReadonlyMap<string, number>) {
  const after = [...uses].filter(([, n]) => n > 0);
  const same = after.length === before.size && after.every(([id, n]) => before.get(id) === n);
  return same ? next : setSpentCounts(e, next, uses);
}

/** The slot layout of the sheet, and the entity with the Pact Magic slots back when some are spent. */
function restorePact(e: Engine, entity: StrictEntity, sheet: RestSheet, pactSpent: number) {
  const layout = sheet.spellcasting ?? { slots: [], pact: null };
  return { layout, next: pactSpent > 0 ? setSpentSlots(e, entity, layout, "pact", 0) : entity };
}

/**
 * Takes the Dawn uses that come back off the spent counts, after the other changes of the rest. A use with no number
 * keeps its count.
 */
function giveBackDawn(uses: Map<string, number>, dawn: readonly RestUse[], back: DawnBack): Map<string, number> {
  const kept = validBack(dawn, back);
  for (const { id, spent } of dawn) {
    const n = kept.get(id) ?? 0;
    if (n > 0) uses.set(id, Math.max(0, Math.min(spent, uses.get(id) ?? 0) - n));
  }
  return uses;
}

/**
 * The entity after a Short rest, and the status text.
 *
 * - Each spent die becomes spent, and the dice heal by the Heal rule: the
 *   hit points stop at the maximum, and the death save counts clear.
 * - The Pact Magic slots come back.
 * - The spent uses of the features with the unit `short-rest` or `rest`
 *   come back, the resource counts by their short rest rules, and the item
 *   counts with a short rest recharge.
 * - With picks of Arcane Recovery, the picked slots come back and its use
 *   is spent.
 *
 * A pick that the rules do not allow is left out.
 */
function applyShortRest(e: Engine, entity: StrictEntity, sheet: RestSheet, rest: ShortRest, action: Extract<RestAction, { kind: "short" }>) {
  let next = entity;
  const dice = validDice(rest, action.dice);
  if (dice.length > 0) {
    // A stored die that the character no longer has keeps its entry.
    const spent = new Map(hitDiceSpent(entity));
    for (const { die, total, left } of rest.dice) {
      const n = dice.filter((d) => d.die === die).length;
      if (n > 0) spent.set(die, total - left + n);
    }
    next = applyHitPoints(e, next, sheet.baseMaxHitPoints, { kind: "heal", amount: diceHealing(dice, rest.conModifier) }).entity;
    next = setHitDiceSpent(e, next, spent);
  }
  const pact = restorePact(e, next, sheet, rest.pactSpent);
  next = pact.next;
  const picks = validSlotPicks(rest.arcaneRecovery, action.arcaneRecovery);
  for (const [level, n] of picks) {
    const spent = rest.arcaneRecovery?.slots.find((s) => s.level === level)?.spent ?? 0;
    next = setSpentSlots(e, next, pact.layout, level, spent - n);
  }
  const { before, uses } = usesAfter(entity, sheet, rest.uses);
  const recovery = rest.arcaneRecovery;
  if (recovery && picks.size > 0) uses.set(recovery.id, (uses.get(recovery.id) ?? 0) + 1);
  return withUses(e, next, before, uses);
}

/**
 * The entity after a Long rest.
 *
 * - The hit points go to full (no value), the temporary hit points to 0,
 *   and the death save counts and the concentration mark clear. From
 *   exhaustion level 4 after the rest, the hit points go to the halved
 *   maximum, written as a number.
 * - All spell slots come back, the Pact Magic slots also.
 * - The spent uses of the features with the unit `short-rest`, `rest` or
 *   `long-rest` come back. Round, minute and hour uses stay. The resource
 *   counts come back by their long rest rules, or by their short rest rules
 *   when they have no long rest rule. The item counts with a short rest or a
 *   long rest recharge come back.
 * - The spent hit dice of hitDiceBack come back, the largest die first.
 * - With "Ate and drank", the exhaustion level goes down by 1.
 * - With "Dawn came during the rest", the numbers of the Dawn list come back.
 *
 * Inspiration and the conditions do not change.
 */
function applyLongRest(e: Engine, entity: StrictEntity, sheet: RestSheet, rest: LongRest, action: Extract<RestAction, { kind: "long" }>) {
  // The hit points go to the maximum after the rest: full (no value), or the halved maximum as a number from level 4.
  const after = exhaustionAfter(rest, action.ate);
  let next: StrictEntity = setCurrentHitPoints(e, entity, maxHalved(after) ? maxAfter(rest, action.ate) : null);
  next = setTempHitPoints(e, next, 0);
  next = setDeathSaves(e, next, { successes: 0, failures: 0 });
  next = setConcentration(e, next, null);
  const pact = restorePact(e, next, sheet, rest.pactSpent);
  next = pact.next;
  for (const { level } of rest.slots) next = setSpentSlots(e, next, pact.layout, level, 0);
  if (rest.dice.length > 0) {
    // A stored die that the character no longer has keeps its entry.
    const spent = new Map(hitDiceSpent(entity));
    for (const { die, back } of rest.dice) {
      const hitDie = sheet.hitDice.find((d) => d.die === die);
      if (hitDie) spent.set(die, hitDie.total - hitDie.left - back);
    }
    next = setHitDiceSpent(e, next, spent);
  }
  if (after !== rest.exhaustion) next = setExhaustion(e, next, after);
  const { before, uses } = usesAfter(entity, sheet, rest.uses);
  return withUses(e, next, before, action.dawn ? giveBackDawn(uses, rest.dawn, action.back) : uses);
}

/**
 * The entity after a rest, and the status text. The rules read
 * what the rest can change from the sheet that shows, as the dialog did,
 * and write all the changes together, so that the caller makes them one
 * sheet change.
 */
export function applyRest(e: Engine, entity: StrictEntity, sheet: Pick<Sheet, keyof RestSheet>, action: RestAction): { entity: StrictEntity; status: string } {
  switch (action.kind) {
    case "short":
      return { entity: applyShortRest(e, entity, sheet, shortRest(sheet), action), status: restStatus("short") };
    case "long":
      return { entity: applyLongRest(e, entity, sheet, longRest(sheet), action), status: restStatus("long") };
    case "dawn": {
      const { before, uses } = usesAfter(entity, sheet, []);
      return { entity: withUses(e, entity, before, giveBackDawn(uses, dawnUses(sheet), action.back)), status: restStatus("dawn") };
    }
  }
}
