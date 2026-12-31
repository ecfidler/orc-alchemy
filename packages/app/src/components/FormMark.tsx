// The mark of a number that the form of a creature changes, and its popup with the normal value (ORC-659,
// docs/design/wild-shape.md "The mark"). engine/sheet-form.ts says which number has one.
import { Button, type TooltipTriggerProps, useTooltip } from "@orc-alchemy/ui";
import type { ReactNode } from "react";
import { type FormMark, formMarkLines } from "../engine/sheet-form.ts";

/** A number with its mark at the top right. The mark takes no space. `large`: the number is one of the large ones of the sheet. */
export function WithMark({ mark, large = false, children }: { mark: FormMark | null; large?: boolean; children: ReactNode }) {
  return (
    <span className="relative">
      {children}
      {mark && <span aria-hidden data-form-mark="" data-large={large ? "" : undefined} className="form-mark" />}
    </span>
  );
}

const popupOf = (mark: FormMark | null) => mark && formMarkLines(mark).map((line) => <p key={line}>{line}</p>);

/**
 * The popup of a mark on a number in a control, such as an ability box. The control keeps its click: a press hides the
 * popup, and the two lines are the description of the control. Without a mark, there is no popup.
 */
export const useMarkPopup = (mark: FormMark | null) => useTooltip({ content: popupOf(mark), press: "hide", align: "center", hidesOnScroll: true });

/** The focus handlers of a control, which the popup also needs. The other handlers of the popup would replace those of the control. */
type FocusOnly = Partial<Pick<TooltipTriggerProps, "onFocus" | "onBlur">> & Partial<Record<Exclude<keyof TooltipTriggerProps, "onFocus" | "onBlur">, never>>;

/** A control with the handlers of its popup. Its own focus handlers work too. */
export function withMarkPopup<T extends FocusOnly>(control: T, popup: TooltipTriggerProps): T & TooltipTriggerProps {
  return {
    ...control,
    ...popup,
    onFocus: (event) => {
      control.onFocus?.(event);
      popup.onFocus(event);
    },
    onBlur: () => {
      control.onBlur?.();
      popup.onBlur();
    },
  };
}

interface MarkedNumberProps {
  name: string;
  text: string;
  mark: FormMark | null;
  large?: boolean;
  inLine?: boolean;
}

/**
 * A number that is not in a control. With a mark it is a button that shows the normal value under a mouse, with the
 * keyboard focus and after a tap: "Stealth +4. Value modified by Wild Shape. Normal Value: +2". `name` is the name of the
 * number and `text` the number. The tap area is 40px high or more; with `inLine`, for a line of the saves or the skills, it
 * ends at the lines above and below it.
 */
export function MarkedNumber({ name, text, mark, large, inLine }: MarkedNumberProps) {
  const { trigger, tooltip } = useTooltip({ content: popupOf(mark), align: "center", hidesOnScroll: true });
  if (!mark) return text;
  return (
    <>
      <Button
        variant="bare"
        {...trigger}
        // The name has the two lines, so there is no description.
        aria-describedby={undefined}
        // "Speed 40 ft." has its period.
        aria-label={[`${name} ${text.replace(/\.$/, "")}`, ...formMarkLines(mark)].join(". ")}
        className={`ui-tap-area cursor-help ${inLine ? "[--ui-tap-inset:-4px_-6px]" : "[--ui-tap-inset:-12px]"}`}
      >
        <WithMark mark={mark} large={large}>
          {text}
        </WithMark>
      </Button>
      {tooltip}
    </>
  );
}
