// PROTOTYPE (ORC-640), throwaway: a copy of src/components/VitalsPanel.tsx with the parts for a form.
// The vitals panel of the character sheet: armor class, initiative, speed, hit points, hit dice, death saves and conditions.

import { ShadedPanel } from "@orc-alchemy/ui";
import { useRef } from "react";
import { DeathSavesBox } from "../../../src/components/DeathSavesBox.tsx";
import { RowBox, type RowBoxMenu } from "../../../src/components/sheet-parts.tsx";
import { AC_MENU_TITLE, acBoxName, acMenu } from "../../../src/engine/ac-pick.ts";
import { DEAD_CAUSE, isDeadOfExhaustion, maxCaption } from "../../../src/engine/conditions.ts";
import type { Sheet } from "../../../src/engine/sheet.ts";
import type { SheetPlay } from "../../../src/engine/sheet-play.ts";
import { bonusStr } from "../../../src/engine/sheet-text.ts";
import { useMarkName } from "../../../src/state/character.ts";
import { Mark, OwnButton, OwnTip, useForm, YOUR_OWN } from "../view.tsx";
import { ConditionsBox } from "./ConditionsBox.tsx";
import { HitDiceBox } from "./HitDiceBox.tsx";
import { HitPointsBox } from "./HitPointsBox.tsx";

/** The vitals panel. `preview` and `play` are the props of CharacterSheet; `narrow` is a sheet under 720px. */
export function VitalsPanel({ sheet, preview, narrow, play }: { sheet: Sheet; preview: boolean; narrow: boolean; play: SheetPlay | undefined }) {
  const vitals = useRef<HTMLDivElement>(null);
  const view = useForm();
  const own = view?.own ?? sheet;
  const speedText = ({ speeds }: Sheet) => speeds.map((s) => `${s.label && s.label !== "unarmored" ? `${s.label} ` : ""}${s.feet} ft.`).join(", ");
  // One mark for the whole Speed box: the numbers after a condition count, so two speeds of 0 get none.
  const speedOwn = view && speedText(own) !== speedText(sheet) && !sheet.speeds.every((s) => s.feet === 0) ? speedText(own) : null;
  const diceText = own.hitDice.map((d) => `${d.left} / ${d.total} d${d.die}`).join(", ");
  // The name of the spell of the concentration mark, for the status text when the hit points go to 0 and it ends (ORC-486).
  const markName = useMarkName(sheet.concentration ?? "");
  return (
    // The wrapper gives the panel's width to a popup of the Hit points box on a narrow sheet.
    <div ref={vitals} className="grid">
      <ShadedPanel className="@container/vitals">
        <div className="flex justify-evenly gap-2">
          {/* With play, the box is a button that opens the menu "Show AC for" (ORC-325, ORC-486). A pick equips its pair (ORC-557). */}
          <OwnTip
            own={view && own.armorClass !== sheet.armorClass ? String(own.armorClass) : null}
            className="contents-tip grid @max-[719px]:max-w-28 @max-[719px]:flex-[1_1_0]"
          >
            <RowBox label="Armor Class" shield menu={armorClassMenu(sheet, play, view && own.armorClass !== sheet.armorClass ? own.armorClass : null)}>
              <Mark now={sheet.armorClass} own={own.armorClass}>
                {sheet.armorClass}
              </Mark>
            </RowBox>
          </OwnTip>
          <RowBox label="Initiative" besideShield>
            <OwnButton label={`Initiative ${bonusStr(sheet.initiative)}`} own={own.initiative === sheet.initiative ? null : bonusStr(own.initiative)}>
              <Mark now={sheet.initiative} own={own.initiative}>
                {bonusStr(sheet.initiative)}
              </Mark>
            </OwnButton>
          </RowBox>
          <RowBox label="Speed" besideShield>
            {/* Only the first speed's number is large. Its qualifier and the other speeds are small lines under it. When a
            condition changes the speed, a caption in red caps gives the cause in the place of the qualifier (ORC-322).
            On the sheet with play controls, the first speed keeps the line of the caption, so a cause moves nothing. A
            character with no race has no speed: "—" with the muted caption "No race", or the cause of a condition (ORC-485).
            A dead character has no speed: "—" with the caption "Dead" (ORC-486). */}
            {/* biome-ignore lint/complexity/noExcessiveCognitiveComplexity: throwaway prototype */}
            {sheet.speeds.map((speed, i) => {
              const noSpeed = i === 0 && ((sheet.race === null && speed.feet === 0) || sheet.speedCause === DEAD_CAUSE);
              const caption = i === 0 ? (sheet.speedCause ?? (noSpeed ? "No race" : speed.label)) : speed.label;
              return (
                <span key={i} className={i === 0 ? "block" : "block font-sans text-[11px] leading-snug text-ink-muted"}>
                  {i === 0 && speedOwn !== null ? (
                    <OwnButton label={`Speed ${speed.feet} ft.`} own={speedOwn}>
                      <Mark now={speed.feet} own={own.speeds[0]?.feet === speed.feet ? speed.feet - 1 : (own.speeds[0]?.feet ?? 0)}>
                        {speed.feet} ft.
                      </Mark>
                    </OwnButton>
                  ) : noSpeed ? (
                    "—"
                  ) : (
                    `${speed.feet} ft.`
                  )}
                  {(caption || (i === 0 && play)) && (
                    <>
                      {" "}
                      <span
                        data-speed-caption={i === 0 ? "" : undefined}
                        className={
                          i === 0
                            ? `block min-h-[1lh] font-sans text-[10.5px] leading-tight tracking-[0.08em] uppercase ${sheet.speedCause ? "font-semibold text-danger" : "font-medium text-ink-muted"}`
                            : undefined
                        }
                      >
                        {caption}
                      </span>
                    </>
                  )}
                </span>
              );
            })}
          </RowBox>
        </div>
        {/* The three boxes share a row only when the panel is wide enough for the death save circles. The Death saves box
        is never narrower than its content, so a row of circles does not wrap (ORC-315), also with the 40px tap areas of a
        narrow sheet (ORC-485). On a narrow sheet, under the Hit points box, it has the width of its content, and Hit dice
        the rest: an intrinsic flexible column would grow to the width of the Hit points box above it. A wider sheet keeps
        the 4:5 columns. */}
        <div
          className={
            preview
              ? "grid grid-cols-[minmax(0,2fr)_minmax(0,1fr)] gap-2"
              : `grid gap-2 ${narrow ? "grid-cols-[minmax(0,1fr)_auto]" : "grid-cols-[minmax(0,4fr)_minmax(0,5fr)]"} @min-[600px]/vitals:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(max-content,1.1fr)]`
          }
        >
          <HitPointsBox
            current={sheet.currentHitPoints ?? sheet.maxHitPoints}
            // A character with no class has no hit points: the box is empty (ORC-342).
            max={sheet.classes.length > 0 ? sheet.maxHitPoints : null}
            caption={maxCaption(sheet)}
            temp={sheet.tempHitPoints}
            temporary={!preview}
            onAction={play && ((action) => play.onHitPoints(action.kind === "remove-temp" || !sheet.concentration ? action : { ...action, markName }))}
            onRefusal={play?.onRefusal}
            popupWidthOf={narrow ? vitals : null}
            className={preview ? undefined : "col-span-2 @min-[600px]/vitals:col-span-1"}
          />
          <HitDiceBox
            own={view && diceText !== sheet.hitDice.map((d) => `${d.left} / ${d.total} d${d.die}`).join(", ") ? diceText : null}
            dice={sheet.hitDice}
            onAction={sheet.hitDice.length > 0 ? play?.onHitDice : undefined}
            onRefusal={play?.onRefusal}
            popupWidthOf={narrow ? vitals : null}
          />
          {!preview && (
            <DeathSavesBox
              saves={sheet.deathSaves}
              deadOfExhaustion={isDeadOfExhaustion(sheet)}
              onChange={play?.onDeathSaves}
              narrow={narrow}
              popupWidthOf={narrow ? vitals : null}
            />
          )}
        </div>
        <ConditionsBox sheet={sheet} onAction={play?.onConditions} popupWidthOf={narrow ? vitals : null} />
      </ShadedPanel>
    </div>
  );
}

/**
 * The menu of the Armor Class box: each row of the table "AC by armor" (ORC-325, ORC-557). None without play or with no
 * row: then the box is not a button. Until the handler is there (the Inventory data loads), the rows are disabled, so
 * the box does not change from a box to a button after the page shows (sheet-interactivity.md "No layout shift").
 */
function armorClassMenu(sheet: Sheet, play: SheetPlay | undefined, own: number | null): RowBoxMenu | undefined {
  if (!play || sheet.armorClassOptions.length === 0) return undefined;
  const onAcPick = play.onAcPick;
  const { entries, checked, pickOf } = acMenu(sheet.armorClassOptions);
  return {
    name: acBoxName(sheet.armorClass),
    title: own === null ? AC_MENU_TITLE : `${AC_MENU_TITLE} (${YOUR_OWN.toLowerCase().replace(":", "")} ${own})`,
    items: entries.map((entry) => [entry.value, entry.text, entry.note] as const),
    checked,
    disabledValues: onAcPick ? undefined : entries.map((entry) => entry.value),
    onPick: (value) => {
      const pick = pickOf(value);
      if (pick) onAcPick?.(pick);
    },
  };
}
