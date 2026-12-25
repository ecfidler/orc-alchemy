// The Custom Origin slots of a 2014 race or subrace (ORC-139,
// docs/design/2014-engine.md § Custom Origin and editable built-in records).
//
// A slot is one value that the race or subrace gives and that the player can
// change: a positive ability increase, a language, or a skill, tool or weapon
// proficiency. Each slot is one optional selection. A pick in it gives the new
// value and records a swap in `originSwaps`, and the modifiers of the race's
// own value apply only while its slot has no swap. Thus the race record stays
// as it is, and removing the pick puts the race's value back.

import { samePath } from "../core/build.ts";
import type { Modifier, OptionModifier } from "../core/modifiers.ts";
import { type Option, option, type Prereq, type Selection, selection } from "../core/template.ts";
import type { OriginChoiceSpec2014, OriginMechanics2014, OriginOptionPool2014 } from "../format/srd51-schema.ts";
import { ABILITIES_2014, ABILITY_CAP_2014, type Ability2014, type Built2014, m2014, type OriginSlotKind2014, type OriginSwap2014 } from "./built.ts";
import { ABILITY_NAMES_2014 } from "./class-selections.ts";
import { type Content2014, findRecord2014, grantFor2014, recordsOf2014 } from "./content.ts";
import type { OriginContext2014 } from "./origin-choices.ts";
import {
  alreadyHeld2014,
  gated2014,
  isSwapTarget2014,
  languagePoolOptions2014,
  type ProficiencyPoolContext2014,
  skillPoolOptions2014,
  titleFromKey2014,
  toolPoolOptions2014,
  weaponPoolOptions2014,
} from "./pool-helpers.ts";

export const CUSTOM_ORIGIN_TAG_2014 = "custom-origin";

/** A record key has no ":", so the prefix keeps a tool among the options of a weapon slot apart from a weapon with the same key. */
const TOOL_PREFIX = "tool:";

/** True for the key of the selection of a slot, in a path of the entity. */
export const isOriginSlotKey2014 = (key: string) => key.startsWith(`${CUSTOM_ORIGIN_TAG_2014}-`);

/** The kind and the key of the value that an option gives in a slot of the kind: a weapon slot also takes a tool. */
export const originValueOf2014 = (slotKind: OriginSlotKind2014, optionKey: string): { kind: OriginSlotKind2014; value: string } =>
  slotKind === "weapon" && optionKey.startsWith(TOOL_PREFIX)
    ? { kind: "tool", value: optionKey.slice(TOOL_PREFIX.length) }
    : { kind: slotKind, value: optionKey };

/** The slots that a builder makes under one race, subrace or option. A context without it has no slots. */
export interface OriginSlotScope2014 {
  /** The abilities that the fixed increases above this place hold. */
  heldAbilities: readonly Ability2014[];
  /** The slot kinds (`slotKindId`) that the surrounding list of options gives in full, so that another option does the same as a slot. */
  listedKinds?: ReadonlySet<string>;
}

interface OriginSlot2014 {
  kind: OriginSlotKind2014;
  value: string;
  name: string;
  amount?: number;
  max?: number;
  key: string;
  /** Where the entity stores the pick. */
  path: readonly string[];
  /** The path as one string, which names the slot in `originSwaps`. */
  id: string;
}

/** The slots of one set of mechanics: an ability increase by its index, each other value by its kind and key. */
export type OriginSlots2014 = ReadonlyMap<string, OriginSlot2014>;

type ListKind = Exclude<OriginSlotKind2014, "ability">;

/** Each kind of value that a record gives as a list: its record type, and the list, which has the same name in a record and in `Built2014`. */
const LIST_KINDS = {
  language: { records: "languages", held: "languages" },
  skill: { records: "skills", held: "skillProficiencies" },
  tool: { records: "tools", held: "toolProficiencies" },
  weapon: { records: "weapons", held: "weaponProficiencies" },
} as const;
const LIST_KIND_KEYS = Object.keys(LIST_KINDS) as ListKind[];

/** The kind of the values of a pool. A pool of feats or spells has no slots. */
const poolSlotKind = (pool: OriginOptionPool2014): OriginSlotKind2014 | undefined =>
  pool.kind === "asi" ? "ability" : LIST_KIND_KEYS.find((kind) => LIST_KINDS[kind].records === pool.kind);

/** The number of values that a slot of the kind can have. */
function countValues(content: Content2014, kind: OriginSlotKind2014): number {
  if (kind === "ability") return ABILITIES_2014.length;
  const own = recordsOf2014(content, LIST_KINDS[kind].records).length;
  return kind === "weapon" ? own + countValues(content, "tool") : own;
}

/** The place of a slot in `OriginSlots2014`: `value` is the index of an ability increase, or the key of another value. */
export const grantSlotId2014 = (kind: OriginSlotKind2014, value: string | number) => `${kind}:${value}`;

export const isRaceRecord2014 = (recordType: string | undefined) => recordType === "races" || recordType === "subraces";

/** The collision key of an increase of a race or subrace. Class and feat increases have none, so the cleanup never removes them. */
export const raceAbilityGrantKey2014 = (ability: Ability2014) => `race-ability:${ability}`;

/** An increase of 0, as imported records can have, holds no ability. */
const heldBy = (mech: OriginMechanics2014): Ability2014[] => (mech.abilityIncreases ?? []).filter((inc) => inc.amount !== 0).map((inc) => inc.ability);

/** +2 and +1 are apart: a list with +1 for each ability cannot move a +2. */
const slotKindId = (kind: OriginSlotKind2014, amount?: number) => (kind === "ability" ? `ability:${amount}` : kind);

/** The context for what is nested under `mech`: it also knows the abilities that `mech` holds. */
export function nestedOriginContext2014(ctx: OriginContext2014, mech: OriginMechanics2014): OriginContext2014 {
  return ctx.slots ? { ...ctx, slots: { heldAbilities: [...ctx.slots.heldAbilities, ...heldBy(mech)] } } : ctx;
}

function valueName(content: Content2014, kind: OriginSlotKind2014, value: string, amount?: number): string {
  if (kind === "ability") return `${ABILITY_NAMES_2014[value as Ability2014]} +${amount}`;
  return findRecord2014(content, LIST_KINDS[kind].records, value)?.name ?? titleFromKey2014(value);
}

function makeSlot(
  ctx: OriginContext2014,
  parentPath: readonly string[],
  given: Pick<OriginSlot2014, "kind" | "value" | "amount" | "max">,
  repeat = 1,
): OriginSlot2014 {
  const key = `${CUSTOM_ORIGIN_TAG_2014}-${given.kind}-${given.value}${repeat > 1 ? `-${repeat}` : ""}`;
  const path = [...parentPath, key];
  return { ...given, key, path, id: path.join("/"), name: valueName(ctx.content, given.kind, given.value, given.amount) };
}

/** The slots for the fixed grants of `mech`, in the order in which the template lists them. */
export function originSlots2014(ctx: OriginContext2014, mech: OriginMechanics2014): OriginSlots2014 {
  const slots = new Map<string, OriginSlot2014>();
  const scope = ctx.slots;
  if (!scope) return slots;
  const listed = (kind: OriginSlotKind2014, amount?: number) => scope.listedKinds?.has(slotKindId(kind, amount)) ?? false;

  // When fixed increases hold each ability (the standard Human), nothing can move.
  const canMove = new Set([...scope.heldAbilities, ...heldBy(mech)]).size < ABILITIES_2014.length;
  const seen = new Map<Ability2014, number>();
  for (const [index, { ability, amount, max }] of (mech.abilityIncreases ?? []).entries()) {
    if (amount <= 0 || !canMove || listed("ability", amount)) continue;
    const repeat = (seen.get(ability) ?? 0) + 1;
    seen.set(ability, repeat);
    slots.set(
      grantSlotId2014("ability", index),
      makeSlot(ctx, ctx.choicePath, { kind: "ability", value: ability, amount, max: max ?? ABILITY_CAP_2014 }, repeat),
    );
  }
  for (const kind of LIST_KIND_KEYS) {
    if (listed(kind)) continue;
    for (const value of mech[LIST_KINDS[kind].held] ?? []) slots.set(grantSlotId2014(kind, value), makeSlot(ctx, ctx.choicePath, { kind, value }));
  }
  return slots;
}

const isSwapped = (swaps: readonly OriginSwap2014[], slot: OriginSlot2014) => swaps.some((swap) => swap.slot === slot.id);

/** `modifier` while `slot` has no pick. Without a slot, the modifier as it is. */
export function unlessSwapped2014(slot: OriginSlot2014 | undefined, modifier: Modifier<Built2014>): Modifier<Built2014> {
  return slot ? gated2014(modifier, { deps: ["originSwaps"], when: (q) => !isSwapped(q("originSwaps"), slot) }) : modifier;
}

const raceIncreasesOn = (built: Built2014, ability: Ability2014) =>
  built.abilityIncreases.filter((inc) => inc.ability === ability && inc.amount !== 0 && isRaceRecord2014(inc.grant?.recordType));

function freeAbilityPrereq(ability: Ability2014): Prereq<Built2014> {
  return {
    label: `No other increase from the race on ${ABILITY_NAMES_2014[ability]}`,
    canChoose: (b) => raceIncreasesOn(b, ability).length === 0,
    stillValid: (b) => raceIncreasesOn(b, ability).length <= 1,
    failure: { code: "ability-already-increased", ability },
  };
}

function notHeldPrereq(kind: ListKind, value: string, name: string): Prereq<Built2014> {
  return {
    ...alreadyHeld2014(kind, value, name),
    canChoose: (b) => !(b[LIST_KINDS[kind].held] as readonly string[]).includes(value),
    // The value is there because of this pick, so only a second slot with the same value is wrong.
    stillValid: (b) => b.originSwaps.filter((swap) => swap.toKind === kind && swap.to === value).length <= 1,
  };
}

function swapModifier(slot: OriginSlot2014, toKind: OriginSlotKind2014, to: string, name: string): Modifier<Built2014> {
  const amount = slot.amount !== undefined ? { amount: slot.amount } : {};
  return m2014.push("originSwaps", { slot: slot.id, kind: slot.kind, from: slot.value, toKind, to, ...amount }, { name });
}

function abilityOptions(ctx: OriginContext2014, slot: OriginSlot2014): Option<Built2014>[] {
  const { amount = 1, max = ABILITY_CAP_2014 } = slot;
  return ABILITIES_2014.filter((ability) => ability !== slot.value).map((ability) => {
    const grant = grantFor2014(ctx.content, ctx.recordKey, ctx.recordType, slot.name, {
      parentKey: ctx.parentKey,
      grantKey: raceAbilityGrantKey2014(ability),
      grantMode: "picked",
    });
    const choicePath = [...slot.path, ability];
    const name = `${ABILITY_NAMES_2014[ability]} +${amount}`;
    return option<Built2014>({
      key: ability,
      name: ABILITY_NAMES_2014[ability],
      grant,
      modifiers: [
        m2014.push("abilityIncreases", { ability, amount, max, source: `${ctx.sourceKey}/${slot.key}`, grant: { ...grant, choicePath } }, { name }),
        swapModifier(slot, "ability", ability, name),
      ],
      prereqs: [freeAbilityPrereq(ability)],
    });
  });
}

function slotOptions(ctx: OriginContext2014, slot: OriginSlot2014): Option<Built2014>[] {
  if (slot.kind === "ability") return abilityOptions(ctx, slot);
  const { content, recordKey, parentKey, recordType, sourceName } = ctx;
  const poolCtx: ProficiencyPoolContext2014 = { content, recordKey, parentKey, recordType, featureName: slot.name, modName: sourceName };
  const swaps = (options: Option<Built2014>[], kind: ListKind, keyPrefix = "") =>
    options
      .filter((opt) => kind !== slot.kind || opt.key !== slot.value)
      .map((opt) => ({
        ...opt,
        key: `${keyPrefix}${opt.key}`,
        modifiers: [...opt.modifiers, swapModifier(slot, kind, opt.key, sourceName)],
        prereqs: [notHeldPrereq(kind, opt.key, opt.name)],
      }));
  if (slot.kind === "language") return swaps(languagePoolOptions2014(poolCtx, { byRecordKey: true }), "language");
  if (slot.kind === "skill") return swaps(skillPoolOptions2014(poolCtx), "skill");
  const tools = toolPoolOptions2014(poolCtx, {});
  if (slot.kind === "tool") return swaps(tools, "tool");
  return [...swaps(weaponPoolOptions2014(poolCtx), "weapon"), ...swaps(tools, "tool", TOOL_PREFIX)];
}

function slotSelection(ctx: OriginContext2014, slot: OriginSlot2014): Selection<Built2014> {
  let options: Option<Built2014>[] | undefined;
  return selection<Built2014>({
    key: slot.key,
    name: slot.name,
    kind: CUSTOM_ORIGIN_TAG_2014,
    tags: [CUSTOM_ORIGIN_TAG_2014],
    slot: { kind: slot.kind, value: slot.value, ...(slot.amount !== undefined ? { amount: slot.amount } : {}) },
    min: 0,
    max: 1,
    // One evaluation reads the options of an active selection many times, so they are made once.
    options: () => {
      options ??= slotOptions(ctx, slot);
      return options;
    },
  });
}

/** One optional selection for each slot of `mech`. */
export function originSlotSelections2014(ctx: OriginContext2014, mech: OriginMechanics2014): Selection<Built2014>[] {
  return [...originSlots2014(ctx, mech).values()].map((slot) => slotSelection(ctx, slot));
}

/** The slot kinds for which the options of `choice` give each value there is. */
function findListedKinds(ctx: OriginContext2014, choice: OriginChoiceSpec2014, pooled: readonly Option<Built2014>[]): Set<string> {
  const values = new Map<string, { kind: OriginSlotKind2014; keys: Set<string> }>();
  const add = (kind: OriginSlotKind2014, value: string, amount?: number) => {
    const id = slotKindId(kind, amount);
    const entry = values.get(id) ?? { kind, keys: new Set<string>() };
    entry.keys.add(value);
    values.set(id, entry);
  };
  for (const opt of choice.options ?? []) {
    const slots = [...originSlots2014({ ...ctx, slots: { heldAbilities: [] } }, opt).values()];
    // An option with more than one value is a set, and the list does not give each of its values alone.
    if (slots.length === 1) add(slots[0].kind, slots[0].value, slots[0].amount);
  }
  const pool = choice.optionPool;
  const poolKind = pool && poolSlotKind(pool);
  if (poolKind) for (const opt of pooled) add(poolKind, opt.key, pool.kind === "asi" ? (pool.amount ?? 1) : undefined);
  return new Set([...values].filter(([, { kind, keys }]) => keys.size >= countValues(ctx.content, kind)).map(([id]) => id));
}

/**
 * The slot scope for the options of `choice`. There is none for a pool that
 * sources share (`ref`), where a pick can belong to another source, and none
 * where the same option can be chosen twice, because both picks would have one
 * slot.
 */
export function choiceSlotScope2014(
  ctx: OriginContext2014,
  choice: OriginChoiceSpec2014,
  pooled: readonly Option<Built2014>[],
): OriginSlotScope2014 | undefined {
  if (!ctx.slots || choice.allowDuplicates) return undefined;
  if (choice.ref && !samePath(choice.ref, [...ctx.choicePath, choice.selectionKey])) return undefined;
  return { heldAbilities: ctx.slots.heldAbilities, listedKinds: findListedKinds(ctx, choice, pooled) };
}

/**
 * While another slot of the race holds the value of this pick, the pick counts
 * as a fixed grant, so the cleanup after a change removes the pick of the other
 * slot. It changes no value.
 */
function claimModifier(ctx: OriginContext2014, slot: OriginSlot2014, name: string): Modifier<Built2014> {
  const { kind, value } = slot;
  const grantKey = kind === "ability" ? raceAbilityGrantKey2014(value as Ability2014) : `${kind}:${value}`;
  const list = kind === "ability" ? "abilityIncreases" : LIST_KINDS[kind].held;
  return m2014.update(list, (current) => current, {
    deps: ["originSwaps"],
    when: (q) => isSwapTarget2014(q("originSwaps"), kind, value),
    name,
    grant: grantFor2014(ctx.content, ctx.recordKey, ctx.recordType, slot.name, { parentKey: ctx.parentKey, grantKey, grantMode: "fixed" }),
  });
}

/** An ability of a race's pool is not on offer while a moved increase holds it. */
function noMovedIncreasePrereq(ability: Ability2014, slot: OriginSlot2014 | undefined): Prereq<Built2014> {
  return {
    label: `No moved increase on ${ABILITY_NAMES_2014[ability]}`,
    canChoose: (b) => !isSwapTarget2014(b.originSwaps, "ability", ability),
    // A pick whose own slot moved it away does not hold the ability.
    stillValid: (b) => (slot !== undefined && isSwapped(b.originSwaps, slot)) || !isSwapTarget2014(b.originSwaps, "ability", ability),
    failure: { code: "ability-already-increased", ability },
  };
}

/** The options of a race's or subrace's pool, each with its slot when the pool is a limited list. */
export function originPoolOptions2014(
  ctx: OriginContext2014,
  choice: OriginChoiceSpec2014,
  pooled: readonly Option<Built2014>[],
  scope: OriginSlotScope2014 | undefined,
): readonly Option<Built2014>[] {
  const pool = choice.optionPool;
  const kind = pool && poolSlotKind(pool);
  if (!kind || !isRaceRecord2014(ctx.recordType)) return pooled;
  const increase = pool.kind === "asi" ? { amount: pool.amount ?? 1, max: pool.max ?? ABILITY_CAP_2014 } : {};
  const hasSlots =
    scope !== undefined &&
    !scope.listedKinds?.has(slotKindId(kind, increase.amount)) &&
    (kind !== "ability" || new Set(scope.heldAbilities).size < ABILITIES_2014.length);
  if (!hasSlots && kind !== "ability") return pooled;

  return pooled.map((opt) => {
    const slot = hasSlots ? makeSlot(ctx, [...ctx.choicePath, choice.selectionKey, opt.key], { kind, value: opt.key, ...increase }) : undefined;
    const prereqs = kind === "ability" ? [...opt.prereqs, noMovedIncreasePrereq(opt.key as Ability2014, slot)] : opt.prereqs;
    if (!slot) return { ...opt, prereqs };
    const gate = (modifier: OptionModifier<Built2014>) => ("deferred" in modifier ? modifier : unlessSwapped2014(slot, modifier));
    return {
      ...opt,
      prereqs,
      modifiers: [...opt.modifiers, claimModifier(ctx, slot, opt.name)].map(gate),
      selections: [...opt.selections, slotSelection(ctx, slot)],
    };
  });
}
