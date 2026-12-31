// The forms from a spell on the sheet page (ORC-665, docs/design/wild-shape.md "Cast on yourself", "Transformed by a
// spell", "A new form in a form" and "A True Polymorph that lasts"): the buttons, the popup of each way, and what a
// Transform does to the sheet.
import "fake-indexeddb/auto";
import { pickOption } from "@orc-alchemy/ui/testing";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { afterEach, beforeAll, expect, test } from "vitest";
import type { SavedCharacter } from "../engine/character-2014.ts";
import { loadMonsters } from "../engine/monsters.ts";
import { buildCharacter, withPrepared } from "../engine/test-characters.ts";
import { inForm } from "../engine/test-form.ts";
import { spendSlots, withPlay } from "../engine/test-play.ts";
import { setSeenForm } from "../forms/seen-forms.ts";
import { routes } from "../routes/routes.tsx";
import { addCharacter, useCharacter } from "../state/character.ts";
import { closeCharacter } from "../state/test-open-character.ts";

beforeAll(() => loadMonsters());
afterEach(async () => {
  cleanup();
  await closeCharacter();
});

const druid = (level = 7) => withPrepared(buildCharacter([["druid", level]]), "Druid", "polymorph", "animal-shapes", "shapechange");
const fighter = () => buildCharacter([["fighter", 9]]);
const playNow = () => useCharacter.getState().play!;
const status = () => document.querySelector("[data-toast-status]")?.textContent;
const press = (name: string | RegExp, of = within(document.body)) => fireEvent.click(of.getByRole("button", { name }));
type Queries = ReturnType<typeof within>;
const transform = (popup: Queries) => popup.getByRole("group", { name: /^Transform into / });
const hint = (button: HTMLElement) => document.getElementById(button.getAttribute("aria-describedby")!)!.textContent;
const openTab = () => document.querySelector('[data-features-box] [role="tab"][aria-selected="true"]');

async function openSheet(character: SavedCharacter) {
  const id = await addCharacter(character);
  render(<RouterProvider router={createMemoryRouter(routes, { initialEntries: [`/sheet/${id}`] })} />);
  await screen.findByRole("group", { name: "Features & traits" });
}

/** Opens the Spells panel at a spell of the druid. */
async function openSpell(character: SavedCharacter, name: string) {
  await openSheet(character);
  press("All spells");
  const panel = within(await screen.findByRole("dialog", { name: "Spells" }));
  press(new RegExp(`^${name}(Concentration)?$`), panel);
  return within(await panel.findByRole("region", { name }));
}

/** The popup, when its creatures are there. */
async function popupOf(name: string) {
  const popup = within(await screen.findByRole("dialog", { name }));
  await popup.findByRole("textbox", { name: "Search forms" });
  return popup;
}
const noDialog = () => waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());

test("Cast on yourself opens the popup, asks before Bless ends, and Transform closes it and the panel", async () => {
  const before = withPlay(druid(), { concentration: "bless" });
  const view = await openSpell(before, "Polymorph");
  press("Cast on yourself", view);
  const popup = await popupOf("Polymorph");
  expect(popup.getByText("4th-level spell, on yourself")).toBeInTheDocument();
  expect(popup.getByRole("group", { name: "Max CR" }).textContent).toBe("7");
  // No check mode, no checkbox for an item or "Seen", and no menu of types: each form is a beast.
  expect(popup.queryByRole("button", { name: /Choose forms|Done/ })).toBeNull();
  expect(popup.queryByRole("checkbox")).toBeNull();
  expect(popup.queryByRole("combobox")).toBeNull();
  expect(popup.getByText("Your items merge into this form and have no effect until you turn back.")).toBeInTheDocument();
  press(/^Giant Ape/, popup);
  const button = popup.getByRole("button", { name: "Transform into Giant Ape" });
  expect(hint(button)).toBe("4th-level slot · 1 left");
  fireEvent.click(button);
  const question = within(await screen.findByRole("dialog", { name: "Cast Polymorph?" }));
  press("Cancel", question);
  await waitFor(() => expect(screen.queryByRole("dialog", { name: "Cast Polymorph?" })).toBeNull());
  expect(playNow().slotsSpent.regular).toEqual({});
  fireEvent.click(button);
  press("Cast and end Bless", within(await screen.findByRole("dialog", { name: "Cast Polymorph?" })));
  await noDialog();
  expect(status()).toBe("Transformed: Giant Ape. 4th-level slots −1 (0 left).");
  expect(playNow()).toMatchObject({ concentration: "polymorph", slotsSpent: { regular: { 4: 1 } }, form: { source: "polymorph", ownCast: true } });
  expect(openTab()?.textContent).toBe("Polymorph - Giant Ape");
  await waitFor(() => expect(openTab()).toHaveFocus());
  press("Undo");
  expect(status()).toBe("Polymorph undone.");
  expect(playNow()).toMatchObject({ concentration: "bless", slotsSpent: { regular: {} } });
  expect(playNow().form).toBeUndefined();
});

test("a popup that is closed spends nothing, and the panel stays open with the focus on the button", async () => {
  const view = await openSpell(druid(), "Polymorph");
  const opener = view.getByRole("button", { name: "Cast on yourself" });
  opener.focus();
  fireEvent.click(opener);
  await popupOf("Polymorph");
  fireEvent.keyDown(document.activeElement!, { key: "Escape" });
  await waitFor(() => expect(screen.queryByRole("dialog", { name: "Polymorph" })).toBeNull());
  expect(screen.getByRole("dialog", { name: "Spells" })).toBeInTheDocument();
  await waitFor(() => expect(opener).toHaveFocus());
  expect(playNow()).toMatchObject({ concentration: null, slotsSpent: { regular: {} } });
});

test("with each slot spent the second button still opens the popup, where Transform is disabled with the reason of Cast", async () => {
  const view = await openSpell(spendSlots(druid(), [4, 1]), "Polymorph");
  expect(view.getByRole("button", { name: "No slots left" })).toBeDisabled();
  press("Cast on yourself", view);
  const popup = await popupOf("Polymorph");
  const button = popup.getByRole("button", { name: /^Transform into / });
  expect(button).toBeDisabled();
  expect(hint(button)).toBe("4th-level slot · none left");
});

test("Transform has the menu of Cast, and a pick spends the slot of that level", async () => {
  const view = await openSpell(spendSlots(druid(9), [4, 3]), "Polymorph");
  press("Cast on yourself", view);
  const popup = await popupOf("Polymorph");
  press(/^Giant Ape/, popup);
  const main = within(transform(popup)).getByRole("button", { name: "Transform" });
  expect(main).toBeDisabled();
  expect(hint(main)).toBe("No 4th-level slot left. Pick a higher level.");
  press("Cast at a higher level", popup);
  fireEvent.click(await screen.findByRole("menuitem", { name: /^5th level/ }));
  await noDialog();
  expect(status()).toBe("Transformed: Giant Ape. 5th-level slots −1 (0 left).");
  expect(playNow().slotsSpent.regular).toEqual({ 4: 3, 5: 1 });
});

test("in a form that cannot cast, the second button is disabled with the reason", async () => {
  const view = await openSpell(inForm(druid(), "wolf"), "Polymorph");
  expect(view.getByRole("button", { name: "Cast on yourself" })).toHaveAccessibleDescription("You cannot cast spells in Wild Shape before druid level 18.");
});

test("Animal Shapes says 'too', and a spell that gives no form has no second button", async () => {
  const view = await openSpell(druid(15), "Animal Shapes");
  expect(view.getByRole("button", { name: "Cast on yourself too" })).toBeEnabled();
  press("Close");
  await noDialog();
  cleanup();
  const other = await openSpell(withPrepared(druid(), "Druid", "moonbeam"), "Moonbeam");
  expect(other.queryByRole("button", { name: /yourself/ })).toBeNull();
});

test("Cast of Shapechange opens the popup with the seen forms and closed headings; Change form costs nothing and keeps the hit points", async () => {
  const seen = [
    { key: "adult-red-dragon", name: "Adult Red Dragon" },
    { key: "adult-white-dragon", name: "Adult White Dragon" },
    { key: "wolf", name: "Wolf" },
  ];
  const character = druid(17);
  const entity = seen.reduce((next, form) => setSeenForm(next, form, true), character.entity);
  const view = await openSpell({ ...character, entity }, "Shapechange");
  expect(view.queryByRole("button", { name: /yourself/ })).toBeNull();
  press("Cast", view);
  const popup = await popupOf("Shapechange");
  expect(playNow().concentration).toBeNull();
  expect(popup.getByText("Select a form to read its stat block.")).toBeInTheDocument();
  expect(popup.getAllByRole("heading", { level: 3 }).map((heading) => heading.textContent)).toEqual(["CR 17 (1)", "CR 13 (1)", "CR 1/4 (1)"]);
  await waitFor(() => expect(popup.getByRole("button", { name: "CR 17 (1), closed" })).toHaveFocus());
  await pickOption(popup.getByRole("combobox", { name: "Creature type" }), "Dragon");
  expect(popup.queryByRole("button", { name: "Wolf" })).toBeNull();
  press(/^Adult Red Dragon/, popup);
  press("Transform into Adult Red Dragon", popup);
  await noDialog();
  expect(status()).toBe("Transformed: Adult Red Dragon. 9th-level slots −1 (0 left).");
  expect(playNow()).toMatchObject({ concentration: "shapechange", form: { source: "shapechange", ownCast: true } });

  press("Change form");
  const change = await popupOf("Shapechange");
  await waitFor(() => expect(change.getByRole("button", { name: /^Adult Red Dragon/ })).toHaveFocus());
  press("CR 13 (1), closed", change);
  press(/^Adult White Dragon/, change);
  const button = change.getByRole("button", { name: "Transform into Adult White Dragon" });
  expect(hint(button)).toBe("Shapechange is on. You may change forms as an action with no additional cost.");
  fireEvent.click(button);
  await noDialog();
  expect(status()).toBe("Transformed: Adult White Dragon.");
  expect(playNow()).toMatchObject({ concentration: "shapechange", slotsSpent: { regular: { 9: 1 } }, form: { creature: { key: "adult-white-dragon" } } });
  press("Undo");
  expect(status()).toBe("Change undone.");
  expect(playNow().form?.creature.key).toBe("adult-red-dragon");
});

test("the last entry of Add condition is Transformed by a spell; it starts at Polymorph, and another spell has a new list", async () => {
  await openSheet(fighter());
  press("Add condition");
  const entries = await screen.findAllByRole("menuitem");
  expect(entries.at(-1)?.textContent).toBe("Transformed by a spell");
  expect(entries.at(-2)?.textContent).toBe("Exhaustion");
  fireEvent.click(entries.at(-1)!);
  const popup = await popupOf("Transformed by a spell");
  expect(popup.getByText("Fighter 9")).toBeInTheDocument();
  const which = popup.getByRole("combobox", { name: "Which spell" });
  expect(which.textContent).toBe("Polymorph");
  press(/^Giant Ape/, popup);
  expect(hint(popup.getByRole("button", { name: "Transform into Giant Ape" }))).toBe("This does not use a spell slot.");

  await pickOption(which, "True Polymorph");
  expect(popup.getByText("Select a form to read its stat block.")).toBeInTheDocument();
  expect(popup.getByRole("combobox", { name: "Creature type" })).toBeInTheDocument();
  await pickOption(which, "Animal Shapes");
  expect(popup.getByRole("group", { name: "Max size" }).textContent).toBe("Large");
  await pickOption(which, "Polymorph");
  press(/^Giant Ape/, popup);
  press("Transform into Giant Ape", popup);
  await noDialog();
  expect(status()).toBe("Transformed: Giant Ape.");
  expect(playNow()).toMatchObject({ concentration: null, slotsSpent: { regular: {} }, form: { source: "polymorph" } });
  expect(playNow().form).not.toHaveProperty("ownCast");
  // The next open starts at the first spell again.
  press("Add condition");
  fireEvent.click(await screen.findByRole("menuitem", { name: "Transformed by a spell" }));
  expect((await popupOf("Transformed by a spell")).getByRole("combobox", { name: "Which spell" }).textContent).toBe("Polymorph");
});

test("Keep the form without concentration takes the mark and the button away, and the focus goes to Turn back", async () => {
  const golem = inForm(druid(17), "iron-golem", { source: "true-polymorph", ownCast: true });
  await openSheet(withPlay(golem, { concentration: "true-polymorph" }));
  fireEvent.click(screen.getByRole("tab", { name: "True Polymorph - Iron Golem" }));
  const keep = screen.getByRole("button", { name: "Keep the form without concentration" });
  expect(keep).toHaveAccessibleDescription("For a True Polymorph that you concentrated on for the full hour. The form then lasts until it is dispelled.");
  keep.focus();
  fireEvent.click(keep);
  expect(status()).toBe("Concentration on True Polymorph ended.");
  expect(playNow()).toMatchObject({ concentration: null, form: { lasting: true } });
  expect(screen.queryByRole("button", { name: "Keep the form without concentration" })).toBeNull();
  expect(document.activeElement?.textContent).toBe("Turn back");
  press("Undo");
  expect(status()).toBe("Concentrating on True Polymorph.");
  expect(playNow().concentration).toBe("true-polymorph");
});
