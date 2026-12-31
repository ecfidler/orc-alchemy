import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import { AlertNote, AlertNotes } from "./AlertNote.tsx";
import { FlagTab, FlagTabs, Shell, ShellMargin } from "./Shell.tsx";

afterEach(cleanup);

test("the shell puts the logo and the nav in the rail, and the children in main", () => {
  render(
    <Shell
      width="standard"
      logo={<a href="/">Logo</a>}
      nav={
        <FlagTabs label="Main">
          <FlagTab color="yellow" current render={<a href="/one" />}>
            One
          </FlagTab>
          <FlagTab color="blue" current={false} render={<a href="/two" />}>
            Two
          </FlagTab>
        </FlagTabs>
      }
    >
      <h1>Page</h1>
    </Shell>,
  );
  const rail = screen.getByRole("complementary");
  expect(within(rail).getByRole("link", { name: "Logo" })).toBeTruthy();
  const nav = within(rail).getByRole("navigation", { name: "Main" });
  const [one, two] = within(nav).getAllByRole("link");
  expect([one.textContent, one.getAttribute("href"), one.getAttribute("aria-current"), one.dataset.flag]).toEqual(["One", "/one", "page", "yellow"]);
  expect([two.textContent, two.getAttribute("aria-current"), two.dataset.flag]).toEqual(["Two", null, "blue"]);
  const heading = within(screen.getByRole("main")).getByRole("heading", { name: "Page" });
  // The page block carries the width that the page names (ORC-428).
  expect(heading.parentElement?.dataset.width).toBe("standard");
});

test("the first control of the shell goes to the page, past the rail (ORC-489)", () => {
  render(
    <Shell width="standard" logo={<a href="/">Logo</a>} nav={null}>
      <h1>Page</h1>
    </Shell>,
  );
  const skip = screen.getByRole("button", { name: "Skip to the page" });
  expect(document.querySelector("button, a")).toBe(skip);
  fireEvent.click(skip);
  expect(document.activeElement).toBe(screen.getByRole("main"));
});

test("the page column has dots only when the shell gets them (ORC-644)", () => {
  const { rerender } = render(<Shell width="standard" logo={null} nav={null} children={null} />);
  expect(screen.getByRole("main").dataset.dots).toBeUndefined();
  rerender(<Shell width="standard" logo={null} nav={null} dots children={null} />);
  expect(screen.getByRole("main").dataset.dots).toBe("");
});

test("a flag tab with a short label holds the two labels, for the wide and the narrow page (ORC-413)", () => {
  render(
    <FlagTab color="green" current={false} short="Content" render={<a href="/content" />}>
      My Content
    </FlagTab>,
  );
  // The CSS shows one label at each width, and no aria-label hides the label that shows from the name.
  const link = screen.getByRole("link");
  expect(link.getAttribute("aria-label")).toBeNull();
  expect([...link.children].map((part) => [part.className, part.textContent])).toEqual([
    ["ui-flag-tab-full", "My Content"],
    ["ui-flag-tab-short", "Content"],
  ]);
});

test("act and failed notes are alerts; an info note is a status with a dismiss button", () => {
  const dismiss = vi.fn();
  render(
    <AlertNotes>
      <AlertNote tone="act">
        Do this. <button type="button">Do it</button>
      </AlertNote>
      <AlertNote tone="failed">It failed.</AlertNote>
      <AlertNote tone="info" onDismiss={dismiss}>
        For your information.
      </AlertNote>
    </AlertNotes>,
  );
  const [act, failed] = screen.getAllByRole("alert");
  expect(act.textContent).toBe("Action neededDo this. Do it");
  expect(within(act).getByRole("button", { name: "Do it" })).toBeTruthy();
  expect(failed.textContent).toBe("FailedIt failed.");
  expect(within(failed).queryByRole("button")).toBeNull();

  const info = screen.getByRole("status");
  fireEvent.click(within(info).getByRole("button", { name: "Dismiss" }));
  expect(dismiss).toHaveBeenCalledOnce();
});

test("ShellMargin puts a part of the page in the rail, and outside a shell it shows nothing", () => {
  const part = (
    <ShellMargin>
      <p>In the margin</p>
    </ShellMargin>
  );
  const { container, unmount } = render(
    <Shell width="full" logo={null} nav={null}>
      {part}
    </Shell>,
  );
  expect(within(screen.getByRole("complementary")).getByText("In the margin")).toBeTruthy();
  expect(container.querySelector("main")!.textContent).toBe("");
  unmount();
  render(part);
  expect(screen.queryByText("In the margin")).toBeNull();
});
