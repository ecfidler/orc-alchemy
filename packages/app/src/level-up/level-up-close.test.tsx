// The question before the Level up popup closes, with its list of picks, and the box of the Summary with the choices
// that are left (ORC-600, docs/design/level-up.md "Closing the popup" and "Choices that are left"). No page of the popup
// makes a pick yet, so each test puts its pick in the draft of the popup.
import "fake-indexeddb/auto";
import { answerConfirmDialog, confirmDialogOpen } from "@orc-alchemy/ui/testing";
import { act, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeAll, expect, test, vi } from "vitest";
import type { StoreApi } from "zustand";
import { STANDARD_SCORES, setBaseScores } from "../engine/abilities.ts";
import { engine, loadEngine } from "../engine/engine.ts";
import { addAClass } from "../engine/new-character.ts";
import { character, levelUp, type Picks, pick } from "../engine/test-level-up.ts";
import type { BuilderCharacter } from "../state/builder-character.tsx";
import { flushAutosave, useCharacter } from "../state/character.ts";
import { lostPicks } from "./lost-picks.tsx";
import {
  bard2,
  closeApp,
  heading,
  levelUpButton,
  named,
  openHitPoints,
  openPage,
  openPopup,
  popup,
  popupClosed,
  press,
  railNames,
  withHitPoints,
} from "./test-level-up-popup.tsx";

const made = vi.hoisted(() => ({ drafts: [] as StoreApi<BuilderCharacter>[] }));
vi.mock("../state/builder-character.tsx", async (original) => {
  const module = await original<typeof import("../state/builder-character.tsx")>();
  return {
    ...module,
    createDraft: (...args: Parameters<typeof module.createDraft>) => {
      const draft = module.createDraft(...args);
      made.drafts.push(draft);
      return draft;
    },
  };
});

beforeAll(() => loadEngine());
afterEach(closeApp);

/** Makes the picks in the draft of the open popup. */
const pickInDraft = (picks: Picks) =>
  act(() =>
    made.drafts
      .at(-1)!
      .getState()
      .update((entity) => pick(entity, picks)),
  );
const LORE: Picks = { "class/bard/levels/level-3/bard-college": ["college-of-lore"] };
const BARD_SPELLS = "class/bard/bard-spells-known";
const pressEscape = () => fireEvent.keyDown(document.activeElement ?? document.body, { key: "Escape" });
const question = () => screen.findByRole("alertdialog");

test("given no pick, when the user presses Escape, then the popup closes with no question, and the focus is on the Level up button", async () => {
  await openPage(bard2());
  await openHitPoints();
  // Hit points alone are not a pick.
  press("Roll or type");
  pressEscape();
  await popupClosed();
  expect(await confirmDialogOpen()).toBe(false);
  await waitFor(() => expect(document.activeElement).toBe(levelUpButton()));
  expect(useCharacter.getState().dirty).toBe(false);
});

test("given the pick College of Lore, when the user clicks the X, then the question shows with Continue focused, and Continue leaves the popup as it was", async () => {
  await openPage(named(bard2(), "Wren Calloway"));
  await openHitPoints();
  pickInDraft(LORE);
  press("Close");
  const asked = await question();
  expect(asked.textContent).toContain("Stop leveling up? Wren Calloway stays at level 2.");
  expect(asked.textContent).toContain("These picks will not be saved:");
  expect(within(asked).getByRole("listitem").textContent).toMatch(/: College of Lore$/);
  const go = within(asked).getByRole("button", { name: "Continue" });
  await waitFor(() => expect(document.activeElement).toBe(go));
  expect(go.dataset.variant).toBe("solid");
  await answerConfirmDialog("Continue");
  expect(heading().textContent).toBe("Hit points");
  pressEscape();
  expect(within(await question()).getByRole("listitem").textContent).toMatch(/: College of Lore$/);
});

test("given that question, when the user clicks Stop leveling up, then the popup closes, nothing is saved, and the next popup is new", async () => {
  const { record, draft, built } = await openPage(bard2());
  const saved = await record();
  await openHitPoints();
  pickInDraft(LORE);
  // The pick does not reach the open character, its record or its autosave draft.
  await flushAutosave();
  expect(built().levels.bard).toMatchObject({ "class-level": 2 });
  pressEscape();
  expect(await answerConfirmDialog("Stop leveling up")).toContain("Unnamed character stays at level 2.");
  await popupClosed();
  await waitFor(() => expect(document.activeElement).toBe(levelUpButton()));
  expect(await record()).toEqual(saved);
  expect(await draft()).toBeUndefined();
  await openPopup();
  pressEscape();
  await popupClosed();
});

test("given a Fighter 2 / Rogue 3 and a pick for Rogue 4, when the user presses Escape, then the question says the character level", async () => {
  const able = setBaseScores(character("fighter", 2), "standard-scores", { ...STANDARD_SCORES, dex: 15, str: 14 });
  let both = addAClass(engine(), able, "rogue");
  for (let n = 1; n < 3; n++) both = engine().addLevel(both, "rogue") as typeof both;
  await openPage(both);
  await openHitPoints();
  expect(within(popup()).getAllByRole("heading", { level: 2 })[0].textContent).toBe("Level up: Rogue 4");
  pickInDraft({ "class/rogue/levels/level-4/asi-or-feat": ["ability-score-improvement"] });
  pressEscape();
  expect((await question()).textContent).toContain("stays at level 5.");
});

test("a replacement with its two picks is in the list as Replaced: Sleep with Shatter, and one half is not", () => {
  const run = levelUp(character("bard", 2, { [BARD_SPELLS]: ["sleep", "charm-person"] }), "bard");
  const path = BARD_SPELLS.split("/");
  const draft = pick(engine().deselect(run.start, path, "sleep") as typeof run.start, { [BARD_SPELLS]: ["shatter"] });
  const list = (entity: typeof draft, next: string | null) => {
    const replacements = [{ kind: "spell" as const, path, old: "sleep", next }];
    const { choices, after } = run.show(entity, replacements);
    return lostPicks(choices, replacements, after.steps);
  };
  expect(list(draft, "shatter")).toEqual([{ name: "Replaced", text: "Sleep with Shatter" }]);
  expect(list(run.start, null)).toEqual([]);
});

test("the pick of a level has the name of its selection and the names of its options", () => {
  const { start, show } = levelUp(bard2(), "bard");
  const { choices, after } = show(pick(start, { ...LORE, [BARD_SPELLS]: ["shatter", "sleep"] }));
  expect(lostPicks(choices, [], after.steps)).toEqual([
    { name: "Bard College", text: "College of Lore" },
    { name: "Bard Spells Known", text: "Shatter, Sleep" },
  ]);
});

// The box of the Summary.

const box = () => within(popup()).queryByText(/^Still to choose/)?.textContent;

test("given no spell and no hit points picked, when the Summary opens, then the line names them, and Hit points opens its page", async () => {
  // A Bard 5 learns one spell.
  await openPage(withHitPoints(character("bard", 4), "bard", 2, "roll", 3));
  await openHitPoints();
  press("Next: Summary");
  expect(box()).toBe("Still to choose: Hit points, Spells. You can also choose later in the character builder.");
  // The page Spells has no UI yet, so its name is a text.
  const line = within(within(popup()).getByText(/^Still to choose/));
  expect(line.getAllByRole("button").map((button) => button.textContent)).toEqual(["Hit points"]);
  fireEvent.click(line.getByRole("button", { name: "Hit points" }));
  expect(heading().textContent).toBe("Hit points");
  expect(document.activeElement).toBe(heading());
});

test("given each choice of the level made and a choice open from before, when the Summary opens, then the box has only the line about earlier levels", async () => {
  await openPage(withHitPoints(character("barbarian", 4), "barbarian", 2, "average", 7));
  await openHitPoints();
  press("Average");
  expect(railNames()).toEqual(["Class", "Hit points", "Summary"]);
  press("Next: Summary");
  expect(box()).toBeUndefined();
  expect(within(popup()).getByText(/^Choices from earlier levels are still open/).textContent).toBe(
    "Choices from earlier levels are still open. Open the character builder",
  );
});

test("given a College of Lore pick, when the user clicks Open the character builder, then the question shows first", async () => {
  const { id, router } = await openPage(bard2());
  await openHitPoints();
  pickInDraft(LORE);
  press("Next: Summary");
  const link = () => within(popup()).getByRole("link", { name: "Open the character builder" });
  // The first step with a choice that was open before the level.
  const target = link().getAttribute("href")!;
  expect(target).toBe(`/build/${id}#background`);
  fireEvent.click(link());
  await answerConfirmDialog("Continue");
  expect(router.state.location.pathname).toBe(`/sheet/${id}`);
  fireEvent.click(link());
  expect(await answerConfirmDialog("Stop leveling up")).toContain("Stop leveling up?");
  await waitFor(() => expect(router.state.location.pathname + router.state.location.hash).toBe(target));
  await popupClosed();
});
