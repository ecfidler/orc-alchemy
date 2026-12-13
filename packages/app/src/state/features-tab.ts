// The open tab of the box "Features & traits" (ORC-472, docs/design/features-and-traits.md "The open tab"). The sheet
// opens on the tab that was open last for the character on this device. The tab is state of this browser only, as the
// theme is: it is not a part of the character record, and an export does not hold it. A new character, another device
// and an import (a new id) have no stored tab and open on All. The tabs are in localStorage under one key, by the id of
// the character. When localStorage cannot be read or written, as in some private windows, the tabs stay in memory
// until the page reloads (storedValue of @orc-alchemy/ui).
import { storedValue } from "@orc-alchemy/ui";

/** The localStorage key of the open tabs. Its value is an object: the id of a character to the id of its open tab. */
export const FEATURES_TAB_KEY = "features-tab";

/** The open tabs by the id of the character. A value that is not well formed reads as none. */
type OpenTabs = Record<string, string>;

/** Each read gives a new object: do not give this store to useStoredValue, which compares two reads with Object.is. */
const tabStore = storedValue<OpenTabs>(FEATURES_TAB_KEY, {
  parse: (stored) => {
    const value: unknown = JSON.parse(stored ?? "{}");
    if (typeof value !== "object" || value === null || Array.isArray(value)) return {};
    return Object.fromEntries(Object.entries(value).filter((entry): entry is [string, string] => typeof entry[1] === "string"));
  },
  // The All tab is the default, so no stored tab removes the key.
  serialize: (tabs) => (Object.keys(tabs).length === 0 ? null : JSON.stringify(tabs)),
  fallback: {},
});

/** The stored open tab of the character `id`, or undefined. */
export function storedFeaturesTab(id: string): string | undefined {
  return tabStore.read()[id];
}

/** Keeps `tab` as the open tab of the character `id`. The All tab is the default, so it removes the entry. */
export function storeFeaturesTab(id: string, tab: string) {
  const { [id]: _old, ...others } = tabStore.read();
  tabStore.write(tab === "all" ? others : { ...others, [id]: tab });
}
