import { expect, type Locator, type Page, test } from "@playwright/test";
import { SUGGESTION_PACK } from "../src/components/builders/test-suggestion-pack.ts";

// ORC-206: the form reads the text of a feature and suggests uses and a type. One click fills the control.

const text = (name: string) => SUGGESTION_PACK.find((f) => f.name === name)!.description;
const combobox = (page: Page, name: string) => page.getByRole("combobox", { name, exact: true });
const group = (page: Page, name: string) => page.getByRole("group", { name, exact: true });
/** The yellow line that has the button. */
const line = (button: Locator) => button.locator("xpath=ancestor::p[1]");

/** A new race with one feature: the text of Song of Courage from the test pack, with no uses and no type. */
async function addSongOfCourage(page: Page) {
  await page.goto("/content/new/race");
  await page.getByRole("textbox", { name: "Name", exact: true }).fill("Tidecaller");
  await page.getByRole("button", { name: "Add a feature" }).click();
  await page.getByRole("textbox", { name: "Feature 1 name" }).fill("Song of Courage");
  await page.getByRole("textbox", { name: "Feature 1 description" }).fill(text("Song of Courage"));
}

test("the uses line and the type line fill the controls with one click each, and go away", async ({ page }) => {
  await addSongOfCourage(page);
  const usesButton = page.getByRole("button", { name: "Feature 1 interactivity: Use this" });
  const typeButton = page.getByRole("button", { name: "Feature 1 type: Use this" });
  await expect(line(usesButton)).toContainText("Suggested: Charisma modifier uses (minimum 1), long rest.");
  await expect(line(typeButton)).toContainText("Suggested type: Bonus Action.");
  await expect(group(page, "Feature 1 Interactivity").getByRole("button", { name: "None" })).toHaveAttribute("aria-pressed", "true");

  await usesButton.click();
  await expect(usesButton).toHaveCount(0);
  await expect(group(page, "Feature 1 Interactivity").getByRole("button", { name: "Scaled" })).toHaveAttribute("aria-pressed", "true");
  await expect(combobox(page, "Feature 1 equal to")).toHaveText("Charisma modifier");
  await expect(combobox(page, "Feature 1 minimum")).toHaveText("1");
  await expect(group(page, "Feature 1 Recharges").getByRole("button", { name: "Long rest" })).toHaveAttribute("aria-pressed", "true");

  await typeButton.click();
  await expect(typeButton).toHaveCount(0);
  await expect(combobox(page, "Feature 1 type")).toHaveText("Bonus Action");
  // The preview puts the feature in Bonus Actions, with a bubble. The title of the section is not a heading in a preview (ORC-489).
  await expect(group(page, "Feature 1 preview").locator("[data-section-title]")).toHaveText("Bonus Actions");
});

test("the feat's own section shows the line of the feat's description", async ({ page }) => {
  await page.goto("/content/new/feat");
  await page.getByRole("textbox", { name: "Name", exact: true }).fill("Tide-Touched");
  await page.getByRole("textbox", { name: "Description", exact: true }).fill(text("Tidal Surge"));
  const usesButton = page.getByRole("button", { name: "Feat interactivity: Use this" });
  await expect(line(usesButton)).toContainText("Suggested: 1 use, long rest.");
  await usesButton.click();
  await expect(group(page, "Feat Interactivity").getByRole("button", { name: "Fixed" })).toHaveAttribute("aria-pressed", "true");
  await expect(usesButton).toHaveCount(0);
});
