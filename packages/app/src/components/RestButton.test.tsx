import { pickOption } from "@orc-alchemy/ui/testing";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeAll, expect, test, vi } from "vitest";
import { loadEngine2014 } from "../engine/engine-2014.ts";
import { slotsChange } from "../engine/play-change.ts";
import { sheetOf } from "../engine/sheet.ts";
import { strictCharacter, withItem } from "../engine/test-characters.ts";
import { afterActions, withPlay, withSpent } from "../engine/test-play.ts";
import { wizardDruid } from "../resources/test-characters.ts";
import { RestButton } from "./RestButton.tsx";
import { inventoryTestHooks, itemSheet } from "./test-inventory.tsx";

beforeAll(() => loadEngine2014());
inventoryTestHooks();
afterEach(cleanup);

/** Cleric 6 / paladin 3 / rogue 1 / wizard 1 at 50 of 91 hit points, with two 1st-level slots spent. */
function sheet() {
  const start = withPlay(strictCharacter("cleric-6-paladin-3-rogue-1-wizard-1"), { currentHp: 50 });
  return sheetOf(afterActions(start, [slotsChange(1, 2)]));
}

/** Fighter 5 with full hit points and nothing spent: a rest changes nothing. */
function fighter() {
  return sheetOf(withPlay(strictCharacter("fighter-5"), { currentHp: null }));
}

/** Wizard 5 at exhaustion 2, with Arcane Recovery spent. */
function wizard() {
  return sheetOf(withPlay(strictCharacter("wizard-5"), { currentHp: null, exhaustion: 2, spent: { "class/wizard/arcane-recovery": 1 } }));
}

async function openRest(name: string) {
  await pickOption(screen.getByRole("button", { name: "Rest" }), name);
  return screen.findByRole("dialog", { name });
}

const openShortRest = () => openRest("Short rest");

/** The text of the section "This rest will change". */
const changes = (dialog: HTMLElement) => within(dialog).getByRole("region", { name: "This rest will change" }).textContent;

test("the menu lists Short rest and Long rest, and Dawn only with Dawn uses; Dawn is disabled when nothing is spent (ORC-486)", async () => {
  render(<RestButton sheet={sheet()} onRest={vi.fn()} />);
  fireEvent.click(screen.getByRole("button", { name: "Rest" }));
  // The wizard level gives Arcane Recovery, which comes back at dawn. It is not spent.
  const items = await screen.findAllByRole("menuitem");
  expect(items.map((item) => item.textContent)).toEqual(["Short rest", "Long rest", "Dawn recharge nothing to recharge"]);
  expect(items.map((item) => item.getAttribute("aria-disabled") === "true")).toEqual([false, false, true]);
  cleanup();
  render(<RestButton sheet={wizard()} onRest={vi.fn()} />);
  fireEvent.click(screen.getByRole("button", { name: "Rest" }));
  const spent = await screen.findAllByRole("menuitem");
  expect(spent.map((item) => item.getAttribute("aria-disabled") === "true")).toEqual([false, false, false]);
  cleanup();
  render(<RestButton sheet={fighter()} onRest={vi.fn()} />);
  fireEvent.click(screen.getByRole("button", { name: "Rest" }));
  expect((await screen.findAllByRole("menuitem")).map((item) => item.textContent)).toEqual(["Short rest", "Long rest"]);
});

test("the Rest button has the moon icon, hidden from a screen reader", () => {
  render(<RestButton sheet={sheet()} onRest={vi.fn()} />);
  const icon = screen.getByRole("button", { name: "Rest" }).querySelector("svg.ui-icon");
  expect(icon?.getAttribute("data-icon")).toBe("moon");
  expect(icon?.getAttribute("aria-hidden")).toBe("true");
});

test("Finish gives the picks of the dialog once; Cancel gives nothing", async () => {
  const onRest = vi.fn();
  render(<RestButton sheet={sheet()} onRest={onRest} random={() => 0.5} />);
  let dialog = await openShortRest();
  const d10 = within(within(dialog).getByRole("group", { name: "d10" }));
  fireEvent.click(d10.getByRole("button", { name: "Roll for me" }));
  fireEvent.click(within(dialog).getByRole("button", { name: "One more 1st-level slot" }));
  fireEvent.click(within(dialog).getByRole("button", { name: "Cancel" }));
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  expect(onRest).not.toHaveBeenCalled();

  // The next open starts with no picks.
  dialog = await openShortRest();
  expect(within(dialog).getByRole("group", { name: "Spent d10" }).querySelectorAll(".ui-token:not(.invisible)")).toHaveLength(0);
  fireEvent.click(within(within(dialog).getByRole("group", { name: "d8" })).getByRole("button", { name: "Roll for me" }));
  fireEvent.click(within(dialog).getByRole("button", { name: "Take back the d8, +6" }));
  fireEvent.click(within(within(dialog).getByRole("group", { name: "d6" })).getByRole("button", { name: "Roll for me" }));
  fireEvent.click(within(dialog).getByRole("button", { name: "One more 1st-level slot" }));
  fireEvent.click(within(dialog).getByRole("button", { name: "Finish" }));
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  expect(onRest.mock.calls).toEqual([
    [{ kind: "short", dice: [{ die: 6, roll: 4 }], recovered: new Map([["class/wizard/arcane-recovery", new Map([[1, 1]])]]) }],
  ]);
});

test("a character with Arcane Recovery and Natural Recovery has a section for each; a slot picked in one is not in the other (ORC-543)", async () => {
  const onRest = vi.fn();
  render(<RestButton sheet={sheetOf(afterActions(wizardDruid(), [slotsChange(1, 1)]))} onRest={onRest} />);
  const dialog = await openShortRest();
  const more = (name: string) =>
    within(within(dialog).getByRole("region", { name })).getByRole<HTMLButtonElement>("button", { name: "One more 1st-level slot" });
  expect(within(dialog).getByText("Pick spent slots to get back, with 1 slot level or fewer in all. This spends Natural Recovery.")).toBeTruthy();
  expect(more("Arcane Recovery").disabled).toBe(false);
  fireEvent.click(more("Natural Recovery"));
  expect(more("Arcane Recovery").disabled).toBe(true);
  expect(changes(dialog)).toContain("Natural Recovery");
  fireEvent.click(within(dialog).getByRole("button", { name: "Finish" }));
  await waitFor(() => expect(onRest).toHaveBeenCalled());
  const [[{ recovered }]] = onRest.mock.calls as [[{ recovered: Map<string, Map<number, number>> }]];
  expect([...recovered].filter(([, picks]) => picks.size > 0)).toEqual([["subclass/druid/circle-of-the-land/natural-recovery", new Map([[1, 1]])]]);
});

test("the rest dialogs are narrow", async () => {
  render(<RestButton sheet={wizard()} onRest={vi.fn()} />);
  for (const name of ["Short rest", "Long rest", "Dawn recharge"]) {
    const dialog = await openRest(name);
    expect(dialog.dataset.size).toBe("narrow");
    fireEvent.click(within(dialog).getByRole("button", { name: "Cancel" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  }
});

test("the Long rest dialog: both checkboxes are on at the start; with Dawn off, the Dawn list stays, disabled; Finish gives the picks", async () => {
  const onRest = vi.fn();
  render(<RestButton sheet={wizard()} onRest={onRest} />);
  const dialog = await openRest("Long rest");
  const ate = within(dialog).getByRole("checkbox", { name: "Ate and drank" });
  const dawn = within(dialog).getByRole("checkbox", { name: "Dawn came during the rest" });
  expect([ate.getAttribute("aria-checked"), dawn.getAttribute("aria-checked")]).toEqual(["true", "true"]);
  expect(changes(dialog)).toContain("Exhaustion2 → 1");
  const field = within(within(dialog).getByRole("region", { name: "At dawn" })).getByRole("textbox", { name: "Regain: Arcane Recovery" });
  expect((field as HTMLInputElement).value).toBe("1");
  fireEvent.click(ate);
  expect(changes(dialog)).toContain("ExhaustionNo change");
  fireEvent.click(dawn);
  expect(within(within(dialog).getByRole("region", { name: "At dawn" })).getByRole("textbox", { name: "Regain: Arcane Recovery" })).toHaveProperty(
    "disabled",
    true,
  );
  // The checkboxes are off, so the rest changes nothing.
  expect(changes(dialog)).toContain("Nothing will change.");
  fireEvent.click(within(dialog).getByRole("button", { name: "Finish" }));
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  const key = "class/wizard/arcane-recovery";
  expect(onRest.mock.calls).toEqual([[{ kind: "long", ate: false, dawn: false, back: new Map([[key, 1]]) }]]);
});

test("the Dawn dialog: a field for each spent Dawn use starts at the spent count; at 0 the dialog says that nothing will change", async () => {
  const onRest = vi.fn();
  render(<RestButton sheet={wizard()} onRest={onRest} />);
  const dialog = await openRest("Dawn recharge");
  const field = within(dialog).getByRole("textbox", { name: "Regain: Arcane Recovery" }) as HTMLInputElement;
  expect(field.value).toBe("1");
  expect(changes(dialog)).not.toContain("Nothing will change.");
  fireEvent.change(field, { target: { value: "0" } });
  await waitFor(() => expect(changes(dialog)).toContain("Nothing will change."));
  fireEvent.click(within(dialog).getByRole("button", { name: "Finish" }));
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  expect(onRest.mock.calls).toEqual([[{ kind: "dawn", back: new Map([["class/wizard/arcane-recovery", 0]]) }]]);
});

test("each dialog of a rested fighter says that nothing will change, and Finish works", async () => {
  const onRest = vi.fn();
  render(<RestButton sheet={fighter()} onRest={onRest} />);
  for (const name of ["Short rest", "Long rest"]) {
    const dialog = await openRest(name);
    expect(changes(dialog)).toBe("This rest will changeNothing will change.");
    fireEvent.click(within(dialog).getByRole("button", { name: "Finish" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  }
  expect(onRest.mock.calls.map(([action]) => action.kind)).toEqual(["short", "long"]);
});

/** fighter-20 with an item in use and its spent count. The fighter has no other Dawn use. */
function withSpentItem(list: string, key: string, spent: number) {
  return itemSheet(withSpent(withItem(strictCharacter("fighter-20"), list, key, true), [`item/${list}/${key}`, spent]));
}

test("Given a Staff of Fire with 7 charges spent, when the Dawn dialog opens, then its row shows '1d6 + 4' and the field starts at 7", async () => {
  const onRest = vi.fn();
  render(<RestButton sheet={withSpentItem("magic-weapons", "staff-of-fire", 7)} onRest={onRest} />);
  const dialog = await openRest("Dawn recharge");
  const field = within(dialog).getByRole("textbox", { name: "Regain: Staff of Fire" }) as HTMLInputElement;
  expect(field.value).toBe("7");
  expect(within(dialog).getByText("1d6 + 4").id).toBe(field.getAttribute("aria-describedby"));
  fireEvent.change(field, { target: { value: "5" } });
  // The number stops at the spent count.
  fireEvent.change(field, { target: { value: "9" } });
  expect(within(dialog).getByText("1d6 + 4").id).toBe(field.getAttribute("aria-describedby"));
  fireEvent.click(within(dialog).getByRole("button", { name: "Finish" }));
  expect(onRest.mock.calls).toEqual([[{ kind: "dawn", back: new Map([["item/magic-weapons/staff-of-fire", 7]]) }]]);
});

test("Given a Wand of Web with 2 charges spent, when the user finishes a long rest with 'Dawn came during the rest' on, then the wand row is in the Dawn list", async () => {
  const onRest = vi.fn();
  render(<RestButton sheet={withSpentItem("other-magic-items", "wand-of-web", 2)} onRest={onRest} />);
  const dialog = await openRest("Long rest");
  expect(within(dialog).getByRole("checkbox", { name: "Dawn came during the rest" }).getAttribute("aria-checked")).toBe("true");
  const list = within(within(dialog).getByRole("region", { name: "At dawn" }));
  expect(list.getByRole("listitem").textContent).toBe("Wand of Web (2 spent)1d6 + 1Regain");
  expect((list.getByRole("textbox", { name: "Regain: Wand of Web" }) as HTMLInputElement).value).toBe("2");
  expect(changes(dialog)).not.toContain("Wand of Web");
  fireEvent.click(within(dialog).getByRole("button", { name: "Finish" }));
  expect(onRest.mock.calls).toEqual([[{ kind: "long", ate: true, dawn: true, back: new Map([["item/other-magic-items/wand-of-web", 2]]) }]]);
});

test("the menu has Dawn recharge by an item only, disabled with 'nothing to recharge'; a long rest then shows 'No change' and no roll (ORC-563)", async () => {
  render(<RestButton sheet={withSpentItem("magic-weapons", "staff-of-fire", 0)} onRest={vi.fn()} />);
  fireEvent.click(screen.getByRole("button", { name: "Rest" }));
  const dawn = await screen.findByRole("menuitem", { name: /^Dawn/ });
  expect([dawn.textContent, dawn.getAttribute("aria-disabled")]).toEqual(["Dawn recharge nothing to recharge", "true"]);
  fireEvent.click(screen.getByRole("menuitem", { name: "Long rest" }));
  const list = within(await screen.findByRole("region", { name: "At dawn" }));
  expect(list.getByRole("listitem").textContent).toBe("Staff of Fire No change");
  expect(list.queryByRole("textbox")).toBeNull();
});

test("an item that replaces an engine entry has one Dawn row (ORC-563)", async () => {
  render(<RestButton sheet={withSpentItem("other-magic-items", "cape-of-the-mountebank", 1)} onRest={vi.fn()} />);
  const dialog = await openRest("Dawn recharge");
  expect(within(dialog).getAllByRole("listitem")).toHaveLength(1);
  expect(within(dialog).getByRole("listitem").textContent).toBe("Cape of the Mountebank (1 spent)Regain");
});
