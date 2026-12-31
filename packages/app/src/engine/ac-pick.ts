// The Armor Class box (ORC-325, ORC-557, docs/design/sheet-interactivity.md "The Show AC for menu"): the AC that the
// box shows, the marks of the table "AC by armor", and the entries of the menu "Show AC for". A pick equips the pair
// of its row (items/equipped.ts equipPair).
import type { AcPick } from "./play.ts";

/** A pair with the names of its items, as the sheet gives the rows of the table. */
export interface NamedAcRow {
  armor: { key: string; name: string } | null;
  shield: { key: string; name: string } | null;
  ac: number;
}

/** The name of a row of the table "AC by armor" and of its menu entry: "Chain mail + Shield", "Unarmored". */
export const acRowName = ({ armor, shield }: Pick<NamedAcRow, "armor" | "shield">) => `${armor ? armor.name : "Unarmored"}${shield ? ` + ${shield.name}` : ""}`;

/** The name of the Armor Class box as a button, with the AC that shows (sheet-interactivity.md, "Keyboard and screen reader"). */
export const acBoxName = (ac: number) => `Armor class, ${ac}`;

/** The title of the menu of the Armor Class box. In a form with another AC, it has the normal one (wild-shape.md "Armor Class"). */
export const acMenuTitle = (normal?: string) => (normal === undefined ? "Show AC for" : `Show AC for (your normal ${normal})`);

/** An entry of the menu "Show AC for". */
export interface AcMenuEntry {
  /** The value of the menu item: the item keys of the row. */
  value: string;
  text: string;
  /** The AC, at the end of the line. */
  note: string;
  /** The pair that a pick of the entry equips. In a form, a pick equips nothing: the row shows for this form. */
  pick: AcPick;
}

/** The menu "Show AC for", as the Armor Class box gives it to its Menu. */
export interface AcMenu {
  entries: AcMenuEntry[];
  /** The value of the entry that is checked: the row whose AC shows; "" when no row shows. */
  checked: string;
  /** The pair that the entry with this value equips; null for a value that is not in the menu. */
  pickOf: (value: string) => AcPick | null;
}

/**
 * The menu "Show AC for" (sheet-interactivity.md "The Show AC for menu"): one entry for each row of the table "AC by
 * armor", with its AC. The entry of the row whose AC shows is checked. A pick equips the pair of its row.
 */
export function acMenu(rows: readonly (NamedAcRow & { shown: boolean })[]): AcMenu {
  const entries = rows.map((row): AcMenuEntry => {
    const pick = { armor: row.armor?.key ?? null, shield: row.shield?.key ?? null };
    return { value: `${pick.armor ?? ""}/${pick.shield ?? ""}`, text: acRowName(row), note: String(row.ac), pick };
  });
  const shownIndex = rows.findIndex((row) => row.shown);
  return {
    entries,
    checked: shownIndex < 0 ? "" : entries[shownIndex]!.value,
    pickOf: (value) => entries.find((entry) => entry.value === value)?.pick ?? null,
  };
}
