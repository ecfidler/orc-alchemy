// The two ways through a form in the real app (ORC-667, docs/design/wild-shape.md): a druid from the first seen form to a
// long rest, and a wizard with Polymorph. The keyboard and the phone go through the same parts in wild-shape.spec.ts.
import { join } from "node:path";
import { expect, type Page, test } from "@playwright/test";
import { DRUID, openPopup, popup, row, transform, WILD_SHAPE } from "./form-helpers.ts";
import { openWithValues, statusLine, storedPlay, toast } from "./play-helpers.ts";

const WIZARD = join(import.meta.dirname, "wizard-7.strict.json");

const hitPoints = (page: Page) => page.getByRole("button", { name: /^Hit points, / });
const formTab = (page: Page, name: string) => page.getByRole("tab", { name });

async function damage(page: Page, amount: string) {
  await hitPoints(page).click();
  const dialog = page.getByRole("dialog", { name: "Hit points" });
  await dialog.getByRole("textbox", { name: "Amount" }).fill(amount);
  await dialog.getByRole("button", { name: "Damage", exact: true }).click();
  await expect(dialog).toHaveCount(0);
}
const undo = (page: Page) => toast(page).getByRole("button", { name: "Undo" }).click();

test("a druid chooses a seen form, transforms, drops to 0 hit points, takes it back with Undo, and turns back at a long rest", async ({ page }) => {
  await openWithValues(page, DRUID);
  const normal = (await hitPoints(page).textContent())!;
  const full = Number(normal.split("/")[1]);
  await openPopup(page);
  await popup(page).getByRole("checkbox", { name: "Seen: Wolf", exact: true }).click();
  await popup(page).getByRole("button", { name: "Done" }).click();
  await row(page, "Wolf").click();
  await transform(page).click();
  await expect(statusLine(page)).toHaveText("Transformed: Wolf. Wild Shape −1 (1 left).");
  await expect(formTab(page, "Wild Shape - Wolf")).toBeFocused();
  await expect(hitPoints(page)).toHaveText("11 / 11");

  // The Wolf has 11, so 4 of the 15 go to the normal hit points.
  await damage(page, "15");
  await expect(formTab(page, "Wild Shape - Wolf")).toHaveCount(0);
  await expect(hitPoints(page)).toHaveText(`${full - 4} / ${full}`);
  await expect(toast(page).filter({ hasText: "Wolf" })).toBeVisible();
  await undo(page);
  await expect(hitPoints(page)).toHaveText("11 / 11");
  await damage(page, "8");
  await expect(hitPoints(page)).toHaveText("3 / 11");

  await page.getByRole("button", { name: "Rest", exact: true }).click();
  await page.getByRole("menuitem", { name: "Long rest" }).click();
  const rest = page.getByRole("dialog", { name: "Long rest" });
  await expect(rest).toContainText("Wild Shape - Wolf");
  await rest.getByRole("button", { name: "Finish" }).click();
  await expect(hitPoints(page)).toHaveText(normal);
  await expect.poll(async () => (await storedPlay(page)).form ?? null).toBeNull();
  expect(((await storedPlay(page)).spent as Record<string, number>)[WILD_SHAPE] ?? 0).toBe(0);
  await page.reload();
  await expect(hitPoints(page)).toHaveText(normal);
});

test("a wizard casts Polymorph on themself: the slot, the mark and the Giant Ape; 0 hit points end the two, and Undo gives them back", async ({ page }) => {
  await openWithValues(page, WIZARD);
  const normal = (await hitPoints(page).textContent())!;
  await page.getByRole("button", { name: "All spells" }).click();
  const panel = page.getByRole("dialog", { name: "Spells" });
  await panel.getByRole("button", { name: /^Polymorph/ }).click();
  await panel.getByRole("button", { name: "Cast on yourself" }).click();
  const forms = page.getByRole("dialog", { name: "Polymorph" });
  await forms.getByRole("textbox", { name: "Search forms" }).fill("giant ape");
  await forms.getByRole("button", { name: /^Giant Ape/ }).click();
  await forms.getByRole("button", { name: /^Transform into Giant Ape/ }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(statusLine(page)).toHaveText("Transformed: Giant Ape. 4th-level slots −1 (0 left).");
  const tab = formTab(page, "Polymorph - Giant Ape");
  await expect(tab).toBeFocused();
  await expect(hitPoints(page)).toHaveText("157 / 157");
  const inForm = { concentration: "polymorph", form: { source: "polymorph", ownCast: true, creature: { key: "giant-ape" } } };
  await expect.poll(() => storedPlay(page)).toMatchObject(inForm);
  // The mind of the ape cannot cast.
  await expect(page.getByText("No casting in this form").first()).toBeVisible();

  await damage(page, "157");
  await expect(tab).toHaveCount(0);
  await expect(hitPoints(page)).toHaveText(normal);
  await expect.poll(async () => (await storedPlay(page)).concentration ?? null).toBeNull();
  await undo(page);
  await expect(tab).toBeVisible();
  await expect.poll(() => storedPlay(page)).toMatchObject(inForm);
});
