import { type ReactNode, useId, useState } from "react";
import { AmountField, NoteSpace, useAmount } from "./AmountField.tsx";
import { Button } from "./Button.tsx";
import { type ClosesProps, ClosingName } from "./ChevronButton.tsx";
import { CurrentMax, SlotCircles } from "./Paper.tsx";
import { SmallPopup } from "./SmallPopup.tsx";

/** A fact of a bubble: a small label and its value, for example "Max size" and "2". */
export type UseBubbleFact = { label: string; value: ReactNode };

export type UseBubbleProps = {
  /** The name, on the first line. It names the bubble, its circles and the buttons of its pool. */
  title: string;
  /** A small caps mark after the name, for example the type of the action. It is not part of the name of the group. */
  mark?: ReactNode;
  /** The text under the name. */
  children?: ReactNode;
  /** The facts, on one line under the text, each with a small label. */
  facts?: readonly UseBubbleFact[];
  /**
   * Small caps text in the top right, for example when the uses come back.
   * A list shows as one line, with commas: ["Short break (4)", "Long break"].
   */
  tag?: string | readonly string[];
  /** A die mark after the count, a small square: "d10". */
  die?: string;
  /**
   * The name of the unit, in small caps under the number of a pool: "Points". Circles show no unit. With it, a screen
   * reader reads each count, also one that takes no clicks, as "2 of 3 points left".
   */
  unit?: string;
  /** A control under the tag and the count, for example the CostButton of a feature with free uses and a cost. */
  action?: ReactNode;
  /** The spent uses, 0 by default. A count above the uses reads as all spent. */
  spent?: number;
  /**
   * Makes the uses change. It gets the new count of spent uses, from 0 to
   * the uses. The owner sets the new `spent`. Without it, the bubble shows
   * the spent uses and takes no clicks.
   */
  onSpentChange?: (spent: number) => void;
  /** A closed bubble hides its tag too, as a closed resource does. Without it, a closed bubble keeps its tag. */
  closedHidesTag?: boolean;
} & ClosesProps &
  (
    | { /** One circle for each use, after the name. */ uses: number; pool?: never; unlimited?: never }
    | { /** A pool of this many uses: the uses left show large under the tag, as left / max. */ pool: number; uses?: never; unlimited?: never }
    | { /** The word "Unlimited" in place of the count. The bubble is never spent. */ unlimited: true; uses?: never; pool?: never }
    | { uses?: never; pool?: never; unlimited?: never }
  );

/** The facts of a bubble on one line, each value after its small label. An entry with no bubble can show its facts with it too. */
export const FactLine = ({ facts }: { facts: readonly UseBubbleFact[] }) => (
  <dl className="ui-use-bubble-facts">
    {facts.map((fact) => (
      <div key={fact.label}>
        <dt>{fact.label}</dt> <dd>{fact.value}</dd>
      </div>
    ))}
  </dl>
);

/** The count of uses of a bubble: its circles or its pool, 0 for none. */
const totalOf = ({ uses, pool }: Pick<UseBubbleProps, "uses" | "pool">) => pool ?? uses ?? 0;

/** The spent uses, from 0 to the total. */
const spentOf = (spent: number | undefined, total: number) => Math.max(0, Math.min(Math.trunc(spent ?? 0) || 0, total));

/** What a screen reader reads for the uses that are left: "7 of 10 charges left", or with no unit "7 of 10 left". */
const leftText = (left: number, max: number, unit: string | undefined) => `${left} of ${max}${unit ? ` ${unit.toLowerCase()}` : ""} left`;

/**
 * The circles of a count. A screen reader reads the uses that are left with their unit: "Charges, 2 of 3 charges left".
 * With no unit it reads the spent uses: "Lamp, 1 of 3 spent", or "Lamp uses spent: 1 of 3" when the circles take no
 * clicks.
 */
function UseCircles({ title, uses, spent, unit, onSpentChange }: Pick<UseCountProps, "title" | "uses" | "unit" | "onSpentChange"> & { spent: number }) {
  const read = (marked: number, count: number) => (unit ? leftText(count - marked, count, unit) : `${marked} of ${count} spent`);
  return (
    <SlotCircles
      label={title}
      count={uses}
      marked={spent}
      color="info"
      mark="scribble"
      onChange={onSpentChange}
      valueText={read}
      countName={unit ? `${title}, ${read(spent, uses)}` : `${title} uses spent: ${spent} of ${uses}`}
    />
  );
}

/** True when a bubble has uses and each one is spent. An Unlimited bubble is never spent. */
export const isAllSpent = (props: Pick<UseBubbleProps, "uses" | "pool" | "spent">) => {
  const total = totalOf(props);
  return total > 0 && spentOf(props.spent, total) >= total;
};

/** The parts of a bubble that a closed bubble hides: the facts, the text, the unit, and the tag with `closedHidesTag`. */
function openParts({
  open,
  tag,
  facts,
  children,
  unit,
  closedHidesTag,
}: Pick<UseBubbleProps, "tag" | "facts" | "children" | "unit" | "closedHidesTag"> & { open: boolean }) {
  const tagText = typeof tag === "string" ? tag : tag?.join(", ");
  if (!open) return { tagText: closedHidesTag ? undefined : tagText, hasFacts: false, hasText: false, unitText: undefined };
  return {
    tagText,
    hasFacts: facts !== undefined && facts.length > 0,
    hasText: children !== undefined,
    unitText: unit,
  };
}

/**
 * The outline around something with limited uses. It is a group named by
 * its title. When every use is spent, the outline is dashed and the text is
 * muted.
 *
 * Circles are SlotCircles with the scribble mark: a spent circle has a
 * scribble. With `onSpentChange` they change by the rule "one more, one less",
 * and the group is one Tab stop (Right and Up spend one, Left and Down give
 * one back).
 *
 * With a `unit`, a screen reader reads a count of either kind, also one that
 * takes no clicks, as "{title}, 2 of 3 {unit} left". With no unit it reads
 * circles as "{title}, 1 of 3 spent" ("{title} uses spent: 1 of 3" when they
 * take no clicks), and the number of a pool that changes as "{title}, 2 of 3
 * left".
 *
 * A pool shows the uses left / max. With `onSpentChange`, a minus button
 * ("Spend 1 {title}") and a plus button ("Regain 1 {title}") change the uses
 * left by one, and a click on the number opens a popup with a number field
 * and Spend, Regain and Set to. Spend and Regain stop at 0 and at the maximum;
 * Set to gives the uses left. The number keeps the width of the largest value.
 *
 * The resource parts (ORC-469): a `mark` after the name, a `die` after the
 * count, the `unit` under a pool, the `facts` under the text, "Unlimited" in
 * place of the count, and an `action` under the tag.
 *
 * With `onOpenChange` (ORC-473), a chevron before the name closes and opens
 * the bubble, and the text starts below the name. A closed bubble (`open`
 * false) shows its name, its mark, its count, its die, its tag and its
 * action, and hides its text, its facts and its unit. With `closedHidesTag`,
 * as for a resource, it hides its tag too. With `onOpenPopup` (ORC-562), the
 * name is a button of its own beside the chevron.
 */
export function UseBubble({
  title,
  mark,
  children,
  facts,
  tag,
  die,
  unit,
  action,
  uses,
  pool,
  unlimited,
  spent: spentProp,
  onSpentChange,
  open = true,
  onOpenChange,
  onOpenPopup,
  closedHidesTag = false,
}: UseBubbleProps) {
  const id = useId();
  const total = totalOf({ uses, pool });
  const spent = spentOf(spentProp, total);
  const circles = uses !== undefined && uses > 0;
  const { tagText, hasFacts, hasText, unitText } = openParts({ open, tag, facts, children, unit, closedHidesTag });
  return (
    <div
      role="group"
      aria-labelledby={id}
      className="ui-use-bubble"
      data-spent={isAllSpent({ uses, pool, spent }) ? "" : undefined}
      data-closes={onOpenChange ? "" : undefined}
      data-closed={open ? undefined : ""}
      data-opens={onOpenPopup ? "" : undefined}
      data-circles={circles ? "" : undefined}
    >
      {/* The bubble is a size container, so its own width sets the layout; the grid is inside it. */}
      <div className="ui-use-bubble-grid">
        <span className="ui-use-bubble-head">
          <span className="ui-use-bubble-name ui-name-line">
            <ClosingName name={title} open={open} onOpenChange={onOpenChange} onOpenPopup={onOpenPopup}>
              <span id={id} className="ui-use-bubble-title">
                {title}
              </span>
            </ClosingName>
            {mark !== undefined && <span className="ui-use-bubble-mark">{mark}</span>}
          </span>
          {(circles || die !== undefined) && (
            <span className="ui-use-bubble-count">
              {circles && <UseCircles title={title} uses={uses} spent={spent} unit={unit} onSpentChange={onSpentChange} />}
              {die !== undefined && <span className="ui-use-bubble-die">{die}</span>}
            </span>
          )}
        </span>
        {(hasText || hasFacts) && (
          <div className="ui-use-bubble-body">
            {hasText && children}
            {hasFacts && facts && <FactLine facts={facts} />}
          </div>
        )}
        {(tagText !== undefined || pool !== undefined || unlimited || action !== undefined) && (
          <span
            className="ui-use-bubble-side"
            // The narrow layouts of src/resource.css read these. The number is the count of the lines beside the pool: its unit and its tag.
            data-pool={pool === undefined ? undefined : Number(tagText !== undefined) + Number(unitText !== undefined)}
            data-action={action ? "" : undefined}
          >
            {tagText !== undefined && <span className="ui-use-bubble-tag">{tagText}</span>}
            {pool !== undefined && <Pool title={title} max={pool} spent={spent} unit={unit} onSpentChange={onSpentChange} />}
            {pool !== undefined && unitText !== undefined && <span className="ui-use-bubble-unit">{unitText}</span>}
            {unlimited && <span className="ui-use-bubble-unlimited">Unlimited</span>}
            {action}
          </span>
        )}
      </div>
    </div>
  );
}

/** The uses left / max of a pool. The left part keeps the width of the maximum, its largest value. */
const PoolCount = ({ left, max }: { left: number; max: number }) => <CurrentMax current={left} max={max} reserve={max} />;

/**
 * A pool: its count, and with `onSpentChange` its minus and plus. The count reads "Steam, 17 of 20 steam points left"
 * (ORC-481). A count with no unit that takes no clicks reads as its text.
 */
function Pool({
  title,
  max,
  spent,
  unit,
  onSpentChange,
}: {
  title: string;
  max: number;
  spent: number;
  unit?: string;
  onSpentChange?: (spent: number) => void;
}) {
  const [open, setOpen] = useState(false);
  const left = max - spent;
  const name = `${title}, ${leftText(left, max, unit)}`;
  if (!onSpentChange)
    return (
      <span role={unit ? "img" : undefined} aria-label={unit ? name : undefined} className="ui-use-pool-count">
        <PoolCount left={left} max={max} />
      </span>
    );
  // A step that the click disables, at 0 or at the maximum, keeps the focus.
  const step = { variant: "bare", className: "ui-use-pool-step ui-tap-area", focusableWhenDisabled: true } as const;
  const setLeft = (next: number) => onSpentChange(max - Math.max(0, Math.min(max, next)));
  return (
    <span className="ui-use-pool">
      <Button {...step} aria-label={`Spend 1 ${title}`} disabled={left <= 0} onClick={() => setLeft(left - 1)}>
        −
      </Button>
      <SmallPopup
        open={open}
        onOpenChange={setOpen}
        title={title}
        trigger={
          <Button variant="bare" className="ui-use-pool-count ui-tap-area" aria-label={name}>
            <PoolCount left={left} max={max} />
          </Button>
        }
      >
        <PoolForm
          left={left}
          max={max}
          onLeft={(next) => {
            setLeft(next);
            setOpen(false);
          }}
        />
      </SmallPopup>
      <Button {...step} aria-label={`Regain 1 ${title}`} disabled={left >= max} onClick={() => setLeft(left + 1)}>
        +
      </Button>
    </span>
  );
}

/** The count rule of the use bubble: one circle for each use up to this many uses; more uses show a pool. */
export const MAX_CIRCLES = 8;

export type UseCountProps = {
  /** The name of the thing with the uses. It names the circles, the number and its popup. */
  title: string;
  /** The number of uses. */
  uses: number;
  /** The spent uses, 0 by default. */
  spent?: number;
  /** The name of the unit for more than one, in lower case, for the reading of the count: "2 of 3 cups left". */
  unit?: string;
  /** The most circles that show. More uses show the number in a pill. MAX_CIRCLES by default, the count rule of the use bubble. */
  maxCircles?: number;
  /** Makes the uses change, as for `UseBubble`. Without it, the count shows the spent uses and takes no clicks. */
  onSpentChange?: (spent: number) => void;
};

/**
 * The count of a use bubble with no outline, for one line of a list: one
 * circle for each use, as `UseBubble` draws them, up to `maxCircles`. More
 * uses show the uses left in a pill. With `onSpentChange`, a click on the
 * number opens the popup of a pool, with Spend, Regain and Set. The pill
 * has no minus and no plus, so that the count fits a short line.
 */
export function UseCount({ title, uses, spent: spentProp, unit, maxCircles = MAX_CIRCLES, onSpentChange }: UseCountProps) {
  const [open, setOpen] = useState(false);
  const spent = spentOf(spentProp, uses);
  if (uses <= 0) return null;
  if (uses <= maxCircles)
    return (
      <span className="ui-use-count">
        <UseCircles title={title} uses={uses} spent={spent} unit={unit} onSpentChange={onSpentChange} />
      </span>
    );
  const left = uses - spent;
  const name = `${title}, ${leftText(left, uses, unit)}`;
  if (!onSpentChange)
    return (
      <span role="img" aria-label={name} className="ui-use-count-pill" data-spent={left <= 0 ? "" : undefined}>
        {left}
      </span>
    );
  return (
    <SmallPopup
      open={open}
      onOpenChange={setOpen}
      title={title}
      trigger={
        <Button variant="bare" className="ui-use-count-pill ui-tap-area" aria-label={name} data-spent={left <= 0 ? "" : undefined}>
          {left}
        </Button>
      }
    >
      <PoolForm
        left={left}
        max={uses}
        onLeft={(next) => {
          onSpentChange(uses - Math.max(0, Math.min(uses, next)));
          setOpen(false);
        }}
      />
    </SmallPopup>
  );
}

/**
 * The popup of a pool: an Amount field, then Spend, Regain and Set to. With no
 * number, the popup stays open and a note says so; its space is kept, so the
 * popup keeps its size. Enter in the field does nothing, because the popup
 * has three actions.
 */
function PoolForm({ left, max, onLeft }: { left: number; max: number; onLeft: (left: number) => void }) {
  const amount = useAmount();
  const run = (kind: "spend" | "regain" | "set") => amount.submit((n) => onLeft(kind === "spend" ? left - n : kind === "regain" ? left + n : n));
  return (
    <>
      <div className="ui-use-pool-form">
        <AmountField amount={amount} showLabel={false} max={max} className="ui-use-pool-amount" />
        <Button onClick={() => run("spend")}>Spend</Button>
        <Button onClick={() => run("regain")}>Regain</Button>
        <Button onClick={() => run("set")}>Set to</Button>
      </div>
      <NoteSpace note={amount.note} />
    </>
  );
}
