// The values of the uses form (ORC-560, docs/design/inventory.md "The uses form" and homebrew-forms.md "The Uses
// section of the magic item form"): the draft that the fields show, from the uses of an item, and the uses and
// Consumable that a save writes, with the problems of the fields. A pure model: ItemUsesForm.tsx draws the fields, and
// the custom item form and the magic item form (ORC-568) use the same fields.
import { AMOUNT_NOTE } from "@orc-alchemy/ui";
import { compact, type ItemOption, type ItemUses, type Recover } from "./facts.ts";
import { parseIdentity } from "./identity.ts";
import { itemConsumable, itemUses } from "./item-data.ts";

/** The segments of "Recharges". Other has a text, "When the uses come back". */
export type RechargeKind = "short-rest" | "long-rest" | "dawn" | "turn" | "none" | "other";
/** The segments of "Regains". */
export type RegainKind = "all" | "number" | "roll";
/** What an option has: a cost, a cost that the player chooses, or its own uses. */
export type OptionKind = "cost" | "choice" | "own";

export const RECHARGES: [RechargeKind, string][] = [
  ["short-rest", "Short rest"],
  ["long-rest", "Long rest"],
  ["dawn", "Dawn"],
  ["turn", "Turn"],
  ["none", "None"],
  ["other", "Other"],
];
export const REGAINS: [RegainKind, string][] = [
  ["all", "All"],
  ["number", "A number"],
  ["roll", "A roll"],
];
export const OPTION_KINDS: [OptionKind, string][] = [
  ["cost", "Cost"],
  ["choice", "Spend…"],
  ["own", "Own uses"],
];

/**
 * One option row of the form. `kept` holds the recharge and what comes back of its own uses when they differ from those
 * of the item: the form does not show them. A key that is absent follows the fields of the item, also after a change.
 */
export interface OptionDraft {
  name: string;
  kind: OptionKind;
  /** The cost, or the amount of its own uses, as typed. */
  amount: string;
  kept?: Pick<NonNullable<ItemOption["uses"]>, "recharge" | "recover">;
  /** The name of the option in the record of a homebrew magic item: a changed name still finds its stored option. Absent for a new option. */
  stored?: string;
}

/** The fields of the form, as typed. */
export interface UsesDraft {
  amount: string;
  unit: string;
  /** No segment pressed: no recharge. */
  recharge: RechargeKind | null;
  /** The text of Other. */
  other: string;
  regains: RegainKind;
  /** What comes back for "A number". */
  number: string;
  roll: string;
  consumable: boolean;
  options: OptionDraft[];
}

/** The problems of the fields by field: "amount", "other", "number", "roll", "option-0-name", "option-0-amount". */
export type UsesProblems = Record<string, string>;

/** The problem of an option with no name. */
export const OPTION_NAME_PROBLEM = "Type a name for the option.";
/** The problem of a cost or of the own uses of an option that is not a number of 1 or more. */
export const ONE_OR_MORE = "Type a number of 1 or more.";
/** The problem of Other with no text. */
export const OTHER_PROBLEM = "Type when the uses come back.";
/** The problem of "A roll" with no roll. */
export const ROLL_PROBLEM = "Type the roll, for example 1d6 + 4.";

const STANDARD: readonly string[] = ["short-rest", "long-rest", "dawn", "turn", "none"];
const text = (value: number | undefined) => (value === undefined ? "" : String(value));

/** A new option row: a cost, with no name. */
export const newOption = (): OptionDraft => ({ name: "", kind: "cost", amount: "" });

type Comeback = Pick<ItemUses, "recharge" | "recover">;

/** The recharge and what comes back, with one value for the two forms of each default: "none" and "all" are no value. */
const comebackOf = ({ recharge, recover }: Comeback): Comeback =>
  recharge === undefined || recharge === "none" ? {} : { recharge, recover: recover === "all" ? undefined : recover };

/** The parts of the own uses of an option that differ from those of the item. With its own recharge, what comes back is its own too. */
function keptOf({ recharge, recover }: Comeback, item: Comeback): OptionDraft["kept"] {
  const [own, shown] = [comebackOf({ recharge, recover }), comebackOf(item)];
  if (own.recharge !== shown.recharge) return { recharge, recover };
  return own.recover === shown.recover ? undefined : { recover };
}

/**
 * The recharge and what comes back that the fields start with: those of the item. An item with no amount has the two
 * fields only for the own uses of its options: with no recharge of the item, they start with those of the first one.
 */
function startOf(uses: ItemUses | undefined): Comeback {
  if (uses === undefined || uses.amount !== undefined || comebackOf(uses).recharge !== undefined) return uses ?? {};
  const first = uses.options?.find((option) => option.uses)?.uses;
  return first && comebackOf(first).recharge !== undefined ? first : uses;
}

/** The draft of the uses and Consumable of an item; the empty form for no uses. */
export function usesDraft(uses: ItemUses | undefined, consumable: boolean): UsesDraft {
  const { recharge, recover } = startOf(uses);
  return {
    amount: text(uses?.amount),
    unit: uses?.unit ?? "",
    recharge: recharge === undefined ? null : STANDARD.includes(recharge) ? (recharge as RechargeKind) : "other",
    other: recharge !== undefined && !STANDARD.includes(recharge) ? recharge : "",
    regains: typeof recover === "number" ? "number" : typeof recover === "string" && recover !== "all" ? "roll" : "all",
    number: typeof recover === "number" ? String(recover) : "",
    roll: typeof recover === "string" && recover !== "all" ? recover : "",
    consumable,
    options: (uses?.options ?? []).map((option) => {
      if (option.uses) {
        const kept = keptOf(option.uses, { recharge, recover });
        return { name: option.name, kind: "own", amount: String(option.uses.amount), ...(kept && { kept }) };
      }
      return option.cost === "choice" ? { name: option.name, kind: "choice", amount: "" } : { name: option.name, kind: "cost", amount: text(option.cost) };
    }),
  };
}

/** A whole number from `min`, from its text: undefined for no text, null for a text that is not one. */
function wholeNumber(value: string, min: number): number | undefined | null {
  if (value.trim() === "") return undefined;
  const n = Number(value.trim());
  return Number.isInteger(n) && n >= min ? n : null;
}

/** True for a row with no name and no amount: the save leaves it out. */
const isEmptyRow = (row: OptionDraft) => row.name.trim() === "" && row.amount.trim() === "";

/** The stored name of each option that readUsesDraft gives, in the same order. */
export const storedNames = (draft: UsesDraft): (string | undefined)[] => draft.options.filter((row) => !isEmptyRow(row)).map((row) => row.stored);

/** The option of a row, with its problems; undefined for an empty row, which the save leaves out. */
function readOption(row: OptionDraft, i: number, item: Comeback, problems: UsesProblems): ItemOption | undefined {
  if (isEmptyRow(row)) return undefined;
  const name = row.name.trim();
  if (name === "") problems[`option-${i}-name`] = OPTION_NAME_PROBLEM;
  if (row.kind === "choice") return { name, cost: "choice" };
  const amount = wholeNumber(row.amount, 1);
  if (amount === undefined || amount === null) {
    problems[`option-${i}-amount`] = ONE_OR_MORE;
    return undefined;
  }
  if (row.kind === "cost") return { name, cost: amount };
  return { name, uses: compact({ amount, ...item, ...row.kept }) ?? { amount } };
}

/** What comes back at the recharge; undefined with no recharge or None. */
function readRecover(draft: UsesDraft, problems: UsesProblems): Recover | undefined {
  if (draft.recharge === null || draft.recharge === "none") return undefined;
  if (draft.regains === "number") {
    const n = wholeNumber(draft.number, 0);
    if (n === undefined || n === null) problems.number = AMOUNT_NOTE;
    return n ?? undefined;
  }
  if (draft.regains === "roll") {
    if (draft.roll.trim() === "") problems.roll = ROLL_PROBLEM;
    return draft.roll.trim() || undefined;
  }
  return "all";
}

/** The result of a save: the uses (undefined for none) and Consumable, and the problems of the fields. */
export interface ReadUses {
  uses?: ItemUses;
  consumable: boolean;
  problems: UsesProblems;
}

/** True while the fields of a count show: Recharges and Regains. An empty amount hides them, unless an option has its own uses. */
export const hasCount = (draft: UsesDraft) => draft.amount.trim() !== "" || draft.options.some((row) => row.kind === "own");

/** The uses and Consumable of the fields, and their problems. A save writes only a result with no problem. A hidden field gives no value and no problem. */
export function readUsesDraft(typed: UsesDraft): ReadUses {
  const draft: UsesDraft = { ...typed, unit: typed.amount.trim() === "" ? "" : typed.unit, recharge: hasCount(typed) ? typed.recharge : null };
  const problems: UsesProblems = {};
  const amount = wholeNumber(draft.amount, 0);
  if (amount === null) problems.amount = AMOUNT_NOTE;
  if (draft.recharge === "other" && draft.other.trim() === "") problems.other = OTHER_PROBLEM;
  const recharge = draft.recharge === null ? undefined : draft.recharge === "other" ? draft.other.trim() || undefined : draft.recharge;
  const recover = readRecover(draft, problems);
  const options = draft.options.flatMap((row, i) => readOption(row, i, { recharge, recover }, problems) ?? []);
  // The unit, the recharge and what comes back belong to a count: with no amount and no option, there are no uses.
  const uses =
    amount === undefined && options.length === 0
      ? undefined
      : compact({ unit: draft.unit.trim() || undefined, amount: amount ?? undefined, recharge, recover, options: options.length > 0 ? options : undefined });
  return { ...(uses && { uses }), consumable: draft.consumable, problems };
}

/**
 * The stored "no uses" shape: the uses by hand that take the place of the uses of the source and give no count. An
 * emptied form on an item whose source has uses writes it.
 */
export const NO_USES: ItemUses = { recharge: "none" };

/** The SRD or homebrew item of an identity: its list and key; null for a custom item, which has no source. */
const sourceOf = (identity: string) => {
  const parts = parseIdentity(identity);
  return parts !== null && "list" in parts ? parts : null;
};

/** The uses and Consumable that the record of a homebrew magic item gives (homebrew-uses.ts). */
export interface HomebrewSource {
  uses?: ItemUses;
  consumable?: boolean;
}

/**
 * The uses that a save writes by hand for an item. An empty form on an SRD item whose data has uses, or on a homebrew
 * item whose record has them, writes NO_USES, so that the uses of the source do not come back. A custom item has no source.
 */
export function usesToWrite(identity: string, uses: ItemUses | undefined, homebrew: HomebrewSource = {}): ItemUses | undefined {
  if (uses !== undefined) return uses;
  const source = sourceOf(identity);
  return source !== null && itemUses(source.list, source.key, { homebrew: homebrew.uses }) !== undefined ? NO_USES : undefined;
}

/**
 * The Consumable that a save writes by hand for an item: only a value that differs from the source, else undefined. The
 * source is the record of a homebrew item, or the item data; a custom item has no source, thus its source value is false.
 */
export function consumableToWrite(identity: string, consumable: boolean, homebrew: HomebrewSource = {}): boolean | undefined {
  const source = sourceOf(identity);
  const fromSource = source !== null && itemConsumable(source.list, source.key, { homebrew: homebrew.consumable });
  return consumable === fromSource ? undefined : consumable;
}
