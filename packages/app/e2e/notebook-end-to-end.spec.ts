// The end-to-end pass of the notebook look (ORC-653, docs/design/notebook.md): the path of one user on one character.
// The user picks a tape, a color and a sticker in the builder, sees them on the sheet and on the Characters page, and
// turns the tape and the dots off in Preferences. The fine checks of each part are in the tests of the part.
import { expect, type Locator, type Page, test } from "@playwright/test";
import { builder, openFixture } from "./builder-helpers.ts";
import { dots, tab } from "./shell-helpers.ts";

/** Picks the option in the popup of one of the three buttons of Sheet style. */
async function pick(page: Page, label: string, option: string) {
  const button = builder(page).getByRole("button", { name: new RegExp(`^${label}`) });
  await expect(button).toHaveAccessibleName(`${label} Default`);
  await button.click();
  await page.getByRole("dialog", { name: label }).getByRole("radio", { name: option, exact: true }).click();
  await expect(button).toHaveAccessibleName(`${label} ${option}`);
}

/** The drawing of the tape at a place: the value of the CSS variable that the strips there show. */
const tapeAt = (place: Locator, variable = "--tape") => place.evaluate((element, name) => getComputedStyle(element).getPropertyValue(name), variable);

test("a tape, a color and a sticker from the builder are on the sheet and on the Characters page, and Preferences turns the tape and the dots off", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await openFixture(page, "wizard-5", "Description");

  // The picks show in the sample at once.
  const sample = builder(page).locator("[data-sheet-sample]");
  const defaultTape = await tapeAt(sample.locator(".ui-tape").first());
  await pick(page, "Tape pattern", "Leaves");
  const leaves = await tapeAt(sample.locator(".ui-tape").first());
  await pick(page, "Accent color", "Pink");
  await pick(page, "Sticker icon", "Paw");
  const pinkLeaves = await tapeAt(sample.locator(".ui-tape").first());
  expect(new Set([defaultTape, leaves, pinkLeaves]).size).toBe(3);

  // The sheet has them, also after a reload.
  const strips = page.locator("article .ui-tape");
  const sticker = page.locator('header [data-sticker="paw"]');
  await builder(page).getByRole("link", { name: "Go to the sheet" }).click();
  for (const reload of [false, true]) {
    if (reload) await page.reload();
    await expect(strips).toHaveCount(5);
    expect(await tapeAt(strips.first())).toBe(pinkLeaves);
    await expect(sticker).toHaveCSS("--sticker", "#f786b9");
  }

  // The row of the Characters page has them too.
  await tab(page, "Characters").click();
  const row = page.getByRole("listitem", { name: "Fimble Nackle" });
  await expect(row.locator('[data-sticker="paw"]')).toHaveCSS("--sticker", "#f786b9");
  const side = await tapeAt(row.locator(".ui-tape-side"), "--tape-side");
  // The tape color of Pink.
  expect(side).toContain("f7b3d2");

  // The tape and the dots go. The accent color stays on the sticker, and the Characters page keeps its tape.
  await tab(page, "Preferences").click();
  await expect(page.getByRole("checkbox", { name: "Show dotted background" })).toBeChecked();
  expect(await dots(page)).toBe(true);
  await page.getByRole("checkbox", { name: "Show dotted background" }).click();
  await page.getByRole("checkbox", { name: "Show tape accents on the character sheet" }).click();
  await expect.poll(() => dots(page)).toBe(false);
  await tab(page, "Characters").click();
  expect(await tapeAt(row.locator(".ui-tape-side"), "--tape-side")).toBe(side);
  expect(await dots(page)).toBe(false);
  await row.getByRole("link", { name: "Fimble Nackle" }).click();
  await expect(sticker).toHaveCSS("--sticker", "#f786b9");
  await expect(strips).toHaveCount(0);
  await expect(page.getByRole("group", { name: "Features & traits" }).locator(".ui-tab-row")).toHaveAttribute("data-line", "ink");
  expect(await dots(page)).toBe(false);
});
