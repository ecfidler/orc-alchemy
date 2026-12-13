// The rests with resources (ORC-471, docs/design/features-and-traits.md "Rests"): the dialog keeps its size while the
// user works in it, and Finish writes the count. src/resources/resource-rest.test.ts has the rest rules of each resource.
import { join } from "node:path";
import { expect, type Page, test } from "@playwright/test";
import { openWithValues, statusLine, storedValues } from "./play-helpers.ts";

/** A sorcerer 20, Draconic Bloodline: 20 sorcery points, 4 back at a short rest (Sorcerous Restoration); 20 d6. */
const SORCERER = join(import.meta.dirname, "sorcerer-20.strict.json");

const SPENT = "~:orc-alchemy.play/spent";
const SORCERY = "resource/sorcerer/sorcery-points";

const dialog = (page: Page, name: string) => page.getByRole("dialog", { name });
const changes = (page: Page, name: string) => dialog(page, name).getByRole("region", { name: "This rest will change" }).getByRole("listitem");
/** The resource rows of the list: the rows that are not hit points, hit dice or slots. */
const useRows = (page: Page, name: string) => changes(page, name).filter({ hasNotText: /^(Hit points|Hit dice|Temporary|\d\w\w-level slots)/ });

/** The place and size of the dialog and of each part in it, as e2e/rest.spec.ts reads them: a token is not a part. */
const layout = (page: Page, name: string) =>
  dialog(page, name).evaluate((element) => {
    const origin = element.getBoundingClientRect();
    return [element, ...element.querySelectorAll("section, li, [role=group], .ui-tokens, h3, p:not(.ui-note-line), button, input, output")].map((part) => {
      const { x, y, width, height } = part.getBoundingClientRect();
      return [x - origin.x, y - origin.y, width, height].map((n) => Math.round(n * 10) / 10).join(" ");
    });
  });

async function openRest(page: Page, name: string) {
  await page.getByRole("button", { name: "Rest", exact: true }).click();
  await page.getByRole("menuitem", { name }).click();
  await expect(dialog(page, name)).toBeVisible();
}

const finish = async (page: Page, name: string) => {
  await dialog(page, name).getByRole("button", { name: "Finish" }).click();
  await expect(statusLine(page)).toHaveText(`${name} finished.`);
};

for (const [width, height] of [
  [1280, 900],
  [390, 844],
] as const) {
  test(`at ${width}px a sorcerer 20 gets 4 sorcery points at a short rest, and the dialog keeps its size while the user spends dice`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await openWithValues(page, SORCERER, { "~:orcpub.dnd.e5.character/current-hit-points": 50, [SPENT]: { [SORCERY]: 10 } });
    await openRest(page, "Short rest");
    await expect(useRows(page, "Short rest")).toHaveText(["Sorcery Points+4"]);
    const box = dialog(page, "Short rest");
    const before = await layout(page, "Short rest");
    const d6 = box.getByRole("group", { name: "d6", exact: true });
    await d6.getByRole("textbox", { name: "Roll" }).fill("5");
    await d6.getByRole("button", { name: "Spend", exact: true }).click();
    await expect(box.getByRole("group", { name: "Spent d6" }).locator(".ui-token:visible")).toHaveCount(1);
    expect(await layout(page, "Short rest")).toEqual(before);
    await finish(page, "Short rest");
    await expect.poll(async () => (await storedValues(page))[SPENT]).toEqual({ [SORCERY]: 6 });
  });
}
