// Tests of the coins (ORC-564, docs/design/inventory.md "Coins" and "The coin popup"): the typed text, the refusals, and
// the writes of a stored coin, a new coin and a coin of a starting pick, read back through the Inventory.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { beforeAll, expect, test } from "vitest";
import { type Built2014, engine, loadEngine, type StrictEntity } from "../engine/engine.ts";
import { loadWeightRules, type WeightRules } from "../engine/weight-rules.ts";
import { COINS, type Coin, changeCoin, NOT_A_COUNT, newCoinCount } from "./coins.ts";
import { itemInfoOf } from "./equipped.ts";
import { setItemFacts } from "./facts.ts";
import { inventoryOf } from "./inventory.ts";

let rules: WeightRules;
beforeAll(async () => {
  rules = await loadWeightRules();
  await loadEngine();
});

const fixture = (name: string): StrictEntity =>
  JSON.parse(readFileSync(join(import.meta.dirname, "../../../../fixtures/characters", `${name}.strict.json`), "utf8"));
const built = (entity: StrictEntity) => engine().evaluate(entity).built;
const inventory = (entity: StrictEntity, from: Built2014 = built(entity)) => inventoryOf(entity, from, { info: itemInfoOf([], []), itemName: String, rules });

/** Applies the text, which must apply. */
function changed(entity: StrictEntity, coin: Coin, text: string, from: Built2014 = built(entity)): StrictEntity {
  const result = changeCoin(engine(), entity, from, coin, text);
  if ("refusal" in result) throw new Error(result.refusal);
  return result.entity;
}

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
  let entity = fixture("warlock-10-drow");
  for (const { coin } of COINS) entity = changed(entity, coin, "7");
  expect(inventory(entity).coins).toEqual({ cp: 7, sp: 7, ep: 7, gp: 7, pp: 7 });
  expect(inventory(entity).gold).toBe(81.27);
  entity = changed(entity, "gp", "+15");
  entity = changed(entity, "pp", "0");
  expect(inventory(entity).coins).toEqual({ cp: 7, sp: 7, ep: 7, gp: 22, pp: 0 });
  expect(inventory(changed(entity, "pp", "+2")).coins.pp).toBe(2);
});

test("a coin of the starting equipment that the entity stores", () => {
  const entity = changed(fixture("fighter-20"), "gp", "+215");
  expect(inventory(entity)).toMatchObject({ gold: 230, coins: { gp: 230 } });
});

test("a coin that only the build has, as from a starting pick, takes its count in the facts, also after a remove", () => {
  const entity = fixture("warlock-10-drow");
  const picked = {
    ...built(entity),
    treasure: { gp: { "orcpub.dnd.e5.character.equipment/quantity": 10, "orcpub.dnd.e5.character.equipment/equipped?": true } },
  } as Built2014;
  expect(inventory(entity, picked).coins.gp).toBe(10);
  expect(inventory(changed(entity, "gp", "-4", picked), picked).coins.gp).toBe(6);
  expect(inventory(changed(entity, "gp", "0", picked), picked).coins.gp).toBe(0);
  const removed = setItemFacts(engine(), entity, "treasure/gp", { picked: { removed: true } });
  expect(inventory(removed, picked).coins.gp).toBe(0);
  expect(inventory(changed(removed, "gp", "3", picked), picked).coins.gp).toBe(3);
});

test("a count that does not change gives the same entity", () => {
  const entity = fixture("fighter-20");
  for (const text of ["15", "+0", "-0"]) expect(changed(entity, "gp", text)).toBe(entity);
  expect(changed(entity, "cp", "0")).toBe(entity);
});
