// Sheet style in the Description step with the keyboard (ORC-651, docs/design/notebook.md "Sheet style in the builder").
import { expect, type Locator, type Page, test } from "@playwright/test";
import { builder, openFixture } from "./builder-helpers.ts";

/** The tooltip has the name, and stands over the option, also after the option before it had the tooltip. */
async function expectNamed(page: Page, option: Locator, name: string) {
  const tooltip = page.locator(".ui-tooltip");
  await expect(tooltip).toHaveText(name);
  await expect(async () => {
    const [box, own] = [(await tooltip.boundingBox())!, (await option.boundingBox())!];
    expect(Math.abs(box.x + box.width / 2 - own.x - own.width / 2)).toBeLessThan(2);
    expect(Math.abs(box.y + box.height - own.y)).toBeLessThan(12);
  }).toPass({ timeout: 3000 });
}

test("the arrow keys move the focus and show the name, Enter picks, and the sheet has the pick", async ({ page }) => {
  await openFixture(page, "wizard-5", "Description");
  const color = builder(page).getByRole("button", { name: /^Accent color/ });
  await color.focus();
  await page.keyboard.press("Enter");
  const popup = page.getByRole("dialog", { name: "Accent color" });
  await expect(popup.getByRole("radio", { name: "Default" })).toBeFocused();
  await expect(page.locator(".ui-tooltip")).toHaveCount(0);

  // From the default to the first row, and along it to Brown.
  for (const key of ["ArrowDown", "ArrowRight", "ArrowRight"]) await page.keyboard.press(key);
  await expect(popup.getByRole("radio", { name: "Brown" })).toBeFocused();
  await expectNamed(page, popup.getByRole("radio", { name: "Brown" }), "Brown");
  await page.keyboard.press("Home");
  await expect(page.locator(".ui-tooltip")).toHaveCount(0);
  for (const key of ["ArrowDown", "ArrowRight", "ArrowRight"]) await page.keyboard.press(key);
  await expect(popup.getByRole("radio", { name: "Default" })).toBeChecked();
  await expect(color).toHaveAccessibleName("Accent color Default");

  await page.keyboard.press("Enter");
  await expect(popup).toHaveCount(0);
  await expect(color).toBeFocused();
  await expect(color).toHaveAccessibleName("Accent color Brown");

  // The popup opens at the pick, also one far down the list. Space picks too.
  const icon = builder(page).getByRole("button", { name: /^Sticker icon/ });
  await icon.focus();
  await page.keyboard.press("Enter");
  await page.keyboard.press("End");
  await page.keyboard.press("Space");
  await expect(icon).toHaveAccessibleName("Sticker icon Lantern");
  await page.keyboard.press("Enter");
  const lantern = page.getByRole("dialog", { name: "Sticker icon" }).getByRole("radio", { name: "Lantern" });
  await expect(lantern).toBeFocused();
  await expect(lantern).toBeInViewport({ ratio: 1 });
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(icon).toBeFocused();

  await builder(page).getByRole("link", { name: "Go to the sheet" }).click();
  await expect(page.locator('header [data-sticker="lantern"]')).toHaveCSS("--sticker", "#d3a766");
});

test("the name stands over the option under the mouse, and over the option with the focus while the mouse rests", async ({ page }) => {
  await openFixture(page, "wizard-5", "Description");
  await builder(page)
    .getByRole("button", { name: /^Sticker icon/ })
    .click();
  const popup = page.getByRole("dialog", { name: "Sticker icon" });
  const option = (name: string) => popup.getByRole("radio", { name, exact: true });
  for (const name of ["Bard", "Warlock", "Fighter"]) {
    await option(name).hover();
    await expectNamed(page, option(name), name);
  }
  // The list scrolls under the mouse, which stays where it is.
  await page.keyboard.press("End");
  for (let i = 0; i < 6; i++) await page.keyboard.press("ArrowUp");
  const name = (await popup.locator(":focus").getAttribute("aria-label"))!;
  await expectNamed(page, option(name), name);
});
