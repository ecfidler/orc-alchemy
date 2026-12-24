// The uses of the items at the rests (ORC-563, docs/design/inventory.md "Rests and Dawn"). A Short rest, a Long rest and
// Dawn give back the count of an item, and the own uses of its options, by the recharge and by what comes back. The
// rests (engine/rest.ts) put these counts in their lists after the plain uses; rest-apply.ts writes them.
import type { RestKind, RestUse } from "../engine/rest.ts";
import type { Sheet } from "../engine/sheet.ts";
import { amountBack } from "../resources/resource-rest.ts";
import type { ItemUses, Recharge } from "./facts.ts";
import { type ItemCount, spentOf } from "./item-uses.ts";

/** The recharges that each rest gives back. Other (a text of the user), each turn and none come back at no rest. */
const RECHARGES: Record<RestKind, ReadonlySet<Recharge | undefined>> = {
  short: new Set(["short-rest"]),
  long: new Set(["short-rest", "long-rest"]),
  dawn: new Set(["dawn"]),
};

/** One term of a roll: dice ("1d6", "d6") or a number. */
const TERM = /^(?:(\d{1,4})?d(\d{1,4})|(\d{1,4}))$/i;

/**
 * The highest result of a roll that the user types: 10 for "1d6 + 4", and never below 0. A roll is dice and numbers
 * with "+" and "−" between them. A text that is not a roll gives null.
 */
export function highestRoll(text: string): number | null {
  // The split keeps the signs: term, sign, term.
  const parts = text.trim().split(/\s*([+\-−–])\s*/);
  let sum = 0;
  for (let i = 0; i < parts.length; i += 2) {
    const term = TERM.exec(parts[i] ?? "");
    if (term === null) return null;
    const dice = Number(term[1] ?? 1);
    const plus = i === 0 || parts[i - 1] === "+";
    // Dice after a minus sign take the least off: 1 for each die.
    if (term[2] !== undefined) sum += plus ? dice * Number(term[2]) : -dice;
    else sum += plus ? Number(term[3]) : -Number(term[3]);
  }
  return Math.max(0, sum);
}

/**
 * What a recharge gives back of the spent uses. All or a number: as a rest rule of a resource (amountBack), and the field
 * of the Dawn list stops at it. A roll: its highest result, and never more than the spent count, at which the field
 * stops. A roll that the app cannot read gives the spent count.
 */
function usesBack(recover: ItemUses["recover"] = "all", spent: number): Pick<RestUse, "back" | "stop" | "roll"> {
  if (typeof recover === "number") return { back: amountBack(Math.trunc(recover), spent) };
  if (recover === "all") return { back: amountBack("all", spent) };
  return { back: Math.min(spent, highestRoll(recover) ?? spent), stop: spent, roll: recover };
}

/**
 * The counts of the items that a rest gives back, in the order of the item rows of the sheet: the count of an item with
 * its name, then each option with its own uses, "Staff of the Magi: Spell Absorption". An option reads its own recharge
 * only, as the tag of its count does. Two options with the same name have one id, thus one row. Without `all`, only the
 * counts with a spent use.
 */
export function itemRestUses(sheet: Pick<Sheet, "items">, rest: RestKind, all = false): RestUse[] {
  const uses = new Map<string, RestUse>();
  const add = (name: string, count: ItemCount | undefined) => {
    if (!count || !RECHARGES[rest].has(count.recharge) || uses.has(count.id)) return;
    const spent = spentOf(count);
    if (all || spent > 0) uses.set(count.id, { id: count.id, name, spent, ...usesBack(count.recover, spent) });
  };
  for (const item of sheet.items ?? []) {
    add(item.name, item.count);
    for (const option of item.options ?? []) add(`${item.name}: ${option.name}`, option.count);
  }
  return [...uses.values()];
}
