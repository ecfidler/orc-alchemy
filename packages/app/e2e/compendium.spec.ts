import { expect, test } from "@playwright/test";

test("the Compendium tab opens the first page, and a card opens its list (ORC-391)", async ({ page }) => {
  await page.goto("/");
  const tab = page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "Compendium" });
  await tab.click();
  await expect(page).toHaveURL("/compendium");
  await expect(page.getByRole("heading", { level: 1, name: "Compendium" })).toBeVisible();
  await expect(tab).toHaveAttribute("aria-current", "page");
  const spells = page.getByRole("list", { name: "Types" }).getByRole("listitem").filter({ hasText: "Spells" });
  await expect(spells).toHaveText("Spells319 SRD0 homebrew");
  // The link covers the card, so a click on the card, away from the name, opens the list.
  await spells.click({ position: { x: 20, y: 52 } });
  await expect(page).toHaveURL("/compendium/spells");
  await expect(page.getByRole("heading", { level: 1, name: "Spells" })).toBeVisible();
  await expect(tab).toHaveAttribute("aria-current", "page");
});
