// The rests: what a Short Rest, a Long Rest and Dawn give back, and the
// recovery of spell slots at a Short Rest.
// Spec: docs/design/2014-engine.md ("Short Rest, Long Rest, and Dawn").

import type { PlayedCharacter } from "./character.ts";
import { maxHitPointsAt, setExhaustion } from "./conditions.ts";
import { type PlayCount, playCounts, type RecoverAmount, type RestKind, regainUses, setSpent, spentOf, usesLeft } from "./counts.ts";
import { type HitDieRoll, regainLongRestDice, spendHitDie } from "./hit-dice.ts";
import { setHitPoints, setTempHitPoints } from "./hit-points.ts";
import { wholeNumber } from "./numbers.ts";
import { setSlotsSpent, slotPools } from "./slots.ts";
import { NO_DEATH_SAVES, type PlayState } from "./state.ts";

/** One term of a roll: dice ("1d6", "d6") or a number. */
const ROLL_TERM = /^(?:(\d{1,4})?d(\d{1,4})|(\d{1,4}))$/i;

/** The highest result of a roll such as "1d6 + 1", at least 0. Null for a text that is not a roll. */
export function highestRoll(roll: string): number | null {
  // The split keeps the signs: term, sign, term.
  const parts = roll.trim().split(/\s*([+\-−–])\s*/);
  let sum = 0;
  for (let i = 0; i < parts.length; i += 2) {
    const term = ROLL_TERM.exec(parts[i] ?? "");
    if (!term) return null;
    const [, dice = "1", size, flat] = term;
    const plus = i === 0 || parts[i - 1] === "+";
    // Dice after a minus sign take the least off: 1 for each die.
    if (size === undefined) sum += plus ? Number(flat) : -Number(flat);
    else sum += plus ? Number(dice) * Number(size) : -Number(dice);
  }
  return Math.max(0, sum);
}

/** What a rest gives back of a count. */
export interface RestUse {
  count: PlayCount;
  spent: number;
  /** The uses that come back. For a roll, its highest result. */
  back: number;
  /** The most uses that the user can enter: `back`, and all the spent uses for a roll. */
  most: number;
  roll?: string;
}

function amountBack(amount: RecoverAmount, spent: number): Pick<RestUse, "back" | "most" | "roll"> {
  if (typeof amount === "object") return { back: Math.min(spent, highestRoll(amount.roll) ?? spent), most: spent, roll: amount.roll };
  const back = amount === "all" ? spent : Math.min(spent, wholeNumber(amount));
  return { back, most: back };
}

/**
 * The counts that a rest gives back, spent or not, in the order of `playCounts`. A Long Rest uses its own rule or the
 * Short Rest rule of the count, the one that gives back more.
 */
export function restUses(play: PlayState, character: PlayedCharacter, rest: RestKind): RestUse[] {
  return playCounts(character).flatMap((count) => {
    const spent = spentOf(play, count);
    const backs = count.recover.filter(({ on }) => on === rest || (rest === "long" && on === "short")).map(({ amount }) => amountBack(amount, spent));
    const best = backs.toSorted((a, b) => b.back - a.back)[0];
    return best ? [{ count, spent, ...best }] : [];
  });
}

function giveBack(play: PlayState, uses: readonly RestUse[], picked: Readonly<Record<string, number>> = {}): PlayState {
  return uses.reduce((next, { count, back, most }) => regainUses(next, count, Math.min(most, wholeNumber(picked[count.id] ?? back))), play);
}

/** The highest slot level of Arcane Recovery and Natural Recovery. */
const MAX_RECOVERED_LEVEL = 5;

/** A feature that gives back spell slots at a Short Rest, once until a Long Rest. */
export interface SlotRecovery {
  /** The id of the count that it spends. */
  featureId: string;
  /** The highest sum of the slot levels: half the class level, rounded up. */
  limit: number;
  /** The spent regular slots that it can give back, by level. */
  slots: readonly { level: number; spent: number }[];
}

/** The slot recoveries of the character that have a use left. */
export function slotRecoveries(play: PlayState, character: PlayedCharacter): SlotRecovery[] {
  const { built } = character;
  const counts = playCounts(character);
  return built.shortRestRecoveries.flatMap(({ featureId, classKey }) => {
    const count = counts.find(({ id }) => id === featureId);
    if (!count || usesLeft(play, count) === 0) return [];
    const limit = Math.ceil((built.classLevels[classKey] ?? 0) / 2);
    const slots = slotPools(play, character)
      .filter(({ kind, level, total, left }) => kind === "regular" && level <= Math.min(limit, MAX_RECOVERED_LEVEL) && left < total)
      .map(({ level, total, left }) => ({ level, spent: total - left }));
    return [{ featureId, limit, slots }];
  });
}

/** The number of slots to give back, by level. */
export type SlotPicks = Readonly<Record<string, number>>;

/** The picks that a recovery allows, the lowest level first: at most the spent slots, and at most its limit. */
export function allowedSlotPicks({ limit, slots }: SlotRecovery, picks: SlotPicks): Record<string, number> {
  const allowed: Record<string, number> = {};
  let left = limit;
  for (const { level, spent } of slots) {
    const count = Math.min(wholeNumber(picks[level] ?? 0), spent, Math.floor(left / level));
    if (count > 0) allowed[level] = count;
    left -= count * level;
  }
  return allowed;
}

/** Gives back the slots that a recovery allows, and spends its use. No allowed pick spends no use. */
function recoverSlots(play: PlayState, featureId: string, picks: SlotPicks, character: PlayedCharacter): PlayState {
  const recovery = slotRecoveries(play, character).find((option) => option.featureId === featureId);
  const count = playCounts(character).find(({ id }) => id === featureId);
  if (!recovery || !count) return play;
  const allowed = allowedSlotPicks(recovery, picks);
  if (Object.keys(allowed).length === 0) return play;
  const recovered = recovery.slots.reduce(
    (next, { level, spent }) => setSlotsSpent(next, { kind: "regular", level }, spent - (allowed[level] ?? 0), character),
    play,
  );
  return setSpent(recovered, count, spentOf(play, count) + 1);
}

/** The picks of the user at a Short Rest. */
export interface ShortRestPicks {
  /** The Hit Dice to spend, in their order. A die that is not left, and one after the hit points are full, stays unspent. */
  hitDice?: readonly HitDieRoll[];
  /** The slots to give back, by the feature id of a slot recovery. */
  slotRecovery?: Readonly<Record<string, SlotPicks>>;
}

/** A Short Rest: Hit Dice, the Pact Magic slots, the counts, and the slot recoveries. */
export function shortRest(play: PlayState, character: PlayedCharacter, { hitDice: dice = [], slotRecovery = {} }: ShortRestPicks = {}): PlayState {
  const max = maxHitPointsAt(character, play.exhaustion);
  const healed = dice.reduce((next, die) => (next.currentHp >= max ? next : (spendHitDie(next, die, character)?.play ?? next)), play);
  const rested = giveBack({ ...healed, slotsSpent: { ...healed.slotsSpent, pact: 0 } }, restUses(healed, character, "short"));
  return Object.entries(slotRecovery).reduce((next, [featureId, picks]) => recoverSlots(next, featureId, picks, character), rested);
}

/** The picks of the user at a Long Rest. */
export interface LongRestPicks {
  /** True when the character had food and water: the exhaustion level goes down by 1. */
  ateAndDrank: boolean;
  /** True when dawn came during the rest. */
  dawn?: boolean;
  /** The uses that Dawn gives back, by count id. Without a number, a count gets its `back`. */
  dawnBack?: Readonly<Record<string, number>>;
}

/** A Long Rest: the hit points, the Hit Dice, the slots, the counts and the exhaustion. The conditions and Inspiration stay. */
export function longRest(play: PlayState, character: PlayedCharacter, { ateAndDrank, dawn: dawnCame = false, dawnBack }: LongRestPicks): PlayState {
  const lessExhausted = ateAndDrank ? setExhaustion(play, play.exhaustion - 1, character) : play;
  const healed = setTempHitPoints(setHitPoints(lessExhausted, maxHitPointsAt(character, lessExhausted.exhaustion), character), 0);
  const rested: PlayState = {
    ...regainLongRestDice(healed, character),
    deathSaves: NO_DEATH_SAVES,
    slotsSpent: { regular: {}, pact: 0 },
    concentration: null,
  };
  const used = giveBack(rested, restUses(rested, character, "long"));
  return dawnCame ? dawn(used, character, dawnBack) : used;
}

/** Dawn: the counts that come back at dawn. `back` has the numbers of the user by count id, such as the result of a roll. */
export const dawn = (play: PlayState, character: PlayedCharacter, back: Readonly<Record<string, number>> = {}): PlayState =>
  giveBack(play, restUses(play, character, "dawn"), back);
