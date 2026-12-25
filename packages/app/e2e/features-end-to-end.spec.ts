// The end-to-end pass of the box "Features & traits" (ORC-481, docs/design/features-and-traits.md): four user paths at
// desktop width, one for each story of the feature. The fine checks of each part are in the specs of the part
// (resources, rest-resources, features-tabs, features-organize, features-phone); this spec walks the path as a user does.
//
// 1. A monk spends ki points and rests ("The resource control", "Rests").
// 2. A cleric / paladin spends the shared Channel Divinity in one class tab, and the other tabs show it ("Resources",
//    "The tabs").
// 3. A user makes a tab, adds entries to it, hides an app tab, and resets ("The Organize mode", "The Edit tabs dialog",
//    "A user tab", "Reset").
// 4. A pack class with a resource and an option with a cost gives the resource on the sheet ("A resource in a pack").
//
// The characters are the fixtures of resources.spec.ts: monk-20 (Way of the Open Hand) and cleric-6-paladin-4 (Life
// Domain, Oath of Devotion).

import { join } from "node:path";
import { expect, type Page, test } from "@playwright/test";
import { builder, classCard, newCharacter, openStep } from "./builder-helpers.ts";
import { openWithValues, statusLine, storedPlay, storedValues } from "./play-helpers.ts";

const file = (name: string) => join(import.meta.dirname, `${name}.strict.json`);
const MONK = file("monk-20");
const CLERIC_PALADIN = file("cleric-6-paladin-4");
const ORGANIZATION = "orc-alchemy.sheet/organization";

const features = (page: Page) => page.getByRole("group", { name: "Features & traits" });
const boxTab = (page: Page, name: string) => features(page).getByRole("tablist", { name: "Features & traits" }).getByRole("tab", { name, exact: true });
const panel = (page: Page) => features(page).getByRole("tabpanel");
const bubble = (page: Page, name: string) => panel(page).getByRole("group", { name, exact: true });
const cost = (page: Page, option: string) => panel(page).getByRole("button", { name: new RegExp(`^${option}: spend`) });

/** A rest from the Rest menu of the sheet, finished at once. */
async function rest(page: Page, name: "Short rest" | "Long rest") {
  await page.getByRole("button", { name: "Rest", exact: true }).click();
  await page.getByRole("menuitem", { name }).click();
  const dialog = page.getByRole("dialog", { name });
  await dialog.getByRole("button", { name: "Finish" }).click();
  await expect(dialog).toHaveCount(0);
  await expect(statusLine(page)).toHaveText(`${name} finished.`);
}

test("a monk spends a ki point on Flurry of Blows, gets it back at a short rest, and the count stays after a reload", async ({ page }) => {
  await openWithValues(page, MONK);
  const ki = bubble(page, "Ki");
  await expect(ki.getByRole("button", { name: "Ki, 20 of 20 ki points left" })).toBeVisible();

  await cost(page, "Flurry of Blows").click();
  await expect(statusLine(page)).toHaveText("Flurry of Blows: 1 ki point spent, 19 left.");
  await expect(ki.getByRole("button", { name: "Ki, 19 of 20 ki points left" })).toBeVisible();
  await expect(cost(page, "Flurry of Blows")).toHaveAccessibleName("Flurry of Blows: spend 1 ki point, 19 left");

  await rest(page, "Short rest");
  await expect(ki.getByRole("button", { name: "Ki, 20 of 20 ki points left" })).toBeVisible();
  await expect.poll(async () => (await storedPlay(page)).spent).toEqual({});

  // A spend after the rest saves, and the sheet shows it after a reload.
  await cost(page, "Flurry of Blows").click();
  await expect.poll(async () => (await storedPlay(page)).spent).toEqual({ "resource/monk/ki": 1 });
  await page.reload();
  await expect(bubble(page, "Ki").getByRole("button", { name: "Ki, 19 of 20 ki points left" })).toBeVisible();
});

test("a cleric / paladin spends Channel Divinity in the Cleric tab; the Paladin tab and the All tab show it, and a rest gives it back", async ({ page }) => {
  await openWithValues(page, CLERIC_PALADIN);
  const count = () => bubble(page, "Channel Divinity").getByRole("slider", { name: "Channel Divinity" });

  await boxTab(page, "Cleric").click();
  await cost(page, "Channel Divinity: Turn Undead").click();
  await expect(statusLine(page)).toHaveText("Channel Divinity: Turn Undead: 1 use spent, 1 left.");
  await expect(count()).toHaveAttribute("aria-valuetext", "1 of 2 spent");

  await boxTab(page, "Paladin").click();
  await expect(cost(page, "Channel Divinity: Sacred Weapon")).toBeVisible();
  await expect(count()).toHaveAttribute("aria-valuetext", "1 of 2 spent");

  await boxTab(page, "All").click();
  await expect(bubble(page, "Channel Divinity")).toHaveCount(1);
  await expect(count()).toHaveAttribute("aria-valuetext", "1 of 2 spent");
  await expect.poll(async () => (await storedPlay(page)).spent).toEqual({ "shared/channel-divinity": 1 });

  await rest(page, "Short rest");
  await expect(count()).toHaveAttribute("aria-valuetext", "0 of 2 spent");
  await boxTab(page, "Paladin").click();
  await expect(count()).toHaveAttribute("aria-valuetext", "0 of 2 spent");
});

test("a user makes a tab in Edit tabs, adds two entries to it, hides an app tab, and Reset gives the tabs of the app again", async ({ page }) => {
  await openWithValues(page, MONK);
  const appTabs = await features(page).getByRole("tablist", { name: "Features & traits" }).getByRole("tab").allTextContents();
  expect(appTabs).toContain("Monk");

  await features(page).getByRole("button", { name: "Organize" }).click();
  await features(page).getByRole("button", { name: "Edit tabs" }).click();
  const edit = page.getByRole("dialog", { name: "Edit tabs" });
  await edit.getByRole("textbox", { name: "New tab" }).fill("Combat");
  await edit.getByRole("button", { name: "Add the tab" }).click();
  await expect(edit.getByRole("list", { name: "Tabs" }).getByRole("listitem").filter({ hasText: "Combat" })).toContainText("Your tab");
  await edit.getByRole("button", { name: "Done" }).click();
  await expect(edit).toHaveCount(0);
  await expect(boxTab(page, "Combat")).toHaveAttribute("aria-selected", "true");

  await features(page).getByRole("button", { name: "Add entries" }).click();
  const add = page.getByRole("dialog", { name: "Add entries to Combat" });
  const monk = add.getByRole("group", { name: "Monk", exact: true });
  await monk.getByRole("checkbox", { name: /^Ki with its/ }).click();
  await monk.getByRole("checkbox", { name: "Martial Arts", exact: true }).click();
  await expect(add.getByRole("status")).toHaveText("2 entries in this tab");
  await add.getByRole("button", { name: "Done" }).click();
  const combat = panel(page).getByRole("list", { name: "Combat" });
  await expect(combat.getByText("Ki", { exact: true })).toBeVisible();
  await expect(combat.getByText("Martial Arts", { exact: true })).toBeVisible();

  // Hide the app tab Monk: it leaves the row, and Edit tabs lists it as hidden.
  await features(page).getByRole("button", { name: "Edit tabs" }).click();
  await edit.getByRole("button", { name: "Hide Monk" }).click();
  await expect(edit.getByRole("list", { name: "Tabs" }).getByRole("listitem").filter({ hasText: "Monk" })).toContainText("Hidden");
  await edit.getByRole("button", { name: "Done" }).click();
  await expect(boxTab(page, "Monk")).toHaveCount(0);
  await expect.poll(async () => ((await storedValues(page)).other as Record<string, unknown> | undefined)?.[ORGANIZATION]).toBeTruthy();

  await features(page).getByRole("button", { name: "Reset tabs" }).click();
  await page.getByRole("alertdialog", { name: "Reset Features & traits?" }).getByRole("button", { name: "Reset" }).click();
  await expect(features(page).getByRole("tablist", { name: "Features & traits" }).getByRole("tab")).toHaveText(appTabs);
  await expect(boxTab(page, "All")).toHaveAttribute("aria-selected", "true");
  await expect.poll(async () => ((await storedValues(page)).other as Record<string, unknown> | undefined)?.[ORGANIZATION]).toBeUndefined();
});

/**
 * A pack with the class Tinker: the resource Steam of 3 steam points from level 1, back at a short rest, and the
 * feature Vent, an option that costs 1 steam point. The keys are those of "A resource in a pack".
 */
const STEAM_PACK = `{"Steamworks"
 {:orcpub.dnd.e5/classes
  {:tinker
   {:key :tinker, :name "Tinker", :option-pack "Steamworks", :hit-die 8,
    :profs {:save {:int true, :con true}},
    :orc-alchemy.content/resources
    [{:key :steam, :name "Steam", :description "You build up steam in your pack.", :level 1,
      :unit {:one "steam point", :many "steam points"},
      :amount {:kind :number, :value 3},
      :rest [{:rest :short, :amount :all}]}],
    :traits
    [{:name "Vent", :level 1, :type :action, :description "You vent steam.",
      :orc-alchemy.content/cost {:resource :steam, :amount 1}}]}}}}`;

test("a pack class with a resource gives the character the resource on the sheet, and the cost button of its option spends it", async ({ page }) => {
  await page.goto("/import");
  await page.getByLabel("Load homebrew file").setInputFiles({ name: "steamworks.orcbrew", mimeType: "application/edn", buffer: Buffer.from(STEAM_PACK) });
  await expect(page.getByRole("listitem", { name: "steamworks" })).toBeVisible();

  await newCharacter(page);
  // The card of a pack class names its pack.
  await openStep(page, "Class");
  await classCard(builder(page), "Tinker (Steamworks)").click();
  await page.getByRole("button", { name: "Choose Tinker", exact: true }).click();
  await expect(builder(page).getByRole("button", { name: /^Change Tinker/ })).toBeVisible();
  // The builder saves the character as it changes; its sheet has the same id.
  await page.goto(page.url().replace("/build/", "/sheet/").replace(/#.*$/, ""));
  await expect(page).toHaveURL(/\/sheet\/[0-9a-f-]+$/);

  const steam = bubble(page, "Steam");
  await expect(steam.getByRole("slider", { name: "Steam" })).toHaveAttribute("aria-valuetext", "0 of 3 spent");
  await expect(cost(page, "Vent")).toHaveText("1 steam point");
  await cost(page, "Vent").click();
  await expect(statusLine(page)).toHaveText("Vent: 1 steam point spent, 2 left.");
  await expect(steam.getByRole("slider", { name: "Steam" })).toHaveAttribute("aria-valuetext", "1 of 3 spent");
});
