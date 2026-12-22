// The tests of the vitals panel of the character sheet. Each test renders the whole sheet.
import { optionNames, pickOption } from "@orc-alchemy/ui/testing";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { expect, test } from "vitest";
import { toSheet } from "../engine/sheet.ts";
import { CharacterSheet } from "./CharacterSheet.tsx";
import { expectedOf, playMocks, sheet, sheetTestHooks } from "./test-sheet.ts";

sheetTestHooks();

test("the builder preview leaves out temporary hit points and death saves", () => {
  render(<CharacterSheet sheet={{ ...sheet, currentHitPoints: 20 }} preview />);
  expect(screen.getByLabelText("Hit Points").textContent).toBe("20 / 28");
  expect(screen.queryByLabelText("Temporary")).toBeNull();
  expect(screen.queryByRole("img", { name: /^(Successes|Failures):/ })).toBeNull();
  // The preview shows the play state of the hit dice, and the box is not a button.
  expect(screen.getByRole("group", { name: "Hit dice" }).textContent).toBe("3 / 3d10");
  expect(screen.queryByRole("button", { name: /^Hit dice/ })).toBeNull();
});

// ORC-176: layout fixes from the level 20 audit.
test("the speed qualifier and the other speeds are separate small lines under the first speed", () => {
  render(
    <CharacterSheet
      sheet={{
        ...sheet,
        speeds: [
          { feet: 60, label: "unarmored" },
          { feet: 30, label: "armored" },
        ],
      }}
    />,
  );
  const speed = screen.getByRole("group", { name: "Speed" });
  expect(speed.textContent).toBe("60 ft. unarmored30 ft. armored");
  // The qualifier is not in the large number font: it has the label size (ORC-485).
  expect(within(speed).getByText("unarmored").className).toContain("text-[10.5px]");
});

test("a character with no race shows no speed: a dash, with the muted caption No race (ORC-485)", () => {
  render(<CharacterSheet sheet={{ ...sheet, race: null, subrace: null, speeds: [{ feet: 0, label: null }] }} />);
  const speed = screen.getByRole("group", { name: "Speed" });
  expect(speed.textContent).toBe("— No race");
  expect(within(speed).getByText("No race").className).toContain("text-ink-muted");
});

/**
 * A sheet with the rows of fighter-20 and no worn pair stored, with the stored AC pick `pick` of a saved character
 * (ORC-325): with none, the best pair shows; with one, its pair is the worn pair (ORC-557).
 */
const pickedSheet = (pick: unknown = undefined) =>
  toSheet(expectedOf("fighter-20"), pick === undefined ? {} : { "~:orcpub.entity.strict/values": { "~:orc-alchemy.play/ac-pick": pick } });
/** The rows of the table "AC by armor" as [dot, armor, tag, AC, bold], from the text that shows. */
const acTable = () =>
  within(screen.getByRole("table", { name: "Armor class options" }))
    .getAllByRole("row")
    .slice(1)
    .map((row) => {
      const [dot, armor, ac] = [...row.querySelectorAll("td")];
      const shown = (cell: Element | undefined) => cell?.querySelector("span > span:not([aria-hidden])")?.textContent;
      return [
        dot?.querySelector('[data-icon="check"]') ? "✓" : "",
        shown(armor),
        armor?.querySelector(".uppercase")?.textContent ?? "",
        shown(ac),
        row.className.includes("font-semibold"),
      ];
    });
/** The texts of the checked entries of the open menu "Show AC for". */
const checkedEntries = async () =>
  within(await screen.findByRole("menu", { name: "Show AC for" }))
    .getAllByRole("menuitemradio")
    .filter((item) => item.getAttribute("aria-checked") === "true")
    .map((item) => item.textContent);

test("with play, the Armor Class box is a button that opens the menu Show AC for: each row of the table; a pick calls play.onAcPick with its pair (ORC-325, ORC-557)", async () => {
  const play = playMocks();
  render(<CharacterSheet sheet={pickedSheet()} play={play} />);
  const box = screen.getByRole("button", { name: "Armor class, 20" });
  expect([box.getAttribute("aria-haspopup"), box.textContent]).toEqual(["menu", "20Armor Class"]);
  // The box is not a group in play: the button names it.
  expect(screen.queryByRole("group", { name: "Armor Class" })).toBeNull();
  expect(await optionNames(box)).toEqual(["Chain Mail + Shield 18", "Chain Mail 16", "Plate + Shield 20", "Plate 18", "Unarmored + Shield 15", "Unarmored 13"]);
  // With no worn pair, the best pair shows, and its entry is checked.
  fireEvent.click(box);
  expect(await checkedEntries()).toEqual(["Plate + Shield 20"]);
  fireEvent.keyDown(screen.getByRole("menu"), { key: "Escape" });
  await pickOption(box, "Chain Mail 16");
  expect(play.onAcPick).toHaveBeenLastCalledWith({ armor: "chain-mail", shield: null });
  await pickOption(box, "Unarmored 13");
  expect(play.onAcPick).toHaveBeenLastCalledWith({ armor: null, shield: null });
  expect(play.onAcPick).toHaveBeenCalledTimes(2);
});

test("given a stored AC pick and no worn armor, its pair is the worn pair: the box shows its AC, its row has the E and the tag worn, and the menu checks it (ORC-557)", async () => {
  render(<CharacterSheet sheet={pickedSheet({ "~:armor": "~:chain-mail", "~:shield": null })} play={playMocks()} />);
  const box = screen.getByRole("button", { name: "Armor class, 16" });
  expect(box.textContent).toBe("16Armor Class");
  expect(acTable()).toEqual([
    ["", "Chain Mail + Shield", "", "18", false],
    ["✓", "Chain Mail", "worn", "16", true],
    ["", "Plate + Shield", "", "20", false],
    ["", "Plate", "", "18", false],
    ["", "Unarmored + Shield", "", "15", false],
    ["", "Unarmored", "", "13", false],
  ]);
  expect(screen.getAllByRole("img", { name: "Shows in the Armor Class box" })).toHaveLength(1);
  fireEvent.click(box);
  expect(await checkedEntries()).toEqual(["Chain Mail 16"]);
});

test("a stored pair that is not in the table is ignored: the best AC shows, no row is worn, and its row is checked (ORC-325)", async () => {
  render(<CharacterSheet sheet={pickedSheet({ "~:armor": "~:leather", "~:shield": null })} play={playMocks()} />);
  const box = screen.getByRole("button", { name: "Armor class, 20" });
  expect(acTable().filter(([dot, , tag]) => dot === "✓" || tag === "worn")).toEqual([["✓", "Plate + Shield", "", "20", true]]);
  fireEvent.click(box);
  expect(await checkedEntries()).toEqual(["Plate + Shield 20"]);
});

test("without play, the Armor Class box is not a button; the table shows the same marks (ORC-325)", () => {
  render(<CharacterSheet sheet={pickedSheet({ "~:armor": "~:plate", "~:shield": null })} />);
  expect(screen.queryByRole("button", { name: /^Armor class/ })).toBeNull();
  expect(screen.getByLabelText("Armor Class").textContent).toBe("18");
  expect(acTable().filter(([dot, , tag]) => dot === "✓" || tag === "worn")).toEqual([["✓", "Plate", "worn", "18", true]]);
});

test("before the info of the items loads, the Armor Class box is a button already, and the rows of its menu are disabled (no layout shift)", async () => {
  render(<CharacterSheet sheet={pickedSheet()} play={{ ...playMocks(), onAcPick: undefined }} />);
  fireEvent.click(screen.getByRole("button", { name: "Armor class, 20" }));
  const rows = within(await screen.findByRole("menu", { name: "Show AC for" })).getAllByRole("menuitemradio");
  expect(rows).toHaveLength(6);
  for (const row of rows) expect(row).toHaveAttribute("aria-disabled", "true");
});
