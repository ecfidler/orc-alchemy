// The gallery sections of the parts that open, that list items or lay out a page, the notes, the resource control, the parts of a sheet box and the paper patterns (ORC-417, ORC-469, ORC-472) and the rows that move (ORC-474).
import type { GallerySection } from "../parts.tsx";
import { OPEN_SECTIONS } from "./dialogs.tsx";
import { LIST_SECTIONS } from "./lists.tsx";
import { MOVE_SECTIONS } from "./move.tsx";
import { NOTE_SECTIONS } from "./notes.tsx";
import { PAPER_SECTIONS } from "./paper.tsx";
import { RESOURCE_SECTIONS } from "./resource.tsx";
import { SHEET_SECTIONS } from "./sheet.tsx";

export const SURFACE_SECTIONS: readonly GallerySection[] = [
  ...OPEN_SECTIONS,
  ...LIST_SECTIONS,
  ...NOTE_SECTIONS,
  ...RESOURCE_SECTIONS,
  ...SHEET_SECTIONS,
  ...MOVE_SECTIONS,
  ...PAPER_SECTIONS,
];
