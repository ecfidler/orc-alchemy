// The order of a list of a form (ORC-511, docs/design/homebrew-forms.md "Features"): a move of an item and a copy of
// an item, as pure functions on an array, and the stable keys of the cards of a list. The feature cards use them;
// another list of the forms can use them too.
import { useState } from "react";

/** The list with the item at `from` at the place `to`, and the other items in their order. A place out of the list changes nothing. */
export function moveItem<T>(list: readonly T[], from: number, to: number): T[] {
  if (from === to || from < 0 || to < 0 || from >= list.length || to >= list.length) return [...list];
  const next = [...list];
  const [item] = next.splice(from, 1);
  next.splice(to, 0, item);
  return next;
}

/** The keys of the items of a list, beside it: they are not in the record. */
export interface ListKeys {
  /** The key of each item, in the order of the list. */
  ids: readonly number[];
  /**
   * Changes the keys as the list changes: call it with the change of the list, before the record changes, in the same
   * event. `next()` gives a new key, for a new item. Write `to` as a pure function: React can call it two times.
   */
  change: (to: (ids: readonly number[], next: () => number) => readonly number[]) => void;
}

/** The keys in state, and the last key that the list gave, so that a new key is never an old one. */
type KeyState = { ids: readonly number[]; last: number };

/** `length` new keys after the last key of `state`. */
function freshKeys(state: KeyState, length: number): KeyState {
  return { ids: Array.from({ length }, (_, i) => state.last + 1 + i), last: state.last + length };
}

/**
 * A stable key for each item of a list of `length` items, so that the state of a card goes with its item after a
 * move, a copy or a delete. The owner changes the keys with each change of the list (`change`). When the list comes
 * from outside with a different length, each item gets a new key. The keys are React state, and each change is a pure
 * function of the last state, so a render that React does two times, or throws away, gives the same keys.
 */
export function useListKeys(length: number): ListKeys {
  const [state, setState] = useState(() => freshKeys({ ids: [], last: 0 }, length));
  let current = state;
  // A list from outside with a different length: new keys, set during the render as React allows for a value that
  // follows a prop. The render goes on with the new keys, and React renders again with them in state.
  if (current.ids.length !== length) {
    current = freshKeys(current, length);
    setState(current);
  }
  return {
    ids: current.ids,
    change: (to) =>
      setState((last) => {
        let top = last.last;
        const ids = to(last.ids, () => ++top);
        return { ids, last: top };
      }),
  };
}

/** The list with a copy of the item at `at` directly after it. The copy has each field of the item, and shares no object with it. */
export function copyItem<T>(list: readonly T[], at: number): T[] {
  if (at < 0 || at >= list.length) return [...list];
  return [...list.slice(0, at + 1), structuredClone(list[at]), ...list.slice(at + 1)];
}
