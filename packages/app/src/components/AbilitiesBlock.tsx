// The ability column of the character sheet: the ability boxes, inspiration, saves, skills and passive perception.
import { FramedBox, ShadedPanel, SmallBox, StatBox, Sticker } from "@orc-alchemy/ui";
import { type FocusEvent, type ReactNode, useState } from "react";
import type { Ability, Sheet, SheetAbility } from "../engine/sheet.ts";
import { abilityMark, type FormMark, formMark, saveText } from "../engine/sheet-form.ts";
import type { SheetPlay } from "../engine/sheet-play.ts";
import { ABILITY_NAMES, bonusStr } from "../engine/sheet-text.ts";
import { MarkedNumber, useMarkPopup, WithMark, withMarkPopup } from "./FormMark.tsx";
import { abbr, DisadvantageMark, Tag } from "./sheet-parts.tsx";

/** The ability highlight of the sheet: the ability whose skills show, and the toggle props of each ability box. */
export type AbilityHighlight = ReturnType<typeof useAbilityHighlight>;

/** The ability column. `play` and `highlight` make the ability boxes and the Inspiration box buttons. */
export function AbilitiesBlock({ sheet, play, highlight }: { sheet: Sheet; play: SheetPlay | undefined; highlight: AbilityHighlight }) {
  // A condition or exhaustion gives a mark on each save and skill it gives disadvantage on (ORC-500).
  const { disadvantage } = sheet;
  // The player turned inspiration on while this sheet is open, so its star lands with a slap.
  const [turnedOn, setTurnedOn] = useState(false);
  return (
    <>
      <div className="grid grid-cols-[92px_minmax(0,1fr)] gap-2.5 @max-[719px]:grid-cols-1">
        {/* In three columns, a box takes its 10 : 9 height from the sheet width (100cqw, less the 12px padding and the
            two 10px gaps), not from aspect-ratio: the ratio in the container made each layout of a narrow sheet cost
            about 40 ms (ORC-485). A box with taller content still grows. */}
        <ShadedPanel className="content-start gap-4 px-1.5 pt-2 pb-[18px] @max-[719px]:grid-cols-3 @max-[719px]:gap-x-2.5 @max-[719px]:gap-y-5 @max-[719px]:[&>.ui-stat-box]:aspect-auto @max-[719px]:[&>.ui-stat-box]:min-h-[calc((100cqw-32px)*0.3)]">
          {/* With play, each ability box is a button that highlights the save and the skills of its ability (ORC-324).
              It has no touch mark: the highlight is a view aid, and it changes nothing on the character (ORC-485). */}
          {sheet.abilities.map((a) => (
            <AbilityBox key={a.ability} row={a} sheet={sheet} toggle={play ? highlight.toggle(a.ability) : undefined} />
          ))}
        </ShadedPanel>
        {/* Under 720px, Inspiration and Proficiency Bonus share a row, and the saving throws go in two columns (ORC-485). */}
        <div className="grid min-w-0 content-start gap-2.5 @max-[719px]:grid-cols-2 @max-[719px]:[&>.ui-framed-box]:col-span-2">
          {/* With play, the box is a button that sets inspiration or removes it (ORC-324). The mark keeps the box's size. */}
          {play ? (
            <SmallBox
              label="Inspiration"
              value={sheet.inspiration && <InspirationMark slap={turnedOn} />}
              toggle={{
                pressed: sheet.inspiration,
                onPressedChange: (on) => {
                  setTurnedOn(on);
                  play.onInspiration(on);
                },
              }}
              className="touch-mark"
            />
          ) : (
            <SmallBox label="Inspiration" value={sheet.inspiration && <InspirationMark label="Has inspiration" />} />
          )}
          <SmallBox
            label="Proficiency Bonus"
            value={
              <MarkedNumber
                name="Proficiency Bonus"
                text={bonusStr(sheet.proficiencyBonus)}
                mark={formMark(sheet, ({ proficiencyBonus }) => bonusStr(proficiencyBonus))}
              />
            }
          />
          <FramedBox label="Saving Throws">
            {/* In two columns, the saves go down each column: STR, DEX, CON, then INT, WIS, CHA. */}
            <ul className="grid gap-0.5 @max-[719px]:grid-flow-col @max-[719px]:grid-cols-2 @max-[719px]:grid-rows-3 @max-[719px]:gap-x-3">
              {sheet.abilities.map((a) => (
                <Line
                  key={a.ability}
                  proficient={a.saveProficient}
                  highlight={highlight.shown === a.ability}
                  mark={<DisadvantageMark causes={disadvantage.saves[a.ability]} />}
                  name={`${ABILITY_NAMES[a.ability]} save`}
                  bonus={bonusStr(a.save)}
                  changed={formMark(sheet, saveText(a.ability))}
                >
                  {ABILITY_NAMES[a.ability]}
                </Line>
              ))}
            </ul>
          </FramedBox>
          <FramedBox label="Skills">
            <ul className="grid gap-0.5">
              {sheet.skills.map((skill) => (
                <Line
                  key={skill.key}
                  proficient={skill.proficient}
                  expertise={skill.expertise}
                  highlight={highlight.shown === skill.ability}
                  mark={<DisadvantageMark causes={disadvantage.checks} />}
                  name={skill.name}
                  bonus={bonusStr(skill.bonus)}
                  changed={formMark(sheet, ({ skills }) => bonusStr(skills.find(({ key }) => key === skill.key)?.bonus ?? 0))}
                >
                  {skill.name} <Tag>{abbr(skill.ability)}</Tag>
                </Line>
              ))}
            </ul>
          </FramedBox>
        </div>
      </div>
      <SmallBox
        label="Passive Perception"
        value={
          <MarkedNumber
            name="Passive Perception"
            text={String(sheet.passivePerception)}
            mark={formMark(sheet, ({ passivePerception }) => String(passivePerception))}
          />
        }
      />
    </>
  );
}

/** An ability box. In a form, the mark is on the modifier, or on the score when only the score is not the normal one. */
function AbilityBox({ row, sheet, toggle }: { row: SheetAbility; sheet: Sheet; toggle?: ReturnType<AbilityHighlight["toggle"]> }) {
  const { ability, modifier, score } = row;
  const { mark, onScore } = abilityMark(sheet, ability);
  const { trigger, tooltip } = useMarkPopup(mark);
  return (
    <>
      <StatBox
        label={abbr(ability)}
        value={
          <WithMark mark={onScore ? null : mark} large>
            {bonusStr(modifier)}
          </WithMark>
        }
        oval={<WithMark mark={onScore ? mark : null}>{score}</WithMark>}
        toggle={toggle && withMarkPopup(toggle, trigger)}
      />
      {tooltip}
    </>
  );
}

/** A proficiency mark: a 10px square, with space for the expertise ring around it. */
const MARK = "ml-[3px] size-2.5 border-[1.5px]";

/**
 * A save or skill line: a square proficiency mark, then the bonus and the name, muted when
 * not proficient, then the disadvantage mark. The space after the bonus has
 * the width of the form mark, also with no mark. Expertise is a ring around
 * the filled square, as on the paper sheet. The text column shrinks for the
 * mark, so the mark moves no other line.
 */
function Line({
  proficient,
  expertise = false,
  highlight = false,
  mark,
  name,
  bonus,
  changed,
  children,
}: {
  proficient: boolean;
  expertise?: boolean;
  /** The ability highlight: the highlighter behind the text (ORC-647). The text does not move. */
  highlight?: boolean;
  /** The disadvantage mark after the text, which is not muted (ORC-500). */
  mark?: ReactNode;
  /** The name of the bonus for the button of the form mark: "Stealth", "Dexterity save". */
  name: string;
  bonus: string;
  /** The form mark of the bonus. */
  changed: FormMark | null;
  children: ReactNode;
}) {
  return (
    <li data-highlight={highlight ? "" : undefined} className="grid grid-cols-[16px_minmax(0,max-content)_auto] items-baseline gap-1 text-[14.5px]">
      {expertise ? (
        <span role="img" aria-label="Expertise" className={`${MARK} border-ink bg-ink outline-[1.5px] outline-offset-[1.5px] outline-ink outline-solid`} />
      ) : proficient ? (
        <span role="img" aria-label="Proficient" className={`${MARK} border-ink bg-ink`} />
      ) : (
        <span aria-hidden className={`${MARK} border-ink-muted`} />
      )}
      {/* The highlighter is on an element around the text, because a truncated text cuts off what goes past it. */}
      <span className={highlight ? "ui-highlighter min-w-0" : "min-w-0"}>
        <span className={`block truncate tabular-nums ${proficient ? "" : "text-ink-muted"}`}>
          <MarkedNumber name={name} text={bonus} mark={changed} inLine />
          <span aria-hidden className="inline-block w-1.5" /> {children}
        </span>
      </span>
      {mark}
    </li>
  );
}

/**
 * The mark of the Inspiration box: the sticker of The Star, which goes over the edges of its part of the box. With
 * `label`, it is an image with that name; else it is hidden, as the pressed state of the box says it. With `slap`, it
 * lands with a slap: only when the player turns inspiration on, and not when the sheet opens.
 */
function InspirationMark({ label, slap = false }: { label?: string; slap?: boolean }) {
  return (
    <span role={label && "img"} aria-label={label} data-inspiration-mark="" className="relative block h-6">
      <Sticker icon="star-card" color="yellow" turn={-8} className={`absolute top-1/2 left-1/2 -m-6 ${slap ? "ui-slap" : ""}`} />
    </span>
  );
}

/**
 * The ability highlight (ORC-324, docs/design/sheet-interactivity.md "Ability highlight"). It is local state, not play
 * state: the app does not save it. A hover or the keyboard focus on an ability box shows its skills. A click keeps
 * them; a second click on the same box, or a click on another box, removes the kept one. A click that removes it also
 * hides the hover, so the change shows at once: the pointer stays on the box, so no new hover shows it again until the
 * pointer leaves. `shown` is the ability whose saving throw and skills have the highlight, or null (ORC-485).
 */
export function useAbilityHighlight() {
  const [kept, setKept] = useState<Ability | null>(null);
  const [pointed, setPointed] = useState<Ability | null>(null);
  const leave = (ability: Ability) => setPointed((current) => (current === ability ? null : current));
  return {
    shown: pointed ?? kept,
    toggle: (ability: Ability) => ({
      "aria-label": `${ABILITY_NAMES[ability]}: highlight the save and skills`,
      pressed: kept === ability,
      onPressedChange: (pressed: boolean) => {
        setKept(pressed ? ability : null);
        setPointed(pressed ? ability : null);
      },
      onMouseEnter: () => setPointed(ability),
      onMouseLeave: () => leave(ability),
      // Only a focus from the keyboard shows the highlight. A click also focuses the box, and that focus must not keep it.
      onFocus: (event: FocusEvent<HTMLElement>) => {
        if (event.currentTarget.matches(":focus-visible")) setPointed(ability);
      },
      onBlur: () => leave(ability),
    }),
  };
}
