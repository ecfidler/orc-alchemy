// The pages ASI or Feat and Proficiencies of the Level up popup (ORC-605, docs/design/level-up.md "ASI or Feat" and
// "Proficiencies").
import "fake-indexeddb/auto";
import { answerConfirmDialog } from "@orc-alchemy/ui/testing";
import { act, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeAll, beforeEach, expect, test, vi } from "vitest";
import { dialogNamed, save } from "../components/test-customize-dialog.ts";
import { loadEngine } from "../engine/engine.ts";
import type { Entity2014 } from "../engine/engine-2014.ts";
import { FEAT_PACK, STAGE_FIGHTER } from "../engine/test-feats.ts";
import { character } from "../engine/test-level-up.ts";
import { flushAutosave, useCharacter } from "../state/character.ts";
import { useHomebrew } from "../state/homebrew.ts";
import {
  able,
  closeApp,
  heading,
  hitPointMaximum,
  lastDraft,
  openHitPoints,
  openPage,
  openStep,
  pickInDraft,
  popup,
  popupClosed,
  press,
  railNames,
} from "./test-level-up-popup.tsx";

vi.mock("../state/builder-character.tsx", { spy: true });

beforeAll(() => loadEngine());
beforeEach(() => useHomebrew.setState(useHomebrew.getInitialState()));
afterEach(closeApp);

/** Opens the page of the popup that is after Hit points. */
async function openAfterHitPoints(entity: Entity2014, page: string) {
  const opened = await openPage(entity);
  await openHitPoints();
  press(`Next: ${page}`);
  expect(heading().textContent).toBe(page);
  return opened;
}

const region = (name: string) => within(popup()).findByRole("region", { name });
const inPopup = (name: string) => within(popup()).findByRole<HTMLButtonElement>("button", { name });
const click = async (name: string) => fireEvent.click(await inPopup(name));

test("given the card Ability Score Improvement, when the user adds one point to Charisma, then the page says Choose 1", async () => {
  await openAfterHitPoints(able(character("fighter", 3), { cha: 18 }), "ASI or Feat");
  expect(railNames()).toContain("ASI or Feat, choose 1");
  await click("Ability Score Improvement");
  const points = await region("Ability Score Improvement: Fighter 4,Choose 2");
  expect(railNames()).toContain("ASI or Feat, choose 2");
  fireEvent.click(within(points).getByRole("button", { name: "Increase Charisma" }));
  await region("Ability Score Improvement: Fighter 4,Choose 1");
  expect(railNames()).toContain("ASI or Feat, choose 1");
  // The second point takes Charisma to 20, and a score stops there.
  fireEvent.click(within(points).getByRole("button", { name: "Increase Charisma" }));
  await waitFor(() => expect(railNames()).toContain("ASI or Feat"));
});

test("given Charisma 20, when the page shows the ability boxes, then the plus button of Charisma is disabled", async () => {
  await openAfterHitPoints(able(character("fighter", 3), { cha: 20 }), "ASI or Feat");
  await click("Ability Score Improvement");
  expect((await inPopup("Increase Charisma")).disabled).toBe(true);
  expect((await inPopup("Increase Strength")).disabled).toBe(false);
});

test("when a Fighter 3 with Constitution 15 puts one point in Constitution, then the page Hit points shows the higher maximum", async () => {
  await openPage(able(character("fighter", 3), { con: 15 }));
  await openHitPoints();
  press("Average");
  const maximum = () => Number(/(\d+)$/.exec(hitPointMaximum()!.trim())![1]);
  const before = maximum();
  openStep("ASI or Feat");
  await click("Ability Score Improvement");
  await click("Increase Constitution");
  openStep("Hit points");
  // One hit point for each of the four levels.
  await waitFor(() => expect(maximum()).toBe(before + 4));
});

test("given the card Feat, when the user picks a homebrew feat with an ability point and a skill, then the point is on this page and Proficiencies is in the rail", async () => {
  await useHomebrew.getState().saveItem(FEAT_PACK, "~:orcpub.dnd.e5/feats", STAGE_FIGHTER);
  await openAfterHitPoints(character("fighter", 3), "ASI or Feat");
  await click("Feat");
  await region("Feats: Fighter,Choose 1");
  await click("Stage Fighter");
  await click("Choose Stage Fighter");
  const points = await region("Ability Score Increase: Stage Fighter,Choose 1");
  expect(railNames()).toEqual(["Class", "Hit points, choose 1", "ASI or Feat, choose 1", "Proficiencies, choose 1", "Summary"]);
  // The block names the skill as a choice of another step, and not the point, which is in the block.
  const others = within(popup()).getByRole("list", { name: "You gain these choices in other steps" });
  expect(
    within(others)
      .getAllByRole("listitem")
      .map((line) => line.textContent),
  ).toEqual([expect.stringMatching(/Proficiencies$/)]);
  expect(within(points).getByRole<HTMLButtonElement>("button", { name: "Increase Constitution" }).disabled).toBe(true);
  fireEvent.click(within(points).getByRole("button", { name: "Increase Charisma" }));
  await waitFor(() => expect(railNames()).toContain("ASI or Feat"));

  press("Next: Proficiencies");
  await region("Skill/Tool 1: Stage Fighter,Choose 1");
  expect(within(popup()).queryByText("Already has")).toBeNull();
});

test("when a Rogue 5 levels up to 6, then Proficiencies has the two new Expertise picks, and the two from level 1 are not options", async () => {
  const old = ["stealth", "perception"];
  const picks = { "class/rogue/skill-proficiency": [...old, "acrobatics", "deception"], "class/rogue/expertise": ["two-skills"], "skill-expertise": old };
  await openAfterHitPoints(character("rogue", 5, picks), "Proficiencies");
  expect(within(popup()).getByRole("heading", { name: "Skills", level: 3 })).toBeTruthy();
  await region("Expertise: Rogue 6,Choose 1");
  await click("Two Skills");
  const skills = await region("Skill Expertise: Rogue,Choose 2");
  // The skills are after the cards that opened them.
  expect(within(popup()).getAllByRole("region").indexOf(skills)).toBe(1);
  fireEvent.click(within(skills).getByRole("button", { name: "Add: Skill Expertise: Rogue" }));
  const list = within(await screen.findByRole("dialog", { name: "Skill Expertise: Rogue" }));
  const options = list.getAllByRole("button").map((option) => option.getAttribute("aria-label"));
  expect(options).toEqual(expect.arrayContaining(["Acrobatics", "Deception"]));
  for (const skill of ["Stealth", "Perception"]) expect(options).not.toContain(skill);
  fireEvent.click(list.getByRole("button", { name: "Acrobatics" }));
  fireEvent.click(list.getByRole("button", { name: "Deception" }));
  await waitFor(() => expect(railNames()).toContain("Proficiencies"));
});

test("when a Ranger 5 picks giants as the favored enemy of level 6, then Proficiencies shows with one language to pick", async () => {
  const types = "class/ranger/favored-enemy-type";
  await openPage(character("ranger", 5, { "class/ranger/favored-enemy-1": ["type"], [types]: ["beast"] }));
  await openHitPoints();
  expect(railNames().join()).not.toContain("Proficiencies");
  pickInDraft({ "class/ranger/levels/level-6/favored-enemy-2": ["type"], [types]: ["giant"] });
  openStep("Proficiencies");
  expect(railNames()).toContain("Proficiencies, choose 1");
  expect(within(popup()).getByRole("heading", { name: "Languages", level: 3 })).toBeTruthy();
  await region("Languages: Ranger,Choose 1");
});

test("given a feat that the player customized in the popup, when the popup closes with Stop leveling up, then the character has no custom copy", async () => {
  const { record } = await openAfterHitPoints(character("fighter", 3), "ASI or Feat");
  const saved = await record();
  await click("Feat");
  await click("Grappler");
  await click("Choose Grappler");
  await click("Customize Grappler");
  fireEvent.click(save(await dialogNamed("Customize Grappler")));
  await waitFor(() => expect(JSON.stringify(lastDraft().getState().custom)).toContain("grappler"));
  expect(useCharacter.getState().custom).toBeUndefined();
  await waitFor(() => expect(screen.queryByRole("dialog", { name: "Customize Grappler" })).toBeNull());

  press("Close");
  await answerConfirmDialog("Stop leveling up");
  await popupClosed();
  await act(() => flushAutosave());
  expect(await record()).toEqual(saved);
});
