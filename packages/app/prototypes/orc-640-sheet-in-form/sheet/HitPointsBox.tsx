// PROTOTYPE (ORC-640), throwaway: a copy of src/components/HitPointsBox.tsx with the parts for a form.
// The Hit points box of the vitals panel, with its two popups (ORC-314,
// docs/design/sheet-interactivity.md "Hit points"). The rules are in
// engine/hit-points.ts; the sheet page applies an action as one sheet change.
import { AmountField, Button, CurrentMax, FramedBox, Label, SmallPopup, useAmount } from "@orc-alchemy/ui";
import { type KeyboardEvent, type ReactElement, type ReactNode, type RefObject, useId, useRef, useState } from "react";
import type { HitPointAction } from "../../../src/engine/hit-points.ts";
import { useForm } from "../view.tsx";

export interface HitPointsBoxProps {
  /** The current hit points that show: from 0 to `max`. */
  current: number;
  /** The maximum; null for a character with no class, which has no hit points: the box is then empty and has no buttons. */
  max: number | null;
  /**
   * The caption under current / max in red caps, for example "Maximum halved
   * · Exhaustion" (ORC-323); null for none. With `onAction`, the box keeps
   * its space.
   */
  caption?: string | null;
  /** The temporary hit points, 0 when there are none. */
  temp: number;
  /** False: no Temporary part, as in the builder preview. */
  temporary: boolean;
  /** Applies an action of a popup. Without it, the box shows the hit points and has no buttons. */
  onAction?: (action: HitPointAction) => void;
  /** The element whose width a popup takes, for example the vitals panel on a narrow sheet. Without it, a popup is 320px wide. */
  popupWidthOf?: RefObject<HTMLElement | null> | null;
  /** Shows the note of an empty Amount field in the toast (ORC-486). */
  onRefusal?: (text: string) => void;
  /** Layout classes for the box. */
  className?: string;
}

/** The look of the caption under current / max: red caps at the label size, as the caption under the speed (ORC-486). */
const CAPTION = "font-sans text-[10.5px] leading-[1.1] font-semibold text-danger uppercase";

/** The buttons of a popup: the normal size, and 40px tall on a phone (ORC-486). */
const POPUP_BUTTON = "max-[719px]:min-h-10";

/** The look of a number of the box under a mouse or the focus on its part. */
const UNDERLINE = "decoration-[1.5px] underline-offset-[5px]";

/**
 * Hit points: Temporary on the left, then current / max. At 0 the current
 * number is `--caution`. With `onAction`, each part is a button that fills
 * its part of the box and opens its popup under the box. On a hover or the
 * focus, the box gets an inset ring and the number of that part a line
 * under it. The box keeps its size when a number changes or the temporary
 * hit points come or go.
 */
// biome-ignore lint/complexity/noExcessiveCognitiveComplexity: throwaway prototype
export function HitPointsBox({ current, max, caption = null, temp, temporary, onAction, popupWidthOf, onRefusal, className }: HitPointsBoxProps) {
  const view = useForm();
  // The own hit points, small, while the box shows those of a form.
  const ownMax = view?.own.maxHitPoints ?? 0;
  const ownNow = view?.own.currentHitPoints ?? ownMax;
  const place = view?.looks.hp;
  const ownWords = `Normal HP ${ownNow} / ${ownMax}`;
  // With the third part, long numbers get a smaller size, and a caption of two causes gets two lines.
  const third = place === "column";
  const causes = third ? (caption ?? "").split(/\s·\s/) : [];
  const twoLines = causes.length > 1;
  const long = third && (max ?? 0) > 99;
  const size = `whitespace-nowrap ${
    twoLines ? "text-[24px] leading-[26px]" : long ? "text-[22px] leading-[37px] @max-[480px]/vitals:text-[34px]" : "text-[34px] leading-[1.1]"
  }`;
  const id = useId();
  const temporaryId = useId();
  const box = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState<"hit-points" | "temporary" | null>(null);
  const currentMax = max !== null && <CurrentMax current={<span className={current === 0 ? "text-caution" : undefined}>{current}</span>} max={max} />;
  const tempValue = temp > 0 ? temp : "";

  // The empty box keeps the height of its numbers.
  if (!onAction || max === null)
    return (
      <FramedBox label="Hit Points" labelId={id} className={className}>
        <div className={temporary ? "grid grid-cols-[minmax(0,1fr)_minmax(0,2fr)] items-end gap-2" : "grid"}>
          {temporary && (
            <div className="grid border-r border-rule text-center">
              <span role="group" aria-labelledby={temporaryId} className="min-h-9 text-2xl leading-normal">
                {tempValue}
              </span>
              <Label id={temporaryId}>Temporary</Label>
            </div>
          )}
          <span role="group" aria-labelledby={id} className="min-h-[1lh] self-center text-center text-[34px] leading-[1.1] tabular-nums">
            {currentMax}
            {caption && <span className={`${CAPTION} block`}>{caption}</span>}
          </span>
        </div>
      </FramedBox>
    );

  const act = (action: HitPointAction) => {
    onAction(action);
    setOpen(null);
  };
  const popup = (which: "hit-points" | "temporary", title: string, trigger: ReactElement, body: ReactNode) => (
    <SmallPopup open={open === which} onOpenChange={(next) => setOpen(next ? which : null)} title={title} anchor={box} widthOf={popupWidthOf} trigger={trigger}>
      {body}
    </SmallPopup>
  );
  // A part: a bare button that fills its part of the box. The ring is on the box; the focus ring of the button does not show.
  // On a screen with no hover, each part has the touch mark, and an empty Temporary shows a muted "+" (index.css, ORC-485).
  const part = "group/part touch-mark grid h-full w-full cursor-pointer content-end px-2.5 pb-1 text-center outline-none";
  return (
    <div ref={box} className={className ? `grid ${className}` : "grid"}>
      <FramedBox
        label="Hit Points"
        labelId={id}
        action={
          place === "row" ? (
            <span className="block font-sans text-[12.5px] leading-[12.6px] whitespace-nowrap tabular-nums">
              Normal HP {ownNow} / {ownMax}
            </span>
          ) : undefined
        }
        className="grid-rows-[1fr_auto] has-[[data-hp-part]:focus-visible]:shadow-[inset_0_0_0_2px_var(--ink)] has-[[data-hp-part]:hover]:shadow-[inset_0_0_0_2px_var(--ink)]"
      >
        <div
          className={`-mx-2.5 -mt-2 grid items-stretch ${place === "column" ? "grid-cols-[auto_minmax(0,1fr)_auto] [&_[data-hp-part]]:px-1.5" : "grid-cols-[minmax(0,1fr)_minmax(0,2fr)]"}`}
        >
          <div className="mt-2 grid border-r border-rule">
            {popup(
              "temporary",
              "Temporary hit points",
              <Button variant="bare" data-hp-part aria-label={`Temporary hit points, ${temp}`} className={`${part} pt-1`}>
                <span
                  className={`touch-plus min-h-9 text-2xl leading-normal tabular-nums group-hover/part:underline group-focus-visible/part:underline ${UNDERLINE}`}
                >
                  {tempValue}
                </span>
                <Label>Temporary</Label>
              </Button>,
              <TemporaryForm temp={temp} onAction={act} onRefusal={onRefusal} />,
            )}
          </div>
          {popup(
            "hit-points",
            "Hit points",
            <Button variant="bare" data-hp-part aria-label={`Hit points, ${current} of ${max}${caption ? `. ${caption}` : ""}`} className={`${part} pt-0.5`}>
              <span className={`${size} tabular-nums group-hover/part:underline group-focus-visible/part:underline ${UNDERLINE}`}>{currentMax}</span>
              {/* The one line of the caption is always there, so a caption that comes moves nothing. The line does not wrap: where
                the part is narrow, it runs into the padding on both sides by the same width. In a very narrow panel, its
                letters are closer together, so that it stays in the box. */}
              <span
                data-hp-caption=""
                className={`${CAPTION} flex min-h-[1lh] min-w-0 justify-center whitespace-nowrap ${twoLines ? "flex-col items-center" : ""} tracking-[-0.02em] @max-[329px]/vitals:tracking-[-0.03em]`}
              >
                {(twoLines ? causes.map((line) => <span key={line}>{line}</span>) : caption) ??
                  (place === "caption" && <span className="text-[12.5px] font-medium tracking-normal text-ink normal-case tabular-nums">{ownWords}</span>)}
              </span>
            </Button>,
            <HitPointsForm onAction={act} onRefusal={onRefusal} />,
          )}
          {place === "column" && (
            <div className="mt-2 grid content-end border-l border-rule px-1.5 pb-1 text-center">
              <span className="min-h-9 text-[17px] leading-[36px] whitespace-nowrap tabular-nums">
                {ownNow} / {ownMax}
              </span>
              <Label>Normal HP</Label>
            </div>
          )}
        </div>
      </FramedBox>
    </div>
  );
}

/**
 * The Amount field of a popup (AmountField of the package). `submit` gives
 * the amount to `act` when the field has a number of 0 or more. Without one,
 * the note "Type a number of 0 or more." shows in the toast, and the popup
 * stays open with no space kept for a note (ORC-486).
 */
function useAmountField(initial: number | null, onRefusal: ((text: string) => void) | undefined) {
  const amount = useAmount(initial, onRefusal ?? (() => {}));
  const field = <AmountField amount={amount} className="w-full border-[1.5px] px-2.5 py-1 text-center text-[26px] leading-[1.3] tabular-nums" />;
  return { field, submit: amount.submit };
}

/**
 * The popup "Hit points": the Amount field, Damage (the solid button), Heal
 * and Set HP. Enter in the field does Damage, and a number with a plus sign
 * ("+8") does Heal; a hint under the field says so (ORC-486).
 */
function HitPointsForm({ onAction, onRefusal }: { onAction: (action: HitPointAction) => void; onRefusal?: (text: string) => void }) {
  const { field, submit } = useAmountField(null, onRefusal);
  const run = (kind: "damage" | "heal" | "set") => submit((amount) => onAction({ kind, amount }));
  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key !== "Enter" || !(event.target instanceof HTMLInputElement)) return;
    event.preventDefault();
    run(event.target.value.trim().startsWith("+") ? "heal" : "damage");
  };
  return (
    <>
      <div className="grid gap-1" onKeyDown={onKeyDown}>
        {field}
        <p className="text-center font-sans text-[12.5px] leading-snug text-ink-muted">Type a number and press Enter to take damage. Type +8 to heal.</p>
      </div>
      <div className="grid grid-cols-2 gap-1.5">
        <Button variant="solid" onClick={() => run("damage")} className={POPUP_BUTTON}>
          Damage
        </Button>
        <Button onClick={() => run("heal")} className={POPUP_BUTTON}>
          Heal
        </Button>
        <Button className={`col-span-2 ${POPUP_BUTTON}`} onClick={() => run("set")}>
          Set HP
        </Button>
      </div>
    </>
  );
}

/**
 * The popup "Temporary hit points": one field that starts with the amount of
 * now, Set temp HP and Remove. Enter in the field does Set temp HP. Remove is
 * disabled when there are none.
 */
function TemporaryForm({ temp, onAction, onRefusal }: { temp: number; onAction: (action: HitPointAction) => void; onRefusal?: (text: string) => void }) {
  const { field, submit } = useAmountField(temp > 0 ? temp : null, onRefusal);
  const set = () => submit((amount) => onAction({ kind: "set-temp", amount }));
  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key !== "Enter" || !(event.target instanceof HTMLInputElement)) return;
    event.preventDefault();
    set();
  };
  return (
    <>
      <div className="grid gap-2.5" onKeyDown={onKeyDown}>
        {field}
      </div>
      <div className="grid grid-cols-2 gap-1.5">
        <Button variant="solid" onClick={set} className={POPUP_BUTTON}>
          Set temp HP
        </Button>
        <Button disabled={temp === 0} onClick={() => onAction({ kind: "remove-temp" })} className={POPUP_BUTTON}>
          Remove
        </Button>
      </div>
    </>
  );
}
