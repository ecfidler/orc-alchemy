// The form of a creature: its start, its end, its hit points, and its actions
// and traits with a limit. The rules that change the play state in other ways
// call these.
// Spec: docs/design/wild-shape.md ("The life of a form" and "Limited actions
// and traits").

import type { MonsterRecord2014 } from "../format/srd51-monster-schema.ts";
import type { PlayedCharacter } from "./character.ts";
import { endConcentration } from "./concentration.ts";
import { maxHitPointsAt2014 } from "./limits.ts";
import { wholeNumber, withCount } from "./numbers.ts";
import { type FormSource, type PlayForm, type PlayState, withoutForm } from "./state.ts";

/** What the start of a form needs. */
export interface FormStart extends Pick<PlayForm, "source" | "creature" | "keeps"> {
  /** True when the concentration of this character carries the form. Set its mark before the start (`castSpell`). */
  ownCast?: boolean;
  /** The identities of the items that do not merge. */
  unmerged?: readonly string[];
}

/** The stat block that a form keeps. A form has no legendary actions, and Shapechange does not give the trait Spellcasting. */
export function creatureOfForm({ legendaryActions: _, traits, ...creature }: MonsterRecord2014, source: FormSource): MonsterRecord2014 {
  const kept = source === "shapechange" ? traits?.filter(({ name }) => name !== "Spellcasting") : traits;
  return kept && kept.length > 0 ? { ...creature, traits: kept } : creature;
}

/**
 * Starts a form with full hit points and nothing spent, in place of a form that is on. The uses or the slots that it costs
 * are not a part of it. The concentration that carried the old form ends, unless it carries the new one too.
 */
export function startForm(play: PlayState, { source, creature, ownCast = false, keeps, unmerged = [] }: FormStart): PlayState {
  const start = play.form?.ownCast && !ownCast ? endConcentration(play) : play;
  const form: PlayForm = {
    source,
    creature: creatureOfForm(creature, source),
    ...(ownCast && { ownCast }),
    ...(keeps && { keeps }),
    currentHp: null,
    hitDiceSpent: 0,
    unmerged,
    spent: {},
  };
  return { ...start, form };
}

/** Ends the form. The concentration that carried it ends too, except on Animal Shapes: other creatures can still be in a form. */
export function turnBack(play: PlayState): PlayState {
  const { form } = play;
  const normal = withoutForm(play);
  return form?.ownCast && form.source !== "animal-shapes" ? endConcentration(normal) : normal;
}

/** Current hit points, and their maximum. */
export interface HitPoints {
  current: number;
  max: number;
}

/**
 * The hit points of a form. The maximum is the average of the stat block. Exhaustion level 4 halves it, to 1 at least: a
 * creature with 1 hit point, such as a Rat, can still be a form.
 */
export function formHitPoints({ creature, currentHp }: PlayForm, exhaustion: number): HitPoints {
  const max = Math.max(1, maxHitPointsAt2014(creature.hitPoints.mean, exhaustion));
  return { current: Math.min(currentHp ?? max, max), max };
}

/** Sets the hit points of the form, at most to its maximum. At 0 the form ends. */
export function setFormHitPoints(play: PlayState, form: PlayForm, amount: number): PlayState {
  const currentHp = Math.min(amount, formHitPoints(form, play.exhaustion).max);
  return currentHp > 0 ? { ...play, form: { ...form, currentHp } } : turnBack(play);
}

/** The form of a play state whose exhaustion level was `previous`. A new maximum stores the hit points, so they do not come back with it. */
export function withFormExhaustion(play: PlayState, previous: number): PlayState {
  const { form } = play;
  if (!form) return play;
  const { current, max } = formHitPoints(form, previous);
  return max === formHitPoints(form, play.exhaustion).max ? play : setFormHitPoints(play, form, current);
}

/**
 * Gives another creature to a form that is on, as Shapechange and Animal Shapes let a character do with no new cast. The new
 * form is as at a start. With Shapechange the hit points do not rise: they are the lower of the current ones and the new
 * maximum.
 */
export function changeForm(play: PlayState, { creature, unmerged }: Pick<FormStart, "creature" | "unmerged">): PlayState {
  const { form } = play;
  if (!form) return play;
  const { source, ownCast, keeps } = form;
  const next = startForm(play, { source, creature, ownCast, keeps, unmerged });
  return source === "shapechange" && next.form ? setFormHitPoints(next, next.form, formHitPoints(form, play.exhaustion).current) : next;
}

/** True for a form that needs the concentration of the character and can last without it: a True Polymorph of their own. */
export const formMayLast = ({ source, ownCast }: PlayForm): boolean => source === "true-polymorph" && ownCast === true;

/** Ends the concentration on an own True Polymorph and keeps the form, which then lasts until it is dispelled. */
export function keepForm(play: PlayState): PlayState {
  const { form } = play;
  if (!form || !formMayLast(form)) return play;
  const { ownCast: _, ...lasting } = form;
  return { ...play, concentration: null, form: { ...lasting, lasting: true } };
}

/** An action, a trait or a reaction of a creature with a limit. */
export interface FormLimit {
  /** The key of its count in `PlayForm.spent`. */
  name: string;
  amount: number;
  /** The shortest rest that gives all of it back. A Long Rest always does. */
  on: "short" | "long";
}

const PER_DAY = /^([1-9]\d?)\/day$/i;
/** "Recharge 6" and "Recharge 5–6", with a hyphen or a dash. */
const RECHARGE = /^recharge \d(?:\s?[\p{Pd}−]\s?\d)?$/iu;
const AFTER_REST = /^recharges after a short or long rest$/i;

/** The limit in the notes of an entry. Another text, such as "1/Turn" or "Hybrid Form Only", is no limit. */
function limitOf(notes: string): Pick<FormLimit, "amount" | "on"> | undefined {
  const perDay = PER_DAY.exec(notes);
  if (perDay) return { amount: Number(perDay[1]), on: "long" };
  return RECHARGE.test(notes) || AFTER_REST.test(notes) ? { amount: 1, on: "short" } : undefined;
}

/** The limits of a creature: its traits, its actions, then its reactions. Of two with one name, the first counts. */
export function creatureLimits({ traits = [], actions = [], reactions = [] }: Pick<MonsterRecord2014, "traits" | "actions" | "reactions">): FormLimit[] {
  const limits = new Map<string, FormLimit>();
  for (const { name, notes = "" } of [...traits, ...actions, ...reactions]) {
    const limit = limitOf(notes.trim());
    if (limit && !limits.has(name)) limits.set(name, { name, ...limit });
  }
  return [...limits.values()];
}

/** Sets the spent count of a limit of the form, from 0 to its amount. A name with no limit changes nothing. */
export function setFormSpent(play: PlayState, name: string, spent: number): PlayState {
  const { form } = play;
  const limit = form && creatureLimits(form.creature).find((one) => one.name === name);
  if (!limit) return play;
  return { ...play, form: { ...form, spent: withCount(form.spent, name, Math.min(limit.amount, wholeNumber(spent))) } };
}

/** The spent counts of these limits, each at most its amount. */
const spentWithin = (spent: PlayForm["spent"], limits: readonly FormLimit[]): PlayForm["spent"] =>
  limits.reduce<Record<string, number>>((counts, { name, amount }) => withCount(counts, name, Math.min(spent[name] ?? 0, amount)), {});

/** The form with no count above its limit. */
export function formWithinLimits(form: PlayForm, exhaustion: number): PlayForm {
  const { creature, currentHp, hitDiceSpent, spent } = form;
  return {
    ...form,
    currentHp: currentHp === null ? null : formHitPoints(form, exhaustion).current,
    hitDiceSpent: Math.min(hitDiceSpent, creature.hitPoints.dieCount),
    spent: spentWithin(spent, creatureLimits(creature)),
  };
}

/** The form with the limits that a Short Rest gives back. */
export function shortRestForm(form: PlayForm): PlayForm {
  const limits = creatureLimits(form.creature).filter(({ on }) => on === "long");
  return { ...form, spent: spentWithin(form.spent, limits) };
}

/** The druid level at which Wild Shape lasts the 8 hours of a Long Rest. */
const WILD_SHAPE_REST_LEVEL = 16;

/** True for a form that can last through a Long Rest. */
export const formMayStay = ({ source }: PlayForm, { built }: PlayedCharacter): boolean =>
  source === "true-polymorph" || (source === "wild-shape" && (built.classLevels.druid ?? 0) >= WILD_SHAPE_REST_LEVEL);

/** The form after a Long Rest in it, before its Hit Dice come back. The rest ends concentration, so a form that needed it now lasts. */
export function longRestForm({ ownCast, ...form }: PlayForm): PlayForm {
  return { ...form, ...(ownCast && { lasting: true }), currentHp: null, spent: {} };
}
