import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";

const flush = vi.hoisted(() => vi.fn<() => Promise<void>>(() => Promise.resolve()));
vi.mock("../state/character.ts", () => ({ flushAutosave: flush }));

const { SaveFailedNote } = await import("./SaveFailedNote.tsx");

afterEach(() => flush.mockClear());

test("Try again is busy while it saves, and a retry that fails changes the second sentence (ORC-487)", async () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  let fail: (error: Error) => void = () => {};
  flush.mockReturnValue(new Promise((_, reject) => (fail = reject)));
  render(<SaveFailedNote />);
  expect(screen.getByRole("alert").textContent).toContain("Recent changes may not be kept.");
  const button = screen.getByRole("button", { name: "Try again" });
  fireEvent.click(button);
  expect(button.getAttribute("aria-busy")).toBe("true");
  await act(async () => fail(new Error("quota")));
  expect(button.getAttribute("aria-busy")).toBeNull();
  expect(screen.getByRole("alert").textContent).toContain("Still not saved. Your changes stay on this screen while it is open.");
});
