// The Show AC for menu (ORC-325, ORC-557; docs/design/sheet-interactivity.md
// "The Show AC for menu", inventory.md "Equipped"): the Armor Class box opens
// the menu, whose entries are the rows of the table "AC by armor". A pick equips
// the pair of its row: the app writes worn-armor and wielded-shield, and the
// toast of an armor swap names the two items. A stored ac-pick of a saved
// character is read as the worn pair until the next armor change. A pick moves
// no part of the vitals panel or of the table.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, type Page, test } from "@playwright/test";
import { layoutOf, openWithValues, statusLine, storedValues, layout as vitalsLayout } from "./play-helpers.ts";

/** fighter-20: plate and a shield worn (AC 20), and six rows in the table "AC by armor". */
const FIGHTER = join(import.meta.dirname, "../../../fixtures/characters/fighter-20.strict.json");

const AC_PICK = "~:orc-alchemy.play/ac-pick";
const WORN_ARMOR = "~:orcpub.dnd.e5.character/worn-armor";
const WIELDED_SHIELD = "~:orcpub.dnd.e5.character/wielded-shield";
/** The values of a saved character with no worn pair; JSON leaves out an undefined value. */
const NO_WORN_PAIR = { [WORN_ARMOR]: undefined, [WIELDED_SHIELD]: undefined };

const acBox = (page: Page, ac: number) => page.getByRole("button", { name: `Armor class, ${ac}`, exact: true });
const anyAcBox = (page: Page) => page.getByRole("button", { name: /^Armor class, \d+$/ });
const menu = (page: Page) => page.getByRole("menu", { name: "Show AC for" });
/** A menu entry by its text and AC. The AC is a part of its name, after a space. */
const entry = (page: Page, text: string, ac: number) => menu(page).getByRole("menuitemradio", { name: `${text} ${ac}`, exact: true });
const table = (page: Page) => page.getByRole("table", { name: "Armor class options" });
/** The rows of the table as "✓ Plate + Shield worn 20 bold", from the text that shows. */
const tableRows = (page: Page) =>
  table(page)
    .locator("tbody tr")
    .evaluateAll((rows) =>
      rows.map((row) => {
        const cells = [...row.querySelectorAll("td")];
        const shown = (cell: Element | undefined) => cell?.querySelector("span > span:not([aria-hidden])")?.textContent ?? "";
        const tag = cells[1]?.querySelector(".uppercase")?.textContent ?? "";
        const bold = Number(getComputedStyle(cells[1]!).fontWeight) >= 600;
        return [cells[0]?.querySelector("[role=img]") ? "✓" : "", shown(cells[1]), tag, shown(cells[2]), bold ? "bold" : ""].filter(Boolean).join(" ");
      }),
    );
/** The layout of the table. The mark and the worn tag, after the name, are not parts: they go with the worn pair. */
const tableLayout = (page: Page) => layoutOf(table(page), "[role=img], [role=img] *, td > span.font-normal, td > span.font-normal *");

const phone = (page: Page) => (page.viewportSize()?.width ?? 1280) < 720;
/** On a phone, opens the tab of the vitals panel (Stats) or of the table (Gear & notes). */
async function tab(page: Page, name: "Stats" | "Gear & notes") {
  if (!phone(page)) return;
  await page.getByRole("tab", { name }).click();
  await expect(page.getByRole("tab", { name })).toHaveAttribute("aria-selected", "true");
}

async function openSheet(page: Page, values: Record<string, unknown> = {}) {
  await openWithValues(page, FIGHTER, values);
  await expect(anyAcBox(page)).toBeVisible();
}

/** Picks an entry of the menu with the mouse; the menu closes. */
async function pick(page: Page, from: number, text: string, ac: number) {
  await acBox(page, from).click();
  await entry(page, text, ac).click();
  await expect(menu(page)).toHaveCount(0);
}

const ENTRIES = ["Chain mail + Shield 18", "Chain mail 16", "Plate + Shield 20", "Plate 18", "Unarmored + Shield 15", "Unarmored 13"];
const WORN = ["Chain mail + Shield 18", "Chain mail 16", "✓ Plate + Shield worn 20 bold", "Plate 18", "Unarmored + Shield 15", "Unarmored 13"];

test("the box opens the menu Show AC for: each row of the table with its AC, and the row that shows is checked", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await openSheet(page);
  await acBox(page, 20).click();
  await expect(menu(page)).toBeVisible();
  await expect(menu(page).getByRole("menuitemradio")).toHaveText(ENTRIES);
  await expect(entry(page, "Plate + Shield", 20)).toHaveAttribute("aria-checked", "true");
  await expect(menu(page).getByRole("menuitemradio", { checked: true })).toHaveCount(1);
  await page.keyboard.press("Escape");
  await expect(menu(page)).toHaveCount(0);
  await expect(acBox(page, 20)).toBeFocused();
});

test("a pick equips its pair: the record gets worn-armor and wielded-shield, and the swap toast names the two items", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await openSheet(page);
  expect(await tableRows(page)).toEqual(WORN);
  const before = await storedValues(page);
  expect(before[AC_PICK]).toBeUndefined();

  await pick(page, 20, "Chain mail", 16);
  await expect(acBox(page, 16)).toHaveText("16Armor Class");
  await expect(statusLine(page)).toHaveText("Chain mail equipped in place of Plate.");
  await expect
    .poll(() => tableRows(page))
    .toEqual(["Chain mail + Shield 18", "✓ Chain mail worn 16 bold", "Plate + Shield 20", "Plate 18", "Unarmored + Shield 15", "Unarmored 13"]);
  // The whole record: only the worn pair changes, and no AC pick is written.
  await expect.poll(() => storedValues(page)).toEqual({ ...before, [WORN_ARMOR]: "~:chain-mail", [WIELDED_SHIELD]: "~:none" });

  await page.reload();
  await expect(acBox(page, 16)).toBeVisible();
  await acBox(page, 16).click();
  await expect(entry(page, "Chain mail", 16)).toHaveAttribute("aria-checked", "true");
  await expect(menu(page).getByRole("menuitemradio", { checked: true })).toHaveCount(1);
  // No armor takes the place of another one, thus no toast.
  await entry(page, "Unarmored + Shield", 15).click();
  await expect(acBox(page, 15)).toBeVisible();
  await expect.poll(() => storedValues(page)).toEqual({ ...before, [WORN_ARMOR]: "~:none", [WIELDED_SHIELD]: "~:shield" });
  await expect(statusLine(page)).toHaveText("");

  await pick(page, 15, "Plate + Shield", 20);
  await expect(acBox(page, 20)).toBeVisible();
  await expect.poll(() => storedValues(page)).toEqual({ ...before, [WORN_ARMOR]: "~:plate", [WIELDED_SHIELD]: "~:shield" });
  expect(await tableRows(page)).toEqual(WORN);
});

test("a pick with no swap takes the status text away; a pick with a swap shows its toast in place of it", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await openSheet(page);
  await page.getByRole("button", { name: /^Hit points, / }).click();
  const popup = page.getByRole("dialog", { name: "Hit points" });
  await popup.getByRole("textbox", { name: "Amount" }).fill("5");
  await popup.getByRole("button", { name: "Damage", exact: true }).click();
  await expect(popup).toHaveCount(0);
  await expect(statusLine(page)).toHaveText("5 damage.");
  await pick(page, 20, "Plate", 18);
  await expect(acBox(page, 18)).toBeVisible();
  await expect(statusLine(page)).toHaveText("");
  await page.getByRole("button", { name: /^Hit points, / }).click();
  await popup.getByRole("textbox", { name: "Amount" }).fill("2");
  await popup.getByRole("button", { name: "Heal", exact: true }).click();
  await expect(statusLine(page)).toHaveText("2 healed.");
  await pick(page, 18, "Chain mail + Shield", 18);
  await expect(statusLine(page)).toHaveText("Chain mail equipped in place of Plate.");
});

test("a stored AC pick with no worn pair reads as the worn pair, and goes at the next armor change", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await openSheet(page, { ...NO_WORN_PAIR, [AC_PICK]: { "~:armor": "~:plate", "~:shield": null } });
  await expect(acBox(page, 18)).toBeVisible();
  expect(await tableRows(page)).toEqual([
    "Chain mail + Shield 18",
    "Chain mail 16",
    "Plate + Shield 20",
    "✓ Plate worn 18 bold",
    "Unarmored + Shield 15",
    "Unarmored 13",
  ]);
  await acBox(page, 18).click();
  await expect(entry(page, "Plate", 18)).toHaveAttribute("aria-checked", "true");
  await page.keyboard.press("Escape");
  const before = await storedValues(page);
  expect(before[AC_PICK]).toEqual({ "~:armor": "~:plate", "~:shield": null });

  await pick(page, 18, "Plate + Shield", 20);
  await expect(acBox(page, 20)).toBeVisible();
  const { [AC_PICK]: _, ...rest } = before;
  await expect.poll(() => storedValues(page)).toEqual({ ...rest, [WORN_ARMOR]: "~:plate", [WIELDED_SHIELD]: "~:shield" });
  expect(await tableRows(page)).toEqual(WORN);
});

test("a stored pair that is not in the table is ignored with no message: the best AC shows", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await openSheet(page, { ...NO_WORN_PAIR, [AC_PICK]: { "~:armor": "~:leather", "~:shield": null } });
  await expect(acBox(page, 20)).toBeVisible();
  await expect
    .poll(async () => (await tableRows(page)).filter((row) => row.startsWith("✓ ")))
    .toEqual([expect.stringMatching(/^✓ Plate \+ Shield .*20 bold$/)]);
  await expect(statusLine(page)).toHaveText("");
  await expect(page.getByRole("alert")).toHaveCount(0);
  await acBox(page, 20).click();
  await expect(entry(page, "Plate + Shield", 20)).toHaveAttribute("aria-checked", "true");
});

test("the table marks: the check mark is an image with a name, the worn tag, and the bold row", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await openSheet(page, { [WIELDED_SHIELD]: "~:none" });
  await expect(acBox(page, 18)).toBeVisible();
  await expect(table(page).getByRole("img", { name: "Shows in the Armor Class box" })).toHaveCount(1);
  await expect(table(page).getByRole("row", { name: "Shows in the Armor Class box Plate worn 18" })).toBeVisible();
  expect(await tableRows(page)).toEqual([
    "Chain mail + Shield 18",
    "Chain mail 16",
    "Plate + Shield 20",
    "✓ Plate worn 18 bold",
    "Unarmored + Shield 15",
    "Unarmored 13",
  ]);
});

test("the worn pair of a pick stays in an export and shows after an import", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await openSheet(page);
  await pick(page, 20, "Plate", 18);
  await expect(acBox(page, 18)).toBeVisible();
  const downloading = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export", exact: true }).click();
  const text = readFileSync(await (await downloading).path(), "utf8");
  const file = JSON.stringify(JSON.parse(text));
  expect(file).toContain(`"${WORN_ARMOR}":"~:plate"`);
  expect(file).toContain(`"${WIELDED_SHIELD}":"~:none"`);
  expect(file).not.toContain(AC_PICK);
  await page.goto("/import");
  await page.getByLabel("Import character file").setInputFiles(await (await downloading).path());
  await expect(page).toHaveURL(/\/sheet\/[0-9a-f-]+$/);
  await expect(acBox(page, 18)).toBeVisible();
  expect(await tableRows(page)).toContain("✓ Plate worn 18 bold");
});

test("the keyboard: Enter opens the menu, the arrow keys move, Enter picks, and the focus goes back to the box", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await openSheet(page);
  // Until the data of the items loads, the entries are disabled and take no focus.
  await acBox(page, 20).click();
  await expect(entry(page, "Plate", 18)).toBeEnabled();
  await page.keyboard.press("Escape");
  await expect(menu(page)).toHaveCount(0);
  await acBox(page, 20).focus();
  await expect(acBox(page, 20)).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(entry(page, "Chain mail + Shield", 18)).toBeFocused();
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("ArrowDown");
  await expect(entry(page, "Plate", 18)).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(menu(page)).toHaveCount(0);
  await expect(acBox(page, 18)).toBeFocused();
  await expect.poll(async () => (await storedValues(page))[WIELDED_SHIELD]).toBe("~:none");
  // The keyboard focus shows the inset ring of the box, as on the Hit dice box, in place of the focus outline.
  await page.mouse.move(0, 0);
  expect(
    await acBox(page, 18).evaluate((box) => [
      box.matches(":focus-visible"),
      getComputedStyle(box).boxShadow.includes("inset"),
      getComputedStyle(box).outlineStyle,
    ]),
  ).toEqual([true, true, "none"]);
});

for (const width of [1280, 390]) {
  test(`at ${width}px a pick moves no part of the vitals panel or of the table, and the menu fits the page`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 });
    await openSheet(page);
    await page.mouse.move(0, 0);
    const vitals = await vitalsLayout(page);
    await tab(page, "Gear & notes");
    const rows = await tableLayout(page);
    await tab(page, "Stats");

    await acBox(page, 20).click();
    await expect(menu(page)).toBeVisible();
    const box = (await menu(page).boundingBox())!;
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(width);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    await entry(page, "Unarmored", 13).click();
    await expect(acBox(page, 13)).toBeVisible();
    await page.mouse.move(0, 0);
    expect(await vitalsLayout(page), "the vitals panel").toEqual(vitals);
    await tab(page, "Gear & notes");
    await expect.poll(() => tableRows(page)).toContain("✓ Unarmored worn 13 bold");
    expect(await tableLayout(page), "the table").toEqual(rows);
  });
}
