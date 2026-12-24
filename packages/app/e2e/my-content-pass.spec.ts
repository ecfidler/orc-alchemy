// The design pass of My Content, the page of a pack and the Review uses page (ORC-491, docs/design/compendium.md "My
// Content" and docs/design/homebrew-forms.md "Review uses page"): the facts that need a layout. The controls of a row
// keep their places when the Type filter changes the rows, the controls take a finger at 390px, and Save of the Review
// uses page stays at the foot of the window.
import { join } from "node:path";
import { expect, type Locator, type Page, test } from "@playwright/test";

const orcbrewDir = join(import.meta.dirname, "../../../fixtures/orcbrew");
const PACK = "community-gmbinder-homebrew";

async function importPack(page: Page) {
  await page.goto("/import");
  await page.getByLabel("Load homebrew file").setInputFiles(join(orcbrewDir, `${PACK}.orcbrew`));
  await expect(page.getByRole("region", { name: "Import log" })).toBeVisible();
}

const box = async (part: Locator) => (await part.boundingBox())!;

/** The height of the area that takes a tap: the box of the control, or the area that its `::after` adds around it. */
const tapHeight = (part: Locator) =>
  part.evaluate((el) => {
    const after = getComputedStyle(el, "::after");
    const area = after.content !== "none" && after.position === "absolute" ? Number.parseFloat(after.height) : 0;
    return Math.max(el.getBoundingClientRect().height, area);
  });

test("the Type filter keeps the Type column and the controls of a row in their places", async ({ page }) => {
  await importPack(page);
  await page.goto(`/content/pack/${PACK}`);
  const table = page.getByRole("table", { name: `Entries of ${PACK}` });
  const places = async () => {
    const row = table.getByRole("row").nth(1);
    const parts = [
      table.getByRole("columnheader", { name: "Type" }),
      row.getByRole("checkbox"),
      row.getByRole("link", { name: /^Edit / }),
      row.getByRole("button", { name: /^Delete / }),
    ];
    return Promise.all(parts.map(async (part) => Math.round((await box(part)).x)));
  };
  const before = await places();
  // Delete ends where the table ends, as the actions of a row of the Characters list.
  const end = await box(table);
  const remove = await box(
    table
      .getByRole("row")
      .nth(1)
      .getByRole("button", { name: /^Delete / }),
  );
  expect(Math.abs(remove.x + remove.width - (end.x + end.width))).toBeLessThanOrEqual(1);

  await page.getByRole("combobox", { name: "Type" }).click();
  await page.getByRole("option", { name: "Subclasses (3)" }).click();
  await expect(table.getByRole("row")).toHaveCount(4);
  expect(await places()).toEqual(before);
});

test.describe("at 390px", () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test("My Content and the page of a pack: each control has a tap area 40px high, and no page scrolls sideways", async ({ page }) => {
    await importPack(page);
    await page.goto("/content");
    const packs = page.getByRole("table", { name: "Packs" });
    const row = packs.getByRole("row").nth(1);
    const content = [
      page.getByRole("button", { name: "New content" }),
      page.getByRole("link", { name: "Import a file" }),
      page.getByRole("button", { name: "Export all" }),
      page.getByRole("checkbox", { name: "Readable layout in exported files" }),
      row.getByRole("link", { name: PACK, exact: true }),
      row.getByRole("link", { name: new RegExp(`^Review \\d+ features? in ${PACK}$`) }),
      row.getByRole("checkbox"),
    ];
    for (const part of content) expect(await tapHeight(part), (await part.textContent()) ?? "").toBeGreaterThanOrEqual(40);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);

    await row.getByRole("link", { name: PACK, exact: true }).click();
    const item = page
      .getByRole("table", { name: `Entries of ${PACK}` })
      .getByRole("row")
      .nth(1);
    const pack = [
      page.getByRole("link", { name: "Back to My Content" }),
      page.getByRole("button", { name: "Export", exact: true }),
      page.getByRole("button", { name: "Delete the pack" }),
      page.getByRole("textbox", { name: `Display name of ${PACK}` }),
      page.getByRole("link", { name: /^Review (it|them)$/ }),
      page.getByRole("combobox", { name: "Type" }),
      item.getByRole("link").first(),
      item.getByRole("checkbox"),
      item.getByRole("link", { name: /^Edit / }),
      item.getByRole("button", { name: /^Delete / }),
    ];
    for (const part of pack) expect(await tapHeight(part), (await part.textContent()) ?? "").toBeGreaterThanOrEqual(40);
    // A row is as tall as the tap areas of its controls, so the areas of two rows do not overlap.
    expect((await box(item)).height).toBeGreaterThanOrEqual(40);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
  });

  test("Review interactivity: Save stays at the foot of the window, and the Back button is above the title", async ({ page }) => {
    await importPack(page);
    await page.goto(`/content/review-interactivity/${PACK}`);
    const save = page.getByRole("button", { name: "Save 3 rows" });
    await expect(save).toBeVisible();
    const back = await box(page.getByRole("link", { name: "Back to My Content" }));
    const title = await box(page.getByRole("heading", { level: 1, name: `Review interactivity: ${PACK}` }));
    expect(back.y + back.height).toBeLessThan(title.y);
    expect(back.height).toBeGreaterThanOrEqual(40);

    // The page is longer than the window, and Save is in the window at the top and at the end of the page.
    expect(await page.evaluate(() => document.documentElement.scrollHeight)).toBeGreaterThan(844 * 2);
    for (const y of [0, 10_000]) {
      await page.evaluate((top) => window.scrollTo(0, top), y);
      await expect(save).toBeInViewport({ ratio: 1 });
      expect((await box(save)).height).toBeGreaterThanOrEqual(40);
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
  });
});
