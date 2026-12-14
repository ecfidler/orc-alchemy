// The status text of an action that ends with a move to another page, such
// as the save of a homebrew form (ORC-489). The page that opens takes the
// text and shows it in its status toast, one time.
import { useEffect, useState } from "react";
import { create } from "zustand";

/** The text that waits for the next page, or "" for none. */
export const useFlash = create<{ text: string }>()(() => ({ text: "" }));

/** Gives the text to the page that opens next. */
export const flash = (text: string) => useFlash.setState({ text });

/**
 * The status of a page that opens after such an action, for its Toast. The text comes after the first render, so the
 * status region is in the page before its text and a screen reader says the text. The text is taken: it does not show
 * again on the next page.
 */
export function useFlashStatus(): { text: string; key: number } {
  const [status, setStatus] = useState({ text: "", key: 0 });
  useEffect(() => {
    const { text } = useFlash.getState();
    if (text === "") return;
    useFlash.setState({ text: "" });
    setStatus({ text, key: 1 });
  }, []);
  return status;
}
