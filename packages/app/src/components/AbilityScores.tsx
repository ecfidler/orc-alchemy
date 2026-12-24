// The Ability scores step (ORC-57, ORC-345; docs/design/character-builder.md "The Ability scores step"): six boxes, one for
// each ability. Each box reads from the top: the name, the base score that the method sets, the increases from other
// sources as source tags, and the total and the modifier on a shaded band. The four methods are a segmented toggle, with a
// strip of fixed height below it. The boxes do not move and do not change their size when the method or a score
// changes. The rules are in engine/abilities.ts; this module only renders them and calls them.
import { Button, NumberField, SegmentedToggle, Toggle } from "@orc-alchemy/ui";
import { type ReactNode, useId, useMemo, useState } from "react";
import {
  abilityIncreases,
  abilityRows,
  baseScores,
  canDecrease,
  canIncrease,
  foldIncreases,
  INCREASE_ROOM,
  type Increase,
  increaseSectionName,
  keyAbility,
  type Method,
  nextPointCost,
  POINT_BUY_MAX,
  POINT_BUY_POINTS,
  POINT_BUY_START,
  pointsLeft,
  rollScores,
  type Scores,
  STANDARD_SCORES,
  setBaseScores,
  swapAbilities,
} from "../engine/abilities.ts";
import { arrangeOrder, arrangeScores, type PackClassAbilities, packClassAbilities } from "../engine/arrange.ts";
import type { BuilderSelection } from "../engine/builder.ts";
import { CLASS_TYPE } from "../engine/class-detail.ts";
import { unqualify } from "../engine/content.ts";
import { packItemByOptionKey } from "../engine/custom.ts";
import { plainRecord } from "../engine/origin-detail.ts";
import type { Ability } from "../engine/sheet.ts";
import { ABILITIES, ABILITY_NAMES, bonusStr } from "../engine/sheet-text.ts";
import { useBuilderEvaluation } from "../state/builder-character.tsx";
import { useHomebrew } from "../state/homebrew.ts";
import { useSplitClassName } from "./ClassCards.tsx";
import { SourceTag } from "./SourceTag.tsx";
import { Heading } from "./selection-heading.tsx";
import { useAnnounce } from "./status-line.ts";
import { useChipDrag } from "./use-chip-drag.ts";
import { useMutation, usePendingMutation } from "./use-mutation.ts";

/** The two methods whose base scores are chips that swap. */
const swaps = (method: Method | null) => method === "standard-scores" || method === "standard-roll";

/** The methods in the order of the spec, which is not the order of the options (by name). */
const METHODS: Method[] = ["standard-scores", "standard-roll", "point-buy", "manual-entry"];

/** The hint in the strip of the two methods whose chips swap. */
const SWAP_HINT = "Drag a score, or pick two, to swap them.";

/** The hint in the strip, by method: what the method is, in one sentence first (ORC-488), then how to use it. */
const HINTS: Record<Method, string> = {
  "standard-scores": `Six set scores: 15, 14, 13, 12, 10 and 8. ${SWAP_HINT}`,
  "standard-roll": `Each score is 4d6 without the lowest die. ${SWAP_HINT}`,
  "point-buy": "Each score from 8 to 15 costs points.",
  "manual-entry": "Type each base score, from 1 to 30.",
};
const HELD_HINT = "Now pick the score to swap with. Escape puts it down.";

/** The ability-scores selection: the methods, the strip, and the six boxes. */
export function AbilityScores({ selection }: { selection: BuilderSelection }) {
  const id = useId();
  const hintId = useId();
  const { entity, built, selections, sheet } = useBuilderEvaluation();
  const key = keyAbility(sheet);
  const splitClass = useSplitClassName();
  const arrange = arrangeOrder(sheet, usePackClassAbilities(sheet?.classes[0]?.key));
  // The button names the class without its pack, as the class cards do.
  const arrangeName = arrange ? splitClass(arrange.className, arrange.classKey).name : "";
  const run = useMutation();
  const { method, scores } = useMemo(() => baseScores(entity!), [entity]);
  // The scores that the Arrange button gives (ORC-505).
  const arranged = arrange ? arrangeScores(scores, arrange.order) : null;
  const rows = useMemo(() => abilityRows(built!, selections!), [built, selections]);
  const increases = useMemo(() => abilityIncreases(built!, selections!, scores), [built, selections, scores]);
  // The chip that the player picked up, for a swap by two clicks or by the keyboard.
  const [held, setHeld] = useState<Ability | null>(null);
  // The text of the live region: the result of a swap, or a chip picked up or put down. The same text two times in a
  // row is said again (useAnnounce).
  const { said, say: setSaid } = useAnnounce();
  const drag = useChipDrag((from, to) => swap(from, to));

  const write = (to: Method, next: Scores) => run((_e, entity, opts) => setBaseScores(entity, to, next, opts));

  function pick(to: Method) {
    if (to === method) return;
    setHeld(null);
    // As the old builder: manual entry keeps the scores it has, and each other method starts again.
    const next = {
      "point-buy": () => POINT_BUY_START,
      "standard-roll": () => rollScores(),
      "standard-scores": () => STANDARD_SCORES,
      "manual-entry": () => scores,
    }[to];
    write(to, next());
  }

  function swap(a: Ability, b: Ability) {
    setHeld(null);
    if (a === b || method === null) return;
    if (write(method, swapAbilities(scores, a, b))) setSaid(`${ABILITY_NAMES[a]} ${scores[b]}, ${ABILITY_NAMES[b]} ${scores[a]}`);
  }

  /** The base scores in the order of the first class (ORC-505), with the new score of each ability for a screen reader. */
  function arrangeFor() {
    if (arrange === null || arranged === null || !swaps(method) || method === null) return;
    setHeld(null);
    const next = arranged;
    if (write(method, next)) setSaid(`Arranged for ${arrangeName}: ${arrange.order.map((a) => `${ABILITY_NAMES[a]} ${next[a]}`).join(", ")}.`);
  }

  function press(ability: Ability) {
    if (drag.consumeClick()) return;
    if (held === null) {
      setHeld(ability);
      setSaid(`${ABILITY_NAMES[ability]} ${scores[ability]} picked up.`);
    } else if (held === ability) {
      setHeld(null);
      setSaid(`${ABILITY_NAMES[ability]} ${scores[ability]} put down.`);
    } else swap(held, ability);
  }

  function base(ability: Ability): ReactNode {
    const score = scores[ability];
    const name = ABILITY_NAMES[ability];
    if (method === "manual-entry")
      return <BoundedNumberField label={`${name} base score`} min={1} max={30} value={score} onCommit={(n) => write(method, { ...scores, [ability]: n })} />;
    if (method === "point-buy")
      return (
        <div className="grid grid-cols-[32px_34px_32px] items-center text-center">
          <Button
            aria-label={`Decrease ${name}`}
            disabled={!canDecrease(scores, ability)}
            onClick={() => write(method, { ...scores, [ability]: score - 1 })}
            size="small"
            icon="minus"
            className="grid h-9 w-8 place-items-center"
          />
          <span className="text-[20px]">{score}</span>
          <Button
            aria-label={`Increase ${name}`}
            disabled={!canIncrease(scores, ability, rows.total[ability])}
            onClick={() => write(method, { ...scores, [ability]: score + 1 })}
            size="small"
            icon="plus"
            className="grid h-9 w-8 place-items-center"
          />
        </div>
      );
    if (swaps(method))
      return (
        <Toggle
          variant="bare"
          data-chip={ability}
          aria-label={`${name} base score ${score}`}
          aria-describedby={hintId}
          pressed={held === ability}
          onPressedChange={() => press(ability)}
          onKeyDown={(e) => {
            if (e.key === "Escape" && held !== null) {
              e.preventDefault();
              setHeld(null);
              setSaid(`${ABILITY_NAMES[held]} ${scores[held]} put down.`);
            }
          }}
          {...drag.handlers(ability)}
          style={drag.offset(ability)}
          className={`grid h-[38px] w-[74px] cursor-grab touch-none grid-cols-[18px_1fr] items-center rounded-[4px] border-[1.5px] border-ink bg-paper-raised pr-2 text-[20px] select-none transition-[background-color,translate] duration-100 ease-out hover:bg-panel data-[pressed]:-translate-y-0.5 data-[pressed]:bg-note data-[pressed]:text-note-ink motion-reduce:transition-none motion-reduce:data-[pressed]:translate-y-0 ${drag.dragging === ability ? "relative z-10 cursor-grabbing opacity-80 shadow-[0_4px_8px_-5px_var(--note-shadow)]" : ""}`}
        >
          <Grip />
          <span>{score}</span>
        </Toggle>
      );
    return <span className="text-[20px]">{score}</span>;
  }

  return (
    <section aria-labelledby={id} className="@container/abilities space-y-2">
      <Heading id={id} selection={selection} />
      <SegmentedToggle
        aria-label={selection.name}
        value={method}
        options={METHODS.flatMap((key) => {
          const option = selection.options.find((o) => o.key === key);
          return option ? [[key, option.name] as const] : [];
        })}
        onValueChange={pick}
        fill
        className="grid-cols-2 @min-[560px]/abilities:grid-cols-4"
      />
      <Strip method={method} scores={scores} held={held !== null} hintId={hintId} onReroll={() => method && write(method, rollScores())}>
        {arrange && swaps(method) && (
          <Button
            onClick={arrangeFor}
            disabled={ABILITIES.every((a) => arranged?.[a] === scores[a])}
            title={`The highest score to the main ability of the ${arrangeName}`}
            className="min-w-0"
          >
            <span className="truncate">Arrange for {arrangeName}</span>
          </Button>
        )}
      </Strip>
      {/* Six in a row only when each box has room for a "+2 Improvement" tag (102px) with the 4px padding of the tag
          area at each side, and so for the point-buy grid (98px): 6 × (110px + 3px of border) + 5 gaps of 10px = 728px.
          Three in a row when each box has room for the point-buy grid: 3 × (98px + 3px) + 2 gaps = 323px; else two
          (212px), else one. A page with the app's rail and the summary card has a control of only about 200px. */}
      <div
        data-ability-boxes=""
        className="grid grid-cols-1 gap-2.5 @min-[212px]/abilities:grid-cols-2 @min-[323px]/abilities:grid-cols-3 @min-[728px]/abilities:grid-cols-6"
      >
        {ABILITIES.map((ability) => {
          const cost = method === "point-buy" ? nextPointCost(scores, ability) : null;
          return (
            <div
              key={ability}
              role="group"
              aria-label={ABILITY_NAMES[ability]}
              data-box={ability}
              data-over={drag.over === ability ? "" : undefined}
              // The box of the dragged chip does not clip, so that the chip shows on its way to a different box.
              className={`grid min-w-0 grid-rows-[auto_44px_16px_46px_auto] justify-items-center rounded-md border-[1.5px] border-rule-strong bg-paper-raised data-[over]:border-ink ${drag.dragging === ability ? "relative z-10 overflow-visible" : "overflow-hidden"}`}
            >
              <span aria-hidden="true" className="pt-2 font-sans text-[13.5px] leading-5 font-semibold text-ink">
                {ABILITY_NAMES[ability]}
              </span>
              <div className="flex items-center pt-1">{base(ability)}</div>
              <span data-next-cost="" className="font-sans text-[11.5px] leading-4 text-ink-muted">
                {method === "point-buy" && (cost === null ? (scores[ability] === POINT_BUY_MAX ? "max" : "") : `next: ${cost} pt`)}
              </span>
              <IncreaseTokens increases={increases[ability]} keyOf={key?.ability === ability ? splitClass(key.name, key.key).name : undefined} />
              <div className="grid w-full justify-items-center gap-[3px] border-t border-rule-strong bg-panel px-1 pt-1.5 pb-[9px] in-data-[over]:bg-note/45">
                <span data-total="" className="text-[34px] leading-[1.05] font-medium">
                  <span className="sr-only">Total </span>
                  {rows.total[ability]}
                </span>
                <span
                  data-modifier=""
                  className="rounded-full border border-rule-strong bg-paper-raised px-[9px] font-sans text-[13px] leading-5 font-semibold"
                >
                  <span className="sr-only">modifier </span>
                  {bonusStr(rows.modifier[ability])}
                </span>
              </div>
            </div>
          );
        })}
      </div>
      <p role="status" className="sr-only">
        {said}
      </p>
    </section>
  );
}

/** The strip under the methods, of one fixed height: the points left with a meter, or a hint, and Re-roll. */
function Strip({
  method,
  scores,
  held,
  hintId,
  onReroll,
  children,
}: {
  method: Method | null;
  scores: Scores;
  held: boolean;
  hintId: string;
  onReroll: () => void;
  /** The Arrange button, before Re-roll (ORC-505). */
  children?: ReactNode;
}) {
  const left = method === "point-buy" ? pointsLeft(scores) : null;
  let text: ReactNode = method ? HINTS[method] : "";
  if (held) text = HELD_HINT;
  if (method === "point-buy")
    text =
      left === null ? (
        <span className="font-semibold text-danger">Points cannot be counted: a base score is outside 8 to 15.</span>
      ) : left < 0 ? (
        <span className="font-semibold text-danger">
          {-left} points too many of {POINT_BUY_POINTS}
        </span>
      ) : (
        <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <span>
            {HINTS["point-buy"]} <b className="font-semibold text-ink">{left}</b> of {POINT_BUY_POINTS} points left
          </span>
          <Meter left={left} />
        </span>
      );
  return (
    // One height for each method, so that the boxes do not move: on a narrow control, two lines of text over a row of
    // buttons; from 600px, the text and the buttons on one line. The row of buttons stays empty for Point Buy and Manual
    // Entry, which have no button.
    <div
      data-strip=""
      className="grid h-24 grid-rows-[1fr_auto] gap-x-3 gap-y-1.5 font-sans text-[13.5px] leading-snug text-ink-muted @min-[600px]/abilities:h-12 @min-[600px]/abilities:grid-cols-[1fr_auto] @min-[600px]/abilities:grid-rows-1 @min-[600px]/abilities:items-center"
    >
      <span id={hintId} className="self-center">
        {text}
      </span>
      <div className="flex min-w-0 items-center gap-2">
        {children}
        {method === "standard-roll" && (
          <Button icon="dice" onClick={onReroll} className="shrink-0 whitespace-nowrap">
            Re-roll
          </Button>
        )}
      </div>
    </div>
  );
}

/** The point-buy meter: one cell for each of the 27 points, the spent ones light. */
function Meter({ left }: { left: number }) {
  return (
    <span
      aria-hidden="true"
      className="inline-grid grid-cols-[repeat(27,4px)] gap-px @min-[600px]/abilities:grid-cols-[repeat(27,6px)] @min-[600px]/abilities:gap-0.5"
    >
      {Array.from({ length: POINT_BUY_POINTS }, (_, i) => (
        <i key={i} className={`h-3 ${i < POINT_BUY_POINTS - left ? "bg-rule" : "bg-ink"}`} />
      ))}
    </span>
  );
}

/** "+2 Race": an increase as the text of its source tag. */
const tokenText = ({ label, amount }: Increase) => `${bonusStr(amount)} ${label}`;

/**
 * The increases of one ability, as source tags in an area of a fixed size: two lines of one tag. More than two fold
 * into one tag "+3 more" (foldIncreases). A screen reader gets the whole list. A source tag (SourceTag.tsx) is not a ui
 * Token: it has no X and the lighter rule border (docs/design/theme.md, "Source tag"). With `keyOf`, the name of a
 * class, the first tag is "Key ability": the main ability of that class (ORC-488). It takes one of the two lines.
 */
function IncreaseTokens({ increases, keyOf }: { increases: Increase[]; keyOf?: string }) {
  const room = keyOf ? INCREASE_ROOM - 1 : INCREASE_ROOM;
  const shown = foldIncreases(increases, room);
  const all = [keyOf && `${keyOf}: main ability`, ...increases.map(tokenText)].filter(Boolean).join(", ");
  return (
    <div
      data-tokens=""
      className="flex w-full flex-wrap content-start justify-center gap-0.5 px-1"
      title={shown.length < increases.length || keyOf ? all : undefined}
    >
      {keyOf && (
        <span
          aria-hidden="true"
          data-key-ability=""
          className="border border-ink bg-paper-raised px-[5px] font-sans text-[11.5px] leading-[18px] font-semibold whitespace-nowrap text-ink"
        >
          Key ability
        </span>
      )}
      {shown.map((increase) => (
        <SourceTag key={increase.label} aria-hidden="true">
          {tokenText(increase)}
        </SourceTag>
      ))}
      {all && <span className="sr-only">{all}</span>}
    </div>
  );
}

/** The drag handle at the left of a chip: two columns of three dots, with a hairline at its right. */
function Grip() {
  return (
    <span
      aria-hidden="true"
      className="grid h-full place-items-center border-r border-rule text-ink-muted in-data-[pressed]:border-note-ink in-data-[pressed]:text-note-ink"
    >
      <svg aria-hidden="true" width="8" height="14" viewBox="0 0 8 14" fill="currentColor">
        {[2, 7, 12].flatMap((y) => [2, 6].map((x) => <circle key={`${x}-${y}`} cx={x} cy={y} r="1.3" />))}
      </svg>
    </span>
  );
}

/**
 * The points of one choice of increases from a different source, such as the two +1 of a half-elf or an Ability Score
 * Improvement of a class level (spec, "Points from other sources"): a section below the boxes, with the source in its
 * heading and the left mark, and a minus and a plus button for each ability. A point then shows as a token in the box.
 * A plus that would take the total over 20, the engine's limit, is disabled. The button that the user clicked is busy
 * until its point shows (ORC-615).
 */
export function AbilityIncreases({ selection }: { selection: BuilderSelection }) {
  const id = useId();
  const { sheet } = useBuilderEvaluation();
  const { pending, later } = usePendingMutation();
  const { actualPath, max } = selection;
  // A point that is on its way counts, so a fast click on another plus cannot go over the maximum.
  const onTheirWay = ABILITIES.filter((ability) => pending.has(`increase ${ability}`)).length;
  const full = max !== null && selection.selected.length + onTheirWay >= max;
  return (
    <section aria-labelledby={id} className="@container/increases space-y-2">
      <Heading id={id} selection={selection} name={increaseSectionName(selection)} />
      {/* As the boxes: each item has a grid of minus, count and plus of 98px, and a border of 2px. */}
      <ul className="grid grid-cols-1 gap-2.5 @min-[212px]/increases:grid-cols-2 @min-[323px]/increases:grid-cols-3 @min-[728px]/increases:grid-cols-6">
        {ABILITIES.map((ability) => {
          const name = ABILITY_NAMES[ability];
          const count = selection.selected.filter((key) => unqualify(key) === ability).length;
          const offered = selection.options.some((o) => unqualify(o.key) === ability);
          const total = sheet?.abilities.find((a) => a.ability === ability)?.score ?? 0;
          const increase = `increase ${ability}`;
          const decrease = `decrease ${ability}`;
          return (
            <li key={ability} role="group" aria-label={name} className="grid justify-items-center gap-1 rounded-md border border-rule bg-paper-raised py-1.5">
              <span aria-hidden="true" className="font-sans text-[13.5px] leading-5 font-semibold">
                {name}
              </span>
              <div className="grid grid-cols-[32px_34px_32px] items-center text-center">
                <Button
                  aria-label={`Decrease ${name}`}
                  disabled={count === 0}
                  aria-busy={pending.has(decrease) || undefined}
                  onClick={() => later(decrease, (e, entity, opts) => e.decreaseAbility(entity, actualPath, ability, opts))}
                  size="small"
                  icon="minus"
                  className="grid h-9 w-8 place-items-center"
                />
                <span data-count="" className="font-sans text-[15px] font-semibold">
                  +{count}
                </span>
                <Button
                  aria-label={`Increase ${name}`}
                  disabled={!offered || (full && !pending.has(increase)) || total >= 20}
                  aria-busy={pending.has(increase) || undefined}
                  onClick={() => later(increase, (e, entity, opts) => e.increaseAbility(entity, actualPath, ability, opts))}
                  size="small"
                  icon="plus"
                  className="grid h-9 w-8 place-items-center"
                />
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/**
 * A number typed in, such as a manual base score, hit points or a quantity:
 * the field can be cleared and retyped, and a number is written only as a
 * whole number from min to max. value is null when there is none yet.
 */
export function BoundedNumberField({
  label,
  min,
  max,
  value,
  onCommit,
  disabled,
  className = "w-14 text-center",
}: {
  label: string;
  min: number;
  max?: number;
  value: number | null;
  onCommit: (value: number) => void;
  disabled?: boolean;
  /** The classes of the field, for its size and look. */
  className?: string;
}) {
  return (
    <NumberField
      aria-label={label}
      min={min}
      max={max}
      value={value}
      disabled={disabled}
      onValueChange={(n) => {
        if (n !== null && n >= min && (max === undefined || n <= max) && n !== value) onCommit(n);
      }}
      className={className}
    />
  );
}

/**
 * The spellcasting ability and the saving throws of the record of a pack class with the key (packClassAbilities), for
 * the Arrange button. Null for an SRD class.
 */
function usePackClassAbilities(classKey: string | undefined): PackClassAbilities | null {
  const homebrew = useHomebrew((state) => state.content.homebrew);
  return useMemo(() => {
    const item = classKey === undefined ? undefined : packItemByOptionKey(homebrew, CLASS_TYPE, classKey);
    return item === undefined ? null : packClassAbilities(plainRecord(item));
  }, [homebrew, classKey]);
}
