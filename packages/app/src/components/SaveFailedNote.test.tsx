import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";

const flush = vi.hoisted(() => vi.fn<() => Promise<void>>(() => Promise.resolve()));
vi.mock("../state/character.ts", () => ({ flushAutosave: flush }));

const { SaveFailedNote } = await import("./SaveFailedNote.tsx");

afterEach(() => {
  cleanup();
  flush.mockClear();
});

test("Try again is busy while it saves, and a retry that fails changes the second sentence (ORC-487)", async () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  let fail: (error: Error) => void = () => {};
  flush.mockReturnValue(new Promise((_, reject) => (fail = reject)));
  render(<SaveFailedNote />);
  expect(screen.getByRole("alert").textContent).toContain("Recent changes may not be kept.");
  const button = screen.getByRole("button", { name: "Try again" });
  fireEvent.click(button);
  expect(button.getAttribute("aria-busy")).toBe("true");
  // A second click while it saves starts no second save.
  fireEvent.click(button);
  expect(flush).toHaveBeenCalledTimes(1);
  await act(async () => fail(new Error("quota")));
  expect(button.getAttribute("aria-busy")).toBeNull();
  expect(screen.getByRole("alert").textContent).toContain("Still not saved. Your changes stay on this screen while it is open.");
});

test("each later failure puts the sentence in again, so the alert speaks each time (ORC-487)", async () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  flush.mockImplementation(() => Promise.reject(new Error("quota")));
  render(<SaveFailedNote />);
  const button = screen.getByRole("button", { name: "Try again" });
  await act(async () => fireEvent.click(button));
  const first = screen.getByText(/^Still not saved\./);
  await act(async () => fireEvent.click(button));
  const second = screen.getByText(/^Still not saved\./);
  expect(second).not.toBe(first);
  expect(flush).toHaveBeenCalledTimes(2);
});
