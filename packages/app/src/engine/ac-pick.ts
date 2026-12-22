// The Armor Class box (ORC-325, ORC-557, docs/design/sheet-interactivity.md "The Show AC for menu"): the AC that the
// box shows, the marks of the table "AC by armor", and the entries of the menu "Show AC for". A pick equips the pair
// of its row (items/equipped.ts setWornPair).
import type { AcPick } from "./play.ts";

/** A row of the table "AC by armor": a pair and its AC. */
export interface AcRow extends AcPick {
  ac: number;
}

/** What the Armor Class box and the table "AC by armor" show. */
export interface AcShown {
  /** The AC that the box shows: the AC of the worn pair, or the best AC. */
  ac: number;
  /** The index of the row of the worn pair, which has the tag "worn"; null when no row is worn. */
  wornRow: number | null;
  /** The index of the row whose AC shows, which has the "E" and bold text; null when no row has it. */
  shownRow: number | null;
}

const samePair = (a: AcPick, b: AcPick) => a.armor === b.armor && a.shield === b.shield;

/**
 * The AC that shows and the marks of the table. `worn` is the worn pair (wornPair of items/equipped.ts), null when no
 * pair is stored or picked. `baseAc` is the AC with no armor of the engine. As the old app: with no worn pair, or a worn
 * pair that is not in the table, the box shows the best AC, with no message. The row whose AC shows is the worn row, or
 * else the first row with that AC. A pair with `from: "best"` is the best pair of wornPair, which leaves out the rows
 * that cannot be worn: its row shows, with no tag "worn", and with no row, the AC with no armor shows. `wearable` are
 * the rows that can be worn (wearableAcRows of items/equipped.ts, the same objects as in `rows`): the best AC of a worn
 * pair that is not in the table comes from them only.
 */
export function acShown(rows: readonly AcRow[], worn: (AcPick & { from?: string }) | null, baseAc: number, wearable: readonly AcRow[] = rows): AcShown {
  if (worn?.from === "best") {
    const index = rows.findIndex((row) => samePair(row, worn));
    return { ac: index < 0 ? baseAc : rows[index]!.ac, wornRow: null, shownRow: index < 0 ? null : index };
  }
  const best = Math.max(baseAc, ...wearable.map((row) => row.ac));
  const wornIndex = worn === null ? -1 : rows.findIndex((row) => samePair(row, worn));
  const ac = wornIndex < 0 ? best : rows[wornIndex]!.ac;
  const shownIndex = wornIndex >= 0 ? wornIndex : rows.findIndex((row) => row.ac === ac && wearable.includes(row));
  return { ac, wornRow: wornIndex < 0 ? null : wornIndex, shownRow: shownIndex < 0 ? null : shownIndex };
}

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

/** The title of the menu of the Armor Class box. */
export const AC_MENU_TITLE = "Show AC for";

/** An entry of the menu "Show AC for". */
export interface AcMenuEntry {
  /** The value of the menu item: the item keys of the row. */
  value: string;
  text: string;
  /** The AC, at the end of the line. */
  note: string;
  /** The pair that a pick of the entry equips. */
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
