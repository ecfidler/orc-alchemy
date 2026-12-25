// The Proficiencies step in the builder (ORC-346, docs/design/character-builder.md "The Proficiencies step"): the
// group headings, the "Already has" tokens, a section for each source, and the rail that counts these picks there.
// e2e/proficiencies.spec.ts measures in a browser that a pick does not move what is above it.
import "fake-indexeddb/auto";
import { cleanup, screen, within } from "@testing-library/react";
import { afterEach, beforeAll, expect, test } from "vitest";
import { loadEngine2014 } from "../engine/engine-2014.ts";
import { buildCharacter } from "../engine/test-characters.ts";
import { OTHER_STEPS_TITLE } from "./MainPick.tsx";
import { openStep, resetBuilder } from "./test-builder.tsx";
import { pickIn, picksIn, section } from "./test-pick.ts";

beforeAll(() => loadEngine2014());
afterEach(resetBuilder);

/** A character of the class at level 1 with these picks, open in the builder at the step. */
const open = (step: string, classKey: string, picks: [path: string[], key: string][] = []) => openStep(step, buildCharacter([[classKey, 1]], picks));

const HALF_ELF_ACOLYTE: [string[], string][] = [
  [["race"], "half-elf"],
  [["background"], "acolyte"],
];

const builder = () => within(screen.getByRole("region", { name: "Builder" }));
const rail = () => within(screen.getByRole("navigation", { name: "Steps" }));
/** The level and the name of each group heading and section heading of the step, in page order, with no mark. */
const outline = () =>
  [...screen.getByRole("region", { name: "Builder" }).querySelectorAll("h3, h4")].map(
    (h) => `${h.tagName} ${h.textContent?.replace(/,(Choose \d+|Done|Remove \d+)$/, "")}`,
  );
/** The "Already has" Source tags of a group. */
const alreadyHas = (group: string) => {
  const line = within(builder().getByRole("group", { name: group })).queryByRole("group", { name: "Already has" });
  return line ? [...line.querySelectorAll("[data-source-tag]")].map((tag) => tag.textContent) : [];
};

test("a half-elf acolyte: the Skills and Languages groups, what it already has, and one merged Languages section", () => {
  open("Proficiencies", "barbarian", HALF_ELF_ACOLYTE);
  expect(outline()).toEqual(["H3 Skills", "H4 Skills: Barbarian", "H4 Skills: Half-Elf", "H3 Languages", "H4 Languages: Acolyte, Half-Elf"]);
  // A group with no selection does not show.
  expect(builder().queryByRole("group", { name: "Tools" })).toBeNull();
  expect(alreadyHas("Skills")).toEqual(["Insight (Acolyte)", "Religion (Acolyte)"]);
  expect(alreadyHas("Languages")).toEqual(["Common (Half-Elf)", "Elvish (Half-Elf)"]);
  // The entries are Source tags, not ui Tokens: no X and no action (ORC-504).
  for (const line of builder().getAllByRole("group", { name: "Already has" })) {
    expect(within(line).queryByRole("button")).toBeNull();
    expect(line.querySelector(".ui-token")).toBeNull();
    expect(
      within(line)
        .getAllByRole("listitem")
        .map((item) => item.textContent),
    ).toEqual([...line.querySelectorAll("[data-source-tag]")].map((tag) => tag.textContent));
  }
  // The heading has the left mark in its text.
  expect(within(section("Languages: Acolyte, Half-Elf")).getByRole("heading").textContent).toBe("Languages: Acolyte, Half-Elf,Choose 3");
});

test("an item that the character has from another source is not available, with that source as the reason", async () => {
  open("Proficiencies", "barbarian", HALF_ELF_ACOLYTE);
  await pickIn(section("Skills: Half-Elf"), "Perception");
  expect(picksIn(section("Skills: Half-Elf"))).toEqual(["Perception"]);
  const perception = within(section("Skills: Barbarian")).getByRole("button", { name: "Perception" });
  expect([perception.hasAttribute("disabled"), perception.querySelector("[data-reason]")?.textContent]).toEqual([true, "From Half-Elf"]);
  // A pick is not a token of "Already has".
  expect(alreadyHas("Skills")).toEqual(["Insight (Acolyte)", "Religion (Acolyte)"]);
});

test("a rogue: the skill section, then the Expertise section, in the Skills group", async () => {
  open("Proficiencies", "rogue");
  expect(outline()).toEqual(["H3 Skills", "H4 Skills: Rogue", "H4 Expertise: Rogue"]);
  await pickIn(section("Expertise: Rogue"), "Two Skills");
  // The pick opens the choice of skills after the Expertise section.
  expect(outline()).toEqual(["H3 Skills", "H4 Skills: Rogue", "H4 Expertise: Rogue", "H4 Skill Expertise: Rogue"]);
});

test("a dwarf rogue has a Tools group with the rogue's thieves' tools", () => {
  open("Proficiencies", "rogue", [[["race"], "dwarf"]]);
  expect(outline()).toEqual(["H3 Skills", "H4 Skills: Rogue", "H4 Expertise: Rogue", "H3 Tools", "H4 Tools: Dwarf"]);
  expect(alreadyHas("Tools")).toEqual(["Thieves' Tools (Rogue)"]);
});

test("the rail counts these picks on the Proficiencies step only, and the Race and Background steps do not show them", () => {
  open("Race", "barbarian", HALF_ELF_ACOLYTE);
  expect(rail().getByRole("button", { name: "Proficiencies, choose 7" })).toBeTruthy();
  expect(rail().getByRole("button", { name: "Race" })).toBeTruthy();
  expect(rail().getByRole("button", { name: "Background" })).toBeTruthy();
  // The block of the race (ORC-348) has a line to Proficiencies in place of these sections.
  expect(outline()).toEqual(["H3 Half-Elf", `H4 ${OTHER_STEPS_TITLE}`]);
  cleanup();
  open("Background", "barbarian", HALF_ELF_ACOLYTE);
  // The block of the background (ORC-347) has a line to Proficiencies in place of these sections.
  expect(outline()).toEqual(["H3 Acolyte", `H4 ${OTHER_STEPS_TITLE}`]);
});
