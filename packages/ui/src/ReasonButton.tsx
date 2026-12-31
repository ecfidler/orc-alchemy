import { forwardRef } from "react";
import { Button, type ButtonProps } from "./Button.tsx";
import { type TooltipTriggerProps, useTooltip } from "./Tooltip.tsx";

/** The props that the part sets itself. */
type OwnProps = "disabled" | "focusableWhenDisabled" | keyof TooltipTriggerProps;

export type ReasonButtonProps = Omit<ButtonProps, OwnProps> & {
  /** Why the button cannot act now, as a full sentence. When set, the button is disabled; null leaves it a plain Button. */
  reason: string | null;
};

/**
 * A Button that can be disabled with a reason (ORC-602). It stays the same
 * element when the reason comes or goes, so it keeps the focus. Disabled, it
 * keeps its place in the Tab order, and the reason is its description at all
 * times. The reason also shows in a tooltip under the button (useTooltip).
 */
export const ReasonButton = forwardRef<HTMLButtonElement, ReasonButtonProps>(function ReasonButton({ reason, ...props }, ref) {
  const { trigger, tooltip } = useTooltip({ content: reason });
  return (
    <>
      <Button {...props} ref={ref} disabled={reason !== null} focusableWhenDisabled={reason !== null} {...trigger} />
      {tooltip}
    </>
  );
});
