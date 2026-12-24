import { Tooltip as BaseTooltip } from "@base-ui/react/tooltip";
import { forwardRef, useEffect, useId, useImperativeHandle, useRef, useState } from "react";
import { Button, type ButtonProps } from "./Button.tsx";

/** The props that the part sets itself. */
type OwnProps = "disabled" | "focusableWhenDisabled" | "aria-describedby" | "onPointerEnter" | "onPointerLeave" | "onFocus" | "onBlur" | "onClickCapture";

export type ReasonButtonProps = Omit<ButtonProps, OwnProps> & {
  /** Why the button cannot act now, as a full sentence. When set, the button is disabled; null leaves it a plain Button. */
  reason: string | null;
};

/**
 * A Button that can be disabled with a reason (ORC-602). It stays the same
 * element when the reason comes or goes, so it keeps the focus. Disabled, it
 * keeps its place in the Tab order, and the reason is its description at all
 * times. The reason also shows in a tooltip under the button, on top of the
 * page: while a mouse is on the button or on the tooltip, while the button has
 * the keyboard focus (`:focus-visible`, also when code gives the focus), and
 * after a tap, until a press elsewhere or a blur. Escape hides it and does nothing else.
 */
export const ReasonButton = forwardRef<HTMLButtonElement, ReasonButtonProps>(function ReasonButton({ reason, ...props }, ref) {
  const button = useRef<HTMLButtonElement>(null);
  useImperativeHandle(ref, () => button.current as HTMLButtonElement, []);
  const tooltip = useRef<HTMLDivElement>(null);
  const reasonId = useId();
  // Base UI Tooltip places the box. When it shows is decided here: the Tooltip does not open on a tap, and it closes
  // when the mouse leaves a button that has the keyboard focus.
  const [pointed, setPointed] = useState(false);
  const [focused, setFocused] = useState(false);
  // A click with no mouse on the button: a tap, or the click of a screen reader. No pointerleave ends it, so a blur does.
  const [tapped, setTapped] = useState(false);
  const open = reason !== null && (pointed || focused || tapped);

  useEffect(() => {
    if (!open) return;
    const hide = () => {
      setPointed(false);
      setFocused(false);
      setTapped(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || event.isComposing) return;
      // The first listener of the page: a dialog around the button does not get this Escape.
      event.preventDefault();
      event.stopImmediatePropagation();
      hide();
    };
    const onPointerDown = (event: PointerEvent) => {
      // A tap on the tooltip hides it at its click: hidden now, the click would go to the control under it.
      const target = event.target as Node;
      if (!button.current?.contains(target) && !tooltip.current?.contains(target)) hide();
    };
    window.addEventListener("keydown", onKeyDown, true);
    window.addEventListener("pointerdown", onPointerDown, true);
    return () => {
      window.removeEventListener("keydown", onKeyDown, true);
      window.removeEventListener("pointerdown", onPointerDown, true);
    };
  }, [open]);

  return (
    <>
      <Button
        {...props}
        ref={button}
        disabled={reason !== null}
        focusableWhenDisabled={reason !== null}
        aria-describedby={reason === null ? undefined : reasonId}
        // A touch enters and leaves in one tap. Its click shows the tooltip.
        onPointerEnter={(event) => event.pointerType !== "touch" && setPointed(true)}
        onPointerLeave={() => {
          setPointed(false);
          setTapped(false);
        }}
        onFocus={(event) => setFocused(event.currentTarget.matches(":focus-visible"))}
        onBlur={() => {
          setFocused(false);
          setTapped(false);
        }}
        // A disabled Button swallows onClick, but not the capture.
        onClickCapture={() => reason !== null && setTapped(true)}
      />
      {reason !== null && (
        <span id={reasonId} hidden>
          {reason}
        </span>
      )}
      <BaseTooltip.Root open={open}>
        <BaseTooltip.Portal>
          <BaseTooltip.Positioner
            ref={tooltip}
            side="bottom"
            align="start"
            sideOffset={-1}
            anchor={button}
            collisionPadding={8}
            className="ui-popup-positioner ui-tooltip-positioner"
            onPointerEnter={(event) => event.pointerType !== "touch" && setPointed(true)}
            onPointerLeave={(event) => event.pointerType !== "touch" && setPointed(false)}
            onClick={() => {
              setPointed(false);
              setTapped(false);
            }}
          >
            {/* The button has the reason as its description, so a screen reader does not get it a second time here. */}
            <BaseTooltip.Popup className="ui-tooltip" aria-hidden="true">
              {reason}
            </BaseTooltip.Popup>
          </BaseTooltip.Positioner>
        </BaseTooltip.Portal>
      </BaseTooltip.Root>
    </>
  );
});
