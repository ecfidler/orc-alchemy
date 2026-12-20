import { afterEach, describe, expect, it, vi } from "vitest";
import { boot, keep, lockTheme } from "./host.ts";

type Win = { claude?: unknown };

afterEach(() => {
  delete (window as Win).claude;
  localStorage.clear();
  delete document.documentElement.dataset.theme;
});

describe("boot and keep", () => {
  it("gives back what keep saved in the browser storage, without the theme", () => {
    keep("sample", () => ({ states: { today: { items: ["Rope"] } }, view: "phone" }));
    const start = vi.fn();
    boot("sample", start);
    expect(start).toHaveBeenCalledWith({ states: { today: { items: ["Rope"] } }, view: "phone" });
  });

  it("prefers the state of the last Artifact version and marks it", () => {
    localStorage.setItem("prototype:sample", JSON.stringify({ states: { today: { items: [] } } }));
    let snapshot: (() => unknown) | undefined;
    (window as Win).claude = {
      hot: {
        ready: (go: (data: unknown) => void) => go({ states: { today: { items: ["Torch"] } }, view: "desktop" }),
        snapshot: (take: () => unknown) => (snapshot = take),
      },
    };
    const start = vi.fn();
    boot("sample", start);
    expect(start).toHaveBeenCalledWith({ states: { today: { items: ["Torch"] } }, view: "desktop", fromHot: true });
    keep("sample", () => ({ states: { today: {} }, view: "desktop", fromHot: true }));
    expect(snapshot?.()).toEqual({ states: { today: {} }, view: "desktop" });
  });

  it("falls back to the browser storage when the last version left no state", () => {
    localStorage.setItem("prototype:sample", JSON.stringify({ states: { today: { items: ["Rope"] } } }));
    (window as Win).claude = { hot: { ready: (go: (data: unknown) => void) => go({}) } };
    const start = vi.fn();
    boot("sample", start);
    expect(start).toHaveBeenCalledWith({ states: { today: { items: ["Rope"] } } });
  });

  it("starts empty when the storage holds something that is not saved state", () => {
    localStorage.setItem("prototype:sample", "[1, 2]");
    const start = vi.fn();
    boot("sample", start);
    expect(start).toHaveBeenCalledWith({});
  });
});

describe("lockTheme", () => {
  it("puts its theme back when something else changes data-theme", async () => {
    const lock = lockTheme("light");
    expect(document.documentElement.dataset.theme).toBe("light");
    document.documentElement.dataset.theme = "dark";
    await Promise.resolve();
    expect(document.documentElement.dataset.theme).toBe("light");
    lock.set("dark");
    expect(document.documentElement.dataset.theme).toBe("dark");
    lock.stop();
  });
});
