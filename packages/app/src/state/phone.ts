// The phone width of the Spells panel (docs/design/spells-panel.md "On a phone"): at 600px and less the panel fills
// the screen, the list and the spell view are two views (SpellPanes), and the Spell slots block starts folded
// (ORC-501).
import { useSyncExternalStore } from "react";

/** The width at and under which the panel is a phone layout. */
const PHONE = "(max-width: 600px)";

const subscribePhone = (change: () => void) => {
  const query = window.matchMedia?.(PHONE);
  query?.addEventListener("change", change);
  return () => query?.removeEventListener("change", change);
};

/** True at 600px and less. jsdom has no matchMedia: there it is false. */
export const usePhone = () => useSyncExternalStore(subscribePhone, () => window.matchMedia?.(PHONE).matches ?? false);
