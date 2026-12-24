import { COIN_GP as ENGINE_COIN_GP } from "@orc-alchemy/engine/2014";
import { expect, test } from "vitest";
import { COIN_GP, engineCostGp } from "./srd51-items.ts";

test("the coin rates of the app are the rates of the engine", () => {
  expect(COIN_GP).toEqual(ENGINE_COIN_GP);
});

test("the gp of an engine cost is rounded to 4 places, with or without the ~: prefix", () => {
  expect(engineCostGp({ num: 3, type: "sp" })).toBe(0.3);
  expect(engineCostGp({ num: 1, type: "~:cp" })).toBe(0.01);
  expect(engineCostGp({ num: 2, type: "pp" })).toBe(20);
});

test("a value that is not a cost gives no gp", () => {
  expect(engineCostGp(undefined)).toBeUndefined();
  expect(engineCostGp({ num: 3, type: "toString" })).toBeUndefined();
  expect(engineCostGp({ num: "3", type: "gp" })).toBeUndefined();
});
