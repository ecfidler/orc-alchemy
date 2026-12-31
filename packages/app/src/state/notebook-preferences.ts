// The choices of the notebook look (ORC-644, ORC-646, docs/design/notebook.md, "The two preferences"). They stay in this browser
// and are never exported. Each one is on by default. When localStorage cannot be read or written, the choice stays in
// memory until the page reloads (storedValue of @orc-alchemy/ui).
import { storedValue, useStoredValue } from "@orc-alchemy/ui";

/** The localStorage key of the dotted background. The value "off" turns the dots off; with no value they are on. */
export const DOTS_KEY = "alchemy-dots";

/** The localStorage key of the tape on the character sheet, with the same values. */
export const TAPE_KEY = "alchemy-sheet-tape";

const onByDefault = (key: string) =>
  storedValue<boolean>(key, {
    parse: (stored) => stored !== "off",
    serialize: (on) => (on ? null : "off"),
    fallback: true,
  });

const dotsStore = onByDefault(DOTS_KEY);

/** True while the pages have their dots, and the function that turns them on or off. */
export const useDots = () => useStoredValue(dotsStore, true);

const tapeStore = onByDefault(TAPE_KEY);

/** True while the character sheet has its tape, and the function that turns it on or off. The Characters page keeps its tape. */
export const useSheetTape = () => useStoredValue(tapeStore, true);
