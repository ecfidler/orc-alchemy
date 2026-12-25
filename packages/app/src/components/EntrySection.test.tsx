// The tests of the "Features & traits" section of the character sheet. Each test renders the whole sheet.
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { useState } from "react";
import { expect, test, vi } from "vitest";
import { slotCostChange } from "../engine/cast.ts";
import type { PlayedEntity } from "../engine/character-2014.ts";
import { type PlayAction, slotsChange, usesChange } from "../engine/play-change.ts";
import { type Sheet, type SheetFeature, sheetOf } from "../engine/sheet.ts";
import type { SheetPlay } from "../engine/sheet-play.ts";
import { strictCharacter } from "../engine/test-characters.ts";
import { applied } from "../engine/test-play.ts";
import { clericPaladin, monk20, paladin5, paladinWarlock, singleClass } from "../resources/test-characters.ts";
import { CharacterSheet } from "./CharacterSheet.tsx";
import { orcbrewOf, playMocks, sheet, sheetTestHooks } from "./test-sheet.ts";

sheetTestHooks();

const LONG_REST = "orcpub.dnd.e5.units/long-rest";
/** The uses of a sheet feature, with the unit and name of its record key. */
const usesOf = (name: string, amount: number, recharge: string | null, units: string | null, spent = 0) => ({ amount, recharge, units, name, spent });
/** An action of a sheet made by hand, with the source "other". */
const action = (name: string, text: string, uses?: SheetFeature["uses"]): SheetFeature => ({
  id: `other/${name}`,
  source: { kind: "other" },
  level: null,
  type: "action",
  name,
  text,
  ...(uses ? { uses } : {}),
});
const usesFeatures = (spent: { wind?: number; hands?: number } = {}) => ({
  ...sheet.features,
  actions: [
    action("Second Wind", "Regain hit points.", usesOf("Second Wind", 2, "Short rest", "orcpub.dnd.e5.units/rest", spent.wind)),
    action("Lay on Hands", "Restore hit points.", usesOf("Lay on Hands", 25, "Long rest", LONG_REST, spent.hands)),
    action("Sneak Attack", "Extra damage.", usesOf("Sneak Attack", 1, "Once per turn", "orcpub.dnd.e5.units/turn")),
    action("Dash", "Move again."),
  ],
});
const bubbleOf = (name: string) => within(screen.getByRole("group", { name }));

test("a feature shows its facts under its text, in a bubble and in a plain entry; a closed one hides them (ORC-543)", () => {
  const facts = [{ label: "Extra attacks", value: "2" }];
  const actions = [
    { ...action("Extra Attack", "Attack twice."), facts },
    { ...action("Second Wind", "Regain hit points.", usesOf("Second Wind", 1, "Short rest", "short-rest")), facts },
  ];
  render(<CharacterSheet sheet={{ ...sheet, features: { ...sheet.features, actions } }} />);
  const values = () => screen.queryAllByText("Extra attacks").map((label) => label.closest("div")!.textContent);
  expect(values()).toEqual(["Extra attacks 2", "Extra attacks 2"]);
  fireEvent.click(screen.getByRole("button", { name: "Extra Attack, open" }));
  expect(values()).toEqual(["Extra attacks 2"]);
  fireEvent.click(bubbleOf("Second Wind").getByRole("button", { name: "Second Wind, open" }));
  expect(values()).toEqual([]);
});

test("a limited-use feature sits in a use bubble, with circles, a pool for more than 8 uses, or no circles each turn", () => {
  render(<CharacterSheet sheet={{ ...sheet, features: usesFeatures({ wind: 1, hands: 5 }) }} />);
  // Without play, the bubbles show the spent uses and take no clicks.
  expect(bubbleOf("Second Wind").getByRole("img", { name: "Second Wind uses spent: 1 of 2" })).toBeTruthy();
  expect(bubbleOf("Second Wind").getByText("Short rest")).toBeTruthy();
  expect(bubbleOf("Lay on Hands").getByText("20")).toBeTruthy();
  // Its only button is the chevron, which changes the view (ORC-473).
  expect(
    bubbleOf("Lay on Hands")
      .queryAllByRole("button")
      .map((button) => button.getAttribute("aria-label")),
  ).toEqual(["Lay on Hands, open"]);
  expect(bubbleOf("Sneak Attack").getByText("Once per turn")).toBeTruthy();
  expect(bubbleOf("Sneak Attack").queryByRole("img")).toBeNull();
  expect(screen.queryByRole("group", { name: "Dash" })).toBeNull();
  expect(screen.getByText("Move again.")).toBeTruthy();
});

test("with play, the circles and the pool write the spent uses with play.onUses by the id of the feature (ORC-316, ORC-467)", () => {
  const onUses = vi.fn();
  const play = { ...playMocks(), onUses };
  render(<CharacterSheet sheet={{ ...sheet, features: usesFeatures({ wind: 1, hands: 5 }) }} play={play} />);
  const wind = bubbleOf("Second Wind").getByRole("slider", { name: "Second Wind" });
  expect(wind.getAttribute("aria-valuetext")).toBe("1 of 2 spent");
  fireEvent.keyDown(wind, { key: "ArrowRight" });
  expect(onUses).toHaveBeenLastCalledWith("other/Second Wind", 2);
  fireEvent.click(bubbleOf("Lay on Hands").getByRole("button", { name: "Spend 1 Lay on Hands" }));
  expect(onUses).toHaveBeenLastCalledWith("other/Lay on Hands", 6);
  fireEvent.click(bubbleOf("Lay on Hands").getByRole("button", { name: "Regain 1 Lay on Hands" }));
  expect(onUses).toHaveBeenLastCalledWith("other/Lay on Hands", 4);
  expect(bubbleOf("Lay on Hands").getByRole("button", { name: "Lay on Hands, 20 of 25 left" })).toBeTruthy();
  // Uses each turn have no circles, also with play.
  expect(bubbleOf("Sneak Attack").queryByRole("slider")).toBeNull();
});

// ORC-203: a typed homebrew feature draws the same bubble as an engine entry. sheet.test.ts and e2e check the sections.
test("scaled-uses draws its homebrew uses as the engine's: circles, a pool above 8, and no bubble for 0 uses or fewer", () => {
  render(<CharacterSheet sheet={sheetOf(strictCharacter("scaled-uses-fighter-6-barbarian-1"), { homebrew: orcbrewOf("scaled-uses") })} />);
  expect(bubbleOf("Action Surge").getByRole("img", { name: "Action Surge uses spent: 0 of 1" })).toBeTruthy();
  expect(bubbleOf("Stormcaller").getByRole("img", { name: "Stormcaller uses spent: 0 of 3" })).toBeTruthy();
  expect(bubbleOf("Rolling Gait").getByRole("img").querySelectorAll(".ui-slot-circle")).toHaveLength(7);
  expect(screen.getByRole("group", { name: "Crashing Wave" }).querySelector(".ui-use-pool-count")?.textContent).toBe("30 / 30");
  expect(screen.getByRole("group", { name: "Deep Lungs" }).querySelector(".ui-use-pool-count")?.textContent).toBe("15 / 15");
  // The unit day is "Dawn".
  expect(bubbleOf("Deep Lungs").getByText("Dawn")).toBeTruthy();
  // Undertow resolves to -1 uses: a plain feature.
  expect(screen.queryByRole("group", { name: "Undertow" })).toBeNull();
  expect(screen.getByText("You pull one creature within 30 feet 10 feet toward you.")).toBeTruthy();
});

// The resources (ORC-469, features-and-traits.md, "The resource control" and "The All tab").

/** The sheet page in small: the play state of a character, with the writes and the toast text of routes.tsx. */
function PlaySheet({ start }: { start: PlayedEntity }) {
  const [character, setCharacter] = useState(start);
  const [status, setStatus] = useState({ text: "", key: 0 });
  const say = (text: string) => setStatus((last) => ({ text, key: last.key + 1 }));
  const run = (action: PlayAction) => {
    const next = applied(character, action);
    setCharacter(next.character);
    return next.status;
  };
  const write = (id: string, spent: number) => run(usesChange(id, spent));
  const play: SheetPlay = {
    ...playMocks(),
    status: status.text,
    statusKey: status.key,
    onUses: (id, spent) => {
      write(id, spent);
      say("");
    },
    onCost: (cost) => {
      if ("slot" in cost) return say(run(slotCostChange(cost)));
      if (cost.spent !== null) write(cost.id, cost.spent);
      say(cost.status);
    },
  };
  const sheet = sheetOf(character);
  return <CharacterSheet sheet={sheet} play={play} onSpendSlots={(group, spent) => run(slotsChange(group, spent))} />;
}

const box = () => within(screen.getByRole("group", { name: "Features & traits" }));
const headings = () =>
  box()
    .getAllByRole("heading", { level: 3 })
    .map((h) => h.textContent);
const costButton = (option: string) => box().getByRole("button", { name: new RegExp(`^${option}: spend`) });
/** A disabled cost button keeps the focus and its place in the Tab order, so it is aria-disabled and not disabled. */
const isDisabled = (button: HTMLElement) => button.getAttribute("aria-disabled") === "true" && !button.hasAttribute("disabled");
const click = (element: HTMLElement) => act(() => fireEvent.click(element));

test("a monk 20 has the section Resources first, with the Ki count, and its options spend ki points from it", () => {
  render(<PlaySheet start={monk20()} />);
  expect(headings()).toEqual(["Resources", "Actions", "Bonus Actions", "Reactions", "Features, Traits, and Feats"]);
  const ki = within(box().getByRole("group", { name: "Ki" }));
  expect(ki.getByRole("button", { name: "Ki, 20 of 20 ki points left" })).toBeTruthy();
  expect(ki.getByText("ki points")).toBeTruthy();
  expect(ki.getByText("Short rest")).toBeTruthy();
  // The engine feature Ki is not an entry: the resource takes its place.
  expect(box().getAllByText("Ki")).toHaveLength(1);
  // An option is in the section of its type, with its full name and a cost button that names the unit.
  expect(costButton("Flurry of Blows").textContent).toBe("1 ki point");
  expect(costButton("Quivering Palm").textContent).toBe("3 ki points");
  expect(box().queryByRole("button", { name: /^Perfect Self: / })).toBeNull();
  click(costButton("Flurry of Blows"));
  expect(ki.getByRole("button", { name: "Ki, 19 of 20 ki points left" })).toBeTruthy();
  expect(screen.getByText("Flurry of Blows: 1 ki point spent, 19 left.")).toBeTruthy();
  click(costButton("Empty Body: Astral Projection"));
  click(costButton("Empty Body: Astral Projection"));
  expect(screen.getByText("Empty Body: Astral Projection: 8 ki points spent, 3 left.")).toBeTruthy();
  // Below the cost, the button is disabled; a cost of 1 is not.
  expect(isDisabled(costButton("Empty Body: Astral Projection"))).toBe(true);
  expect(isDisabled(costButton("Quivering Palm"))).toBe(false);
  // The user gives back by hand on the count. It shows no text.
  click(ki.getByRole("button", { name: "Regain 1 Ki" }));
  expect(ki.getByRole("button", { name: "Ki, 4 of 20 ki points left" })).toBeTruthy();
  expect(screen.queryByText(/spent, \d+ left\.$/)).toBeNull();
});

test("a cleric 6 / paladin 4 has one Channel Divinity entry, and the options of both classes spend from its shared count", () => {
  render(<PlaySheet start={clericPaladin()} />);
  expect(box().getAllByRole("group", { name: "Channel Divinity" })).toHaveLength(1);
  const count = () => box().getByRole("slider", { name: "Channel Divinity" }).getAttribute("aria-valuetext");
  expect(count()).toBe("0 of 2 spent");
  // With no unit name, the button names the resource.
  expect(costButton("Channel Divinity: Turn Undead").textContent).toBe("1 Channel Divinity");
  click(costButton("Channel Divinity: Turn Undead"));
  expect(count()).toBe("1 of 2 spent");
  click(costButton("Channel Divinity: Sacred Weapon"));
  expect(count()).toBe("2 of 2 spent");
  expect(screen.getByText("Channel Divinity: Sacred Weapon: 1 use spent, 0 left.")).toBeTruthy();
  for (const option of ["Turn Undead", "Preserve Life", "Sacred Weapon", "Turn the Unholy"])
    expect(isDisabled(costButton(`Channel Divinity: ${option}`)), option).toBe(true);
});

test("a chosen cost opens the number popup and spends that number; an Unlimited resource changes no count", () => {
  render(<PlaySheet start={singleClass("sorcerer", 6, "draconic-bloodline")} />);
  const flexible = costButton("Flexible Casting");
  expect(flexible.textContent).toBe("Spend sorcery points…");
  click(flexible);
  const field = screen.getByRole("textbox", { name: "Sorcery points to spend" });
  fireEvent.change(field, { target: { value: "2" } });
  click(screen.getByRole("button", { name: "Spend" }));
  expect(screen.getByText("Flexible Casting: 2 sorcery points spent, 4 left.")).toBeTruthy();
  expect(box().getByRole("slider", { name: "Sorcery Points" }).getAttribute("aria-valuetext")).toBe("2 of 6 spent");
  // Unlimited: the word in place of the count, the buttons stay on, and a click only says what it spent.
  const monk = structuredClone(sheetOf(monk20())) as Sheet;
  if (monk.resources) monk.resources.counts[0].amount = "unlimited";
  const play = playMocks();
  act(() => render(<CharacterSheet sheet={monk} play={play} />));
  const kis = screen.getAllByRole("group", { name: "Ki" });
  const ki = within(kis[kis.length - 1]);
  expect(ki.getByText("Unlimited")).toBeTruthy();
  const flurry = screen.getAllByRole("button", { name: /^Flurry of Blows: spend/ }).at(-1)!;
  click(flurry);
  expect(play.onCost).toHaveBeenLastCalledWith({ id: "resource/monk/ki", spent: null, status: "Flurry of Blows: 1 ki point spent." });
});

test("without play, the Ki count shows and the options have no cost button", () => {
  render(<CharacterSheet sheet={sheetOf(monk20())} />);
  expect(box().getByRole("group", { name: "Ki" })).toBeTruthy();
  expect(box().queryAllByRole("button", { name: /: spend/ })).toEqual([]);
});

// A slot cost (ORC-470, features-and-traits.md "A slot cost").

const slotButton = (option: string) => box().getByRole("button", { name: `${option}: spend a slot` });
const slotMenu = async (option: string) => {
  click(slotButton(option));
  return within(await screen.findByRole("menu", { name: `${option}: spend a slot` }));
};
const menuItems = (menu: Awaited<ReturnType<typeof slotMenu>>) =>
  menu.getAllByRole("menuitem").map((item: HTMLElement) => [item.textContent, item.hasAttribute("data-disabled")] as const);
const slotCircles = (name: string) => screen.getByRole("slider", { name }).getAttribute("aria-valuetext");

test("a paladin 5 spends a 2nd-level slot from Divine Smite; the slot circles of the Spellcasting section show it", async () => {
  render(<PlaySheet start={paladin5()} />);
  const button = slotButton("Divine Smite");
  expect([button.textContent, button.querySelector("svg")?.dataset.icon]).toEqual(["Spend a slot", "sparkles"]);
  let menu = await slotMenu("Divine Smite");
  expect(menuItems(menu)).toEqual([
    ["1st level4 left", false],
    ["2nd level2 left", false],
  ]);
  click(menu.getByRole("menuitem", { name: /^2nd level/ }));
  expect(screen.getByText("Divine Smite: 2nd-level slot spent, 1 left.")).toBeTruthy();
  await waitFor(() => expect(screen.queryByRole("menu")).toBeNull());
  expect(slotCircles("2nd-level slots")).toBe("1 of 2 spent");
  // After the last slot of a level, its item is disabled and says so.
  menu = await slotMenu("Divine Smite");
  click(menu.getByRole("menuitem", { name: /^2nd level/ }));
  await waitFor(() => expect(screen.queryByRole("menu")).toBeNull());
  menu = await slotMenu("Divine Smite");
  expect(menuItems(menu)[1]).toEqual(["2nd levelnone left", true]);
  act(() => fireEvent.keyDown(screen.getByRole("menu"), { key: "Escape" }));
  await waitFor(() => expect(screen.queryByRole("menu")).toBeNull());
  expect(slotCircles("2nd-level slots")).toBe("2 of 2 spent");
  // A click on a slot circle of the Spellcasting section gives the slot back.
  const circles = screen.getByRole("slider", { name: "2nd-level slots" });
  click(circles.children[1] as HTMLElement);
  expect(slotCircles("2nd-level slots")).toBe("1 of 2 spent");
  expect(isDisabled(slotButton("Divine Smite"))).toBe(false);
});

test("a paladin 5 / warlock 5 has the entry Pact in the menu, and it spends a pact slot", async () => {
  render(<PlaySheet start={paladinWarlock()} />);
  const menu = await slotMenu("Divine Smite");
  expect(menuItems(menu).map(([text]) => text)).toEqual(["1st level4 left", "2nd level2 left", "Pact (3rd)2 left"]);
  click(menu.getByRole("menuitem", { name: /^Pact/ }));
  expect(screen.getByText("Divine Smite: pact slot (3rd) spent, 1 left.")).toBeTruthy();
  await waitFor(() => expect(screen.queryByRole("menu")).toBeNull());
  expect(slotCircles("Pact slots, 3rd level")).toBe("1 of 2 spent");
});

test("the slot cost button is disabled when no slot is left, and with no spell slots", () => {
  const spent = structuredClone(sheetOf(paladin5())) as Sheet;
  for (const slot of spent.spellcasting?.slots ?? []) slot.spent = slot.count;
  const { unmount } = render(<CharacterSheet sheet={spent} play={playMocks()} />);
  expect(isDisabled(slotButton("Divine Smite"))).toBe(true);
  unmount();
  render(<CharacterSheet sheet={{ ...sheetOf(paladin5()), spellcasting: null }} play={playMocks()} />);
  expect(isDisabled(slotButton("Divine Smite"))).toBe(true);
});

test("a closed entry with uses keeps its name, its circles and its rest tag, and hides its text", () => {
  const play = { ...playMocks(), closed: ["other/Second Wind"], onClosed: vi.fn() };
  render(<CharacterSheet sheet={{ ...sheet, features: usesFeatures({ wind: 1 }) }} play={play} />);
  const wind = screen.getByRole("group", { name: "Second Wind" });
  expect(within(wind).getByRole("button", { name: "Second Wind, closed" })).toBeTruthy();
  expect(within(wind).getByText("Short rest")).toBeTruthy();
  expect(within(wind).getByRole("slider", { name: "Second Wind" }).getAttribute("aria-valuetext")).toBe("1 of 2 spent");
  expect(wind.textContent).not.toContain("Regain hit points.");
});
