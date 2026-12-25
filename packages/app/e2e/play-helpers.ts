import { readFileSync } from "node:fs";
import { basename } from "node:path";
import { expect, type Locator, type Page } from "@playwright/test";

// The helpers that the e2e specs of the play state on the sheet share: import a character with play values, and
// read the values of the stored record.

const VALUES = "~:orcpub.entity.strict/values";

/** Imports a character file with more values in its record, and opens its sheet. */
export async function openWithValues(page: Page, file: string, values: Record<string, unknown> = {}) {
  const entity = JSON.parse(readFileSync(file, "utf8"));
  entity[VALUES] = { ...entity[VALUES], ...values };
  await page.goto("/import");
  await page
    .getByLabel("Import character file")
    .setInputFiles({ name: basename(file), mimeType: "application/json", buffer: Buffer.from(JSON.stringify(entity)) });
  await expect(page).toHaveURL(/\/sheet\/[0-9a-f-]+$/);
  await page.evaluate(() => document.fonts.ready);
}

/** The one stored character, read from IndexedDB. */
export const storedRecord = (page: Page) =>
  page.evaluate(
    () =>
      new Promise<{ entity: { values: Record<string, unknown> }; play: Record<string, unknown> }>((resolve, reject) => {
        const open = indexedDB.open("alchemy-5e");
        open.onerror = () => reject(open.error);
        open.onsuccess = () => {
          const all = open.result.transaction("characters").objectStore("characters").getAll();
          all.onerror = () => reject(all.error);
          all.onsuccess = () => {
            open.result.close();
            resolve(all.result[0]);
          };
        };
      }),
  );

/** The play state of the one stored character: hit points, spent slots and uses, conditions. */
export const storedPlay = async (page: Page) => (await storedRecord(page)).play;

/** The values of the one stored character that are not play state: prepared spells, worn pair, the order of the sheet. */
export const storedValues = async (page: Page) => (await storedRecord(page)).entity.values;

/**
 * Waits for the sheet, and shows its features. A narrow sheet has them in a tab. On a wide sheet this waits for the
 * Inventory button, which comes with the items: the parts of the sheet take their final places then.
 */
export async function showFeatures(page: Page) {
  const tab = page.getByRole("tab", { name: "Features", exact: true });
  await expect(tab.or(page.getByRole("button", { name: "Inventory", exact: true }))).toBeVisible();
  if (await tab.isVisible()) await tab.click();
}

/** The vitals panel of the sheet: the shaded panel with the Hit points box. */
export const vitals = (page: Page) => page.locator(".ui-panel").filter({ has: page.getByRole("button", { name: /^Hit points, / }) });

/** The toast of the sheet page at the top of the screen (ORC-326, ORC-578). */
export const toast = (page: Page) => page.locator(".ui-toast");

/**
 * The status text of the toast: what the last action did. It is a live region that is always there, and it is empty
 * when the text hides after its time. The concentration note is a status too, so this takes the status by its mark.
 */
export const statusLine = (page: Page) => toast(page).locator("[data-toast-status]");

/**
 * Pauses the clock of the page just after now, so that the test moves the time from here. The status text hides after
 * its time on the real clock, so a test that checks it after slow steps pauses the clock first. The test must call
 * `page.clock.install()` before the page opens.
 */
export async function pauseClock(page: Page) {
  const now = await page.evaluate(() => Date.now());
  await page.clock.pauseAt(now + 50);
}

/** The concentration note of the toast (ORC-322): a status that is always there, and empty without a note. */
export const concentrationNote = (page: Page) => toast(page).getByRole("status", { name: "Concentration note" });

/**
 * The place and size of the vitals panel and of each part in it, but for the parts in the box, which can move
 * (ORC-322). The captions under the speed and the hit points, and the circles are parts too (ORC-323). The place is
 * in the page, not in the window, so a scroll is not a move: a click can scroll the page to get a target out from
 * under the toast, which on a phone is as wide as the screen less its gutters (ORC-578).
 */
export const layout = (page: Page) =>
  vitals(page).evaluate((panel) =>
    [
      panel,
      ...panel.querySelectorAll(
        "[data-conditions-box], .ui-framed-box, [role=group], [role=slider], button, .ui-label, [data-speed-caption], [data-hp-caption]",
      ),
    ]
      .filter((element) => element === panel || element.matches("[data-conditions-box]") || !element.closest("[data-conditions-box]"))
      .map((element) => {
        const { x, y, width, height } = element.getBoundingClientRect();
        return `${element.matches("[data-conditions-box]") ? "BOX" : element.tagName} ${[x + window.scrollX, y + window.scrollY, width, height].map((n) => Math.round(n * 10) / 10).join(" ")}`;
      }),
  );

/**
 * The size of the element of `locator`, and the place and size of each element in it, from its top left corner (a click
 * can scroll the page), to the tenth of a pixel. `skip` is a selector of the elements to leave out, for example a mark
 * that comes and goes.
 */
export const layoutOf = (locator: Locator, skip?: string) =>
  locator.evaluate((root, skip) => {
    const origin = root.getBoundingClientRect();
    return [root, ...root.querySelectorAll("*")]
      .filter((element) => !skip || !element.matches(skip))
      .map((element) => {
        const { x, y, width, height } = element.getBoundingClientRect();
        return `${element.tagName} ${[x - origin.x, y - origin.y, width, height].map((n) => Math.round(n * 10) / 10).join(" ")}`;
      });
  }, skip);

/**
 * Scrolls the open tab of the box Features & traits to its top. A click scrolls the tab when the control is out of view,
 * so a comparison of two layouts of the box starts from the top each time.
 */
export const scrollBoxToTop = (page: Page) =>
  page
    .getByRole("group", { name: "Features & traits" })
    .getByRole("tabpanel")
    .evaluate((panel) => {
      panel.scrollTop = 0;
    });

/**
 * The place and size of each part of the box Features & traits, from the top of its open tab. An open popup adds its focus
 * guards and the span that owns its portal next to its button: they take no space, and are left out. So is the hidden
 * name of the open tab, whose box of 0 is at the top left of the page.
 */
export const boxLayout = async (page: Page) => {
  await scrollBoxToTop(page);
  return layoutOf(page.getByRole("group", { name: "Features & traits" }), "[data-base-ui-focus-guard], span[aria-owns], [hidden]");
};

/** The parts of a layout that are above the box, and the left edge, top and width of the box: they never move. */
export const aboveBox = (lines: string[]) => {
  const at = lines.findIndex((line) => line.startsWith("BOX"));
  return [...lines.slice(1, at), lines[at]?.split(" ").slice(0, 4).join(" ")];
};
