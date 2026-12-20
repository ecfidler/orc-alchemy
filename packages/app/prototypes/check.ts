/**
 * Checks a built prototype (ORC-548, README.md in this folder):
 *
 *   bun run proto:check <name> [--scale 2]
 *
 * It opens prototypes/dist/<name>.html in Chromium, shows each variant at 1280px and at 390px, and shows the Phone
 * view of the first variant. It fails on a console error, a page error or an empty variant, and writes a screenshot
 * of each to prototypes/dist/shots/<name>/. Use --scale 2 for screenshots that the owner sees.
 */
import { existsSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { type Browser, chromium, type Page } from "@playwright/test";

const here = import.meta.dirname;
const args = process.argv.slice(2).filter((arg) => arg !== "--");
const name = args[0];
const scaleAt = args.indexOf("--scale");
const scale = scaleAt >= 0 ? Number(args[scaleAt + 1]) : 1;
const file = name ? join(here, "dist", `${name}.html`) : "";

if (!name || !existsSync(file)) {
  console.error(`Usage: bun run proto:check <name> [--scale 2]. Build it first: bun run proto <name>.`);
  process.exit(1);
}

const shots = join(here, "dist", "shots", name);
mkdirSync(shots, { recursive: true });
const problems: string[] = [];

async function open(browser: Browser, width: number, height: number, label: string) {
  const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: scale });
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
      await page.screenshot({ path: join(shots, `${variant}-${label}.png`), fullPage: true });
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
  await desktop.screenshot({ path: join(shots, `${variants[0]}-phone-view.png`) });
  await desktop.click('[data-proto-option="desktop"]');

  console.log(`${variants.length} variants at 1280px and 390px, and the Phone view. Screenshots: ${shots}`);
} finally {
  await browser.close();
}

if (problems.length > 0) {
  console.error(problems.map((problem) => `- ${problem}`).join("\n"));
  process.exit(1);
}
console.log("No problems.");
