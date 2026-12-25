// The setup of the tests of the Level up popup (ORC-600): a stored character open on its sheet with the real routes,
// and the parts of the popup. A test file that uses pickInDraft puts a spy on the module of createDraft.
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { expect, vi } from "vitest";
import { STANDARD_SCORES, setBaseScores } from "../engine/abilities.ts";
import { evaluationOf, optionsOf, type PlayedEntity } from "../engine/character-2014.ts";
import { addAClass } from "../engine/class-block.ts";
import type { Entity2014, StoredPlugin } from "../engine/engine-2014.ts";
import { character, type Picks, pick, played, withClassAt, withHitPoints } from "../engine/test-level-up.ts";
import { routes } from "../routes/routes.tsx";
import { createDraft } from "../state/builder-character.tsx";
import { addCharacter, flushAutosave, useCharacter } from "../state/character.ts";
import { named } from "../state/test-open-character.ts";
import { getCharacter, getDraft } from "../storage/characters.ts";

export { named, withHitPoints };

/** For afterEach: unmounts the app, and saves and closes the character. */
export async function closeApp() {
  cleanup();
  vi.restoreAllMocks();
  await flushAutosave();
  useCharacter.setState({ id: null, entity: null, play: null, custom: undefined, dirty: false, unsaved: false });
}

/** A Bard 2 with its average hit points. */
export const bard2 = () => withHitPoints(character("bard", 2), "bard", 2, "average", 5);

/** Stores the character and opens its page. `built` gives what the engine makes of the open character. */
export async function openPage(start: Entity2014 | PlayedEntity, path: "sheet" | "build" = "sheet", custom?: StoredPlugin) {
  const id = await addCharacter({ ...played(start), custom });
  const router = createMemoryRouter(routes, { initialEntries: [`/${path}/${id}`] });
  render(<RouterProvider router={router} />);
  await screen.findByRole("status", { name: "Save status" });
  return {
    id,
    router,
    built: () => evaluationOf(useCharacter.getState().entity!).built,
    record: () => getCharacter(id),
    draft: () => getDraft(id),
  };
}

export const levelUpButton = () => screen.getByRole<HTMLButtonElement>("button", { name: "Level up", hidden: true });

export const HIGHEST_LEVEL = "You cannot level up: level 20 is the highest level.";
export const NO_CLASS = "You cannot level up: choose a class in the character builder first.";

/** Checks that the Level up button is disabled, still takes the focus, and has the reason as its description. */
export function expectNoLevelUp(button: HTMLButtonElement, reason: string) {
  expect(button.getAttribute("aria-disabled")).toBe("true");
  expect(button.disabled).toBe(false);
  expect(document.getElementById(button.getAttribute("aria-describedby")!)?.textContent).toBe(reason);
}

/** The text of the tooltip that shows, or undefined. */
export const tooltip = () => document.querySelector(".ui-tooltip")?.textContent;

export const popup = () => screen.getByRole("dialog", { name: /^Level up: / });
export const popupClosed = () => waitFor(() => expect(screen.queryByRole("dialog", { name: /^Level up: / })).toBeNull());

/** Opens the popup from the sheet, on the page Class, and waits for the focus on the heading of the page. */
export async function openPopup() {
  act(() => levelUpButton().focus());
  fireEvent.click(levelUpButton());
  const dialog = await screen.findByRole("dialog", { name: /^Level up: / });
  await waitFor(() => expect(document.activeElement).toBe(heading()));
  return dialog;
}

/** Opens the popup from the sheet, and goes to the page Hit points. */
export async function openHitPoints() {
  await openPopup();
  press("Next: Hit points");
}

/** The heading of the open page. The title of the popup is a heading of the same level, before it. */
export const heading = () => within(popup()).getAllByRole("heading", { level: 2 })[1];
export const railNames = () =>
  within(within(popup()).getByRole("navigation", { name: "Pages" }))
    .getAllByRole("button")
    .map((step) => step.getAttribute("aria-label"));
export const press = (name: string) => fireEvent.click(within(popup()).getByRole("button", { name }));
/** Opens the page from the rail. Its step can have a mark: "Spells, choose 1". */
export const openStep = (page: string) =>
  fireEvent.click(within(within(popup()).getByRole("navigation", { name: "Pages" })).getByRole("button", { name: new RegExp(`^${page}(,|$)`) }));
export const openSummary = () => openStep("Summary");
/** The method of the hit points that is pressed, or undefined. */
export const method = () =>
  within(within(popup()).getByRole("group", { name: "Hit points of this level" })).queryByRole("button", { pressed: true })?.textContent;
export const hitPointMaximum = () => within(popup()).getByRole("group", { name: "Hit point maximum" }).textContent;

/**
 * The draft of the open popup. The test file calls `vi.mock("../state/builder-character.tsx", { spy: true })`, so the
 * last result of createDraft is that draft.
 */
export const lastDraft = () => (vi.mocked(createDraft).mock.results.at(-1) as { value: ReturnType<typeof createDraft> }).value;

/** Makes the picks in the draft of the open popup (lastDraft). */
export function pickInDraft(picks: Picks) {
  act(() =>
    lastDraft()
      .getState()
      .update((entity) => pick(entity, picks)),
  );
}

/** The character with the class at the level and the standard scores. */
export const hero = (classKey: string, level: number, picks: Picks = {}) =>
  setBaseScores(character(classKey, level, picks), "standard-scores", STANDARD_SCORES);

/** Opens the Summary of the next level of the character, with the picks in the draft (pickInDraft). */
export async function summaryOf(entity: Entity2014, picks: Picks = {}) {
  await openPage(entity);
  await openHitPoints();
  pickInDraft(picks);
  await openChanges();
}

/** Opens the Summary, and waits for the list of changes: it shows when the texts of the features are there. */
export async function openChanges() {
  openSummary();
  await screen.findByRole("region", { name: "Numbers" });
}

/** The text that a screen reader reads: without the parts that are hidden from it. */
export function read(element: Element) {
  const copy = element.cloneNode(true) as Element;
  for (const hidden of copy.querySelectorAll("[aria-hidden]")) hidden.remove();
  return copy.textContent!.replace(/\s+/g, " ").trim();
}

export const LORE: Picks = { "class/bard/levels/level-3/bard-college": ["college-of-lore"] };

// A character with two classes, and the class blocks of the builder.

/** The character with these ability scores, for the prerequisites of a second class. */
export const able = (entity: Entity2014, scores: Partial<typeof STANDARD_SCORES>) =>
  setBaseScores(entity, "standard-scores", { ...STANDARD_SCORES, ...scores });

/** The character with the class added, at the level. */
export function withClass(entity: Entity2014, classKey: string, level: number): Entity2014 {
  return withClassAt(addAClass(entity, classKey, optionsOf()), classKey, level);
}

export const fighterRogue = (fighter: number, rogue: number) => withClass(able(character("fighter", fighter), { str: 14, dex: 15 }), "rogue", rogue);
export const block = (name: string) => within(screen.getByRole("region", { name, hidden: true }));
export const blockButton = (name: string) => block(name).getByRole<HTMLButtonElement>("button", { name: `Level up ${name}`, hidden: true });

/** Opens the character on the step Class of the builder. */
export async function openBuilder(entity: Entity2014) {
  const page = await openPage(entity, "build");
  await act(() => page.router.navigate(`/build/${page.id}#class`));
  return page;
}

export async function openFromBlock(name: string) {
  act(() => blockButton(name).focus());
  fireEvent.click(blockButton(name));
  await screen.findByRole("dialog", { name: /^Level up: / });
}
