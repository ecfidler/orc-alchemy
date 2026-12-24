import type { MouseEvent } from "react";
import { expect, test } from "vitest";
import { opensElsewhere } from "./link-click.ts";

test("a click with a modifier key is for the browser, and a plain click is for the app", () => {
  const click = (init: MouseEventInit) => opensElsewhere(new window.MouseEvent("click", init) as unknown as MouseEvent);
  expect(click({})).toBe(false);
  for (const key of ["metaKey", "ctrlKey", "shiftKey", "altKey"]) expect(click({ [key]: true }), key).toBe(true);
});
