import { expect, type Page, test } from "@playwright/test";
import { newDraftId, packItemDraftId } from "../src/storage/form-drafts.ts";
import { draftName } from "./homebrew-helpers.ts";

// ORC-514: a homebrew form with changes keeps a draft in the browser, so a reload does not lose the changes.
const NEW_FEAT = newDraftId("feat");
const DEFAULT = "Default Option Source";

/** Records each dialog of the browser, such as the warning of a reload, and accepts it. */
function dialogs(page: Page): string[] {
  const seen: string[] = [];
  page.on("dialog", (dialog) => {
    seen.push(dialog.type());
    void dialog.accept();
  });
  return seen;
}

for (const width of [1280, 390]) {
  test(`at ${width}px, a reload of a changed new form asks nothing and opens the changes with the note`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await page.goto("/content/new/feat");
    const name = page.getByRole("textbox", { name: "Name" });
    await name.fill("Keen Mind");
    await expect.poll(() => draftName(page, NEW_FEAT)).toBe("Keen Mind");

    const seen = dialogs(page);
    await page.reload();
    await expect(name).toHaveValue("Keen Mind");
    expect(seen).toEqual([]);
    const note = page.getByRole("status").filter({ hasText: "This form has your changes from" });
    await expect(note).toContainText(/This form has your changes from \d{1,2} [A-Z][a-z]{2}( \d{4})?, \d{1,2}:\d{2} [AP]M\. They are not saved\./);
    // The note is directly under the title, the page does not scroll to the side, and Discard changes is in reach.
    expect(await page.locator("h1 + div .ui-alert-note").count()).toBe(1);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
    const discard = note.getByRole("button", { name: "Discard changes" });
    await expect(discard).toBeInViewport();

    await discard.click();
    await expect(name).toHaveValue("");
    await expect(note).toBeHidden();
    // The status toast says it, with Undo, and shows at the top of the screen, clear of the bar of the form.
    const toast = page.locator("[data-toast-status]");
    await expect(toast).toHaveText("Discarded the changes.");
    const undo = page.getByRole("button", { name: "Undo" });
    await expect(undo).toBeFocused();
    await expect(undo).toBeInViewport();
    const [toastBox, barBox] = await Promise.all([toast.boundingBox(), page.locator("[data-form-bar]").boundingBox()]);
    expect(toastBox!.y + toastBox!.height).toBeLessThanOrEqual(barBox!.y);
    await expect.poll(() => draftName(page, NEW_FEAT)).toBeNull();

    await undo.click();
    await expect(name).toHaveValue("Keen Mind");
    await expect(discard).toBeFocused();
    await expect(toast).toHaveText("");
    await expect.poll(() => draftName(page, NEW_FEAT)).toBe("Keen Mind");
  });
}

test("a reload of a changed stored item opens its changes again", async ({ page }) => {
  await page.goto("/content/new/feat");
  const name = page.getByRole("textbox", { name: "Name" });
  await name.fill("Keen Mind");
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page).toHaveURL(/\/content$/);

  const id = packItemDraftId(DEFAULT, "orcpub.dnd.e5/feats", "keen-mind");
  await page.goto(`/content/edit/feat/${encodeURIComponent(DEFAULT)}/keen-mind`);
  await name.fill("Keener Mind");
  await expect.poll(() => draftName(page, id)).toBe("Keener Mind");
  await page.reload();
  await expect(name).toHaveValue("Keener Mind");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Edit feat: Keen Mind");
  await expect(page.getByRole("button", { name: "Discard changes" })).toBeVisible();
});
