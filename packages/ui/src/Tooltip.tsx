import { Tooltip as BaseTooltip } from "@base-ui/react/tooltip";
import { type FocusEvent, type ReactNode, type PointerEvent as ReactPointerEvent, useCallback, useEffect, useId, useRef, useState } from "react";

export interface TooltipOptions {
  /** What the tooltip says. Null for no tooltip: the control is then as it is without one. */
  content: ReactNode | null;
  /**
   * "tap" (the default): a tap on the control shows the tooltip. "hide": the click belongs to the control, for example it
   * opens a menu, so a press hides the tooltip and a tap does not show it.
   */
  press?: "tap" | "hide";
  /** The edge of the control that the tooltip is at: "start" (the default) or "center", for a small control. */
  align?: "start" | "center";
  /** A scroll hides it. */
  hidesOnScroll?: boolean;
}

/** The props of the control that has the tooltip. */
export interface TooltipTriggerProps {
  "aria-describedby": string | undefined;
  onPointerEnter: (event: ReactPointerEvent<HTMLElement>) => void;
  onPointerLeave: () => void;
  onFocus: (event: FocusEvent<HTMLElement>) => void;
  onBlur: () => void;
  onClickCapture: () => void;
}

/** A focus from the keyboard scrolls its control into the view. That scroll does not hide the tooltip. */
const FOCUS_SCROLL_MS = 150;

/**
 * A tooltip for one control: an ink box under it, on top of the page (ORC-602, ORC-659). Give `trigger` to the control and
 * put `tooltip` beside it. The content is the description of the control at all times. The tooltip shows while a mouse is
 * on the control or on the tooltip, while the control has the keyboard focus (`:focus-visible`, also when code gives the
 * focus), and after a tap, until a press elsewhere or a blur. Escape hides it and does nothing else.
 */
export function useTooltip({ content, press = "tap", align = "start", hidesOnScroll = false }: TooltipOptions): {
  trigger: TooltipTriggerProps;
  tooltip: ReactNode;
} {
  const control = useRef<HTMLElement | null>(null);
  const tooltip = useRef<HTMLDivElement>(null);
  const contentId = useId();
  const focusedAt = useRef(Number.NEGATIVE_INFINITY);
  // Base UI Tooltip places the box. When it shows is decided here: the Tooltip does not open on a tap, and it closes
  // when the mouse leaves a control that has the keyboard focus.
  const [pointed, setPointed] = useState(false);
  const [focused, setFocused] = useState(false);
  // A click with no mouse on the control: a tap, or the click of a screen reader. No pointerleave ends it, so a blur does.
  const [tapped, setTapped] = useState(false);
  const has = content !== null;
  const open = has && (pointed || focused || tapped);
  const hide = useCallback(() => {
    setPointed(false);
    setFocused(false);
    setTapped(false);
  }, []);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || event.isComposing) return;
      // The first listener of the page: a dialog around the control does not get this Escape.
      event.preventDefault();
      event.stopImmediatePropagation();
      hide();
    };
    const onPointerDown = (event: PointerEvent) => {
      // A tap on the tooltip hides it at its click: hidden now, the click would go to the control under it.
      const target = event.target as Node;
      if (!control.current?.contains(target) && !tooltip.current?.contains(target)) hide();
    };
    const onScroll = (event: Event) => {
      if (event.timeStamp - focusedAt.current > FOCUS_SCROLL_MS) hide();
    };
    window.addEventListener("keydown", onKeyDown, true);
    window.addEventListener("pointerdown", onPointerDown, true);
    if (hidesOnScroll) window.addEventListener("scroll", onScroll, true);
    return () => {
      window.removeEventListener("keydown", onKeyDown, true);
      window.removeEventListener("pointerdown", onPointerDown, true);
      window.removeEventListener("scroll", onScroll, true);
    };
  }, [open, hidesOnScroll, hide]);

  return {
    trigger: {
      "aria-describedby": has ? contentId : undefined,
      // A touch enters and leaves in one tap. Its click shows the tooltip.
      onPointerEnter: (event) => {
        control.current = event.currentTarget;
        if (event.pointerType !== "touch") setPointed(true);
      },
      onPointerLeave: () => {
        setPointed(false);
        setTapped(false);
      },
      onFocus: (event) => {
        control.current = event.currentTarget;
        focusedAt.current = event.timeStamp;
        setFocused(event.currentTarget.matches(":focus-visible"));
      },
      onBlur: () => {
        setFocused(false);
        setTapped(false);
      },
      // A disabled Button swallows onClick, but not the capture.
      onClickCapture: () => {
        if (press === "hide") hide();
        else if (has) setTapped(true);
      },
    },
    tooltip: (
      <>
        {has && (
          <span id={contentId} hidden>
            {content}
          </span>
        )}
        <BaseTooltip.Root open={open}>
          <BaseTooltip.Portal>
            <BaseTooltip.Positioner
              ref={tooltip}
              side="bottom"
              align={align}
              sideOffset={-1}
              anchor={control}
              collisionPadding={8}
              className="ui-popup-positioner ui-tooltip-positioner"
              onPointerEnter={(event) => event.pointerType !== "touch" && setPointed(true)}
              onPointerLeave={(event) => event.pointerType !== "touch" && setPointed(false)}
              onClick={() => {
                setPointed(false);
                setTapped(false);
              }}
            >
              {/* The control has the content as its description, so a screen reader does not get it a second time here. */}
              <BaseTooltip.Popup className="ui-tooltip" aria-hidden="true">
                {content}
              </BaseTooltip.Popup>
            </BaseTooltip.Positioner>
          </BaseTooltip.Portal>
        </BaseTooltip.Root>
      </>
    ),
  };
}
