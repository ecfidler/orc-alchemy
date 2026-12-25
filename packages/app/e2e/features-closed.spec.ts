// The closed entries and the box that scrolls (ORC-473, docs/design/features-and-traits.md "Closed entries" and "The
// box"): a closed entry stays closed after a reload in each tab, Close all and Open all, the height of the box with the
// tab row and the footer in view, the stuck heading of a resource, and the builder preview, which saves nothing.
import { join } from "node:path";
import { expect, type Page, test } from "@playwright/test";
import { openWithValues, storedRecord, storedValues } from "./play-helpers.ts";

const file = (name: string) => join(import.meta.dirname, `${name}.strict.json`);
const MONK = file("monk-20");
const CLOSED = "orc-alchemy.sheet/closed";

const features = (page: Page) => page.getByRole("group", { name: "Features & traits" });
const tabRow = (page: Page) => features(page).getByRole("tablist", { name: "Features & traits" });
const boxTab = (page: Page, name: string) => tabRow(page).getByRole("tab", { name, exact: true });
const panel = (page: Page) => features(page).getByRole("tabpanel");
const chevron = (page: Page, name: string, state: "open" | "closed") => panel(page).getByRole("button", { name: `${name}, ${state}`, exact: true });
/** The state of each chevron of the panel. */
const states = (page: Page) =>
  panel(page)
    .getByRole("button", { name: /, (open|closed)$/ })
    .evaluateAll((buttons) => buttons.map((button) => button.getAttribute("aria-label")?.replace(/^.*, /, "")));
const closedIds = async (page: Page) => ((await storedValues(page)).other as Record<string, unknown> | undefined)?.[CLOSED];
const rect = (page: Page, selector: string) =>
  features(page)
    .locator(selector)
    .first()
    .evaluate((element) => {
      const { top, bottom, height } = element.getBoundingClientRect();
      return { top, bottom, height };
    });

test("a closed entry stays closed after a reload, in the All tab and in its class tab", async ({ page }) => {
  await openWithValues(page, MONK);
  const text = panel(page).getByText("you can spend 1 ki point to make two unarmed strikes", { exact: false });
  await expect(text.first()).toBeVisible();
  await chevron(page, "Flurry of Blows", "open").click();
  await expect(chevron(page, "Flurry of Blows", "closed")).toBeVisible();
  await expect(text).toHaveCount(0);
  // A closed entry keeps its cost button.
  await expect(panel(page).getByRole("button", { name: /^Flurry of Blows: spend/ })).toBeVisible();
  await expect.poll(() => closedIds(page)).toEqual(["class/monk/flurry-of-blows"]);

  await page.reload();
  await expect(chevron(page, "Flurry of Blows", "closed")).toBeVisible();
  await boxTab(page, "Monk").click();
  await expect(chevron(page, "Flurry of Blows", "closed")).toBeVisible();
  await expect(text).toHaveCount(0);
  // A click on the name opens it in each tab, and the last open entry removes the key.
  await panel(page).getByText("Flurry of Blows", { exact: true }).click();
  await expect(chevron(page, "Flurry of Blows", "open")).toBeVisible();
  await expect.poll(() => closedIds(page)).toBeUndefined();
  await boxTab(page, "All").click();
  await expect(chevron(page, "Flurry of Blows", "open")).toBeVisible();
});

test("Close all closes each entry, group and option; a click on a group heading shows one line for each option", async ({ page }) => {
  await openWithValues(page, MONK);
  await boxTab(page, "Monk").click();
  await features(page).getByRole("button", { name: "Close all" }).click();
  expect(new Set(await states(page))).toEqual(new Set(["closed"]));
  await expect(panel(page).getByText("Flurry of Blows", { exact: true })).toHaveCount(0);
  await chevron(page, "Ki", "closed").click();
  // The options show, each on one line: the name, the type mark and the cost button, and no text.
  const flurry = panel(page)
    .locator(".ui-resource-option")
    .filter({ has: page.getByRole("button", { name: "Flurry of Blows, closed", exact: true }) });
  await expect(flurry).toBeVisible();
  await expect(flurry.getByRole("button", { name: /^Flurry of Blows: spend/ })).toBeVisible();
  expect((await flurry.boundingBox())?.height).toBeLessThan(40);
  await expect.poll(async () => ((await closedIds(page)) as string[] | undefined)?.includes("class/monk/flurry-of-blows")).toBe(true);
  // In the All tab each entry is closed too; Ki, which the click opened, is open in each tab.
  await boxTab(page, "All").click();
  await expect(chevron(page, "Ki", "open")).toBeVisible();
  expect((await states(page)).filter((state) => state === "open")).toHaveLength(1);

  await features(page).getByRole("button", { name: "Open all" }).click();
  expect(new Set(await states(page))).toEqual(new Set(["open"]));
  await expect.poll(() => closedIds(page)).toBeUndefined();
});

test("the box is never higher than the window; the tab row and the footer stay in view while the list scrolls", async ({ page }) => {
  await openWithValues(page, MONK);
  await boxTab(page, "Monk").click();
  await features(page).evaluate((box) => box.scrollIntoView({ block: "start" }));
  const height = page.viewportSize()?.height ?? 0;
  const box = await features(page).boundingBox();
  expect(box?.height).toBeLessThanOrEqual(height);
  expect(box?.height).toBeGreaterThan(height - 10);
  const before = { row: await rect(page, '[role="tablist"]'), foot: await rect(page, ".ui-framed-box-foot") };
  expect(before.row.top).toBeGreaterThanOrEqual(0);
  expect(before.foot.bottom).toBeLessThanOrEqual(height);

  await panel(page).evaluate((list) => list.scrollBy(0, 600));
  await expect.poll(() => panel(page).evaluate((list) => list.scrollTop)).toBeGreaterThan(0);
  expect({ row: await rect(page, '[role="tablist"]'), foot: await rect(page, ".ui-framed-box-foot") }).toEqual(before);
  // A change of the tab puts the list at its start.
  await boxTab(page, "All").click();
  expect(await panel(page).evaluate((list) => list.scrollTop)).toBe(0);

  // In a window lower than 400px, the box keeps 400px.
  await page.setViewportSize({ width: 1280, height: 300 });
  await expect.poll(async () => (await features(page).boundingBox())?.height).toBe(400);
});

test("the Ki resource of the Monk tab sticks at the top of the list while its options move below it", async ({ page }) => {
  await openWithValues(page, MONK);
  await boxTab(page, "Monk").click();
  const head = panel(page)
    .locator(".ui-resource-group-head")
    .filter({ has: page.getByRole("group", { name: "Ki", exact: true }) });
  // The list scrolls 200px past the top of the Ki group: the head stays at the top of the list.
  const handle = await head.elementHandle();
  const top = () => panel(page).evaluate((list, element) => (element as HTMLElement).getBoundingClientRect().top - list.getBoundingClientRect().top, handle);
  await panel(page).evaluate((list, offset) => list.scrollBy(0, offset + 200), await top());
  expect(await panel(page).evaluate((list) => list.scrollTop)).toBeGreaterThanOrEqual(200);
  expect(Math.abs(await top())).toBeLessThan(1);
  // An option of Ki is below the head.
  const group = panel(page)
    .locator(".ui-resource-group")
    .filter({ has: page.getByRole("group", { name: "Ki", exact: true }) });
  const last = await group.locator(".ui-resource-option").last().boundingBox();
  const headBox = await head.boundingBox();
  expect(last?.y).toBeGreaterThanOrEqual((headBox?.y ?? 0) + (headBox?.height ?? 0) - 1);
  await expect(head).toBeVisible();
});

test("the builder preview saves no closed entry and has no footer", async ({ page }) => {
  await openWithValues(page, MONK);
  const record = await storedRecord(page);
  await page.getByRole("link", { name: "Edit" }).click();
  await page.getByRole("button", { name: "Open the full sheet" }).click();
  const dialog = page.getByRole("dialog", { name: "Sheet" });
  const box = dialog.getByRole("group", { name: "Features & traits" });
  await box.getByRole("button", { name: "Flurry of Blows, open", exact: true }).click();
  await expect(box.getByRole("button", { name: "Flurry of Blows, closed", exact: true })).toBeVisible();
  await expect(box.getByRole("button", { name: "Close all" })).toHaveCount(0);
  await page.waitForTimeout(800);
  expect(await storedRecord(page)).toEqual(record);
});
