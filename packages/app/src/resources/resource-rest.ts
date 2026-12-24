// The rest rules of the resources (features-and-traits.md, "Rests"; ORC-471). A rest gives back the count of a
// resource by the rest rules in effect at the class level (CharacterResource.rest). The rests (engine/rest.ts) put
// these counts in their lists with the plain uses; rest-apply.ts writes them.
import type { RestUse } from "../engine/rest.ts";
import type { Sheet } from "../engine/sheet.ts";
import type { Rest, RestRule } from "./amount.ts";
import { resourceEntries } from "./sheet-resources.ts";

/**
 * The rules of a resource that a rest applies: the rules of that rest. At a long rest, a resource with no long rest
 * rule gets its short rest rules.
 */
export function rulesAt(rules: readonly RestRule[], rest: Rest): RestRule[] {
  const own = rules.filter((rule) => rule.rest === rest);
  return rest === "long" && own.length === 0 ? rules.filter((rule) => rule.rest === "short") : own;
}

/** What an amount gives back: all the spent units, or its number, and never more than the spent count. The uses of an item have the same rule. */
export const amountBack = (amount: RestRule["amount"], spent: number) => Math.max(0, amount === "all" ? spent : Math.min(spent, amount));

/** The units that a rule gives back. */
export const ruleBack = (rule: RestRule, spent: number) => amountBack(rule.amount, spent);

/**
 * The counts of the resources that a rest gives back, one for each count in the order of the section Resources
 * (sheet-resources.ts resourceEntries), with the name of its entry. A shared count is one use: each of its
 * resources adds its rules, and the rule that gives back the most applies. A count with no rule for the rest is not
 * in the list. Without `all`, only the counts with a spent unit.
 */
export function resourceRestUses(sheet: Pick<Sheet, "classes" | "features" | "resources">, rest: Rest, all = false): RestUse[] {
  const resources = sheet.resources?.resources ?? [];
  return resourceEntries(sheet).flatMap(({ resource, count, spent }) => {
    const rules = resources.filter((r) => r.count.id === count.id).flatMap((r) => rulesAt(r.rest, rest));
    if (rules.length === 0 || (!all && spent <= 0)) return [];
    return [{ id: count.id, name: resource.name, spent, back: Math.max(...rules.map((rule) => ruleBack(rule, spent))) }];
  });
}
