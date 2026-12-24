// The coin popup (ORC-564, docs/design/inventory.md "The coin popup"): one row with one field for each coin. The Gold box
// of the Equipment box and the Gold box of the Inventory popup open it.
import { Label, SmallPopup, selectOnFocus, TextInput } from "@orc-alchemy/ui";
import { type ReactElement, useLayoutEffect, useRef, useState } from "react";
import type { SheetPlay } from "../engine/sheet-play.ts";
import type { Coins } from "../engine/weight-rules.ts";
import { COINS, type Coin, newCoinCount } from "../items/coins.ts";
import { useSaveOnUnmount } from "./use-save-on-unmount.ts";

/** The title and the hint of the popup. */
export const COINS_TITLE = "Coins";
export const COIN_HINT = "Type a new count. A number with + or - adds or takes away: +15, -3.";

type OnCoin = NonNullable<SheetPlay["onCoin"]>;

/** The popup, with the box that opens it as its `trigger`, a `Button`. `onCoin` gets the typed text of a row, and shows a refusal. */
export function CoinPopup({ coins, onCoin, trigger }: { coins: Coins; onCoin: OnCoin; trigger: ReactElement }) {
  const [open, setOpen] = useState(false);
  return (
    <SmallPopup open={open} onOpenChange={setOpen} title={COINS_TITLE} trigger={trigger}>
      <div className="grid gap-1.5">
        {COINS.map(({ coin, label }) => (
          <CoinRow key={coin} coin={coin} label={label} count={coins[coin]} onCoin={onCoin} />
        ))}
      </div>
      <p className="font-sans text-[13px] text-ink-muted">{COIN_HINT}</p>
    </SmallPopup>
  );
}

/**
 * A row: the label, the field and the abbreviation. Enter or the loss of the focus gives the typed text to `onCoin`, and
 * the field then shows the count of the record: the new one, or after a refusal the old one.
 */
function CoinRow({ coin, label, count, onCoin }: { coin: Coin; label: string; count: number; onCoin: OnCoin }) {
  const [draft, setDraft] = useState<string | null>(null);
  // The typed text that is not saved yet. A ref, so that a blur and the close of the popup never save "+15" two times.
  const typed = useRef<string | null>(null);
  const change = (text: string | null) => {
    typed.current = text;
    setDraft(text);
  };
  const save = () => {
    const text = typed.current;
    change(null);
    if (text !== null && text !== String(count)) onCoin(coin, text);
  };
  // As the quantity field: a popup that closes on Escape saves a valid text, and drops an invalid one with no toast.
  useSaveOnUnmount(() => {
    if (typed.current !== null && "count" in newCoinCount(coin, count, typed.current)) save();
  });
  // After Enter, the text of the field is selected again, so the next typed number replaces it.
  const input = useRef<HTMLInputElement | null>(null);
  useLayoutEffect(() => {
    if (draft === null) input.current?.select();
    input.current = null;
  }, [draft]);
  return (
    <div className="grid grid-cols-[1fr_6rem_1.25rem] items-center gap-x-2" onFocus={selectOnFocus}>
      <Label>{label}</Label>
      <TextInput
        aria-label={label}
        value={draft ?? String(count)}
        onValueChange={change}
        onBlur={save}
        onKeyDown={(event) => {
          if (event.key !== "Enter") return;
          if (typed.current === null) event.currentTarget.select();
          else input.current = event.currentTarget;
          save();
        }}
        className="w-full text-right tabular-nums max-[719px]:min-h-10"
      />
      <span className="font-sans text-[13px] text-ink-muted">{coin}</span>
    </div>
  );
}
