// The Cast control of the spell view (ORC-320, docs/design/sheet-interactivity.md "Casting a spell"): which control a
// spell gets, the entries of the menu "Cast at a higher level" with their amounts, the hints, the status texts and the
// question before a cast ends another concentration. The engine says how a spell can be cast (the ways of a KnownSpell),
// what a cast spends, and what a higher level gives. This file also has the change of a cast, of its undo (ORC-502) and
// of a slot cost of a feature (ORC-470).
import type { Character2014 } from "./character-2014.ts";
import { type CastPick, type CastWay, engine2014, type PlayState } from "./engine-2014.ts";
import { withFormEnd } from "./form-end.ts";
import { type PlayAction, slotPickOf } from "./play-change.ts";
import type { KnownSpell, Spellcasting, SpellUses } from "./sheet.ts";
import { ordinal } from "./sheet-text.ts";
import { type ShownSlots, slotEntries } from "./spell-slots.ts";
import { durationParts } from "./spell-text.ts";
import type { SlotGroup, SpellRecord } from "./spells.ts";

/** The line of a spell with the concentration mark, in its spell view (ORC-487). */
export const CONCENTRATING = "You are concentrating on this spell.";

/** A slot group that can cast a spell: the other slots of a level, or the pact slots. */
export interface CastSlot {
  /** The group that the cast spends. */
  group: SlotGroup;
  /** The slot level. */
  level: number;
  /** The slots of the group that are not spent. */
  left: number;
}

/** An entry of the menu "Cast at a higher level". */
export interface CastEntry extends CastSlot {
  /** "3rd level", or "Pact (2nd)". */
  label: string;
  /** The calculated amount with a sign, "+2d6", or "" with no amount. */
  amount: string;
  /** "2 left", or "none left". */
  leftText: string;
}

/** The control of a spell in the spell view. */
export type CastChoices =
  /**
   * No control: a cantrip or an at-will spell without concentration, a ritual cast, a cast note that is not about
   * uses, an unprepared spell, or no slot of its level or higher.
   */
  | { kind: "none" }
  /**
   * A spell with its own uses: a plain Cast button that spends one use of the count with the id `feature`, and with
   * `pact` also one pact slot. `disabled` is true when the use or the pact slot is not there.
   */
  | { kind: "uses"; feature: string; label: string; pact: boolean; disabled: boolean; hint: string }
  /** A "uses …" or "once per …" cast note that the app cannot link: no Cast button, only the line `text`. */
  | { kind: "unlinked"; text: string }
  /** A cantrip or an at-will spell that needs concentration: the Concentrate button. It sets the mark and spends nothing. */
  | { kind: "concentrate"; active: boolean; hint: string }
  /**
   * A cast with a spell slot. `main` is the slot that Cast spends, or null when Cast is disabled for want of a
   * slot of the spell level. `menu` is null when only one slot level can cast the spell: the control is then a
   * plain Cast button.
   */
  | {
      kind: "slots";
      main: CastSlot | null;
      menu: CastEntry[] | null;
      /** True when no slot that can cast the spell is left: the button says "No slots left", and both parts are disabled. */
      none: boolean;
      hint: string;
      /** The "At Higher Levels" text at the bottom of the menu, when the app does not calculate an amount; else null. */
      menuText: string | null;
    };

/** The choices of a cast with a spell slot. */
export type SlotChoices = Extract<CastChoices, { kind: "slots" }>;

/** The choices of a spell that the character can cast from the sheet. */
export type CastControlChoices = Exclude<CastChoices, { kind: "none" | "unlinked" }>;

/** The spell of a cast as the control knows it. */
export type CastSpell = Pick<KnownSpell, "key" | "castNote" | "uses" | "ways"> & { level: number };

/** A cast note of uses that no count of the sheet has: "uses Gadget charges", "once per long rest". */
const OWN_USES = /^(?:uses\s+(.+)|once per\b.*)$/i;

/** True when the spell of this record needs concentration: its duration starts with "Concentration". */
export const needsConcentration = (record: Pick<SpellRecord, "duration"> | undefined) =>
  record?.duration ? durationParts(record.duration).concentration : false;

const leftText = (left: number) => (left > 0 ? `${left} left` : "none left");

/** The name of a slot group in a menu: "3rd level", or "Pact (2nd)". */
const menuLabel = (slot: Pick<CastSlot, "group" | "level">) => (slot.group === "pact" ? `Pact (${ordinal(slot.level)})` : `${ordinal(slot.level)} level`);

/** The name of a slot group in a hint: "1st-level slot", or "Pact slot (5th)". */
const slotName = (slot: CastSlot) => (slot.group === "pact" ? `Pact slot (${ordinal(slot.level)})` : `${ordinal(slot.level)}-level slot`);

/** The amount that a slot level adds to a spell, with a sign: "+2d6", "+2 darts". "" with no calculated amount, or with none at the level. */
export function amountText({ description, higherLevels }: Pick<SpellRecord, "description" | "higherLevels">, spellLevel: number, slotLevel: number): string {
  const upcast = engine2014().upcast({ description, higherLevels, level: spellLevel }, slotLevel);
  if (upcast.kind === "dice") return upcast.added > 0 ? `+${upcast.added}d${upcast.die}` : "";
  return upcast.kind === "count" && upcast.added > 0 ? `+${upcast.added} ${upcast.unit}` : "";
}

/** The "At Higher Levels" text of a spell when the app does not calculate its amount; else null. */
function higherText({ description, higherLevels }: Pick<SpellRecord, "description" | "higherLevels">): string | null {
  const higher = engine2014().higherLevels({ description, higherLevels });
  return higher.kind === "text" ? higher.text : null;
}

const slotOf = ({ pool, level, left }: Extract<CastWay, { kind: "slot" }>): CastSlot => ({ group: pool === "pact" ? "pact" : level, level, left });

/**
 * The control of a known spell in the spell view, from its ways (castEligibility of the engine).
 *
 * - A spell that spends nothing has no Cast button. With concentration it has the Concentrate button. A ritual cast has
 *   no control.
 * - A spell with no way, for example an unprepared spell, has no control.
 * - A spell with its own uses has a plain Cast button that spends one use, and for an invocation spell also a pact
 *   slot. A spell that a slot can cast too, as a Signature Spell, has the control of its slots. A "uses …" or "once
 *   per …" note that the app cannot link gets only the line "This spell has its own uses (…). Spend the use on the
 *   sheet." Another cast note has no control.
 * - Cast spends a slot of the spell level: the other slots of that level, or else the pact slots of that level.
 *   The menu lists each other slot group. When only one slot group can cast the spell, the control is a plain Cast
 *   button that spends it.
 */
export function castChoices(spell: CastSpell, record: SpellRecord | undefined, concentration: string | null): CastChoices {
  const slots = spell.ways.flatMap((way) => (way.kind === "slot" ? [slotOf(way)] : []));
  const free = spell.ways.find((way) => way.kind === "free");
  if (free && slots.length === 0) {
    if (free.reason === "ritual" || !needsConcentration(record)) return { kind: "none" };
    const active = concentration === spell.key;
    return { kind: "concentrate", active, hint: active ? CONCENTRATING : "Marks you as concentrating. It spends no spell slot." };
  }
  const uses = spell.ways.find((way) => way.kind === "uses");
  if (uses && spell.uses && slots.length === 0) return usesChoices(spell.uses, uses);
  const note = spell.castNote?.trim() ?? "";
  if (note !== "") {
    const own = OWN_USES.exec(note);
    return own ? { kind: "unlinked", text: `This spell has its own uses (${own[1]?.trim() ?? note}). Spend the use on the sheet.` } : { kind: "none" };
  }
  return slotChoices(spell.level, slots, record);
}

function slotChoices(level: number, slots: readonly CastSlot[], record: Pick<SpellRecord, "description"> = {}): CastChoices {
  const [only, ...others] = slots;
  if (!only) return { kind: "none" };
  const none = slots.every((slot) => slot.left === 0);
  if (others.length === 0) {
    const amount = amountText(record, level, only.level);
    const hint = [slotName(only), leftText(only.left), amount && `${amount} at ${ordinal(only.level)} level`].filter(Boolean).join(" · ");
    return { kind: "slots", main: only, menu: null, none, hint, menuText: null };
  }
  // The slot of the spell level: an other slot, or else the pact slots of that level.
  const main = slots.find((slot) => slot.level === level) ?? null;
  const menu = slots
    .filter((slot) => slot !== main)
    .map((slot) => ({ ...slot, label: menuLabel(slot), amount: amountText(record, level, slot.level), leftText: leftText(slot.left) }));
  const hint = none
    ? "Each slot that can cast this spell is spent."
    : main && main.left > 0
      ? `${slotName(main)} · ${leftText(main.left)}`
      : `No ${ordinal(level)}-level slot left. Pick a higher level.`;
  return { kind: "slots", main, menu, none, hint, menuText: higherText(record) };
}

/** The control of a spell that spends one of its own uses, with a pact slot or not. */
function usesChoices({ name: label, amount }: SpellUses, { id, level, left, pactSlotsLeft }: Extract<CastWay, { kind: "uses" }>): CastChoices {
  const pact = pactSlotsLeft !== null;
  const disabled = left === 0 || pactSlotsLeft === 0;
  const spends = pact ? `(${left} left) and a pact slot (${ordinal(level)}, ${pactSlotsLeft} left)` : `(${left} of ${amount} left)`;
  const hint = left === 0 ? `${label} has no use left.` : disabled ? "No pact slot left." : `Spends ${label} ${spends}.`;
  return { kind: "uses", feature: id, label, pact, disabled, hint };
}

/** A cast: one slot of a group, one use of a feature (with a pact slot or not), or only the concentration mark (the Concentrate button). */
export type CastAction =
  | {
      kind: "slot";
      /** The spell key, for the concentration mark. */
      key: string;
      /** The name that shows, for the status text. */
      name: string;
      /** The spell level. */
      level: number;
      group: SlotGroup;
      /** True when the spell needs concentration: the cast sets the mark. */
      concentration: boolean;
    }
  | {
      kind: "uses";
      key: string;
      name: string;
      level: number;
      /** The id of the count whose use the cast spends. */
      feature: string;
      /** The name of the feature for the status text: "Thief of Five Fates". */
      label: string;
      /** True when the cast also spends a pact slot: an invocation spell. */
      pact: boolean;
      concentration: boolean;
    }
  | { kind: "concentrate"; key: string; name: string };

/** True when the cast must ask first: the spell needs concentration, and the mark is set for another spell. */
export const asksFirst = (action: CastAction, concentration: string | null) =>
  (action.kind === "concentrate" || action.concentration) && concentration !== null && concentration !== action.key;

/** The question of the dialog that asks first, with its title, text and action. */
export interface ConcentrationQuestion {
  title: string;
  text: string;
  action: string;
}

/** The dialog that asks first: "Cast Invisibility?", or "Concentrate on Bless?" for the Concentrate button. */
export function concentrationQuestion(action: CastAction, current: string): ConcentrationQuestion {
  const verb = action.kind === "concentrate" ? "Concentrate" : "Cast";
  return {
    title: action.kind === "concentrate" ? `Concentrate on ${action.name}?` : `Cast ${action.name}?`,
    text: `You concentrate on ${current}. ${action.name} also needs concentration, so ${current} ends.`,
    action: `${verb} and end ${current}`,
  };
}

/**
 * What a cast spent, as a sentence: "2nd-level slots −1 (1 left).", or for a cast with a use "Thief of Five Fates −1 (0
 * left), Pact slots −1 (3 left)." "" for the Concentrate button. `slot` is the slot that the cast spent, and `useLeft` the
 * uses left after it.
 */
function spentText(action: CastAction, slot?: { left: number }, useLeft = 0): string {
  if (action.kind === "concentrate") return "";
  const group = groupOf(action);
  const parts = [
    action.kind === "uses" && `${action.label} −1 (${useLeft} left)`,
    group !== null && `${group === "pact" ? "Pact slots" : `${ordinal(group)}-level slots`} −1 (${slot?.left ?? 0} left)`,
  ];
  return `${parts.filter(Boolean).join(", ")}.`;
}

/**
 * The status text after a cast: "Cast Magic Missile at 2nd level. 2nd-level
 * slots −1 (1 left)." A cast at the spell level has no level. A cast with a
 * use: "Cast Bane at 5th level. Thief of Five Fates −1 (0 left), Pact slots
 * −1 (3 left)." After the Concentrate button: "Concentrating on Bless."
 */
export function castStatus(action: CastAction, slot?: { level: number; left: number }, useLeft = 0): string {
  if (action.kind === "concentrate") return `Concentrating on ${action.name}.`;
  const at = slot && slot.level > action.level ? ` at ${ordinal(slot.level)} level` : "";
  return `Cast ${action.name}${at}. ${spentText(action, slot, useLeft)}`;
}

/** The slot group that a cast spends from, or null for none. */
const groupOf = (action: Exclude<CastAction, { kind: "concentrate" }>): SlotGroup | null =>
  action.kind === "slot" ? action.group : action.pact ? "pact" : null;

/** The slots of a group at a play state. */
function slotIn(play: PlayState, character: Character2014, group: SlotGroup | null): CastSlot | undefined {
  const pick = group === null ? null : slotPickOf(group);
  const pool = engine2014()
    .slotPools(play, character)
    .find(({ kind, level }) => kind === pick?.kind && (pick.kind === "pact" || pick.level === level));
  return pool && group !== null ? { group, level: pool.level, left: pool.left } : undefined;
}

function pickOf(action: CastAction): CastPick {
  if (action.kind === "concentrate") return { kind: "free" };
  return action.kind === "uses" ? { kind: "uses", id: action.feature } : { kind: "slot", slot: slotPickOf(action.group) };
}

/** What a cast did: the play state after it and before it, its status text, and the part of the text that says what it spent. */
export interface CastDone {
  play: PlayState;
  undo: PlayState;
  status: string;
  spent: string;
}

/** Makes a cast, or null when the engine refuses it, for example with no slot left. It ends another concentration. */
export function makeCast(action: CastAction, play: PlayState, character: Character2014): CastDone | null {
  const engine = engine2014();
  const level = action.kind === "concentrate" ? (engine.findRecord2014(character.content, "spells", action.key)?.level ?? 0) : action.level;
  const spell = { key: action.key, level, concentration: action.kind === "concentrate" || action.concentration };
  const result = engine.castSpell(play, character, spell, pickOf(action), { endConcentration: true });
  if (!result.ok) return null;
  const slot = action.kind === "concentrate" ? undefined : slotIn(result.play, character, groupOf(action));
  const count = action.kind === "uses" ? engine.playCounts(character).find(({ id }) => id === action.feature) : undefined;
  const useLeft = count && engine.usesLeft(result.play, count);
  return { play: result.play, undo: result.undo, status: castStatus(action, slot, useLeft), spent: spentText(action, slot, useLeft) };
}

/**
 * A cast, or the Concentrate button. The caller asks first when the mark is for another spell (asksFirst). A cast that
 * the engine refuses changes nothing, and the status is "". A cast that ends the concentration of a form ends the form.
 */
export const castChange =
  (action: CastAction): PlayAction =>
  (play, character) => {
    const done = makeCast(action, play, character);
    if (!done) return { play, status: "" };
    const undone = `${action.kind === "concentrate" ? "Concentration on" : "Cast of"} ${action.name} undone.`;
    return withFormEnd(play, { play: done.play, status: done.status, undo: { text: undone, play: done.undo } }, undone);
  };

/**
 * The cast of a spell by its control, or null when the control cannot cast it now. `group` is the slot of an entry of the
 * menu "Cast at a higher level"; without it, the slot of Cast.
 */
export function castActionOf({ key, level }: CastSpell, name: string, concentration: boolean, choices: CastChoices, group?: SlotGroup): CastAction | null {
  if (choices.kind === "concentrate") return { kind: "concentrate", key, name };
  if (choices.kind === "uses") {
    const { feature, label, pact } = choices;
    return { kind: "uses", key, name, level, feature, label, pact, concentration };
  }
  if (choices.kind !== "slots") return null;
  const slot = group ?? choices.main?.group;
  return slot === undefined ? null : { kind: "slot", key, name, level, group: slot, concentration };
}

/** An entry of the menu of a slot cost: the slot group, its label as in the menu of a cast, and the count left. */
export type SlotCostEntry = Omit<CastEntry, "amount">;

/**
 * The menu of a slot cost (features-and-traits.md, "A slot cost"): each slot group of the character, as in the menu of
 * a cast: "2nd level" with "1 left", or "none left", then "Pact (3rd)". A character with no spell slots has none.
 */
export const slotCostEntries = (slots: Pick<Spellcasting, "slots" | "pact">): SlotCostEntry[] =>
  slotEntries(slots).map(({ group, level, count, spent }: ShownSlots) => {
    const left = count - spent;
    return { group, level, left, label: menuLabel({ group, level }), leftText: leftText(left) };
  });

/** The status text after a slot cost: "Divine Smite: 2nd-level slot spent, 1 left.", or "…: pact slot (3rd) spent, 1 left." */
function slotCostStatus(name: string, slot: CastSlot): string {
  const text = slotName(slot);
  // The name is in the middle of a sentence: "Pact slot (3rd)" becomes "pact slot (3rd)". A level starts with a digit.
  const what = `${text.charAt(0).toLowerCase()}${text.slice(1)}`;
  return `${name}: ${what} spent, ${slot.left} left.`;
}

/** A click on an item of the menu of a slot cost: one slot of the group spent. It sets no concentration mark. A group with no slot left changes nothing. */
export const slotCostChange =
  ({ name, slot: group }: { name: string; slot: SlotGroup }): PlayAction =>
  (play, character) => {
    const next = engine2014().spendSlot(play, slotPickOf(group), character);
    const slot = next && slotIn(next, character, group);
    return next && slot ? { play: next, status: slotCostStatus(name, slot) } : { play, status: "" };
  };
