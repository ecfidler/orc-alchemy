import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import { Button } from "./Button.tsx";
import { Dialog } from "./Dialog.tsx";
import { ReasonButton } from "./ReasonButton.tsx";

afterEach(cleanup);

const REASON = "You cannot add a basket: the shelf is full.";
const button = () => screen.getByRole<HTMLButtonElement>("button", { name: "Add" });
const tooltip = () => document.querySelector(".ui-tooltip");

test("with a reason, the button is disabled, takes the focus, and has the reason as its description while no tooltip shows", () => {
  const onClick = vi.fn();
  render(
    <ReasonButton reason={REASON} onClick={onClick}>
      Add
    </ReasonButton>,
  );
  expect(tooltip()).toBeNull();
  expect(button().getAttribute("aria-disabled")).toBe("true");
  expect(button().disabled).toBe(false);
  expect(screen.getByRole("button", { name: "Add", description: REASON })).toBe(button());
  fireEvent.click(button());
  expect(onClick).not.toHaveBeenCalled();
});

test("when a mouse is on the button or on the tooltip, then the tooltip shows, out of the accessibility tree; when it leaves, it hides", () => {
  render(<ReasonButton reason={REASON}>Add</ReasonButton>);
  fireEvent.pointerEnter(button(), { pointerType: "mouse" });
  expect(tooltip()?.textContent).toBe(REASON);
  expect(tooltip()?.getAttribute("aria-hidden")).toBe("true");
  // From the button straight to the tooltip: a browser sends one pointerout for the two.
  fireEvent.pointerOut(button(), { pointerType: "mouse", relatedTarget: tooltip() });
  expect(tooltip()).not.toBeNull();
  fireEvent.pointerLeave(tooltip()!.parentElement!, { pointerType: "mouse" });
  expect(tooltip()).toBeNull();
});

test("when the button gets the keyboard focus, then the tooltip shows, also after the mouse left; Escape hides it, and so does a blur", () => {
  render(<ReasonButton reason={REASON}>Add</ReasonButton>);
  // jsdom does not know the keyboard focus. The e2e test of the app has the real one.
  const element = button();
  vi.spyOn(element, "matches").mockImplementation((selector) => selector === ":focus-visible");
  act(() => element.focus());
  expect(tooltip()?.textContent).toBe(REASON);
  fireEvent.pointerEnter(element, { pointerType: "mouse" });
  fireEvent.pointerLeave(element, { pointerType: "mouse" });
  expect(tooltip()).not.toBeNull();
  fireEvent.keyDown(element, { key: "Escape" });
  expect(tooltip()).toBeNull();
  expect(document.activeElement).toBe(element);
  act(() => element.blur());
  act(() => element.focus());
  expect(tooltip()).not.toBeNull();
  act(() => element.blur());
  expect(tooltip()).toBeNull();
});

test("when the user taps, then the tooltip shows; a tap on the button keeps it, and a tap elsewhere hides it", () => {
  render(<ReasonButton reason={REASON}>Add</ReasonButton>);
  const tap = (element: Element) => {
    fireEvent.pointerEnter(element, { pointerType: "touch" });
    fireEvent.pointerDown(element, { pointerType: "touch" });
    fireEvent.pointerLeave(element, { pointerType: "touch" });
    fireEvent.click(element);
  };
  tap(button());
  expect(tooltip()?.textContent).toBe(REASON);
  tap(button());
  expect(tooltip()).not.toBeNull();
  tap(document.body);
  expect(tooltip()).toBeNull();
  // The press on the tooltip leaves it there until the click, so the click does not go to the control under it.
  tap(button());
  fireEvent.pointerDown(tooltip()!, { pointerType: "touch" });
  expect(tooltip()).not.toBeNull();
  fireEvent.click(tooltip()!);
  expect(tooltip()).toBeNull();
});

test("given a tap, or a click that a screen reader sends, when the focus leaves the button, then the tooltip hides", () => {
  render(<ReasonButton reason={REASON}>Add</ReasonButton>);
  act(() => button().focus());
  fireEvent.click(button());
  expect(tooltip()).not.toBeNull();
  act(() => button().blur());
  expect(tooltip()).toBeNull();
});

test("given a dialog around the button, when the user presses Escape, then the first Escape hides the tooltip and the second closes the dialog", () => {
  const onOpenChange = vi.fn();
  render(
    <Dialog open onOpenChange={onOpenChange} title="Baskets" footer={false}>
      <ReasonButton reason={REASON}>Add</ReasonButton>
    </Dialog>,
  );
  fireEvent.click(button());
  expect(tooltip()).not.toBeNull();
  fireEvent.keyDown(button(), { key: "Escape" });
  expect(tooltip()).toBeNull();
  expect(onOpenChange).not.toHaveBeenCalled();
  fireEvent.keyDown(button(), { key: "Escape" });
  expect(onOpenChange).toHaveBeenCalled();
});

test("with no reason it is a plain button; when the reason comes, it is the same element and keeps the focus", () => {
  const onClick = vi.fn();
  const { container: plainButton } = render(<Button>Add</Button>);
  const plain = plainButton.innerHTML;
  cleanup();
  const { rerender, container } = render(
    <ReasonButton reason={null} onClick={onClick}>
      Add
    </ReasonButton>,
  );
  const element = button();
  expect(container.innerHTML).toBe(plain);
  act(() => element.focus());
  fireEvent.pointerEnter(element, { pointerType: "mouse" });
  fireEvent.click(element);
  expect(onClick).toHaveBeenCalledOnce();
  expect(tooltip()).toBeNull();
  rerender(<ReasonButton reason={REASON}>Add</ReasonButton>);
  expect(button()).toBe(element);
  expect(document.activeElement).toBe(element);
});
