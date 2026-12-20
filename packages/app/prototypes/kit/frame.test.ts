import { afterEach, describe, expect, it, vi } from "vitest";
import { framePayload, reportFrameState } from "./frame.tsx";
import { ProtoStore } from "./store.ts";

afterEach(() => {
  window.name = "";
  vi.restoreAllMocks();
});

describe("the frame of the Phone view", () => {
  it("reads its payload from the frame name, and only a kit payload", () => {
    window.name = 'proto-frame:{"variant":"dialog","theme":"dark","state":{"open":true}}';
    expect(framePayload()).toEqual({ variant: "dialog", theme: "dark", state: { open: true } });
    window.name = "proto-frame:{broken";
    expect(framePayload()).toBeNull();
    window.name = "some other name";
    expect(framePayload()).toBeNull();
  });

  it("sends each change of its variant to the page", () => {
    const post = vi.spyOn(window.parent, "postMessage").mockImplementation(() => {});
    const store = new ProtoStore();
    const stop = reportFrameState(store, "dialog");
    store.set("dialog", "open", true);
    expect(post).toHaveBeenCalledWith({ type: "proto-frame-state", variant: "dialog", state: { open: true } }, "*");
    stop();
    store.set("dialog", "open", false);
    expect(post).toHaveBeenCalledTimes(1);
  });
});
