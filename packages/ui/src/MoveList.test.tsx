import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { useState } from "react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { MoveList, type MoveListMove } from "./MoveList.tsx";

afterEach(cleanup);

// jsdom has no PointerEvent: a MouseEvent with a pointer id keeps clientY and the button for the handlers.
beforeEach(() => {
  if (!("PointerEvent" in window)) {
    class PointerEventLike extends MouseEvent {
      pointerId: number;
      constructor(type: string, init: PointerEventInit = {}) {
        super(type, init);
        this.pointerId = init.pointerId ?? 1;
      }
    }
    vi.stubGlobal("PointerEvent", PointerEventLike);
  }
});

/** A list of Steep, Pour and Wait that applies each move, and keeps the moves. */
function Brew({ moves }: { moves: MoveListMove[] }) {
  const [names, setNames] = useState(["Steep", "Pour", "Wait"]);
  return (
    <MoveList
      label="Steps"
      items={names.map((name) => ({ id: name, name, content: name }))}
      onMove={(move) => {
        moves.push(move);
        setNames((now) => {
          const next = [...now];
          next.splice(move.to, 0, ...next.splice(move.from, 1));
          return next;
        });
      }}
    />
  );
}

const order = () =>
  within(screen.getByRole("list", { name: "Steps" }))
    .getAllByRole("listitem")
    .map((row) => row.textContent);
const arrow = (name: string, direction: "up" | "down") => screen.getByRole("button", { name: `Move ${name} ${direction}` });
const disabled = (button: HTMLElement) => (button as HTMLButtonElement).disabled;
/** Gives each row a height of 40px from the top of the window, as jsdom has no layout. */
function layOut() {
  for (const [index, row] of screen.getAllByRole("listitem").entries()) {
    row.getBoundingClientRect = () => ({
      top: index * 40,
      bottom: index * 40 + 40,
      height: 40,
      left: 0,
      right: 0,
      width: 0,
      x: 0,
      y: index * 40,
      toJSON: () => ({}),
    });
  }
}
const grip = (name: string) => screen.getByText(name).closest(".ui-move-row")?.querySelector(".ui-move-grip") as HTMLElement;

test("each row has its arrows; the arrow at an end is disabled, and the grip is not a Tab stop", () => {
  render(<Brew moves={[]} />);
  expect(order()).toEqual(["Steep", "Pour", "Wait"]);
  expect([arrow("Steep", "up"), arrow("Steep", "down"), arrow("Wait", "up"), arrow("Wait", "down")].map(disabled)).toEqual([true, false, false, true]);
  const grips = document.querySelectorAll(".ui-move-grip");
  expect(grips).toHaveLength(3);
  for (const g of grips) {
    expect(g.getAttribute("tabindex")).toBeNull();
    expect(g.getAttribute("aria-hidden")).toBe("true");
  }
});

test("an arrow moves the row, and the focus stays on that arrow of the row", () => {
  const moves: MoveListMove[] = [];
  render(<Brew moves={moves} />);
  arrow("Wait", "up").focus();
  fireEvent.click(arrow("Wait", "up"));
  expect(order()).toEqual(["Steep", "Wait", "Pour"]);
  expect(moves).toEqual([{ id: "Wait", from: 2, to: 1, by: "arrow" }]);
  expect(document.activeElement).toBe(arrow("Wait", "up"));
});

test("when the move disables the arrow, the focus goes to the other arrow of the row", () => {
  render(<Brew moves={[]} />);
  arrow("Pour", "up").focus();
  fireEvent.click(arrow("Pour", "up"));
  expect(order()).toEqual(["Pour", "Steep", "Wait"]);
  expect(disabled(arrow("Pour", "up"))).toBe(true);
  expect(document.activeElement).toBe(arrow("Pour", "down"));
});

test("a drag of the grip shows a line where the row goes, and the drop moves it there", () => {
  const moves: MoveListMove[] = [];
  render(<Brew moves={moves} />);
  layOut();
  fireEvent.pointerDown(grip("Steep"), { pointerId: 1, button: 0, clientY: 20 });
  fireEvent.pointerMove(grip("Steep"), { pointerId: 1, clientY: 90 });
  // Past the middle of Pour: the line is before Wait.
  const rows = screen.getAllByRole("listitem");
  expect(rows[2].getAttribute("data-drop")).toBe("before");
  expect(rows[0].hasAttribute("data-dragged")).toBe(true);
  fireEvent.pointerMove(grip("Steep"), { pointerId: 1, clientY: 115 });
  expect(rows[2].getAttribute("data-drop")).toBe("after");
  fireEvent.pointerUp(grip("Steep"), { pointerId: 1, clientY: 115 });
  expect(order()).toEqual(["Pour", "Wait", "Steep"]);
  expect(moves).toEqual([{ id: "Steep", from: 0, to: 2, by: "drag" }]);
  expect(document.querySelector("[data-drop]")).toBeNull();
});

test("Escape and a pointer cancel put the row back", () => {
  const moves: MoveListMove[] = [];
  render(<Brew moves={moves} />);
  layOut();
  fireEvent.pointerDown(grip("Wait"), { pointerId: 1, button: 0, clientY: 100 });
  fireEvent.pointerMove(grip("Wait"), { pointerId: 1, clientY: 5 });
  expect(screen.getAllByRole("listitem")[0].getAttribute("data-drop")).toBe("before");
  act(() => {
    document.body.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
  });
  expect(document.querySelector("[data-drop]")).toBeNull();
  fireEvent.pointerUp(grip("Wait"), { pointerId: 1, clientY: 5 });
  expect(order()).toEqual(["Steep", "Pour", "Wait"]);

  fireEvent.pointerDown(grip("Wait"), { pointerId: 2, button: 0, clientY: 100 });
  fireEvent.pointerMove(grip("Wait"), { pointerId: 2, clientY: 5 });
  fireEvent.pointerCancel(grip("Wait"), { pointerId: 2 });
  fireEvent.pointerUp(grip("Wait"), { pointerId: 2, clientY: 5 });
  expect(order()).toEqual(["Steep", "Pour", "Wait"]);
  expect(moves).toEqual([]);
});

test("a row holds a list of its own below it, with its own arrows", () => {
  render(
    <MoveList
      label="Groups"
      items={[
        { id: "g", name: "Tea", content: "Tea", below: <MoveList label="Tea" items={[{ id: "a", name: "Green", content: "Green" }]} onMove={() => {}} /> },
      ]}
      onMove={() => {}}
    />,
  );
  const inner = screen.getByRole("list", { name: "Tea" });
  expect(disabled(within(inner).getByRole("button", { name: "Move Green up" }))).toBe(true);
  expect(screen.getByRole("list", { name: "Groups" }).contains(inner)).toBe(true);
});
