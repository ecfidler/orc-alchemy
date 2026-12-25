import { leftMarkText } from "@orc-alchemy/ui";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { afterEach, beforeAll, expect, test, vi } from "vitest";
import { evaluationOf, type SavedCharacter } from "../engine/character-2014.ts";
import { loadEngine } from "../engine/engine.ts";
import { type Sheet, sheetOf } from "../engine/sheet.ts";
import { loadSpellContent, setPrepared } from "../engine/spells.ts";
import { strictCharacter } from "../engine/test-characters.ts";
import { useCharacter } from "../state/character.ts";
import { Builder } from "./Builder.tsx";
import { SpellsPanel } from "./SpellsPanel.tsx";
import { openPreparer } from "./spells-step-testing.tsx";

// The prepare section of the builder's Spells step has the rules of the Spells panel (ORC-288, docs/design/spells-panel.md
// "The builder"): it shows the count and the names, and its "Prepare spells" button opens the panel itself (ORC-437).
// These tests are in their own file because a vi.mock applies to the whole file: the mocks of sheetOf and of the
// spell lookup below would otherwise touch the tests in Spells.test.tsx.

/** When true, the sheet of the open character has no known prepare limit, as a homebrew class with no prepare count. */
const noLimit = vi.hoisted(() => ({ on: false }));
vi.mock("../engine/sheet.ts", async (importOriginal) => {
  const sheet = await importOriginal<typeof import("../engine/sheet.ts")>();
  return {
    ...sheet,
    sheetOf: (...args: Parameters<typeof sheet.sheetOf>): Sheet => {
      const result = sheet.sheetOf(...args);
      if (!noLimit.on || !result.spellcasting) return result;
      const prepareCounts = result.spellcasting.prepareCounts.map((count) => ({ ...count, limit: null, state: "no-limit" as const, left: null }));
      return { ...result, spellcasting: { ...result.spellcasting, prepareCounts } };
    },
  };
});

/** When true, the spell lookup is null, as while the SRD spells load. */
const noLookup = vi.hoisted(() => ({ on: false }));
vi.mock("../state/spell-records.ts", async (importOriginal) => {
  const records = await importOriginal<typeof import("../state/spell-records.ts")>();
  return {
    ...records,
    useSpellLookup: () => {
      const lookup = records.useSpellLookup();
      return noLookup.on ? null : lookup;
    },
  };
});

beforeAll(async () => {
  await loadEngine();
  await loadSpellContent();
});

afterEach(() => {
  cleanup();
  noLimit.on = false;
  noLookup.on = false;
});

const prepareAll = (character: SavedCharacter, className: string, keys: string[]): SavedCharacter => ({
  ...character,
  entity: keys.reduce((entity, key) => setPrepared(evaluationOf(entity), className, key, true), character.entity),
});

/** The prepare counts in `root`: [state, text]. */
const counts = (root: ParentNode) =>
  [...root.querySelectorAll("[data-prepare-count]")]
    .filter((count) => !count.closest("[data-pane=spell]"))
    .map((count) => [count.getAttribute("data-prepare-count"), count.textContent]);
/** The left mark of the prepare count at the right of the heading of a section (ORC-488): [data-left, text]. */
const mark = (section: HTMLElement) => {
  const left = section.querySelector("h3 .ui-left-mark")!;
  return [left.getAttribute("data-left"), left.textContent];
};
/** The prepare boxes in `root`, A to Z: [name, checked, disabled]. */
const boxes = (root: HTMLElement) =>
  within(root)
    .queryAllByRole("checkbox")
    .map((box) => [box.getAttribute("aria-label"), box.getAttribute("aria-checked"), box.getAttribute("aria-disabled") === "true"])
    .sort((a, b) => String(a[0]).localeCompare(String(b[0])));

/** Opens the character in the builder, on the Spells step. */
async function openBuilder(id: string, character: SavedCharacter) {
  useCharacter.getState().load(id, character);
  render(<Builder />);
  fireEvent.click(within(screen.getByRole("navigation", { name: "Steps" })).getByRole("button", { name: /^Spells/ }));
  return screen.findByRole("region", { name: /^Prepared spells: / });
}

/** The text of the name lines of the section: "Prepared: …" and "Always prepared: …". */
const nameLines = (section: HTMLElement) =>
  [...section.querySelectorAll("p")].map((p) => p.textContent ?? "").filter((text) => /^(Always p|P)repared: /.test(text));

/** The open panel of the character on the sheet, in prepare mode. */
async function openPanel(character: SavedCharacter) {
  const sheet = sheetOf(character);
  const panel = (
    <SpellsPanel
      open
      onOpenChange={() => {}}
      spellcasting={sheet.spellcasting!}
      classes={sheet.classes}
      builderHref="/b"
      onSpendSlots={() => {}}
      onPrepare={() => {}}
    />
  );
  render(<RouterProvider router={createMemoryRouter([{ path: "/", element: panel }], { initialEntries: ["/"] })} />);
  const dialog = await screen.findByRole("dialog", { name: "Spells" });
  await within(dialog).findAllByRole("heading", { level: 3 });
  fireEvent.click(within(dialog).getByRole("button", { name: "Prepare spells" }));
  return dialog;
}

test("while the spell records load, the section shows its count and no names, so no name comes from a key", async () => {
  noLookup.on = true;
  const section = await openBuilder("prepared-no-lookup", strictCharacter("life-cleric-9"));
  expect(mark(section)).toEqual(["left", "Choose 4"]);
  expect(counts(section)).toEqual([]);
  expect(nameLines(section)).toEqual([]);
  // With the records, the names show, with the names of the records.
  noLookup.on = false;
  cleanup();
  const loaded = await openBuilder("prepared-lookup", strictCharacter("life-cleric-9"));
  expect(nameLines(loaded)).toHaveLength(2);
  expect(nameLines(loaded)[1]).toMatch(/^Always prepared: .*Bless/);
});

test("the spells to prepare are picks left in the rail and on the last step, with the number of the heading mark (ORC-504)", async () => {
  const section = await openBuilder("prepared-rail", strictCharacter("life-cleric-9"));
  expect(mark(section)).toEqual(["left", "Choose 4"]);
  const rail = within(screen.getByRole("navigation", { name: "Steps" }));
  expect(rail.getByRole("button", { name: /^Spells/ })).toHaveAccessibleName("Spells, choose 4");
  fireEvent.click(rail.getByRole("button", { name: /^Description/ }));
  const open = within(screen.getByRole("list", { name: "Steps with picks left" }));
  expect(open.getByRole("button", { name: /^Spells/ })).toHaveAccessibleName("Spells, choose 4");
});

test("the section has no boxes: the count, the prepared names and the always-prepared names", async () => {
  const section = await openBuilder("prepared-names", prepareAll(strictCharacter("life-cleric-9"), "Cleric", ["command"]));
  expect(within(section).queryAllByRole("checkbox")).toEqual([]);
  expect(mark(section)).toEqual(["left", "Choose 3"]);
  const [prepared, always] = nameLines(section);
  expect(prepared).toMatch(/^Prepared: .*Command/);
  expect(always).not.toMatch(/Command/);
});

test("'Prepare spells' opens the Spells panel in prepare mode, a box changes the section, and 'Close' closes it", async () => {
  await openBuilder("prepared-panel", strictCharacter("life-cleric-9"));
  const dialog = await openPreparer();
  // The builder's panel has no Spell slots block, no builder link and no Cast control.
  expect(dialog.querySelector("[data-slots-block]")).toBeNull();
  expect(dialog.querySelector("[data-level-heading] [role=slider]")).toBeNull();
  expect(within(dialog).queryByRole("link")).toBeNull();
  expect(within(dialog).queryByRole("button", { name: /^Cast/ })).toBeNull();
  fireEvent.click(within(dialog).getByRole("checkbox", { name: "Prepared: Command" }));
  expect(mark(screen.getByRole("region", { name: "Prepared spells: Cleric", hidden: true }))).toEqual(["left", "Choose 3"]);
  // "Close", with no check: it closes the panel and is not a pick (ORC-488).
  // The X of the panel has the name "Close" too; this is the button of the prepare bar, with the word.
  const close = within(dialog)
    .getAllByRole("button", { name: "Close" })
    .find((button) => button.textContent === "Close")!;
  expect(close.querySelector("svg")).toBeNull();
  fireEvent.click(close);
  await vi.waitFor(() => expect(screen.queryByRole("dialog", { name: "Spells" })).toBeNull());
  expect(nameLines(screen.getByRole("region", { name: "Prepared spells: Cleric" }))[0]).toMatch(/Command/);
});

test("a class that prepares with no known limit gets a prepare section with no limit: '8 prepared', and each box is on", async () => {
  noLimit.on = true;
  const section = await openBuilder("prepared-no-limit", strictCharacter("life-cleric-9"));
  expect(section.getAttribute("aria-label")).toBe("Prepared spells: Cleric");
  expect(counts(section)).toEqual([["no-limit", "8 prepared"]]);
  // No limit: nothing disables a box that can change, and a ninth spell counts.
  const dialog = await openPreparer();
  const command = within(dialog).getByRole("checkbox", { name: "Prepared: Command" });
  expect(command).not.toHaveAttribute("aria-disabled", "true");
  fireEvent.click(command);
  expect(counts(screen.getByRole("region", { name: "Prepared spells: Cleric", hidden: true }))).toEqual([["no-limit", "9 prepared"]]);
});

for (const [state, extra] of [
  ["under", []],
  ["at", ["command", "bane", "sanctuary", "guiding-bolt"]],
  ["over", ["command", "bane", "sanctuary", "guiding-bolt", "detect-magic"]],
] as const) {
  test(`the builder and the sheet give the same count and the same boxes for the same character (${state} the limit)`, async () => {
    const character = prepareAll(strictCharacter("life-cleric-9"), "Cleric", [...extra]);
    const section = await openBuilder(`prepared-same-${state}`, character);
    // The boxes of the rows only: the builder's panel opens on the first spell with a box, so its spell view has the
    // prepare line too, and the sheet's opens on the first spell, a cantrip (ORC-487).
    const rowBoxes = (root: HTMLElement) => boxes(root).filter(([name]) => name !== "Prepared");
    const builder = { mark: mark(section), boxes: rowBoxes(await openPreparer()) };
    cleanup();
    const dialog = await openPanel(character);
    // The builder's mark says what the sheet's count says: "Choose 4" for "8 of 12 prepared" (ORC-488).
    const [[sheetState, text]] = counts(dialog) as [string, string][];
    const [prepared, limit] = text.match(/\d+/g)!.map(Number);
    expect(sheetState).toBe(state);
    expect(builder.mark).toEqual([{ under: "left", at: "done", over: "over" }[state], leftMarkText(limit - prepared)]);
    expect(builder.boxes.length).toBeGreaterThan(0);
    expect(builder.boxes).toEqual(rowBoxes(dialog));
  });
}
