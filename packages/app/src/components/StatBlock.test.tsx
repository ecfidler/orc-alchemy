// The stat block of a creature (docs/design/wild-shape.md "The stat block").
import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, beforeAll, expect, test } from "vitest";
import { engine2014, type MonsterRecord2014 } from "../engine/engine-2014.ts";
import { loadMonsters } from "../engine/monsters.ts";
import { StatBlock } from "./StatBlock.tsx";
import { LANTERN_MOTH } from "./stat-block-gallery.tsx";

beforeAll(() => loadMonsters());
afterEach(cleanup);

const srd = (key: string) => engine2014().getRecord("monsters", key) as MonsterRecord2014;
/** The text of each paragraph, in the order of the page. */
const lines = () => [...document.querySelectorAll("p")].map((p) => p.textContent?.trim());
const headings = (level = 4) => screen.queryAllByRole("heading", { level }).map((heading) => heading.textContent);

test("a Wolf has its challenge with the XP, six scores, and the name in front of each trait and action", () => {
  render(<StatBlock monster={srd("wolf")} />);
  expect(lines()).toContain("Challenge 1/4 (50 XP)");
  expect(screen.getAllByRole("definition").map((score) => score.textContent)).toEqual(["12 (+1)", "15 (+2)", "12 (+1)", "3 (−4)", "12 (+1)", "6 (−2)"]);
  expect(lines()).toContainEqual(expect.stringMatching(/^Pack Tactics\. The wolf has advantage/));
  expect(lines()).toContainEqual(expect.stringMatching(/^Bite\. Melee Weapon Attack: \+4 to hit.* Hit: 7 \(2d4 \+ 2\) piercing damage\./));
  expect([...document.querySelectorAll("i")].map((part) => part.textContent)).toEqual(["Melee Weapon Attack:", "Hit:"]);
  expect(headings()).toEqual(["Actions"]);
});

test("a homebrew beast with no challenge rating and no senses has no line Challenge, and its passive Perception", () => {
  render(<StatBlock monster={LANTERN_MOTH} />);
  expect(lines().slice(0, 3)).toEqual(["Hit points 9", "Speed 10 ft., fly 40 ft.", "Senses passive Perception 11"]);
  expect(lines().filter((line) => line?.startsWith("Challenge"))).toEqual([]);
  expect(screen.getAllByRole("term").map((ability) => ability.textContent)).toEqual(["STR", "DEX", "CON", "INT", "WIS"]);
});

test("only the Compendium has the legendary actions; Legendary Resistance is a trait and stays", () => {
  const { rerender } = render(<StatBlock monster={srd("adult-red-dragon")} />);
  expect(lines()).toContainEqual(expect.stringMatching(/^Legendary Resistance \(3\/Day\)\. If the dragon/));
  expect(headings()).toEqual(["Actions"]);
  rerender(<StatBlock monster={srd("adult-red-dragon")} place="compendium" />);
  // The parts of an entry are headings of level 2.
  expect(headings(2)).toEqual(["Actions", "Legendary actions"]);
  expect(lines()).toContainEqual(expect.stringMatching(/^The dragon can take 3 legendary actions/));
  expect(lines()).toContainEqual(expect.stringMatching(/^Wing Attack \(Costs 2 Actions\)\. /));
});

test("in the tab, the block of a Wolf starts at the skills", () => {
  render(<StatBlock monster={srd("wolf")} place="tab" />);
  expect(lines()[0]).toBe("Skills Perception +3, Stealth +4");
  expect(screen.queryAllByRole("term")).toEqual([]);
});

test("a text keeps its line breaks, and the Markdown of a pack shows as blocks", () => {
  render(
    <StatBlock
      monster={{
        ...LANTERN_MOTH,
        traits: [
          { name: "Spells", description: "It can cast these spells:\nAt will: light" },
          { name: "Moods", description: "Roll a _d4_.\n\n| d4 | Mood |\n|---|---|\n| 1 | Calm |" },
          { name: "Empty", description: "" },
        ],
      }}
    />,
  );
  expect(lines()).toEqual(expect.arrayContaining(["Spells. It can cast these spells:", "At will: light", "Moods. Roll a d4.", "Empty."]));
  expect(within(screen.getByRole("table")).getByRole("cell", { name: "Calm" })).toBeTruthy();
});

test.each([
  ["marks in italics", "_Melee Weapon Attack:_ +4 to hit, one target. _Hit:_ 7 (2d4 + 2) piercing damage."],
  ["a bold lead", "**Melee Weapon Attack:** +4 to hit, one target. Hit: 7 (2d4 + 2) piercing damage."],
  ["a paragraph of its own for the hit", "Melee Weapon Attack: +4 to hit, one target.\n\nHit: 7 (2d4 + 2) piercing damage."],
])("an attack of a pack with %s has its name on the line of the attack, and no marks", (_, description) => {
  render(<StatBlock monster={{ ...LANTERN_MOTH, traits: undefined, actions: [{ name: "Claw", description }] }} />);
  const text = lines().filter(Boolean).join(" ");
  expect(text).toContain("Claw. Melee Weapon Attack: +4 to hit, one target. Hit: 7 (2d4 + 2) piercing damage.");
  expect(lines()).toContainEqual(expect.stringMatching(/^Claw\. Melee Weapon Attack: \+4/));
  expect([...document.querySelectorAll("i")].some((part) => part.textContent === "Hit:")).toBe(true);
});
