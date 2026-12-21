// Tests of the coin handler of the items (ORC-564, docs/design/inventory.md "Coins"): it writes to the open character, and
// gives the refusal to the toast of the page.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { beforeAll, beforeEach, expect, test, vi } from "vitest";
import { engine, loadEngine } from "../engine/engine.ts";
import { coinsOf } from "../items/inventory.ts";
import { useCharacter } from "../state/character.ts";
import { itemHandlers } from "./item-handlers.ts";

const content = { homebrew: undefined, magicItems: undefined };
const toast = { say: vi.fn(), refuse: vi.fn() };

beforeAll(async () => {
  await loadEngine();
});
beforeEach(() => {
  vi.clearAllMocks();
  const entity = JSON.parse(readFileSync(join(import.meta.dirname, "../../../../fixtures/characters/fighter-20.strict.json"), "utf8"));
  useCharacter.setState({ id: "test", entity, dirty: false });
});

const gp = () => {
  const entity = useCharacter.getState().entity!;
  return coinsOf(entity, engine().evaluate(entity).built).gp;
};

test("a typed amount applies to the count at the time of the save, and takes the last toast away", () => {
  // The fighter has 15 gp. The same handlers, as of one render, add two times.
  const { onCoin } = itemHandlers(content, null, toast);
  onCoin!("gp", "+15");
  onCoin!("gp", "+15");
  expect(gp()).toBe(45);
  expect(toast.say.mock.calls).toEqual([[""], [""]]);
  expect(toast.refuse).not.toHaveBeenCalled();
});

test("a refusal and a count that does not change write nothing", () => {
  const { onCoin } = itemHandlers(content, null, toast);
  onCoin!("gp", "-500");
  expect(toast.refuse).toHaveBeenCalledWith("Not enough gold: 15 gp, less than 500. The count did not change.");
  onCoin!("gp", "15");
  expect(gp()).toBe(15);
  expect(useCharacter.getState().dirty).toBe(false);
});
