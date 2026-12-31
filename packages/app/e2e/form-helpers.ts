// The helpers that the e2e specs of the forms share: the druid, the seen forms of a record, and the popup of Wild Shape.
import { join } from "node:path";
import { expect, type Page } from "@playwright/test";
import { showFeatures } from "./play-helpers.ts";

/** Druid 5 with a quarterstaff and a shield. */
export const DRUID = join(import.meta.dirname, "druid-5.strict.json");
export const SEEN_FORMS = "orc-alchemy.sheet/seen-forms";
export const seen = (...forms: [key: string, name: string][]) => ({ [`~:${SEEN_FORMS}`]: forms.map(([key, name]) => ({ "~:key": key, "~:name": name })) });
export const WILD_SHAPE = "resource/druid/wild-shape";
export const popup = (page: Page) => page.getByRole("dialog", { name: "Wild Shape" });
export const opener = (page: Page) => page.getByRole("button", { name: "Transform…" }).first();
export const row = (page: Page, name: string) => popup(page).getByRole("button", { name, exact: true });
export const transform = (page: Page) => popup(page).getByRole("button", { name: /^Transform into / });

export async function openPopup(page: Page) {
  await showFeatures(page);
  await opener(page).click();
  await expect(popup(page).getByRole("textbox", { name: "Search forms" })).toBeVisible();
}
