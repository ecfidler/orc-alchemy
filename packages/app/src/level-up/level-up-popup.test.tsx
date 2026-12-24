// The Level up button, the frame of the popup, the end and the page Hit points (ORC-600, docs/design/level-up.md).
import "fake-indexeddb/auto";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { notBusy } from "@orc-alchemy/ui/testing";
import { act, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeAll, expect, test, vi } from "vitest";
import { openSheetPanel } from "../components/test-sheet-panel.ts";
import { STANDARD_SCORES, setBaseScores } from "../engine/abilities.ts";
import { storedHitPoints } from "../engine/classes.ts";
import { CUSTOM_PACK } from "../engine/custom.ts";
import { engine, loadEngine, type StrictEntity } from "../engine/engine.ts";
import { newCharacter } from "../engine/new-character.ts";
import { character, pick } from "../engine/test-level-up.ts";
import { flushAutosave, useCharacter } from "../state/character.ts";
import {
  bard2,
  closeApp,
  expectNoLevelUp,
  HIGHEST_LEVEL,
  heading,
  hitPointMaximum,
  levelUpButton,
  method,
  NO_CLASS,
  openHitPoints,
  openPage,
  openPopup,
  openSummary,
  popup,
  popupClosed,
  press,
  railNames,
  tooltip,
  withHitPoints,
} from "./test-level-up-popup.tsx";

beforeAll(() => loadEngine());
afterEach(closeApp);

const HP = (classKey: string, level: number) => ["class", classKey, "levels", `level-${level}`, "hit-points"];
const stored = (classKey: string, level: number) => storedHitPoints(useCharacter.getState().entity!, HP(classKey, level));

// The Level up button, on the sheet.

test("when the sheet of a Bard 2 opens, then the action row has Rest, Level up, Edit and Export, in this order", async () => {
  await openPage(bard2());
  const row = levelUpButton().parentElement!;
  expect([...row.querySelectorAll("button, a")].map((part) => part.textContent)).toEqual(["Rest", "Level up", "Edit", "Export"]);
});

test("when the user clicks Level up, then the button is busy until the popup shows", async () => {
  await openPage(bard2());
  fireEvent.click(levelUpButton());
  expect(levelUpButton().getAttribute("aria-busy")).toBe("true");
  expect(screen.queryByRole("dialog")).toBeNull();
  await screen.findByRole("dialog", { name: "Level up: Bard 3" });
  expect(levelUpButton().hasAttribute("aria-busy")).toBe(false);
});

test("when the user opens the sheet panel of the builder, then it has no Level up button", async () => {
  await openPage(bard2(), "build");
  const panel = await openSheetPanel();
  expect(within(panel).queryByRole("button", { name: /Level up/ })).toBeNull();
});

test("given a character at level 20, when the pointer is on Level up, then the tooltip gives the reason, and a click opens nothing", async () => {
  await openPage(character("fighter", 20));
  expectNoLevelUp(levelUpButton(), HIGHEST_LEVEL);
  fireEvent.pointerEnter(levelUpButton(), { pointerType: "mouse" });
  expect(tooltip()).toBe(HIGHEST_LEVEL);
  fireEvent.click(levelUpButton());
  expect(screen.queryByRole("dialog")).toBeNull();
});

test("given a character with no class, when the user taps Level up, then the tooltip says to choose a class first", async () => {
  await openPage(newCharacter(engine()));
  expectNoLevelUp(levelUpButton(), NO_CLASS);
  expect(tooltip()).toBeUndefined();
  fireEvent.click(levelUpButton());
  expect(tooltip()).toBe(NO_CLASS);
  expect(screen.queryByRole("dialog")).toBeNull();
});

test("given a character whose only class is of a pack that is not loaded, then the reason is that it has no class", async () => {
  await openPage(JSON.parse(JSON.stringify(character("fighter", 1)).replaceAll("fighter", "rune-knight")));
  expectNoLevelUp(levelUpButton(), NO_CLASS);
});

test("when a Fighter 19 levels up to 20, then the focus is on Level up, the same element, which is disabled", async () => {
  await openPage(character("fighter", 19));
  const button = levelUpButton();
  expect(button.getAttribute("aria-disabled")).toBeNull();
  await openPopup();
  press("Next: Hit points");
  openSummary();
  press("Level up");
  await popupClosed();
  await waitFor(() => expect(document.activeElement).toBe(button));
  expect(levelUpButton()).toBe(button);
  expectNoLevelUp(button, HIGHEST_LEVEL);
});

// The frame and the pages.

test("when the user clicks Level up on the sheet, then the popup opens with the class and the level in its title, and the focus is on the page heading", async () => {
  await openPage(bard2());
  const dialog = await openPopup();
  expect(within(dialog).getAllByRole("heading", { level: 2 })[0].textContent).toBe("Level up: Bard 3");
  expect(heading().textContent).toBe("Class");
});

test("when a Barbarian 4 levels up, then the pages are Class, Hit points and Summary", async () => {
  await openPage(withHitPoints(character("barbarian", 4), "barbarian", 2, "average", 7));
  await openHitPoints();
  // Level 3 has no hit points, so nothing is picked.
  expect(railNames()).toEqual(["Class", "Hit points, choose 1", "Summary"]);
});

test("when the user clicks Next, Back or a step of the rail, then the focus is on the heading of that page", async () => {
  await openPage(character("barbarian", 4));
  await openPopup();
  expect(within(popup()).getByRole<HTMLButtonElement>("button", { name: "Back" }).disabled).toBe(true);
  press("Next: Hit points");
  press("Next: Summary");
  expect(heading().textContent).toBe("Summary");
  expect(document.activeElement).toBe(heading());
  press("Back");
  expect(heading().textContent).toBe("Hit points");
  expect(document.activeElement).toBe(heading());
  act(() => within(popup()).getByRole("button", { name: "Summary" }).focus());
  press("Summary");
  expect(document.activeElement).toBe(heading());
  // The step of the page that is open goes to its heading too.
  act(() => within(popup()).getByRole("button", { name: "Summary" }).focus());
  press("Summary");
  expect(document.activeElement).toBe(heading());
});

test("when the user moves between the pages, then the hit points stay", async () => {
  await openPage(bard2());
  await openHitPoints();
  press("Roll or type");
  fireEvent.change(within(popup()).getByRole("textbox", { name: "Hit points from the d8" }), { target: { value: "8" } });
  openSummary();
  press("Hit points");
  expect(method()).toBe("Roll or type");
  expect(hitPointMaximum()).toMatch(/→ to 24$/);
});

// The draft and the end.

test("while the popup is open, the open character, its record and its autosave draft do not change", async () => {
  const { record, draft } = await openPage(bard2());
  const [open, saved] = [useCharacter.getState(), await record()];
  await openHitPoints();
  press("Roll or type");
  await flushAutosave();
  expect(useCharacter.getState()).toBe(open);
  expect(await record()).toEqual(saved);
  expect(await draft()).toBeUndefined();
});

test("when the user clicks Level up on the Summary, then the character gets the level as one sheet change, and the focus is on the Level up button", async () => {
  const { built, record } = await openPage(bard2());
  await openHitPoints();
  expect(hitPointMaximum()).toMatch(/^Hit point maximum15→ to 21$/);
  openSummary();
  const entities: unknown[] = [];
  const stop = useCharacter.subscribe((now, last) => now.entity !== last.entity && entities.push(now.entity));
  press("Level up");
  stop();
  await popupClosed();
  expect(entities).toHaveLength(1);
  expect(built()).toMatchObject({ levels: { bard: { "class-level": 3 } }, "max-hit-points": 21 });
  await waitFor(() => expect(document.activeElement).toBe(levelUpButton()));
  // A sheet change: the status stays Saved, and the record saves after the short delay.
  expect(screen.getByRole("status", { name: "Save status" }).textContent).toBe("Saved");
  await waitFor(async () => expect((await record())?.entity).toEqual(useCharacter.getState().entity), { timeout: 2000 });
});

test("the end saves the custom content of the character with the level", async () => {
  const pack = { "~:orcpub.dnd.e5/feats": { "~:x-custom": { "~:key": "~:x-custom", "~:name": "X", "~:option-pack": CUSTOM_PACK, "~:description": "X" } } };
  const human = pick(bard2(), { race: ["human"], "race/human/variant": ["variant-human"] });
  const entity = engine().select(human, ["feats"], "x-custom", { homebrew: { [CUSTOM_PACK]: pack } }) as StrictEntity;
  const { record } = await openPage(entity, "sheet", pack);
  const saved = (await record())!;
  await openHitPoints();
  openSummary();
  press("Level up");
  await flushAutosave();
  const level3 = withHitPoints(engine().addLevel(entity, "bard", { homebrew: { [CUSTOM_PACK]: pack } }) as StrictEntity, "bard", 3, "average", 5);
  expect(await record()).toEqual({ ...saved, entity: level3, custom: pack, updatedAt: expect.any(String) });
});

test("given a Bard 3 with choices left, when the user clicks Level up, then the builder marks them", async () => {
  const { router, id, built } = await openPage(bard2());
  await openHitPoints();
  openSummary();
  press("Level up");
  expect(built().levels.bard["class-level"]).toBe(3);
  act(() => void router.navigate(`/build/${id}`));
  // A Bard 1 has 2 cantrips and 4 spells, and a Bard 3 has 6 spells: none is picked here.
  expect(await screen.findByRole("button", { name: "Spells, choose 8" })).toBeTruthy();
});

// The page Hit points.

test("given a Bard 1, when the page opens for level 2, then Average is picked, and the roll and the field are disabled", async () => {
  await openPage(character("bard", 1));
  await openHitPoints();
  expect(method()).toBe("Average");
  expect(within(popup()).getByRole<HTMLButtonElement>("button", { name: "Roll a d8" }).disabled).toBe(true);
  expect(within(popup()).getByRole<HTMLInputElement>("textbox", { name: "Hit points from the d8" }).disabled).toBe(true);
});

const rows = () =>
  within(popup())
    .getAllByRole("definition")
    .map((cell) => `${cell.previousElementSibling?.textContent}: ${cell.textContent}`);

test("given a Bard 2 whose level 2 has the average, when the page opens, then Average is picked and the row From the d8 says 5", async () => {
  await openPage(bard2());
  await openHitPoints();
  expect(method()).toBe("Average");
  expect(rows()).toEqual(["From the d8: 5", "Constitution: +1"]);
});

test("given a Bard 2 whose level 2 was rolled, when the page opens, then nothing is picked and the step has the mark 1", async () => {
  await openPage(withHitPoints(character("bard", 2), "bard", 2, "roll", 3));
  await openHitPoints();
  expect(method()).toBeUndefined();
  expect(rows()[0]).toBe("From the d8: None");
  expect(railNames()[1]).toBe("Hit points, choose 1");
  // The roll works at once: it picks "Roll or type".
  vi.spyOn(Math, "random").mockReturnValue(0.9);
  press("Roll a d8");
  await notBusy();
  expect(method()).toBe("Roll or type");
  expect(rows()[0]).toBe("From the d8: 8");
  expect(railNames()[1]).toBe("Hit points");
});

test("when the user types 9 for a d8, then the hit points of the level do not change; a roll can be repeated", async () => {
  await openPage(bard2());
  await openHitPoints();
  press("Roll or type");
  expect(rows()[0]).toBe("From the d8: 5");
  const field = within(popup()).getByRole("textbox", { name: "Hit points from the d8" });
  fireEvent.change(field, { target: { value: "9" } });
  expect(rows()[0]).toBe("From the d8: 5");
  fireEvent.change(field, { target: { value: "7" } });
  expect(rows()[0]).toBe("From the d8: 7");
  const random = vi.spyOn(Math, "random");
  for (const [roll, value] of [
    [0, 1],
    [0.5, 5],
  ]) {
    random.mockReturnValue(roll);
    press("Roll a d8");
    await notBusy();
    expect(rows()[0]).toBe(`From the d8: ${value}`);
  }
  press("Average");
  expect(method()).toBe("Average");
});

test("a class with a bonus at each level has the row Constitution and other bonuses", async () => {
  await openPage(character("sorcerer", 1, { "class/sorcerer/levels/level-1/sorcerous-origin": ["draconic-bloodline"] }));
  await openHitPoints();
  expect(rows()[1]).toBe("Constitution and other bonuses: +2");
});

test("given a Fighter 4 whose level 3 has no hit points, when the player picks Average for level 5 and ends the popup, then level 3 still has none", async () => {
  const fighter4 = [2, 4].reduce((entity, level) => withHitPoints(entity, "fighter", level, "average", 6), character("fighter", 4));
  const { record } = await openPage(fighter4);
  const saved = (await record())!;
  await openHitPoints();
  press("Average");
  openSummary();
  press("Level up");
  await flushAutosave();
  const fighter5 = withHitPoints(engine().addLevel(fighter4, "fighter") as StrictEntity, "fighter", 5, "average", 6);
  expect(await record()).toEqual({ ...saved, entity: fighter5, updatedAt: expect.any(String) });
});

test("given a Bard 2 with Constitution 14 whose level 3 has no hit points set, when the player ends the popup, then the maximum rises by 2 and the builder marks the level", async () => {
  const bard = setBaseScores(character("bard", 2), "standard-scores", { ...STANDARD_SCORES, con: 14 });
  const { built, router, id } = await openPage(withHitPoints(bard, "bard", 2, "roll", 3));
  const before = built()["max-hit-points"]!;
  await openHitPoints();
  openSummary();
  press("Level up");
  expect(built()["max-hit-points"]).toBe(before + 2);
  expect(stored("bard", 3)).toBeNull();
  act(() => void router.navigate(`/build/${id}#class`));
  const field = await screen.findByRole<HTMLInputElement>("textbox", { name: "Bard level 3 hit points" });
  expect(field.value).toBe("");
});

test("a Barbarian 5 with each choice made gets level 6 with no question and no box on the Summary", async () => {
  const file = join(import.meta.dirname, "../../../../fixtures/characters/barbarian-5.strict.json");
  await openPage(JSON.parse(readFileSync(file, "utf8")));
  await openHitPoints();
  expect(railNames()).toEqual(["Class", "Hit points", "Summary"]);
  openSummary();
  expect(within(popup()).queryByText(/Still to choose|earlier levels/)).toBeNull();
});
