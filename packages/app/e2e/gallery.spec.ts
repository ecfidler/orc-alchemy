import { pickOption } from "@orc-alchemy/ui/testing/playwright";
import { expect, test } from "@playwright/test";

// The gallery of the UI package at /dev/ui (ORC-417). The unit test of the package checks that each control has a
// section. This test checks that the page works in the app build: in each mode, and on a narrow page. It is one
// test, because the e2e tests have a budget (budgets.json).
test("the gallery opens from Preferences with no error in light and in dark, and does not scroll sideways at 320px", async ({ page }) => {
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

    const links = page.getByRole("navigation", { name: "Sections" }).getByRole("link");
    expect(await links.count()).toBeGreaterThan(20);
    for (const link of await links.all()) {
      const id = (await link.getAttribute("href"))?.slice(1);
      await expect(page.locator(`h2[id="${id}"]`)).toHaveText((await link.textContent()) ?? "");
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
  }
  expect(errors).toEqual([]);
});
