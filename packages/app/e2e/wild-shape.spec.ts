// The popup of Wild Shape in the real app (ORC-657, docs/design/wild-shape.md "The popup", "The monsters file", "Keyboard
// and screen reader" and "On a phone"): the load of the creatures, the check of a creature and a Transform in the storage
// of the browser, the keys, and the two views of a phone.
import { join } from "node:path";
import { expect, type Page, test } from "@playwright/test";
import { openWithValues, showFeatures, storedPlay, storedValues } from "./play-helpers.ts";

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
