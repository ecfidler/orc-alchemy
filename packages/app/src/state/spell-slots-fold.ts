// The fold of the Spell slots block in the Spells panel (ORC-286, ORC-501,
// docs/design/spells-panel.md "Where the circles are"). Until the user sets
// the fold, the block is open, and at 600px and less it is folded. When the
// user folds or opens it, it stays so on this device, at each width: the fold
// is state of this browser only, as the theme is. It is not a Preference and
// not a part of the character. When localStorage cannot be read or written,
// as in some private windows, the fold stays in memory until the page
// reloads (storedValue of @orc-alchemy/ui).
import { storedValue, useStoredValue } from "@orc-alchemy/ui";
import { usePhone } from "./phone.ts";

/**
 * The localStorage key of the fold. The value "1" is a folded block, and "0" an open block. With no value the user
 * has not set the fold: the width sets it.
 */
export const SPELL_SLOTS_FOLDED_KEY = "spell-slots-folded";

const foldStore = storedValue<boolean | null>(SPELL_SLOTS_FOLDED_KEY, {
  parse: (stored) => (stored === "1" ? true : stored === "0" ? false : null),
  serialize: (value) => (value === null ? null : value ? "1" : "0"),
  fallback: null,
});

/** True while the Spell slots block is folded, and the function that folds or opens it. */
export function useSpellSlotsFolded(): [boolean, (folded: boolean) => void] {
  const [stored, setStored] = useStoredValue(foldStore, null);
  const phone = usePhone();
  return [stored ?? phone, setStored];
}
