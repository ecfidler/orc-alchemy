// The resources of the class form and the subclass form as the form stores them (homebrew-forms.md, "The resource
// card"; features-and-traits.md, "A resource in a pack"; ORC-477). A resource is a map of the vector
// :orc-alchemy.content/resources of the item, in the Transit-JSON form of the store, and pack-resources.ts reads it.
// The functions here make a new resource and its key, fill the second unit name, move the first row of each table
// with the level, read and write the amount for the amount fields, remove a resource with the costs that name it,
// and give the one line of a resource of the class in a subclass form.

import { isStoredMap, nameToKey, tag, untag } from "@orc-alchemy/engine/2014/stored";
import { maps } from "../../engine/content.ts";
import type { StoredMap, StoredValue } from "../../engine/engine-2014.ts";
import { DAWN } from "../../engine/sheet-features.ts";
import { ABILITY_NAMES, abilityOfKey } from "../../engine/sheet-text.ts";
import { type LevelStep, type ResourceAmount, type Rest, type RestRule, UNLIMITED } from "../../resources/amount.ts";
import { RESOURCES_KEY } from "../../resources/pack-keys.ts";
import { type PackResourceRecord, readAmount, readPackResources } from "../../resources/pack-resources.ts";
import { withResourceRefs, writeAmount } from "../../resources/pack-writer.ts";
import { DEFAULT_RESOURCE_UNIT } from "../../resources/resources.ts";
import type { AmountActions, AmountView } from "./amount-fields.tsx";
import type { ItemRecord } from "./fields.tsx";
import { engineAmount, type TableValue } from "./uses-amount.ts";

type Rec = StoredMap;

/** The resources that the item stores. */
export const storedResources = (record: ItemRecord): Rec[] => maps(record[RESOURCES_KEY]);

/** The rests of the Recharges toggle and of a rest rule. A resource has no Turn. */
export const RESOURCE_RESTS: [Rest, string][] = [
  ["short", "Short rest"],
  ["long", "Long rest"],
  ["dawn", DAWN],
];

/** The name of each rest, from RESOURCE_RESTS. */
const REST_NAMES = Object.fromEntries(RESOURCE_RESTS) as Record<Rest, string>;

/** The name of the plural of a unit name, such as "ki points" for "ki point" and "dice" for "die". */
export function plural(one: string): string {
  const text = one.trimEnd();
  if (text === "") return "";
  if (/(^|\s)die$/i.test(text)) return `${text.slice(0, -3)}dice`;
  if (/[^aeiou]y$/i.test(text)) return `${text.slice(0, -1)}ies`;
  if (/(s|x|z|ch|sh)$/i.test(text)) return `${text}es`;
  return `${text}s`;
}

/**
 * The resource with the name of one unit. The name of more than one fills itself from it while the user has not
 * changed it: while it is empty or is the plural of the name before. No unit name removes :unit.
 */
export function withUnitOne(resource: Rec, one: string): Rec {
  const { one: before, many } = unitNames(resource);
  return withUnit(resource, one, many === "" || many === plural(before) ? plural(one) : many);
}

/** The two unit names of a stored resource, "" for a name that it does not have. */
export function unitNames(resource: Rec): { one: string; many: string } {
  const stored = resource[tag("unit")];
  const unit = isStoredMap(stored) ? stored : {};
  return { one: String(unit[tag("one")] ?? ""), many: String(unit[tag("many")] ?? "") };
}

/** The resource with the two unit names. Two empty names remove :unit. */
export function withUnit(resource: Rec, one: string, many: string): Rec {
  const { [tag("unit")]: _unit, ...rest } = resource;
  return one === "" && many === "" ? rest : { ...rest, [tag("unit")]: { [tag("one")]: one, [tag("many")]: many } };
}

/** The key of a resource from its name: the key of the name, with a number when another resource of the class has it. */
export function resourceKey(name: string, taken: readonly string[]): string {
  const base = nameToKey(name.trim()).replace(/^-+|-+$/g, "") || "resource";
  if (!taken.includes(base)) return base;
  let n = 2;
  while (taken.includes(`${base}-${n}`)) n++;
  return `${base}-${n}`;
}

/**
 * The keys of the resources of the class `classKey` in the loaded packs (homebrew-forms.md, "The resource card"): of
 * the class item and of each subclass, without those of the item of the form, the class item for `subclass` undefined
 * or else that subclass. The key of a new resource must not be one of them.
 */
export const packResourceKeys = (homebrew: unknown, classKey: string, subclass: string | undefined): string[] =>
  readPackResources(homebrew)
    .filter((r) => r.class === classKey && r.subclass !== subclass)
    .map((r) => r.key);

/** A new resource: 1 use from the level, which a long rest gives back. */
export function newResource(key: string, level: number): Rec {
  return {
    [tag("key")]: tag(key),
    [tag("name")]: "",
    [tag("level")]: level,
    [tag("amount")]: writeAmount({ kind: "number", value: 1 }),
    [tag("rest")]: [{ [tag("rest")]: tag("long"), [tag("amount")]: tag("all") }],
  };
}

/** The steps from the level: the first step starts at the level, and a later step at the level or lower goes. */
function stepsFrom(steps: StoredValue, level: number): StoredValue {
  if (!Array.isArray(steps) || steps.length === 0) return steps;
  const [first, ...more] = steps as Rec[];
  return [{ ...first, [tag("from")]: level }, ...more.filter((step) => !(typeof step[tag("from")] === "number" && (step[tag("from")] as number) <= level))];
}

/** The resource at a new level. The first row of each table (the amount, the die, each fact) has the level of the resource. */
export function withResourceLevel(resource: Rec, level: number): Rec {
  const next: Rec = { ...resource, [tag("level")]: level };
  const amount = resource[tag("amount")];
  if (isStoredMap(amount) && amount[tag("steps")] !== undefined) next[tag("amount")] = { ...amount, [tag("steps")]: stepsFrom(amount[tag("steps")], level) };
  if (resource[tag("die")] !== undefined) next[tag("die")] = stepsFrom(resource[tag("die")], level);
  if (Array.isArray(resource[tag("facts")]))
    next[tag("facts")] = maps(resource[tag("facts")]).map((fact) => ({ ...fact, [tag("steps")]: stepsFrom(fact[tag("steps")], level) }));
  return next;
}

/** The level of a stored resource, 1 when it has none. */
export const resourceLevel = (resource: Rec): number => (typeof resource[tag("level")] === "number" ? (resource[tag("level")] as number) : 1);

/** The amount of a stored resource, or 1 use when it has no valid amount. */
const amountOfResource = (resource: Rec): ResourceAmount => readAmount(resource[tag("amount")]) ?? { kind: "number", value: 1 };

/** The amount of a stored resource as the amount fields show it. */
export function resourceView(resource: Rec): AmountView {
  const amount = amountOfResource(resource);
  const view: AmountView = { kind: "fixed", fixed: undefined, base: undefined, times: undefined, plus: undefined, min: undefined, steps: [] };
  switch (amount.kind) {
    case "number":
      return { ...view, fixed: amount.value };
    case "table":
      return { ...view, kind: "level", steps: amount.steps };
    case "ability":
      return { ...view, kind: "scaled", base: amount.ability, plus: amount.plus, min: amount.min };
    case "level":
    case "proficiency":
      return { ...view, kind: "scaled", base: amount.kind === "level" ? "level" : "prof", times: amount.times, plus: amount.plus, min: amount.min };
  }
}

/** The plus and the minimum of an amount, without the defaults. */
function adjustOf(amount: ResourceAmount, change: { plus?: number; min?: number } = {}): { plus?: number; min?: number } {
  const old = amount.kind === "table" ? {} : { plus: amount.plus, min: amount.min };
  const { plus, min } = { ...old, ...change };
  return { ...(plus === undefined || plus === 0 ? {} : { plus }), ...(min === undefined ? {} : { min }) };
}

/** The changes of the amount fields of a resource: each one gives the new amount map to `put`. A resource has no None. */
export function resourceActions(resource: Rec, put: (amount: Rec) => void): AmountActions {
  const amount = amountOfResource(resource);
  const write = (next: ResourceAmount) => put(writeAmount(next));
  const fixedNow = amount.kind === "number" ? amount.value : amount.kind === "table" ? engineAmount(amount.steps) : 1;
  return {
    kind: (kind) => {
      if (kind === "fixed") write({ kind: "number", value: fixedNow });
      else if (kind === "scaled") write({ kind: "proficiency" });
      else if (kind === "level") write({ kind: "table", steps: [{ from: resourceLevel(resource), value: fixedNow }] });
    },
    fixed: (value) => write({ kind: "number", value }),
    base: (base) => {
      const adjust = adjustOf(amount);
      const ability = abilityOfKey(base);
      if (base === "prof" || base === "level") write({ kind: base === "prof" ? "proficiency" : "level", ...adjust });
      else if (ability) write({ kind: "ability", ability, ...adjust, ...(amount.kind === "ability" ? {} : { min: 1 }) });
    },
    number: (key, value) => {
      if (amount.kind === "table" || amount.kind === "number") return;
      if (key === "times") {
        if (amount.kind === "level" || amount.kind === "proficiency")
          write({ kind: amount.kind, ...(value === undefined || value === 1 ? {} : { times: value }), ...adjustOf(amount) });
        return;
      }
      const { plus: _p, min: _m, ...base } = amount;
      write({ ...base, ...adjustOf(amount, { [key]: value }) } as ResourceAmount);
    },
    steps: (steps: LevelStep<TableValue>[]) => write({ kind: "table", steps }),
  };
}

/** The rest rules of a stored resource: the first is the rest of the Recharges toggle, the others are parts. */
export const restRules = (resource: Rec): Rec[] => maps(resource[tag("rest")]);

/** The rest of the first rule, or null when the resource does not recharge. */
export function firstRest(resource: Rec): Rest | null {
  const rest = untag(restRules(resource)[0]?.[tag("rest")]);
  return RESOURCE_RESTS.some(([r]) => r === rest) ? (rest as Rest) : null;
}

/**
 * The resource with the rest of its first rule. The first rule gives back all and has no start level
 * (features-and-traits.md: "It is the first rest rule, and it gives back all"). The other keys of the rule stay.
 */
export function withFirstRest(resource: Rec, rest: Rest): Rec {
  const [first, ...more] = restRules(resource);
  const { [tag("from")]: _from, ...kept } = first ?? {};
  return { ...resource, [tag("rest")]: [{ ...kept, [tag("rest")]: tag(rest), [tag("amount")]: tag("all") }, ...more] };
}

/** The record without the resource at the index, and without each cost of its features and selections that names it. */
export function withoutResource(record: ItemRecord, index: number): ItemRecord {
  const resources = storedResources(record);
  const key = untag(resources[index]?.[tag("key")]);
  return withResourceRefs({ ...record, [RESOURCES_KEY]: resources.filter((_, i) => i !== index) }, key, () => undefined);
}

/**
 * "2 (3 at level 6, Unlimited at level 20)": the first value of the steps, then each later one with its level. `later`
 * gives the words of a later value, for a text with the unit once: "1 use (2 at level 17)".
 */
export function stepsText<T>(steps: readonly LevelStep<T>[], text: (value: T) => string, later: (value: T) => string = text): string {
  const [first, ...more] = steps;
  if (!first) return "";
  const rest = more.map((step) => `${later(step.value)} at level ${step.from}`);
  return `${text(first.value)}${rest.length > 0 ? ` (${rest.join(", ")})` : ""}`;
}

/** The text of a rest rule: "Short rest", "Long rest: +1 from level 10", as the tags of the sheet (ORC-573). */
const ruleText = (rule: RestRule, level: number) =>
  `${REST_NAMES[rule.rest]}${rule.amount === "all" ? "" : `: +${rule.amount}`}${rule.from !== undefined && rule.from > level ? ` from level ${rule.from}` : ""}`;

/**
 * The one line of a resource of the class in a subclass form, such as "Ki points equal to the monk level · Short
 * rest": the amount, the die, and the rest rules. className is the name of the class.
 */
export const resourceSummary = (record: PackResourceRecord, className: string): string => summaryParts(record, className, false).join(" · ");

/**
 * The parts of a resource in a sentence (ORC-480), such as "4 superiority dice (5 at level 7, 6 at level 15)", "d8",
 * "short rest": as resourceSummary, with the unit once in a table and each part in lower case, for "A resource: …"
 * and "Suggested: a resource, …".
 */
export const resourceSentenceParts = (record: PackResourceRecord, className: string): string[] =>
  summaryParts(record, className, true).map((part) => `${part.charAt(0).toLowerCase()}${part.slice(1)}`);

function summaryParts(record: PackResourceRecord, className: string, unitOnce: boolean): string[] {
  const unit = record.unit ?? DEFAULT_RESOURCE_UNIT;
  const { amount } = record;
  const count = (n: number) => `${n} ${n === 1 ? unit.one : unit.many}`;
  let text: string;
  if (amount.kind === "number") text = count(amount.value);
  else if (amount.kind === "table") {
    const value = (v: TableValue) => (v === UNLIMITED ? "Unlimited" : count(v));
    text = unitOnce ? stepsText(amount.steps, value, (v) => (v === UNLIMITED ? "unlimited" : String(v))) : stepsText(amount.steps, value);
  } else {
    const times = amount.kind !== "ability" && (amount.times ?? 1) !== 1 ? ` × ${amount.times}` : "";
    const base =
      amount.kind === "ability"
        ? `the ${ABILITY_NAMES[amount.ability]} modifier`
        : amount.kind === "level"
          ? `the ${className.toLowerCase()} level${times}`
          : `the proficiency bonus${times}`;
    const plus = amount.plus ? (amount.plus > 0 ? ` + ${amount.plus}` : ` − ${-amount.plus}`) : "";
    text = `${unit.many.charAt(0).toUpperCase()}${unit.many.slice(1)} equal to ${base}${plus}`;
  }
  const parts = [text];
  if (record.die) parts.push(stepsText(record.die, (v) => `d${v}`));
  const rules = record.rest.map((rule) => ruleText(rule, record.level));
  if (rules.length > 0) parts.push((unitOnce ? rules.map((rule) => rule.toLowerCase()) : rules).join(", "));
  return parts;
}
