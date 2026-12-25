// The coins of a character (ORC-564, docs/design/inventory.md "Coins" and "The coin popup"): what a typed text means, and
// the write of a new count, as pure functions. The app never changes one coin into a different coin.
import type { CharacterBuild } from "../engine/character-2014.ts";
import { type Coins, type Entity2014, engine2014 } from "../engine/engine-2014.ts";

/** One of the five coins, by its key in the treasure list, which is its abbreviation. */
export type Coin = keyof Coins;

/** The coins in the order of the popup, with the label of each row. */
export const COINS: readonly { coin: Coin; label: string }[] = [
  { coin: "cp", label: "Copper" },
  { coin: "sp", label: "Silver" },
  { coin: "ep", label: "Electrum" },
  { coin: "gp", label: "Gold" },
  { coin: "pp", label: "Platinum" },
];

/** The refusal of a text that is not a count or an amount. */
export const NOT_A_COUNT = "Type a new count, or + or - and an amount.";

const numberText = (value: number) => value.toLocaleString("en-US");

/** The refusal of a change below 0: "Not enough gold: 230 gp, less than 500. The count did not change." */
export const notEnough = (coin: Coin, count: number, amount: number) =>
  `Not enough ${COINS.find((row) => row.coin === coin)!.label.toLowerCase()}: ${numberText(count)} ${coin}, less than ${numberText(amount)}. The count did not change.`;

/** A sign or none, then a whole number, which can have commas: "230", "+15", "− 3", "1,500". */
const COUNT_TEXT = /^([+\-−])?\s*(\d+|\d{1,3}(?:,\d{3})+)$/;

/** The new count of a coin after the typed text, or the reason why it does not change. */
export function newCoinCount(coin: Coin, count: number, text: string): { count: number } | { refusal: string } {
  const [, sign, digits] = COUNT_TEXT.exec(text.trim()) ?? [];
  if (digits === undefined) return { refusal: NOT_A_COUNT };
  const amount = Number(digits.replaceAll(",", ""));
  const next = sign === undefined ? amount : sign === "+" ? count + amount : count - amount;
  if (next < 0) return { refusal: notEnough(coin, count, amount) };
  return Number.isSafeInteger(next) ? { count: next } : { refusal: NOT_A_COUNT };
}

/**
 * Applies the typed text to the count that the character has: the changed entity, or the reason why nothing changes.
 * The entity is the same object when the count does not change.
 */
export function changeCoin({ entity, built }: CharacterBuild, coin: Coin, text: string): { entity: Entity2014 } | { refusal: string } {
  const count = built.coins[coin];
  const next = newCoinCount(coin, count, text);
  if ("refusal" in next) return next;
  if (next.count === count) return { entity };
  const { addCoins, subtractCoins } = engine2014();
  return { entity: next.count > count ? addCoins(entity, { [coin]: next.count - count }) : subtractCoins(entity, { [coin]: count - next.count }) };
}
