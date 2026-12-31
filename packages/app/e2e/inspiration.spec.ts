// The Inspiration box and the ability highlight of the left column (ORC-324,
// docs/design/sheet-interactivity.md "Inspiration" and "Ability highlight"):
// set and remove inspiration, its stored record, and no rest changes it; the
// skills of an ability on hover, focus and a kept click; and neither moves any
// part of the left column.
import { join } from "node:path";
import { expect, type Locator, type Page, test } from "@playwright/test";
import { layoutOf, openWithValues, storedPlay } from "./play-helpers.ts";

/** wizard-5: 5 d6, 32 hit points; Arcane Recovery (Dawn), so the Rest menu has Dawn. */
const WIZARD = join(import.meta.dirname, "../../../fixtures/characters/wizard-5.strict.json");

const INSPIRATION = "~:orc-alchemy.play/inspiration";

const inspiration = (page: Page) => page.getByRole("button", { name: "Inspiration", exact: true });
const ability = (page: Page, name: string) => page.getByRole("button", { name: `${name}: highlight the save and skills` });
/** The names of the skill lines with the highlight, as "Insight". The saving throw line of the ability has it too (ORC-485). */
const highlighted = (page: Page) =>
  page
    .getByRole("group", { name: "Skills" })
    .locator("li[data-highlight]")
    .evaluateAll((lines) => lines.map((line) => line.textContent!.replace(/^\S+ (.*) \S+$/, "$1")));
/** The abilities part of the left column: the ability boxes, Inspiration, Proficiency Bonus, the saving throws and the skills. */
const leftColumn = (page: Page) =>
  page
    .locator(".ui-panel")
    .filter({ has: ability(page, "Strength") })
    .locator("..");
/** The layout of the left column. The mark in the Inspiration box is not a part: it comes and goes. */
const layout = (page: Page) => layoutOf(leftColumn(page), ".ui-small-box-value *");

/** Opens the sheet; on a phone, the Stats tab shows the left column. */
async function openSheet(page: Page, values: Record<string, unknown> = {}) {
  await openWithValues(page, WIZARD, values);
  if ((page.viewportSize()?.width ?? 1280) < 720) await expect(page.getByRole("tab", { name: "Stats" })).toHaveAttribute("aria-selected", "true");
  await expect(inspiration(page)).toBeVisible();
}

/** Moves the mouse off the sheet and takes the focus off the focused element. */
async function away(page: Page) {
  await page.mouse.move(0, 0);
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
}

test("a click on the Inspiration box sets inspiration and shows the mark; a second click removes it; the record keeps it after a reload", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await openSheet(page);
  await expect(inspiration(page)).toHaveAttribute("aria-pressed", "false");
  await expect(inspiration(page)).toHaveText("Inspiration");
  await expect(inspiration(page).locator("svg")).toHaveCount(0);
  const before = await storedPlay(page);
  expect(before.inspiration).toBe(false);
  await inspiration(page).click();
  await expect(inspiration(page)).toHaveAttribute("aria-pressed", "true");
  await expect(inspiration(page)).toHaveText("Inspiration");
  await expect(inspiration(page).locator('svg[data-sticker="star-card"]')).toBeVisible();
  await expect(inspiration(page).locator("svg")).toHaveCount(1);
  // The whole record: the click adds only inspiration.
  await expect.poll(() => storedPlay(page)).toEqual({ ...before, inspiration: true });
  await page.reload();
  await expect(inspiration(page)).toHaveAttribute("aria-pressed", "true");
  await inspiration(page).click();
  await expect(inspiration(page)).toHaveAttribute("aria-pressed", "false");
  await expect.poll(() => storedPlay(page)).toEqual(before);
  await page.reload();
  await expect(inspiration(page)).toHaveAttribute("aria-pressed", "false");
  // Space on the focused box sets it too.
  await inspiration(page).focus();
  await expect(inspiration(page)).toBeFocused();
  await page.keyboard.press("Space");
  await expect(inspiration(page)).toHaveAttribute("aria-pressed", "true");
});

test("no rest changes inspiration: Short rest, Dawn and Long rest", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  // A spent Dawn use, so that Dawn is not disabled (ORC-486).
  await openSheet(page, {
    [INSPIRATION]: true,
    "~:orcpub.dnd.e5.character/current-hit-points": 9,
    "~:orc-alchemy.play/uses-spent": { "~:orcpub.dnd.e5.units/day": { "Arcane Recovery": 1 } },
  });
  // Dawn before Long rest: a long rest gives the Dawn use back, and then Dawn is disabled.
  for (const rest of ["Short rest", "Dawn recharge", "Long rest"]) {
    await page.getByRole("button", { name: "Rest", exact: true }).click();
    await page.getByRole("menuitem", { name: rest }).click();
    const dialog = page.getByRole("dialog", { name: rest });
    await dialog.getByRole("button", { name: "Finish" }).click();
    await expect(dialog).toHaveCount(0);
    await expect(inspiration(page), `after ${rest}`).toHaveAttribute("aria-pressed", "true");
    await expect.poll(async () => (await storedPlay(page)).inspiration, `after ${rest}`).toBe(true);
  }
});

test("a hover or the focus on an ability box highlights only the saving throw and the skills of its ability", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await openSheet(page);
  expect(await highlighted(page)).toEqual([]);
  await ability(page, "Wisdom").hover();
  await expect.poll(() => highlighted(page)).toEqual(["Animal Handling", "Insight", "Medicine", "Perception", "Survival"]);
  // The saving throw of the ability has the highlight too (ORC-485), and the rest of the sheet has none.
  await expect(page.getByRole("group", { name: "Saving Throws" }).locator("li[data-highlight]")).toHaveText(["+4 Wisdom"]);
  await expect(page.locator("[data-highlight]")).toHaveCount(6);
  await page.mouse.move(0, 0);
  await expect.poll(() => highlighted(page)).toEqual([]);
  // The keyboard focus shows the skills; the focus that moves on takes them. Two clicks on Dexterity give it the focus
  // with no highlight, then Shift+Tab moves the focus to Strength, as a focus from the keyboard.
  await ability(page, "Dexterity").click();
  await ability(page, "Dexterity").click();
  await page.mouse.move(0, 0);
  await expect(ability(page, "Dexterity")).toHaveAttribute("aria-pressed", "false");
  await expect.poll(() => highlighted(page)).toEqual([]);
  await page.keyboard.press("Shift+Tab");
  await expect(ability(page, "Strength")).toBeFocused();
  await expect.poll(() => highlighted(page)).toEqual(["Athletics"]);
  await page.keyboard.press("Tab");
  await expect(ability(page, "Dexterity")).toBeFocused();
  await expect.poll(() => highlighted(page)).toEqual(["Acrobatics", "Sleight of Hand", "Stealth"]);
  await away(page);
  await expect.poll(() => highlighted(page)).toEqual([]);
  // Constitution has no skill, so it shows nothing.
  await ability(page, "Constitution").hover();
  await page.waitForTimeout(100);
  expect(await highlighted(page)).toEqual([]);
});

/** The colors of a line with the ability highlight: its stroke, and its text and square with the colors of the page. */
const lineColors = (line: Locator) =>
  line.evaluate((element) => {
    const [square, text] = element.children;
    const color = (token: string) => {
      const probe = document.createElement("span");
      probe.style.color = `var(${token})`;
      document.body.append(probe);
      const value = getComputedStyle(probe).color;
      probe.remove();
      return value;
    };
    return {
      stroke: getComputedStyle(text, "::before").backgroundImage,
      text: getComputedStyle(text.firstElementChild!).color,
      line: getComputedStyle(element).backgroundImage,
      square: getComputedStyle(square, "::before").backgroundImage,
      ink: color("--ink"),
      muted: color("--ink-muted"),
    };
  });

for (const theme of ["light", "dark"] as const) {
  test(`in the ${theme} theme the highlighter is behind the text only, and the text keeps the ink of the page (ORC-647)`, async ({ page }) => {
    await page.addInitScript((theme) => localStorage.setItem("theme", theme), theme);
    await page.setViewportSize({ width: 1280, height: 900 });
    await openSheet(page);
    // The wizard has proficiency in Insight, and not in Survival. Proficiency alone gives no stroke.
    const line = (name: string) => page.getByRole("group", { name: "Skills" }).locator("li").filter({ hasText: name });
    await expect(line("Insight").getByRole("img", { name: "Proficient" })).toBeVisible();
    expect((await lineColors(line("Insight"))).stroke).toBe("none");
    await ability(page, "Wisdom").hover();
    await expect.poll(() => highlighted(page)).toContain("Insight");
    const [proficient, other] = [await lineColors(line("Insight")), await lineColors(line("Survival"))];
    for (const { stroke, line, square } of [proficient, other]) {
      expect(stroke).toContain("linear-gradient");
      expect([line, square]).toEqual(["none", "none"]);
    }
    expect(proficient.text).toBe(proficient.ink);
    // The muted ink of the page is too light on the stroke.
    expect(other.text).not.toBe(other.muted);
    // The pointer on Dexterity: its saving throw and its three skills have the stroke.
    await ability(page, "Dexterity").hover();
    const lit = page.locator("li[data-highlight]");
    await expect(lit).toHaveText([/Dexterity$/, /Acrobatics/, /Sleight of Hand/, /Stealth/]);
    for (const line of await lit.all()) expect((await lineColors(line)).stroke).toContain("linear-gradient");
  });
}

test("a click keeps the highlight; a second click on the same ability removes it; a click on another ability moves it; nothing saves it", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await openSheet(page);
  const before = await storedPlay(page);
  await ability(page, "Wisdom").click();
  await expect(ability(page, "Wisdom")).toHaveAttribute("aria-pressed", "true");
  await page.mouse.move(0, 0);
  await expect.poll(() => highlighted(page)).toEqual(["Animal Handling", "Insight", "Medicine", "Perception", "Survival"]);
  await ability(page, "Intelligence").click();
  await page.mouse.move(0, 0);
  await expect(ability(page, "Wisdom")).toHaveAttribute("aria-pressed", "false");
  await expect(ability(page, "Intelligence")).toHaveAttribute("aria-pressed", "true");
  await expect.poll(() => highlighted(page)).toEqual(["Arcana", "History", "Investigation", "Nature", "Religion"]);
  // The second click removes it at once, under the mouse and with the focus on the box.
  await ability(page, "Intelligence").click();
  await expect(ability(page, "Intelligence")).toHaveAttribute("aria-pressed", "false");
  await expect.poll(() => highlighted(page)).toEqual([]);
  await expect(ability(page, "Intelligence")).toBeFocused();
  await page.mouse.move(0, 0);
  expect(await highlighted(page)).toEqual([]);
  // The focus that a click gives shows nothing: the box keeps the focus, and the highlight stays off.
  await page.waitForTimeout(100);
  expect(await highlighted(page)).toEqual([]);
  // Space keeps it too.
  await page.keyboard.press("Tab");
  await page.keyboard.press("Tab");
  await expect(ability(page, "Charisma")).toBeFocused();
  await expect.poll(() => highlighted(page)).toEqual(["Deception", "Intimidation", "Performance", "Persuasion"]);
  await page.keyboard.press("Space");
  await expect(ability(page, "Charisma")).toHaveAttribute("aria-pressed", "true");
  await away(page);
  await expect.poll(() => highlighted(page)).toEqual(["Deception", "Intimidation", "Performance", "Persuasion"]);
  // The highlight is not play state: the record does not change, and a reload shows none.
  expect(await storedPlay(page)).toEqual(before);
  await page.reload();
  await expect(inspiration(page)).toBeVisible();
  await expect(ability(page, "Charisma")).toHaveAttribute("aria-pressed", "false");
  expect(await highlighted(page)).toEqual([]);
});

test("the star lands with a short slap when the player turns it on, and not when the sheet opens or with reduced motion", async ({ page }) => {
  await openSheet(page, { [INSPIRATION]: true });
  const animation = () =>
    inspiration(page)
      .locator("svg")
      .evaluate((star) => getComputedStyle(star).animationName);
  expect(await animation()).toBe("none");
  await inspiration(page).click();
  await expect(inspiration(page).locator("svg")).toHaveCount(0);
  await inspiration(page).click();
  expect(await animation()).toBe("ui-slap");
  await page.emulateMedia({ reducedMotion: "reduce" });
  expect(await animation()).toBe("none");
});

for (const width of [1280, 390]) {
  test(`at ${width}px the mark and the highlight move no part of the left column`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await openSheet(page);
    await away(page);
    const before = await layout(page);
    await inspiration(page).click();
    await expect(inspiration(page)).toHaveAttribute("aria-pressed", "true");
    await away(page);
    expect(await layout(page), "with the mark").toEqual(before);
    await ability(page, "Dexterity").click();
    await away(page);
    await expect.poll(() => highlighted(page)).toEqual(["Acrobatics", "Sleight of Hand", "Stealth"]);
    expect(await layout(page), "with the highlight").toEqual(before);
    await ability(page, "Wisdom").hover();
    await expect(ability(page, "Wisdom")).toHaveAttribute("aria-pressed", "false");
    await expect.poll(() => highlighted(page)).toContain("Insight");
    expect(await layout(page), "with the hover").toEqual(before);
  });
}
