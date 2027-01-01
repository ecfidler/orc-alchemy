// The options of useTooltip. ReasonButton.test.tsx has the tests of what each tooltip does: mouse, focus, tap and Escape.
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import { Button } from "./Button.tsx";
import { type TooltipOptions, useTooltip } from "./Tooltip.tsx";

afterEach(cleanup);

const onClick = vi.fn();
function Price(options: Partial<TooltipOptions>) {
  const { trigger, tooltip } = useTooltip({ content: "Before the sale: 12", ...options });
  return (
    <>
      <Button {...trigger} onClick={onClick}>
        9
      </Button>
      {tooltip}
    </>
  );
}
const button = () => screen.getByRole("button", { name: "9" });
const shown = () => document.querySelector(".ui-tooltip")?.textContent;
const point = () => fireEvent.pointerEnter(button(), { pointerType: "mouse" });

test("with no content, the control has no description, and nothing shows", () => {
  render(<Price content={null} />);
  point();
  fireEvent.click(button());
  expect([button().getAttribute("aria-describedby"), shown()]).toEqual([null, undefined]);
});

test('with press "hide", the click belongs to the control: it hides the tooltip, and a tap does not show it', () => {
  render(<Price press="hide" />);
  fireEvent.click(button());
  expect(shown()).toBeUndefined();
  point();
  expect(shown()).toBe("Before the sale: 12");
  fireEvent.click(button());
  expect(shown()).toBeUndefined();
  expect(onClick).toHaveBeenCalledTimes(2);
});

test("a scroll hides the tooltip only with hidesOnScroll", () => {
  const { rerender } = render(<Price />);
  point();
  fireEvent.scroll(window);
  expect(shown()).toBe("Before the sale: 12");
  rerender(<Price hidesOnScroll />);
  fireEvent.scroll(window);
  expect(shown()).toBeUndefined();
});
