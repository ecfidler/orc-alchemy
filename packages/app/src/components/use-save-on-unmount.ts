// The save of a field that leaves the page with a draft in it: the fields of the item panel (InventoryItemControls.tsx) and
// of the coin popup (CoinPopup.tsx).
import { useEffect, useLayoutEffect, useRef } from "react";

/**
 * Calls the save of the last render when the field leaves the page. A popup that closes on Escape takes the field away
 * with the focus in it, and React fires no blur then, thus the draft would be lost. The save writes only a draft that is
 * valid and differs from the saved value.
 */
export function useSaveOnUnmount(save: () => void) {
  const latest = useRef(save);
  useLayoutEffect(() => {
    latest.current = save;
  });
  useEffect(() => () => latest.current(), []);
}
