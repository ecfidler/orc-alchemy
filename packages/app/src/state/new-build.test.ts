import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { RELOADED_FROM_KEY, reloadForNewBuild } from "./new-build.ts";

const indexHtml = (entry: string) =>
  `<!doctype html><html><head><script type="module" crossorigin src="${entry}"></script></head><body><div id="root"></div></body></html>`;

/** Makes this document the page of the build with the entry script `entry`. */
function runBuild(entry: string) {
  const script = document.createElement("script");
  script.type = "module";
  script.setAttribute("src", entry);
  document.head.append(script);
}

/** The server answers the request for `index.html` with `answer`. */
const serve = (answer: () => Promise<Response>) => vi.stubGlobal("fetch", vi.fn(answer));

beforeEach(() => runBuild("/assets/index-old.js"));

afterEach(() => {
  document.head.replaceChildren();
  sessionStorage.clear();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

test("the tab reloads when index.html on the server names another entry script", async () => {
  serve(async () => new Response(indexHtml("/assets/index-new.js")));
  const reload = vi.fn();
  expect(await reloadForNewBuild(reload)).toBe(true);
  expect(reload).toHaveBeenCalledTimes(1);
  expect(fetch).toHaveBeenCalledWith("/", expect.objectContaining({ cache: "no-store" }));
  expect(sessionStorage.getItem(RELOADED_FROM_KEY)).toBe("/assets/index-old.js");
});

test("the tab does not reload when the server has the build of the tab", async () => {
  serve(async () => new Response(indexHtml("/assets/index-old.js")));
  const reload = vi.fn();
  expect(await reloadForNewBuild(reload)).toBe(false);
  expect(reload).not.toHaveBeenCalled();
  expect(sessionStorage.getItem(RELOADED_FROM_KEY)).toBeNull();
});

test("the tab does not reload when the server does not answer, or answers with no page of the app", async () => {
  const reload = vi.fn();
  serve(() => Promise.reject(new TypeError("Failed to fetch")));
  expect(await reloadForNewBuild(reload)).toBe(false);
  serve(async () => new Response("Bad gateway", { status: 502 }));
  expect(await reloadForNewBuild(reload)).toBe(false);
  serve(async () => new Response("<!doctype html><title>Sign in</title>"));
  expect(await reloadForNewBuild(reload)).toBe(false);
  expect(reload).not.toHaveBeenCalled();
});

test("the tab reloads one time only from a build", async () => {
  serve(async () => new Response(indexHtml("/assets/index-new.js")));
  const reload = vi.fn();
  expect(await reloadForNewBuild(reload)).toBe(true);
  // The reload gave the old build again, for example from a cache.
  expect(await reloadForNewBuild(reload)).toBe(false);
  expect(reload).toHaveBeenCalledTimes(1);
});

test("the tab does not reload when sessionStorage cannot be written", async () => {
  serve(async () => new Response(indexHtml("/assets/index-new.js")));
  vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
    throw new DOMException("denied", "SecurityError");
  });
  const reload = vi.fn();
  expect(await reloadForNewBuild(reload)).toBe(false);
  expect(reload).not.toHaveBeenCalled();
});

test("calls made while a check runs share the check", async () => {
  serve(async () => new Response(indexHtml("/assets/index-new.js")));
  const reload = vi.fn();
  expect(await Promise.all([reloadForNewBuild(reload), reloadForNewBuild(reload)])).toEqual([true, true]);
  expect(fetch).toHaveBeenCalledTimes(1);
  expect(reload).toHaveBeenCalledTimes(1);
});

test("a document with no entry script, as in a test, does not ask the server", async () => {
  document.head.replaceChildren();
  serve(async () => new Response(indexHtml("/assets/index-new.js")));
  const reload = vi.fn();
  expect(await reloadForNewBuild(reload)).toBe(false);
  expect(fetch).not.toHaveBeenCalled();
});
