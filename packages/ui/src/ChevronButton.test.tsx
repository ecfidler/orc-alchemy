// Tests of the chevron that closes and opens a row (ORC-473), and of the closed forms of the rows that take it.
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { afterEach, expect, test, vi } from "vitest";
import { ChevronButton } from "./ChevronButton.tsx";
import { GroupPart } from "./GroupPart.tsx";
import { ResourceGroup, ResourceOption } from "./Resource.tsx";
import { UseBubble } from "./UseBubble.tsx";

afterEach(cleanup);

test("a chevron is a button named by the row and its state, and a click on the name changes the state", () => {
  function Row() {
    const [open, setOpen] = useState(true);
    return (
      <ChevronButton name="Lamp" open={open} onOpenChange={setOpen}>
        <span>Lamp</span>
      </ChevronButton>
    );
  }
  render(<Row />);
  const button = screen.getByRole("button", { name: "Lamp, open" });
  fireEvent.click(screen.getByText("Lamp"));
  expect(button.getAttribute("aria-label")).toBe("Lamp, closed");
  expect(button.hasAttribute("data-open")).toBe(false);
  fireEvent.click(button);
  expect(button.getAttribute("aria-label")).toBe("Lamp, open");
  // The name is in the button: one Tab stop.
  expect(screen.getAllByRole("button")).toHaveLength(1);
});

test("a chevron of a row that opens above it has the mark for the arrow that points up", () => {
  const { rerender } = render(<ChevronButton name="Lamp" open={false} onOpenChange={() => {}} opensUp />);
  expect(screen.getByRole("button").hasAttribute("data-opens-up")).toBe(true);
  rerender(<ChevronButton name="Lamp" open={false} onOpenChange={() => {}} />);
  expect(screen.getByRole("button").hasAttribute("data-opens-up")).toBe(false);
});

test("a row without onOpenChange has no chevron", () => {
  render(<UseBubble title="Lamp" uses={2} />);
  expect(screen.queryByRole("button")).toBeNull();
});

test("a closed bubble keeps its name, its count, its tag and its action, and hides its text, facts and unit", () => {
  render(
    <UseBubble
      title="Well"
      tag="Each week"
      pool={12}
      unit="Buckets"
      facts={[{ label: "Depth", value: "40 ft." }]}
      action={<button type="button">Draw</button>}
      open={false}
      onOpenChange={() => {}}
    >
      Fresh water.
    </UseBubble>,
  );
  const bubble = screen.getByRole("group", { name: "Well" });
  expect(screen.getByRole("button", { name: "Well, closed" })).toBeTruthy();
  expect(bubble.textContent).toContain("12 / 12");
  expect(bubble.textContent).toContain("Each week");
  expect(screen.getByRole("button", { name: "Draw" })).toBeTruthy();
  for (const hidden of ["Fresh water.", "Depth", "Buckets"]) expect(bubble.textContent).not.toContain(hidden);
});

test("with closedHidesTag, as for a resource, a closed bubble hides its tag too", () => {
  const { rerender } = render(<UseBubble title="Well" tag="Each week" pool={12} closedHidesTag onOpenChange={() => {}} />);
  expect(screen.getByRole("group", { name: "Well" }).textContent).toContain("Each week");
  rerender(<UseBubble title="Well" tag="Each week" pool={12} closedHidesTag open={false} onOpenChange={() => {}} />);
  expect(screen.getByRole("group", { name: "Well" }).textContent).not.toContain("Each week");
});

test("a closed resource group shows its bubble and no options; a closed option is its name, mark and cost", () => {
  const { rerender } = render(
    <ResourceGroup title="Steam" uses={3} open={false} onOpenChange={() => {}} options={<ResourceOption name="Vent">Let out steam.</ResourceOption>}>
      The points of the tank.
    </ResourceGroup>,
  );
  expect(screen.queryByText("Vent")).toBeNull();
  expect(screen.queryByText("The points of the tank.")).toBeNull();
  rerender(
    <ResourceOption name="Vent" mark={<i>Q</i>} cost={<button type="button">1 point</button>} open={false} onOpenChange={() => {}}>
      Let out steam.
    </ResourceOption>,
  );
  expect(screen.getByRole("button", { name: "Vent, closed" }).parentElement?.parentElement?.textContent).toBe("VentQ");
  expect(screen.getByRole("button", { name: "1 point" })).toBeTruthy();
  expect(screen.queryByText("Let out steam.")).toBeNull();
});

test("a closed group part shows only its heading, and its chevron opens it", () => {
  function Group() {
    const [open, setOpen] = useState(false);
    return (
      <GroupPart heading="Ways to brew" open={open} onOpenChange={setOpen}>
        <p>Steep</p>
      </GroupPart>
    );
  }
  render(<Group />);
  const group = screen.getByRole("group", { name: "Ways to brew" });
  expect(group.textContent).toBe("Ways to brew");
  fireEvent.click(screen.getByRole("button", { name: "Ways to brew, closed" }));
  expect(group.textContent).toBe("Ways to brewSteep");
});

test("with onOpenPopup the name is a button beside the chevron: it opens something, and only the chevron closes the row", () => {
  const onOpenPopup = vi.fn();
  const onOpenChange = vi.fn();
  const closes = { onOpenPopup, onOpenChange };
  const { rerender } = render(<ResourceGroup title="Lamp" uses={2} {...closes} options={<ResourceOption name="Dim" />} />);
  const name = screen.getByRole("button", { name: "Lamp" });
  expect(name.getAttribute("aria-haspopup")).toBe("dialog");
  fireEvent.click(name);
  expect(onOpenPopup).toHaveBeenCalledTimes(1);
  expect(onOpenChange).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: "Lamp, open" }));
  expect(onOpenChange).toHaveBeenCalledWith(false);
  expect(onOpenPopup).toHaveBeenCalledTimes(1);
  // The bubble keeps its name.
  expect(screen.getByRole("group", { name: "Lamp" })).toBeTruthy();
  rerender(
    <GroupPart heading="Lamps" open={false} {...closes}>
      <p>Dim</p>
    </GroupPart>,
  );
  fireEvent.click(screen.getByRole("button", { name: "Lamps" }));
  expect(onOpenPopup).toHaveBeenCalledTimes(2);
  expect(screen.getByRole("button", { name: "Lamps, closed" })).toBeTruthy();
  // Without a chevron the name is the one button.
  rerender(<UseBubble title="Lamp" uses={2} onOpenPopup={onOpenPopup} />);
  expect(screen.getAllByRole("button")).toHaveLength(1);
});
