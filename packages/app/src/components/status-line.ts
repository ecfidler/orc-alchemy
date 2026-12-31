// The status line that a screen reader reads (ORC-511), and the text of a move that the Organize mode, the Edit tabs
// dialog and the feature list of the homebrew forms say on it. Each part keeps its own element for the line (its role,
// its place, a portal), and puts the `said` text of `useAnnounce` in it.
import { useCallback, useEffect, useState } from "react";

/**
 * The text of a status line. `say(text)` gives it a new text, and `clear()` empties it. A live region reads only a text
 * that changed, so each second text ends with a no-break space: a text that is the same as the last one is read again.
 * `said` is the text to put in the element of the line.
 */
export function useAnnounce(): { said: string; say: (text: string) => void; clear: () => void } {
  const [line, setLine] = useState({ text: "", count: 0 });
  const say = useCallback((text: string) => setLine((last) => ({ text, count: last.count + 1 })), []);
  const clear = useCallback(() => setLine((last) => ({ text: "", count: last.count })), []);
  const said = line.text !== "" && line.count % 2 === 0 ? `${line.text}\u00a0` : line.text;
  return { said, say, clear };
}

/** How long the count of a search waits for the user to stop typing. */
const SEARCH_MESSAGE_DELAY_MS = 500;

/**
 * Says the number of rows that match a search when the user stops typing, as the list does not say that it changed.
 * `query` is the search, and `text` is null without one.
 */
export function useSearchMessage(query: string, text: string | null, say: (text: string) => void) {
  // biome-ignore lint/correctness/useExhaustiveDependencies: the count is said when the query changes, not when a row changes.
  useEffect(() => {
    if (text === null) return;
    const timer = setTimeout(() => say(text), SEARCH_MESSAGE_DELAY_MS);
    return () => clearTimeout(timer);
  }, [query]);
}

/** The text of a move: "Turn Undead moved up: place 2 of 7." after an arrow, "Turn Undead moved: place 2 of 7." after a drag. */
export function movedText(name: string, { by, from, to }: { by: "drag" | "arrow"; from: number; to: number }, count: number): string {
  const way = by === "arrow" ? (to < from ? " up" : " down") : "";
  return `${name} moved${way}: place ${to + 1} of ${count}.`;
}
