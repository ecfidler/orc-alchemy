import { Menu as BaseMenu } from "@base-ui/react/menu";
import { type ReactNode, type Ref, type RefObject, useId, useRef } from "react";
import { Button, type ButtonSize } from "./Button.tsx";
import { PixelIcon, type PixelIconName } from "./Icon.tsx";

/**
 * An item of a Menu: its value, its text, and an optional short note in
 * small muted type at the end of its line, for example "new". The note is a
 * part of the item's name, after a space: "Chain Mail 16".
 */
export type MenuItem<T> = readonly [value: T, text: string, note?: string];

type MenuBase<T> = {
  /** The name of the button that opens the menu. It is also the text of a ghost button. */
  label: string;
  items: readonly MenuItem<T>[];
  /** Gets the value of the item the user picks. */
  onPick: (value: T) => void;
  /**
   * The title at the top of the list, in bold. It is also the name of the list. Without it, the list has no title
   * and the label names it.
   */
  title?: string;
  /**
   * The value of the item that is checked, for a menu that picks one of its items. With it, the items are radio
   * items: the checked one is bold with a check mark before it, and a screen reader reads its state. Compared with
   * ===; undefined is no radio.
   */
  checked?: T;
  /**
   * The values of the items that are checked, for a menu that picks some of its items, for example a filter. With it,
   * the items are checkbox items, each with a square mark: a pick calls `onPick` with the value of the item, and the
   * menu stays open. The owner adds or removes the value. Do not give it with `checked`.
   */
  checkedValues?: readonly T[];
  /** The values of the items that stay in the list, disabled, for example an action with nothing to do now. */
  disabledValues?: readonly T[];
  /**
   * When set, the list has the width and the left edge of this element, for example the panel that holds the button
   * on a narrow page, and no height limit of its own. It still opens under the button.
   */
  widthOf?: RefObject<HTMLElement | null> | null;
  /** A ref to the button, for example to give the focus back to it after a dialog that an item opens. */
  buttonRef?: Ref<HTMLButtonElement>;
  /** Layout classes for the button, as on Button. A bare button takes all its look from them. */
  className?: string;
};

/**
 * The props of a Menu. "ghost" (the default) is a ghost button with the label as its text, a size and an optional
 * icon. "bare" has no look of its own: its `className` draws it all, and `children` is its content, for example a box
 * of a page that opens the menu. The label still names it. A prop of the other variant is a type error.
 */
export type MenuProps<T> = MenuBase<T> &
  (
    | {
        variant?: "ghost";
        children?: never;
        size?: ButtonSize;
        /** A pixel icon before the label, as on Button. */
        icon?: PixelIconName;
        /** The label at the left and a down mark at the right, as on a select, for a button with a fixed width. */
        downMark?: boolean;
      }
    | {
        variant: "bare";
        /** The content of the bare button, in place of the label. */
        children: ReactNode;
        size?: never;
        icon?: never;
        downMark?: never;
      }
  );

/**
 * A button that opens a list of actions, with Base UI Menu inside. The
 * button has the ghost look, or none with `variant="bare"`. A pick calls
 * `onPick` and closes the menu. The third element of an item adds a muted
 * note at the end of its line. `title` shows a title over the items,
 * `checked` makes the items radio items, and `checkedValues` makes them
 * checkbox items, which keep the menu open.
 */
export function Menu<T>(props: MenuProps<T>) {
  const { label, items, onPick, title, checked, checkedValues, disabledValues, widthOf, buttonRef, className } = props;
  const titleId = useId();
  const off = (value: T) => disabledValues?.includes(value) ?? false;
  // With widthOf, a virtual anchor: the button's top and height, and the left edge and width of widthOf (as SmallPopup).
  const trigger = useRef<HTMLButtonElement | null>(null);
  const anchor = widthOf
    ? () => {
        const box = trigger.current;
        const wide = widthOf.current;
        if (!box || !wide) return box;
        return {
          contextElement: box,
          getBoundingClientRect: () => {
            const b = box.getBoundingClientRect();
            const w = wide.getBoundingClientRect();
            return DOMRect.fromRect({ x: w.left, y: b.top, width: w.width, height: b.height });
          },
        };
      }
    : undefined;
  const setButton = (element: HTMLButtonElement | null) => {
    trigger.current = element;
    if (typeof buttonRef === "function") buttonRef(element);
    else if (buttonRef) (buttonRef as { current: HTMLButtonElement | null }).current = element;
  };
  // The space makes the accessible name "Chain Mail 16", not "Chain Mail16". The item is a flex box, so the space does not show.
  const content = (text: string, note: string | undefined) => (
    <>
      {text}
      {note && (
        <>
          {" "}
          <span className="ui-menu-note">{note}</span>
        </>
      )}
    </>
  );
  return (
    <BaseMenu.Root>
      {props.variant === "bare" ? (
        <BaseMenu.Trigger aria-label={label} render={<Button ref={setButton} variant="bare" className={className} />}>
          {props.children}
        </BaseMenu.Trigger>
      ) : (
        <BaseMenu.Trigger
          render={
            <Button
              ref={setButton}
              variant="ghost"
              size={props.size ?? "small"}
              icon={props.icon}
              className={props.downMark ? `ui-down-mark ${className ?? ""}` : className}
            />
          }
        >
          {label}
        </BaseMenu.Trigger>
      )}
      <BaseMenu.Portal>
        <BaseMenu.Positioner sideOffset={2} align="start" anchor={anchor} collisionPadding={8} className="ui-select-positioner">
          {/* The title names the list in place of the button. It is hidden, so a screen reader does not read it twice. */}
          <BaseMenu.Popup aria-labelledby={title ? titleId : undefined} className="ui-select-popup" data-fill={widthOf ? "" : undefined}>
            {title && (
              <div id={titleId} aria-hidden className="ui-menu-title">
                {title}
              </div>
            )}
            {checkedValues !== undefined ? (
              items.map(([value, text, note], i) => (
                <BaseMenu.CheckboxItem
                  key={i}
                  checked={checkedValues.includes(value)}
                  disabled={off(value)}
                  onCheckedChange={() => onPick(value)}
                  closeOnClick={false}
                  className="ui-select-item"
                >
                  <span aria-hidden className="ui-check">
                    <BaseMenu.CheckboxItemIndicator className="ui-check-mark" />
                  </span>
                  {content(text, note)}
                </BaseMenu.CheckboxItem>
              ))
            ) : checked === undefined ? (
              items.map(([value, text, note], i) => (
                <BaseMenu.Item key={i} disabled={off(value)} onClick={() => onPick(value)} className="ui-select-item">
                  {content(text, note)}
                </BaseMenu.Item>
              ))
            ) : (
              <BaseMenu.RadioGroup value={checked}>
                {items.map(([value, text, note], i) => (
                  <BaseMenu.RadioItem key={i} value={value} disabled={off(value)} closeOnClick onClick={() => onPick(value)} className="ui-select-item">
                    <span aria-hidden className="ui-menu-check">
                      <BaseMenu.RadioItemIndicator>
                        <PixelIcon name="check" />
                      </BaseMenu.RadioItemIndicator>
                    </span>
                    {content(text, note)}
                  </BaseMenu.RadioItem>
                ))}
              </BaseMenu.RadioGroup>
            )}
          </BaseMenu.Popup>
        </BaseMenu.Positioner>
      </BaseMenu.Portal>
    </BaseMenu.Root>
  );
}
