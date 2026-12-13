// The Organize mode (ORC-474, docs/design/features-and-traits.md "The Organize mode" and "A move"): a drag of a row by
// its grip with the mouse moves it, the status line says the move, and the order stays after a reload, in play too.
import { join } from "node:path";
import { expect, type Page, test } from "@playwright/test";
import { openWithValues, storedValues } from "./play-helpers.ts";

const MONK = join(import.meta.dirname, "monk-20.strict.json");
const ORGANIZATION = "~:orc-alchemy.sheet/organization";

const features = (page: Page) => page.getByRole("group", { name: "Features & traits" });
const panel = (page: Page) => features(page).getByRole("tabpanel");
const monkList = (page: Page) => panel(page).getByRole("list", { name: "Monk", exact: true });
/** The names of the rows of the Monk list, without the options of Ki. */
const rowNames = (page: Page) => monkList(page).locator(":scope > li > .ui-move-row .ui-move-content > span:first-child").allTextContents();

test("a drag by the grip moves a row; the order saves at once and stays after a reload, in play too", async ({ page }) => {
  await openWithValues(page, MONK);
  await features(page).getByRole("tab", { name: "Monk", exact: true }).click();
  await features(page).getByRole("button", { name: "Organize" }).click();
  await expect(features(page).getByRole("status")).toHaveText("The tab Monk. Drag a row, or use the arrows.");
  const before = await rowNames(page);
  expect(before[0]).toBe("Ki");

  // Drag the third row by its grip to the top: above the middle of the first row.
  const rows = monkList(page).locator(":scope > li");
  const grip = rows.nth(2).locator(":scope > .ui-move-row .ui-move-grip");
  const from = await grip.boundingBox();
  const top = await rows.first().boundingBox();
  if (!from || !top) throw new Error("no layout");
  await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
  await page.mouse.down();
  await page.mouse.move(from.x + from.width / 2, top.y + 8, { steps: 8 });
  await expect(rows.first()).toHaveAttribute("data-drop", "before");
  await page.mouse.up();

  const after = [before[2], before[0], before[1], ...before.slice(3)];
  await expect.poll(() => rowNames(page)).toEqual(after);
  await expect(features(page).getByRole("status")).toHaveText(`${before[2]} moved: place 1 of ${before.length}.`);
  await expect.poll(async () => ((await storedValues(page))[ORGANIZATION] as Record<string, unknown> | undefined)?.["~:orders"]).toBeTruthy();

  // The sheet opens in play after a reload, with the saved order in the Monk tab.
  await page.reload();
  await expect(features(page).getByRole("button", { name: "Organize" })).toBeVisible();
  await expect(features(page).getByRole("status")).toHaveCount(0);
  const first = panel(page).getByText(before[2], { exact: true }).first();
  const ki = panel(page).getByRole("group", { name: "Ki", exact: true }).first();
  expect((await first.boundingBox())?.y).toBeLessThan((await ki.boundingBox())?.y ?? 0);
  await features(page).getByRole("button", { name: "Organize" }).click();
  expect(await rowNames(page)).toEqual(after);
});
