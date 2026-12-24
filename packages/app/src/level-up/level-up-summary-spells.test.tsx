// The groups "Spells and slots" and "Proficiencies" on the page Summary of the Level up popup (ORC-610,
// docs/design/level-up.md). sheet-changes.test.ts has the rules of the lines.
import "fake-indexeddb/auto";
import { notBusy } from "@orc-alchemy/ui/testing";
import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeAll, expect, test, vi } from "vitest";
import { STANDARD_SCORES, setBaseScores } from "../engine/abilities.ts";
import { loadEngine } from "../engine/engine.ts";
import { loadSpellContent } from "../engine/spells.ts";
import { character } from "../engine/test-level-up.ts";
import {
  closeApp,
  hero,
  openChanges,
  openHitPoints,
  openPage,
  openPopup,
  openStep,
  pickInDraft,
  popup,
  press,
  read,
  summaryOf,
} from "./test-level-up-popup.tsx";

vi.mock("../state/builder-character.tsx", { spy: true });

beforeAll(async () => {
  await loadEngine();
  await loadSpellContent();
});
afterEach(closeApp);

/** The lines of the group as a screen reader reads them. */
const lines = (group: string) => [...within(popup()).getByRole("region", { name: group }).querySelectorAll(":scope > ul > li")].map(read);
const spellLines = () => lines("Spells and slots");

const LIFE = { "class/cleric/levels/level-1/divine-domain": ["life-domain"] };
const BARD = "class/bard/bard-spells-known";
const INVOCATIONS = "class/warlock/eldritch-invocations";

/** Picks one side of a replacement on the page Spells, in the list of its box. */
async function choose(box: string, name: string) {
  press(`Choose: ${box}`);
  const dialog = await screen.findByRole("dialog", { name: box });
  if (/spell/i.test(box)) fireEvent.click(within(dialog).getByRole("checkbox", { name: `Chosen: ${name}` }));
  else {
    fireEvent.click(within(dialog).getByRole("button", { name }));
    fireEvent.click(within(dialog).getByRole("button", { name: `Choose ${name}` }));
  }
  await notBusy();
  const done = within(dialog).queryByRole("button", { name: "Done" });
  if (done) fireEvent.click(done);
}

/** A Bard 2 with five spells on the page Spells of its next level. */
async function openBardSpells() {
  await openPage(hero("bard", 2, { [BARD]: ["sleep", "charm-person", "bane", "heroism", "identify"] }));
  await openHitPoints();
  pickInDraft({ [BARD]: ["hold-person"] });
  openStep("Spells");
}

test("when a Life Cleric 4 levels up to 5, then Always prepared has its spells, and the spells to prepare from are a number that opens to their names", async () => {
  await summaryOf(hero("cleric", 4, LIFE));
  expect(spellLines()).toEqual([
    "Always prepared Beacon of Hope, Revivify",
    "3rd-level spells to prepare from 17 spells",
    expect.stringMatching(/^Spells you can prepare \d to \d$/),
    "3rd-level slots 2",
  ]);
  const button = within(popup()).getByRole("button", { name: /^3rd-level spells to prepare from/ });
  fireEvent.click(button);
  expect(button.getAttribute("aria-expanded")).toBe("true");
  const names = document.getElementById(button.getAttribute("aria-controls")!)!.textContent!.split(", ");
  expect(names).toHaveLength(17);
  expect(names).toContain("Spirit Guardians");
  expect(names).not.toContain("Revivify");
});

test("when Sleep is replaced by Shatter, then Replaced spell says Sleep to Shatter, and Shatter is in no other line", async () => {
  await openBardSpells();
  await choose("Spell to replace", "Sleep");
  await choose("New spell", "Shatter");
  await openChanges();
  const all = spellLines();
  expect(all).toEqual(["New spell Hold Person", "Replaced spell Sleep to Shatter", "1st-level slots 3 to 4", "2nd-level slots 2"]);
  expect(popup().textContent!.match(/Shatter/g)).toHaveLength(1);
});

test("given Sleep picked under Spell to replace and nothing under New spell, when the Summary opens, then it has no Replaced spell", async () => {
  await openBardSpells();
  await choose("Spell to replace", "Sleep");
  await openChanges();
  expect(spellLines()).toEqual(["New spell Hold Person", "1st-level slots 3 to 4", "2nd-level slots 2"]);
});

test("when an invocation replaces another, then Replaced invocation has the two names, and the new one is not a new feature", async () => {
  await openPage(hero("warlock", 2, { [INVOCATIONS]: ["armor-of-shadows", "devils-sight"] }));
  await openHitPoints();
  openStep("Spells");
  await choose("Invocation to replace", "Devil's Sight");
  await choose("New invocation", "Eldritch Sight");
  await openChanges();
  await waitFor(() => expect(spellLines()).toContain("Replaced invocation Devil's Sight to Eldritch Sight"));
  expect(popup().textContent!.match(/Eldritch Sight/g)).toHaveLength(1);
});

test("given a Wizard who takes Fighter 1, when the Summary opens, then Proficiencies has Weapons and Armor, and no saving throws", async () => {
  await openPage(setBaseScores(character("wizard", 3), "standard-scores", { ...STANDARD_SCORES, str: 13, int: 15 }));
  await openPopup();
  press("Multiclass");
  press("Fighter");
  fireEvent.click(await screen.findByRole("button", { name: "Choose Fighter" }));
  await waitFor(() => expect(screen.getByRole("dialog", { name: "Level up: Fighter 1, a new class" })).toBeTruthy());
  press("Next: Hit points");
  await openChanges();
  const all = lines("Proficiencies");
  expect(all.map((line) => line.split(" ")[0])).toEqual(["Weapons", "Armor"]);
  expect(all[1]).toMatch(/^Armor .*Light.*Medium.*Shields/i);
});
