// The photo of the character in the margin of the sheet page (ORC-650, docs/design/notebook.md "The photo").
import { join } from "node:path";
import { expect, type Page, test } from "@playwright/test";
import { openWithValues } from "./play-helpers.ts";

const WIZARD = join(import.meta.dirname, "../../../fixtures/characters/wizard-5.strict.json");
const IMAGE = "https://images.example/portrait.svg";
const PORTRAIT = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 4 3"><path fill="#7046b8" d="M0 0h4v3H0z"/></svg>';

const photo = (page: Page) => page.getByRole("complementary").locator("figure");

test("the photo is under the page tabs at desktop width, and not at 680px or in the sheet panel of the builder", async ({ page }) => {
  await page.route(IMAGE, (route) => route.fulfill({ contentType: "image/svg+xml", body: PORTRAIT }));
  await openWithValues(page, WIZARD, {
    "~:orcpub.dnd.e5.character/character-name": "Mira of the Vale",
    "~:orcpub.dnd.e5.character/image-url": IMAGE,
  });
  await expect(photo(page)).toBeVisible();
  await expect(photo(page)).toHaveText("Mira");
  const tabs = (await page.getByRole("navigation", { name: "Main" }).boundingBox())!;
  const box = (await photo(page).boundingBox())!;
  expect(box.y).toBeGreaterThan(tabs.y + tabs.height);
  // The turned photo stays in the 200px of the rail.
  const rail = (await page.getByRole("complementary").boundingBox())!;
  expect(box.x).toBeGreaterThanOrEqual(rail.x);
  expect(box.x + box.width).toBeLessThanOrEqual(rail.x + rail.width);

  await page.setViewportSize({ width: 680, height: 900 });
  await expect(photo(page)).toBeHidden();
  await page.setViewportSize({ width: 681, height: 900 });
  await expect(photo(page)).toBeVisible();

  await page.setViewportSize({ width: 1280, height: 900 });
  await page.getByRole("link", { name: "Edit", exact: true }).click();
  await page.getByRole("button", { name: "Open the full sheet" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Mira of the Vale" }).last()).toBeVisible();
  await expect(page.locator("figure")).toHaveCount(0);
});
