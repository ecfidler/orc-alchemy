// The control sections of the gallery (ORC-417): the controls of a form, in page order.
import type { GallerySection } from "../parts.tsx";
import { BUTTON_SECTIONS } from "./buttons.tsx";
import { CHOICE_SECTIONS } from "./choices.tsx";
import { FIELD_SECTIONS } from "./fields.tsx";
import { PICK_SECTIONS } from "./pickers.tsx";

export const CONTROL_SECTIONS: readonly GallerySection[] = [...BUTTON_SECTIONS, ...CHOICE_SECTIONS, ...FIELD_SECTIONS, ...PICK_SECTIONS];
