// The strips of washi tape on the boxes of the character sheet (ORC-646, docs/design/notebook.md, "The tape").
import { Tape, type TapeProps } from "@orc-alchemy/ui";
import { useSheetTape } from "../state/notebook-preferences.ts";

/** The place and the turn of the strip of each box that has one. */
const STRIPS = {
  attacks: {},
  spellcasting: { at: 16, turn: 1.2 },
  features: { at: 84 },
  equipment: { at: 34, turn: 2 },
  details: { at: 88, turn: 1.5, up: 14 },
} satisfies Record<string, TapeProps>;

/** The strip of tape of a box, as its first child, or nothing while the tape is turned off in Preferences. */
export function SheetTape({ box }: { box: keyof typeof STRIPS }) {
  const [tape] = useSheetTape();
  return tape ? <Tape {...STRIPS[box]} /> : null;
}
