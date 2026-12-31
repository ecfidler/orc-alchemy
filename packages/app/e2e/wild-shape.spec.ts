// The popup of Wild Shape in the real app (ORC-657, docs/design/wild-shape.md "The popup", "The monsters file", "Keyboard
// and screen reader" and "On a phone"): the load of the creatures, the check of a creature and a Transform in the storage
// of the browser, the keys, and the two views of a phone.
import { join } from "node:path";
import { expect, type Page, test } from "@playwright/test";
import { layoutOf, openWithValues, showFeatures, statusLine, storedPlay, storedValues, toast } from "./play-helpers.ts";

/** Druid 5 with a quarterstaff and a shield. */
const DRUID = join(import.meta.dirname, "druid-5.strict.json");
const SEEN_FORMS = "orc-alchemy.sheet/seen-forms";
const seen = (...forms: [key: string, name: string][]) => ({ [`~:${SEEN_FORMS}`]: forms.map(([key, name]) => ({ "~:key": key, "~:name": name })) });
const WILD_SHAPE = "resource/druid/wild-shape";
/** The file of the SRD monsters. */
const MONSTERS = /\/assets\/[^/]*monsters[^/]*\.js$/;
const MONSTERS_ANY = /\/assets\/[^/]*monsters[^/]*\.js(on)?$/;

const popup = (page: Page) => page.getByRole("dialog", { name: "Wild Shape" });
const opener = (page: Page) => page.getByRole("button", { name: "Transform…" }).first();
const row = (page: Page, name: string) => popup(page).getByRole("button", { name, exact: true });
const transform = (page: Page) => popup(page).getByRole("button", { name: /^Transform into / });

async function openPopup(page: Page) {
  await showFeatures(page);
  await opener(page).click();
  await expect(popup(page).getByRole("textbox", { name: "Search forms" })).toBeVisible();
}

test("the first open loads the creatures in check mode; a check and a Transform stay after a reload", async ({ page }) => {
  const requests: string[] = [];
  page.on("request", (request) => MONSTERS.test(request.url()) && requests.push(request.url()));
  await openWithValues(page, DRUID);
  await showFeatures(page);
  await expect(opener(page)).toBeVisible();
  expect(requests).toEqual([]);
  await openPopup(page);
  expect(requests).toHaveLength(1);

  await popup(page).getByRole("checkbox", { name: "Seen: Wolf", exact: true }).click();
  await popup(page).getByRole("button", { name: "Done" }).click();
  await expect(row(page, "Wolf")).toBeVisible();
  await expect.poll(async () => (await storedValues(page)).other).toEqual({ [SEEN_FORMS]: [{ key: "wolf", name: "Wolf" }] });
  await page.reload();
  await openPopup(page);
  await expect(popup(page).locator("[data-form-row]")).toHaveCount(1);
  await expect(row(page, "Wolf")).toBeFocused();

  await transform(page).click();
  await expect(popup(page)).toHaveCount(0);
  const transformed = { spent: { [WILD_SHAPE]: 1 }, form: { source: "wild-shape", creature: { key: "wolf" } } };
  await expect.poll(() => storedPlay(page)).toMatchObject(transformed);
  await page.reload();
  await openPopup(page);
  await expect(popup(page).getByRole("group", { name: "Uses" })).toHaveText("1/2");
  expect(await storedPlay(page)).toMatchObject(transformed);
});

test("the arrow keys move the selected form, Space checks it, and Escape gives the focus back", async ({ page }) => {
  await openWithValues(page, DRUID);
  await openPopup(page);
  await expect(row(page, "Ape, Climbs, not seen")).toBeFocused();
  await page.keyboard.press("ArrowDown");
  await expect(row(page, "Black Bear, Climbs, not seen")).toBeFocused();
  await expect(popup(page).getByRole("heading", { name: "Black Bear" })).toBeVisible();
  await page.keyboard.press("Space");
  await expect(row(page, "Black Bear, Climbs, seen")).toBeFocused();
  await expect(popup(page).getByRole("checkbox", { name: "Seen: Black Bear" })).toBeChecked();
  await expect(transform(page)).toBeEnabled();
  // A letter goes to the next row that starts with it. The rows are one Tab stop, and a closed heading is one of its own.
  await page.keyboard.press("w");
  await expect(row(page, "Warhorse, not seen")).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(popup(page).getByRole("button", { name: /^Forms available at higher levels .*, closed$/ })).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(popup(page).getByRole("checkbox", { name: "Seen", exact: true })).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(popup(page)).toHaveCount(0);
  await expect(opener(page)).toBeFocused();
});

test("a load that fails shows Try again, and the list shows after a load that works", async ({ page }) => {
  await openWithValues(page, DRUID, seen(["wolf", "Wolf"]));
  await showFeatures(page);
  // The file has two addresses: the module, and the plain file that the engine reads when the module does not load.
  await page.route(MONSTERS_ANY, (route) => route.abort());
  await opener(page).click();
  await expect(popup(page).getByRole("alert")).toContainText("The creatures could not load");
  await expect(transform(page)).toHaveCount(0);
  await page.unroute(MONSTERS_ANY);
  await popup(page).getByRole("button", { name: "Try again" }).click();
  // This check comes first, because its failure prints the text of the popup.
  await expect(popup(page)).toContainText("Wolf");
  await expect(row(page, "Wolf")).toBeFocused();
});

test("the bar grows upward: Transform stays in its place when a requirement line or the items show", async ({ page }) => {
  await openWithValues(page, DRUID, seen(["wolf", "Wolf"], ["giant-eagle", "Giant Eagle"]));
  await openPopup(page);
  const place = await transform(page).boundingBox();
  await popup(page)
    .getByRole("button", { name: /^Forms available at higher levels/ })
    .click();
  await row(page, "Giant Eagle, Flies").click();
  await expect(popup(page).getByText("You do not meet the requirements for flying speed. Allowed from druid level 8.")).toBeVisible();
  expect(await transform(page).boundingBox()).toEqual(place);
  await popup(page).getByRole("button", { name: "Unmerged items, closed" }).click();
  await expect(popup(page).getByRole("checkbox", { name: "Shield" })).toBeVisible();
  expect(await transform(page).boundingBox()).toEqual(place);
});

test("on a phone the popup has two views, 40px controls and no sideways scroll", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 780 });
  await openWithValues(page, DRUID, seen(["wolf", "Wolf"], ["cat", "Cat"]));
  await openPopup(page);
  const sideways = () =>
    popup(page).evaluate((dialog) =>
      [document.documentElement, dialog, ...dialog.querySelectorAll("[data-pane], [data-form-bar]")]
        .filter((element) => element.scrollWidth > element.clientWidth)
        .map((element) => element.className),
    );
  /** The names of the buttons under 40px. */
  const small = () =>
    popup(page)
      .getByRole("button")
      .evaluateAll((buttons) => buttons.filter((button) => button.getBoundingClientRect().height < 40).map((button) => button.getAttribute("aria-label")));
  await expect(transform(page)).toBeHidden();
  expect(await sideways()).toEqual([]);
  expect(await small()).toEqual([]);
  await row(page, "Wolf").click();
  const back = popup(page).getByRole("button", { name: "Back to the list" });
  await expect(back).toBeFocused();
  await expect(row(page, "Wolf")).toBeHidden();
  await popup(page).getByRole("button", { name: "Unmerged items, closed" }).click();
  await expect(transform(page)).toBeInViewport({ ratio: 1 });
  expect(await sideways()).toEqual([]);
  expect(await small()).toEqual([]);
  await back.click();
  await expect(row(page, "Wolf")).toBeFocused();
});

// ORC-659, "The sheet in a form".
const box = (page: Page, name: string) => page.getByRole("group", { name, exact: true });
async function becomeWolf(page: Page) {
  await openPopup(page);
  await row(page, "Wolf").click();
  await transform(page).click();
  await expect(popup(page)).toHaveCount(0);
}
/** The sizes of the saves and the skills, and the place of each line in them. */
const numbers = async (page: Page) => {
  const parts = [];
  for (const name of ["Saving Throws", "Skills"]) parts.push(await layoutOf(box(page, name), "[data-form-mark]"));
  return parts.map((lines) => lines.filter((line, i) => i === 0 || line.startsWith("LI ")));
};

test("a form moves no line of the saves and the skills, and its values stay after a reload; Turn back and its Undo are stored", async ({ page }) => {
  await openWithValues(page, DRUID, seen(["wolf", "Wolf"]));
  await showFeatures(page);
  const before = await numbers(page);
  const hitPoints = page.getByRole("button", { name: /^Hit points, / });
  const { height } = (await hitPoints.boundingBox())!;
  await becomeWolf(page);
  expect(await numbers(page)).toEqual(before);
  expect((await hitPoints.boundingBox())!.height).toBe(height);

  await page.reload();
  await expect(hitPoints).toHaveText("11 / 11");
  await page.getByRole("button", { name: "Turn back" }).click();
  await expect(statusLine(page)).toHaveText("Turned back from Wolf.");
  await expect(page.getByRole("button", { name: "Add condition" })).toBeFocused();
  await expect.poll(async () => (await storedPlay(page)).form ?? null).toBeNull();
  await toast(page).getByRole("button", { name: "Undo" }).click();
  await expect(hitPoints).toHaveText("11 / 11");
  await expect.poll(() => storedPlay(page)).toMatchObject({ form: { source: "wild-shape", creature: { key: "wolf" } } });
});

// Only a browser scrolls a list and measures the tab row.
test("the tab of the form opens at the start of a scrolled list", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 420 });
  await openWithValues(page, DRUID, seen(["wolf", "Wolf"]));
  // By its CSS, because the popup hides the page from the roles.
  const list = page.locator('[data-features-box] [role="tabpanel"]');
  const toEnd = () => list.evaluate((element) => element.scrollTo(0, element.scrollHeight));
  const top = () => list.evaluate((element) => element.scrollTop);
  await openPopup(page);
  await toEnd();
  expect(await top()).toBeGreaterThan(0);
  await row(page, "Wolf").click();
  await transform(page).click();
  await expect(page.getByRole("tab", { name: "Wild Shape - Wolf" })).toBeFocused();
  expect(await top()).toBe(0);
  await toEnd();
  expect(await top()).toBeGreaterThan(0);
  await page.getByRole("button", { name: "Wild Shape - Wolf: show the stat block" }).click();
  expect(await top()).toBe(0);
  await toEnd();
  await toast(page).getByRole("button", { name: "Undo" }).click();
  await expect(page.getByRole("tab", { name: "All", exact: true })).toBeFocused();
  expect(await top()).toBe(0);
});

test("the normal value shows under a mouse and with the keyboard focus, and Escape and a scroll hide it", async ({ page }) => {
  await openWithValues(page, DRUID, seen(["wolf", "Wolf"]));
  await becomeWolf(page);
  const stealth = page.getByRole("button", { name: /^Stealth \+4\. Value modified by Wild Shape\. Normal Value: / });
  const normal = page.locator(".ui-tooltip").filter({ hasText: "Value modified by Wild Shape" });
  await stealth.hover();
  await expect(normal).toContainText("Normal Value: ");
  await page.mouse.wheel(0, 40);
  await expect(normal).toHaveCount(0);
  await page.mouse.move(0, 0);
  // The keyboard focus of the number before it moves to this one.
  await stealth.focus();
  await page.keyboard.press("Shift+Tab");
  await page.keyboard.press("Tab");
  await expect(stealth).toBeFocused();
  // The tooltip of the first focus can still be on its way out.
  await expect(page.locator(".ui-tooltip[data-open]").filter({ hasText: "Value modified by Wild Shape" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(normal).toHaveCount(0);
});

test.describe("on a phone", () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  test("a tap on a marked number shows its normal value, and a tap outside hides it; Turn back has a tap area of 40px", async ({ page }) => {
    await openWithValues(page, DRUID, seen(["wolf", "Wolf"]));
    await becomeWolf(page);
    await expect(page.getByRole("tab", { name: "Wild Shape - Wolf" })).toBeFocused();
    await page.getByRole("tab", { name: "Stats", exact: true }).tap();
    const normal = page.locator(".ui-tooltip");
    await page.getByRole("button", { name: /^Stealth \+4\. / }).tap();
    await expect(normal).toContainText("Normal Value: ");
    await page.getByRole("heading", { level: 1 }).tap();
    await expect(normal).toHaveCount(0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBe(0);
    const turnBack = page.getByRole("button", { name: "Turn back" });
    await turnBack.scrollIntoViewIfNeeded();
    const { x, y, width, height } = (await turnBack.boundingBox())!;
    expect(height).toBeLessThan(40);
    await page.touchscreen.tap(x + width / 2, y - 4);
    await expect(turnBack).toHaveCount(0);
  });

  test("the tab of a form with a long name fills the row, and the Undo of the Transform gives the focus to the tab that opens", async ({ page }) => {
    const tabs = ["Combat", "Exploration", "Conversation"].map((name, i) => ({ "~:id": `user/${i + 1}`, "~:name": name }));
    await openWithValues(page, DRUID, { ...seen(["giant-wolf-spider", "Giant Wolf Spider"]), "~:orc-alchemy.sheet/organization": { "~:user-tabs": tabs } });
    await openPopup(page);
    await row(page, "Giant Wolf Spider, Climbs").tap();
    await transform(page).tap();
    const name = "Wild Shape - Giant Wolf Spider";
    const form = page.getByRole("tab", { name });
    await expect(form).toBeFocused();
    // The name is not cut.
    expect(await form.evaluate((element) => [element, ...element.children].every((part) => part.scrollWidth <= part.clientWidth + 1))).toBe(true);
    // The page scrolls here, and not the list.
    await page.evaluate(() => scrollTo(0, document.body.scrollHeight));
    const listTop = async () => (await page.locator('[data-features-box] [role="tabpanel"]').boundingBox())!.y;
    expect(await listTop()).toBeLessThan(0);
    await toast(page).getByRole("button", { name: "Undo" }).tap();
    await expect(page.getByRole("tab", { name: "All", exact: true })).toBeFocused();
    expect(await listTop()).toBeGreaterThan(0);
  });
});

// ORC-665, "Cast on yourself": the popup opens over the Spells panel, which only a browser shows as two dialogs.
test("the popup of a cast on yourself opens over the Spells panel: Escape closes only the popup, and Transform closes the two", async ({ page }) => {
  await openWithValues(page, join(import.meta.dirname, "druid-17.strict.json"));
  await page.getByRole("button", { name: "All spells" }).click();
  const panel = page.getByRole("dialog", { name: "Spells" });
  await panel.getByRole("button", { name: /^Polymorph/ }).click();
  const cast = panel.getByRole("button", { name: "Cast on yourself" });
  await cast.click();
  const forms = page.getByRole("dialog", { name: "Polymorph" });
  await expect(forms.getByRole("button", { name: "Tyrannosaurus Rex" })).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(forms).toHaveCount(0);
  await expect(cast).toBeFocused();

  await cast.click();
  await forms.getByRole("button", { name: /^Giant Ape/ }).click();
  await forms.getByRole("button", { name: "Cast at a higher level" }).click();
  await page.getByRole("menuitem", { name: /^6th level/ }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(statusLine(page)).toHaveText("Transformed: Giant Ape. 6th-level slots −1 (0 left).");
  await expect(page.getByRole("tab", { name: "Polymorph - Giant Ape" })).toBeFocused();
  await expect.poll(() => storedPlay(page)).toMatchObject({ concentration: "polymorph", form: { source: "polymorph", ownCast: true } });
});
