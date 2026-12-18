// A tab keeps the build that it loaded, and a deploy removes the files of that build from the server. The lazy part
// of a page then fails to load in the tab (ORC-544). This module finds whether the server has a build that is not the
// build of the tab, and reloads the tab for it.

/**
 * The sessionStorage key of the build that the tab last reloaded from. The value is the entry script of that build.
 * When a reload gives the same build again, the tab does not reload a second time.
 */
export const RELOADED_FROM_KEY = "reloaded-from-build";

const ENTRY_SCRIPT = 'script[type="module"][src]';

/** The entry script that a document names: the first module script with an address. The name has the hash of the build. */
const entryOf = (page: Document) => page.querySelector(ENTRY_SCRIPT)?.getAttribute("src") ?? null;

/**
 * True when `index.html` on the server names an entry script that is not the entry script of this tab. False when the
 * server does not answer in 4 seconds, for example with no connection, and when the answer is not a page of the app.
 */
async function newBuildIsLive(entry: string): Promise<boolean> {
  try {
    const response = await fetch("/", { cache: "no-store", signal: AbortSignal.timeout(4000) });
    if (!response.ok) return false;
    const live = entryOf(new DOMParser().parseFromString(await response.text(), "text/html"));
    return live !== null && live !== entry;
  } catch {
    return false;
  }
}

/** True when the tab already reloaded from this build. When it did not, records the build. */
function reloadedFrom(entry: string): boolean {
  try {
    if (sessionStorage.getItem(RELOADED_FROM_KEY) === entry) return true;
    sessionStorage.setItem(RELOADED_FROM_KEY, entry);
    return false;
  } catch {
    // With no sessionStorage, nothing can stop a second reload, so there is no first one.
    return true;
  }
}

let check: Promise<boolean> | null = null;

/**
 * Reloads the tab when the server has a newer build, and resolves to true. Resolves to false, with no reload, when the
 * server has the build of the tab, when the server does not answer, and when the tab already reloaded from this build.
 * Calls made while one check runs share that check. Call it only where a reload loses no work of the user, for
 * example in place of a page that failed to load.
 */
export function reloadForNewBuild(reload: () => void = () => window.location.reload()): Promise<boolean> {
  check ??= (async () => {
    const entry = entryOf(document);
    if (entry === null || !(await newBuildIsLive(entry)) || reloadedFrom(entry)) return false;
    reload();
    return true;
  })().finally(() => {
    check = null;
  });
  return check;
}
