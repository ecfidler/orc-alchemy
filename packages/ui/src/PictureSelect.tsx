// A pick of one value whose options are pictures (ORC-651, docs/design/notebook.md "Sheet style in the builder").
import { Tooltip as BaseTooltip } from "@base-ui/react/tooltip";
import { type KeyboardEvent, type ReactNode, useId, useRef, useState } from "react";
import { SmallPopup } from "./SmallPopup.tsx";

/** An option: its value, its name, and its picture, which a screen reader does not see. */
export type PictureOption<Value extends string> = { value: Value; name: string; picture: ReactNode };

/** Options in an even grid, with a heading when they have a `name`. */
export type PictureGroup<Value extends string> = { name?: string; options: readonly PictureOption<Value>[] };

export interface PictureSelectProps<Value extends string> {
  /** The label above the button, and the title of the popup. */
  label: string;
  /** The picked value, or undefined for the default. */
  value: Value | undefined;
  /** Gets the picked value, or undefined for the default. A pick of the option that is picked already does not call it. */
  onValueChange: (value: Value | undefined) => void;
  /** The option for "no pick", on a row of its own above the groups. Its name shows beside its picture. */
  defaultOption: { name: string; picture: ReactNode };
  groups: readonly PictureGroup<Value>[];
  /** The number of options in a row of a group. */
  columns: number;
  /** The picture of the pick on the button, before its name. */
  picture: ReactNode;
}

/**
 * A button with the picture and the name of the pick, and a small popup with the options as pictures. A pick closes the
 * popup. The options are one radio group. The arrow keys move the focus and do not pick, so a user can look at each
 * option with the keyboard; a click, Enter or Space picks. The name of an option is its accessible name, and shows in a
 * tooltip under a mouse and on keyboard focus.
 */
export function PictureSelect<Value extends string>({ label, value, onValueChange, defaultOption, groups, columns, picture }: PictureSelectProps<Value>) {
  const [open, setOpen] = useState(false);
  const id = useId();
  const picked = groups.flatMap((group) => group.options).find((option) => option.value === value);
  return (
    <div className="ui-field-label">
      <span id={`${id}-label`} className="ui-label">
        {label}
      </span>
      <SmallPopup
        open={open}
        onOpenChange={setOpen}
        title={label}
        trigger={
          <button type="button" aria-labelledby={`${id}-label ${id}-name`} className="ui-select ui-picture-select">
            <span aria-hidden className="ui-picture">
              {picture}
            </span>
            <span id={`${id}-name`} className="ui-picture-name">
              {picked?.name ?? defaultOption.name}
            </span>
          </button>
        }
      >
        <PictureOptions
          label={label}
          value={picked?.value}
          defaultOption={defaultOption}
          groups={groups}
          columns={columns}
          onPick={(next) => {
            if (next !== picked?.value) onValueChange(next);
            setOpen(false);
          }}
        />
      </SmallPopup>
    </div>
  );
}

type Place = readonly [row: number, column: number];

/** The place that a key moves the focus to, in rows that can have different lengths; undefined for another key. */
function placeAfter(key: string, [row, column]: Place, rows: readonly (readonly unknown[])[]): Place | undefined {
  const rowAt = (at: number) => (at + rows.length) % rows.length;
  const last = (at: number) => rows[at].length - 1;
  switch (key) {
    case "ArrowRight":
      return column < last(row) ? [row, column + 1] : [rowAt(row + 1), 0];
    case "ArrowLeft":
      return column > 0 ? [row, column - 1] : [rowAt(row - 1), last(rowAt(row - 1))];
    case "ArrowDown":
      return [rowAt(row + 1), Math.min(column, last(rowAt(row + 1)))];
    case "ArrowUp":
      return [rowAt(row - 1), Math.min(column, last(rowAt(row - 1)))];
    case "Home":
      return [0, 0];
    case "End":
      return [rows.length - 1, last(rows.length - 1)];
  }
}

type PictureOptionsProps<Value extends string> = Pick<PictureSelectProps<Value>, "label" | "value" | "defaultOption" | "groups" | "columns"> & {
  onPick: (value: Value | undefined) => void;
};

/** The radio group in the popup. It mounts at each open, so the Tab stop starts at the pick. */
function PictureOptions<Value extends string>({ label, value, defaultOption, groups, columns, onPick }: PictureOptionsProps<Value>) {
  const id = useId();
  const buttons = useRef(new Map<Value | undefined, HTMLButtonElement>());
  const [stop, setStop] = useState(value);
  // The button of the option whose name shows. A mouse wins over the focus until a key moves the focus or the mouse leaves.
  // The state is the element and not the option, because Base UI places the tooltip again only for a new anchor element.
  const [pointed, setPointed] = useState<HTMLButtonElement | null>(null);
  const [focused, setFocused] = useState<HTMLButtonElement | null>(null);
  const named = pointed ?? focused;

  const rows: (Value | undefined)[][] = [[undefined]];
  for (const { options } of groups) {
    for (let at = 0; at < options.length; at += columns) rows.push(options.slice(at, at + columns).map((option) => option.value));
  }

  const onKeyDown = (event: KeyboardEvent) => {
    // With one of these keys it is a command of the browser, for example Alt+Left for Back.
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    const row = rows.findIndex((values) => values.includes(stop));
    const place = placeAfter(event.key, [row, rows[row].indexOf(stop)], rows);
    if (!place) return;
    event.preventDefault();
    // The mouse can rest on an option while the keys move the focus.
    setPointed(null);
    buttons.current.get(rows[place[0]][place[1]])?.focus();
  };

  const radio = (own: Value | undefined) => ({
    ref: (button: HTMLButtonElement | null) => void (button ? buttons.current.set(own, button) : buttons.current.delete(own)),
    type: "button" as const,
    role: "radio",
    "aria-checked": own === value,
    tabIndex: own === stop ? 0 : -1,
    className: "ui-picture-option",
    onClick: () => onPick(own),
  });

  return (
    <div role="radiogroup" aria-label={label} onKeyDown={onKeyDown} className="ui-picture-options">
      <button {...radio(undefined)} onFocus={() => setStop(undefined)}>
        <span aria-hidden className="ui-picture">
          {defaultOption.picture}
        </span>
        {defaultOption.name}
      </button>
      {groups.map(({ name, options }, i) => (
        <div key={name ?? i} role={name ? "group" : undefined} aria-labelledby={name ? `${id}-${i}` : undefined} className="ui-picture-group">
          {name && (
            <span id={`${id}-${i}`} className="ui-label">
              {name}
            </span>
          )}
          <div className="ui-picture-grid" style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}>
            {options.map((option) => (
              <button
                key={option.value}
                {...radio(option.value)}
                aria-label={option.name}
                onFocus={(event) => {
                  setStop(option.value);
                  setFocused(event.currentTarget.matches(":focus-visible") ? event.currentTarget : null);
                }}
                onBlur={() => setFocused(null)}
                // Not onPointerEnter: a key can scroll another option under a mouse that rests. A touch picks, and shows no name.
                onPointerMove={(event) => event.pointerType !== "touch" && setPointed(event.currentTarget)}
                onPointerLeave={() => setPointed(null)}
              >
                <span aria-hidden className="ui-picture">
                  {option.picture}
                </span>
              </button>
            ))}
          </div>
        </div>
      ))}
      <BaseTooltip.Root open={named !== null}>
        <BaseTooltip.Portal>
          <BaseTooltip.Positioner
            side="top"
            sideOffset={-3}
            anchor={named}
            collisionPadding={8}
            className="ui-popup-positioner ui-tooltip-positioner ui-picture-tooltip"
          >
            {/* The name is the accessible name of the option, so a screen reader does not get it a second time here. */}
            <BaseTooltip.Popup className="ui-tooltip" aria-hidden="true">
              {named?.getAttribute("aria-label")}
            </BaseTooltip.Popup>
          </BaseTooltip.Positioner>
        </BaseTooltip.Portal>
      </BaseTooltip.Root>
    </div>
  );
}
