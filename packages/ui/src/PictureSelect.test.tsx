import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { useState } from "react";
import { afterEach, expect, test, vi } from "vitest";
import { PictureSelect } from "./PictureSelect.tsx";

afterEach(cleanup);

type Shape = "dot" | "ring" | "bar" | "star" | "cross";
const option = (value: Shape, name: string) => ({ value, name, picture: <i data-shape={value} /> });

/** Two groups in rows of two: Default / Dot Ring / Bar / Star Cross. */
function Shapes({ start, onPick }: { start?: Shape; onPick: (value: Shape | undefined) => void }) {
  const [value, setValue] = useState(start);
  return (
    <PictureSelect<Shape>
      label="Shape"
      value={value}
      onValueChange={(next) => {
        onPick(next);
        setValue(next);
      }}
      picture={<i data-shape={value ?? "none"} />}
      defaultOption={{ name: "Default", picture: <i data-shape="none" /> }}
      groups={[
        { name: "Round", options: [option("dot", "Dot"), option("ring", "Ring"), option("bar", "Bar")] },
        { name: "Sharp", options: [option("star", "Star"), option("cross", "Cross")] },
      ]}
      columns={2}
    />
  );
}

async function open(name: string) {
  const trigger = screen.getByRole("button", { name });
  trigger.focus();
  fireEvent.click(trigger);
  return within(await screen.findByRole("dialog", { name: "Shape" }));
}
const focusName = () => document.activeElement?.getAttribute("aria-label") ?? document.activeElement?.textContent;
const press = (key: string) => fireEvent.keyDown(document.activeElement!, { key });
const closed = () => vi.waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());

test("the button has the label and the name of the pick, and a pick closes the popup", async () => {
  const onPick = vi.fn();
  render(<Shapes onPick={onPick} />);
  const popup = await open("Shape Default");
  // One radio group, with the default first and the headings of the groups.
  const radios = within(popup.getByRole("radiogroup", { name: "Shape" })).getAllByRole("radio");
  expect(radios.map((radio) => radio.getAttribute("aria-label") ?? radio.textContent)).toEqual(["Default", "Dot", "Ring", "Bar", "Star", "Cross"]);
  expect(within(popup.getByRole("group", { name: "Sharp" })).getAllByRole("radio")).toHaveLength(2);
  expect((popup.getByRole("radio", { checked: true }) as HTMLElement).textContent).toBe("Default");
  fireEvent.click(popup.getByRole("radio", { name: "Bar" }));
  await closed();
  expect(onPick.mock.calls).toEqual([["bar"]]);
  expect(screen.getByRole("button", { name: "Shape Bar" }).querySelector("[data-shape]")!.getAttribute("data-shape")).toBe("bar");
});

test("Default gives undefined, and a pick of the option that is picked closes the popup and changes nothing", async () => {
  const onPick = vi.fn();
  render(<Shapes start="star" onPick={onPick} />);
  fireEvent.click((await open("Shape Star")).getByRole("radio", { name: "Star" }));
  await closed();
  expect(onPick).not.toHaveBeenCalled();
  fireEvent.click((await open("Shape Star")).getByRole("radio", { name: "Default" }));
  await closed();
  expect(onPick.mock.calls).toEqual([[undefined]]);
  expect(screen.getByRole("button", { name: "Shape Default" })).toBeTruthy();
});

test("the focus starts at the pick, and the arrow keys move it by option and by row and pick nothing", async () => {
  const onPick = vi.fn();
  render(<Shapes start="ring" onPick={onPick} />);
  const popup = await open("Shape Ring");
  // Not focusName: the button that opens the popup has the focus first, and its text is also "Ring".
  await vi.waitFor(() => expect(document.activeElement).toBe(popup.getByRole("radio", { name: "Ring" })));
  const path = ["ArrowDown", "ArrowDown", "ArrowRight", "ArrowRight", "ArrowLeft", "ArrowUp", "ArrowUp", "Home", "End"].map((key) => {
    act(() => void press(key));
    return focusName();
  });
  // Ring is over the empty place after Bar, so the first step down goes to Bar.
  expect(path).toEqual(["Bar", "Star", "Cross", "Default", "Cross", "Bar", "Dot", "Default", "Cross"]);
  expect(onPick).not.toHaveBeenCalled();
  expect(popup.getByRole("radio", { checked: true }).getAttribute("aria-label")).toBe("Ring");
  // Alt+Left is Back in a browser.
  expect(fireEvent.keyDown(document.activeElement!, { key: "ArrowLeft", altKey: true })).toBe(true);
  expect(focusName()).toBe("Cross");
  // One Tab stop, at the option with the focus.
  expect(
    popup
      .getAllByRole("radio")
      .filter((radio) => radio.tabIndex === 0)
      .map((radio) => radio.getAttribute("aria-label")),
  ).toEqual(["Cross"]);
});

test("a tooltip has the name of the option under the mouse; a touch shows none", async () => {
  render(<Shapes onPick={() => {}} />);
  const popup = await open("Shape Default");
  const tooltip = () => document.querySelector(".ui-tooltip")?.textContent;
  fireEvent.pointerMove(popup.getByRole("radio", { name: "Dot" }), { pointerType: "touch" });
  expect(tooltip()).toBeUndefined();
  fireEvent.pointerMove(popup.getByRole("radio", { name: "Dot" }), { pointerType: "mouse" });
  await vi.waitFor(() => expect(tooltip()).toBe("Dot"));
  fireEvent.pointerLeave(popup.getByRole("radio", { name: "Dot" }));
  await vi.waitFor(() => expect(tooltip()).toBeUndefined());
});
