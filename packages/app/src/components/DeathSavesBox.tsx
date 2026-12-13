// The Death saves box of the vitals panel (ORC-315,
// docs/design/sheet-interactivity.md "Death saves"). The sheet page writes a
// change as one sheet change; the rules of Heal, Set HP and instant death are
// in engine/hit-points.ts.
import { Button, FramedBox, Label, SlotCircles, SmallPopup } from "@orc-alchemy/ui";
import { type ReactNode, type RefObject, useId, useLayoutEffect, useRef, useState } from "react";
import { DEATH_SAVE_LIMIT, type DeathSaves } from "../engine/play.ts";
import { NARROW_TAPS } from "./sheet-parts.tsx";

export interface DeathSavesBoxProps {
  /** The stored counts, each from 0 to 3. */
  saves: DeathSaves;
  /**
   * True at exhaustion level 6 (ORC-323): the label "Dead" takes the place of
   * the failure circles, but it is not a button, and the counts do not change.
   */
  deadOfExhaustion?: boolean;
  /** Writes new counts. Without it, the box shows the counts and takes no clicks, as before ORC-315. */
  onChange?: (saves: DeathSaves) => void;
  /** Layout classes for the box. */
  className?: string;
  /**
   * A sheet under 720px, as on a phone (ORC-485): each circle that changes has a 40px tap area, not 28px. The rows are
   * 40px apart, so the tap areas do not overlap.
   */
  narrow?: boolean;
  /** The element whose width a popup takes, for example the vitals panel on a narrow sheet. */
  popupWidthOf?: RefObject<HTMLElement | null> | null;
}

/** The rules of death saves (SRD 5.1, "Death Saving Throws"), for the popup of the label (ORC-486). */
export const DEATH_SAVE_RULES = [
  "At the start of each of your turns at 0 hit points, roll a d20.",
  "10 or higher is a success. 9 or lower is a failure.",
  "A 1 counts as two failures. A 20 gives you back 1 hit point.",
  "Three successes: you are stable. Three failures: you die.",
  "Damage at 0 hit points is one failure, or two from a critical hit.",
];

/** The look of the red label "Dead". */
const DEAD_LABEL = "grid place-items-center bg-danger font-sans text-[11px] leading-none font-semibold tracking-[0.08em] text-paper uppercase";

/** A row: its label, hidden from a screen reader because the control says it, then the control. */
function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-1.5">
      <span aria-hidden>
        <Label>{label}</Label>
      </span>
      {children}
    </div>
  );
}

/**
 * Death saves: a row of three success circles and a row of three failure
 * circles. With `onChange`, each row changes by the rule "one more, one less"
 * of the slot circles, at any hit points.
 *
 * Three successes show the tag Stable beside the label "Death saves". The
 * label row always keeps the space of the tag. With `onChange`, the words
 * "Death saves" are a button that opens the rules (ORC-486).
 *
 * Three failures, or exhaustion level 6 (`deadOfExhaustion`), show the
 * button Dead in the place of the failure circles. It opens a small popup
 * with the cause; for three failures the popup has "Undo one failure", and
 * Left or Down on the button also clears one failure (ORC-486). The circles
 * and the button are in one grid cell, and the one that does not show is
 * hidden, so no state moves or resizes a part of the box. When the focus is
 * on the failures as they change to Dead, or back, the focus goes to the
 * control that takes their place. At exhaustion level 6 the stored counts
 * stay. Without `onChange`, Dead shows as a text.
 *
 * The name of the box has the Stable tag or the Dead label in it.
 */
export function DeathSavesBox({ saves, deadOfExhaustion = false, onChange, className, narrow = false, popupWidthOf }: DeathSavesBoxProps) {
  const labelId = useId();
  const deadId = useId();
  const hintId = useId();
  const box = useRef<HTMLDivElement>(null);
  const failuresCell = useRef<HTMLDivElement>(null);
  const deadButton = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState<"rules" | "dead" | null>(null);
  const { successes, failures } = saves;
  // Dead with three failures, or with exhaustion level 6 (ORC-323).
  const failed = failures >= DEATH_SAVE_LIMIT;
  const dead = failed || deadOfExhaustion;
  const undoable = failed && !deadOfExhaustion;
  const stable = !dead && successes >= DEATH_SAVE_LIMIT;

  // The failure circles and the Dead button take each other's place: the focus goes with them.
  // "Undo one failure" in the Dead popup also sends the focus to the circles, because its trigger goes.
  const shownDead = useRef(dead);
  const fromUndo = useRef(false);
  useLayoutEffect(() => {
    if (shownDead.current === dead) return;
    shownDead.current = dead;
    const undo = fromUndo.current;
    fromUndo.current = false;
    const cell = failuresCell.current;
    if (!cell || (!undo && !cell.contains(document.activeElement))) return;
    (dead ? deadButton.current : cell.querySelector<HTMLElement>("[role=slider]"))?.focus();
  }, [dead]);

  if (!onChange)
    return (
      <FramedBox label="Death saves" className={className ? `grid-rows-[1fr_auto] ${className}` : "grid-rows-[1fr_auto]"}>
        <div className="grid content-evenly gap-1.5">
          {/* The circles say "Successes", so the visible label is not read twice. */}
          <Row label="Successes">
            <SlotCircles label="Successes" count={DEATH_SAVE_LIMIT} marked={successes} color="success" />
          </Row>
          {/* Dead shows as on the play sheet, as a text in the place of the circles. */}
          <Row label="Failures">
            <div className="grid">
              <div aria-hidden={dead} className={`grid [grid-area:1/1] ${dead ? "invisible" : ""}`}>
                <SlotCircles label="Failures" count={DEATH_SAVE_LIMIT} marked={failures} color="caution" />
              </div>
              {dead && (
                <span data-dead-text="" className={`${DEAD_LABEL} [grid-area:1/1]`}>
                  Dead
                </span>
              )}
            </div>
          </Row>
        </div>
      </FramedBox>
    );

  const clearOne = () => onChange({ successes, failures: failures - 1 });
  const label = (
    <>
      <SmallPopup
        open={open === "rules"}
        onOpenChange={(next) => setOpen(next ? "rules" : null)}
        title="Death saves"
        anchor={box}
        widthOf={popupWidthOf}
        trigger={
          // The words of the label are a button that opens the rules; on a screen with no hover they have a dotted line.
          <Button variant="plain" className="touch-underline [font:inherit] [letter-spacing:inherit] [text-transform:inherit]">
            Death saves
          </Button>
        }
      >
        <ul className="grid list-disc gap-1 pl-5 font-sans text-[13.5px] leading-snug text-pretty">
          {DEATH_SAVE_RULES.map((rule) => (
            <li key={rule}>{rule}</li>
          ))}
        </ul>
      </SmallPopup>{" "}
      {/* The tag is always there, so the label row keeps its space. Its negative margin keeps it out of the line height. */}
      <span
        aria-hidden={!stable}
        className={`-my-0.5 inline-block bg-success px-[5px] py-0.5 align-[1px] text-[10.5px] leading-3 font-semibold tracking-[0.06em] text-paper ${stable ? "" : "invisible"}`}
      >
        Stable
      </span>
    </>
  );
  return (
    <div ref={box} role="group" aria-labelledby={dead ? `${labelId} ${deadId}` : labelId} className={className ? `grid ${className}` : "grid"}>
      <FramedBox label={label} labelId={labelId} className="grid-rows-[1fr_auto]">
        <div className={`grid content-evenly ${narrow ? NARROW_TAPS : "gap-1.5"}`}>
          <Row label="Successes">
            <SlotCircles
              label="Death save successes"
              count={DEATH_SAVE_LIMIT}
              marked={successes}
              color="success"
              onChange={(next) => onChange({ successes: next, failures })}
            />
          </Row>
          <Row label="Failures">
            <div ref={failuresCell} className="grid">
              <div aria-hidden={dead} className={`grid [grid-area:1/1] ${dead ? "invisible" : ""}`}>
                <SlotCircles
                  label="Death save failures"
                  count={DEATH_SAVE_LIMIT}
                  marked={failures}
                  color="caution"
                  onChange={(next) => onChange({ successes, failures: next })}
                />
              </div>
              {/* The tap area of the circles, 28px or 40px; the red label has the size of the circles. A tap opens the cause. */}
              <SmallPopup
                open={open === "dead"}
                onOpenChange={(next) => setOpen(next ? "dead" : null)}
                title="Dead"
                anchor={box}
                widthOf={popupWidthOf}
                trigger={
                  <Button
                    ref={deadButton}
                    variant="bare"
                    id={deadId}
                    aria-hidden={!dead}
                    aria-describedby={undoable ? hintId : undefined}
                    tabIndex={dead ? 0 : -1}
                    className={`group/dead grid cursor-pointer place-items-stretch outline-none ${narrow ? "-m-[11.5px] p-[11.5px]" : "-m-[5.5px] p-[5.5px]"} [grid-area:1/1] ${dead ? "" : "invisible"}`}
                    onKeyDown={(event) => {
                      if (!undoable || (event.key !== "ArrowLeft" && event.key !== "ArrowDown")) return;
                      event.preventDefault();
                      clearOne();
                    }}
                  >
                    <span
                      data-dead-text=""
                      className={`${DEAD_LABEL} decoration-[1.5px] underline-offset-2 group-hover/dead:underline group-focus-visible/dead:outline-2 group-focus-visible/dead:outline-offset-2 group-focus-visible/dead:outline-ink`}
                    >
                      Dead
                    </span>
                  </Button>
                }
              >
                <p className="font-sans text-[13.5px] leading-snug text-pretty">
                  {deadOfExhaustion
                    ? "Exhaustion level 6. Lower the level in Conditions and statuses to bring the character back."
                    : "Three failed death saves."}
                </p>
                {undoable && (
                  <Button
                    className="justify-self-start max-[719px]:min-h-10"
                    onClick={() => {
                      fromUndo.current = true;
                      clearOne();
                      setOpen(null);
                    }}
                  >
                    Undo one failure
                  </Button>
                )}
              </SmallPopup>
              <span id={hintId} hidden>
                Death save failures, {failures} of {DEATH_SAVE_LIMIT}.
              </span>
            </div>
          </Row>
        </div>
      </FramedBox>
    </div>
  );
}
