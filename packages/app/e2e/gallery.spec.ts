import { pickOption } from "@orc-alchemy/ui/testing/playwright";
import { expect, test } from "@playwright/test";

// The gallery of the UI package at /dev/ui (ORC-417). The unit test of the package checks that each control has a
// section. This test checks that the page works in the app build: in each mode, and on a narrow page. It is one
// test, because the e2e tests have a budget (budgets.json).
test("the gallery opens with no error in light and in dark, stays in 320px, and shows the section of its address", async ({ page }) => {
  const errors: string[] = [];
  page.on("console", (message) => message.type() === "error" && errors.push(message.text()));
  page.on("pageerror", (error) => errors.push(String(error)));
  await page.setViewportSize({ width: 320, height: 700 });

  for (const theme of ["Light", "Dark"]) {
    await page.goto("/preferences");
    await pickOption(page.getByRole("combobox", { name: "Theme" }), theme);
    await page.getByRole("link", { name: "UI gallery" }).click();
    await expect(page.getByRole("heading", { level: 1, name: "UI gallery" })).toBeVisible();
    await expect(page.locator("html")).toHaveAttribute("data-theme", theme.toLowerCase());

    expect(await page.getByRole("navigation", { name: "Sections" }).getByRole("link").count()).toBeGreaterThan(20);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
  }

  // A first load at the address of a section shows that section, and no control takes the focus and moves the page.
  await page.goto("/dev/ui#slot-circles");
  await expect(page.getByRole("heading", { level: 2, name: "Slot circles" })).toBeInViewport();
  await page.goto("/dev/ui");
  await expect(page.getByRole("heading", { level: 1, name: "UI gallery" })).toBeInViewport();
  expect(errors).toEqual([]);
});
