// The druid circle on the sheet page (ORC-660, docs/design/wild-shape.md "The cost buttons of a circle", "The limits of a
// circle" and "Pack features that change a form"): the fact Max CR, the cost buttons, the popup and Transform.
import "fake-indexeddb/auto";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { afterEach, beforeAll, expect, test } from "vitest";
import type { SavedCharacter } from "../engine/character-2014.ts";
import type { StoredMap } from "../engine/engine-2014.ts";
import { loadMonsters } from "../engine/monsters.ts";
import { sheetOf } from "../engine/sheet.ts";
import { toEdn } from "../engine/test-edn.ts";
import { inForm } from "../engine/test-form.ts";
import { withPlay, withSpent } from "../engine/test-play.ts";
import { WILD_SHAPE_ID } from "../forms/circle.ts";
import { setSeenForm } from "../forms/seen-forms.ts";
import { circleDruid, circlePlugin, contentOf, otherForm } from "../forms/test-circle.ts";
import { routes } from "../routes/routes.tsx";
import { addCharacter, useCharacter } from "../state/character.ts";
import { useHomebrew } from "../state/homebrew.ts";
import { closeCharacter } from "../state/test-open-character.ts";
import { STORM_FORMS, WEATHER_PACK } from "./builders/test-wild-shape-pack.ts";
import { CharacterSheet } from "./CharacterSheet.tsx";

beforeAll(() => loadMonsters());
afterEach(async () => {
  cleanup();
  await closeCharacter();
  await useHomebrew.getState().remove(WEATHER_PACK);
});

const druid = (level: number, limits: StoredMap = {}) => circleDruid(contentOf(circlePlugin(limits)), level);
const withWolf = (character: SavedCharacter): SavedCharacter => ({ ...character, entity: setSeenForm(character.entity, { key: "wolf", name: "Wolf" }, true) });

/** Opens the sheet of a character with the pack of the circle. */
async function openSheet(character: SavedCharacter, limits: StoredMap = {}, more: StoredMap = {}) {
  await useHomebrew.getState().load(`${WEATHER_PACK}.orcbrew`, toEdn(circlePlugin(limits, more)));
  const id = await addCharacter(character);
  render(<RouterProvider router={createMemoryRouter(routes, { initialEntries: [`/sheet/${id}`] })} />);
  await screen.findAllByRole("button", { name: "Transform…" });
}
const costButton = (name: string) => screen.getByRole("button", { name: new RegExp(`^${name}: (spend|choose a form,) `) });

/** Opens the popup with a button of the sheet, and waits for the creatures. */
async function openPopup(opener: HTMLElement) {
  opener.focus();
  fireEvent.click(opener);
  const dialog = await screen.findByRole("dialog", { name: "Wild Shape" });
  await waitFor(() => expect(within(dialog).getByRole("button", { name: /^(Choose forms|Done)$/ })).toBeEnabled());
  return within(dialog);
}
type Popup = Awaited<ReturnType<typeof openPopup>>;
const transformButton = (popup: Popup) => popup.getByRole("button", { name: /^Transform into / });
const hint = (popup: Popup) => document.getElementById(transformButton(popup).getAttribute("aria-describedby")!)!.textContent;
const playNow = () => useCharacter.getState().play!;
const status = () => document.querySelector("[data-toast-status]")?.textContent;

test("a druid 6 whose circle gives CR 2 from level 6 has the fact Max CR 2", async () => {
  const limits = { "~:limits": [{ "~:from": 6, "~:value": 2 }] };
  await openSheet(druid(6, limits), limits);
  const box = within(screen.getByRole("group", { name: "Features & traits" }));
  expect(box.getByText("Max CR").nextElementSibling?.textContent).toBe("2");
  const popup = await openPopup(screen.getByRole("button", { name: "Transform…" }));
  expect(popup.getByRole("group", { name: "Max CR" }).textContent).toBe("2");
});

test("the button of Storm Forms opens the popup at the Air Elemental and spends nothing; Transform spends 2 uses", async () => {
  await openSheet(withWolf(druid(10)));
  const popup = await openPopup(costButton("Storm Forms"));
  expect(playNow().spent).toEqual({});
  expect(popup.getByRole("heading", { name: "Air Elemental" })).toBeInTheDocument();
  expect(popup.getByRole("group", { name: "Circle of the Weathervane" })).toHaveTextContent("Air Elemental");
  expect(popup.getByText("From Circle of the Weathervane. You do not need to have seen it.")).toBeInTheDocument();
  expect(popup.queryByRole("checkbox", { name: "Seen" })).toBeNull();
  expect(hint(popup)).toBe("Spends 2 uses of Wild Shape (2 of 2 left).");
  fireEvent.click(transformButton(popup));
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  expect(status()).toBe("Transformed: Air Elemental. Wild Shape −2 (0 left).");
  expect(playNow()).toMatchObject({ spent: { [WILD_SHAPE_ID]: 2 }, form: { source: "wild-shape", creature: { key: "air-elemental" } } });
});

test("closing the popup gives the focus back to the cost button; the button of a feature with only the limit opens it as Transform does", async () => {
  await openSheet(withWolf(inForm(druid(10), "wolf")));
  fireEvent.click(screen.getByRole("tab", { name: "All" }));
  const storm = await openPopup(costButton("Storm Forms"));
  // The popup opens at the form of the feature, and not at the current one.
  expect(storm.getByRole("heading", { name: "Air Elemental" })).toBeInTheDocument();
  fireEvent.click(storm.getByRole("button", { name: "Close" }));
  await waitFor(() => expect(costButton("Storm Forms")).toHaveFocus());
  const drift = await openPopup(costButton("Drift Form"));
  expect(drift.getByRole("heading", { name: "Wolf" })).toBeInTheDocument();
  expect(playNow().spent).toEqual({});
});

test("Calm the Herd spends one use with no popup, also in the form of a Wolf, whose hit points stay", async () => {
  await openSheet(inForm(druid(10), "wolf", { currentHp: 4 }));
  fireEvent.click(screen.getByRole("tab", { name: "All" }));
  fireEvent.click(costButton("Calm the Herd"));
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(playNow()).toMatchObject({ spent: { [WILD_SHAPE_ID]: 1 }, form: { currentHp: 4, creature: { key: "wolf" } } });
});

test("with one use left the Air Elemental says how many it needs, and its cost button is disabled", async () => {
  await openSheet(withSpent(druid(10), [WILD_SHAPE_ID, 1]));
  expect(costButton("Storm Forms")).toHaveAttribute("aria-disabled", "true");
  const popup = await openPopup(screen.getByRole("button", { name: "Transform…" }));
  expect(popup.getByRole("heading", { name: "Air Elemental" })).toBeInTheDocument();
  expect(transformButton(popup)).toBeDisabled();
  expect(hint(popup)).toBe("This form requires 2 uses of Wild Shape. You have 1 left.");
});

test("an Air Elemental can take a new form: the popup opens at it, and at 0 hit points of a druid with no form Transform says so", async () => {
  await openSheet(inForm(druid(10), "air-elemental"));
  fireEvent.click(screen.getByRole("tab", { name: "All" }));
  const popup = await openPopup(screen.getByRole("button", { name: "Transform…" }));
  expect(popup.getByRole("heading", { name: "Air Elemental" })).toBeInTheDocument();
  expect(transformButton(popup)).toBeEnabled();
  cleanup();
  await closeCharacter();
  await openSheet(withPlay(druid(10), { currentHp: 0 }));
  expect(hint(await openPopup(costButton("Storm Forms")))).toBe("You cannot transform at 0 hit points.");
});

test("a form of the circle has no box in the check mode, and after Done with no seen form the list has it and says what to do", async () => {
  await openSheet(druid(10));
  const popup = await openPopup(costButton("Storm Forms"));
  expect(popup.getByRole("checkbox", { name: "Seen: Wolf" })).toBeInTheDocument();
  expect(popup.queryByRole("checkbox", { name: "Seen: Air Elemental" })).toBeNull();
  fireEvent.click(popup.getByRole("button", { name: "Done" }));
  expect(popup.getByRole("button", { name: "Air Elemental, Flies" })).toBeInTheDocument();
  expect(popup.getByText(/^This character has no seen forms\./)).toBeInTheDocument();
});

test("a Wolf that the circle gives from level 10 for 2 uses is an ordinary form at level 5: the box Seen and one use", async () => {
  const limits = { "~:other-forms": [otherForm("wolf", "Wolf", 10, 2)] };
  await openSheet(druid(5, limits), limits);
  const popup = await openPopup(screen.getByRole("button", { name: "Transform…" }));
  fireEvent.click(popup.getByRole("button", { name: "Wolf, not seen" }));
  fireEvent.click(popup.getByRole("checkbox", { name: "Seen" }));
  expect(popup.getByRole("checkbox", { name: "Seen" })).toHaveAttribute("aria-checked", "true");
  expect(hint(popup)).toBe("Spends Wild Shape (2 of 2 left).");
});

test("a seen Wolf that the circle gives now is a seen form: no check mode, and no text that says there is none", async () => {
  const limits = { "~:other-forms": [otherForm("wolf", "Wolf", 2, 1)] };
  await openSheet(withWolf(druid(5, limits)), limits);
  const popup = await openPopup(screen.getByRole("button", { name: "Transform…" }));
  expect(popup.getByRole("button", { name: "Choose forms" })).toBeInTheDocument();
  expect(popup.getByRole("heading", { name: "Wolf" })).toBeInTheDocument();
  expect(popup.queryByText(/^This character has no seen forms\./)).toBeNull();
});

test("a feature that gives forms for a cost that the player chooses opens the popup at one click, at the cost of its first form", async () => {
  const cost = { "~:orc-alchemy.content/cost": { "~:resource": "~:wild-shape", "~:amount": "~:choice" } };
  await openSheet(druid(10), {}, { "~:traits": [{ ...STORM_FORMS, ...cost }] });
  expect(costButton("Storm Forms")).toHaveAccessibleName("Storm Forms: choose a form, 2 Wild Shape, 2 left");
  const popup = await openPopup(costButton("Storm Forms"));
  expect(popup.getByRole("heading", { name: "Air Elemental" })).toBeInTheDocument();
  expect(playNow().spent).toEqual({});
});

test("a form of the circle that the content does not have is a muted row, and Transform says why", async () => {
  const limits = { "~:other-forms": [otherForm("fog-stag", "Fog Stag", 6, 1, "Storm Forms")] };
  await openSheet(druid(10, limits), limits);
  const popup = await openPopup(costButton("Storm Forms"));
  expect(popup.getByRole("button", { name: "Fog Stag (not in your content)" })).toHaveAttribute("aria-current", "true");
  expect(popup.getByText("From Circle of the Weathervane. You do not need to have seen it.")).toBeInTheDocument();
  expect(hint(popup)).toBe("This creature is not in your content.");
  expect(transformButton(popup)).toBeDisabled();
});

test("a sheet with no play has the fact and no button", () => {
  const content = contentOf(circlePlugin());
  render(<CharacterSheet sheet={sheetOf(circleDruid(content, 10), content)} preview />);
  expect(screen.getByText("Max CR").nextElementSibling?.textContent).toBe("3");
  expect(screen.queryByRole("button", { name: /spend/ })).toBeNull();
});
