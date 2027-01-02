// Small parts that more than one section of the character sheet uses: the ability abbreviation, the tag, the
// disadvantage mark, the row box, the field list and the table.
import { Label, Menu, type MenuProps, type TooltipTriggerProps } from "@orc-alchemy/ui";
import { Fragment, type ReactNode, useId } from "react";
import { disadvantageName } from "../engine/conditions.ts";
import type { Ability } from "../engine/sheet.ts";

export const abbr = (ability: Ability) => ability.toUpperCase();

/**
 * The 40px tap areas of the slot circles on a narrow sheet (ORC-485): `--circle-tap` of `SlotCircles` sets the tap size,
 * and the 23px gap keeps the rows of circles 40px apart, so the tap areas do not overlap. Death saves and Spellcasting use it.
 */
export const NARROW_TAPS = "gap-[23px] [&_.ui-slot-circles]:[--circle-tap:40px]";

/** Small Inter caps text after a line's text, in the size of a label (ORC-485). */
export function Tag({ children }: { children: ReactNode }) {
  return <span className="ml-1 font-sans text-[10.5px] font-normal tracking-[0.04em] text-ink-muted uppercase">{children}</span>;
}

/**
 * The disadvantage mark of a roll (ORC-500): "DIS" in red Inter caps, in the size of a tag, after the text of a save, a
 * skill or an attack. A screen reader reads its causes, "Disadvantage: Poisoned, Exhaustion", and a mouse shows them as
 * a title. The highlighter does not go behind it.
 * With no cause, it shows nothing, or, with `keepSpace`, it keeps its space, with no text in the row and nothing for a
 * screen reader: a row whose width can change, such as a row of Attacks, does not move when the mark comes
 * (docs/design/sheet-interactivity.md, "No layout shift").
 */
export function DisadvantageMark({ causes, keepSpace = false }: { causes: readonly string[]; keepSpace?: boolean }) {
  const look = "ml-1 font-sans text-[10.5px] font-semibold tracking-[0.04em] whitespace-nowrap uppercase";
  if (causes.length === 0) {
    // The space holder draws its text from CSS, so the text of the row has no "Dis".
    return keepSpace ? <span aria-hidden className={`${look} invisible before:content-['Dis']`} /> : null;
  }
  const name = disadvantageName(causes);
  return (
    <span role="img" aria-label={name} title={name} data-disadvantage="" className={`${look} text-danger`}>
      Dis
    </span>
  );
}

/** A menu that a RowBox opens: the box is its button, named `name`. */
export type RowBoxMenu = Pick<MenuProps<string>, "title" | "items" | "checked" | "disabledValues" | "onPick"> & {
  name: string;
  /** The props of a tooltip for the box. */
  tooltipTrigger?: TooltipTriggerProps;
};

/**
 * A box in the AC row: a large value at the top and its label at the bottom, so a taller box in the row, or a label on
 * two lines, does not move the other values and labels (ORC-485). It fits its content, at least 96px. On a narrow sheet
 * the boxes share the width, up to 112px each. On a sheet under 840px, `shortLabel` replaces a label too long for the
 * row (ORC-669).
 */
export function RowBox({
  label,
  shortLabel,
  shield = false,
  besideShield = false,
  menu,
  children,
}: {
  label: string;
  shortLabel?: string;
  /** The shape of a shield, with more space under the label, so that the label stays clear of the curve. */
  shield?: boolean;
  /** A box in the row of a shield: it has the bottom space of the shield, so the labels of the row are on one line. */
  besideShield?: boolean;
  /**
   * With it, the box is a bare button that opens the menu. On a hover, on the keyboard focus or while the menu is open,
   * it gets an inset ring. The ring is in place of the focus outline, as on the Hit points and Hit dice boxes. On a
   * screen with no hover, it has the touch mark in its corner (`touch-mark` in index.css).
   */
  menu?: RowBoxMenu;
  children: ReactNode;
}) {
  const box = `ui-cut-box grid min-w-24 flex-[0_0_auto] grid-rows-[1fr_auto] px-3.5 py-2 text-center @max-[719px]:max-w-28 @max-[719px]:min-w-0 @max-[719px]:flex-[1_1_0] @max-[719px]:px-1.5 ${
    shield ? "rounded-[8px_8px_50%_50%/8px_8px_34%_34%] pb-3.5" : besideShield ? "rounded-md pb-3.5" : "rounded-md"
  }`;
  const value = "self-start text-[26px] leading-[1.1] font-medium tabular-nums";
  // The wrapper is a grid, so a label on two lines keeps the line height of the label.
  const boxLabel = (
    <span aria-hidden className="grid">
      <Label>{shortLabel ? <ShortWhenNarrow text={label} short={shortLabel} /> : label}</Label>
    </span>
  );
  if (menu)
    return (
      <Menu
        variant="bare"
        label={menu.name}
        title={menu.title}
        items={menu.items}
        checked={menu.checked}
        disabledValues={menu.disabledValues}
        onPick={menu.onPick}
        tooltipTrigger={menu.tooltipTrigger}
        className={`${box} ${CUT_BOX_RING}`}
      >
        <span className={value}>{children}</span>
        {boxLabel}
      </Menu>
    );
  return (
    <div className={box}>
      {/* The group has the label as its name, so the visible label is not read twice. */}
      <span role="group" aria-label={label} className={value}>
        {children}
      </span>
      {boxLabel}
    </div>
  );
}

/** The hover ring and the touch mark of a box that is a button and opens a popup, in place of the focus outline. */
export const BOX_RING =
  "touch-mark cursor-pointer outline-none hover:shadow-[inset_0_0_0_2px_var(--ink)] focus-visible:shadow-[inset_0_0_0_2px_var(--ink)] data-[popup-open]:shadow-[inset_0_0_0_2px_var(--ink)]";

/** BOX_RING for a cut-out box: the shadow of the box stays under the ring. */
export const CUT_BOX_RING =
  "touch-mark cursor-pointer outline-none hover:shadow-(--box-ring) focus-visible:shadow-(--box-ring) data-[popup-open]:shadow-(--box-ring)";

/** Text that shows `short` in its place when the sheet is narrower than 840px. */
export function ShortWhenNarrow({ text, short }: { text: string; short: string }) {
  return (
    <>
      <span className="@max-[840px]:hidden">{text}</span>
      <span className="@min-[840px]:hidden">{short}</span>
    </>
  );
}

/** A label and its value on one line; the dd is named by the label, so a test finds the value by label. */
function Field({ label, children }: { label: string; children: ReactNode }) {
  const id = useId();
  return (
    <div className="border-b border-rule py-0.5 last:border-0">
      <dt className="mr-1.5 inline">
        <Label id={id}>{label}</Label>
      </dt>
      <dd aria-labelledby={id} className="inline">
        {children}
      </dd>
    </div>
  );
}

/** Each label with its values, one after the other: "Resistances: Cold, Fire". A field with no value does not show, and with no field there is no list. `draw` draws a value. */
export function FieldList({ fields, draw = (value) => value }: { fields: [string, string[]][]; draw?: (value: string) => ReactNode }) {
  if (fields.every(([, values]) => values.length === 0)) return null;
  return (
    <dl className="text-[14.5px]">
      {fields.map(
        ([label, values]) =>
          values.length > 0 && (
            <Field key={label} label={label}>
              {values.map((value, i) => (
                <Fragment key={i}>
                  {i > 0 && ", "}
                  {draw(value)}
                </Fragment>
              ))}
            </Field>
          ),
      )}
    </dl>
  );
}

export function Table({ caption, headers, children }: { caption: string; headers: ReactNode[]; children: ReactNode }) {
  return (
    <table className="w-full border-collapse text-left text-[14.5px]">
      <caption className="sr-only">{caption}</caption>
      <thead>
        <tr>
          {headers.map((header, i) => (
            <th key={i} scope="col" className="py-0.5 pr-1.5 pl-1 font-normal">
              <Label>{header}</Label>
            </th>
          ))}
        </tr>
      </thead>
      <tbody>{children}</tbody>
    </table>
  );
}

/** A cell. `joined`: the next row belongs to this one, so there is no line between the two. */
export function Td({ className, joined = false, colSpan, children }: { className?: string; joined?: boolean; colSpan?: number; children: ReactNode }) {
  return (
    <td colSpan={colSpan} className={`${joined ? "pt-[3px]" : "border-b border-rule-strong py-[3px]"} bg-panel pr-1.5 pl-1 ${className ?? ""}`}>
      {children}
    </td>
  );
}
