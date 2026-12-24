// The Inventory on a phone and with a keyboard (ORC-570, docs/design/inventory.md "Keyboard and screen reader"): at 390px
// and at 360px each control of the Equipment box, the popup, the Items tab and the Equipment step has a tap area 40px
// high and the page does not scroll sideways. At each width the focus stays in the popup when a click takes its own
// control away.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, type Locator, type Page, test } from "@playwright/test";
import { inventoryPart, openStep } from "./builder-helpers.ts";
import { toast } from "./play-helpers.ts";

const WARLOCK = join(import.meta.dirname, "warlock-20.strict.json");
const STRICT = "~:orcpub.entity.strict/";
const EQUIPMENT = "~:orcpub.dnd.e5.character.equipment/";

/** The items that the warlock gets: counts with circles and with a number, options, consumables, and weight over the capacity. */
const ITEMS: [list: string, key: string, quantity: number, equipped: boolean][] = [
  ["magic-weapons", "staff-of-fire", 1, true],
  ["other-magic-items", "wand-of-web", 1, true],
  ["other-magic-items", "pearl-of-power", 1, true],
  ["other-magic-items", "potion-of-healing", 3, false],
  ["other-magic-items", "wand-of-magic-missiles", 1, false],
  ["armor", "plate", 4, false],
  ["equipment", "torch", 10, false],
];
const ATTUNED = ["ring-of-protection", "cloak-of-protection", "staff-of-fire", "wand-of-web"];

type Option = Record<string, unknown>;

/** Imports the warlock with the items, and opens its sheet. */
async function openSheet(page: Page, width: number, height = 844) {
  await page.setViewportSize({ width, height });
  const entity = JSON.parse(readFileSync(WARLOCK, "utf8"));
  const selections: Record<string, unknown>[] = entity[`${STRICT}selections`];
  for (const [list, key, quantity, equipped] of ITEMS) {
    let selection = selections.find((one) => one[`${STRICT}key`] === `~:${list}`);
    if (!selection) {
      selection = { [`${STRICT}key`]: `~:${list}`, [`${STRICT}options`]: [] };
      selections.push(selection);
    }
    (selection[`${STRICT}options`] as Option[]).push({
      [`${STRICT}key`]: `~:${key}`,
      [`${STRICT}map-value`]: { [`${EQUIPMENT}quantity`]: quantity, [`${EQUIPMENT}equipped?`]: equipped },
    });
  }
  entity[`${STRICT}values`]["~:orcpub.dnd.e5.character/attuned-magic-items"] = ATTUNED.map((key) => `~:${key}`);
  await page.goto("/import");
  await page
    .getByLabel("Import character file")
    .setInputFiles({ name: "warlock.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(entity)) });
  await expect(page).toHaveURL(/\/sheet\/[0-9a-f-]+$/);
  await page.evaluate(() => document.fonts.ready);
}

/**
 * The controls in `root` whose tap area is less than 39px high, measured with hit tests from the middle of the control up
 * and down: a tap area out of sight counts, and a part over the control does not. One pixel is for the rounding of the
 * place. A link in a text is not a control of the Inventory.
 */
const smallControls = (root: Locator) =>
  root.evaluate((element) => {
    const small: string[] = [];
    for (const control of element.querySelectorAll<HTMLElement>("button, input, select, textarea, [role=slider], [role=checkbox], [role=radio]")) {
      if (!control.checkVisibility() || control.getAttribute("aria-hidden") === "true" || control.getBoundingClientRect().width < 3) continue;
      control.scrollIntoView({ block: "center" });
      const { x, y, width, height } = control.getBoundingClientRect();
      const label = control.closest("label");
      const hits = (at: number) => {
        const hit = document.elementFromPoint(x + width / 2, at);
        return hit !== null && (control.contains(hit) || (label?.contains(hit) ?? false));
      };
      const middle = y + height / 2;
      let [up, down] = [0, 0];
      while (up < 60 && hits(middle - up - 1)) up++;
      while (down < 60 && hits(middle + down)) down++;
      if (up + down < 39) small.push(`${control.getAttribute("aria-label") ?? control.textContent}: ${up + down}px`);
    }
    return small;
  });

/** Checks the two phone rules: the controls of `root` are 40px high, and neither the page nor a pane scrolls sideways. */
async function expectPhone(page: Page, root: Locator) {
  await expect(root).toBeVisible();
  await expect.poll(() => smallControls(root)).toEqual([]);
  const wide = await page.evaluate(() =>
    [document.documentElement, ...document.querySelectorAll<HTMLElement>("[data-pane], [data-equipment-scroll], .ui-modal, .ui-popup")]
      .filter((part) => part.checkVisibility() && part.scrollWidth > part.clientWidth)
      .map((part) => `${part.tagName}.${part.className}: ${part.scrollWidth} > ${part.clientWidth}`),
  );
  expect(wide).toEqual([]);
}

const popup = (page: Page) => page.getByRole("dialog", { name: "Inventory", exact: true });
const smallPopup = (page: Page) => page.locator(".ui-popup");
const flagTab = (page: Page, name: string) => page.getByRole("tablist", { name: "Sheet sections" }).getByRole("tab", { name, exact: true });
const back = (page: Page) => page.getByRole("button", { name: "Back to the list", exact: true });
const row = (page: Page, name: string) =>
  popup(page)
    .locator("[data-item-row]")
    .filter({ has: page.getByText(name) });
const formLink = (page: Page) => popup(page).locator("[data-uses-form-link]");

/** Opens the popup with the link of the box. */
async function openPopup(page: Page) {
  await page.getByRole("button", { name: "Inventory", exact: true }).click();
  await expect(popup(page)).toBeVisible();
}

for (const width of [390, 360]) {
  test.describe(`at ${width}px`, () => {
    test.use({ hasTouch: true, isMobile: true });

    test("the Equipment box and its popups", async ({ page }) => {
      await openSheet(page, width);
      await flagTab(page, "Gear & notes").click();
      const list = page.locator("[data-equipment-scroll]");
      await expect(page.getByRole("button", { name: "Inventory", exact: true })).toBeVisible();
      await expectPhone(page, page.locator(".ui-framed-box").filter({ has: list }));
      // The box shows all lines, each 40px high or more, with the dotted line of a touch mark under the name.
      expect(await list.evaluate((box) => box.scrollHeight - box.clientHeight)).toBe(0);
      const lines = await list.locator("[data-equipment-line]").evaluateAll((all) => all.map((line) => line.getBoundingClientRect().height));
      expect(Math.min(...lines)).toBeGreaterThanOrEqual(40);
      await expect(list.getByRole("button", { name: "Staff of Fire", exact: true })).toHaveCSS("text-decoration-style", "dotted");

      for (const door of [/^Gold, /, /^Weight, /, /^Staff of Fire, 10 of 10 charges left$/]) {
        await page.getByRole("button", { name: door }).click();
        await expectPhone(page, smallPopup(page));
        await page.keyboard.press("Escape");
        await expect(smallPopup(page)).toHaveCount(0);
      }
    });

    test("the popup: the list, an item, the uses form, the list to add from and the custom item form", async ({ page }) => {
      await openSheet(page, width);
      await flagTab(page, "Gear & notes").click();
      await openPopup(page);
      const dialog = popup(page);
      await expectPhone(page, dialog);
      // The title has a row of its own, and the three boxes are in one row below it, also with two marks.
      await expect(dialog.getByText("Over capacity")).toBeVisible();
      await expect(dialog.getByText("Over the limit")).toBeVisible();
      const tops = await dialog.locator("[data-title-row] > div > *").evaluateAll((boxes) => boxes.map((box) => box.getBoundingClientRect().top));
      expect(tops).toHaveLength(3);
      expect(new Set(tops).size).toBe(1);
      await back(page).click();
      await expectPhone(page, dialog);

      await row(page, "Staff of Fire").click();
      await expectPhone(page, dialog);
      // The tag of the count is one line, beside the plus, and an option with no text is one line with its cost button.
      const tag = dialog.getByText("Dawn (1d6 + 4)");
      expect((await tag.boundingBox())?.height).toBeLessThan(20);
      const cost = await dialog.getByRole("button", { name: /^Fireball: spend/ }).boundingBox();
      const name = await dialog.getByText("Fireball", { exact: true }).boundingBox();
      expect(Math.abs((cost?.y ?? 0) + (cost?.height ?? 0) / 2 - (name?.y ?? 0) - (name?.height ?? 0) / 2)).toBeLessThan(4);

      await formLink(page).click();
      await dialog.getByRole("button", { name: "Add option" }).click();
      await expectPhone(page, dialog);
      await dialog
        .getByRole("button", { name: /^Remove option/ })
        .last()
        .click();
      await expectPhone(page, dialog);
      await dialog.getByRole("button", { name: "Cancel" }).click();
      await back(page).click();

      await dialog.getByRole("button", { name: "Add item" }).click();
      await expectPhone(page, dialog);
      await dialog.locator('[data-add-row="custom"]').click();
      await expectPhone(page, dialog);
      await back(page).click();
      await dialog.getByRole("textbox", { name: "Search all items" }).fill("weapon, +1");
      await expectPhone(page, dialog);
      await dialog.locator("[data-add-row]").nth(1).click();
      await expect(dialog.getByRole("button", { name: "Add to the inventory" })).toBeVisible();
      await expectPhone(page, dialog);
      // Done shows the list of the character, not the item of the open.
      await dialog.getByRole("button", { name: "Done" }).click();
      await expect(dialog.getByRole("textbox", { name: "Search items" })).toBeVisible();
    });

    test("the Items tab, and the Equipment step of the builder", async ({ page }) => {
      await openSheet(page, width);
      await flagTab(page, "Features").click();
      const features = page.getByRole("group", { name: "Features & traits" });
      const tab = features.getByRole("tab", { name: "Items", exact: true });
      if (width === 390) await tab.click();
      else {
        // The tab is in the More menu, whose button has the name of the open tab.
        await features.locator("[aria-haspopup=menu]").last().click();
        await page.locator("[role^=menuitem]").filter({ hasText: "Items" }).click();
      }
      await expect(features.getByRole("button", { name: /^Fireball: spend/ })).toBeVisible();
      await expectPhone(page, features.getByRole("tabpanel"));

      await page
        .getByRole("button", { name: "Edit", exact: true })
        .or(page.getByRole("link", { name: "Edit", exact: true }))
        .click();
      await openStep(page, "Equipment");
      const part = inventoryPart(page);
      await expect(part.locator("[data-item-row]").first()).toBeVisible();
      await expectPhone(page, part);
      await part.locator("[data-item-row]").filter({ hasText: "Staff of Fire" }).click();
      await expectPhone(page, part);
      await part.locator("[data-uses-form-link]").click();
      await expectPhone(page, part);
    });
  });
}

for (const [name, width, height] of [
  ["a phone", 390, 844],
  ["a wide window", 1280, 900],
] as const) {
  test(`the focus stays in the popup on ${name}`, async ({ page }) => {
    await openSheet(page, width, height);
    if (width === 390) await flagTab(page, "Gear & notes").click();
    const door = page.getByRole("button", { name: "Staff of Fire", exact: true }).first();
    await expect(page.getByRole("button", { name: "Inventory", exact: true })).toBeVisible();
    await door.click();
    const dialog = popup(page);
    await expect(dialog.getByRole("heading", { name: "Staff of Fire" })).toBeFocused();

    // The uses form: Cancel, Save and the link back to the source give the focus to the link that opens the form.
    await formLink(page).click();
    await dialog.getByRole("button", { name: "Cancel" }).click();
    await expect(formLink(page)).toBeFocused();
    await formLink(page).click();
    await dialog.getByRole("textbox", { name: "Uses", exact: true }).fill("12");
    await dialog.getByRole("button", { name: "Save" }).click();
    await expect(formLink(page)).toBeFocused();
    await dialog.getByRole("button", { name: /^Back to the SRD/ }).click();
    await expect(formLink(page)).toBeFocused();
    await toast(page).getByRole("button", { name: "Undo" }).click();
    await expect(dialog.getByRole("button", { name: /^Back to the SRD/ })).toBeVisible();
    await expect(formLink(page)).toBeFocused();

    if (width === 390) {
      await back(page).click();
      await expect(row(page, "Staff of Fire")).toBeFocused();
    }

    // Remove gives the focus to the search field, and Undo leaves it there.
    await row(page, "Plate").click();
    await dialog.getByRole("button", { name: "Remove" }).click();
    const search = dialog.getByRole("textbox", { name: "Search items" });
    await expect(row(page, "Plate")).toHaveCount(0);
    await expect(search).toBeFocused();
    await toast(page).getByRole("button", { name: "Undo" }).click();
    await expect(row(page, "Plate")).toHaveCount(1);
    await expect(search).toBeFocused();

    // The list to add from: a type row and "All types" go with their click, and Done gives the focus to "Add item".
    await dialog.getByRole("button", { name: "Add item" }).click();
    await expect(dialog.getByRole("textbox", { name: "Search all items" })).toBeFocused();
    await dialog.locator('[data-add-row="type/gear"]').press("Enter");
    await expect(dialog.locator("[data-add-row]").first()).toBeFocused();
    await page.keyboard.press("ArrowDown");
    await expect(dialog.locator("[data-add-row]").nth(1)).toBeFocused();
    await dialog.getByRole("button", { name: "All types" }).click();
    await expect(dialog.locator('[data-add-row="type/gear"]')).toBeFocused();
    await dialog.locator('[data-add-row="custom"]').press("Enter");
    await expect(dialog.getByRole("heading", { name: "Custom item" })).toBeFocused();
    await dialog.getByRole("button", { name: "Cancel" }).click();
    await expect(dialog.getByRole("textbox", { name: "Search all items" })).toBeFocused();
    await dialog.locator('[data-add-row="custom"]').press("Enter");
    await dialog.getByRole("textbox", { name: "Name" }).fill("Shrine water");
    await dialog.getByRole("button", { name: "Add to the inventory" }).click();
    await expect(dialog.getByRole("textbox", { name: "Search all items" })).toBeFocused();
    await dialog.getByRole("button", { name: "Done" }).click();
    await expect(dialog.getByRole("button", { name: "Add item" })).toBeFocused();

    // Edit of a custom item gets the focus back from its form.
    await row(page, "Shrine water").click();
    await dialog.getByRole("button", { name: "Edit" }).click();
    await dialog.getByRole("button", { name: "Save" }).click();
    await expect(dialog.getByRole("button", { name: "Edit" })).toBeFocused();

    // Escape closes the popup, and the focus goes back to the door.
    await page.keyboard.press("Escape");
    await expect(dialog).toHaveCount(0);
    await expect(door).toBeFocused();
  });
}

test("the buttons of the toast have a tap area 40px high on a phone, and the toast keeps its size, on the sheet and in the builder (ORC-578)", async ({
  page,
}) => {
  await openSheet(page, 390);
  await flagTab(page, "Gear & notes").click();
  await openPopup(page);
  await back(page).click();
  await row(page, "Torch").click();
  await popup(page).getByRole("button", { name: "Remove" }).click();
  const status = page.locator(".ui-toast-status");
  const undo = toast(page).getByRole("button", { name: "Undo" });
  const check = async () => {
    await expect(undo).toBeVisible();
    await expect.poll(() => status.evaluate((element) => element.getAnimations().length)).toBe(0);
    expect(await smallControls(toast(page))).toEqual([]);
    // One or two lines of text fit beside the buttons in the 80px of the note, with 2.4px more for a second line.
    expect((await status.boundingBox())!.height).toBeLessThan(84);
    expect((await undo.boundingBox())!.height).toBeCloseTo(40, 0);
  };
  await check();
  await undo.click();
  await page.keyboard.press("Escape");
  await page
    .getByRole("button", { name: "Edit", exact: true })
    .or(page.getByRole("link", { name: "Edit", exact: true }))
    .click();
  await openStep(page, "Equipment");
  const part = inventoryPart(page);
  await part.locator("[data-item-row]").filter({ hasText: "Torch" }).click();
  await part.getByRole("button", { name: "Remove" }).click();
  await check();
});

for (const width of [601, 650, 718]) {
  test(`the popup has two panes with no overflow at ${width}px`, async ({ page }) => {
    await openSheet(page, width);
    await flagTab(page, "Gear & notes").click();
    await openPopup(page);
    const dialog = popup(page);
    for (const name of ["Staff of Fire", "Wand of Web", "Plate", "Torch"]) {
      await row(page, name).first().click();
      await expect(dialog.getByRole("heading", { name, exact: true })).toBeVisible();
      await expect(dialog.locator("[data-pane=list]")).toBeVisible();
      await expectPhone(page, dialog);
    }
    await row(page, "Staff of Fire").first().click();
    await formLink(page).click();
    await expectPhone(page, dialog);
  });
}
