// The Level up popup from the sheet, and from a class block of the builder (ORC-601), to the stored character (ORC-600, docs/design/level-up.md).
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, type Locator, type Page, test } from "@playwright/test";
import { builder, newCharacter, openFixture, openStep, stepButton } from "./builder-helpers.ts";

type Node = { "~:orcpub.entity.strict/key": string; [part: string]: unknown };
const KEY = "~:orcpub.entity.strict/key";
const part = (node: object, list: "selections" | "options") => (node as Record<string, Node[]>)[`~:orcpub.entity.strict/${list}`];

/** Imports the fixture character, with one class, and opens its sheet: "Barbarian 4". With `less`, without its last level. */
async function importFixture(page: Page, fixture: string, sheet: string, { less }: { less: boolean }) {
  const entity = JSON.parse(readFileSync(join(import.meta.dirname, `../../../fixtures/characters/${fixture}.strict.json`), "utf8"));
  const [only] = part(part(entity, "selections").find((selection) => selection[KEY] === "~:class")!, "options");
  if (less) part(part(only, "selections").find((selection) => selection[KEY] === "~:levels")!, "options").pop();
  await page.goto("/import");
  await page
    .getByLabel("Import character file")
    .setInputFiles({ name: `${fixture}.json`, mimeType: "application/json", buffer: Buffer.from(JSON.stringify(entity)) });
  await expect(page.getByText(new RegExp(`^${sheet}\\b`)).first()).toBeVisible();
}

const openBarbarian4 = (page: Page) => importFixture(page, "barbarian-5", "Barbarian 4", { less: true });
/** The Fighter 20 of the fixtures on its sheet. With 19, without its last level. */
const openFighter = (page: Page, level: 19 | 20) => importFixture(page, "fighter-20", `Fighter ${level}`, { less: level === 19 });

const hitPoints = (page: Page) => page.getByRole("button", { name: /^Hit points, / });

for (const [device, width, height] of [
  ["a desktop", 1280, 900],
  ["a phone", 390, 844],
] as const)
  test(`on ${device}, a Barbarian 4 levels up from the sheet: the stored character is a Barbarian 5 with the hit points that the page showed`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height });
    await openBarbarian4(page);
    const button = page.getByRole("button", { name: "Level up", exact: true });
    await button.click();
    const popup = page.getByRole("dialog", { name: "Level up: Barbarian 5" });
    await expect(popup.getByRole("heading", { name: "Class", exact: true })).toBeFocused();
    await expect(popup.getByRole("button", { name: "Barbarian Level 4 to 5" })).toHaveAttribute("aria-pressed", "true");
    const size = await popup.boundingBox();
    expect(size).toMatchObject(width === 390 ? { x: 0, y: 0, width, height } : { width: 720, height: 640 });

    await popup.getByRole("button", { name: "Next: Hit points" }).click();
    await popup.getByRole("button", { name: "Roll or type" }).click();
    await popup.getByRole("textbox", { name: "Hit points from the d12" }).fill("11");
    const shown = await popup.getByRole("group", { name: "Hit point maximum" }).textContent();
    const maximum = /(\d+)$/.exec(shown!.trim())![1];

    await popup.getByRole("button", { name: "Next: Summary" }).click();
    await expect(popup.getByRole("heading", { name: "Summary", exact: true })).toBeFocused();
    // The popup has one size on each page.
    expect(await popup.boundingBox()).toEqual(size);
    await popup.getByRole("button", { name: "Level up", exact: true }).click();
    await expect(popup).toBeHidden();
    await expect(button).toBeFocused();
    await expect(page.getByText(/^Barbarian 5\b/).first()).toBeVisible();
    await expect(hitPoints(page)).toHaveAccessibleName(new RegExp(`\\b${maximum}\\b`));

    // The move to the list saves the record; the reload drops what is in memory.
    await page.getByRole("link", { name: "Back to List" }).click();
    await page.reload();
    await page.getByRole("link", { name: "Korga Stormhide" }).click();
    await expect(page.getByText(/^Barbarian 5\b/).first()).toBeVisible();
    await expect(hitPoints(page)).toHaveAccessibleName(new RegExp(`\\b${maximum}\\b`));
  });

test("on a phone, each control of the pages Class choices, ASI or Feat, Spells and Summary is 40px high or more", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  /** Opens the page of the popup from its rail, and checks the buttons that show. */
  const check = async (popup: Locator, name: string) => {
    await popup.getByRole("navigation", { name: "Pages" }).getByRole("button", { name }).click();
    await expect(popup.getByRole("heading", { name, exact: true })).toBeFocused();
    const buttons = popup.locator(".ui-modal-body").getByRole("button");
    await expect(buttons.first()).toBeVisible();
    const low = await buttons.evaluateAll((all) =>
      all.filter((button) => button.getClientRects().length > 0 && button.getBoundingClientRect().height < 40).map((button) => button.outerHTML),
    );
    expect(low).toEqual([]);
  };
  const openPopup = async () => {
    await levelUp(page).click();
    return page.getByRole("dialog", { name: /^Level up: / });
  };
  const open = async (fixture: string, sheet: string) => {
    await importFixture(page, fixture, sheet, { less: false });
    return openPopup();
  };
  await check(await open("wizard-1", "Wizard 1"), "Class choices");
  const fighter = await open("fighter-11", "Fighter 11");
  await check(fighter, "ASI or Feat");
  await fighter.getByRole("button", { name: "Ability Score Improvement" }).click();
  await expect(fighter.getByRole("button", { name: "Increase Charisma" })).toBeVisible();
  await check(fighter, "ASI or Feat");
  await fighter.getByRole("button", { name: "Feat", exact: true }).click();
  await expect(fighter.getByRole("region", { name: /^Feats/ })).toBeVisible();
  await check(fighter, "ASI or Feat");
  // Some of its homebrew is not in the app, so the import page lists the character.
  await page.goto("/import");
  await page.getByLabel("Import character file").setInputFiles(join(import.meta.dirname, "../../../fixtures/characters/warlock-10-drow.strict.json"));
  await page.getByRole("button", { name: "Unnamed character", exact: true }).click();
  const warlock = await openPopup();
  await check(warlock, "Spells");
  await expect(warlock.getByRole("region", { name: /^Replace an invocation/ })).toBeVisible();
  // The spellcasting of a second class has a long text.
  await warlock.getByRole("navigation", { name: "Pages" }).getByRole("button", { name: "Class", exact: true }).click();
  await warlock.getByRole("button", { name: "Multiclass" }).click();
  await warlock.getByRole("button", { name: /^Bard/ }).click();
  await page.getByRole("button", { name: "Choose Bard" }).click();
  const bard = page.getByRole("dialog", { name: "Level up: Bard 1, a new class" });
  await check(bard, "Summary");
  await expect(bard.getByRole("button", { name: "Show all of Spellcasting" })).toBeVisible();
});

test("in a low window, Next opens the next page at its top; a reload with the popup open drops the draft", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 320 });
  await openBarbarian4(page);
  await page.getByRole("button", { name: "Level up", exact: true }).click();
  const popup = page.getByRole("dialog", { name: "Level up: Barbarian 5" });
  await popup.getByRole("button", { name: "Next: Hit points" }).click();
  const body = popup.locator(".ui-modal-body");
  await body.evaluate((element) => element.scrollTo({ top: element.scrollHeight }));
  expect(await body.evaluate((element) => element.scrollTop)).toBeGreaterThan(0);
  await popup.getByRole("button", { name: "Next: Summary" }).click();
  await expect(popup.getByRole("heading", { name: "Summary", exact: true })).toBeFocused();
  expect(await body.evaluate((element) => element.scrollTop)).toBe(0);

  await page.reload();
  await expect(page.getByText(/^Barbarian 4\b/).first()).toBeVisible();
  await expect(page.getByRole("dialog")).toHaveCount(0);
});

test("the player levels up a Barbarian 4 from its class block: the step Class stays open, and the stored character is a Barbarian 5", async ({ page }) => {
  await openBarbarian4(page);
  await page.getByRole("link", { name: "Edit", exact: true }).click();
  await openStep(page, "Class");
  const button = builder(page).getByRole("button", { name: "Level up Barbarian" });
  await button.click();
  const popup = page.getByRole("dialog", { name: "Level up: Barbarian 5" });
  await expect(popup.getByRole("heading", { name: "Hit points", exact: true })).toBeFocused();
  const steps = popup.getByRole("navigation", { name: "Pages" }).getByRole("button");
  await expect(steps).toHaveCount(2);
  // Back opens the page Class, which then stays in the rail.
  await popup.getByRole("button", { name: "Back" }).click();
  await expect(popup.getByRole("heading", { name: "Class", exact: true })).toBeFocused();
  await popup.getByRole("button", { name: "Next: Hit points" }).click();
  await expect(steps).toHaveCount(3);
  await popup.getByRole("button", { name: "Average" }).click();
  await popup.getByRole("button", { name: "Next: Summary" }).click();
  await popup.getByRole("button", { name: "Level up", exact: true }).click();

  await expect(popup).toBeHidden();
  await expect(button).toBeFocused();
  await expect(page).toHaveURL(/#class$/);
  await expect(stepButton(page, "Class")).toHaveAttribute("aria-current", "step");
  await expect(builder(page).getByRole("textbox", { name: "Barbarian level", exact: true })).toHaveValue("5");
  await page.getByRole("link", { name: "Done" }).click();
  await page.reload();
  await expect(page.getByText(/^Barbarian 5\b/).first()).toBeVisible();
});

// The disabled button and its tooltip (ORC-602).

const HIGHEST_LEVEL = "You cannot level up: level 20 is the highest level.";
const NO_CLASS = "You cannot level up: choose a class in the character builder first.";
const levelUp = (page: Page) => page.getByRole("button", { name: "Level up", exact: true });
const tooltip = (page: Page) => page.locator(".ui-tooltip");

/** Checks the place of the tooltip: under the button, inside the window, at most 260px wide, on top of the page. */
async function expectUnder(page: Page, button: Locator) {
  const box = (await tooltip(page).boundingBox())!;
  const above = (await button.boundingBox())!;
  expect(box.y).toBeGreaterThanOrEqual(above.y + above.height);
  expect(box.y - above.y - above.height).toBeLessThan(10);
  expect(box.width).toBeLessThanOrEqual(260);
  expect(box.x).toBeGreaterThanOrEqual(0);
  expect(box.x + box.width).toBeLessThanOrEqual(page.viewportSize()!.width);
  const onTop = await tooltip(page).evaluate((element) => {
    const { x, y, width, height } = element.getBoundingClientRect();
    return document.elementFromPoint(x + width / 2, y + height / 2) === element;
  });
  expect(onTop).toBe(true);
}

test("given a character at level 20, when the pointer is on Level up, then the tooltip says that level 20 is the highest level, and a click opens nothing", async ({
  page,
}) => {
  await openFighter(page, 20);
  const button = levelUp(page);
  await expect(button).toBeDisabled();
  await expect(button).toHaveAccessibleDescription(HIGHEST_LEVEL);
  await expect(tooltip(page)).toHaveCount(0);
  const height = await page.evaluate(() => document.documentElement.scrollHeight);
  await button.hover({ force: true });
  await expect(tooltip(page)).toHaveText(HIGHEST_LEVEL);
  await expectUnder(page, button);
  expect(await page.evaluate(() => document.documentElement.scrollHeight)).toBe(height);
  await button.click({ force: true });
  await expect(page.getByRole("dialog")).toHaveCount(0);

  // The mouse can go on to the tooltip. Away from both, it hides.
  const box = (await tooltip(page).boundingBox())!;
  await page.mouse.move(box.x + 20, box.y + box.height / 2, { steps: 10 });
  await expect(tooltip(page)).toBeVisible();
  await page.mouse.move(5, 5);
  await expect(tooltip(page)).toHaveCount(0);
});

test("when the disabled button gets the keyboard focus, then the tooltip shows, and Escape hides it", async ({ page }) => {
  await openFighter(page, 20);
  const button = levelUp(page);
  await page.getByRole("button", { name: "Rest", exact: true }).focus();
  await page.keyboard.press("Tab");
  await expect(button).toBeFocused();
  await expect(tooltip(page)).toHaveText(HIGHEST_LEVEL);
  await page.keyboard.press("Enter");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.keyboard.press("Escape");
  await expect(tooltip(page)).toHaveCount(0);
  await expect(button).toBeFocused();
  // The next Tab goes on to the next control.
  await page.keyboard.press("Tab");
  await expect(page.getByRole("link", { name: "Edit", exact: true })).toBeFocused();
  await page.keyboard.press("Shift+Tab");
  await expect(tooltip(page)).toBeVisible();
  await page.keyboard.press("Tab");
  await expect(tooltip(page)).toHaveCount(0);
});

test.describe("on a phone with a touch screen", () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  test("given a character with no class, when the user taps Level up, then the tooltip says to choose a class first, and a tap elsewhere hides it", async ({
    page,
  }) => {
    await newCharacter(page);
    await page.getByRole("link", { name: "Done" }).tap();
    const button = levelUp(page);
    await expect(button).toHaveAccessibleDescription(NO_CLASS);
    await button.tap({ force: true });
    await expect(tooltip(page)).toHaveText(NO_CLASS);
    await expectUnder(page, button);
    await expect(page.getByRole("dialog")).toHaveCount(0);
    // A tap on the tooltip hides it too, and does not go to a control under it.
    const box = (await tooltip(page).boundingBox())!;
    const url = page.url();
    await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
    await expect(tooltip(page)).toHaveCount(0);
    expect(page.url()).toBe(url);
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await button.tap({ force: true });
    await expect(tooltip(page)).toBeVisible();
    await page.touchscreen.tap(200, 800);
    await expect(tooltip(page)).toHaveCount(0);
  });

  test("given a character at level 20, when the user taps Level up in a class block, then the tooltip says that level 20 is the highest level", async ({
    page,
  }) => {
    await openFixture(page, "fighter-20", "Class");
    const button = builder(page).getByRole("button", { name: "Level up Fighter", exact: true });
    await expect(button).toHaveAccessibleDescription(HIGHEST_LEVEL);
    await button.tap({ force: true });
    await expect(tooltip(page)).toHaveText(HIGHEST_LEVEL);
    await expectUnder(page, button);
  });
});

for (const way of ["the mouse", "the keyboard"] as const)
  test(`when a Fighter 19 levels up to 20 with ${way}, then the focus is on Level up, which is disabled`, async ({ page }) => {
    await openFighter(page, 19);
    const act = async (button: Locator) => {
      if (way === "the mouse") return button.click();
      await button.focus();
      await page.keyboard.press("Enter");
    };
    await act(levelUp(page));
    const popup = page.getByRole("dialog", { name: "Level up: Fighter 20" });
    await act(popup.getByRole("button", { name: "Next: Hit points" }));
    await act(popup.getByRole("button", { name: "Next: Summary" }));
    await act(popup.getByRole("button", { name: "Level up", exact: true }));
    await expect(popup).toBeHidden();
    await expect(levelUp(page)).toBeFocused();
    await expect(levelUp(page)).toBeDisabled();
    // The keyboard focus shows the reason at once. After a click, nothing covers the page.
    await expect(tooltip(page)).toHaveCount(way === "the keyboard" ? 1 : 0);
  });
