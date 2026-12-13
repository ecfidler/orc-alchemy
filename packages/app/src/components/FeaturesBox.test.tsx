// The box "Features & traits" with its tabs (ORC-472, features-and-traits.md "The tabs" and "Groups"): the tab row,
// a resource group in each class tab with the shared count, the cost button of a class tab, the type marks, and the
// open tab in localStorage by the id of the character.
import { evaluate } from "@orc-alchemy/engine";
import { GOLDEN_CHARACTERS } from "@orc-alchemy/engine/golden/characters";
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { useState } from "react";
import { afterEach, beforeAll, expect, test } from "vitest";
import { engine, loadEngine, type StrictEntity } from "../engine/engine.ts";
import type { SheetPlay } from "../engine/sheet.ts";
import { toSheet2024 } from "../engine/sheet-2024.ts";
import { setFeatureSpent } from "../engine/spent.ts";
import { sheetSpentFeatures } from "../resources/sheet-resources.ts";
import { clericPaladin, sheetOf } from "../resources/test-characters.ts";
import { FEATURES_TAB_KEY } from "../state/features-tab.ts";
import { CharacterSheet } from "./CharacterSheet.tsx";
import { playMocks, sheetTestHooks } from "./test-sheet.ts";

sheetTestHooks();
beforeAll(() => loadEngine());
afterEach(() => localStorage.clear());

/** A cleric 6 / paladin 4 with a race and a background, so that the tabs Race and Background show. */
const clericPaladinElf = () => {
  const e = engine();
  return e.select(e.select(clericPaladin(), ["race"], "elf"), ["background"], "acolyte") as StrictEntity;
};

/** The sheet page in small: the spent counts of the character change with the uses and the cost buttons. */
function PlaySheet({ start, characterId }: { start: StrictEntity; characterId?: string }) {
  const [entity, setEntity] = useState(start);
  const write = (id: string, spent: number) => setEntity((now) => setFeatureSpent(engine(), now, sheetSpentFeatures(sheetOf(now)), id, spent));
  const play: SheetPlay = {
    ...playMocks(),
    onUses: write,
    onCost: (cost) => {
      if (!("slot" in cost) && cost.spent !== null) write(cost.id, cost.spent);
    },
  };
  return <CharacterSheet sheet={sheetOf(entity)} play={play} characterId={characterId} />;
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
