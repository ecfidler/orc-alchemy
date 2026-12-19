// The leave guard of a page whose changes are not saved until a Save
// (ORC-211): the homebrew forms. Their draft (ORC-514) keeps the changes for a
// reload, but Leave drops them. The character pages have their own guard
// (routes.tsx), because their changes save by themselves.
import { type Confirm, type ConfirmOptions, useConfirm } from "@orc-alchemy/ui";
import { type ReactNode, useCallback, useEffect, useRef } from "react";
import { type Blocker, useBlocker } from "react-router";
import { warnBeforeUnload } from "../state/unload-warning.ts";

/**
 * Asks `question` each time the blocker blocks a navigation: `action` lets
 * it go on, and `cancel` stops it. Render the dialog of `confirm` in the
 * page. `onAction` runs when the user chooses `action`, before the navigation goes on.
 */
export function useAskOnBlock(
  blocker: Blocker,
  confirm: Confirm,
  question: string,
  action: string,
  cancel?: string,
  options?: Pick<ConfirmOptions, "strong"> & { onAction?: () => void },
) {
  // Only the value is a dependency, so an object that the caller makes at each render does not ask again.
  const strong = options?.strong;
  // The latest callback, read at the answer, so a new function at each render does not ask again.
  const onAction = useRef(options?.onAction);
  onAction.current = options?.onAction;
  useEffect(() => {
    if (blocker.state !== "blocked") return;
    // A new blocker while the question is open asks again; the old answer is then dropped.
    let live = true;
    confirm(question, action, cancel, { strong }).then((leave) => {
      if (!live) return;
      if (leave) {
        onAction.current?.();
        blocker.proceed();
      } else blocker.reset();
    });
    return () => {
      live = false;
    };
  }, [blocker, confirm, question, action, cancel, strong]);
}

/** While `changed` is true, a reload or a close of the tab shows the browser's own warning. */
export function useUnloadWarning(changed: boolean) {
  useEffect(() => {
    if (!changed) return;
    window.addEventListener("beforeunload", warnBeforeUnload);
    return () => window.removeEventListener("beforeunload", warnBeforeUnload);
  }, [changed]);
}

/** Stay keeps the work, so it is the solid button of a question that can drop changes (ORC-489). */
export const STAY_IS_STRONG: ConfirmOptions = { strong: "cancel" };

/**
 * While `changed` is true, navigation in the app asks `question` with Stay
 * and Leave first. Stay is the solid button. `onLeave` runs when the user chooses Leave. While `warn` is true (by
 * default `changed`), a reload or a close of the tab shows the browser's own warning: a form with a draft (ORC-514)
 * warns only while a change is not in the draft yet. Render `dialog` in the page. Call `pass` before a navigation that
 * must not ask, such as the one after a save.
 */
export function useLeaveGuard(
  changed: boolean,
  question: string,
  { warn = changed, onLeave }: { warn?: boolean; onLeave?: () => void } = {},
): { dialog: ReactNode; pass: () => void } {
  const [confirm, dialog] = useConfirm();
  const passed = useRef(false);
  const blocker = useBlocker(useCallback(() => changed && !passed.current, [changed]));
  useAskOnBlock(blocker, confirm, question, "Leave", "Stay", { ...STAY_IS_STRONG, onAction: onLeave });
  useUnloadWarning(warn);
  return {
    dialog,
    pass: useCallback(() => {
      passed.current = true;
    }, []),
  };
}
