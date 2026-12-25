// The items in the box "Features & traits" of the sheet route (ORC-562, docs/design/inventory.md "The Items tab" and "The
// entries of an item"): the page gives the sheet with the item rows of the Inventory, without the replaced engine entries.
import "fake-indexeddb/auto";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { afterEach, expect, test } from "vitest";
import { inventoryTestHooks } from "../components/test-inventory.tsx";
import { strictCharacter, withItem } from "../engine/test-characters.ts";
import { addCharacter, flushAutosave, useCharacter } from "../state/character.ts";
import { routes } from "./routes.tsx";

inventoryTestHooks();

afterEach(async () => {
  await flushAutosave();
  useCharacter.setState({ id: null, entity: null, play: null, dirty: false });
});

test("an equipped Cape of the Mountebank has one row in the section Items and one in the tab Items, and no engine entry", async () => {
  const id = await addCharacter(withItem(strictCharacter("fighter-20"), "other-magic-items", "cape-of-the-mountebank", true));
  render(<RouterProvider router={createMemoryRouter(routes, { initialEntries: [`/sheet/${id}`] })} />);
  const box = within(await screen.findByRole("group", { name: "Features & traits" }));
  // The Inventory loads after the sheet. Then the tab Items holds only the row, thus the engine entry is gone.
  const row = { name: "Cape of the Mountebank" };
  const panel = () => within(box.getByRole("tabpanel"));
  expect((await panel().findByRole("button", row)).getAttribute("aria-haspopup")).toBe("dialog");
  const names = () =>
    panel()
      .queryAllByText(/mountebank/i)
      .map((node) => node.textContent);
  expect(names()).toEqual([row.name]);
  expect(panel().getAllByRole("group", row)).toHaveLength(1);
  fireEvent.click(box.getByRole("tab", { name: "Items" }));
  expect(names()).toEqual([row.name]);
  expect(panel().getAllByRole("group", row)).toHaveLength(1);
});
