import { pickOption } from "@orc-alchemy/ui/testing/playwright";
import { expect, test } from "@playwright/test";

// ORC-74: a monster made in the monster form is listed on My Content.
test("a monster made in the monster form is listed on My Content", async ({ page }) => {
  await page.goto("/content/new/monster");
  await page.getByRole("textbox", { name: "Name" }).fill("Mud Imp");
  // A Save with a problem saves nothing and names it in the line at Save (ORC-489).
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByRole("group", { name: "Problems of the form" })).toHaveText("1 problem: Hit points is required. ");
  await pickOption(page.getByRole("combobox", { name: "Hit die count", exact: true }), "3");
  await pickOption(page.getByRole("combobox", { name: "Hit die", exact: true }), "6");
  await page.getByRole("button", { name: "Add action / feature" }).click();
  await page.getByRole("textbox", { name: "Feature 1 name" }).fill("Claw");
  await pickOption(page.getByRole("combobox", { name: "Feature 1 type" }), "Action");
  await page.getByRole("button", { name: "Save" }).click();

  await expect(page).toHaveURL(/\/content$/);
  await expect(page.getByRole("row", { name: /^Default Option Source/ })).toContainText("1 monster");
  await page.getByRole("link", { name: "Default Option Source" }).click();
  await page.getByRole("table", { name: "Entries of Default Option Source" }).getByRole("link", { name: "Edit Mud Imp" }).click();
  await expect(page.getByRole("textbox", { name: "Feature 1 name" })).toHaveValue("Claw");
});
