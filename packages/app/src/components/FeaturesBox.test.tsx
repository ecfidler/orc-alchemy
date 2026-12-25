// The box "Features & traits" with its tabs (ORC-472, features-and-traits.md "The tabs" and "Groups"): the tab row,
// a resource group in each class tab with the shared count, the cost button of a class tab, the type marks, and the
// open tab in localStorage by the id of the character; the closed entries and Close all (ORC-473); the Organize mode
// (ORC-474).
import { evaluate } from "@orc-alchemy/engine";
import { GOLDEN_CHARACTERS } from "@orc-alchemy/engine/golden/characters";
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { useState } from "react";
import { afterEach, beforeAll, expect, test, vi } from "vitest";
import type { PlayedEntity } from "../engine/character-2014.ts";
import { closedIds, setClosedIds } from "../engine/closed.ts";
import { loadEngine } from "../engine/engine.ts";
import type { Entity2014 } from "../engine/engine-2014.ts";
import { organization, setOrganization } from "../engine/organization.ts";
import { sheetOf } from "../engine/sheet.ts";
import { toSheet2024 } from "../engine/sheet-2024.ts";
import type { SheetPlay } from "../engine/sheet-play.ts";
import { withPicks } from "../engine/test-characters.ts";
import { withSpent } from "../engine/test-play.ts";
import { clericPaladin, monk20 } from "../resources/test-characters.ts";
import { packCharacter, packSheetOf } from "../resources/test-resource-pack.ts";
import { FEATURES_TAB_KEY } from "../state/features-tab.ts";
import { CharacterSheet } from "./CharacterSheet.tsx";
import { FeaturesBox } from "./FeaturesBox.tsx";
import { playMocks, sheetTestHooks } from "./test-sheet.ts";

sheetTestHooks();
beforeAll(() => loadEngine());
afterEach(() => localStorage.clear());

/** A cleric 6 / paladin 4 with a race and a background, so that the tabs Race and Background show. */
const clericPaladinElf = () =>
  withPicks(clericPaladin(), [
    [["race"], "elf"],
    [["background"], "acolyte"],
  ]);

/** The record of the last PlaySheet, for a test that reads the closed ids. */
let record: Entity2014 | null = null;

/** The sheet page in small: the spent counts, the closed ids and the organization of the character change with the controls. */
function PlaySheet({ start, characterId }: { start: PlayedEntity; characterId?: string }) {
  const [character, setCharacter] = useState(start);
  const { entity } = character;
  record = entity;
  const setEntity = (change: (entity: Entity2014) => Entity2014) => setCharacter((now) => ({ ...now, entity: change(now.entity) }));
  const write = (id: string, spent: number) => setCharacter((now) => withSpent(now, [id, spent]));
  const play: SheetPlay = {
    ...playMocks(),
    onUses: write,
    onCost: (cost) => {
      if (!("slot" in cost) && cost.spent !== null) write(cost.id, cost.spent);
    },
    closed: closedIds(entity),
    onClosed: (ids) => setEntity((now) => setClosedIds(now, ids)),
    organization: organization(entity),
    onOrganization: (next) => setEntity((now) => setOrganization(now, next)),
  };
  return <CharacterSheet sheet={sheetOf(character)} play={play} characterId={characterId} />;
}

const box = () => within(screen.getByRole("group", { name: "Features & traits" }));
const tabNames = () =>
  box()
    .getAllByRole("tab")
    .map((tab) => tab.textContent);
const openTab = () => box().getByRole("tab", { selected: true }).textContent;
const panel = () => within(box().getByRole("tabpanel"));
const click = (element: HTMLElement) => act(() => fireEvent.click(element));

test("a cleric 6 / paladin 4 has the tabs All, Cleric, Paladin, Race and Background, and opens on All", () => {
  render(<PlaySheet start={clericPaladinElf()} />);
  expect(tabNames()).toEqual(["All", "Cleric", "Paladin", "Race", "Background"]);
  expect(openTab()).toBe("All");
  // The panel has the name of the open tab. The All tab has the sections of today, no group and no type mark.
  expect(box().getByRole("tabpanel", { name: "All" })).toBeTruthy();
  expect(
    panel()
      .getAllByRole("heading", { level: 3 })
      .map((h) => h.textContent),
  ).toEqual(["Resources", "Actions", "Features, Traits, and Feats"]);
  expect(panel().queryByRole("img", { name: "Action" })).toBeNull();
  expect(panel().getByRole("button", { name: /^Channel Divinity: Turn Undead: spend/ }).textContent).toBe("1 Channel Divinity");
});

test("the Cleric tab has its Channel Divinity group; the Paladin tab shows the same count after a spend", () => {
  render(<PlaySheet start={clericPaladinElf()} />);
  click(box().getByRole("tab", { name: "Cleric" }));
  expect(box().getByRole("tabpanel", { name: "Cleric" })).toBeTruthy();
  const divinity = within(panel().getByRole("group", { name: "Channel Divinity" }).closest(".ui-resource-group") as HTMLElement);
  expect(divinity.getByRole("slider", { name: "Channel Divinity" })).toHaveAttribute("aria-valuetext", "0 of 2 spent");
  // An option shows its short name and its type mark; its cost button has the form of a class tab.
  expect(divinity.getByText("Turn Undead")).toBeTruthy();
  expect(divinity.queryByText("Channel Divinity: Turn Undead")).toBeNull();
  expect(divinity.getAllByRole("img", { name: "Action" }).length).toBeGreaterThan(0);
  const turn = divinity.getByRole("button", { name: /^Channel Divinity: Turn Undead: spend/ });
  expect(turn.textContent).toBe("1 use");
  click(turn);
  expect(panel().getByRole("slider", { name: "Channel Divinity" })).toHaveAttribute("aria-valuetext", "1 of 2 spent");

  click(box().getByRole("tab", { name: "Paladin" }));
  expect(openTab()).toBe("Paladin");
  expect(panel().getByRole("slider", { name: "Channel Divinity" })).toHaveAttribute("aria-valuetext", "1 of 2 spent");
  expect(panel().getByText("Sacred Weapon")).toBeTruthy();
  expect(panel().queryByText("Turn Undead")).toBeNull();
});

test("the open tab comes back from localStorage for the same id; another id, and a stale stored tab, open All", () => {
  const start = clericPaladinElf();
  render(<PlaySheet start={start} characterId="c-1" />);
  click(box().getByRole("tab", { name: "Paladin" }));
  expect(JSON.parse(localStorage.getItem(FEATURES_TAB_KEY) ?? "{}")).toEqual({ "c-1": "class/paladin" });
  cleanup();

  render(<PlaySheet start={start} characterId="c-1" />);
  expect(openTab()).toBe("Paladin");
  cleanup();
  render(<PlaySheet start={start} characterId="c-2" />);
  expect(openTab()).toBe("All");
  cleanup();

  // A stored tab that the character does not show opens All.
  localStorage.setItem(FEATURES_TAB_KEY, JSON.stringify({ "c-3": "class/wizard" }));
  render(<PlaySheet start={start} characterId="c-3" />);
  expect(openTab()).toBe("All");
  cleanup();

  // Without an id the tab is in React state only.
  localStorage.clear();
  render(<PlaySheet start={start} />);
  click(box().getByRole("tab", { name: "Race" }));
  expect(openTab()).toBe("Race");
  expect(localStorage.getItem(FEATURES_TAB_KEY)).toBeNull();
});

test("without play, as in the builder preview, a class tab has no cost button", () => {
  render(<CharacterSheet sheet={sheetOf(clericPaladinElf())} preview />);
  click(box().getByRole("tab", { name: "Cleric" }));
  expect(panel().getByText("Turn Undead")).toBeTruthy();
  expect(panel().queryByRole("button", { name: /: spend/ })).toBeNull();
});

test("a 2024 sheet has the tab Species", () => {
  const golden = GOLDEN_CHARACTERS.find((character) => character.name.startsWith("Fighter"))!;
  const built = evaluate(golden.checks[golden.checks.length - 1]!.entity, { rules: "2024" }).built;
  render(<CharacterSheet sheet={toSheet2024(built)} edition="2024" />);
  expect(tabNames()).toContain("Species");
  expect(tabNames()).not.toContain("Race");
  click(box().getByRole("tab", { name: "Species" }));
  expect(box().getByRole("tabpanel", { name: "Species" })).toBeTruthy();
});

/** The state of each chevron of the panel, by the name of its row. */
const chevrons = () =>
  panel()
    .queryAllByRole("button", { name: /, (open|closed)$/ })
    .map((button) => button.getAttribute("aria-label") ?? "");
const closedNow = () => closedIds(record as Entity2014);

test("an entry closed in one tab is closed in each tab, and a closed group shows only its heading", () => {
  render(<PlaySheet start={monk20()} />);
  // A new character has all open.
  expect(chevrons().every((name) => name.endsWith(", open"))).toBe(true);
  click(panel().getByRole("button", { name: "Flurry of Blows, open" }));
  expect(closedNow()).toEqual(["class/monk/flurry-of-blows"]);
  // A closed entry keeps its name and its cost button, and has no text.
  expect(panel().getByRole("button", { name: /^Flurry of Blows: spend/ })).toBeTruthy();

  click(box().getByRole("tab", { name: "Monk" }));
  expect(panel().getByRole("button", { name: "Flurry of Blows, closed" })).toBeTruthy();
  // The click on the name closes the resource group: its bubble keeps the count, and its options go. A closed resource
  // hides its rest tag; a closed entry keeps its tag (EntrySection.test.tsx).
  const tag = () => panel().getByRole("group", { name: "Ki" }).querySelector(".ui-use-bubble-tag");
  expect(tag()).not.toBeNull();
  click(panel().getByText("Ki"));
  expect(tag()).toBeNull();
  expect(panel().getByRole("button", { name: "Ki, closed" })).toBeTruthy();
  expect(panel().getByRole("button", { name: "Ki, 20 of 20 ki points left" })).toBeTruthy();
  expect(panel().queryByText("ki points")).toBeNull();
  expect(panel().queryByText("Flurry of Blows")).toBeNull();
  expect(closedNow()).toEqual(["class/monk/flurry-of-blows", "resource/monk/ki"]);
  // The Ki bubble of the All tab has the id of the count, which is the id of the resource.
  click(box().getByRole("tab", { name: "All" }));
  expect(panel().getByRole("button", { name: "Ki, closed" })).toBeTruthy();
});

test("Close all closes each entry, group and option; a click on a heading then shows one line for each option; Open all opens all", () => {
  render(<PlaySheet start={monk20()} />);
  click(box().getByRole("tab", { name: "Monk" }));
  click(box().getByRole("button", { name: "Close all" }));
  expect(chevrons().length).toBeGreaterThan(5);
  expect(chevrons().every((name) => name.endsWith(", closed"))).toBe(true);
  click(panel().getByRole("button", { name: "Ki, closed" }));
  // The options show, each closed: its name and its cost button, and no text.
  expect(panel().getByRole("button", { name: "Flurry of Blows, closed" })).toBeTruthy();
  expect(panel().getByRole("button", { name: /^Flurry of Blows: spend/ })).toBeTruthy();
  expect(closedNow()).toContain("class/monk/flurry-of-blows");
  click(box().getByRole("button", { name: "Open all" }));
  expect(closedNow()).toEqual([]);
  expect(chevrons().every((name) => name.endsWith(", open"))).toBe(true);
});

test("without play, the chevrons change the view only, and the box has no footer", () => {
  render(<CharacterSheet sheet={sheetOf(monk20())} preview />);
  expect(box().queryByRole("button", { name: "Close all" })).toBeNull();
  expect(box().queryByRole("button", { name: "Organize" })).toBeNull();
  click(panel().getByRole("button", { name: "Flurry of Blows, open" }));
  expect(panel().getByRole("button", { name: "Flurry of Blows, closed" })).toBeTruthy();
  click(box().getByRole("tab", { name: "Monk" }));
  expect(panel().getByRole("button", { name: "Flurry of Blows, closed" })).toBeTruthy();
});

/** The names of the rows of a list of the Organize mode, without the rows of the lists in them. */
const rowNames = (list: HTMLElement) => [...list.children].map((row) => row.querySelector(".ui-move-content > span")?.textContent ?? "");
const statusLine = () => box().getByRole("status").textContent;
const organizeMonk = () => {
  render(<PlaySheet start={monk20()} />);
  click(box().getByRole("tab", { name: "Monk" }));
  click(box().getByRole("button", { name: "Organize" }));
};

test("Organize starts the mode: a status line, one short row for each item, and the options of a group closed in play", () => {
  render(<PlaySheet start={monk20()} />);
  click(box().getByRole("tab", { name: "Monk" }));
  click(panel().getByRole("button", { name: "Ki, open" }));
  click(box().getByRole("button", { name: "Organize" }));
  expect(document.activeElement).toBe(box().getByRole("button", { name: "Done" }));
  expect(statusLine()).toBe("The tab Monk. Drag a row, or use the arrows.");
  expect(box().queryByRole("button", { name: "Close all" })).toBeNull();
  // A short row has no count, no cost button and no text.
  expect(panel().queryByRole("button", { name: /: spend|left$/ })).toBeNull();
  expect(panel().queryByText("ki points", { exact: false })).toBeNull();
  const rows = rowNames(panel().getByRole("list", { name: "Monk" }));
  expect(rows[0]).toBe("Ki");
  expect(panel().getByRole("button", { name: "Move Ki up" })).toHaveProperty("disabled", true);
  expect(rowNames(panel().getByRole("list", { name: "Ki" }))).toContain("Flurry of Blows");

  click(box().getByRole("button", { name: "Done" }));
  expect(document.activeElement).toBe(box().getByRole("button", { name: "Organize" }));
  expect(box().queryByRole("status")).toBeNull();
  expect(panel().getByRole("button", { name: "Ki, closed" })).toBeTruthy();
  expect(organization(record as Entity2014)).toEqual({});
});

test("an arrow moves a row and saves the full order of the tab at once; the status line says it; play shows the order", () => {
  organizeMonk();
  const list = () => panel().getByRole("list", { name: "Monk" });
  const names = rowNames(list());
  const second = names[1];
  click(panel().getByRole("button", { name: `Move ${second} up` }));
  expect(rowNames(list())).toEqual([second, names[0], ...names.slice(2)]);
  expect(statusLine()).toBe(`${second} moved up: place 1 of ${names.length}.`);
  expect(organization(record as Entity2014).orders?.["class/monk"]).toHaveLength(names.length);
  // An option moves in its group.
  const options = rowNames(panel().getByRole("list", { name: "Ki" }));
  click(panel().getByRole("button", { name: `Move ${options[0]} down` }));
  expect(rowNames(panel().getByRole("list", { name: "Ki" }))).toEqual([options[1], options[0], ...options.slice(2)]);
  expect(statusLine()).toBe(`${options[0]} moved down: place 2 of ${options.length}.`);
  expect(organization(record as Entity2014).optionOrders?.["resource/monk/ki"]?.slice(0, 2)).toEqual(
    [options[1], options[0]].map((name) => `class/monk/${name.toLowerCase().replaceAll(" ", "-")}`),
  );

  click(box().getByRole("button", { name: "Done" }));
  const before = (a: string, b: string) => panel().getAllByText(a)[0].compareDocumentPosition(panel().getAllByText(b)[0]) & Node.DOCUMENT_POSITION_FOLLOWING;
  expect(before(second, "Ki")).toBeTruthy();
  expect(before(options[1], options[0])).toBeTruthy();
});

test("in the mode the All tab has the note and no move control; a change of the tab gives the hint of the new tab", () => {
  organizeMonk();
  click(panel().getByRole("button", { name: "Move Ki down" }));
  expect(statusLine()).toMatch(/^Ki moved down/);
  click(box().getByRole("tab", { name: "All" }));
  expect(statusLine()).toBe("The All tab keeps the order of the app. Open a different tab to change its order.");
  expect(panel().queryAllByRole("button")).toEqual([]);
  click(box().getByRole("tab", { name: "Monk" }));
  expect(statusLine()).toBe("The tab Monk. Drag a row, or use the arrows.");
});

test("a pack resource shows with its options and costs, and a plain use with Unlimited shows the word in its bubble (ORC-476)", () => {
  render(<CharacterSheet sheet={packSheetOf(packCharacter("tinker", 5, { picks: ["gadgets", ["spring", "hook"]] }))} play={playMocks()} />);
  // The section Resources has Steam: 2 × the proficiency bonus 3.
  expect(box().getByRole("slider", { name: "Steam" })).toHaveAttribute("aria-valuetext", "0 of 6 spent");
  expect(box().getByRole("button", { name: /^Hook: spend/ }).textContent).toBe("2 steam points");
  expect(box().getByRole("button", { name: /^Spring: spend/ }).textContent).toBe("1 steam point");
  // Spark: a table by level, Unlimited at level 5. No circles and no count.
  const spark = box().getByRole("group", { name: "Spark" });
  expect(within(spark).getByText("Unlimited")).toBeTruthy();
  expect(spark.querySelectorAll(".ui-slot-circle")).toHaveLength(0);
  expect(within(spark).queryByRole("img", { name: /uses spent/ })).toBeNull();
  expect(box().getByRole("group", { name: "Tool Sense" }).querySelectorAll(".ui-slot-circle")).toHaveLength(6);
  // The class tab has the Steam group with its options.
  click(box().getByRole("tab", { name: /^Tinker/ }));
  const steam = within(panel().getByRole("group", { name: "Steam" }).closest(".ui-resource-group") as HTMLElement);
  expect(["Hook", "Spring", "Vent", "Overdrive"].map((name) => steam.queryAllByText(name).length > 0)).toEqual([true, true, true, true]);
  expect(steam.queryByText("Boiler Burst")).toBeNull();
});

test("a pack subclass feature with a cost shows below Ki in the class tab, and its cost button spends 2 ki points (ORC-478)", () => {
  const play = playMocks();
  render(<CharacterSheet sheet={packSheetOf(packCharacter("monk", 3, { subclass: [3, "way-of-the-kettle"] }))} play={play} />);
  click(box().getByRole("tab", { name: /^Monk/ }));
  const ki = within(panel().getByRole("slider", { name: "Ki" }).closest(".ui-resource-group") as HTMLElement);
  const button = ki.getByRole("button", { name: /^Kettle Strike: spend/ });
  expect(button.textContent).toBe("2 ki points");
  click(button);
  expect(play.onCost).toHaveBeenCalledWith({ id: "resource/monk/ki", spent: 2, status: "Kettle Strike: 2 ki points spent, 1 left." });
});

test("a change from the wide layout to the phone layout without a remount sets the height of the stuck tab row (ORC-481)", () => {
  // jsdom has no layout: each element is 37px high.
  const height = vi.spyOn(HTMLElement.prototype, "offsetHeight", "get").mockReturnValue(37);
  try {
    const sheet = sheetOf(monk20());
    const { rerender } = render(<FeaturesBox sheet={sheet} edition="2014" scrolls />);
    const rowHeight = () => box().getByRole("tablist").closest<HTMLElement>("[style]")?.style.getPropertyValue("--features-row-height");
    rerender(<FeaturesBox sheet={sheet} edition="2014" scrolls={false} />);
    expect(rowHeight()).toBe("37px");
  } finally {
    height.mockRestore();
  }
});
