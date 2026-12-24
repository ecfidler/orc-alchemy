import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { useState } from "react";
import { afterEach, expect, test } from "vitest";
import type { ListItem } from "./ListModal.tsx";
import { AddButton, Picker } from "./Picker.tsx";
import { pickFromPicker, removeToken } from "./testing/index.ts";

afterEach(cleanup);

const FRUIT: ListItem<string>[] = ["Apple", "Banana", "Cherry", "Damson", "Elderberry", "Fig", "Grape"].map((label) => ({ value: label.toLowerCase(), label }));

function Fruit({ start = [], search, pickedText, addFirst }: { start?: string[]; search?: boolean; pickedText?: (n: number) => string; addFirst?: boolean }) {
  const [value, setValue] = useState(start);
  return (
    <>
      <Picker
        label="Add a fruit"
        title="Add fruit"
        options={FRUIT}
        value={value}
        onValueChange={setValue}
        search={search}
        pickedText={pickedText}
        addFirst={addFirst}
      />
      <span>Value: {value.join(",")}</span>
    </>
  );
}

const tokens = () => [...document.querySelectorAll(".ui-token-label")].map((label) => label.textContent);
const addButton = () => screen.getByRole("button", { name: "Add a fruit" });

test("the add button is wide, says how many options remain, and opens the modal", async () => {
  render(<Fruit start={["cherry"]} />);
  const button = addButton();
  expect([button.className, button.dataset.wide, button.textContent]).toEqual(["ui-button ui-add-button", "", "Add a fruit6 options"]);
  expect(document.getElementById(button.getAttribute("aria-describedby")!)?.textContent).toBe("6 options");
  expect([button.getAttribute("aria-haspopup"), button.getAttribute("aria-expanded")]).toEqual(["dialog", "false"]);
  fireEvent.click(button);
  expect(await screen.findByRole("dialog", { name: "Add fruit" })).toBeTruthy();
  expect(button.getAttribute("aria-expanded")).toBe("true");
});

test("the tokens are in the order of the options, not of the clicks, and a pick goes at the end of the value", async () => {
  render(<Fruit />);
  await pickFromPicker(addButton(), ["Fig", "Banana", "Damson"]);
  expect(tokens()).toEqual(["Banana", "Damson", "Fig"]);
  expect(screen.getByText("Value: fig,banana,damson")).toBeTruthy();
  expect(document.getElementById(addButton().getAttribute("aria-describedby")!)?.textContent).toBe("4 options");
});

test("a picked option leaves the modal's list, and the footer counts the picks", async () => {
  render(<Fruit start={["apple", "grape"]} />);
  fireEvent.click(addButton());
  const dialog = await screen.findByRole("dialog");
  expect([...dialog.querySelectorAll(".ui-list-row")].map((row) => row.getAttribute("aria-label"))).toEqual([
    "Banana",
    "Cherry",
    "Damson",
    "Elderberry",
    "Fig",
  ]);
  expect(within(dialog).getByRole("status").textContent).toBe("2 picked");
  fireEvent.click(within(dialog).getByRole("button", { name: "Cherry" }));
  expect(within(dialog).getByRole("status").textContent).toBe("3 picked");
  expect(tokens()).toEqual(["Apple", "Cherry", "Grape"]);
});

test("a token's X removes the pick, and keeps a value that is no option", async () => {
  render(<Fruit start={["kiwi", "banana", "fig"]} />);
  expect(tokens()).toEqual(["Banana", "Fig"]);
  await removeToken(document.querySelector<HTMLElement>(".ui-picker")!, "Banana");
  expect(tokens()).toEqual(["Fig"]);
  expect(screen.getByText("Value: kiwi,fig")).toBeTruthy();
});

test("with the keyboard: the focus goes to the search field, Down to the rows, and back to the add button on Done or Escape", async () => {
  render(<Fruit search />);
  const button = addButton();
  button.focus();
  fireEvent.click(button);
  const dialog = await screen.findByRole("dialog");
  const search = within(dialog).getByRole("searchbox");
  await waitFor(() => expect(document.activeElement).toBe(search));
  fireEvent.keyDown(search, { key: "ArrowDown" });
  await waitFor(() => expect(document.activeElement).toBe(within(dialog).getByRole("button", { name: "Apple" })));
  fireEvent.click(document.activeElement!);
  await waitFor(() => expect(document.activeElement).toBe(within(dialog).getByRole("button", { name: "Banana" })));
  fireEvent.click(within(dialog).getByRole("button", { name: "Done" }));
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  await waitFor(() => expect(document.activeElement).toBe(button));
  fireEvent.click(button);
  fireEvent.keyDown(await screen.findByRole("dialog"), { key: "Escape" });
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  await waitFor(() => expect(document.activeElement).toBe(button));
  expect(tokens()).toEqual(["Apple"]);
});

test("after an X removes a token, the focus goes to the next X, then to the last one, then to the add button", async () => {
  render(<Fruit start={["apple", "cherry", "fig"]} />);
  const x = (name: string) => screen.getByRole("button", { name: `Remove ${name}` });
  const cherry = x("Cherry");
  cherry.focus();
  fireEvent.click(cherry);
  // The X of the removed token goes; the focus is on another button.
  expect(cherry.isConnected).toBe(false);
  await waitFor(() => expect(document.activeElement).toBe(x("Fig")));
  fireEvent.click(x("Fig"));
  await waitFor(() => expect(document.activeElement).toBe(x("Apple")));
  fireEvent.click(x("Apple"));
  await waitFor(() => expect(document.activeElement).toBe(addButton()));
  expect(document.querySelector(".ui-tokens")?.children).toHaveLength(0);
});

test("with addFirst, after an X removes the last token, the focus goes to the add button before the tokens (ORC-371)", async () => {
  render(<Fruit start={["apple"]} addFirst />);
  const x = screen.getByRole("button", { name: "Remove Apple" });
  x.focus();
  fireEvent.click(x);
  await waitFor(() => expect(document.activeElement).toBe(addButton()));
});

test("an AddButton with no count is a wide button with no description", () => {
  render(<AddButton label="Add a row" />);
  const button = screen.getByRole("button", { name: "Add a row" });
  expect([button.textContent, button.hasAttribute("aria-describedby")]).toEqual(["Add a row", false]);
});

test("a blocked AddButton is disabled but keeps the focus, and shows its reason in place of the count, as its description and tooltip (ORC-370)", () => {
  render(<AddButton label="Add a row" remaining={5} blocked="Remove a choice first." />);
  const button = screen.getByRole("button", { name: "Add a row" });
  expect([button.getAttribute("aria-disabled"), button.title, button.textContent]).toEqual([
    "true",
    "Remove a choice first.",
    "Add a rowRemove a choice first.",
  ]);
  expect(document.getElementById(button.getAttribute("aria-describedby")!)?.textContent).toBe("Remove a choice first.");
  button.focus();
  expect(document.activeElement).toBe(button);
});

test('an AddButton counts one option as "1 option" (ORC-572)', () => {
  render(<AddButton label="Add a row" remaining={1} />);
  expect(screen.getByRole("button", { name: "Add a row" }).textContent).toBe("Add a row1 option");
});

test("an AddButton with a detail shows it in place of the count, as its description", () => {
  render(<AddButton label="Add a row" remaining={5} detail="Apple, Banana and 3 more" />);
  const button = screen.getByRole("button", { name: "Add a row" });
  expect([button.textContent, button.dataset.detail]).toEqual(["Add a rowApple, Banana and 3 more", ""]);
  expect(document.getElementById(button.getAttribute("aria-describedby")!)?.textContent).toBe("Apple, Banana and 3 more");
});

test("the picker passes pickedText to its modal", async () => {
  render(<Fruit start={["fig"]} pickedText={(n) => `${n} on the form`} />);
  fireEvent.click(addButton());
  expect(within(await screen.findByRole("dialog")).getByRole("status").textContent).toBe("1 on the form");
});

test("a locked option is a locked row and is not in the count; reserve keeps the place of the token line before a pick", async () => {
  const options = [...FRUIT.slice(0, 3), { value: "quince", label: "Quince", unavailable: "Out of season." }];
  render(<Picker label="Add a fruit" options={options} value={[]} onValueChange={() => {}} reserve={2} />);
  expect(document.getElementById(addButton().getAttribute("aria-describedby")!)?.textContent).toBe("3 options");
  const picker = document.querySelector<HTMLElement>(".ui-picker")!;
  expect([picker.dataset.reserve, picker.style.getPropertyValue("--token-lines")]).toEqual(["", "2"]);
  fireEvent.click(addButton());
  const dialog = await screen.findByRole("dialog");
  expect(within(dialog).getByRole("button", { name: "Quince" }).getAttribute("aria-disabled")).toBe("true");
});

test("with addFirst the add button comes before the token line (ORC-371)", () => {
  const options: ListItem<string>[] = [{ value: "a", label: "Apple" }];
  const { container, unmount } = render(<Picker label="Add a fruit" options={options} value={["a"]} onValueChange={() => {}} reserve={2} addFirst />);
  const picker = container.querySelector<HTMLElement>(".ui-picker")!;
  expect([...picker.children].map((child) => child.className.split(" ")[1] ?? child.className)).toEqual(["ui-add-button", "ui-tokens"]);
  unmount();
  const plain = render(<Picker label="Add a fruit" options={options} value={["a"]} onValueChange={() => {}} />).container.querySelector<HTMLElement>(
    ".ui-picker",
  )!;
  expect([...plain.children].map((child) => child.className.split(" ")[1] ?? child.className)).toEqual(["ui-tokens", "ui-add-button"]);
});

test("a picker with no reserve has no reserved place", () => {
  render(<Fruit />);
  expect(document.querySelector<HTMLElement>(".ui-picker")!.hasAttribute("data-reserve")).toBe(false);
});

test("an option with busy has a busy row, and a busy X on its token (ORC-369)", async () => {
  const options = FRUIT.map((item) => (item.value === "banana" || item.value === "cherry" ? { ...item, busy: true } : item));
  render(<Picker label="Add a fruit" options={options} value={["cherry"]} onValueChange={() => {}} />);
  expect(screen.getByRole("button", { name: "Remove Cherry" }).getAttribute("aria-busy")).toBe("true");
  fireEvent.click(addButton());
  const dialog = await screen.findByRole("dialog");
  const busy = within(dialog)
    .getAllByRole("button")
    .filter((button) => button.getAttribute("aria-busy") === "true");
  expect(busy.map((button) => button.getAttribute("aria-label"))).toEqual(["Banana"]);
});

test("the pick that blocks the picker closes the modal, and the focus goes back to the add button (ORC-429)", async () => {
  function Two() {
    const [value, setValue] = useState<string[]>([]);
    const full = value.length >= 2;
    return <Picker label="Add a fruit" options={FRUIT} value={value} onValueChange={setValue} blocked={full ? "Remove a choice first." : undefined} />;
  }
  render(<Two />);
  fireEvent.click(addButton());
  const dialog = await screen.findByRole("dialog");
  fireEvent.click(within(dialog).getByRole("button", { name: "Apple" }));
  expect(screen.getByRole("dialog")).toBe(dialog);
  fireEvent.click(within(dialog).getByRole("button", { name: "Banana" }));
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  expect(tokens()).toEqual(["Apple", "Banana"]);
  await waitFor(() => expect(document.activeElement).toBe(addButton()));
});
