// The taped photo of the character in the margin of the sheet page, under the page tabs (ORC-650, docs/design/notebook.md
// "The photo"). It is a part of the page and not of CharacterSheet, so the sheet panel of the builder has none.
import { Photo, ShellMargin, tapeStyle } from "@orc-alchemy/ui";
import type { Sheet } from "../engine/sheet.ts";
import { useSheetTape } from "../state/notebook-preferences.ts";

/** The words under a photo: the first word of the name of the character. */
export const photoCaption = (name: string | null) => name?.trim().split(/\s+/)[0];

/** The photo of a character with an image link, with the first word of its name. */
export function SheetPhoto({ sheet: { name, portrait, style } }: { sheet: Pick<Sheet, "name" | "portrait" | "style"> }) {
  const [tape] = useSheetTape();
  if (portrait === null) return null;
  return (
    <ShellMargin>
      <Photo image={portrait} caption={photoCaption(name)} taped={tape} style={tapeStyle(style.pattern, style.color)} />
    </ShellMargin>
  );
}
