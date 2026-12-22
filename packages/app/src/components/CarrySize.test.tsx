// The size for the carrying capacity on the Race step (ORC-565, docs/design/inventory.md "The size for the capacity").
import "fake-indexeddb/auto";
import { notBusy, optionNames, pickOption } from "@orc-alchemy/ui/testing";
import { cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeAll, expect, test, vi } from "vitest";
import { CUSTOM_PACK } from "../engine/custom.ts";
import { engine, loadEngine } from "../engine/engine.ts";
import { characterFile, readCharacterFile } from "../engine/import.ts";
import { newCharacter } from "../engine/new-character.ts";
import { itemSize } from "../items/facts.ts";
import { useCharacter } from "../state/character.ts";
import { CARRY_SIZE } from "./CarrySize.tsx";
import { inventoryPart, openBuilder } from "./test-builder-inventory.tsx";
import { pickIn, section } from "./test-pick.ts";

// A test sets `races` to hold or to fail the load of the SRD races.
const srdLoad = vi.hoisted(() => ({ races: null as Promise<never> | null }));
vi.mock("../engine/srd-lists.ts", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../engine/srd-lists.ts")>();
  return { ...actual, srdList: (name: Parameters<typeof actual.srdList>[0]) => (name === "races" && srdLoad.races) || actual.srdList(name) };
});

beforeAll(() => loadEngine());
afterEach(() => {
  srdLoad.races = null;
  cleanup();
});

const entity = () => useCharacter.getState().entity!;
const field = () => screen.getByRole("combobox", { name: CARRY_SIZE });
const goTo = (step: string) => fireEvent.click(within(screen.getByRole("navigation", { name: "Steps" })).getByRole("button", { name: new RegExp(`^${step}`) }));
const rail = () => screen.getByRole("navigation", { name: "Steps" }).textContent;

test("the field shows after the pick of a race, with the size of the race and the six sizes, and no mark", async () => {
  openBuilder(newCharacter(engine()), "Race");
  expect(screen.queryByText(CARRY_SIZE)).toBeNull();
  await pickIn(section("Race"), "Halfling");
  await notBusy();
  await waitFor(() => expect(field().textContent).toBe("Small"));
  expect(await optionNames(field())).toEqual(["Tiny", "Small", "Medium", "Large", "Huge", "Gargantuan"]);
  expect(itemSize(entity())).toBeNull();
});

test("a pick of another size is stored, changes the capacity and goes with a file; the size of the race removes it, so the field follows the race", async () => {
  openBuilder(engine().select(newCharacter(engine()), ["race"], "dwarf"), "Race");
  await waitFor(() => expect(field().textContent).toBe("Medium"));
  const before = rail();
  await pickOption(field(), "Large");
  expect(itemSize(entity())).toBe("large");
  expect(field().textContent).toBe("Large");
  // It is not a pick: the rail has the same marks.
  expect(rail()).toBe(before);
  expect(itemSize(readCharacterFile(JSON.stringify(characterFile({ entity: entity() }))).characters[0]!.entity)).toBe("large");

  // The capacity has the factor of the size: Strength 15 × 15 lb. × 2.
  const capacity = async () => {
    goTo("Equipment");
    await waitFor(() => expect(inventoryPart().getByRole("button", { name: /^Weight/ })).toBeTruthy());
    const text = inventoryPart().getByRole("button", { name: /^Weight/ }).textContent!;
    goTo("Race");
    return Number(/\/ ([\d,]+) lb/.exec(text)![1]);
  };
  const large = await capacity();
  await waitFor(() => expect(field().textContent).toBe("Large"));
  await pickOption(field(), "Medium");
  expect(itemSize(entity())).toBeNull();
  expect(JSON.stringify(entity())).not.toContain("orc-alchemy.items/size");
  expect(large).toBe(2 * (await capacity()));

  // With nothing stored, the field follows a change of the race.
  useCharacter.getState().update((now) => engine().select(now, ["race"], "gnome"));
  await waitFor(() => expect(field().textContent).toBe("Small"));
});

test("a custom race of the character has the size of its record", async () => {
  const RACES = "~:orcpub.dnd.e5/races";
  const giant = { "~:key": "~:giantkin", "~:name": "Giantkin", "~:size": "~:large", "~:speed": 30, "~:option-pack": CUSTOM_PACK };
  const custom = { [RACES]: { "~:giantkin": giant } };
  const homebrew = { [CUSTOM_PACK]: custom };
  const picked = engine().select(newCharacter(engine()), ["race"], "giantkin", { homebrew });
  openBuilder(picked, "Race");
  useCharacter.getState().load("custom-race", picked, false, custom);
  await waitFor(() => expect(field().textContent).toBe("Large"));
});

test("until the size of the race is known, the field is disabled, so that the size of the race is not stored", async () => {
  srdLoad.races = new Promise<never>(() => {});
  openBuilder(engine().select(newCharacter(engine()), ["race"], "halfling"), "Race");
  await screen.findByRole("combobox", { name: CARRY_SIZE });
  expect(field()).toBeDisabled();
});

test("after a failed load, the field works with no start value, and stores the pick", async () => {
  const log = vi.spyOn(console, "error").mockImplementation(() => {});
  srdLoad.races = Promise.reject(new Error("Failed to fetch"));
  openBuilder(engine().select(newCharacter(engine()), ["race"], "halfling"), "Race");
  await waitFor(() => expect(field()).toBeEnabled());
  expect(field().textContent).not.toMatch(/Small|Medium/);
  await pickOption(field(), "Medium");
  expect(itemSize(entity())).toBe("medium");
  log.mockRestore();
});
