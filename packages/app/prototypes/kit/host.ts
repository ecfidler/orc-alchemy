import type { States } from "./store.ts";

/**
 * The parts of the Artifact host that the kit uses. Outside an Artifact, for example a local file or `proto:dev`,
 * `window.claude` is not there, and each function here works without it.
 */
type Comments = {
  canSendToClaude(): Promise<string>;
  anchorFor(element: Element): Promise<unknown>;
  sendToClaude(input: { anchor: unknown; text: string }): Promise<unknown>;
};
type Hot = {
  data?: unknown;
  ready?(start: (data: unknown) => void): void;
  snapshot?(take: () => unknown): void;
};
type ClaudeHost = { hot?: Hot; use?(name: "comments"): Promise<Comments | null> };

function host(): ClaudeHost | undefined {
  return (window as unknown as { claude?: ClaudeHost }).claude;
}

/** What the page keeps through a reload: the state of each variant, the theme and the view. */
export type Saved = { states?: States; theme?: Theme; view?: View };
export type Theme = "light" | "dark";
export type View = "desktop" | "phone";

const storageKey = (slug: string) => `prototype:${slug}`;

/**
 * Calls `start` with what the page saved. In an Artifact, a new version reloads the page: `claude.hot` gives back
 * the state of the last version. Otherwise the browser storage of this viewer gives it, when there is one.
 */
export function boot(slug: string, start: (saved: Saved) => void) {
  const hot = host()?.hot;
  if (hot?.ready) {
    hot.ready((data) => start(isSaved(data) ? data : readLocal(slug)));
    return;
  }
  start(readLocal(slug));
}

/** Keeps what the page saves, in `claude.hot` and in the browser storage of this viewer. */
export function keep(slug: string, take: () => Saved) {
  host()?.hot?.snapshot?.(take);
  try {
    localStorage.setItem(storageKey(slug), JSON.stringify(take()));
  } catch {
    // No storage in this frame: the state lasts until a reload.
  }
}

function readLocal(slug: string): Saved {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(storageKey(slug)) ?? "{}");
    return isSaved(value) ? value : {};
  } catch {
    return {};
  }
}

function isSaved(value: unknown): value is Saved {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/**
 * Sets the theme of the page and keeps it. The Artifact viewer sets `data-theme` on the root to follow claude.ai, but
 * a prototype opens in Light and changes only with its own Theme toggle (the rule of this project).
 */
export function lockTheme(getTheme: () => Theme) {
  const root = document.documentElement;
  const apply = () => {
    if (root.dataset.theme !== getTheme()) root.dataset.theme = getTheme();
  };
  apply();
  const observer = new MutationObserver(apply);
  observer.observe(root, { attributes: true, attributeFilter: ["data-theme"] });
  return () => observer.disconnect();
}

let comments: Promise<Comments | null> | undefined;

/** Starts to load the comments of the Artifact, so that a note can go to the thread. */
export function loadComments() {
  comments ??=
    host()
      ?.use?.("comments")
      .catch(() => null) ?? Promise.resolve(null);
}

/**
 * Sends a note to the Claude thread that watches the Artifact, as a comment on `anchor`. If the page cannot send it,
 * the note goes to the clipboard. Call it only from the viewer's click.
 */
export async function sendNote(text: string, anchor: Element): Promise<"sent" | "copied" | "failed"> {
  loadComments();
  try {
    const api = await comments;
    if (api && (await api.canSendToClaude()) === "available") {
      await api.sendToClaude({ anchor: await api.anchorFor(anchor), text });
      return "sent";
    }
  } catch {
    // Fall back to the clipboard below.
  }
  try {
    await navigator.clipboard.writeText(text);
    return "copied";
  } catch {
    return "failed";
  }
}
