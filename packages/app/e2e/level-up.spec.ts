// The Level up popup from the sheet, and from a class block of the builder (ORC-601), to the stored character (ORC-600, docs/design/level-up.md).
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, type Page, test } from "@playwright/test";
import { builder, openStep, stepButton } from "./builder-helpers.ts";

type Node = { "~:orcpub.entity.strict/key": string; [part: string]: unknown };
const KEY = "~:orcpub.entity.strict/key";
const part = (node: object, list: "selections" | "options") => (node as Record<string, Node[]>)[`~:orcpub.entity.strict/${list}`];

/** The Barbarian 5 of the fixtures without its last level. */
function barbarian4() {
  const entity = JSON.parse(readFileSync(join(import.meta.dirname, "../../../fixtures/characters/barbarian-5.strict.json"), "utf8"));
  const barbarian = part(part(entity, "selections").find((selection) => selection[KEY] === "~:class")!, "options")[0];
  part(part(barbarian, "selections").find((selection) => selection[KEY] === "~:levels")!, "options").pop();
  return entity;
}

async function openBarbarian4(page: Page) {
  await page.goto("/import");
  await page
    .getByLabel("Import character file")
    .setInputFiles({ name: "barbarian-4.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(barbarian4())) });
  await expect(page.getByText(/^Barbarian 4\b/).first()).toBeVisible();
}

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
