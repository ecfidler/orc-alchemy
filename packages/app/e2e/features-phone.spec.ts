// The box "Features & traits" on a phone (ORC-481, docs/design/features-and-traits.md "On a phone"): at 390px the page
// scrolls, the tab row of the box sticks below the flag tabs, a heading sticks below the two rows, the footer controls
// are a row below the tab row, a cost button is in the heading of its option (ORC-672), and the dialogs fill the screen.
import { join } from "node:path";
import { expect, type Locator, type Page, test } from "@playwright/test";
import { openWithValues } from "./play-helpers.ts";

const MONK = join(import.meta.dirname, "monk-20.strict.json");
const FOUR_CLASSES = join(import.meta.dirname, "cleric-6-paladin-3-rogue-1-wizard-1.strict.json");

const features = (page: Page) => page.getByRole("group", { name: "Features & traits" });
const tabRow = (page: Page) => features(page).getByRole("tablist", { name: "Features & traits" });
const boxTab = (page: Page, name: string) => tabRow(page).getByRole("tab", { name, exact: true });
const panel = (page: Page) => features(page).getByRole("tabpanel");
const flagTabs = (page: Page) => page.getByRole("tablist", { name: "Sheet sections" });

const box = async (locator: Locator) => {
  const found = await locator.boundingBox();
  if (!found) throw new Error("no layout");
  return found;
};
const noSideScroll = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth);

/** Opens the sheet at 390x844, then the Features flag tab. */
async function openPhone(page: Page, file: string) {
  await page.setViewportSize({ width: 390, height: 844 });
  await openWithValues(page, file);
  await flagTabs(page).getByRole("tab", { name: "Features", exact: true }).click();
  await expect(features(page)).toBeVisible();
}

test("the tab row sticks below the flag tabs, a heading below the two rows; the footer row is below the tab row", async ({ page }) => {
  await openPhone(page, MONK);
  await boxTab(page, "Monk").click();
  // The footer controls are a row between the tab row and the list, and the box has no maximum height.
  const organize = features(page).getByRole("button", { name: "Organize", exact: true });
  const row = await box(tabRow(page));
  const footer = await box(organize);
  expect(footer.y).toBeGreaterThanOrEqual(row.y + row.height);
  expect(footer.y + footer.height).toBeLessThanOrEqual((await box(panel(page))).y);
  expect(await panel(page).evaluate((element) => element.scrollHeight - element.clientHeight)).toBe(0);
  expect(await noSideScroll(page)).toBeLessThanOrEqual(390);

  // Scroll the page to the middle of the options of Ki.
  const ki = panel(page)
    .locator(".ui-resource-group")
    .filter({ has: page.getByRole("group", { name: "Ki", exact: true }) });
  const group = await box(ki);
  await page.evaluate((y) => window.scrollBy(0, y), group.y + group.height / 2 - 400);
  const flags = await box(flagTabs(page));
  await expect.poll(async () => Math.round((await box(tabRow(page))).y - (flags.y + flags.height))).toBe(0);
  const stuckRow = await box(tabRow(page));
  const head = await box(ki.locator(".ui-resource-group-head"));
  expect(Math.abs(head.y - (stuckRow.y + stuckRow.height))).toBeLessThanOrEqual(1);
  // The footer row scrolls with the page: it is above the window now.
  expect((await box(organize)).y).toBeLessThan(0);
});

/** The y of the baseline of the text in an element: the bottom of an empty inline block that is at its end for a moment. */
const baseline = (locator: Locator) =>
  locator.evaluate((element) => {
    const probe = document.createElement("span");
    probe.style.cssText = "display: inline-block; width: 0; height: 0";
    element.append(probe);
    const { bottom } = probe.getBoundingClientRect();
    probe.remove();
    return bottom;
  });

test("a cost button is in the heading of its option, at the right, and the text below uses the full width", async ({ page }) => {
  await openPhone(page, MONK);
  await boxTab(page, "Monk").click();
  const option = panel(page).locator(".ui-resource-option").filter({ hasText: "Flurry of Blows" }).first();
  const name = option.locator(".ui-resource-option-name");
  const button = option.getByRole("button", { name: /^Flurry of Blows: spend/ });
  const [whole, text, cost] = [await box(option), await box(option.locator(".ui-closes-text")), await box(button)];
  expect(Math.round(whole.x + whole.width - (cost.x + cost.width))).toBe(0);
  expect(cost.y + cost.height).toBeLessThanOrEqual(text.y + 1);
  expect(Math.round(text.width)).toBe(Math.round(whole.width));
  expect(Math.abs((await baseline(button)) - (await baseline(name)))).toBeLessThanOrEqual(1);
});

test("a type mark is in line with its name, and beside the first line of a name that wraps", async ({ page }) => {
  await openPhone(page, MONK);
  await boxTab(page, "Monk").click();
  // An option of a group, a use bubble and a plain entry, on a phone and on a desktop.
  const line = (name: string) => panel(page).locator(".ui-name-line").filter({ hasText: name }).first();
  const expectInLine = async (name: string) => {
    const square = await box(line(name).locator(".ui-letter-mark"));
    // The middle of the square is at the middle of the capitals of the name, 4 to 5px above their baseline.
    const above = (await baseline(line(name).getByRole("button"))) - (square.y + square.height / 2);
    expect(above, name).toBeGreaterThan(3);
    expect(above, name).toBeLessThan(6);
  };
  const names = ["Flurry of Blows", "Wholeness of Body", "Martial Arts"];
  for (const name of names) await expectInLine(name);
  // "Empty Body: Astral Projection" has two lines beside its cost button at this width.
  const long = line("Empty Body: Astral Projection");
  const name = await box(long.locator(".ui-resource-option-name"));
  const mark = await box(long.locator(".ui-letter-mark"));
  expect(name.height).toBeGreaterThan(30);
  expect(mark.y + mark.height).toBeLessThan(name.y + name.height / 2 + 4);
  expect(mark.x).toBeGreaterThanOrEqual(name.x + name.width);

  await page.setViewportSize({ width: 1440, height: 900 });
  await boxTab(page, "Monk").click();
  for (const name of names) await expectInLine(name);
});

test("the More menu opens and picks a tab; nothing scrolls to the side", async ({ page }) => {
  await openPhone(page, FOUR_CLASSES);
  const more = tabRow(page).getByRole("tab", { name: "More tabs" });
  await more.click();
  const menu = page.getByRole("menu", { name: "More tabs" });
  const last = menu.getByRole("menuitemradio").last();
  const name = (await last.textContent()) ?? "";
  await last.click();
  await expect(boxTab(page, name)).toHaveAttribute("aria-selected", "true");
  await expect(features(page).getByRole("tabpanel", { name, exact: true })).toBeVisible();
  expect(await noSideScroll(page)).toBeLessThanOrEqual(390);
});

test("in the Organize mode the arrows move a row, and the three dialogs fill the screen", async ({ page }) => {
  await openPhone(page, MONK);
  await boxTab(page, "Monk").click();
  await features(page).getByRole("button", { name: "Organize", exact: true }).click();
  const list = panel(page).getByRole("list", { name: "Monk", exact: true });
  const names = () => list.locator(":scope > li > .ui-move-row .ui-move-content > span:first-child").allTextContents();
  const before = await names();
  await list.getByRole("button", { name: `Move ${before[0]} down`, exact: true }).click();
  await expect.poll(names).toEqual([before[1], before[0], ...before.slice(2)]);
  await expect(features(page).getByRole("status")).toHaveText(`${before[0]} moved down: place 2 of ${before.length}.`);
  expect(await noSideScroll(page)).toBeLessThanOrEqual(390);
  // A touch drag of the grip of the first row to just below the middle of the second item (its row and the rows below
  // it) puts the order back.
  const items = list.locator(":scope > li");
  // The second item is tall: the page scrolls the list up, so the drag stays in the window and far from its edges.
  await items.first().evaluate((item) => window.scrollBy(0, item.getBoundingClientRect().top - 250));
  const start = await box(items.first().locator(".ui-move-grip"));
  const second = await box(items.nth(1));
  expect(second.y + second.height / 2 + 4).toBeLessThan(844 - 40);
  // A real touch through the DevTools protocol: Chromium makes the pointer events, with pointerType "touch".
  const x = start.x + start.width / 2;
  const points = [start.y + start.height / 2, start.y + start.height / 2 + 12, second.y + second.height / 2 + 4];
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Emulation.setTouchEmulationEnabled", { enabled: true, maxTouchPoints: 1 });
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y: points[0] }] });
  for (const y of points.slice(1)) await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x, y }] });
  await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  await expect.poll(names).toEqual(before);

  const fillsScreen = async (dialog: Locator) => {
    const { x, y, width, height } = await box(dialog);
    expect([x, y, width, height].map(Math.round)).toEqual([0, 0, 390, 844]);
  };
  // The name dialog: New tab.
  await features(page).getByRole("button", { name: "New tab" }).click();
  const newTab = page.getByRole("dialog", { name: "New tab" });
  await fillsScreen(newTab);
  await newTab.getByRole("textbox", { name: "The name of the new tab" }).fill("Combat");
  await newTab.getByRole("button", { name: "Add the tab" }).click();
  // Add entries of the user tab.
  await features(page).getByRole("button", { name: "Add entries" }).click();
  const add = page.getByRole("dialog", { name: "Add entries to Combat" });
  await fillsScreen(add);
  await page.keyboard.press("Escape");
  await expect(add).toHaveCount(0);
  // Edit tabs.
  await features(page).getByRole("button", { name: "Edit tabs" }).click();
  const edit = page.getByRole("dialog", { name: "Edit tabs" });
  await fillsScreen(edit);
  // The dialog holds the focus ("Keyboard and screen reader").
  const inDialog = () => edit.evaluate((dialog) => dialog.contains(document.activeElement));
  for (let i = 0; i < 12; i++) {
    await page.keyboard.press("Tab");
    await expect.poll(inDialog).toBe(true);
  }
});
