import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { useState } from "react";
import { afterEach, expect, test, vi } from "vitest";
import { AMOUNT_NOTE } from "./AmountField.tsx";
import { CostButton, CostMenu, ResourceGroup, ResourceOption } from "./Resource.tsx";
import { UseBubble, UseCount } from "./UseBubble.tsx";

afterEach(cleanup);

const bubble = (name: string) => screen.getByRole("group", { name });
const circles = (name: string) => screen.getByRole("slider", { name });
const circle = (name: string, i: number) => circles(name).querySelectorAll(".ui-slot-circle")[i] as HTMLElement;

/** A bubble whose spent count the test owns, as the app's record owns it. */
function Owned({ uses, pool, start = 0, onChange }: { uses?: number; pool?: number; start?: number; onChange?: (spent: number) => void }) {
  const [spent, setSpent] = useState(start);
  const change = (next: number) => {
    onChange?.(next);
    setSpent(next);
  };
  return pool === undefined ? (
    <UseBubble title="Lamp" tag="Each morning" uses={uses ?? 0} spent={spent} onSpentChange={change} />
  ) : (
    <UseBubble title="Well" tag="Each week" pool={pool} spent={spent} onSpentChange={change} />
  );
}

test("a bubble is a group named by its title, with its text, its tag and a circle for each use", () => {
  render(
    <UseBubble title="Lamp" tag="Each morning" uses={3} spent={1}>
      Lights the room.
    </UseBubble>,
  );
  expect(bubble("Lamp").className).toBe("ui-use-bubble");
  expect(screen.getByText("Lights the room.").className).toBe("ui-use-bubble-body");
  expect(screen.getByText("Each morning").className).toBe("ui-use-bubble-tag");
  // Without onSpentChange, the circles show the spent uses and take no clicks.
  const shown = screen.getByRole("img", { name: "Lamp uses spent: 1 of 3" });
  expect(shown.querySelectorAll("[data-marked]")).toHaveLength(1);
  expect(shown.getAttribute("data-mark")).toBe("scribble");
  expect(screen.queryAllByRole("button")).toHaveLength(0);
});

test("a click on a free circle spends the first free one; a click on a spent circle gives the last one back", () => {
  const onChange = vi.fn();
  render(<Owned uses={3} onChange={onChange} />);
  expect(circles("Lamp").getAttribute("aria-valuetext")).toBe("0 of 3 spent");
  fireEvent.click(circle("Lamp", 2));
  expect(onChange).toHaveBeenLastCalledWith(1);
  expect(circles("Lamp").getAttribute("aria-valuetext")).toBe("1 of 3 spent");
  fireEvent.click(circle("Lamp", 2));
  fireEvent.click(circle("Lamp", 0));
  expect(onChange).toHaveBeenLastCalledWith(1);
  expect(circles("Lamp").getAttribute("aria-valuetext")).toBe("1 of 3 spent");
  expect(bubble("Lamp").hasAttribute("data-spent")).toBe(false);
});

test("the circles are one Tab stop: Right and Up spend one, Left and Down give one back; all spent dashes the bubble", () => {
  render(<Owned uses={2} />);
  const slider = circles("Lamp");
  expect(slider.tabIndex).toBe(0);
  fireEvent.keyDown(slider, { key: "ArrowRight" });
  fireEvent.keyDown(slider, { key: "ArrowUp" });
  expect(slider.getAttribute("aria-valuetext")).toBe("2 of 2 spent");
  expect(bubble("Lamp").hasAttribute("data-spent")).toBe(true);
  // Nothing goes past the uses.
  fireEvent.keyDown(slider, { key: "ArrowRight" });
  expect(slider.getAttribute("aria-valuenow")).toBe("2");
  fireEvent.keyDown(slider, { key: "ArrowLeft" });
  fireEvent.keyDown(slider, { key: "ArrowDown" });
  expect(slider.getAttribute("aria-valuetext")).toBe("0 of 2 spent");
});

test("a count above the uses reads as all spent", () => {
  render(<UseBubble title="Lamp" uses={2} spent={5} onSpentChange={() => {}} />);
  expect(circles("Lamp").getAttribute("aria-valuetext")).toBe("2 of 2 spent");
  expect(bubble("Lamp").hasAttribute("data-spent")).toBe(true);
});

test("a bubble with no uses and no pool has no circles", () => {
  render(<UseBubble title="Strike" tag="Once per step" />);
  expect(within(bubble("Strike")).queryByRole("slider")).toBeNull();
  expect(within(bubble("Strike")).queryByRole("img")).toBeNull();
  expect(screen.getByText("Once per step")).toBeTruthy();
});

test("a pool without onSpentChange shows the uses left / max and has no buttons", () => {
  render(<UseBubble title="Well" pool={12} spent={3} />);
  expect(bubble("Well").textContent).toBe("Well9 / 12");
  expect(screen.queryAllByRole("button")).toHaveLength(0);
});

test("the minus and plus buttons of a pool change the uses left by one and stop at 0 and at the maximum", () => {
  render(<Owned pool={10} start={9} />);
  const minus = screen.getByRole("button", { name: "Spend 1 Well" });
  const plus = screen.getByRole("button", { name: "Regain 1 Well" });
  expect(screen.getByRole("button", { name: "Well, 1 of 10 left" })).toBeTruthy();
  expect(plus.hasAttribute("disabled") || plus.hasAttribute("data-disabled")).toBe(false);
  fireEvent.click(minus);
  expect(screen.getByRole("button", { name: "Well, 0 of 10 left" })).toBeTruthy();
  expect(bubble("Well").hasAttribute("data-spent")).toBe(true);
  expect(minus.hasAttribute("data-disabled")).toBe(true);
  fireEvent.click(plus);
  fireEvent.click(plus);
  expect(screen.getByRole("button", { name: "Well, 2 of 10 left" })).toBeTruthy();
});

test("the number of a pool keeps the width of its largest value", () => {
  render(<UseBubble title="Well" pool={100} spent={95} onSpentChange={() => {}} />);
  // The pair is a CurrentMax, and the maximum, hidden in the same cell, reserves the width.
  const left = bubble("Well").querySelector<HTMLElement>(".ui-current-max .ui-current-max-now");
  expect(left?.getAttribute("data-reserve")).toBe("100");
  expect(left?.textContent).toBe("5");
  expect(left?.parentElement?.textContent).toBe("5 / 100");
});

/** Opens the popup of the pool, types an amount (or nothing) and clicks a button. */
function act(amount: string, button: "Spend" | "Regain" | "Set to") {
  fireEvent.click(screen.getByRole("button", { name: /^Well, / }));
  const popup = screen.getByRole("dialog", { name: "Well" });
  if (amount !== "") fireEvent.change(within(popup).getByRole("textbox", { name: "Amount" }), { target: { value: amount } });
  fireEvent.click(within(popup).getByRole("button", { name: button }));
}

test("the popup of a pool spends, regains and sets the uses left, stops at 0 and at the maximum, and closes", async () => {
  render(<Owned pool={20} start={5} />);
  act("4", "Spend");
  expect(screen.getByRole("button", { name: "Well, 11 of 20 left" })).toBeTruthy();
  expect(screen.queryByRole("dialog")).toBeNull();
  act("30", "Spend");
  expect(screen.getByRole("button", { name: "Well, 0 of 20 left" })).toBeTruthy();
  act("7", "Regain");
  expect(screen.getByRole("button", { name: "Well, 7 of 20 left" })).toBeTruthy();
  act("50", "Regain");
  expect(screen.getByRole("button", { name: "Well, 20 of 20 left" })).toBeTruthy();
  act("3", "Set to");
  expect(screen.getByRole("button", { name: "Well, 3 of 20 left" })).toBeTruthy();
  act("99", "Set to");
  expect(screen.getByRole("button", { name: "Well, 20 of 20 left" })).toBeTruthy();
});

test("with no number, the popup of a pool stays open and a note says so", () => {
  const onChange = vi.fn();
  render(<Owned pool={20} onChange={onChange} />);
  act("", "Spend");
  const popup = screen.getByRole("dialog", { name: "Well" });
  expect(within(popup).getByText(AMOUNT_NOTE)).toBeTruthy();
  expect(onChange).not.toHaveBeenCalled();
});

// The resource parts (ORC-469).

test("a bubble shows its mark after the name, its die after the circles, its facts under the text and a tag of two rules", () => {
  render(
    <UseBubble
      title="Encore"
      mark="Quick"
      die="d10"
      uses={3}
      tag={["Short break (4)", "Long break"]}
      facts={[
        { label: "Max size", value: "Small" },
        { label: "Lasts", value: "2 hours" },
      ]}
    >
      Give a die.
    </UseBubble>,
  );
  // The mark is not part of the name of the group.
  expect(bubble("Encore").querySelector(".ui-use-bubble-mark")?.textContent).toBe("Quick");
  const count = bubble("Encore").querySelector(".ui-use-bubble-count");
  expect(count?.lastElementChild?.className).toBe("ui-use-bubble-die");
  expect(count?.lastElementChild?.textContent).toBe("d10");
  expect(screen.getByText("Short break (4), Long break").className).toBe("ui-use-bubble-tag");
  const facts = bubble("Encore").querySelector("dl.ui-use-bubble-facts");
  expect([...(facts?.querySelectorAll("dt") ?? [])].map((dt) => dt.textContent)).toEqual(["Max size", "Lasts"]);
  expect([...(facts?.querySelectorAll("dd") ?? [])].map((dd) => dd.textContent)).toEqual(["Small", "2 hours"]);
  // Circles show no unit.
  expect(bubble("Encore").querySelector(".ui-use-bubble-unit")).toBeNull();
});

test("a pool shows its unit under the number; circles do not", () => {
  const { rerender } = render(<UseBubble title="Steam" pool={20} spent={3} unit="Steam points" />);
  const unit = bubble("Steam").querySelector(".ui-use-bubble-unit");
  expect(unit?.textContent).toBe("Steam points");
  expect(unit?.previousElementSibling?.className).toBe("ui-use-pool-count");
  rerender(<UseBubble title="Steam" uses={4} unit="Steam points" />);
  expect(bubble("Steam").querySelector(".ui-use-bubble-unit")).toBeNull();
  // A screen reader reads the count of the pool with its unit (ORC-481).
  rerender(<UseBubble title="Steam" pool={20} spent={3} unit="Steam points" onSpentChange={() => {}} />);
  expect(screen.getByRole("button", { name: "Steam, 17 of 20 steam points left" })).toBeTruthy();
});

test("an Unlimited bubble shows the word in place of the count and is never spent", () => {
  render(<UseBubble title="Shape" tag="Short break" unlimited spent={9} />);
  expect(bubble("Shape").textContent).toBe("ShapeShort breakUnlimited");
  expect(within(bubble("Shape")).queryByRole("img")).toBeNull();
  expect(bubble("Shape").hasAttribute("data-spent")).toBe(false);
});

test("a resource group shows its options under the bubble; with no use left, the group is spent too", () => {
  const { rerender } = render(
    <ResourceGroup
      title="Steam"
      pool={10}
      spent={4}
      options={
        <ResourceOption name="Vent" mark="Quick">
          Let out steam.
        </ResourceOption>
      }
    >
      Fuel.
    </ResourceGroup>,
  );
  const group = bubble("Steam").closest(".ui-resource-group") as HTMLElement;
  expect(bubble("Steam").parentElement?.className).toBe("ui-resource-group-head");
  expect(group.hasAttribute("data-spent")).toBe(false);
  const option = screen.getByText("Vent").closest(".ui-resource-option") as HTMLElement;
  expect(option.parentElement?.className).toBe("ui-resource-options");
  expect(option.textContent).toBe("VentQuickLet out steam.");
  rerender(<ResourceGroup title="Steam" pool={10} spent={10} options={null} />);
  expect(group.hasAttribute("data-spent")).toBe(true);
  expect(bubble("Steam").hasAttribute("data-spent")).toBe(true);
});

const disabled = (button: HTMLElement) => button.hasAttribute("disabled") || button.hasAttribute("data-disabled");

test("a cost button shows the cost and the unit, has the name of the option, and spends the cost", () => {
  const onSpend = vi.fn();
  const unit = { one: "steam point", many: "steam points" };
  render(
    <>
      <CostButton name="Vent" cost={1} left={3} unit={unit} onSpend={onSpend} />
      <CostButton name="Glide" cost={3} left={3} unit={unit} onSpend={onSpend} />
      <CostButton name="Push" cost={1} left={1} onSpend={onSpend} />
    </>,
  );
  expect(screen.getByRole("button", { name: "Vent: spend 1 steam point, 3 left" }).textContent).toBe("1 steam point");
  expect(screen.getByRole("button", { name: "Glide: spend 3 steam points, 3 left" }).textContent).toBe("3 steam points");
  expect(screen.getByRole("button", { name: "Push: spend 1 use, 1 left" }).textContent).toBe("1 use");
  fireEvent.click(screen.getByRole("button", { name: "Glide: spend 3 steam points, 3 left" }));
  expect(onSpend).toHaveBeenLastCalledWith(3);
});

test("a cost button is disabled when less than the cost is left, keeps its place, and is never disabled for Unlimited", () => {
  const onSpend = vi.fn();
  render(
    <>
      <CostButton name="Purge" cost={4} left={3} onSpend={onSpend} />
      <CostButton name="Shape" cost={1} left="unlimited" onSpend={onSpend} />
    </>,
  );
  const purge = screen.getByRole("button", { name: "Purge: spend 4 uses, 3 left", description: "Not enough uses" });
  expect(disabled(purge)).toBe(true);
  fireEvent.click(purge);
  expect(onSpend).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: "Shape: spend 1 use" }));
  expect(onSpend).toHaveBeenLastCalledWith(1);
});

test("a cost button that opens a dialog says so, and its text stays", () => {
  const onSpend = vi.fn();
  render(<CostButton name="Paint" cost={2} left={3} opens="choose a color" onSpend={onSpend} />);
  const button = screen.getByRole("button", { name: "Paint: choose a color, 2 uses, 3 left" });
  expect([button.textContent, button.getAttribute("aria-haspopup")]).toEqual(["2 uses", "dialog"]);
  fireEvent.click(button);
  expect(onSpend).toHaveBeenLastCalledWith(2);
});

test("a cost button that spends the last use keeps the focus and its place in the Tab order", () => {
  for (const cost of [1, "choose"] as const) {
    const { rerender, unmount } = render(<CostButton name="Vent" cost={cost} left={1} onSpend={() => {}} />);
    const button = screen.getByRole("button", { name: /^Vent: spend/ });
    button.focus();
    rerender(<CostButton name="Vent" cost={cost} left={0} onSpend={() => {}} />);
    expect([document.activeElement === button, button.hasAttribute("disabled"), button.getAttribute("aria-disabled"), button.tabIndex]).toEqual([
      true,
      false,
      "true",
      0,
    ]);
    unmount();
  }
});

const SPARK = { one: "spark", many: "sparks" };

/** Opens the popup of the chosen cost of "Flare" and returns it. */
function openChosen() {
  fireEvent.click(screen.getByRole("button", { name: /^Flare: spend sparks/ }));
  return screen.getByRole("dialog", { name: "Flare: sparks to spend" });
}

test("a chosen cost opens a popup with a field that starts at 1, spends the number, and closes", () => {
  const onSpend = vi.fn();
  render(<CostButton name="Flare" cost="choose" left={3} unit={SPARK} onSpend={onSpend} />);
  expect(screen.getByRole("button", { name: "Flare: spend sparks, 3 left" }).textContent).toBe("Spend sparks…");
  let popup = openChosen();
  const field = within(popup).getByRole("textbox", { name: "Sparks to spend" }) as HTMLInputElement;
  expect(field.value).toBe("1");
  fireEvent.click(within(popup).getByRole("button", { name: "Spend" }));
  expect(onSpend).toHaveBeenLastCalledWith(1);
  expect(screen.queryByRole("dialog")).toBeNull();
  // A number above the count left spends the count left.
  popup = openChosen();
  fireEvent.change(within(popup).getByRole("textbox", { name: "Sparks to spend" }), { target: { value: "9" } });
  fireEvent.click(within(popup).getByRole("button", { name: "Spend" }));
  expect(onSpend).toHaveBeenLastCalledWith(3);
});

test("with no number, the popup of a chosen cost stays open and a note says so; with none left, the button is disabled", () => {
  const onSpend = vi.fn();
  const { rerender } = render(<CostButton name="Flare" cost="choose" left={3} unit={SPARK} onSpend={onSpend} />);
  expect(screen.getByRole("button", { name: /^Flare: spend sparks/ }).textContent).toBe("Spend sparks…");
  const popup = openChosen();
  fireEvent.change(within(popup).getByRole("textbox", { name: "Sparks to spend" }), { target: { value: "" } });
  fireEvent.click(within(popup).getByRole("button", { name: "Spend" }));
  expect(within(popup).getByText("Type a number of 1 or more.")).toBeTruthy();
  expect(onSpend).not.toHaveBeenCalled();
  rerender(<CostButton name="Flare" cost="choose" left={0} unit={SPARK} onSpend={onSpend} />);
  expect(disabled(screen.getByRole("button", { name: "Flare: spend sparks, 0 left", description: "Not enough sparks" }))).toBe(true);
});

test("a free use and a cost: one bubble, with the circles after the name and the cost button under the tag", () => {
  render(
    <UseBubble
      title="Push"
      tag="Short break"
      uses={1}
      action={<CostButton name="Push" cost={1} left={2} unit={{ one: "die", many: "dice" }} onSpend={() => {}} />}
    />,
  );
  const side = bubble("Push").querySelector(".ui-use-bubble-side");
  expect(side?.firstElementChild?.textContent).toBe("Short break");
  expect(side?.lastElementChild).toBe(screen.getByRole("button", { name: "Push: spend 1 die, 2 left" }));
  expect(within(bubble("Push")).getByRole("img", { name: "Push uses spent: 0 of 1" })).toBeTruthy();
});

test("a cost menu has the name of the option, opens the menu of its items, and a pick spends one; disabled, it opens nothing", async () => {
  const pick = vi.fn();
  const items = [
    { value: 1, label: "Small", aside: "none left", disabled: true },
    { value: 2, label: "Large", aside: "1 left" },
  ];
  const { rerender } = render(<CostMenu name="Flare" label="Spend a charge" icon="sparkles" items={items} onPick={pick} />);
  const button = screen.getByRole("button", { name: "Flare: spend a charge" });
  expect([button.textContent, button.className.includes("ui-cost-button"), button.querySelector("svg")?.dataset.icon]).toEqual([
    "Spend a charge",
    true,
    "sparkles",
  ]);
  fireEvent.click(button);
  // The button names the menu (Base UI aria-labelledby), and its title shows the label.
  const menu = await screen.findByRole("menu", { name: "Flare: spend a charge" });
  expect(menu.querySelector(".ui-split-menu-title")?.textContent).toBe("Spend a charge");
  expect(
    within(menu)
      .getAllByRole("menuitem")
      .map((item) => item.textContent),
  ).toEqual(["Smallnone left", "Large1 left"]);
  fireEvent.click(within(menu).getByRole("menuitem", { name: /Small/ }));
  expect(pick).not.toHaveBeenCalled();
  fireEvent.click(within(menu).getByRole("menuitem", { name: /Large/ }));
  expect(pick).toHaveBeenCalledWith(2);
  await waitFor(() => expect(screen.queryByRole("menu")).toBeNull());
  rerender(<CostMenu name="Flare" label="Spend a charge" items={items} onPick={pick} disabled />);
  expect(disabled(screen.getByRole("button", { name: "Flare: spend a charge" }))).toBe(true);
});

test("a cost menu that becomes disabled keeps the focus and its place in the Tab order, and opens no menu", async () => {
  const items = [{ value: 1, label: "Small", aside: "1 left" }];
  const { rerender } = render(<CostMenu name="Flare" label="Spend a charge" items={items} onPick={() => {}} />);
  const button = screen.getByRole("button", { name: "Flare: spend a charge" });
  button.focus();
  rerender(<CostMenu name="Flare" label="Spend a charge" items={items} onPick={() => {}} disabled />);
  expect([document.activeElement === button, button.hasAttribute("disabled"), button.getAttribute("aria-disabled"), button.tabIndex]).toEqual([
    true,
    false,
    "true",
    0,
  ]);
  expect(button.hasAttribute("data-disabled")).toBe(true);
  fireEvent.click(button);
  fireEvent.keyDown(button, { key: "Enter" });
  fireEvent.keyDown(button, { key: "ArrowDown" });
  await new Promise((resolve) => setTimeout(resolve, 50));
  expect(screen.queryByRole("menu")).toBeNull();
});

/** A count whose spent uses the test owns. */
function OwnedCount({ uses, maxCircles, start = 0 }: { uses: number; maxCircles?: number; start?: number }) {
  const [spent, setSpent] = useState(start);
  return <UseCount title="Well" uses={uses} maxCircles={maxCircles} unit="buckets" spent={spent} onSpentChange={setSpent} />;
}

test("a use count shows circles up to 8 by default, and up to maxCircles when it is set (ORC-561)", () => {
  const { rerender } = render(<OwnedCount uses={8} />);
  expect(circles("Well").querySelectorAll(".ui-slot-circle")).toHaveLength(8);
  rerender(<OwnedCount uses={4} maxCircles={4} />);
  fireEvent.click(circle("Well", 0));
  expect(circles("Well").getAttribute("aria-valuetext")).toBe("3 of 4 buckets left");
  expect(circle("Well", 0).hasAttribute("data-marked")).toBe(true);
});

test("a use count above maxCircles shows the uses left in a pill, which opens Spend, Regain and Set (ORC-561)", () => {
  render(<OwnedCount uses={7} maxCircles={4} />);
  expect(screen.queryByRole("slider")).toBeNull();
  const pill = screen.getByRole("button", { name: "Well, 7 of 7 buckets left" });
  expect(pill.textContent).toBe("7");
  fireEvent.click(pill);
  const popup = screen.getByRole("dialog", { name: "Well" });
  fireEvent.change(within(popup).getByRole("textbox", { name: "Amount" }), { target: { value: "3" } });
  fireEvent.click(within(popup).getByRole("button", { name: "Spend" }));
  expect(screen.getByRole("button", { name: "Well, 4 of 7 buckets left" }).textContent).toBe("4");
});

test("a use count without onSpentChange takes no clicks", () => {
  const { rerender } = render(<UseCount title="Tickets" uses={10} spent={10} unit="buckets" />);
  expect(screen.getByRole("img", { name: "Tickets, 0 of 10 buckets left" }).hasAttribute("data-spent")).toBe(true);
  rerender(<UseCount title="Tickets" uses={2} spent={1} />);
  expect(screen.getByRole("img", { name: "Tickets uses spent: 1 of 2" })).toBeTruthy();
  expect(screen.queryAllByRole("button")).toHaveLength(0);
});

test("with a unit, a count that takes no clicks reads the uses left too: circles, a pool and a use count (ORC-570)", () => {
  const { rerender } = render(<UseBubble title="Charges" uses={3} spent={1} unit="Charges" />);
  expect(screen.getByRole("img", { name: "Charges, 2 of 3 charges left" }).querySelectorAll("[data-marked]")).toHaveLength(1);
  rerender(<UseBubble title="Charges" pool={10} spent={3} unit="Charges" />);
  expect(screen.getByRole("img", { name: "Charges, 7 of 10 charges left" }).textContent).toBe("7 / 10");
  rerender(<UseCount title="Tickets" uses={2} spent={1} unit="buckets" />);
  expect(screen.getByRole("img", { name: "Tickets, 1 of 2 buckets left" })).toBeTruthy();
});

test("the side of a bubble has the marks of its narrow layouts: the lines beside a pool, and an action (ORC-570)", () => {
  const marks = () => {
    const side = document.querySelector(".ui-use-bubble-side");
    return [side?.getAttribute("data-pool"), side?.hasAttribute("data-action")];
  };
  const { rerender } = render(<UseBubble title="Steam" pool={10} unit="Points" tag="Long break" />);
  expect(marks()).toEqual(["2", false]);
  rerender(<UseBubble title="Steam" pool={10} tag="Long break" action={<button type="button">Vent</button>} />);
  expect(marks()).toEqual(["1", true]);
  rerender(<UseBubble title="Steam" uses={3} tag="Long break" />);
  expect(marks()).toEqual([null, false]);
});

test("a step of a pool that its click disables keeps the focus (ORC-570)", () => {
  function Owner() {
    const [spent, setSpent] = useState(9);
    return <UseBubble title="Steam" pool={10} spent={spent} onSpentChange={setSpent} />;
  }
  render(<Owner />);
  const spend = screen.getByRole("button", { name: "Spend 1 Steam" });
  spend.focus();
  fireEvent.click(spend);
  expect(spend.getAttribute("aria-disabled")).toBe("true");
  expect(document.activeElement).toBe(spend);
});

test("a cost button with a reason is disabled with it, and without one it follows the count", async () => {
  const onSpend = vi.fn();
  const glide = (reason: string | null, left = 2) => <CostButton name="Glide" cost={1} left={left} reason={reason} onSpend={onSpend} />;
  const { rerender } = render(glide("You cannot glide on the ground."));
  const button = screen.getByRole("button", { name: "Glide: spend 1 use, 2 left", description: "You cannot glide on the ground." });
  expect(disabled(button)).toBe(true);
  fireEvent.click(button);
  expect(onSpend).not.toHaveBeenCalled();
  rerender(glide(null));
  fireEvent.click(button);
  expect(onSpend).toHaveBeenCalledWith(1);
  rerender(glide(null, 0));
  expect(screen.getByRole("button", { description: "Not enough uses." })).toBe(button);
});
