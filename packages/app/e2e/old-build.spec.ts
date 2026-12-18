import { expect, type Page, test } from "@playwright/test";

// A tab that runs an old build, after a deploy removed the files of that build (ORC-544, theme.md "A page that fails
// to load").

/** The server sends a page in place of the file of the Compendium one time, as the host does for a file that a deploy removed. */
const removeCompendiumFile = (page: Page) =>
  page.route("**/assets/Compendium-*.js", (route) => route.fulfill({ contentType: "text/html", body: "<!doctype html>" }), { times: 1 });

/** The `index.html` that the app fetches names another entry script, as after a deploy. The tab keeps its own build. */
const deployNewBuild = (page: Page) =>
  page.route(
    (url) => url.pathname === "/",
    async (route) => {
      if (route.request().resourceType() !== "fetch") return route.fallback();
      const response = await route.fetch();
      await route.fulfill({ response, body: (await response.text()).replace("/assets/index-", "/assets/index-next-") });
    },
  );

/** Opens the Characters page and marks the document, so that a test can tell whether the tab reloaded. */
async function openTab(page: Page) {
  await page.goto("/characters");
  await page.evaluate(() => Object.assign(window, { sameDocument: true }));
}

const sameDocument = (page: Page) => page.evaluate(() => "sameDocument" in window);
const compendiumTab = (page: Page) => page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "Compendium" });

test("a tab with an old build reloads at the page whose file is gone", async ({ page }) => {
  await openTab(page);
  await removeCompendiumFile(page);
  await deployNewBuild(page);

  await compendiumTab(page).click();
  await expect(page.getByRole("heading", { level: 1, name: "Compendium" })).toBeVisible();
  await expect(page).toHaveURL(/\/compendium$/);
  expect(await sameDocument(page)).toBe(false);
});

test("with no newer build, a page whose file does not load shows a button that reloads", async ({ page }) => {
  await openTab(page);
  await removeCompendiumFile(page);

  await compendiumTab(page).click();
  await expect(page.getByRole("heading", { level: 1, name: "This page failed to load" })).toBeVisible();
  await expect(compendiumTab(page)).toHaveAttribute("aria-current", "page");
  expect(await sameDocument(page)).toBe(true);

  await page.getByRole("button", { name: "Reload this page" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Compendium" })).toBeVisible();
});
