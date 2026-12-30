/**
 * Checks a built prototype (ORC-548, README.md in this folder):
 *
 *   bun run proto:check <name>
 *
 * It opens prototypes/dist/<name>.html in Chromium, shows each variant at 1280px and at 390px, and shows the Phone
 * view of the first variant. When the prototype has a decision round, it checks the Questions panel. It fails on a
 * console error, a page error or an empty variant. It takes no screenshot: screenshot code stays out of the repository
 * (CODING_STANDARDS.md).
 */
import { existsSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { type Browser, chromium, type Page } from "@playwright/test";

const here = import.meta.dirname;
const name = process.argv.slice(2).find((arg) => !arg.startsWith("-"));
const file = name && /^[a-z0-9-]+$/.test(name) ? join(here, "dist", `${name}.html`) : "";

if (!file || !existsSync(file)) {
  console.error("Usage: bun run proto:check <name>. Build it first: bun run proto <name>.");
  process.exit(1);
}

const problems: string[] = [];

async function open(browser: Browser, width: number, height: number, label: string) {
  const page = await browser.newPage({ viewport: { width, height } });
  page.on("console", (message) => message.type() === "error" && problems.push(`${label}: console error: ${message.text()}`));
  page.on("pageerror", (error) => problems.push(`${label}: page error: ${error.message}`));
  await page.goto(pathToFileURL(file).href);
  await page.waitForFunction(() => window.__proto?.ready === true, undefined, { timeout: 15_000 });
  return page;
}

async function show(page: Page, variant: string) {
  await page.evaluate((id) => {
    location.hash = id;
  }, variant);
  await page.waitForTimeout(250);
}

/** True when the stage holds more than an empty element or the error of a failed variant. */
async function filled(page: Page) {
  return page.evaluate(() => {
    const stage = document.querySelector(".proto-stage");
    return !!stage && stage.textContent!.trim() !== "" && !stage.querySelector(".proto-error");
  });
}

const browser = await chromium.launch();
try {
  const desktop = await open(browser, 1280, 900, "desktop");
  const variants = await desktop.evaluate(() => window.__proto!.variants);
  const phone = await open(browser, 390, 844, "390px");
  for (const variant of variants) {
    for (const [page, label] of [
      [desktop, "desktop"],
      [phone, "390"],
    ] as const) {
      await show(page, variant);
      if (!(await filled(page))) problems.push(`${label}: the variant "${variant}" shows nothing, or its error.`);
    }
  }

  // The questions of a decision round: the panel opens by itself, a link to a variant shows that variant, and the
  // panel collapses and expands.
  if (await desktop.evaluate(() => window.__proto!.rounds > 0)) {
    const panel = desktop.locator(".proto-round");
    try {
      await panel.locator(".proto-question").first().waitFor({ timeout: 12_000 });
      const link = panel.locator(".proto-variant-link:not([aria-current])").first();
      if ((await link.count()) > 0) {
        const before = await desktop.evaluate(() => location.hash);
        await link.click();
        await desktop.waitForTimeout(250);
        if ((await desktop.evaluate(() => location.hash)) === before) problems.push("Questions: a link to a variant does not show it.");
        if (!(await filled(desktop))) problems.push("Questions: the variant of a link shows nothing, or its error.");
      }
      // Under the width ROOMY (ProtoApp.tsx) the link has collapsed the panel: expand it, then test the two clicks.
      if ((await panel.locator(".proto-question").count()) === 0) await panel.locator(".proto-round-toggle").click();
      await panel.locator(".proto-round-toggle").click();
      if ((await panel.locator(".proto-question").count()) > 0) problems.push("Questions: the panel does not collapse.");
      await panel.locator(".proto-round-toggle").click();
      if ((await panel.locator(".proto-question").count()) === 0) problems.push("Questions: the panel does not expand again.");
    } catch {
      problems.push("Questions: the panel of the decision round does not open.");
    }
  }

  // The Phone view: the first variant in its frame 390px wide.
  await show(desktop, variants[0]!);
  await desktop.click('[data-proto-option="phone"]');
  const frame = desktop.frameLocator(".proto-phone iframe");
  try {
    await frame.locator(".proto-stage").waitFor({ timeout: 10_000 });
    const width = await frame.locator("body").evaluate(() => window.innerWidth);
    if (width !== 390) problems.push(`Phone view: the frame is ${width}px wide, not 390px.`);
  } catch {
    problems.push("Phone view: the frame shows no prototype.");
  }

  console.log(`Checked ${variants.length} variants at 1280px and 390px, the Questions panel if any, and the Phone view.`);
} finally {
  await browser.close();
}

if (problems.length > 0) {
  console.error(problems.map((problem) => `- ${problem}`).join("\n"));
  process.exit(1);
}
console.log("No problems.");
