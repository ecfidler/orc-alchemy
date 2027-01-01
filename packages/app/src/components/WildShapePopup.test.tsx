// The popup of Wild Shape on the sheet page (ORC-657, docs/design/wild-shape.md "The popup"): the button "Transform…", the
// list with its check mode, the panel, the bar, and the sheet changes of a check and of a Transform.
import "fake-indexeddb/auto";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { afterEach, beforeAll, expect, test, vi } from "vitest";
import type { SavedCharacter } from "../engine/character-2014.ts";
import { engine2014, loadEngine2014, type MonsterRecord2014 } from "../engine/engine-2014.ts";
import { loadMonsters } from "../engine/monsters.ts";
import { sheetOf } from "../engine/sheet.ts";
import { withSheetValue } from "../engine/sheet-value.ts";
import { buildCharacter, strictCharacter } from "../engine/test-characters.ts";
import { withPlay, withSpent } from "../engine/test-play.ts";
import { WILD_SHAPE_ID } from "../forms/circle.ts";
import { type SeenForm, seenForms, setSeenForm } from "../forms/seen-forms.ts";
import { routes } from "../routes/routes.tsx";
import { addCharacter, useCharacter } from "../state/character.ts";
import { useHomebrew } from "../state/homebrew.ts";
import { closeCharacter } from "../state/test-open-character.ts";
import { CharacterSheet } from "./CharacterSheet.tsx";
import { FormBar } from "./FormBar.tsx";
import { asPhone } from "./test-phone.ts";

vi.mock("../engine/monsters.ts", async (original) => {
  const module = await original<typeof import("../engine/monsters.ts")>();
  return { ...module, loadMonsters: vi.fn(module.loadMonsters) };
});

beforeAll(() => loadEngine2014());
afterEach(async () => {
  cleanup();
  vi.unstubAllGlobals();
  vi.mocked(loadMonsters).mockClear();
  await closeCharacter();
});

const MARSH_BEASTS = `{:orcpub.dnd.e5/monsters
 {:lantern-moth {:key :lantern-moth :name "Lantern Moth" :option-pack "Marsh Beasts" :size :small :type :beast}}}`;

const WOLF = { key: "wolf", name: "Wolf" };
const CAT = { key: "cat", name: "Cat" };
const MOTH = { key: "lantern-moth", name: "Lantern Moth" };
const EAGLE = { key: "giant-eagle", name: "Giant Eagle" };

/** A druid with these seen forms. */
const druid = (level: number, ...seen: SeenForm[]): SavedCharacter => {
  const character = buildCharacter([["druid", level]]);
  return { ...character, entity: seen.reduce((entity, form) => setSeenForm(entity, form, true), character.entity) };
};
/** Druid 5 with a quarterstaff and a shield, and the Wolf checked. */
const equipped = () => {
  const character = strictCharacter("druid-5");
  return { ...character, entity: setSeenForm(character.entity, WOLF, true) };
};

/** Opens the sheet of a character, and gives the first button "Transform…". */
async function openSheet(character: SavedCharacter) {
  const id = await addCharacter(character);
  render(<RouterProvider router={createMemoryRouter(routes, { initialEntries: [`/sheet/${id}`] })} />);
  return screen.findByRole("button", { name: "Transform…" });
}

/** Opens the popup, and waits for the creatures. */
async function openPopup(character: SavedCharacter) {
  const opener = await openSheet(character);
  opener.focus();
  fireEvent.click(opener);
  const dialog = await screen.findByRole("dialog", { name: "Wild Shape" });
  // While the creatures load, the button keeps its place and is disabled.
  await waitFor(() => expect(within(dialog).getByRole("button", { name: /^(Choose forms|Done)$/ })).toBeEnabled());
  return { opener, dialog, popup: within(dialog) };
}

type Popup = Awaited<ReturnType<typeof openPopup>>["popup"];
const row = (popup: Popup, name: string | RegExp) => popup.getByRole("button", { name });
const rowNames = (dialog: HTMLElement) => [...dialog.querySelectorAll("[data-form-row]")].map((node) => node.getAttribute("data-form-name"));
const transformButton = (popup: Popup) => popup.getByRole("button", { name: /^Transform into / });
/** The description of Transform: the requirements, and the cost or the reason. */
const hint = (popup: Popup) => document.getElementById(transformButton(popup).getAttribute("aria-describedby")!)!.textContent;
const seenNow = () => seenForms(useCharacter.getState().entity!);
const playNow = () => useCharacter.getState().play!;
const status = () => document.querySelector("[data-toast-status]")?.textContent;
const srd = (key: string) => engine2014().getRecord("monsters", key) as MonsterRecord2014;

test("a level 2 druid has the button in the All tab and in the tab Druid; a closed entry, and a sheet with no play, have none", async () => {
  await openSheet(druid(2));
  const box = within(screen.getByRole("group", { name: "Features & traits" }));
  fireEvent.click(box.getByRole("button", { name: "Wild Shape, open" }));
  expect(box.queryByRole("button", { name: "Transform…" })).toBeNull();
  fireEvent.click(box.getByRole("tab", { name: "Druid" }));
  fireEvent.click(box.getByRole("button", { name: "Wild Shape, closed" }));
  fireEvent.click(box.getByRole("button", { name: "Transform…" }));
  expect(await screen.findByRole("dialog", { name: "Wild Shape" })).toBeInTheDocument();
  cleanup();
  render(<CharacterSheet sheet={sheetOf(druid(2))} preview />);
  expect(screen.getAllByText("Wild Shape").length).toBeGreaterThan(0);
  expect(screen.queryByRole("button", { name: "Transform…" })).toBeNull();
});

test("the first open is in check mode with each box off; a check saves the Wolf, and after Done the list has only it", async () => {
  const { dialog, popup } = await openPopup(druid(5));
  expect(popup.getByText("Druid 5 · No flying speed")).toBeInTheDocument();
  expect(popup.getByRole("group", { name: "Duration" }).textContent).toBe("2 hours");
  expect(popup.getByRole("group", { name: "Max CR" }).textContent).toBe("1/2");
  expect(popup.getByText("Check the creatures that your character has seen.")).toBeInTheDocument();
  const boxes = popup.getAllByRole("checkbox", { name: /^Seen/ });
  expect(boxes.length).toBeGreaterThan(20);
  expect(boxes.every((box) => box.getAttribute("aria-checked") === "false")).toBe(true);
  fireEvent.click(popup.getByRole("checkbox", { name: "Seen: Wolf" }));
  expect(seenNow()).toEqual([WOLF]);
  // A click on a box does not select its row.
  expect(popup.getByRole("heading", { name: "Ape" })).toBeInTheDocument();
  const done = row(popup, "Done");
  done.focus();
  fireEvent.click(done);
  expect(rowNames(dialog)).toEqual(["Wolf"]);
  expect(popup.queryByRole("checkbox", { name: "Seen: Wolf" })).toBeNull();
  // The Ape is not in the list now, so the first row is selected.
  expect(popup.getByRole("heading", { name: "Wolf" })).toBeInTheDocument();
  expect(hint(popup)).toBe("Spends Wild Shape (2 of 2 left).");
  expect(row(popup, "Choose forms")).toHaveFocus();
});

test("Done keeps a selected form that is in the list, also when the search hides it, and the last one when no row shows", async () => {
  const { dialog, popup } = await openPopup(druid(5, CAT, WOLF));
  fireEvent.click(row(popup, "Choose forms"));
  fireEvent.click(row(popup, "Cat, Climbs, seen"));
  fireEvent.click(row(popup, "Done"));
  expect(popup.getByRole("heading", { name: "Cat" })).toBeInTheDocument();
  // The search hides the row of the Cat, but the Cat is still a seen form.
  fireEvent.click(row(popup, "Choose forms"));
  fireEvent.change(popup.getByRole("textbox", { name: "Search forms" }), { target: { value: "wolf" } });
  fireEvent.click(row(popup, "Done"));
  expect(rowNames(dialog)).toEqual(["Wolf"]);
  expect(popup.getByRole("heading", { name: "Cat" })).toBeInTheDocument();
  fireEvent.change(popup.getByRole("textbox", { name: "Search forms" }), { target: { value: "" } });
  fireEvent.click(row(popup, "Choose forms"));
  for (const name of ["Seen: Cat", "Seen: Wolf"]) fireEvent.click(popup.getByRole("checkbox", { name }));
  fireEvent.click(row(popup, "Done"));
  expect(rowNames(dialog)).toEqual([]);
  expect(popup.getByRole("heading", { name: "Cat" })).toBeInTheDocument();
});

test("a record whose seen forms are a text opens in check mode with each box off", async () => {
  const character = druid(5);
  const { popup } = await openPopup({ ...character, entity: withSheetValue(character.entity, "orc-alchemy.sheet/seen-forms", "wolf") });
  expect(row(popup, "Done")).toBeInTheDocument();
  const boxes = popup.getAllByRole("checkbox", { name: /^Seen/ });
  expect(boxes.length).toBeGreaterThan(20);
  expect(boxes.every((box) => box.getAttribute("aria-checked") === "false")).toBe(true);
});

test("a Brown Bear is under the closed heading of a druid 2; its requirement shows, and Transform works", async () => {
  const { dialog, popup } = await openPopup(druid(2));
  expect(rowNames(dialog)).not.toContain("Brown Bear");
  fireEvent.click(row(popup, /^Forms available at higher levels \(\d+\), closed$/));
  expect(rowNames(dialog)).toContain("Brown Bear");
  expect(rowNames(dialog)).not.toContain("Polar Bear");
  fireEvent.click(row(popup, "Brown Bear, Climbs, not seen"));
  fireEvent.click(popup.getByRole("checkbox", { name: "Seen" }));
  expect(hint(popup)).toBe("You do not meet the requirements for CR 1. Your highest is CR 1/4.Spends Wild Shape (2 of 2 left).");
  expect(transformButton(popup)).toBeEnabled();
  fireEvent.click(row(popup, "Owl, Flies, not seen"));
  expect(hint(popup)).toBe("You do not meet the requirements for flying speed. Allowed from druid level 8.Check this form as seen first.");
});

test("two movement buttons, a search with no result, and the form stays in the panel", async () => {
  const { dialog, popup } = await openPopup(druid(5));
  fireEvent.click(row(popup, "Flies"));
  fireEvent.click(row(popup, "Swims"));
  expect(row(popup, "Swims")).toHaveAttribute("aria-pressed", "true");
  // The search opens the group of the higher levels, with no chevron.
  expect(rowNames(dialog)).toEqual(["Flying Snake"]);
  expect(row(popup, "Flying Snake, Flies, Swims, not seen").textContent).toBe("Flying SnakeFliesSwims");
  fireEvent.change(popup.getByRole("textbox", { name: "Search forms" }), { target: { value: "zzz" } });
  expect(popup.getByText("No forms found.")).toBeInTheDocument();
  expect(popup.getByRole("heading", { name: "Ape" })).toBeInTheDocument();
});

test("a form that the player unchecks stays selected, and the empty list says what to do", async () => {
  const { dialog, popup } = await openPopup(druid(5, WOLF));
  fireEvent.click(popup.getByRole("checkbox", { name: "Seen" }));
  expect(rowNames(dialog)).toEqual([]);
  expect(popup.getByRole("heading", { name: "Wolf" })).toBeInTheDocument();
  expect(popup.getByText('This character has no seen forms. Select "Choose forms" to check the creatures that they have seen.')).toBeInTheDocument();
  expect(hint(popup)).toBe("Check this form as seen first.");
  expect(useCharacter.getState().entity!.values?.other ?? {}).toEqual({});
});

test("with no use left the reason is the uses, also for an unchecked form; with one use left a check makes Transform work", async () => {
  const { popup } = await openPopup(withSpent(druid(5), [WILD_SHAPE_ID, 2]));
  fireEvent.click(row(popup, "Wolf, not seen"));
  expect(transformButton(popup)).toBeDisabled();
  expect(hint(popup)).toBe("No uses of Wild Shape left. They come back after a short or long rest.");
  cleanup();
  await closeCharacter();
  const { popup: next } = await openPopup(withSpent(druid(5), [WILD_SHAPE_ID, 1]));
  fireEvent.click(row(next, "Wolf, not seen"));
  expect(transformButton(next)).toBeDisabled();
  fireEvent.click(next.getByRole("checkbox", { name: "Seen" }));
  expect(transformButton(next)).toBeEnabled();
  expect(hint(next)).toBe("Spends Wild Shape (1 of 2 left).");
});

test("at 0 hit points Transform says so", async () => {
  const { popup } = await openPopup(withPlay(druid(5, WOLF), { currentHp: 0 }));
  expect(transformButton(popup)).toBeDisabled();
  expect(hint(popup)).toBe("You cannot transform at 0 hit points.");
});

test("Transform closes the popup, spends a use and keeps the checked items; Undo puts it all back", async () => {
  const { popup } = await openPopup(equipped());
  fireEvent.click(row(popup, "Unmerged items, closed"));
  const items = within(popup.getByRole("group", { name: "Unmerged items" }));
  expect(items.getAllByRole("checkbox").map((box) => box.getAttribute("aria-checked"))).toEqual(["false", "false"]);
  fireEvent.click(items.getByRole("checkbox", { name: "Shield" }));
  fireEvent.click(row(popup, "Unmerged items, open"));
  expect(row(popup, "Unmerged items: Shield, closed")).toBeInTheDocument();
  expect(hint(popup)).toBe("Spends Wild Shape (2 of 2 left).");
  const before = playNow();
  fireEvent.click(transformButton(popup));
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  expect(screen.getByRole("tab", { name: "Wild Shape - Wolf" })).toHaveFocus();
  expect(status()).toBe("Transformed: Wolf. Wild Shape −1 (1 left).");
  expect(playNow().spent).toEqual({ [WILD_SHAPE_ID]: 1 });
  expect(playNow().form).toMatchObject({ source: "wild-shape", creature: { key: "wolf" }, unmerged: [expect.stringContaining("shield")] });
  fireEvent.click(screen.getByRole("button", { name: "Undo" }));
  expect(playNow()).toEqual(before);
  expect(status()).toBe("Wild Shape undone.");
});

test("a check takes the Undo of the last Transform away, and the popup opens at the current form", async () => {
  const { popup } = await openPopup(druid(5, CAT, WOLF));
  fireEvent.click(row(popup, "Cat, Climbs"));
  fireEvent.click(transformButton(popup));
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  expect(screen.getByRole("button", { name: "Undo" })).toBeInTheDocument();
  fireEvent.click(screen.getByRole("tab", { name: "Druid" }));
  fireEvent.click(screen.getByRole("button", { name: "Transform…" }));
  const again = within(await screen.findByRole("dialog", { name: "Wild Shape" }));
  expect(again.getByRole("heading", { name: "Cat" })).toBeInTheDocument();
  await waitFor(() => expect(row(again, "Cat, Climbs")).toHaveFocus());
  fireEvent.click(again.getByRole("checkbox", { name: "Seen" }));
  expect(screen.queryByRole("button", { name: "Undo", hidden: true })).toBeNull();
});

test("a druid 20 sees Unlimited, and spends nothing", async () => {
  const { popup } = await openPopup(druid(20, WOLF));
  expect(popup.getByRole("group", { name: "Uses" }).textContent).toBe("Unlimited");
  expect(hint(popup)).toBe("Your uses of Wild Shape are unlimited.");
});

test("without equipped items the bar has no line for them", () => {
  const nothing = () => {};
  render(<FormBar name="Wolf" items={[]} unmerged={[]} onUnmergedChange={nothing} unmet={[]} cost={{ line: "Free." }} refusal={null} onTransform={nothing} />);
  expect(screen.getAllByRole("button").map((button) => button.textContent)).toEqual(["Transform"]);
});

test("a pack creature has its pack in the panel; with the pack off its row stays, and the player can uncheck it", async () => {
  await useHomebrew.getState().load("Marsh Beasts.orcbrew", MARSH_BEASTS);
  const { dialog, popup } = await openPopup(druid(8, MOTH, WOLF));
  fireEvent.click(row(popup, "Lantern Moth"));
  expect(popup.getByText("From Marsh Beasts")).toBeInTheDocument();
  const link = () => popup.queryByRole("link", { name: "Open in the Compendium" });
  expect(link()).toHaveAttribute("href", "/compendium/monsters/pack/Marsh%20Beasts/lantern-moth");
  fireEvent.click(row(popup, "Wolf"));
  expect(link()).toHaveAttribute("href", "/compendium/monsters/srd/wolf");
  fireEvent.click(row(popup, "Lantern Moth"));
  expect(popup.getByRole("group", { name: "No challenge rating" })).toBeInTheDocument();
  await useHomebrew.getState().setPackEnabled("Marsh Beasts", false);
  const muted = await popup.findByRole("button", { name: "Lantern Moth (not in your content)" });
  expect(popup.getByText("This creature is not in your content. Turn its pack on in My Content to see its stat block.")).toBeInTheDocument();
  expect(link()).toBeNull();
  expect(transformButton(popup)).toBeDisabled();
  expect(hint(popup)).toBe("This creature is not in your content.");
  // In check mode Space unchecks it: the row goes, the form stays in the panel, and its checkbox gets the focus.
  fireEvent.click(row(popup, "Choose forms"));
  muted.focus();
  fireEvent.keyDown(row(popup, /^Lantern Moth/), { key: " " });
  expect(seenNow()).toEqual([WOLF]);
  expect(rowNames(dialog)).not.toContain("Lantern Moth");
  expect(popup.getByRole("heading", { name: "Lantern Moth" })).toBeInTheDocument();
  expect(popup.getByRole("checkbox", { name: "Seen" })).toHaveFocus();
  await useHomebrew.getState().remove("Marsh Beasts");
});

test("a sheet in a form does not load the monsters; a load that fails has Try again, and then the list shows", async () => {
  await loadMonsters();
  const wolf = engine2014().startForm({ ...druid(5).play, currentHp: 1 } as never, { source: "wild-shape", creature: srd("wolf") }).form;
  vi.mocked(loadMonsters).mockClear();
  const opener = await openSheet(withPlay(druid(5, EAGLE), { form: wolf }));
  expect(loadMonsters).not.toHaveBeenCalled();
  const { promise, reject } = Promise.withResolvers<void>();
  vi.mocked(loadMonsters).mockReturnValueOnce(promise);
  fireEvent.click(opener);
  const popup = within(await screen.findByRole("dialog", { name: "Wild Shape" }));
  expect(popup.getByRole("status").textContent).toBe("Loading creatures…");
  reject(new Error("no connection"));
  expect((await popup.findByRole("alert")).textContent).toBe("The creatures could not load: no connection");
  expect(popup.queryByRole("button", { name: /^Transform into/ })).toBeNull();
  fireEvent.click(row(popup, "Try again"));
  // Only the closed heading of the higher levels: nothing is selected, and the heading has the focus.
  const heading = await popup.findByRole("button", { name: "Forms available at higher levels (1), closed" });
  expect(popup.getByText("Select a form to read its stat block.")).toBeInTheDocument();
  expect(heading).toHaveFocus();
});

test("creatures that come while the menu Which spell is open leave the focus in the menu", async () => {
  await loadMonsters();
  await openSheet(druid(5));
  const { promise, resolve } = Promise.withResolvers<void>();
  vi.mocked(loadMonsters).mockReturnValueOnce(promise);
  fireEvent.click(screen.getByRole("button", { name: "Add condition" }));
  fireEvent.click(await screen.findByRole("menuitem", { name: "Transformed by a spell" }));
  const popup = within(await screen.findByRole("dialog", { name: "Transformed by a spell" }));
  expect(popup.getByRole("status").textContent).toBe("Loading creatures…");
  fireEvent.click(popup.getByRole("combobox", { name: "Which spell" }));
  const menu = await screen.findByRole("listbox");
  await waitFor(() => expect(menu).toContainElement(document.activeElement as HTMLElement));
  resolve();
  await popup.findByRole("textbox", { name: "Search forms", hidden: true });
  expect(menu).toContainElement(document.activeElement as HTMLElement);
});

test("on a phone the list and the form are two views, and the focus goes with the view", async () => {
  asPhone();
  const { popup } = await openPopup(druid(5, WOLF, CAT));
  expect(popup.queryByRole("heading", { name: "Wolf" })).toBeNull();
  fireEvent.click(row(popup, "Cat, Climbs"));
  expect(popup.getByRole("heading", { name: "Cat" })).toBeInTheDocument();
  expect(row(popup, "Back to the list")).toHaveFocus();
  fireEvent.click(row(popup, "Back to the list"));
  expect(row(popup, "Cat, Climbs")).toHaveFocus();
  expect(popup.queryByRole("button", { name: /^Transform into/ })).toBeNull();
});
