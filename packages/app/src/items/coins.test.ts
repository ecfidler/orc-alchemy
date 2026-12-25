// Tests of the coins (ORC-564, docs/design/inventory.md "Coins" and "The coin popup"): the typed text, the refusals, and
// the writes of a stored coin, a new coin and a coin of a starting pick, read back through the Inventory.
import { expect, test } from "vitest";
import { changed, fighter, inventoryFor, inventoryTestHooks } from "../components/test-inventory.tsx";
import { evaluationOf, type PlayedEntity } from "../engine/character-2014.ts";
import { strictCharacter } from "../engine/test-characters.ts";
import { COINS, type Coin, changeCoin, NOT_A_COUNT, newCoinCount } from "./coins.ts";

inventoryTestHooks();

/** Applies the text, which must apply. */
const withCoin = <T extends PlayedEntity>(character: T, coin: Coin, text: string): T =>
  changed(character, (entity) => {
    const result = changeCoin(evaluationOf(entity), coin, text);
    if ("refusal" in result) throw new Error(result.refusal);
    return result.entity;
  });

test("a typed text: a new count, or + or - and an amount", () => {
  const count = (text: string) => newCoinCount("gp", 230, text);
  expect(["12", " 0 ", "1,500", "+15", "-30", "−30", " - 30 ", "+1,000", "-230"].map(count)).toEqual(
    [12, 0, 1500, 245, 200, 200, 200, 1230, 0].map((n) => ({ count: n })),
  );
  for (const text of ["", "+", "ten", "1.5", "1,5", "--3", "3-", "5 gp", "9".repeat(20)]) expect(count(text)).toEqual({ refusal: NOT_A_COUNT });
});

test("a count below 0 is refused with the name of the coin", () => {
  expect(newCoinCount("gp", 230, "-500")).toEqual({ refusal: "Not enough gold: 230 gp, less than 500. The count did not change." });
  expect(COINS.map(({ coin }) => (newCoinCount(coin, 1, "-2") as { refusal: string }).refusal)).toEqual(
    ["copper: 1 cp", "silver: 1 sp", "electrum: 1 ep", "gold: 1 gp", "platinum: 1 pp"].map(
      (text) => `Not enough ${text}, less than 2. The count did not change.`,
    ),
  );
});

test("each coin of a character with no treasure, a stored coin, and a count of 0 read back; the app changes no other coin", () => {
  let character = strictCharacter("warlock-10-drow");
  for (const { coin } of COINS) character = withCoin(character, coin, "7");
  expect(inventoryFor(character).coins).toEqual({ cp: 7, sp: 7, ep: 7, gp: 7, pp: 7 });
  expect(inventoryFor(character).gold).toBe(81.27);
  character = withCoin(withCoin(character, "gp", "+15"), "pp", "0");
  expect(inventoryFor(character).coins).toEqual({ cp: 7, sp: 7, ep: 7, gp: 22, pp: 0 });
  expect(inventoryFor(withCoin(character, "pp", "+2")).coins.pp).toBe(2);
});

test("a coin of the starting equipment that the entity stores", () => {
  expect(inventoryFor(withCoin(fighter(), "gp", "+215"))).toMatchObject({ gold: 230, coins: { gp: 230 } });
});

test("a count that does not change gives the same entity", () => {
  const character = fighter();
  for (const text of ["15", "+0", "-0"]) expect(withCoin(character, "gp", text).entity).toBe(character.entity);
  expect(withCoin(character, "cp", "0").entity).toBe(character.entity);
});
