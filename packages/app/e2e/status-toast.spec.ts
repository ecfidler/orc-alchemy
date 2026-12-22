// The status toast of the sheet page (ORC-326, docs/design/sheet-interactivity.md
// "The status toast"): the text of the last action and the concentration note
// show at the top of the screen (ORC-578), and take no space in the sheet. A text that
// comes and goes moves nothing, and the vitals panel keeps no empty space for it.
import { join } from "node:path";
import { expect, type Page, test } from "@playwright/test";
import { concentrationNote, layoutOf, openWithValues, pauseClock, statusLine, toast, vitals } from "./play-helpers.ts";

/** fighter-5: 54 hit points, 40 of them stored as current. */
const FIGHTER = join(import.meta.dirname, "../../../fixtures/characters/fighter-5.strict.json");
/** Life cleric 9: Bless needs concentration; 4 1st-level slots. */
const CLERIC = join(import.meta.dirname, "life-cleric-9.strict.json");
const CONCENTRATION = "~:orc-alchemy.play/concentration";

const SIZES = [
  ["desktop", 1280, 900],
  ["phone", 390, 844],
] as const;

const hitPoints = (page: Page) => page.getByRole("button", { name: /^Hit points, / });
const conditionsBox = (page: Page) => page.getByRole("group", { name: "Conditions and statuses" });
const spellsPanel = (page: Page) => page.getByRole("dialog", { name: "Spells" });
const spellView = (page: Page) => spellsPanel(page).locator("[data-pane=spell]").getByRole("region");

/** Types an amount in the Hit points popup and clicks one of its buttons; the popup closes, and the mouse goes away. */
async function hitPointsAct(page: Page, amount: string, button: "Damage" | "Heal") {
  await hitPoints(page).click();
  const popup = page.getByRole("dialog", { name: "Hit points" });
  await popup.getByRole("textbox", { name: "Amount" }).fill(amount);
  await popup.getByRole("button", { name: button, exact: true }).click();
  await expect(popup).toHaveCount(0);
  await page.mouse.move(0, 0);
}

/** Opens the sheet; on a phone it is on the Stats tab. */
async function openSheet(page: Page, file = FIGHTER, values: Record<string, unknown> = {}) {
  await openWithValues(page, file, values);
  await expect(conditionsBox(page)).toBeVisible();
}

/** Opens the Spells panel at a spell from its row in the list. */
async function openSpell(page: Page, name: string) {
  if ((page.viewportSize()?.width ?? 1280) < 720) await page.getByRole("tab", { name: "Spells" }).click();
  await page.getByRole("button", { name: "All spells" }).click();
  await spellsPanel(page)
    .locator("[data-spell-row]")
    .filter({ hasText: new RegExp(`^${name}`) })
    .first()
    .click();
  await expect(spellView(page).getByRole("heading", { level: 3 })).toHaveText(name);
}

/** The box of an element of the toast after its fade in, which must be in the viewport. */
async function inViewport(page: Page, locator: ReturnType<typeof toast>) {
  await expect.poll(() => locator.evaluate((element) => element.getAnimations().length)).toBe(0);
  const box = (await locator.boundingBox())!;
  const { width, height } = page.viewportSize()!;
  // The toast keeps a 16px gutter on each side and at the top; the 0.5px is for rounding.
  expect(box.x).toBeGreaterThanOrEqual(16 - 0.5);
  expect(box.x + box.width).toBeLessThanOrEqual(width - 16 + 0.5);
  expect(box.y).toBeGreaterThanOrEqual(16 - 0.5);
  expect(box.y + box.height).toBeLessThanOrEqual(height);
  // It is a sticky note of one size: 640px wide, or the screen less the gutters, and 80px high or more (ORC-578).
  expect(Math.abs(box.width - Math.min(640, width - 32))).toBeLessThan(1);
  expect(box.height).toBeGreaterThanOrEqual(80 - 0.5);
  // Its X is at the middle of the right side.
  const x = (await locator.locator("xpath=../..").locator(".ui-toast-x").boundingBox())!;
  expect(Math.abs(x.y + x.height / 2 - (box.y + box.height / 2))).toBeLessThan(1);
  expect(x.x + x.width).toBeLessThan(box.x + box.width);
  return box;
}

for (const [size, width, height] of SIZES) {
  test(`at ${width}px a status text and the concentration note move nothing in the vitals panel, and the toast is in the screen`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await openSheet(page, FIGHTER, { [CONCENTRATION]: "~:bless" });
    // A click can scroll the page on a phone, so the layout is from the top left corner of the panel.
    const before = await layoutOf(vitals(page), "[hidden]");
    await hitPointsAct(page, "24", "Damage");
    await expect(statusLine(page)).toHaveText("24 damage.");
    await expect(concentrationNote(page)).toHaveText("Concentration on Bless: Constitution save, DC 12.");
    expect(await layoutOf(vitals(page), "[hidden]")).toEqual(before);
    // The note is above the status, and the two are at the top centre of the screen.
    const status = await inViewport(page, statusLine(page).locator("> *"));
    const note = await inViewport(page, concentrationNote(page).locator("> *"));
    expect(note.y + note.height).toBeLessThanOrEqual(status.y);
    expect(Math.abs(note.y - 16)).toBeLessThan(1);
    expect(Math.abs(status.x + status.width / 2 - width / 2)).toBeLessThan(3);
    // A long text wraps, and is never cut.
    if (size === "phone") expect(note.height).toBeGreaterThan(80);
    await toast(page).getByRole("button", { name: "Dismiss the concentration note" }).click();
    await expect(concentrationNote(page)).toHaveText("");
    expect(await layoutOf(vitals(page), "[hidden]")).toEqual(before);
  });

  test(`at ${width}px a cast moves nothing in the name block of the spell, and its text shows in the toast over the panel`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await openWithValues(page, CLERIC);
    await openSpell(page, "Cure Wounds");
    const block = spellView(page).locator("[data-name-block]");
    const before = await layoutOf(block);
    await spellView(page).getByRole("group", { name: "Cast Cure Wounds" }).getByRole("button").first().click();
    await expect(statusLine(page)).toHaveText("Cast Cure Wounds. 1st-level slots −1 (3 left).");
    expect(await layoutOf(block)).toEqual(before);
    await inViewport(page, statusLine(page).locator("> *"));
    // The toast is over the panel, but its text takes no tap: a tap at its centre goes to the panel under it (ORC-486).
    // With taps on, the text is the element at its centre.
    const status = (await statusLine(page).locator("> *").boundingBox())!;
    const at = ([x, y]: number[], taps: boolean) =>
      page.evaluate(
        ([x, y, taps]) => {
          const text = document.querySelector<HTMLElement>("[data-toast-status] > *")!;
          text.style.pointerEvents = taps ? "auto" : "";
          const top = document.elementFromPoint(Number(x), Number(y))?.closest("[data-toast-status]") !== null;
          text.style.pointerEvents = "";
          return top;
        },
        [x, y, taps] as const,
      );
    const centre = [status.x + status.width / 2, status.y + status.height / 2];
    expect(await at(centre, true)).toBe(true);
    expect(await at(centre, false)).toBe(false);
  });

  test(`at ${width}px the vitals panel keeps no empty space under the Conditions and statuses box`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await openSheet(page);
    const panel = (await vitals(page).boundingBox())!;
    const box = (await conditionsBox(page).boundingBox())!;
    const padding = await vitals(page).evaluate((element) => Number.parseFloat(getComputedStyle(element).paddingBottom));
    expect(panel.y + panel.height - (box.y + box.height)).toBeLessThanOrEqual(padding + 3);
  });
}

test("the status hides after about 6 seconds, a new text starts the time again, and the same text twice shows again", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.clock.install();
  await openSheet(page);
  await hitPointsAct(page, "2", "Damage");
  await expect(statusLine(page)).toHaveText("2 damage.");
  await pauseClock(page);
  await page.clock.runFor(4500);
  await expect(statusLine(page)).toHaveText("2 damage.");
  // The same text again: it shows again, with a new time.
  await page.clock.resume();
  await hitPointsAct(page, "2", "Damage");
  await pauseClock(page);
  await page.clock.runFor(4500);
  await expect(statusLine(page)).toHaveText("2 damage.");
  await page.clock.runFor(2500);
  await expect(statusLine(page)).toHaveText("");
  await expect(statusLine(page).locator("> *")).toHaveCount(0);
});

test("the status does not hide while the pointer is on its X; it hides after the time when the pointer leaves", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.clock.install();
  await openSheet(page);
  await hitPointsAct(page, "3", "Damage");
  await expect(statusLine(page)).toHaveText("3 damage.");
  // Only the X takes the pointer: the text lets taps through to the page (ORC-486).
  await toast(page).getByRole("button", { name: "Dismiss the message" }).hover();
  await pauseClock(page);
  await page.clock.runFor(20_000);
  await expect(statusLine(page)).toHaveText("3 damage.");
  await page.mouse.move(0, 0);
  await page.clock.runFor(5000);
  await expect(statusLine(page)).toHaveText("3 damage.");
  await page.clock.runFor(2000);
  await expect(statusLine(page)).toHaveText("");
});

test("the X of the note is reachable with Tab after the sheet, and Enter takes the note away; the focus goes back", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await openSheet(page, FIGHTER, { [CONCENTRATION]: "~:bless" });
  await hitPointsAct(page, "24", "Damage");
  const dismiss = toast(page).getByRole("button", { name: "Dismiss the concentration note" });
  await expect(dismiss).toBeVisible();
  // The toast is at the end of the page: Tab from the last control of the page goes to the X of the note.
  await page.evaluate(() => {
    const tabbable = [...document.querySelectorAll<HTMLElement>("a[href], button:not([disabled]), input, [tabindex]:not([tabindex='-1'])")].filter(
      (element) => !element.closest(".ui-toast") && element.tabIndex >= 0 && element.getClientRects().length > 0,
    );
    const last = tabbable.at(-1)!;
    last.dataset.lastControl = "";
    last.focus();
  });
  const last = page.locator("[data-last-control]");
  await expect(last).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(dismiss).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(concentrationNote(page)).toHaveText("");
  await expect(last).toBeFocused();
});

test("after a click on the X of the note, the next status text hides after its time, also when the pointer does not move", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.clock.install();
  await openSheet(page, FIGHTER, { [CONCENTRATION]: "~:bless" });
  await hitPointsAct(page, "24", "Damage");
  // The click takes away the note under the pointer, and the pointer stays where the note was.
  await toast(page).getByRole("button", { name: "Dismiss the concentration note" }).click();
  await expect(concentrationNote(page)).toHaveText("");
  // A new status text from the keyboard, so that the pointer does not move.
  await conditionsBox(page).getByRole("button", { name: "Add condition" }).focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("menu").getByRole("menuitem").first()).toBeFocused();
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Enter");
  await expect(statusLine(page)).toHaveText("Charmed added.");
  await pauseClock(page);
  await page.clock.runFor(6500);
  await expect(statusLine(page)).toHaveText("");
});

test("after a click on the X of the note, the X of the status is under the pointer: it holds the status only when the pointer moves", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.clock.install();
  await openSheet(page, FIGHTER, { [CONCENTRATION]: "~:bless" });
  await hitPointsAct(page, "24", "Damage");
  const x = (await toast(page).getByRole("button", { name: "Dismiss the concentration note" }).boundingBox())!;
  const [left, top] = [x.x + x.width / 2, x.y + x.height / 2];
  await page.mouse.click(left, top);
  await expect(concentrationNote(page)).toHaveText("");
  await expect(statusLine(page)).toHaveText("24 damage.");
  await page.mouse.move(left + 3, top + 3);
  await pauseClock(page);
  await page.clock.runFor(20_000);
  await expect(statusLine(page)).toHaveText("24 damage.");
  await page.mouse.move(0, 0);
  await page.clock.runFor(7000);
  await expect(statusLine(page)).toHaveText("");
});

test("with prefers-reduced-motion: reduce, the status and the note do not move or fade", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.clock.install();
  await openSheet(page, FIGHTER, { [CONCENTRATION]: "~:bless" });
  await hitPointsAct(page, "24", "Damage");
  await expect(statusLine(page)).toHaveText("24 damage.");
  await expect(concentrationNote(page)).not.toHaveText("");
  const animations = () => toast(page).evaluate((element) => element.getAnimations({ subtree: true }).length);
  // No fade in.
  expect(await animations()).toBe(0);
  // At the end of the time the text stays for the time of the fade, with no fade, then it goes.
  await pauseClock(page);
  // In short steps, because the time from the text to the pause of the clock is real time and changes with the load.
  const leaving = statusLine(page).locator("> [data-leaving]");
  for (let time = 0; time < 6500 && (await leaving.count()) === 0; time += 100) await page.clock.runFor(100);
  await expect(leaving).toHaveCount(1);
  expect(await animations()).toBe(0);
  await expect(statusLine(page).locator("> *")).toHaveCSS("opacity", "1");
  await page.clock.runFor(300);
  await expect(statusLine(page)).toHaveText("");
});

test("a menu that the user opens after the text is over the toast", async ({ page }) => {
  // On a phone the note is about as wide as the screen, and the Add condition button can be near the top.
  await page.setViewportSize({ width: 390, height: 667 });
  await openSheet(page, FIGHTER, { [CONCENTRATION]: "~:bless" });
  await hitPointsAct(page, "24", "Damage");
  await expect(concentrationNote(page)).not.toHaveText("");
  const note = concentrationNote(page).locator("> *");
  await expect.poll(() => note.evaluate((element) => element.getAnimations().length)).toBe(0);
  // The button goes under the note, which lets the click through, so that the menu opens down, over the toast.
  const add = conditionsBox(page).getByRole("button", { name: "Add condition" });
  await add.evaluate((element) => {
    const box = element.getBoundingClientRect();
    window.scrollBy(0, box.top - 24);
  });
  await add.click();
  const menu = page.getByRole("menu");
  await expect(menu).toBeVisible();
  await expect.poll(() => menu.evaluate((element) => element.getAnimations({ subtree: true }).length)).toBe(0);
  const a = (await menu.boundingBox())!;
  const b = (await note.boundingBox())!;
  const left = Math.max(a.x, b.x);
  const right = Math.min(a.x + a.width, b.x + b.width);
  const top = Math.max(a.y, b.y);
  const bottom = Math.min(a.y + a.height, b.y + b.height);
  // The menu and the note have a part in common, at least 8px on each side, so that the test has a point to look at.
  expect(right - left).toBeGreaterThan(8);
  expect(bottom - top).toBeGreaterThan(8);
  const onTop = await page.evaluate(([x, y]) => document.elementFromPoint(x, y)?.closest("[role=menu]") !== null, [(left + right) / 2, (top + bottom) / 2]);
  expect(onTop).toBe(true);
});

test("a rest dialog hides the status text when it opens, and the concentration note stays (ORC-486)", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await openSheet(page, FIGHTER, { [CONCENTRATION]: "~:bless" });
  await hitPointsAct(page, "3", "Damage");
  await expect(statusLine(page)).toHaveText("3 damage.");
  await expect(concentrationNote(page)).toContainText("Concentration on Bless");
  await page.getByRole("button", { name: "Rest", exact: true }).click();
  await page.getByRole("menuitem", { name: "Short rest" }).click();
  await expect(page.getByRole("dialog", { name: "Short rest" })).toBeVisible();
  await expect(statusLine(page)).toHaveText("");
  await expect(concentrationNote(page)).toContainText("Concentration on Bless");
});
