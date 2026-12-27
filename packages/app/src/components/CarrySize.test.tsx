// The size for the carrying capacity on the Race step (ORC-565, docs/design/inventory.md "The size for the capacity").
import "fake-indexeddb/auto";
import { notBusy, optionNames, pickOption } from "@orc-alchemy/ui/testing";
import { cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeAll, expect, test } from "vitest";
import { CUSTOM_PACK, characterContent } from "../engine/custom.ts";
import { loadEngine } from "../engine/engine.ts";
import { engine2014 } from "../engine/engine-2014.ts";
import { characterFile, readCharacterFile } from "../engine/import.ts";
import { buildCharacter } from "../engine/test-characters.ts";
import { itemSize } from "../items/facts.ts";
import { useCharacter } from "../state/character.ts";
import { CARRY_SIZE } from "./CarrySize.tsx";
import { inventoryPart, openBuilder } from "./test-builder-inventory.tsx";
import { pickIn, section } from "./test-pick.ts";

beforeAll(() => loadEngine());
afterEach(cleanup);

const entity = () => useCharacter.getState().entity!;
const field = () => screen.getByRole("combobox", { name: CARRY_SIZE });
const goTo = (step: string) => fireEvent.click(within(screen.getByRole("navigation", { name: "Steps" })).getByRole("button", { name: new RegExp(`^${step}`) }));
const rail = () => screen.getByRole("navigation", { name: "Steps" }).textContent;

test("the field shows after the pick of a race, with the size of the race and the six sizes, and no mark", async () => {
  openBuilder(buildCharacter([]), "Race");
  expect(screen.queryByText(CARRY_SIZE)).toBeNull();
  await pickIn(section("Race"), "Halfling");
  await notBusy();
  await waitFor(() => expect(field().textContent).toBe("Small"));
  expect(await optionNames(field())).toEqual(["Tiny", "Small", "Medium", "Large", "Huge", "Gargantuan"]);
  expect(itemSize(entity())).toBeNull();
});

test("a pick of another size is stored, changes the capacity and goes with a file; the size of the race removes it, so the field follows the race", async () => {
  openBuilder(buildCharacter([], [[["race"], "dwarf"]]), "Race");
  await waitFor(() => expect(field().textContent).toBe("Medium"));
  const before = rail();
  await pickOption(field(), "Large");
  expect(itemSize(entity())).toBe("large");
  expect(field().textContent).toBe("Large");
  // It is not a pick: the rail has the same marks.
  expect(rail()).toBe(before);
  expect(itemSize(readCharacterFile(JSON.stringify(characterFile({ entity: entity(), play: useCharacter.getState().play! }))).characters[0]!.entity)).toBe(
    "large",
  );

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
  expect(JSON.stringify(entity())).not.toContain("carryingSizeOverride");
  expect(large).toBe(2 * (await capacity()));

  // With nothing stored, the field follows a change of the race.
  useCharacter.getState().update((now) => engine2014().select(now, ["race"], "gnome"));
  await waitFor(() => expect(field().textContent).toBe("Small"));
});

test("a custom race of the character has the size of its record", async () => {
  const RACES = "~:orcpub.dnd.e5/races";
  const giant = { "~:key": "~:giantkin", "~:name": "Giantkin", "~:size": "~:large", "~:speed": 30, "~:option-pack": CUSTOM_PACK };
  const custom = { [RACES]: { "~:giantkin": giant } };
  const picked = buildCharacter([], [[["race"], "giantkin"]], undefined, characterContent({ homebrew: undefined }, custom));
  openBuilder({ ...picked, custom }, "Race");
  await waitFor(() => expect(field().textContent).toBe("Large"));
});
