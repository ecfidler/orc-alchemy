import { pickOption } from "@orc-alchemy/ui/testing/playwright";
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

test("a filter change moves no part of the list frame, Back leaves the list, and a narrow page does not scroll sideways (ORC-394)", async ({ page }) => {
  await page.goto("/");
  await page.goto("/compendium/races");
  const name = page.getByRole("textbox", { name: "Name" });
  const source = page.getByRole("combobox", { name: "Source" });
  const count = page.locator("span[aria-live=polite]");
  const parts = {
    back: page.getByRole("link", { name: "Back to Compendium" }),
    heading: page.getByRole("heading", { level: 1 }),
    name,
    source,
    countLine: count.locator(".."),
    items: count.locator("xpath=../following-sibling::div[1]"),
  };
  const boxes = async () => {
    const all: Record<string, unknown> = {};
    for (const [part, locator] of Object.entries(parts)) {
      const box = await locator.boundingBox();
      // The place of the items: only its top, as its height follows the rows.
      all[part] = part === "items" ? box?.y : box;
    }
    return all;
  };
  await expect(count).toHaveText("9 races, 4 subraces");
  const before = await boxes();
  await name.fill("dw");
  await expect(count).toHaveText("1 race, 1 subrace");
  expect(await boxes()).toEqual(before);
  await name.fill("zz");
  await expect(count).toHaveText("0 races, 0 subraces");
  await expect(page.getByText("No races agree with the filters.")).toBeVisible();
  expect(await boxes()).toEqual(before);
  await name.fill("");
  await pickOption(source, "SRD");
  await expect(page).toHaveURL("/compendium/races?source=srd");
  await expect(count).toHaveText("9 races, 4 subraces");
  expect(await boxes()).toEqual(before);
  await page.goBack();
  await expect(page).toHaveURL("/");

  // At 390, 360 and 320 the page does not scroll sideways.
  for (const width of [390, 360, 320]) {
    await page.setViewportSize({ width, height: 800 });
    await page.goto("/compendium/races");
    await expect(page.locator("span[aria-live=polite]")).toHaveText("9 races, 4 subraces");
    expect(await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)).toBe(false);
    // At 390 the races table shows Name and Source.
    await expect(page.getByRole("columnheader")).toHaveText(["Name", "Source"]);
  }
});

test("a race opens from its list at its top, its subrace opens from the race, and the link back returns to the same place in the list with its filter (ORC-395)", async ({
  page,
}) => {
  // A low page, so that the frame of the entry alone is higher than the page and a scroll place could stay.
  await page.setViewportSize({ width: 390, height: 250 });
  await page.goto("/compendium/races?source=srd");
  const count = page.locator("span[aria-live=polite]");
  await expect(count).toHaveText("9 races, 4 subraces");
  const halfling = page.getByRole("table", { name: "Races" }).getByRole("link", { name: "Halfling", exact: true });
  await halfling.scrollIntoViewIfNeeded();
  const place = await page.evaluate(() => window.scrollY);
  expect(place).toBeGreaterThan(0);
  await halfling.click();
  await expect(page).toHaveURL("/compendium/races/srd/halfling");
  await expect(page.getByRole("heading", { level: 3, name: "Lucky" })).toBeVisible();
  // The entry opens at its top, not at the place of the list.
  expect(await page.evaluate(() => window.scrollY)).toBe(0);
  // At 390 the entry and its subraces table do not scroll the page sideways.
  expect(await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)).toBe(false);
  await page.getByRole("table", { name: "Subraces" }).getByRole("link", { name: "Lightfoot" }).click();
  await expect(page).toHaveURL("/compendium/subraces/srd/lightfoot");
  await expect(page.getByRole("heading", { level: 1, name: "Lightfoot" })).toBeVisible();
  // The subrace did not open from the list, so its link back opens the list with no filters.
  await expect(page.getByRole("link", { name: "Races" })).toHaveAttribute("href", "/compendium/races");
  await page.goBack();
  await page.getByRole("link", { name: "Races" }).click();
  await expect(page).toHaveURL("/compendium/races?source=srd");
  await expect(page.getByRole("combobox", { name: "Source" })).toHaveText("SRD");
  await expect(count).toHaveText("9 races, 4 subraces");
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(place);
});
