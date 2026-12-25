// Shared helpers of the Customize dialog tests: the build of the open character, the options that it picks, and the
// fields, the Save button and the close of the dialog.
import { screen, waitFor, within } from "@testing-library/react";
import { expect } from "vitest";
import { evaluationOf } from "../engine/character-2014.ts";
import { characterContent } from "../engine/custom.ts";
import { engine2014 } from "../engine/engine-2014.ts";
import { useCharacter } from "../state/character.ts";
import { useHomebrew } from "../state/homebrew.ts";

/** The key of a copy that names its original. */
export const COPY_OF = "~:orc-alchemy.content/copy-of";
/** The key of a copy that names the pack of its original. */
export const COPY_OF_PACK = "~:orc-alchemy.content/copy-of-pack";

/** The loaded homebrew with the custom content of the open character. */
export const contentNow = () => characterContent(useHomebrew.getState().content, useCharacter.getState().custom);
/** The build of the open character, with its custom content. */
export const evaluate = () => evaluationOf(useCharacter.getState().entity!, contentNow());
/** The keys that the open character picks at the path. */
export const picksAt = (path: string[]) =>
  engine2014()
    .optionsAt(useCharacter.getState().entity!, path)
    .map(({ key }) => key);
export const field = (dialog: HTMLElement, name: string) => within(dialog).getByRole<HTMLInputElement>("textbox", { name });
export const save = (dialog: HTMLElement) => within(dialog).getByRole<HTMLButtonElement>("button", { name: "Save" });
/** The dialog named `name`, once its form shows: the form first reads the content lists. */
export async function dialogNamed(name: string) {
  const dialog = await screen.findByRole("dialog", { name });
  await within(dialog).findByRole("textbox", { name: "Name" });
  return dialog;
}
export const closed = () => waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
