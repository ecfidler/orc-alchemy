// The load of the index for the item view of the Inventory (ORC-566, docs/design/compendium.md "The pages and their
// addresses"): only an item with links loads it, and all components have one index.
import "fake-indexeddb/auto";
import { act, cleanup, render, renderHook, screen, waitFor } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { afterEach, beforeAll, expect, test, vi } from "vitest";
import { loadEngine2014 } from "../engine/engine-2014.ts";
import { ItemView } from "../items/ItemView.tsx";
import type { ItemList } from "../items/identity.ts";
import { useHomebrew } from "../state/homebrew.ts";
import { loadSrd } from "./index.ts";
import { magicItem } from "./test-magic-items.ts";
import { useCompendium } from "./use-compendium.ts";

vi.mock("./index.ts", async (original) => {
  const module = await original<typeof import("./index.ts")>();
  return { ...module, loadSrd: vi.fn(module.loadSrd) };
});

// The Inventory shows below EngineGate, so the engine is there before an item view.
beforeAll(() => loadEngine2014());
afterEach(cleanup);

/** Shows the item as the panel of the Inventory does. */
const show = (list: ItemList, key: string) =>
  render(<RouterProvider router={createMemoryRouter([{ path: "*", element: <ItemView item={{ list, key }} loadIndex /> }])} />);

test("an item with no link does not load the index; the contents of a pack and a marked link do", async () => {
  show("equipment", "candle");
  await screen.findByText("Adventuring gear");
  show("weapons", "mace");
  await screen.findByText("Simple melee weapon");
  show("magic-weapons", "longsword-1");
  await screen.findByText("Weapon, uncommon");
  expect(loadSrd).not.toHaveBeenCalled();
  cleanup();
  show("equipment", "explorers-pack");
  // The name is plain text until the index is there.
  expect((await screen.findByText("Torch × 10")).closest("a")).toBeNull();
  expect((await screen.findByRole("link", { name: "Torch × 10" })).getAttribute("href")).toBe("/compendium/gear/srd/torch");
  cleanup();
  show("equipment", "orb");
  expect((await screen.findByRole("link", { name: "crystal" })).getAttribute("href")).toBe("/compendium/gear/srd/crystal");
});

test("two components have the same index, and a change of the homebrew makes one new index", async () => {
  const [one, two] = [renderHook(() => useCompendium()), renderHook(() => useCompendium())];
  await waitFor(() => expect(two.result.current.index).toBeDefined());
  const before = one.result.current.index;
  expect(two.result.current.index).toBe(before);
  await act(() => useHomebrew.getState().loadMagicItems([magicItem("Wand of Embers", "wand")]));
  expect(one.result.current.index).not.toBe(before);
  expect(two.result.current.index).toBe(one.result.current.index);
  expect(renderHook(() => useCompendium(false)).result.current.index).toBeUndefined();
  await act(() => useHomebrew.getState().removeMagicItem("wand-of-embers"));
});
