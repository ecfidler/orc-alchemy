import { readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "@playwright/test";

const charactersDir = join(import.meta.dirname, "../../../fixtures/characters");

test("an imported character appears in the list and opens its sheet", async ({ page }) => {
  await page.goto("/characters");
  await expect(page.getByText("No characters yet. Make a new character, or import a character file.")).toBeVisible();
  await page.getByRole("link", { name: "Import homebrew and characters" }).click();
  await page.getByLabel("Import character file").setInputFiles(join(charactersDir, "fighter-3-wizard-2.strict.json"));
  await expect(page).toHaveURL(/\/sheet\/[0-9a-f-]+$/);
  const sheetUrl = page.url();

  await page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "Characters" }).click();
  const corvin = page.getByRole("listitem", { name: "Corvin Half-Elven" });
  await expect(corvin).toContainText("Half-Elf · Fighter 3 / Wizard 2");

  await corvin.getByRole("link", { name: "Corvin Half-Elven" }).click();
  await expect(page).toHaveURL(sheetUrl);
  await expect(page.getByRole("heading", { level: 1, name: "Corvin Half-Elven" })).toBeVisible();
});

test("a bundle's characters appear in the list", async ({ page }) => {
  await page.goto("/import");
  await page.getByLabel("Import dmv-export.json").setInputFiles({
    name: "dmv-export.json",
    mimeType: "application/json",
    buffer: Buffer.from(
      JSON.stringify({
        format: "dmv-export",
        version: 1,
        characters: ["fighter-1", "wizard-5"].map((name) => JSON.parse(readFileSync(join(charactersDir, `${name}.strict.json`), "utf8"))),
      }),
    ),
  });
  await expect(page.getByRole("heading", { name: "Imported 2 characters" })).toBeVisible();

  await page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "Characters" }).click();
  await expect(page.getByRole("list", { name: "Characters" }).getByRole("listitem")).toHaveText([/Brannor Ironfist/, /Fimble Nackle/]);
});

test("a character exports from the list", async ({ page }) => {
  await page.goto("/import");
  await page.getByLabel("Import character file").setInputFiles(join(charactersDir, "wizard-5.strict.json"));
  await expect(page).toHaveURL(/\/sheet\/[0-9a-f-]+$/);
  await page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "Characters" }).click();

  const downloading = page.waitForEvent("download");
  await page.getByRole("listitem", { name: "Fimble Nackle" }).getByRole("button", { name: "Export Fimble Nackle" }).click();
  expect((await downloading).suggestedFilename()).toBe("Fimble Nackle.json");
});

test("deleting a character asks first, and it stays deleted after reload", async ({ page }) => {
  await page.goto("/import");
  await page.getByLabel("Import character file").setInputFiles(join(charactersDir, "fighter-1.strict.json"));
  await expect(page).toHaveURL(/\/sheet\/[0-9a-f-]+$/);
  await page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "Characters" }).click();
  const brannor = page.getByRole("listitem", { name: "Brannor Ironfist" });

  const dialog = page.getByRole("alertdialog", { name: "Delete Brannor Ironfist? This cannot be undone." });
  await brannor.getByRole("button", { name: "Delete Brannor Ironfist" }).click();
  await dialog.getByRole("button", { name: "Cancel" }).click();
  await expect(dialog).toHaveCount(0);
  await expect(brannor).toBeVisible();

  await brannor.getByRole("button", { name: "Delete Brannor Ironfist" }).click();
  await dialog.getByRole("button", { name: "Delete" }).click();
  await expect(page.getByText("No characters yet. Make a new character, or import a character file.")).toBeVisible();

  await page.reload();
  await expect(page.getByText("No characters yet. Make a new character, or import a character file.")).toBeVisible();
});

test("at 390px a long name with no space stays in its row, and the two actions stand one over the other (ORC-484)", async ({ page }) => {
  const name = "Pneumonoultramicroscopicsilicovolcanoconiosisborn";
  const fighter = JSON.parse(readFileSync(join(charactersDir, "fighter-1.strict.json"), "utf8"));
  fighter["~:orcpub.entity.strict/values"]["~:orcpub.dnd.e5.character/character-name"] = name;
  await page.goto("/import");
  await page
    .getByLabel("Import character file")
    .setInputFiles({ name: "long-name.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(fighter)) });
  await expect(page).toHaveURL(/\/sheet\/[0-9a-f-]+$/);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/characters");

  const row = page.getByRole("listitem", { name });
  await expect(row).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
  const exportBox = await row.getByRole("button", { name: `Export ${name}` }).boundingBox();
  const deleteBox = await row.getByRole("button", { name: `Delete ${name}` }).boundingBox();
  expect(deleteBox?.y).toBeGreaterThanOrEqual((exportBox?.y ?? 0) + (exportBox?.height ?? 0));
  expect(deleteBox?.x).toBe(exportBox?.x);
});

test("the names line up with a photo, with a sticker and with an image that fails, and the failure moves nothing (ORC-652)", async ({ page }) => {
  const names = { "fighter-1": "Brannor Ironfist", "wizard-5": "Fimble Nackle", "barbarian-5": "Korga Stormhide" };
  const images: Record<string, string> = { "wizard-5": "https://images.example/portrait.svg", "barbarian-5": "https://images.example/gone.svg" };
  await page.route(images["wizard-5"], (route) =>
    route.fulfill({ contentType: "image/svg+xml", body: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 4 3"><path d="M0 0h4v3H0z"/></svg>' }),
  );
  let fail = () => {};
  const waits = new Promise<void>((resolve) => {
    fail = resolve;
  });
  await page.route(images["barbarian-5"], async (route) => {
    await waits;
    await route.fulfill({ status: 404 });
  });
  const characters = Object.keys(names).map((name) => {
    const entity = JSON.parse(readFileSync(join(charactersDir, `${name}.strict.json`), "utf8"));
    if (images[name]) entity["~:orcpub.entity.strict/values"]["~:orcpub.dnd.e5.character/image-url"] = images[name];
    return entity;
  });
  await page.goto("/import");
  await page.getByLabel("Import dmv-export.json").setInputFiles({
    name: "dmv-export.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify({ format: "dmv-export", version: 1, characters })),
  });
  await expect(page.getByRole("heading", { name: "Imported 3 characters" })).toBeVisible();
  await page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "Characters" }).click();

  const row = (name: string) => page.getByRole("listitem", { name });
  const places = () => Promise.all(Object.values(names).map((name) => row(name).getByRole("link", { name }).boundingBox()));
  await expect(row("Fimble Nackle").locator("figure")).toBeVisible();
  await expect(row("Brannor Ironfist").locator("[data-sticker]")).toBeVisible();
  const before = await places();
  expect(new Set(before.map((box) => box?.x)).size).toBe(1);
  fail();
  await expect(row("Korga Stormhide").locator("[data-sticker]")).toBeVisible();
  expect(await places()).toEqual(before);
});
