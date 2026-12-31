// The Cloak of the Bat on the sheet page (ORC-666, docs/design/wild-shape.md "The Cloak of the Bat"): one click on its
// Polymorph option gives the form Bat, from Features & traits and from the Inventory popup.
import "fake-indexeddb/auto";
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { afterEach, beforeAll, expect, test, vi } from "vitest";
import { characterOf, type SavedCharacter } from "../engine/character-2014.ts";
import { engine2014 } from "../engine/engine-2014.ts";
import { loadMonsters } from "../engine/monsters.ts";
import { undoChange } from "../engine/play-change.ts";
import { sheetOf } from "../engine/sheet.ts";
import { sheetInForm } from "../engine/sheet-form.ts";
import { buildCharacter, withItem } from "../engine/test-characters.ts";
import { inForm } from "../engine/test-form.ts";
import { applied, withPlay } from "../engine/test-play.ts";
import { type ItemFormOption, itemFormChange, itemFormOf, itemFormRefusal } from "../forms/item-forms.ts";
import { inventoryOf } from "../items/inventory.ts";
import { routes } from "../routes/routes.tsx";
import { addCharacter, useCharacter } from "../state/character.ts";
import { closeCharacter } from "../state/test-open-character.ts";
import { withFacts } from "./test-inventory.tsx";

const CLOAK = "other-magic-items/cloak-of-the-bat";
const COUNT = `item/${CLOAK}`;

beforeAll(() => loadMonsters());
afterEach(async () => {
  cleanup();
  vi.restoreAllMocks();
  await closeCharacter();
});

const rogue = (level = 5) =>
  withItem(buildCharacter([["rogue", level]], [], { str: 8, dex: 15, con: 13, int: 12, wis: 14, cha: 10 }), "other-magic-items", "cloak-of-the-bat");
const playNow = () => useCharacter.getState().play!;
const status = () => document.querySelector("[data-toast-status]")?.textContent;
const openTab = () => document.querySelector('[data-features-box] [role="tab"][aria-selected="true"]');
const button = (of = screen as Pick<typeof screen, "getByRole">) => of.getByRole("button", { name: /^Polymorph: spend 1 use/ });
const reason = () => button().getAttribute("aria-describedby") && document.getElementById(button().getAttribute("aria-describedby")!)?.textContent;

async function openSheet(character: SavedCharacter) {
  const id = await addCharacter(character);
  render(<RouterProvider router={createMemoryRouter(routes, { initialEntries: [`/sheet/${id}`] })} />);
  fireEvent.click(await screen.findByRole("tab", { name: "Items" }));
}

/** The Polymorph option of the cloak. */
function optionOf(character: SavedCharacter): ItemFormOption {
  const cloak = inventoryOf(characterOf(character), { homebrew: undefined }).items.find(({ identity }) => identity === CLOAK)!;
  return itemFormOf(cloak, cloak.options![0]!)!;
}

test("one click spends the use, sets the mark and gives the form Bat with the normal mental scores; its Undo puts all back", async () => {
  await openSheet(rogue());
  const before = playNow();
  fireEvent.click(button());
  const tab = await screen.findByRole("tab", { name: "Polymorph - Bat" });
  expect(status()).toBe("Transformed: Bat. Cloak of the Bat −1 (0 left).");
  expect(playNow()).toMatchObject({
    concentration: "polymorph",
    spent: { [COUNT]: 1 },
    form: { source: "polymorph", ownCast: true, keeps: ["int", "wis", "cha"], creature: { key: "bat" } },
  });
  expect(screen.getByRole("button", { name: /^Wisdom: highlight/ })).toHaveTextContent("14");
  expect(screen.getByRole("button", { name: /^Strength: highlight/ })).toHaveTextContent("−4");
  expect(openTab()).toBe(tab);
  await waitFor(() => expect(tab).toHaveFocus());
  fireEvent.click(screen.getByRole("button", { name: "Undo" }));
  expect(status()).toBe("Polymorph undone.");
  expect(playNow()).toEqual(before);
});

test("the question of a cast comes first when the character concentrates on another spell", async () => {
  await openSheet(withPlay(rogue(), { concentration: "bless" }));
  fireEvent.click(button());
  const question = within(await screen.findByRole("dialog", { name: "Cast Polymorph?" }));
  fireEvent.click(question.getByRole("button", { name: "Cancel" }));
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  expect(playNow()).toMatchObject({ concentration: "bless", spent: {} });
  fireEvent.click(button());
  fireEvent.click(within(await screen.findByRole("dialog", { name: "Cast Polymorph?" })).getByRole("button", { name: "Cast and end Bless" }));
  await waitFor(() => expect(playNow()).toMatchObject({ concentration: "polymorph", form: { creature: { key: "bat" } } }));
  await waitFor(() => expect(screen.getByRole("tab", { name: "Polymorph - Bat" })).toHaveFocus());
});

test("from the Inventory, the popup closes and the tab of the form gets the focus", async () => {
  await openSheet(rogue());
  fireEvent.click(within(screen.getByRole("group", { name: "Features & traits" })).getByRole("button", { name: "Cloak of the Bat" }));
  const popup = within(await screen.findByRole("dialog", { name: "Inventory" }));
  fireEvent.click(button(popup));
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  expect(status()).toBe("Transformed: Bat. Cloak of the Bat −1 (0 left).");
  await waitFor(() => expect(screen.getByRole("tab", { name: "Polymorph - Bat" })).toHaveFocus());
});

test("at 0 hit points and in a form that cannot cast, the button is disabled with the reason, and the circle still works", async () => {
  await openSheet(withPlay(rogue(), { currentHp: 0 }));
  expect(button()).toHaveAttribute("aria-disabled", "true");
  expect(reason()).toBe("You cannot transform at 0 hit points.");
  fireEvent.click(button());
  fireEvent.click(document.querySelector('[data-features-box] [role="slider"][aria-label="Cloak of the Bat"]')!.firstElementChild!);
  expect(playNow()).toMatchObject({ spent: { [COUNT]: 1 } });
  expect(playNow().form).toBeUndefined();
  expect(reason()).toBe("You cannot transform at 0 hit points.");
  cleanup();
  await closeCharacter();
  await openSheet(inForm(rogue(), "wolf", { source: "polymorph" }));
  expect(reason()).toBe("You cannot cast spells in this form.");
});

test("with no use left the button is disabled, and a click that comes too late changes nothing", async () => {
  await openSheet(withPlay(rogue(), { spent: { [COUNT]: 1 } }));
  expect(reason()).toBe("Not enough uses.");
  const spent = withPlay(rogue(), { spent: { [COUNT]: 1 } });
  expect(applied(spent, itemFormChange(optionOf(spent)))).toMatchObject({ status: "", character: spent });
});

test("in Shapechange the cloak works, and the note says that the concentration of that form ended", () => {
  const dragon = inForm(rogue(17), "adult-red-dragon", { source: "shapechange", ownCast: true });
  const character = withPlay(dragon, { concentration: "shapechange" });
  expect(itemFormRefusal(sheetInForm(sheetOf(character)))).toBeNull();
  const bat = applied(character, itemFormChange(optionOf(character)));
  expect(bat.status).toBe("Transformed: Bat. Cloak of the Bat −1 (0 left). Concentration on Shapechange ended.");
  expect(applied(bat.character, undoChange(bat.undo!)).character.play).toEqual(character.play);
});

test("a second cloak has a second use", () => {
  const { character } = applied(rogue(), itemFormChange({ ...optionOf(rogue()), count: { id: COUNT, count: 2 } }));
  expect(character.play.spent).toEqual({ [COUNT]: 1 });
});

/** Holds the load of the creatures until the test ends it. */
function holdLoad() {
  const load = Promise.withResolvers<never>();
  vi.spyOn(engine2014(), "loadMonsters").mockReturnValue(load.promise);
  return load;
}

test("creatures that do not load spend nothing, and the toast says so", async () => {
  await openSheet(rogue());
  const load = holdLoad();
  fireEvent.click(button());
  load.reject(new Error("offline"));
  await waitFor(() => expect(document.querySelector(".ui-toast")).toHaveTextContent("The creatures could not load. Try again."));
  expect(playNow()).toMatchObject({ concentration: null, spent: {} });
});

test("a change of the play state during the load makes the click too late", async () => {
  await openSheet(rogue());
  const load = holdLoad();
  fireEvent.click(button());
  useCharacter.getState().sheetChange(({ entity, play }) => ({ entity, play: { ...play, currentHp: 0 } }));
  await act(async () => load.resolve(undefined as never));
  expect(playNow()).toMatchObject({ concentration: null, spent: {} });
  expect(playNow().form).toBeUndefined();
});

test("a cloak with uses set by hand only spends its use", async () => {
  const byHand = { amount: 1, options: [{ name: "Polymorph", cost: 1 }] };
  await openSheet(withFacts(rogue(), CLOAK, { uses: byHand }));
  fireEvent.click(button());
  expect(status()).toBe("Cloak of the Bat: Polymorph: 1 use spent, 0 left.");
  expect(playNow()).toMatchObject({ concentration: null, spent: { [COUNT]: 1 } });
  expect(playNow().form).toBeUndefined();
});
