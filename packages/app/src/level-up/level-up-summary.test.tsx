// The list of changes on the page Summary of the Level up popup (ORC-603, docs/design/level-up.md "The Summary").
import "fake-indexeddb/auto";
import { act, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeAll, beforeEach, expect, test, vi } from "vitest";
import { STANDARD_SCORES, setBaseScores } from "../engine/abilities.ts";
import { engine, loadEngine, type StrictEntity } from "../engine/engine.ts";
import { sheetChanges } from "../engine/sheet-changes.ts";
import { character, type Picks } from "../engine/test-level-up.ts";
import { closeApp, lastDraft, openHitPoints, openPage, openPopup, pickInDraft, popup, press } from "./test-level-up-popup.tsx";

vi.mock("../state/builder-character.tsx", { spy: true });
vi.mock("../engine/sheet-changes.ts", { spy: true });

beforeAll(() => loadEngine());
beforeEach(() => {
  vi.mocked(sheetChanges).mockClear();
});
afterEach(closeApp);

const hero = (classKey: string, level: number, picks: Picks = {}) => setBaseScores(character(classKey, level, picks), "standard-scores", STANDARD_SCORES);

/** Opens the Summary of the next level of the character, with the picks in the draft. */
async function openSummary(entity: StrictEntity, picks: Picks = {}) {
  await openPage(entity);
  await openHitPoints();
  pickInDraft(picks);
  press("Next: Summary");
}

/** The text that a screen reader reads: without the parts that are hidden from it. */
function read(element: Element) {
  const copy = element.cloneNode(true) as Element;
  for (const hidden of copy.querySelectorAll("[aria-hidden]")) hidden.remove();
  return copy.textContent!.replace(/\s+/g, " ").trim();
}

const numbers = () => within(popup()).getByRole("region", { name: "Numbers" });
/** The line of Numbers that starts with the label, or undefined. */
const line = (label: string) => [...numbers().querySelectorAll(":scope > ul > li")].find((item) => read(item).startsWith(`${label} `));
const readLine = (label: string) => read(line(label)!);
/** Opens the line, and gives its values as a screen reader reads them. */
function openLine(label: string) {
  const button = within(line(label) as HTMLElement).getByRole("button");
  expect(button.getAttribute("aria-expanded")).toBe("false");
  fireEvent.click(button);
  expect(button.getAttribute("aria-expanded")).toBe("true");
  return within(line(label) as HTMLElement)
    .getAllByRole("listitem")
    .map(read);
}

test("when a Bard 8 levels up to 9, then the line Skills says 18 scores increased, and a click shows 18 skills with their old and new bonus", async () => {
  await openSummary(hero("bard", 8));
  expect(readLine("Skills")).toBe("Skills 18 scores increased");
  const skills = openLine("Skills");
  expect(skills).toHaveLength(18);
  expect(skills).toContain("Stealth +3 to +4");
});

test("when a Monk 4 levels up to 5, then Damage has Martial Arts with its old and new die, and Ki points has its count", async () => {
  await openSummary(hero("monk", 4));
  expect(readLine("Damage")).toBe("Damage Martial Arts 1d4+2 to 1d6+2");
  expect(readLine("Ki points")).toBe("Ki points 4 to 5");
  expect(within(line("Ki points") as HTMLElement).queryByRole("button")).toBeNull();
});

test("when only Charisma rises, then the line Ability scores has its old and new score", async () => {
  const row = "class/bard/levels/level-4/asi-or-feat";
  const cha = "orcpub.dnd.e5.character/cha";
  await openSummary(hero("bard", 3), { [row]: ["ability-score-improvement"], [`${row}/ability-score-improvement/asi`]: [cha, cha] });
  expect(readLine("Ability scores")).toBe("Ability scores Charisma 8 (−1) to 10 (+0)");
});

test("given three weapons, when their attack bonuses rise, then the line says 3 attacks increased; when they fall, it says 3 values changed", async () => {
  const e = engine();
  let fighter = hero("fighter", 4);
  for (const weapon of ["longsword", "mace", "handaxe"]) fighter = e.addInventoryItem(fighter, "weapons", weapon) as StrictEntity;
  await openSummary(fighter);
  expect(readLine("Attack bonuses")).toBe("Attack bonuses 3 attacks increased");
  expect(openLine("Attack bonuses")).toContain("Longsword +4 to +5");

  act(() =>
    lastDraft()
      .getState()
      .update((entity) => setBaseScores(entity, "standard-scores", { ...STANDARD_SCORES, str: 8, cha: 15 })),
  );
  expect(within(line("Attack bonuses") as HTMLElement).getByRole("button").textContent).toContain("3 values changed");
});

/** Opens the Summary of the first Cleric level of a Wizard at the level. */
async function clericOne(level: number) {
  const wizard = character("wizard", level, { "class/wizard/wizard-cantrips-known": ["light"], "class/wizard/wizard-spells-known": ["shield"] });
  await openPage(setBaseScores(wizard, "standard-scores", { ...STANDARD_SCORES, int: 15, wis: 13 }));
  await openPopup();
  press("Multiclass");
  press("Cleric");
  fireEvent.click(await screen.findByRole("button", { name: "Choose Cleric" }));
  await waitFor(() => expect(screen.getByRole("dialog", { name: "Level up: Cleric 1, a new class" })).toBeTruthy());
  press("Next: Hit points");
  press("Next: Summary");
}

test("given a Wizard 4 who takes Cleric 1, when one save DC rises and one is new, then the line says 2 values changed", async () => {
  await clericOne(4);
  expect(readLine("Spell save DC")).toBe("Spell save DC 2 values changed");
  expect(openLine("Spell save DC")).toEqual(["Wizard 12 to 13", "Cleric 12"]);
});

test("given a Wizard who takes Cleric 1, then the new save DC shows alone, with the name of its class, and a number that stays has no line", async () => {
  await clericOne(3);
  expect(readLine("Spell save DC")).toBe("Spell save DC Cleric 11");
  expect(readLine("Hit dice")).toBe("Hit dice 3d6 to 1d8 and 3d6");
  expect(line("Proficiency bonus")).toBeUndefined();
});

test("the popup compares the two sheets only when the Summary opens", async () => {
  await openPage(hero("monk", 4));
  await openHitPoints();
  press("Average");
  expect(sheetChanges).not.toHaveBeenCalled();
  press("Next: Summary");
  expect(sheetChanges).toHaveBeenCalled();
  expect(readLine("Hit point maximum")).toMatch(/^Hit point maximum \d+ to \d+$/);
});
