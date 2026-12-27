// The Organize mode (ORC-474, docs/design/features-and-traits.md "The Organize mode" and "A move"): a drag of a row by
// its grip with the mouse moves it, the status line says the move, and the order stays after a reload, in play too.
import { join } from "node:path";
import { expect, type Page, test } from "@playwright/test";
import { openWithValues, storedValues } from "./play-helpers.ts";

const MONK = join(import.meta.dirname, "monk-20.strict.json");
const storedOrganization = async (page: Page) =>
  ((await storedValues(page)).other as Record<string, Record<string, unknown>> | undefined)?.["orc-alchemy.sheet/organization"];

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
  await expect.poll(async () => (await storedOrganization(page))?.orders).toBeTruthy();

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

// ORC-475 ("A user tab" and "Reset"): a user tab holds a copy, keeps it after a reload, and Reset gives the layout of the app.
test("a new user tab gets a copy of an entry; it stays after a reload; Reset removes the organization", async ({ page }) => {
  await openWithValues(page, MONK);
  await features(page).getByRole("button", { name: "Organize" }).click();
  await features(page).getByRole("button", { name: "New tab" }).click();
  const newTab = page.getByRole("dialog", { name: "New tab" });
  await newTab.getByRole("textbox", { name: "The name of the new tab" }).fill("Combat");
  await newTab.getByRole("button", { name: "Add the tab" }).click();
  await expect(features(page).getByRole("tab", { name: "Combat", selected: true })).toBeVisible();
  await expect(features(page).getByRole("status")).toHaveText("The tab Combat is new. It has no entries.");

  await features(page).getByRole("button", { name: "Add entries" }).click();
  const add = page.getByRole("dialog", { name: "Add entries to Combat" });
  await add
    .getByRole("group", { name: "Monk" })
    .getByRole("checkbox", { name: /^Ki with its/ })
    .click();
  await expect(add.getByRole("status")).toHaveText("1 entry in this tab");
  await add.getByRole("button", { name: "Done" }).click();
  await expect(panel(page).getByRole("list", { name: "Combat" }).getByText("Ki", { exact: true })).toBeVisible();
  // The copy stays in its app tab.
  await features(page).getByRole("tab", { name: "Monk", exact: true }).click();
  await expect(monkList(page).getByText("Ki", { exact: true }).first()).toBeVisible();

  // After a reload the user tab is in the row, and in play it shows its entry in full.
  await page.reload();
  await features(page).getByRole("tab", { name: "Combat" }).click();
  await expect(panel(page).getByRole("group", { name: "Ki", exact: true })).toBeVisible();

  await features(page).getByRole("button", { name: "Organize" }).click();
  await features(page).getByRole("button", { name: "Reset tabs" }).click();
  const reset = page.getByRole("alertdialog", { name: "Reset Features & traits?" });
  await expect(reset.getByRole("listitem")).toHaveText(["Your tab: Combat."]);
  await reset.getByRole("button", { name: "Reset" }).click();
  await expect(features(page).getByRole("tab", { name: "All", selected: true })).toBeVisible();
  await expect(features(page).getByRole("tab", { name: "Combat" })).toHaveCount(0);
  await expect(features(page).getByRole("status")).toHaveText("Features & traits has the layout of the app again.");
  await expect.poll(() => storedOrganization(page)).toBeUndefined();
});
