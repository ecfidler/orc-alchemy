import type { ReactNode } from "react";
import type { Round } from "./rounds.ts";

/** The theme of the page. It opens in Light. */
export type Theme = "light" | "dark";
/** Desktop, or the Phone view: the variant in a frame 390px wide. */
export type View = "desktop" | "phone";

/** The names of the themes and the views, in the prototype bar and in a note. */
export const THEME_LABEL: Record<Theme, string> = { light: "Light", dark: "Dark" };
export const VIEW_LABEL: Record<View, string> = { desktop: "Desktop", phone: "Phone" };

/** The state of one variant: plain JSON values by key, as `useProtoState` keeps them. */
export type VariantState = Record<string, unknown>;

/** One variant of a prototype: a way to answer the question of the ticket. */
export type Variant = {
  /** The id in the URL hash, for example "today" or "place-a". ASCII letters, digits and single hyphens. */
  id: string;
  /** The text of its button in the prototype bar. */
  label: string;
  /** True for the variant that shows the app as it is today. The bar marks it. */
  today?: boolean;
  /** One or two sentences under the bar: what this variant does and what to look at. */
  note?: ReactNode;
  /**
   * Named start states that a link can open, for example `{ open: { dialog: true } }` opens with `#place-a--open`.
   * Each value is the variant state, by `useProtoState` key.
   */
  states?: Record<string, VariantState>;
  /** The variant itself. Read and change its state with `useProtoState`. */
  render: () => ReactNode;
};

/** A row of variant buttons in the bar, with a label, for example "Place" or "Preview". */
export type VariantGroup = {
  label: string;
  variants: Variant[];
};

/** All that a prototype gives to `mountPrototype`. */
export type PrototypeDefinition = {
  /** The Linear issue, for example "ORC-548". */
  ticket: string;
  /** The title of the page and of the Artifact. */
  title: string;
  /** The question of the ticket, in one sentence. It shows under the bar. */
  question: ReactNode;
  /** The key of the saved state in the browser. Use the folder name of the prototype. */
  slug: string;
  groups: VariantGroup[];
  /**
   * Decision rounds that the build holds, for `proto:dev` and `proto:check`. In an Artifact, the thread writes the
   * round to the database of the page in place of this (README.md, "Decision rounds").
   */
  rounds?: Round[];
};
