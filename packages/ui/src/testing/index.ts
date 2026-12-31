// Test helpers for apps that use this package, for Vitest with Testing Library.
import { fireEvent, isInaccessible, screen, waitFor, within } from "@testing-library/react";
import { type Names, nameList } from "./names.ts";

export { contrast, cssVariables, hexColor, mixedColor, modeVariables, tokenColor } from "./contrast.ts";

/**
 * Waits for the confirm dialog of `useConfirm()`, clicks its button named
 * `answer` (the action, or the button that says no, "Cancel" by default),
 * and waits for it to close. Returns the dialog's question, so the test
 * can check it.
 */
export async function answerConfirmDialog(answer: string): Promise<string> {
  const dialog = await screen.findByRole("alertdialog");
  const question = document.getElementById(dialog.getAttribute("aria-labelledby") ?? "")?.textContent ?? "";
  fireEvent.click(within(dialog).getByRole("button", { name: answer }));
  await waitFor(() => {
    if (screen.queryByRole("alertdialog")) throw new Error("The confirm dialog is still open.");
  });
  return question;
}

/**
 * Waits one turn of the router, then says whether the confirm dialog of
 * `useConfirm()` is open: false when a navigation went on without asking.
 */
export async function confirmDialogOpen(): Promise<boolean> {
  await new Promise((resolve) => setTimeout(resolve, 0));
  return screen.queryByRole("alertdialog") !== null;
}

/** Whether the browser would warn before a reload or a close of the tab: a `beforeunload` listener cancelled the event. */
export const warnsBeforeUnload = (): boolean => !window.dispatchEvent(new Event("beforeunload", { cancelable: true }));

/**
 * Waits until no element of the page is `aria-busy`: the work that a click
 * started, such as a pick that the app makes after the next paint, has
 * shown. pickFromPicker and removeToken wait for it at their end.
 */
export async function notBusy(): Promise<void> {
  await waitFor(() => {
    if (document.querySelector('[aria-busy="true"]')) throw new Error("An element is still busy.");
  });
}

/** The option, menu item or radio item named `name` in `list`, once it shows. */
async function findChoice(list: HTMLElement, name: string | RegExp): Promise<HTMLElement> {
  return waitFor(() => {
    const choice =
      within(list).queryByRole("option", { name }) ?? within(list).queryByRole("menuitem", { name }) ?? within(list).queryByRole("menuitemradio", { name });
    if (!choice) throw new Error(`No option, menu item or radio item ${String(name)} shows.`);
    return choice;
  });
}

/** Opens the list of a Select, Combobox, Autocomplete or Menu, and returns the list: the element that `control` controls. */
async function openList(control: HTMLElement): Promise<HTMLElement> {
  if (control instanceof HTMLInputElement) {
    control.focus();
    fireEvent.keyDown(control, { key: "ArrowDown" });
  } else fireEvent.click(control);
  return waitFor(() => {
    const list = document.getElementById(control.getAttribute("aria-controls") ?? "");
    if (control.getAttribute("aria-expanded") !== "true" || !list) throw new Error("The list does not open.");
    return list;
  });
}

/** Waits for the list to close: it is gone or hidden. A pick can also replace the control, for example when the form changes. */
function listClosed(control: HTMLElement, list: HTMLElement): Promise<void> {
  return waitFor(() => {
    if ((control.isConnected && control.getAttribute("aria-expanded") === "true") || (list.isConnected && !isInaccessible(list)))
      throw new Error("The list is still open.");
  });
}

/**
 * Picks the option named `name` in a Select, Combobox, Autocomplete or
 * Menu, also a radio item: `control` is its combobox or its menu button. In a text field it
 * types the name first, when it is a string, so the list filters to it.
 * Resolves once the list has closed.
 */
export async function pickOption(control: HTMLElement, name: string | RegExp): Promise<void> {
  const list = await openList(control);
  if (control instanceof HTMLInputElement && typeof name === "string") fireEvent.change(control, { target: { value: name } });
  const choice = await findChoice(list, name);
  // A press starts on the item, as a real click does; Base UI ignores a click that starts elsewhere.
  fireEvent.pointerDown(choice);
  fireEvent.click(choice);
  await listClosed(control, list);
}

/**
 * Opens a Select, Combobox, Autocomplete or Menu, reads the names of its
 * options, menu items or radio items, and closes it again.
 */
export async function optionNames(control: HTMLElement): Promise<string[]> {
  const list = await openList(control);
  const menu = control.getAttribute("aria-haspopup") === "menu";
  // A menu's items are menu items or radio items, in the order of the list.
  const choices = menu ? [...list.querySelectorAll('[role="menuitem"], [role="menuitemradio"]')] : within(list).queryAllByRole("option");
  const names = choices.map((choice) => choice.textContent ?? "");
  fireEvent.keyDown(list, { key: "Escape" });
  await listClosed(control, list);
  return names;
}

/**
 * Picks the rows named `names` in the ListModal that `button` opens: the
 * add button of a Picker, or a button that opens a list that closes on a
 * click (then give one name). In a list with a search field, it types
 * each string name first, so the list filters to it; for a RegExp it
 * clears the field. Then it clicks Done, if the modal is still open, and
 * resolves once the modal has closed.
 */
export async function pickFromPicker(button: HTMLElement, names: Names): Promise<void> {
  fireEvent.click(button);
  // The modal is the dialog with the list body: the button can be in a dialog of its own, which stays open.
  const dialog = await waitFor(() => {
    const modal = document.querySelector(".ui-list-body")?.closest<HTMLElement>('[role="dialog"]');
    if (!modal) throw new Error("The list modal is not open.");
    return modal;
  });
  const done = within(dialog).queryByRole("button", { name: "Done" });
  const list = nameList(names);
  if (!done && list.length !== 1) throw new Error("This list closes on a click, so give one name.");
  for (const name of list) {
    const search = within(dialog).queryByRole("searchbox");
    // A RegExp clears the field, so the whole list shows.
    if (search) fireEvent.change(search, { target: { value: typeof name === "string" ? name : "" } });
    const row = await waitFor(() => within(dialog.querySelector<HTMLElement>(".ui-list-body")!).getByRole("button", { name }));
    fireEvent.click(row);
  }
  if (done?.isConnected) fireEvent.click(done);
  await waitFor(() => {
    if (document.querySelector(".ui-list-body")) throw new Error("The list modal is still open.");
  });
  await notBusy();
}

/** Clicks the X of the token named `name` in `scope` (its button "Remove {name}"), and waits for the token to go. */
export async function removeToken(scope: HTMLElement, name: string): Promise<void> {
  const x = within(scope).getByRole("button", { name: `Remove ${name}` });
  fireEvent.click(x);
  await waitFor(() => {
    if (within(scope).queryByRole("button", { name: `Remove ${name}` })) throw new Error(`The token ${name} is still there.`);
  });
  await notBusy();
}
