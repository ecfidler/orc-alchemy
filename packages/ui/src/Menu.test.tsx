import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { createRef } from "react";
import { afterEach, expect, test, vi } from "vitest";
import { Menu } from "./Menu.tsx";
import { useTooltip } from "./Tooltip.tsx";
import { optionNames, pickOption } from "./testing/index.ts";

afterEach(cleanup);

test("a menu is a ghost button that lists its items; a pick calls onPick", async () => {
  const pick = vi.fn();
  render(
    <Menu
      label="Add a row at"
      items={[
        [2, "Row 2"],
        [3, "Row 3"],
      ]}
      onPick={pick}
    />,
  );
  const button = screen.getByRole("button", { name: "Add a row at" });
  expect([button.className, button.dataset.variant, button.dataset.size]).toEqual(["ui-button", "ghost", "small"]);
  fireEvent.click(button);
  expect((await screen.findAllByRole("menuitem")).map((i) => i.textContent)).toEqual(["Row 2", "Row 3"]);
  fireEvent.keyDown(screen.getByRole("menu"), { key: "Escape" });
  await pickOption(button, "Row 3");
  expect(pick).toHaveBeenCalledWith(3);
});

test("a bare menu button takes a tooltip: a mouse shows it, and a press opens the menu and hides it", async () => {
  function PlaceMenu() {
    const { trigger, tooltip } = useTooltip({ content: "The shelf was full.", press: "hide" });
    return (
      <>
        <Menu label="Place" variant="bare" tooltipTrigger={trigger} items={[["a", "Shelf"]]} onPick={() => {}}>
          Shelf
        </Menu>
        {tooltip}
      </>
    );
  }
  render(<PlaceMenu />);
  const button = screen.getByRole("button", { name: "Place", description: "The shelf was full." });
  fireEvent.pointerEnter(button, { pointerType: "mouse" });
  expect(document.querySelector(".ui-tooltip")).not.toBeNull();
  fireEvent.click(button);
  expect(await screen.findByRole("menuitem", { name: "Shelf" })).toBeTruthy();
  expect(document.querySelector(".ui-tooltip")).toBeNull();
});

test("optionNames reads a menu's items", async () => {
  render(
    <Menu
      label="Add a row at"
      items={[
        [2, "Row 2"],
        [3, "Row 3"],
      ]}
      onPick={() => {}}
    />,
  );
  expect(await optionNames(screen.getByRole("button", { name: "Add a row at" }))).toEqual(["Row 2", "Row 3"]);
});

test("a menu button can show an icon before its label and gives a ref to the button", () => {
  const ref = createRef<HTMLButtonElement>();
  render(<Menu label="Actions" icon="moon" size="normal" buttonRef={ref} items={[[1, "One"]]} onPick={() => {}} />);
  const button = screen.getByRole("button", { name: "Actions" });
  expect(ref.current).toBe(button);
  expect(button.dataset.size).toBe("normal");
  expect(button.querySelector("svg")?.dataset.icon).toBe("moon");
});

test("the third element of an item adds a muted note at the end of the item, as a part of its name after a space", async () => {
  render(
    <Menu
      label="Add a fruit"
      items={[
        ["fig", "Fig"],
        ["plum", "Plum", "ripe"],
      ]}
      onPick={() => {}}
    />,
  );
  fireEvent.click(screen.getByRole("button", { name: "Add a fruit" }));
  const items = await screen.findAllByRole("menuitem");
  expect(items.map((i) => i.textContent)).toEqual(["Fig", "Plum ripe"]);
  expect(screen.getByRole("menuitem", { name: "Plum ripe" })).toBe(items[1]);
  expect(items[1]?.querySelector(".ui-menu-note")?.textContent).toBe("ripe");
  expect(items[0]?.querySelector(".ui-menu-note")).toBeNull();
});

test("a title shows over the items and names the list", async () => {
  render(<Menu label="Sort" title="Sort by" items={[["name", "Name"]]} onPick={() => {}} />);
  fireEvent.click(screen.getByRole("button", { name: "Sort" }));
  const menu = await screen.findByRole("menu", { name: "Sort by" });
  expect(menu.querySelector(".ui-menu-title")?.textContent).toBe("Sort by");
  expect(menu.querySelector(".ui-menu-title")?.getAttribute("aria-hidden")).toBe("true");
  expect(screen.getAllByRole("menuitem").map((i) => i.textContent)).toEqual(["Name"]);
});

test("with checked, the items are radio items: the checked one has aria-checked, and a pick calls onPick and closes the menu", async () => {
  const pick = vi.fn();
  render(
    <Menu
      label="Size"
      checked="m"
      items={[
        ["s", "Small"],
        ["m", "Medium", "default"],
      ]}
      onPick={pick}
    />,
  );
  const button = screen.getByRole("button", { name: "Size" });
  fireEvent.click(button);
  const items = await screen.findAllByRole("menuitemradio");
  expect(items.map((i) => [i.textContent, i.getAttribute("aria-checked")])).toEqual([
    ["Small", "false"],
    ["Medium default", "true"],
  ]);
  expect(screen.queryByRole("menuitem")).toBeNull();
  fireEvent.keyDown(screen.getByRole("menu"), { key: "Escape" });
  expect(await optionNames(button)).toEqual(["Small", "Medium default"]);
  await pickOption(button, "Small");
  expect(pick).toHaveBeenCalledWith("s");
  expect(button.getAttribute("aria-expanded")).toBe("false");
});

test("a bare menu button shows its children, has no look of its own, and the label names it", () => {
  render(
    <Menu label="Score, 18" variant="bare" className="box" items={[[1, "One"]]} onPick={() => {}}>
      <span>18</span>
    </Menu>,
  );
  const button = screen.getByRole("button", { name: "Score, 18" });
  expect([button.className, button.dataset.variant, button.dataset.size, button.textContent]).toEqual(["ui-button box", "bare", undefined, "18"]);
  expect(button.getAttribute("aria-haspopup")).toBe("menu");
});

test("the props of the two variants do not mix: a prop of the other variant is a type error", () => {
  const wrong = [
    // @ts-expect-error A ghost button shows its label, so it has no children.
    <Menu key="ghost-children" label="Sort" items={[[1, "One"]]} onPick={() => {}}>
      <span>18</span>
    </Menu>,
    // @ts-expect-error A bare button has no size: its className draws it.
    <Menu key="bare-size" label="Score" variant="bare" size="normal" items={[[1, "One"]]} onPick={() => {}}>
      <span>18</span>
    </Menu>,
    // @ts-expect-error A bare button has no icon.
    <Menu key="bare-icon" label="Score" variant="bare" icon="moon" items={[[1, "One"]]} onPick={() => {}}>
      <span>18</span>
    </Menu>,
    // @ts-expect-error A bare button needs children.
    <Menu key="bare-empty" label="Score" variant="bare" items={[[1, "One"]]} onPick={() => {}} />,
  ];
  expect(wrong).toHaveLength(4);
});

test("checkedValues makes the items checkbox items with a square mark; a pick calls onPick and the menu stays open", async () => {
  const pick = vi.fn();
  render(
    <Menu
      label="Class"
      items={[
        ["bard", "Bard"],
        ["wizard", "Wizard"],
      ]}
      checkedValues={["wizard"]}
      onPick={pick}
    />,
  );
  fireEvent.click(screen.getByRole("button", { name: "Class" }));
  const items = await screen.findAllByRole("menuitemcheckbox");
  expect(items.map((i) => [i.textContent, i.getAttribute("aria-checked")])).toEqual([
    ["Bard", "false"],
    ["Wizard", "true"],
  ]);
  expect(items[1]?.querySelector(".ui-check .ui-check-mark")).not.toBeNull();
  expect(items[0]?.querySelector(".ui-check-mark")).toBeNull();
  fireEvent.click(items[0]!);
  expect(pick).toHaveBeenCalledWith("bard");
  expect(screen.getByRole("menu")).toBeTruthy();
});

test("the checked radio item has a check mark before its name, hidden from a screen reader (ORC-486)", async () => {
  render(
    <Menu
      label="Size"
      checked="m"
      items={[
        ["s", "Small"],
        ["m", "Medium"],
      ]}
      onPick={() => {}}
    />,
  );
  fireEvent.click(screen.getByRole("button", { name: "Size" }));
  const items = await screen.findAllByRole("menuitemradio");
  // Each item keeps the column of the mark; only the checked one shows the icon.
  expect(items.map((i) => i.querySelector(".ui-menu-check")?.getAttribute("aria-hidden"))).toEqual(["true", "true"]);
  expect(items.map((i) => i.querySelector(".ui-menu-check svg.ui-icon")?.getAttribute("data-icon") ?? null)).toEqual([null, "check"]);
});

test("disabledValues keeps an item in the list, disabled: a click does not pick it (ORC-486)", async () => {
  const pick = vi.fn();
  render(
    <Menu
      label="Rest"
      items={[
        ["short", "Short rest"],
        ["dawn", "Dawn", "nothing spent"],
      ]}
      disabledValues={["dawn"]}
      onPick={pick}
    />,
  );
  fireEvent.click(screen.getByRole("button", { name: "Rest" }));
  const items = await screen.findAllByRole("menuitem");
  expect(items.map((i) => i.getAttribute("aria-disabled"))).toEqual([null, "true"]);
  fireEvent.click(items[1]!);
  expect(pick).not.toHaveBeenCalled();
});

test("with widthOf, the list is marked to fill the width of that element (ORC-486)", async () => {
  const panel = { current: document.createElement("div") };
  const { rerender } = render(<Menu label="Add" items={[[1, "One"]]} onPick={() => {}} />);
  fireEvent.click(screen.getByRole("button", { name: "Add" }));
  expect((await screen.findByRole("menu")).dataset.fill).toBeUndefined();
  fireEvent.keyDown(screen.getByRole("menu"), { key: "Escape" });
  rerender(<Menu label="Add" items={[[1, "One"]]} onPick={() => {}} widthOf={panel} />);
  fireEvent.click(screen.getByRole("button", { name: "Add" }));
  expect((await screen.findByRole("menu")).dataset.fill).toBe("");
});
