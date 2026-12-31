// The Conditions and statuses box of the vitals panel (ORC-322,
// docs/design/sheet-interactivity.md "Conditions and statuses"). The rules are in
// engine/conditions.ts; the sheet page applies an action as one sheet change.
// The Exhaustion token (ORC-323) comes after the condition tokens.

import { FramedBox, Menu, SlotCircles, Token, Tokens } from "@orc-alchemy/ui";
import { type RefObject, useLayoutEffect, useRef, useState } from "react";
import {
  type ConditionAction,
  concentrationLabel,
  conditionName,
  conditionRules,
  EXHAUSTION,
  EXHAUSTION_NAME,
  exhaustionEffects,
  exhaustionValueText,
  isIncapacitating,
  statusTokens,
} from "../engine/conditions.ts";
import type { ConditionKey } from "../engine/engine-2014.ts";
import { EXHAUSTION_LIMIT } from "../engine/play.ts";
import type { Sheet } from "../engine/sheet.ts";
import { useMarkName } from "../state/character.ts";

/** The key of a token whose name opens a popup. */
type StatusKey = ConditionKey | typeof EXHAUSTION;

/** The value of the last entry of the menu. */
const SPELL_FORM = "spell-form";

export interface ConditionsBoxProps {
  sheet: Pick<Sheet, "form" | "concentration" | "conditions" | "conditionMenu" | "exhaustion">;
  /** Applies an action of the box. Without it, as on a read-only sheet, the tokens have no X and there is no Add condition menu. */
  onAction?: (action: ConditionAction) => void;
  /** Ends the form after a click on "Turn back" of its token (ORC-659). */
  onTurnBack?: () => void;
  /** Opens the popup of the forms from a spell, after a pick of "Transformed by a spell" (ORC-665). */
  onSpellForm?: () => void;
  /** Opens the tab of the form after a click on the name of its token (ORC-662). Without it the name is a text. */
  onOpenForm?: () => void;
  /** On a narrow sheet, the panel that gives a rule popup its width. */
  popupWidthOf?: RefObject<HTMLElement | null> | null;
}

/**
 * The box "Conditions and statuses": the token of the form with its button
 * "Turn back" (ORC-659), whose name opens the tab of the form, the token of the concentration mark,
 * the condition tokens in the order of the menu, the Unconscious token that
 * the app adds at 0 hit points, the Exhaustion token, then "+ Add
 * condition", whose last entry is "Transformed by a spell" (ORC-665). A click on the name of a condition opens its rule text; on a
 * screen with no hover the name has a dotted line. The tokens of the
 * conditions that make a character incapacitated have a 2px border. Each
 * token is a page marker in the color of its condition, and one that the
 * user adds from the menu lands with a slap (ORC-648). On a
 * narrow sheet the Add condition menu has the width of the panel (ORC-486).
 * On a read-only sheet the box shows only when it has a token.
 */
export function ConditionsBox({ sheet, onAction, onTurnBack, onSpellForm, onOpenForm, popupWidthOf }: ConditionsBoxProps) {
  const [rule, setRule] = useState<StatusKey | null>(null);
  // What the user added last while this box is open. Its token lands with a slap, and the tokens of a sheet that opens do not.
  const [added, setAdded] = useState<StatusKey | null>(null);
  const box = useRef<HTMLDivElement>(null);
  const tokens = statusTokens(sheet);
  const menu = sheet.conditionMenu;
  // When the circles take the level to 0, the token goes with the focus on it: the focus goes to "+ Add condition".
  const level = useRef(sheet.exhaustion);
  useLayoutEffect(() => {
    const from = level.current;
    level.current = sheet.exhaustion;
    if (from === 0 || sheet.exhaustion > 0) return;
    const active = document.activeElement;
    if (active && active !== document.body && active.isConnected) return;
    focusAdd(box.current);
  }, [sheet.exhaustion]);
  // The same after Turn back of the token. Each other end of a form, such as the Undo of a Transform, has a focus of its own.
  const turnedBack = useRef(false);
  const inForm = sheet.form !== undefined;
  useLayoutEffect(() => {
    if (!inForm && turnedBack.current) focusAdd(box.current);
    turnedBack.current = false;
  }, [inForm]);
  if (!onAction && tokens.length === 0) return null;
  return (
    // The wrapper marks the box, so that a layout test can measure the panel without the tokens.
    <div ref={box} data-conditions-box className="grid">
      <FramedBox label="Conditions and statuses">
        <Tokens className="min-h-[30px] max-[719px]:gap-y-2.5">
          {tokens.map((token) => {
            if (token.kind === "form")
              return (
                <Token
                  key="form"
                  label={token.name}
                  groupName={token.name}
                  marker={markerColor("form")}
                  {...(onOpenForm ? { onOpen: onOpenForm, openName: `${token.name}: show the stat block` } : { onOpen: undefined })}
                  endAction={
                    onTurnBack && {
                      label: "Turn back",
                      onClick: () => {
                        turnedBack.current = true;
                        onTurnBack();
                      },
                    }
                  }
                />
              );
            if (token.kind === "concentration") return <ConcentrationToken key="concentration" spell={token.spell} onAction={onAction} />;
            const status = token.kind === "exhaustion" ? EXHAUSTION : token.condition;
            const shared = {
              open: rule === status,
              onOpenChange: (open: boolean) => setRule(open ? status : null),
              popupWidthOf,
              onAction,
            };
            return token.kind === "exhaustion" ? (
              <ExhaustionToken key="exhaustion" level={token.level} slap={added === status} narrow={Boolean(popupWidthOf)} {...shared} />
            ) : (
              <ConditionToken
                key={`${token.condition}${token.automatic ? "-auto" : ""}`}
                condition={token.condition}
                automatic={token.automatic}
                slap={added === status && !token.automatic}
                {...shared}
              />
            );
          })}
          {onAction && (menu.length > 0 || onSpellForm) && (
            <Menu
              label="Add condition"
              className="ui-chip-add"
              widthOf={popupWidthOf}
              items={[
                ...menu.map((entry) => [entry.condition, entry.name, entry.note || undefined] as const),
                ...(onSpellForm ? [[SPELL_FORM, "Transformed by a spell"] as const] : []),
              ]}
              onPick={(condition) => {
                if (condition === SPELL_FORM) return onSpellForm?.();
                setAdded(condition);
                onAction(condition === EXHAUSTION ? { kind: "exhaustion", level: 1 } : { kind: "add", condition });
              }}
            />
          )}
        </Tokens>
      </FramedBox>
    </div>
  );
}

/** Gives the focus to "+ Add condition". */
const focusAdd = (box: HTMLElement | null) => box?.querySelector<HTMLElement>(".ui-chip-add")?.focus();

/** The color of the page marker of a token (sheet-colors.css). */
const markerColor = (status: StatusKey | "concentration" | "form") => `var(--condition-${status})`;

/** The props of a token whose name opens a popup. */
interface StatusTokenProps {
  /** The user added it now: it lands with a slap. */
  slap: boolean;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  popupWidthOf?: RefObject<HTMLElement | null> | null;
  onAction?: (action: ConditionAction) => void;
}

/** The token of a condition, whose name opens its rules. The automatic Unconscious of 0 hit points has a note, a dashed border and no X. */
function ConditionToken({
  condition,
  automatic,
  slap,
  open,
  onOpenChange,
  popupWidthOf,
  onAction,
}: { condition: ConditionKey; automatic: boolean } & StatusTokenProps) {
  const name = conditionName(condition);
  return (
    <Token
      label={name}
      marker={markerColor(condition)}
      groupName={automatic ? `${name}, 0 hit points` : name}
      look={automatic ? "dashed" : "plain"}
      note={automatic ? "0 hit points" : undefined}
      className={`ui-touch-underline-open ${isIncapacitating(condition) ? "[--marker-border:2px]" : ""} ${slap ? "ui-slap" : ""}`}
      popup={{
        open,
        onOpenChange,
        title: name,
        widthOf: popupWidthOf,
        children: (
          <ul className="grid list-disc gap-1 pl-5 font-sans text-[13.5px] leading-snug text-pretty">
            {conditionRules(condition).map((point) => (
              <li key={point}>{point}</li>
            ))}
          </ul>
        ),
      }}
      onRemove={!automatic && onAction ? () => onAction({ kind: "remove", condition }) : undefined}
    />
  );
}

/** The tap areas of the Exhaustion circles under 720px: 30px wide, or 25px in a window under 390px, with no more room beside them. */
const NARROW_CIRCLES =
  "[&>.ui-slot-circles]:mr-0 [&>.ui-slot-circles]:[--circle-tap:40px] [&_.ui-slot-circle]:w-[30px] max-[390px]:[&_.ui-slot-circle]:w-[25px] [&>.ui-token-open]:pr-1";

interface ExhaustionTokenProps extends StatusTokenProps {
  level: number;
  /** A sheet under 720px: each circle has a 40px tall tap area, 30px wide or less, so the row fits the panel (ORC-486). */
  narrow: boolean;
}

/**
 * The Exhaustion token: its name, six circles and an X. The circles show the
 * level, with the rule "one more, one less"; a screen reader reads
 * "Exhaustion, level 2 of 6". The X sets the level to 0. A mouse over the
 * token, or a click on its name, opens the effects of the six levels, with
 * the levels that apply in bold. It has no "Level n" label. The sixth
 * circle, death, is drawn in the danger red (ORC-486).
 */
function ExhaustionToken({ level, slap, narrow, open, onOpenChange, popupWidthOf, onAction }: ExhaustionTokenProps) {
  return (
    <Token
      label={EXHAUSTION_NAME}
      groupName={EXHAUSTION_NAME}
      marker={markerColor(EXHAUSTION)}
      className={`ui-touch-underline-open [&_.ui-slot-circle:last-child]:[--circle:var(--danger)] ${narrow && onAction ? NARROW_CIRCLES : ""} ${slap ? "ui-slap" : ""}`}
      popupOnHover
      popup={{
        open,
        onOpenChange,
        title: EXHAUSTION_NAME,
        widthOf: popupWidthOf,
        children: (
          <ol className="grid gap-0.5 font-sans text-[13px] leading-snug" aria-label="Effects of each level">
            {exhaustionEffects(level).map((effect) => (
              <li
                key={effect.level}
                data-applies={effect.applies ? "" : undefined}
                className={`grid grid-cols-[18px_1fr] ${effect.applies ? "font-semibold text-ink" : "text-ink-muted"}`}
              >
                <span>{effect.level}</span>
                <span>
                  {effect.text}
                  {effect.applies && <span className="sr-only"> (applies)</span>}
                </span>
              </li>
            ))}
          </ol>
        ),
      }}
      onRemove={onAction ? () => onAction({ kind: "exhaustion", level: 0 }) : undefined}
    >
      <SlotCircles
        label={EXHAUSTION_NAME}
        count={EXHAUSTION_LIMIT}
        marked={level}
        valueText={exhaustionValueText}
        onChange={onAction ? (next) => onAction({ kind: "exhaustion", level: next }) : undefined}
      />
    </Token>
  );
}

/** The token of the concentration mark, with its own color: "Concentrating on Bless", with the X "Stop concentrating on Bless". */
function ConcentrationToken({ spell, onAction }: { spell: string; onAction?: (action: ConditionAction) => void }) {
  const name = useMarkName(spell);
  const label = concentrationLabel(name);
  return (
    <Token
      label={label}
      groupName={label}
      marker={markerColor("concentration")}
      removeName={`Stop concentrating on ${name}`}
      onRemove={onAction ? () => onAction({ kind: "end-concentration", name }) : undefined}
    />
  );
}
