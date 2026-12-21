import { join } from "node:path";
import { pickOption } from "@orc-alchemy/ui/testing/playwright";
import { expect, test } from "@playwright/test";

const orcbrewDir = join(import.meta.dirname, "../../../fixtures/orcbrew");

test("the Compendium tab opens the first page, and a card opens its list (ORC-391)", async ({ page }) => {
  await page.goto("/");
  const tab = page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "Compendium" });
  await tab.click();
  await expect(page).toHaveURL("/compendium");
  await expect(page.getByRole("heading", { level: 1, name: "Compendium" })).toBeVisible();
  await expect(tab).toHaveAttribute("aria-current", "page");
  const spells = page.getByRole("list", { name: "Types" }).getByRole("listitem").filter({ hasText: "Spells" });
  await expect(spells).toHaveText("Spells319319 SRD");
  // The link covers the card, so a click on the card, away from the name, opens the list.
  await spells.click({ position: { x: 20, y: 52 } });
  await expect(page).toHaveURL("/compendium/spells");
  await expect(page.getByRole("heading", { level: 1, name: "Spells" })).toBeVisible();
  await expect(tab).toHaveAttribute("aria-current", "page");
});

test("the search of the first page finds a name of any type, and Back from the entry returns to the results (ORC-411)", async ({ page }) => {
  await page.goto("/compendium");
  await page.getByRole("textbox", { name: "Search all names" }).fill("hold p");
  await expect(page).toHaveURL("/compendium?q=hold+p");
  await expect(page.getByRole("list", { name: "Types" })).toHaveCount(0);
  await page.getByRole("region", { name: "Spells" }).getByRole("link", { name: "Hold Person" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Hold Person" })).toBeVisible();
  await page.goBack();
  await expect(page.getByRole("textbox", { name: "Search all names" })).toHaveValue("hold p");
  await expect(page.getByRole("region", { name: "Spells" }).getByRole("listitem")).toHaveText(["Hold PersonSRD"]);
});

test("a filter change moves no part of the list frame, Back leaves the list, and a narrow page does not scroll sideways (ORC-394, ORC-415)", async ({
  page,
}) => {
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
  await expect(page.getByText("No races match. Change the search or clear the filters.")).toBeVisible();
  expect(await boxes()).toEqual(before);
  await name.fill("");
  await pickOption(source, "SRD");
  await expect(page).toHaveURL("/compendium/races?source=srd");
  await expect(count).toHaveText("9 races, 4 subraces");
  expect(await boxes()).toEqual(before);
  await page.goBack();
  await expect(page).toHaveURL("/");

  // At 390, 360 and 320 the races page and the spells page do not scroll sideways. The width of the spells table
  // follows the font of its names, so the check waits for the fonts (ORC-415).
  for (const width of [390, 360, 320]) {
    await page.setViewportSize({ width, height: 800 });
    await page.goto("/compendium/races");
    await expect(page.locator("span[aria-live=polite]")).toHaveText("9 races, 4 subraces");
    expect(await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)).toBe(false);
    // At 390 the races table shows Name and Source.
    await expect(page.getByRole("columnheader")).toHaveText(["Name", "Source"]);
    await page.goto("/compendium/spells");
    await expect(page.locator("span[aria-live=polite]")).toHaveText("319 spells");
    await page.evaluate(() => document.fonts.ready);
    expect(await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth), `spells at ${width}`).toBe(false);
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
  await expect(page.getByRole("link", { name: "Back to Races" })).toHaveAttribute("href", "/compendium/races");
  await page.goBack();
  await page.getByRole("link", { name: "Back to Races" }).click();
  await expect(page).toHaveURL("/compendium/races?source=srd");
  await expect(page.getByRole("combobox", { name: "Source" })).toHaveText("SRD");
  await expect(count).toHaveText("9 races, 4 subraces");
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(place);
});

test("a pack class entry moves no part above the wait line while the level table is made, and at 390 the Wizard table scrolls in its box with the Level column in place (ORC-397)", async ({
  page,
}) => {
  await page.goto("/import");
  await page.getByLabel("Load homebrew file").setInputFiles(join(orcbrewDir, "drift-12-ability-key-places.orcbrew"));
  await expect(page.getByRole("region", { name: "Import log" })).toBeVisible();
  // A new load of the app, so the table is not kept.
  await page.goto("/compendium/classes/pack/drift-12-ability-key-places/warden");
  const parts = [
    page.getByRole("link", { name: "Classes" }),
    page.getByRole("heading", { level: 1, name: "Warden" }),
    page.getByRole("link", { name: "Edit" }),
    page.getByText("Hit die").locator(".."),
    page.getByText("Hit points at level 1").locator(".."),
  ];
  const boxes = () => Promise.all(parts.map((part) => part.boundingBox()));
  const wait = page.getByText("Making the level table");
  await expect(wait).toBeVisible();
  const before = await boxes();
  const waitBox = await wait.boundingBox();
  await expect(page.getByRole("table", { name: "Warden by level" })).toBeVisible();
  await expect(wait).toHaveCount(0);
  expect(await boxes()).toEqual(before);
  // The proficiencies start at the place of the wait line.
  expect((await page.getByText("Saving throws").locator("xpath=ancestor::dl").boundingBox())?.y).toBe(waitBox?.y);

  await page.setViewportSize({ width: 390, height: 800 });
  await page.goto("/compendium/classes/srd/wizard");
  const box = page.getByRole("region", { name: "Wizard by level" });
  await expect(box).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)).toBe(false);
  const level = box.getByRole("rowheader", { name: "1st", exact: true });
  const place = await level.boundingBox();
  await box.evaluate((el) => el.scrollTo({ left: 300 }));
  expect(await box.evaluate((el) => el.scrollLeft)).toBe(300);
  expect(await level.boundingBox()).toEqual(place);
  // A name of the Features column opens the feature on the page.
  await box.evaluate((el) => el.scrollTo({ left: 0 }));
  await box.getByRole("link", { name: "Arcane Recovery" }).click();
  await expect(page.getByRole("heading", { level: 3, name: "Arcane Recovery" })).toBeInViewport();
});

test("a filter change moves no part of the filter row or the count line of the spells table, and the 319 spells open and filter with no wait (ORC-393)", async ({
  page,
}) => {
  await page.goto("/");
  const start = Date.now();
  await page.goto("/compendium/spells");
  const count = page.locator("span[aria-live=polite]");
  await expect(count).toHaveText("319 spells");
  const opened = Date.now() - start;
  const levels = page.getByRole("group", { name: "Level" });
  const parts = {
    row: levels.locator("xpath=../.."),
    levels,
    class: page.getByRole("button", { name: /^Class/ }),
    more: page.getByRole("button", { name: /^School and components/ }),
    countLine: count.locator(".."),
  };
  const boxes = async () => {
    const all: Record<string, unknown> = {};
    for (const [part, locator] of Object.entries(parts)) all[part] = await locator.boundingBox();
    return all;
  };
  const before = await boxes();
  const time = Date.now();
  await page.getByRole("button", { name: "3rd" }).click();
  await expect(count).toHaveText("42 spells");
  const filtered = Date.now() - time;
  expect(await boxes()).toEqual(before);
  await parts.class.click();
  await page.getByRole("menuitemcheckbox", { name: "Wizard" }).click();
  await page.keyboard.press("Escape");
  await expect(parts.class).toHaveText("Class (1 set)");
  await parts.more.click();
  await page.getByRole("dialog", { name: "School and components" }).getByRole("checkbox", { name: "Evocation" }).click();
  await page.keyboard.press("Escape");
  await expect(parts.more).toHaveText("School and components (1 set)");
  await expect(count).toHaveText("4 spells");
  expect(await boxes()).toEqual(before);
  await page.getByRole("button", { name: "Clear filters" }).click();
  await expect(count).toHaveText("319 spells");
  expect(await boxes()).toEqual(before);
  // The time for the pull request: the open of the list, and one filter change, in ms.
  console.log(`The spells table: opened in ${opened} ms, filtered in ${filtered} ms`);
  expect(filtered).toBeLessThan(500);
});

test("at 390 the controls of the spells table are compact: the level chips are one row that scrolls sideways, the first row of the table starts in the top 460px of 844px (ORC-409), and the list opens with the first picked chip in view (ORC-416)", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/compendium/spells");
  await expect(page.locator("span[aria-live=polite]")).toHaveText("319 spells");
  // The name box and the source filter are on one row.
  const name = (await page.getByRole("textbox", { name: "Name" }).boundingBox())!;
  const source = (await page.getByRole("combobox", { name: "Source" }).boundingBox())!;
  expect(Math.abs(name.y - source.y)).toBeLessThan(2);
  // The chips are one row, and the last chip is in it, out of view at the right until the row scrolls.
  const levels = page.getByRole("group", { name: "Level" });
  const cantrip = (await levels.getByRole("button", { name: "Cantrip" }).boundingBox())!;
  const ninth = levels.getByRole("button", { name: "9th" });
  const ninthBox = (await ninth.boundingBox())!;
  expect(ninthBox.y).toBe(cantrip.y);
  expect(ninthBox.x + ninthBox.width).toBeGreaterThan(390);
  expect(await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)).toBe(false);
  expect((await page.locator("tbody tr").first().boundingBox())!.y).toBeLessThan(460);
  await ninth.click();
  await expect(page).toHaveURL("/compendium/spells?level=9");

  // A list that opens with a picked level shows the first picked chip, in the order of the chips, and the page stays at its top.
  for (const [level, chip] of [
    ["9", "9th"],
    ["5", "5th"],
    ["1", "1st"],
    ["9%2C3", "3rd"],
  ]) {
    await page.goto(`/compendium/spells?level=${level}`);
    await expect(levels.getByRole("button", { name: chip })).toHaveAttribute("aria-pressed", "true");
    await page.evaluate(() => document.fonts.ready);
    const line = (await levels.boundingBox())!;
    const box = (await levels.getByRole("button", { name: chip }).boundingBox())!;
    expect(box.x).toBeGreaterThanOrEqual(line.x);
    expect(box.x + box.width).toBeLessThanOrEqual(line.x + line.width);
    expect(await page.evaluate(() => window.scrollY)).toBe(0);
  }
  // The last case: 3rd, the first picked chip, needs no scroll.
  expect(await levels.evaluate((group) => group.scrollLeft)).toBe(0);
});

test("a spell far down the filtered table opens its entry, and the link back returns to the same filters and the same place (ORC-399)", async ({ page }) => {
  await page.goto("/compendium/spells");
  const count = page.locator("span[aria-live=polite]");
  await expect(count).toHaveText("319 spells");
  await page.getByRole("button", { name: "1st" }).click();
  await page.getByRole("button", { name: "2nd" }).click();
  await page.getByRole("button", { name: /^Class/ }).click();
  await page.getByRole("menuitemcheckbox", { name: "Wizard" }).click();
  await page.keyboard.press("Escape");
  await expect(page).toHaveURL("/compendium/spells?level=1%2C2&class=wizard");
  await expect(count).toHaveText("58 spells");
  const last = page.getByRole("table", { name: "Spells" }).getByRole("rowheader").last().getByRole("link");
  const name = (await last.textContent()) ?? "";
  await last.scrollIntoViewIfNeeded();
  const place = await page.evaluate(() => window.scrollY);
  expect(place).toBeGreaterThan(500);
  await last.click();
  await expect(page.getByRole("heading", { level: 1, name })).toBeVisible();
  expect(await page.evaluate(() => window.scrollY)).toBe(0);
  await expect(page.getByRole("heading", { level: 2, name: "Classes" })).toBeVisible();
  await page.getByRole("link", { name: "Back to Spells" }).click();
  await expect(page).toHaveURL("/compendium/spells?level=1%2C2&class=wizard");
  await expect(count).toHaveText("58 spells");
  await expect(page.getByRole("button", { name: "2nd" })).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("button", { name: "Class (1 set)" })).toBeVisible();
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(place);
  // A filter change keeps the place: the event goes to the chip with no scroll to it.
  await page.getByRole("button", { name: "3rd" }).dispatchEvent("click");
  await expect(page).toHaveURL("/compendium/spells?level=1%2C2%2C3&class=wizard");
  await expect(count).not.toHaveText("58 spells");
  expect(await page.evaluate(() => window.scrollY)).toBe(place);
});
