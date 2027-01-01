// The tab of a form on the sheet page (ORC-662, docs/design/wild-shape.md "The tab of the form", "The attacks", "Limited
// actions and traits", "Merged items" and "Features and traits in a replacing form"; docs/design/features-and-traits.md
// "The app tabs" and "The open tab").
import "fake-indexeddb/auto";
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { afterEach, beforeAll, expect, test, vi } from "vitest";
import { characterOf, type SavedCharacter } from "../engine/character-2014.ts";
import { loadEngine2014 } from "../engine/engine-2014.ts";
import { loadMonsters } from "../engine/monsters.ts";
import { setOrganization } from "../engine/organization.ts";
import { buildCharacter, strictCharacter } from "../engine/test-characters.ts";
import { inForm } from "../engine/test-form.ts";
import { setSeenForm } from "../forms/seen-forms.ts";
import { inventoryOf } from "../items/inventory.ts";
import { changeEquipped } from "../items/inventory-writes.ts";
import { routes } from "../routes/routes.tsx";
import { addCharacter, useCharacter } from "../state/character.ts";
import { FEATURES_TAB_KEY } from "../state/features-tab.ts";
import { useHomebrew } from "../state/homebrew.ts";
import { closeCharacter } from "../state/test-open-character.ts";
import { current, withItem } from "./test-inventory.tsx";

beforeAll(async () => {
  await loadEngine2014();
  await loadMonsters();
});
afterEach(async () => {
  cleanup();
  localStorage.clear();
  vi.restoreAllMocks();
  await closeCharacter();
});

const FORM = "Wild Shape - Wolf";
/** Druid 5 with a quarterstaff and a shield equipped, and the Wolf checked. */
const druid = () => {
  const character = strictCharacter("druid-5");
  return { ...character, entity: setSeenForm(character.entity, { key: "wolf", name: "Wolf" }, true) };
};
const wolf = (form: Parameters<typeof inForm>[2] = {}) => inForm(druid(), "wolf", form);
const ape = (character: SavedCharacter) => inForm(character, "giant-ape", { source: "polymorph" });

async function openSheet(character: SavedCharacter) {
  const id = await addCharacter(character);
  const show = () => render(<RouterProvider router={createMemoryRouter(routes, { initialEntries: [`/sheet/${id}`] })} />);
  show();
  await screen.findByRole("tab", { name: "All" });
  return { id, show };
}

const tab = (name: string) => screen.getByRole("tab", { name });
const openTab = (name: string) => fireEvent.click(tab(name));
const tabNames = () =>
  within(screen.getByRole("tablist", { name: "Features & traits" }))
    .getAllByRole("tab")
    .map((one) => one.textContent);
const selected = () => within(screen.getByRole("tablist", { name: "Features & traits" })).getByRole("tab", { selected: true });
const panel = () => within(screen.getByRole("tabpanel"));
const attacks = () => within(screen.getByRole("group", { name: "Attacks" }));
/** The names of the rows of the Attacks box; the row with the rest of a text has no number of its own. */
const attackRows = () =>
  attacks()
    .getAllByRole("row")
    .slice(1)
    .filter((row) => within(row).getAllByRole("cell").length > 1)
    .map((row) => within(row).getAllByRole("cell")[0]?.textContent);
const SRD = { homebrew: undefined };
const itemsNow = () => inventoryOf(characterOf(current(), SRD), SRD)!.items;
const formNow = () => useCharacter.getState().play?.form;

/** Makes the druid a Wolf in the popup of Wild Shape. */
async function transform() {
  fireEvent.click(screen.getByRole("button", { name: "Transform…" }));
  const popup = within(await screen.findByRole("dialog", { name: "Wild Shape" }));
  await waitFor(() => expect(popup.getByRole("button", { name: "Choose forms" })).toBeEnabled());
  fireEvent.click(popup.getByRole("button", { name: "Transform into Wolf" }));
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
}

test("the tab opens when the form starts, and the stored tab opens when it ends", async () => {
  const { id, show } = await openSheet(druid());
  openTab("Druid");
  await transform();
  expect(tabNames()).toEqual(["All", FORM, "Druid"]);
  expect(selected()).toHaveTextContent(FORM);
  expect(selected()).toHaveFocus();
  expect(JSON.parse(localStorage.getItem(FEATURES_TAB_KEY)!)).toEqual({ [id]: "class/druid" });
  fireEvent.click(panel().getByRole("button", { name: "Turn back" }));
  expect(tabNames()).toEqual(["All", "Druid"]);
  expect(selected()).toHaveTextContent("Druid");
  expect(selected()).toHaveFocus();
  // Undo of Turn back opens the tab again: it was the open one. A new sheet, as after a reload, has the stored tab.
  fireEvent.click(screen.getByRole("button", { name: "Undo" }));
  expect(selected()).toHaveTextContent(FORM);
  cleanup();
  show();
  await screen.findByRole("tab", { name: FORM });
  expect(selected()).toHaveTextContent("Druid");
});

test("Undo of a Transform gives the focus to the tab that opens", async () => {
  await openSheet(druid());
  openTab("Druid");
  await transform();
  const undo = screen.getByRole("button", { name: "Undo" });
  undo.focus();
  fireEvent.click(undo);
  expect(formNow()).toBeUndefined();
  expect(selected()).toHaveTextContent("Druid");
  expect(selected()).toHaveFocus();
});

test("a tab that the user opens in the form stays open when the form ends", async () => {
  await openSheet(wolf());
  fireEvent.click(screen.getByRole("button", { name: `${FORM}: show the stat block` }));
  expect(selected()).toHaveTextContent(FORM);
  expect(selected()).toHaveFocus();
  openTab("Druid");
  fireEvent.click(screen.getByRole("button", { name: "Turn back" }));
  expect(selected()).toHaveTextContent("Druid");
});

test("the tab is right after All in an order of the user, and the Organize mode has no tab of the form", async () => {
  const character = wolf();
  await openSheet({
    ...character,
    entity: setOrganization(character.entity, { userTabs: [{ id: "user/1", name: "Combat", items: [] }], tabRow: ["user/1", "class/druid"] }),
  });
  expect(tabNames()).toEqual(["All", FORM, "Combat", "Druid"]);
  openTab(FORM);
  fireEvent.click(screen.getByRole("button", { name: "Organize" }));
  expect(tabNames()).not.toContain(FORM);
  expect(selected()).toHaveTextContent("All");
});

test("the tab has the creature and its stat block from the skills on, with no Armor Class", async () => {
  await openSheet(wolf());
  openTab(FORM);
  expect(panel().getByRole("heading", { name: "Wolf" })).toBeInTheDocument();
  expect(panel().getByText("Medium beast, unaligned")).toBeInTheDocument();
  const text = screen.getByRole("tabpanel").textContent;
  expect(text).toContain("Skills Perception +3, Stealth +4");
  expect(text).not.toMatch(/Armor Class|Hit Points|Speed/);
  expect(panel().getByRole("link", { name: "Open in the Compendium" })).toHaveAttribute("href", "/compendium/monsters/srd/wolf");
});

test("the form of a homebrew beast stays on the sheet after the user deletes the beast", async () => {
  const MOTH = `{:orcpub.dnd.e5/monsters {:lantern-moth {:key :lantern-moth :name "Lantern Moth" :option-pack "Marsh Beasts" :size :small :type :beast}}}`;
  await useHomebrew.getState().load("Marsh Beasts.orcbrew", MOTH);
  const link = () => panel().getByRole("link", { name: "Open in the Compendium" }).getAttribute("href");
  await openSheet(inForm(druid(), "wolf", { of: { key: "lantern-moth", name: "Lantern Moth" } }));
  openTab("Wild Shape - Lantern Moth");
  await waitFor(() => expect(link()).toBe("/compendium/monsters/pack/Marsh%20Beasts/lantern-moth"));
  await act(() => useHomebrew.getState().remove("Marsh Beasts"));
  await waitFor(() => expect(link()).toBe("/compendium/monsters/srd/lantern-moth"));
  expect(panel().getByRole("heading", { name: "Lantern Moth" })).toBeInTheDocument();
  expect(screen.getByRole("tabpanel").textContent).toContain("Skills Perception +3, Stealth +4");
});

test("a check in 'Unmerged items' changes the sheet at once, and the closed line names the item", async () => {
  await openSheet(withItem(wolf(), "other-magic-items", "ring-of-protection", true));
  expect(screen.getByRole("button", { name: /^Armor class, 13/ })).toBeInTheDocument();
  const dexterity = () => within(screen.getByRole("group", { name: "Saving Throws" })).getAllByRole("listitem")[1]!.textContent;
  expect(dexterity()).toMatch(/^\+2.*Dexterity/);
  openTab(FORM);
  fireEvent.click(panel().getByRole("button", { name: "Unmerged items, closed" }));
  fireEvent.click(panel().getByRole("checkbox", { name: "Ring of Protection" }));
  expect(screen.getByRole("button", { name: /^Armor class, 14/ })).toBeInTheDocument();
  expect(dexterity()).toMatch(/^\+3.*Dexterity/);
  fireEvent.click(panel().getByRole("button", { name: "Unmerged items, open" }));
  expect(panel().getByRole("button", { name: "Unmerged items: Ring of Protection, closed" })).toBeInTheDocument();
});

test("a weapon has a row only when the form wears it", async () => {
  await openSheet(wolf());
  expect(attackRows()).toEqual(["Bite"]);
  expect(attacks().getByText(/^Reach 5 ft., one target\./)).toBeInTheDocument();
  openTab(FORM);
  fireEvent.click(panel().getByRole("button", { name: "Unmerged items, closed" }));
  fireEvent.click(panel().getByRole("checkbox", { name: "Quarterstaff" }));
  expect(attackRows()).toEqual(["Bite", expect.stringContaining("Quarterstaff")]);
});

test("an attack that cannot be read is a text under the table, and no row", async () => {
  await openSheet(wolf({ of: { actions: [{ name: "Claws", description: "A big swipe." }] } }));
  expect(attacks().queryByRole("table")).toBeNull();
  expect(attacks().getByText("A big swipe.", { exact: false }).textContent).toBe("Claws. A big swipe.");
});

test("a circle in the Attacks box and the one in the tab are one count", async () => {
  await openSheet(inForm(druid(), "giant-spider"));
  openTab("Wild Shape - Giant Spider");
  const inBox = () => attacks().getByRole("slider", { name: "Web" });
  fireEvent.keyDown(inBox(), { key: "ArrowRight" });
  expect(formNow()?.spent).toEqual({ Web: 1 });
  expect(inBox()).toHaveAttribute("aria-valuetext", "1 of 1 spent");
  expect(panel().getByRole("slider", { name: "Web" })).toHaveAttribute("aria-valuetext", "1 of 1 spent");
});

test("a merged item has its tag and works; a worn one, and one that is not equipped, have no tag", async () => {
  const staff = "item/magic-weapons/staff-of-fire";
  await openSheet(withItem(withItem(wolf(), "magic-weapons", "staff-of-fire", true), "other-magic-items", "potion-of-healing"));
  openTab("Items");
  const merged = () => screen.getAllByText("Merged");
  expect(merged()).toHaveLength(1);
  expect(merged()[0]?.closest("[data-merged]")?.textContent).toContain("Staff of Fire");
  fireEvent.click(panel().getByRole("button", { name: "Fireball: spend 3 charges, 10 left" }));
  expect(useCharacter.getState().play?.spent?.[staff]).toBe(3);
  openTab(FORM);
  fireEvent.click(panel().getByRole("button", { name: "Unmerged items, closed" }));
  fireEvent.click(panel().getByRole("checkbox", { name: "Staff of Fire" }));
  openTab("Items");
  expect(screen.queryByText("Merged")).toBeNull();
});

test("an entry that a merged item gives has the tag too, in All and in the tab Items", async () => {
  await openSheet(withItem(wolf(), "other-magic-items", "boots-of-speed", true));
  const boots = () => screen.getByText("Merged").closest("[data-merged]")?.textContent;
  expect(boots()).toContain("Boots of Speed");
  openTab("Items");
  expect(boots()).toContain("Boots of Speed");
});

test("a monk in a keeping form has the attacks of the creature and the unarmed strike", async () => {
  const monk = buildCharacter([
    ["monk", 3],
    ["druid", 4],
  ]);
  await openSheet(inForm(monk, "wolf"));
  expect(attackRows()).toEqual(["Bite", "Unarmed Strike"]);
  cleanup();
  await openSheet(inForm(monk, "wolf", { source: "polymorph" }));
  expect(attackRows()).toEqual(["Bite"]);
});

test("in a replacing form the entries are muted under one line, their uses work, and no item can be worn", async () => {
  const NO_FEATURES = "Your class features, race traits and feats have no effect in this form.";
  await openSheet(ape(withItem(strictCharacter("fighter-20"), "magic-weapons", "staff-of-fire", true)));
  expect(screen.getByRole("tabpanel").firstElementChild).toHaveTextContent(NO_FEATURES);
  const secondWind = panel().getByRole("slider", { name: /^Second Wind/ });
  expect(secondWind.closest("[data-no-effect]")).not.toBeNull();
  fireEvent.keyDown(secondWind, { key: "ArrowRight" });
  expect(Object.values(useCharacter.getState().play?.spent ?? {})).toEqual([1]);
  openTab("Items");
  expect(screen.queryByText(NO_FEATURES)).toBeNull();
  expect(screen.getByText("Merged")).toBeInTheDocument();
  openTab("Polymorph - Giant Ape");
  expect(screen.queryByText(NO_FEATURES)).toBeNull();
  expect(panel().getByText("Your items merge into this form and have no effect until you turn back.")).toBeInTheDocument();
  expect(panel().queryByRole("button", { name: /^Unmerged items/ })).toBeNull();
});

test("on a narrow sheet, the name of the token opens the tab of the form in Features", async () => {
  vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(390);
  const id = await addCharacter(wolf());
  render(<RouterProvider router={createMemoryRouter(routes, { initialEntries: [`/sheet/${id}`] })} />);
  fireEvent.click(await screen.findByRole("button", { name: `${FORM}: show the stat block` }));
  expect(tab("Features")).toHaveAttribute("aria-selected", "true");
  expect(tab(FORM)).toHaveFocus();
});

test("an item that the player takes off and equips again in the form is merged, and an item that is off is not in the list", async () => {
  await openSheet(withItem(wolf(), "other-magic-items", "ring-of-protection", true));
  openTab(FORM);
  fireEvent.click(panel().getByRole("button", { name: "Unmerged items, closed" }));
  fireEvent.click(panel().getByRole("checkbox", { name: "Ring of Protection" }));
  const ring = () => itemsNow().find(({ name }) => name === "Ring of Protection")!;
  act(() => void changeEquipped(SRD, ring(), false));
  expect(panel().queryByRole("checkbox", { name: "Ring of Protection" })).toBeNull();
  act(() => void changeEquipped(SRD, ring(), true));
  expect(panel().getByRole("checkbox", { name: "Ring of Protection" })).toHaveAttribute("aria-checked", "false");
  expect(formNow()?.unmerged).toEqual([]);
});
