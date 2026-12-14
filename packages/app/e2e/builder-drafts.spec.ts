// The draft of the builder, in a browser: the status says Saved once the draft is written (ORC-488), a reload mid-edit
// saves the draft with no note, and Done or leaving the builder stores the changes.
import { expect, type Page, test } from "@playwright/test";
import { newCharacter, openStep, pickIn, section } from "./builder-helpers.ts";
import { summaryCard } from "./sheet-panel.ts";

/** The count of drafts stored, read from IndexedDB: a change is kept as a draft at once. */
const draftCount = (page: Page) =>
  page.evaluate(
    () =>
      new Promise<number>((resolve, reject) => {
        const open = indexedDB.open("alchemy-5e");
        open.onerror = () => reject(open.error);
        open.onsuccess = () => {
          const count = open.result.transaction("drafts").objectStore("drafts").count();
          count.onerror = () => reject(count.error);
          count.onsuccess = () => {
            open.result.close();
            resolve(count.result);
          };
        };
      }),
  );

test("a reload mid-edit asks first, then saves the draft with no note (ORC-488)", async ({ page }) => {
  await newCharacter(page);
  const race = summaryCard(page).getByLabel("Race", { exact: true });
  await expect(page.getByRole("status", { name: "Save status" })).toHaveText("Saved");
  await openStep(page, "Race");
  await pickIn(section(page, "Race"), "Dwarf");
  await expect(race).toHaveText("Dwarf (Hill Dwarf)");
  // The draft is written at once, so the status stays Saved, with no Save button.
  await expect.poll(() => draftCount(page)).toBe(1);
  await expect(page.getByRole("status", { name: "Save status" })).toHaveText("Saved");
  await expect(page.getByRole("button", { name: "Save" })).toHaveCount(0);

  // Autosave has not run yet, so leaving asks first.
  let dialogType = "";
  page.once("dialog", (dialog) => {
    dialogType = dialog.type();
    return dialog.accept();
  });
  await page.reload();
  expect(dialogType).toBe("beforeunload");
  await expect(race).toHaveText("Dwarf (Hill Dwarf)");
  // The draft saves at once on the open: nothing was lost, so no note.
  await expect.poll(() => draftCount(page)).toBe(0);
  await expect(page.getByRole("status", { name: "Save status" })).toHaveText("Saved");
  await expect(page.getByText(/were recovered/)).toHaveCount(0);
});

test("Done saves the changes before the sheet opens, and leaving the builder saves them too (ORC-488)", async ({ page }) => {
  await newCharacter(page);
  const builder = page.getByRole("region", { name: "Builder" });
  const race = summaryCard(page).getByLabel("Race", { exact: true });
  await openStep(page, "Race");
  await pickIn(section(page, "Race"), "Dwarf");
  await expect.poll(() => draftCount(page)).toBe(1);
  await page.getByRole("link", { name: "Done" }).click();
  await expect(page.getByRole("link", { name: "Edit" })).toBeVisible();
  await expect.poll(() => draftCount(page)).toBe(0);
  await expect(page.getByRole("status", { name: "Save status" })).toHaveText("Saved");
  await page.goBack();

  // Nothing is pending, so a reload does not ask (Playwright would dismiss the prompt and stay). The reload opens
  // the step of the URL, Race (ORC-434).
  await page.reload();
  await expect(race).toHaveText("Dwarf (Hill Dwarf)");
  await expect(builder.getByRole("heading", { level: 2 })).toHaveText("Race");
  await expect(page.getByRole("status", { name: "Save status" })).toHaveText("Saved");
  await expect(page.getByText(/were recovered/)).toHaveCount(0);

  // A move to the list saves at once: the list shows the change before autosave would have run.
  await pickIn(section(page, "Race"), "Elf");
  await expect(race).toHaveText("Elf (High Elf)");
  await page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "Characters" }).click();
  // A character with no class shows its race only.
  await expect(page.getByRole("listitem", { name: "Unnamed character" }).locator("p")).toHaveText("Elf", { timeout: 3000 });
  await expect.poll(() => draftCount(page)).toBe(0);
});
