// PROTOTYPE (ORC-640), throwaway: a copy of src/components/AbilitiesBlock.tsx with the parts for a form.
// The ability column of the character sheet: the ability boxes, inspiration, saves, skills and passive perception.
import { type BoxToggleProps, FramedBox, PixelIcon, ShadedPanel, SmallBox, StatBox } from "@orc-alchemy/ui";
import { type ReactNode, useState } from "react";
import { abbr, DisadvantageMark, Tag } from "../../../src/components/sheet-parts.tsx";
import type { Ability, Sheet } from "../../../src/engine/sheet.ts";
import type { SheetPlay } from "../../../src/engine/sheet-play.ts";
import { ABILITY_NAMES, bonusStr } from "../../../src/engine/sheet-text.ts";
import { Mark, OwnButton, OwnTip, useForm } from "../view.tsx";

/** The ability highlight of the sheet: the ability whose skills show, and the toggle props of each ability box. */
export type AbilityHighlight = ReturnType<typeof useAbilityHighlight>;

/** The ability column. `play` and `highlight` make the ability boxes and the Inspiration box buttons. */
export function AbilitiesBlock({ sheet, play, highlight }: { sheet: Sheet; play: SheetPlay | undefined; highlight: AbilityHighlight }) {
  // A condition or exhaustion gives a mark on each save and skill it gives disadvantage on (ORC-500).
  const { disadvantage } = sheet;
  const own = useForm()?.own ?? sheet;
  const ownAbility = (ability: Ability) => own.abilities.find((a) => a.ability === ability)!;
  return (
    <>
      <div className="grid grid-cols-[92px_minmax(0,1fr)] gap-2.5 @max-[719px]:grid-cols-1">
        {/* In three columns, a box takes its 10 : 9 height from the sheet width (100cqw, less the 12px padding and the
            two 10px gaps), not from aspect-ratio: the ratio in the container made each layout of a narrow sheet cost
            about 40 ms (ORC-485). A box with taller content still grows. */}
        <ShadedPanel className="content-start gap-4 px-1.5 pt-2 pb-[18px] @max-[719px]:grid-cols-3 @max-[719px]:gap-x-2.5 @max-[719px]:gap-y-5 @max-[719px]:[&_.ui-stat-box]:aspect-auto @max-[719px]:[&_.ui-stat-box]:min-h-[calc((100cqw-32px)*0.3)]">
          {/* With play, each ability box is a button that highlights the save and the skills of its ability (ORC-324).
              It has no touch mark: the highlight is a view aid, and it changes nothing on the character (ORC-485). */}
          {sheet.abilities.map((a) => {
            const mine = ownAbility(a.ability);
            const differs = mine.score !== a.score;
            return (
              <OwnTip key={a.ability} own={differs ? `${bonusStr(mine.modifier)} (${mine.score})` : null} className="grid">
                <StatBox
                  label={abbr(a.ability)}
                  value={
                    <Mark now={a.modifier} own={mine.modifier}>
                      {bonusStr(a.modifier)}
                    </Mark>
                  }
                  // One mark for the box: on the score only when the modifier is the same.
                  oval={
                    mine.modifier === a.modifier && differs ? (
                      <Mark now={a.score} own={mine.score}>
                        {a.score}
                      </Mark>
                    ) : (
                      a.score
                    )
                  }
                  toggle={play ? highlight.toggle(a.ability) : undefined}
                />
              </OwnTip>
            );
          })}
        </ShadedPanel>
        {/* Under 720px, Inspiration and Proficiency Bonus share a row, and the saving throws go in two columns (ORC-485). */}
        <div className="grid min-w-0 content-start gap-2.5 @max-[719px]:grid-cols-2 @max-[719px]:[&>.ui-framed-box]:col-span-2">
          {/* With play, the box is a button that sets inspiration or removes it (ORC-324). The mark keeps the box's size. */}
          {play ? (
            <SmallBox
              label="Inspiration"
              value={sheet.inspiration && <InspirationMark />}
              toggle={{ pressed: sheet.inspiration, onPressedChange: (on) => play.onInspiration(on) }}
              className="touch-mark"
            />
          ) : (
            <SmallBox label="Inspiration" value={sheet.inspiration && <InspirationMark label="Has inspiration" />} />
          )}
          <SmallBox
            label="Proficiency Bonus"
            value={
              <OwnButton label="Proficiency bonus" own={own.proficiencyBonus === sheet.proficiencyBonus ? null : bonusStr(own.proficiencyBonus)}>
                <Mark now={sheet.proficiencyBonus} own={own.proficiencyBonus}>
                  {bonusStr(sheet.proficiencyBonus)}
                </Mark>
              </OwnButton>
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
                >
                  <OwnButton
                    label={`${ABILITY_NAMES[a.ability]} ${bonusStr(a.save)}`}
                    own={ownAbility(a.ability).save === a.save ? null : bonusStr(ownAbility(a.ability).save)}
                  >
                    <Mark now={a.save} own={ownAbility(a.ability).save}>
                      {bonusStr(a.save)}
                    </Mark>
                    <span className="own-slot"> </span>
                    {ABILITY_NAMES[a.ability]}
                  </OwnButton>
                </Line>
              ))}
            </ul>
          </FramedBox>
          <FramedBox label="Skills">
            <ul className="grid gap-0.5">
              {sheet.skills.map((skill, i) => (
                <Line
                  key={skill.key}
                  proficient={skill.proficient}
                  expertise={skill.expertise}
                  highlight={highlight.shown === skill.ability}
                  mark={<DisadvantageMark causes={disadvantage.checks} />}
                >
                  <OwnButton
                    label={`${skill.name} ${bonusStr(skill.bonus)}`}
                    own={own.skills[i]!.bonus === skill.bonus ? null : bonusStr(own.skills[i]!.bonus)}
                  >
                    <Mark now={skill.bonus} own={own.skills[i]!.bonus}>
                      {bonusStr(skill.bonus)}
                    </Mark>
                    <span className="own-slot"> </span>
                    {skill.name} <Tag>{abbr(skill.ability)}</Tag>
                  </OwnButton>
                </Line>
              ))}
            </ul>
          </FramedBox>
        </div>
      </div>
      <SmallBox
        label="Passive Perception"
        value={
          <OwnButton label="Passive perception" own={own.passivePerception === sheet.passivePerception ? null : String(own.passivePerception)}>
            <Mark now={sheet.passivePerception} own={own.passivePerception}>
              {sheet.passivePerception}
            </Mark>
          </OwnButton>
        }
      />
    </>
  );
}

/** A proficiency mark: a 10px square, with space for the expertise ring around it. */
const MARK = "ml-[3px] size-2.5 border-[1.5px]";

/**
 * A save or skill line: a square proficiency mark, then the text, muted when
 * not proficient, then the disadvantage mark. Expertise is a ring around the
 * filled square, as on the paper sheet. The text column shrinks for the
 * mark, so the mark moves no other line.
 */
function Line({
  proficient,
  expertise = false,
  highlight = false,
  mark,
  children,
}: {
  proficient: boolean;
  expertise?: boolean;
  /** The ability highlight: the note color behind the line (ORC-324). It changes only colors, so no text moves. */
  highlight?: boolean;
  /** The disadvantage mark after the text, which is not muted (ORC-500). */
  mark?: ReactNode;
  children: ReactNode;
}) {
  return (
    <li
      data-highlight={highlight ? "" : undefined}
      className={`grid grid-cols-[16px_minmax(0,max-content)_auto] items-baseline gap-1 text-[14.5px] ${highlight ? "skill-highlight" : ""}`}
    >
      {expertise ? (
        <span role="img" aria-label="Expertise" className={`${MARK} border-ink bg-ink outline-[1.5px] outline-offset-[1.5px] outline-ink outline-solid`} />
      ) : proficient ? (
        <span role="img" aria-label="Proficient" className={`${MARK} border-ink bg-ink`} />
      ) : (
        <span aria-hidden className={`${MARK} border-ink-muted`} />
      )}
      <span className={`truncate tabular-nums ${proficient ? "" : "text-ink-muted"}`}>{children}</span>
      {mark}
    </li>
  );
}

/**
 * The mark of the Inspiration box: the check icon, until inspiration has an icon of its own. With `label`, it is an
 * image with that name; else it is hidden, as the pressed state of the box says it.
 */
function InspirationMark({ label }: { label?: string }) {
  const icon = <PixelIcon name="check" />;
  return label ? (
    <span role="img" aria-label={label} data-inspiration-mark="">
      {icon}
    </span>
  ) : (
    <span data-inspiration-mark="">{icon}</span>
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
    toggle: (ability: Ability): BoxToggleProps => ({
      "aria-label": `${ABILITY_NAMES[ability]}: highlight the save and skills`,
      pressed: kept === ability,
      onPressedChange: (pressed: boolean) => {
        setKept(pressed ? ability : null);
        setPointed(pressed ? ability : null);
      },
      onMouseEnter: () => setPointed(ability),
      onMouseLeave: () => leave(ability),
      // Only a focus from the keyboard shows the highlight. A click also focuses the box, and that focus must not keep it.
      onFocus: (event) => {
        if (event.currentTarget.matches(":focus-visible")) setPointed(ability);
      },
      onBlur: () => leave(ability),
    }),
  };
}
