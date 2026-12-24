import { expect, test } from "vitest";
import { type TextPiece, textChanges } from "./text-changes.ts";

/** The pieces as one text: "[2d6→3d6] extra damage". */
const shown = (pieces: TextPiece[]) => pieces.map((p) => (p.kind === "same" ? p.text : `[${p.old ?? ""}→${p.new ?? ""}]`)).join("");
const compare = (before: string, after: string, listed?: [string, string]) => shown(textChanges(before, after, listed));

test("whole words change, and the punctuation around them stays", () => {
  expect(textChanges("Deal 2d6.", "Deal 3d6.")).toEqual([
    { kind: "same", text: "Deal " },
    { kind: "change", old: "2d6", new: "3d6" },
    { kind: "same", text: "." },
  ]);
  expect(compare("Heal (1d10 +1) HPs, once.", "Heal (1d10 +2) HPs, once.")).toBe("Heal (1d10 [+1→+2]) HPs, once.");
  expect(compare("A DC 13 save, then a DC 13 check.", "A DC 14 save, then a DC 14 check.")).toBe("A DC [13→14] save, then a DC [13→14] check.");
  expect(compare("One additional die for criticals.", "Two additional dice for criticals.")).toBe("[One→Two] additional [die→dice] for criticals.");
});

test("words next to each other are one change", () => {
  expect(compare("You succeed on a percentile roll.", "You succeed automatically.")).toBe("You succeed [on a percentile roll→automatically].");
});

test("an item of a list stays when the list grows after it", () => {
  // Favored Enemy at Ranger 6, and Natural Explorer at Ranger 10.
  expect(compare("checks to track gnoll and troglodyte creatures.", "checks to track gnoll, troglodyte, and giant creatures.")).toBe(
    "checks to track gnoll[ and→,] troglodyte[→, and giant] creatures.",
  );
  expect(compare("Your favored terrain types are swamp and arctic.", "Your favored terrain types are swamp, arctic, and coast.")).toBe(
    "Your favored terrain types are swamp[ and→,] arctic[→, and coast].",
  );
  expect(compare("track gnoll and orc creatures", "track gnoll, orc, and elf creatures")).toBe("track gnoll[ and→,] orc[→, and elf] creatures");
});

test("words that only come or only go have nothing in their place, and the spaces stay outside", () => {
  expect(compare("Your terrain is forest.", "Your terrain is forest and mountain.")).toBe("Your terrain is forest [→and mountain].");
  expect(compare("Once per day, cast it.", "Cast it.")).toBe("[Once per day, cast→Cast] it.");
  expect(compare("Move up to 10 ft. slowly.", "Move up to 10 ft.")).toBe("Move up to 10 ft. [slowly.→]");
  expect(compare("", "New text.")).toBe("[→New text.]");
});

test("a change that another line lists is not marked", () => {
  const before = "A pool of 5 HPs. Expend 5 points within 10 ft.";
  expect(compare(before, "A pool of 10 HPs. Expend 5 points within 10 ft.", ["5", "10"])).toBe("A pool of 10 HPs. Expend 5 points within 10 ft.");
  expect(compare(before, "A pool of 10 HPs. Expend 5 points within 30 ft.", ["5", "10"])).toBe("A pool of 10 HPs. Expend 5 points within [10→30] ft.");
});
