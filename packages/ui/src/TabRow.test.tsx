import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { afterEach, expect, test, vi } from "vitest";
import { TabRow, type TabRowTab, tabRowOpenId } from "./TabRow.tsx";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const tab = (label: string): TabRowTab => ({ id: label.toLowerCase(), label });
const FEW = ["One", "Two", "Three"].map(tab);
const LONG = "The very long name of a shelf";
const MANY = ["One", "Two", "Three", "Four", "Five", LONG].map(tab);

function Row({ tabs, start, onChange }: { tabs: readonly TabRowTab[]; start: string; onChange?: (id: string) => void }) {
  const [value, setValue] = useState(start);
  return (
    <>
      <TabRow
        label="Shelves"
        tabs={tabs}
        value={value}
        onChange={(id) => {
          setValue(id);
          onChange?.(id);
        }}
        panelId="panel"
      />
      <div id="panel" role="tabpanel" aria-labelledby={tabRowOpenId("panel")}>
        {value}
      </div>
    </>
  );
}

/**
 * jsdom has no layout. This gives the row a width, and each measured part a width: 50px for a name, 140px for the
 * long name, and 60px for the More button. The row measures in a layout effect, so a render after it sees the widths.
 */
function setWidths(row: number) {
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (this: HTMLElement) {
    const width =
      this.classList.contains("ui-tab-row-list") && !this.classList.contains("ui-tab-row-measure")
        ? row
        : this.hasAttribute("data-measure-more")
          ? 60
          : this.hasAttribute("data-measure-tab")
            ? this.textContent === LONG
              ? 140
              : 50
            : 0;
    return { width, height: 20, top: 0, left: 0, right: width, bottom: 20, x: 0, y: 0, toJSON: () => ({}) } as DOMRect;
  });
}

const tabNames = () => screen.getAllByRole("tab").map((el) => el.getAttribute("aria-label") ?? el.textContent);

test("with no layout, the row shows each tab, and the open tab names the panel", () => {
  render(<Row tabs={MANY} start="two" />);
  expect(screen.getByRole("tablist", { name: "Shelves" })).toBeTruthy();
  expect(tabNames()).toEqual(["One", "Two", "Three", "Four", "Five", LONG]);
  const two = screen.getByRole("tab", { name: "Two" });
  expect(two.getAttribute("aria-selected")).toBe("true");
  expect(two.getAttribute("aria-controls")).toBe("panel");
  expect(screen.getByRole("tabpanel", { name: "Two" })).toBeTruthy();
  expect(screen.getAllByRole("tab").map((el) => el.tabIndex)).toEqual([-1, 0, -1, -1, -1, -1]);
});

test("a cut name has the full name as its title and its accessible name", () => {
  render(<Row tabs={MANY} start="one" />);
  const long = screen.getByRole("tab", { name: LONG });
  expect(long.title).toBe(LONG);
});

test("Left and Right, Home and End move the focus between the tabs, and Enter opens one", () => {
  const onChange = vi.fn();
  render(<Row tabs={FEW} start="one" onChange={onChange} />);
  const [one, two, three] = screen.getAllByRole("tab");
  one.focus();
  fireEvent.keyDown(one, { key: "ArrowRight" });
  expect(document.activeElement).toBe(two);
  fireEvent.keyDown(two, { key: "End" });
  expect(document.activeElement).toBe(three);
  fireEvent.keyDown(three, { key: "ArrowRight" });
  expect(document.activeElement).toBe(one);
  fireEvent.keyDown(one, { key: "ArrowLeft" });
  expect(document.activeElement).toBe(three);
  fireEvent.keyDown(three, { key: "Home" });
  expect(document.activeElement).toBe(one);
  // A move does not open the tab; a click (Enter or Space on a button) does.
  expect(onChange).not.toHaveBeenCalled();
  fireEvent.click(two);
  expect(onChange).toHaveBeenCalledWith("two");
  expect(two.getAttribute("aria-selected")).toBe("true");
  expect(two.tabIndex).toBe(0);
});

test("when the tabs do not fit, the last place is a More button with a menu of the other tabs, in row order", async () => {
  // 230px: three names (3 x 50, jsdom has no gap) and the More button (60) fit; a fourth name does not.
  setWidths(230);
  render(<Row tabs={MANY} start="one" />);
  expect(tabNames()).toEqual(["One", "Two", "Three", "More tabs"]);
  const more = screen.getByRole("tab", { name: "More tabs" });
  expect(more.getAttribute("aria-haspopup")).toBe("menu");
  expect(more.getAttribute("aria-selected")).toBe("false");
  more.focus();
  fireEvent.keyDown(more, { key: "ArrowRight" });
  expect(document.activeElement).toBe(screen.getByRole("tab", { name: "One" }));
  fireEvent.keyDown(document.activeElement as HTMLElement, { key: "End" });
  expect(document.activeElement).toBe(more);
  fireEvent.click(more);
  const menu = await screen.findByRole("menu", { name: "More tabs" });
  const items = screen.getAllByRole("menuitemradio");
  expect(items.map((el) => el.textContent)).toEqual(["Four", "Five", LONG]);
  expect(menu).toBeTruthy();
  await act(async () => fireEvent.click(items[1]));
  // The open tab is in the menu: the More button is the open tab, with its name, and it names the panel.
  const open = screen.getByRole("tab", { name: "Five" });
  expect(open).toBe(more);
  expect(open.textContent).toBe("Five");
  expect(open.getAttribute("aria-selected")).toBe("true");
  expect(open.tabIndex).toBe(0);
  expect(screen.getByRole("tabpanel", { name: "Five" }).textContent).toBe("five");
});

test("with the open tab in the menu, the More button makes room for its name", async () => {
  // The six do not fit in 230px. The measure gives 60px to "More" and to the open name, so three names fit.
  setWidths(230);
  render(<Row tabs={MANY} start={LONG.toLowerCase()} />);
  const more = screen.getByRole("tab", { name: LONG, selected: true });
  expect(more.title).toBe(LONG);
  expect(more.getAttribute("aria-haspopup")).toBe("menu");
  fireEvent.click(more);
  await screen.findByRole("menu");
  expect(screen.getByRole("menuitemradio", { name: LONG }).getAttribute("aria-checked")).toBe("true");
});

test("a full tab keeps its whole name, also on the More button", () => {
  const full = MANY.map((t) => (t.label === LONG ? { ...t, full: true } : t));
  setWidths(230);
  render(<Row tabs={full} start={LONG.toLowerCase()} />);
  expect(screen.getByRole("tab", { name: LONG }).hasAttribute("data-full")).toBe(true);
  expect(screen.getByRole("tab", { name: "One" }).hasAttribute("data-full")).toBe(false);
});

test("an end control shows after the tabs, outside the tab list, and is a Tab stop of its own (ORC-475)", () => {
  render(<TabRow label="Shelves" tabs={FEW} value="one" onChange={() => {}} panelId="panel" end={<button type="button">New shelf</button>} />);
  const end = screen.getByRole("button", { name: "New shelf" });
  expect(screen.getByRole("tablist").contains(end)).toBe(false);
  expect(end.closest(".ui-tab-row-end")).toBeTruthy();
  expect(end.tabIndex).toBe(0);
  expect(screen.getAllByRole("tab")).toHaveLength(3);
});

test("the line under the open tab is an ink line, or a strip of tape when the owner asks for it (ORC-646)", () => {
  const row = (line?: "tape") => <TabRow label="Shelves" tabs={FEW} value="one" onChange={() => {}} panelId="panel" line={line} />;
  const { container, rerender } = render(row());
  const line = () => container.querySelector(".ui-tab-row")?.getAttribute("data-line");
  expect(line()).toBe("ink");
  rerender(row("tape"));
  expect(line()).toBe("tape");
});
