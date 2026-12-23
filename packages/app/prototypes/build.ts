/**
 * Builds a prototype into one self-contained HTML file, or serves it (ORC-548, README.md in this folder).
 *
 *   bun run proto <name>        writes prototypes/dist/<name>.html
 *   bun run proto:dev <name>    serves prototypes/<name>/ with hot reload
 *
 * The file holds the script, the CSS and the fonts, so it can be published as an Artifact as it is.
 */
import { copyFileSync, existsSync, readFileSync, rmSync } from "node:fs";
import { basename, join, resolve } from "node:path";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { build, createLogger, createServer, type Plugin, type Rollup } from "vite";

const here = import.meta.dirname;
const args = process.argv.slice(2);
const name = args.find((arg) => !arg.startsWith("--"));
const dev = args.includes("--dev");

if (!name || !/^[a-z0-9-]+$/.test(name) || !existsSync(join(here, name, "index.html"))) {
  console.error(`Usage: bun run proto <name> | bun run proto:dev <name>. <name> is a folder of ${here} with an index.html.`);
  process.exit(1);
}

/**
 * The font files to keep: the Latin subset, about 400 KB. The other subsets (Latin Extended, Cyrillic, Greek,
 * Vietnamese) would add about 1 MB; a rare letter shows in the fallback font.
 */
const KEEP_FONT = /-latin-(?!ext)/;

/** The app's public folder: the CSS names some of its images by an absolute path, such as /potion-swirl.png. */
const publicDir = join(here, "..", "public");

/**
 * Puts the script and the CSS in the HTML file, and the Latin font files in the CSS as data URIs. The style and the
 * script get the ids proto-css and proto-js: the Phone view makes its frame from them.
 */
function inlineEverything(): Plugin {
  return {
    name: "prototype-inline-everything",
    enforce: "post",
    generateBundle(_options, bundle) {
      const html = bundle["index.html"];
      if (html?.type !== "asset") throw new Error("The build gave no index.html.");
      let page = String(html.source);
      for (const [fileName, output] of Object.entries(bundle)) {
        if (output.type === "chunk") {
          // In an inline script, "</script" ends the element, and "<!--" before "<script" changes how the browser reads
          // the rest. The first is safe to escape. The second cannot be escaped in each place it can be, so it stops the build.
          if (/<!--/.test(output.code) && /<script/i.test(output.code)) throw new Error('The script holds "<!--" and "<script": it cannot go inline.');
          // Vite leaves __VITE_PRELOAD__ at each dynamic import, for a list of files to preload. One script has none.
          // The Artifact server refuses a page with a literal U+FFFD, so the script gets the escape.
          const code = output.code
            .replace(/<\/script/gi, "<\\/script")
            .replaceAll("__VITE_PRELOAD__", "void 0")
            .replaceAll("\uFFFD", "\\uFFFD");
          page = page.replace(
            new RegExp(`<script[^>]*src="[^"]*${escapeRegExp(fileName)}"[^>]*></script>`),
            () => `<script type="module" id="proto-js">${code}</script>`,
          );
          delete bundle[fileName];
        } else if (fileName.endsWith(".css")) {
          const css = inlinePublicImages(inlineFonts(String(output.source), bundle)).replace(/<\/style/gi, "<\\/style");
          page = page.replace(new RegExp(`<link[^>]*href="[^"]*${escapeRegExp(fileName)}"[^>]*>`), () => `<style id="proto-css">${css}</style>`);
          delete bundle[fileName];
        }
      }
      for (const fileName of Object.keys(bundle)) if (/\.(woff2?|ttf|otf)$/.test(fileName)) delete bundle[fileName];
      if (/<script[^>]*src=|<link[^>]*stylesheet/.test(page)) throw new Error("A script or a stylesheet is still a separate file.");
      html.source = page;
    },
  };
}

/** Each @font-face of a Latin subset gets its file as a data URI. Each other @font-face goes. */
function inlineFonts(css: string, bundle: Rollup.OutputBundle): string {
  return css.replace(/@font-face\s*\{[^}]*\}/g, (face) => {
    const url = /url\(["']?([^"')]+)["']?\)/.exec(face)?.[1];
    if (!url) return face;
    const fileName = Object.keys(bundle).find((key) => key.endsWith(basename(url)));
    if (!fileName || !KEEP_FONT.test(basename(fileName))) return "";
    const asset = bundle[fileName];
    if (asset?.type !== "asset") return "";
    const data = Buffer.from(asset.source as Uint8Array).toString("base64");
    return face.replace(url, `data:font/woff2;base64,${data}`);
  });
}

/** The Vite logger, less the warning about the public images that inlinePublicImages puts in the CSS later. */
function quietLogger() {
  const logger = createLogger("warn");
  const skip = (message: string) => message.includes("didn't resolve at build time");
  const { warn, warnOnce } = logger;
  logger.warn = (message, options) => skip(message) || warn(message, options);
  logger.warnOnce = (message, options) => skip(message) || warnOnce(message, options);
  return logger;
}

/** Each image of the public folder that the CSS names, as a data URI. */
function inlinePublicImages(css: string): string {
  return css.replace(/url\(["']?\/([\w.-]+\.(png|svg|webp))["']?\)/g, (whole, file: string, type: string) => {
    const path = join(publicDir, file);
    if (!existsSync(path)) return whole;
    const mime = type === "svg" ? "image/svg+xml" : `image/${type}`;
    return `url("data:${mime};base64,${readFileSync(path).toString("base64")}")`;
  });
}

function escapeRegExp(text: string) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

const root = join(here, name);
const outDir = join(here, "dist", `.${name}`);

if (dev) {
  const server = await createServer({ root, configFile: false, plugins: [react(), tailwindcss()], server: { open: false } });
  await server.listen();
  server.printUrls();
} else {
  await build({
    root,
    base: "./",
    configFile: false,
    logLevel: "warn",
    customLogger: quietLogger(),
    plugins: [react(), tailwindcss(), inlineEverything()],
    build: {
      outDir,
      emptyOutDir: true,
      // The fonts stay files until inlineEverything puts only the Latin ones in the CSS.
      assetsInlineLimit: 0,
      cssCodeSplit: false,
      modulePreload: false,
      // One script: a dynamic import of the app (a lazy page) goes in it too.
      rolldownOptions: { output: { codeSplitting: false } },
    },
  });
  const file = join(here, "dist", `${name}.html`);
  copyFileSync(join(outDir, "index.html"), file);
  rmSync(outDir, { recursive: true, force: true });
  console.log(`Wrote ${resolve(file)}`);
}
