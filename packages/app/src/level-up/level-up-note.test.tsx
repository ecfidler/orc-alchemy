// The note with Undo after a new level (ORC-607, docs/design/level-up.md "The note with Undo"), on the sheet and in the
// class blocks of the builder.
import "fake-indexeddb/auto";
import { pickOption } from "@orc-alchemy/ui/testing";
import { act, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeAll, expect, test, vi } from "vitest";
import { CUSTOM_PACK } from "../engine/custom.ts";
import { engine, loadEngine, type StrictEntity } from "../engine/engine.ts";
import { setConcentration, setCurrentHitPoints } from "../engine/play.ts";
import { slotsChange } from "../engine/play-change.ts";
import { character, pick } from "../engine/test-level-up.ts";
import { afterActions } from "../engine/test-play.ts";
import { flushAutosave, useCharacter } from "../state/character.ts";
import {
  bard2,
  blockButton,
  closeApp,
  fighterRogue,
  lastDraft,
  levelUpButton,
  named,
  openBuilder,
  openFromBlock,
  openHitPoints,
  openPage,
  openPopup,
  openSummary,
  popupClosed,
  press,
} from "./test-level-up-popup.tsx";

// lastDraft finds the draft of the popup in the results of createDraft.
vi.mock("../state/builder-character.tsx", { spy: true });

beforeAll(() => loadEngine());
afterEach(closeApp);

const wren = () => named(bard2(), "Wren Calloway");
const KNOWN = "class/bard/bard-spells-known";
const LEVEL_3 = "Wren Calloway is now level 3.";
/** The text of the level note, or of the concentration note at its place. */
const note = () => screen.getByRole("status", { name: /note$/ }).textContent;
const status = () => document.querySelector("[data-toast-status]")!.textContent;
const undoButton = () => screen.getByRole("button", { name: "Undo the level" });
const open = () => useCharacter.getState().entity!;

/** From the page Hit points to the end of the popup. */
async function finish() {
  openSummary();
  press("Level up");
  await popupClosed();
}

/** Levels up the character on its sheet. `inDraft` changes the draft before the end. `saved` is the record before the level. */
async function levelOnSheet(entity: StrictEntity, inDraft?: () => void) {
  const page = await openPage(entity);
  const saved = (await page.record())!;
  await openHitPoints();
  inDraft?.();
  await finish();
  return { ...page, saved };
}

/** Damage in the Hit points popup. */
async function damage(value: string) {
  fireEvent.click(screen.getByRole("button", { name: /^Hit points, / }));
  fireEvent.change(await screen.findByRole("textbox", { name: "Amount" }), { target: { value } });
  fireEvent.click(screen.getByRole("button", { name: "Damage" }));
}

// The note, and what ends it.

test("when a level is done on the sheet, then the note says the name and the new level, and has Undo and an X out of its live region", async () => {
  await levelOnSheet(wren());
  expect(note()).toBe(LEVEL_3);
  const region = screen.getByRole("status", { name: "Level up note" });
  const buttons = [undoButton(), screen.getByRole("button", { name: "Dismiss the level up note" })];
  expect(buttons.map((button) => region.contains(button))).toEqual([false, false]);
  expect(undoButton().textContent).toBe("Undo");
  await waitFor(() => expect(document.activeElement).toBe(levelUpButton()));
});

test("given the note, when one minute goes by and the user closes and opens a feature, then the note is still there", async () => {
  await openPage(wren());
  await openHitPoints();
  openSummary();
  // Before the note shows, so that a timer of the note is one of these.
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
  try {
    press("Level up");
    expect(note()).toBe(LEVEL_3);
    act(() => vi.advanceTimersByTime(60_000));
  } finally {
    vi.useRealTimers();
  }
  expect(note()).toBe(LEVEL_3);
  const before = open();
  fireEvent.click(screen.getAllByRole("button", { name: /^Bardic Inspiration, open$/ })[0]);
  // The record keeps the closed features.
  expect(open()).not.toBe(before);
  fireEvent.click(screen.getAllByRole("button", { name: /^Bardic Inspiration, closed$/ })[0]);
  expect(note()).toBe(LEVEL_3);
  await act(() => flushAutosave());
  expect(note()).toBe(LEVEL_3);
});

test("given the note, when the user takes damage, then the note goes away", async () => {
  await levelOnSheet(wren());
  await damage("2");
  expect([note(), status()]).toEqual(["", "2 damage."]);
});

test("given the note, when the user takes damage of 0, then the note is still there", async () => {
  await levelOnSheet(wren());
  await damage("0");
  expect([note(), status()]).toEqual([LEVEL_3, ""]);
});

test("given the note, when the user spends a slot, then the note goes away", async () => {
  // The slots show with the spells.
  await levelOnSheet(pick(wren(), { [KNOWN]: ["sleep"] }));
  fireEvent.click(screen.getByRole("slider", { name: "1st-level slots" }).children[0]!);
  expect(note()).toBe("");
});

test("given the note, when the user prepares a spell, then the note goes away", async () => {
  await levelOnSheet(named(character("cleric", 2), "Wren Calloway"));
  fireEvent.click(screen.getByRole("button", { name: "All spells" }));
  const panel = await screen.findByRole("dialog", { name: "Spells" });
  fireEvent.click(await within(panel).findByRole("button", { name: "Prepare spells" }));
  // To read the list is not a change.
  expect(note()).toBe(LEVEL_3);
  fireEvent.click(within(panel).getByRole("checkbox", { name: /Bless/ }));
  expect(note()).toBe("");
});

test("given the note, when the user opens the Short rest dialog and cancels it, then the note is still there", async () => {
  await levelOnSheet(wren());
  await pickOption(screen.getByRole("button", { name: "Rest" }), "Short rest");
  const dialog = await screen.findByRole("dialog", { name: "Short rest" });
  expect(note()).toBe(LEVEL_3);
  fireEvent.click(within(dialog).getByRole("button", { name: "Cancel" }));
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  expect(note()).toBe(LEVEL_3);
});

test("given the note on the sheet, when the user goes to the builder and back, then the note is gone", async () => {
  const { id, router } = await levelOnSheet(wren());
  await act(() => router.navigate(`/build/${id}`));
  expect(note()).toBe("");
  await act(() => router.navigate(`/sheet/${id}`));
  expect(await screen.findByRole("button", { name: "Level up" })).toBeTruthy();
  expect(note()).toBe("");
});

test("given the note, when the user opens the Level up popup and closes it with Escape, then the note hides and shows again", async () => {
  await levelOnSheet(wren());
  const dialog = await openPopup();
  expect(note()).toBe("");
  fireEvent.keyDown(dialog, { key: "Escape" });
  await popupClosed();
  expect(note()).toBe(LEVEL_3);
});

test("given the concentration note, when a level is done, then the note of the level is in its place, and its X does not bring the other one back", async () => {
  await openPage(setConcentration(engine(), wren(), "bane") as StrictEntity);
  await damage("2");
  await waitFor(() => expect(note()).toBe("Concentration on Bane: Constitution save, DC 10."));
  await openHitPoints();
  await finish();
  expect(note()).toBe(LEVEL_3);
  fireEvent.click(screen.getByRole("button", { name: "Dismiss the level up note" }));
  expect(note()).toBe("");
});

test("when the user clicks the X of the note, then the note goes away and the character keeps the level", async () => {
  await levelOnSheet(wren());
  const level3 = open();
  fireEvent.click(screen.getByRole("button", { name: "Dismiss the level up note" }));
  expect([note(), status()]).toEqual(["", ""]);
  expect(open()).toBe(level3);
});

// Undo.

test("given a level with Sleep replaced by Shatter, when the user clicks Undo, then the character is as before, the toast says so, and the record has it", async () => {
  const e = engine();
  let before = pick(wren(), { [KNOWN]: ["sleep"] });
  before = afterActions(before, [slotsChange(1, 2)]) as StrictEntity;
  before = setCurrentHitPoints(e, before, 6) as StrictEntity;
  const { record, saved } = await levelOnSheet(before, () =>
    act(() =>
      lastDraft()
        .getState()
        .update((entity) => pick(e.deselect(entity, KNOWN.split("/"), "sleep") as StrictEntity, { [KNOWN]: ["shatter"] })),
    ),
  );
  expect(JSON.stringify(open())).toContain("shatter");
  expect(open()).not.toEqual(before);
  act(() => undoButton().focus());
  fireEvent.click(undoButton());
  expect(open()).toEqual(before);
  expect([note(), status()]).toEqual(["", "Level up undone."]);
  expect(document.activeElement).toBe(levelUpButton());
  await act(() => flushAutosave());
  expect(await record()).toEqual({ ...saved, updatedAt: expect.any(String) });
});

test("given a feat that the player customized in the popup, when the user clicks Undo, then the custom copy is gone from the character", async () => {
  const pack = { "~:orcpub.dnd.e5/feats": { "~:x-custom": { "~:key": "~:x-custom", "~:name": "X", "~:option-pack": CUSTOM_PACK, "~:description": "X" } } };
  const { record, saved } = await levelOnSheet(wren(), () =>
    act(() =>
      lastDraft()
        .getState()
        .updateWithCustom(pack, (entity) => entity),
    ),
  );
  expect(useCharacter.getState().custom).toEqual(pack);
  fireEvent.click(undoButton());
  expect(useCharacter.getState().custom).toBeUndefined();
  await act(() => flushAutosave());
  expect(await record()).toEqual({ ...saved, updatedAt: expect.any(String) });
});

test("given the note of level 3, when the user levels up to 4, then the note says level 4 and its Undo gives level 3", async () => {
  await levelOnSheet(wren());
  const level3 = open();
  await openHitPoints();
  await finish();
  expect(note()).toBe("Wren Calloway is now level 4.");
  fireEvent.click(undoButton());
  expect(open()).toBe(level3);
  expect(note()).toBe("");
});

// The builder.

test("given a Fighter 3 / Rogue 2, when the Rogue gets a level in the builder, then the note says level 6, a step of the builder keeps it, and a pick ends it", async () => {
  const { id, router } = await openBuilder(named(fighterRogue(3, 2), "Wren Calloway"));
  await openFromBlock("Rogue");
  await finish();
  expect(note()).toBe("Wren Calloway is now level 6.");
  await act(() => router.navigate(`/build/${id}#background`));
  expect(note()).toBe("Wren Calloway is now level 6.");
  fireEvent.click(await screen.findByRole("button", { name: "Acolyte" }));
  expect(note()).toBe("Wren Calloway is now level 6.");
  fireEvent.click(await screen.findByRole("button", { name: "Choose Acolyte" }));
  await waitFor(() => expect(note()).toBe(""));
});

test("given the note in the builder, when the user clicks Undo, then the level is gone and the focus is on the Level up button of the block", async () => {
  const entity = named(fighterRogue(3, 2), "Wren Calloway");
  await openBuilder(entity);
  await openFromBlock("Rogue");
  await finish();
  await waitFor(() => expect(document.activeElement).toBe(blockButton("Rogue")));
  act(() => undoButton().focus());
  fireEvent.click(undoButton());
  expect(open()).toEqual(entity);
  expect(status()).toBe("Level up undone.");
  expect(document.activeElement).toBe(blockButton("Rogue"));
});

test("given a new class and the focus in its block, when the user clicks Undo, then the focus goes to the heading of the step", async () => {
  await openBuilder(named(fighterRogue(3, 1), "Wren Calloway"));
  await openFromBlock("Fighter");
  press("Back");
  press("Multiclass");
  press("Barbarian");
  fireEvent.click(await screen.findByRole("button", { name: "Choose Barbarian" }));
  await screen.findByRole("dialog", { name: "Level up: Barbarian 1, a new class" });
  press("Next: Hit points");
  await finish();
  await waitFor(() => expect(document.activeElement).toBe(blockButton("Fighter")));
  act(() => blockButton("Barbarian").focus());
  act(() => undoButton().focus());
  fireEvent.click(undoButton());
  expect(screen.queryByRole("region", { name: "Barbarian" })).toBeNull();
  expect(document.activeElement).toBe(screen.getByRole("heading", { name: "Class", level: 2 }));
});
