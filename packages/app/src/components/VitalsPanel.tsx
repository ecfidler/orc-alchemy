// The vitals panel of the character sheet: armor class, initiative, speed, hit points, hit dice, death saves and conditions.

import { ShadedPanel } from "@orc-alchemy/ui";
import { useRef } from "react";
import { acBoxName, acMenu, acMenuTitle } from "../engine/ac-pick.ts";
import { DEAD_CAUSE, isDeadOfExhaustion, maxCaption } from "../engine/conditions.ts";
import { hitPointsNow } from "../engine/hit-points.ts";
import type { Sheet, Speed } from "../engine/sheet.ts";
import { formMark, hitDiceText, speedsText } from "../engine/sheet-form.ts";
import type { SheetPlay } from "../engine/sheet-play.ts";
import { bonusStr } from "../engine/sheet-text.ts";
import { useMarkName } from "../state/character.ts";
import { ConditionsBox } from "./ConditionsBox.tsx";
import { DeathSavesBox } from "./DeathSavesBox.tsx";
import { MarkedNumber, useMarkPopup, WithMark } from "./FormMark.tsx";
import { HitDiceBox } from "./HitDiceBox.tsx";
import { HitPointsBox } from "./HitPointsBox.tsx";
import { RowBox, type RowBoxMenu } from "./sheet-parts.tsx";

interface VitalsPanelProps {
  sheet: Sheet;
  preview: boolean;
  narrow: boolean;
  play: SheetPlay | undefined;
  /** Opens the tab of the form, after a click on the name of its token. */
  onOpenForm?: () => void;
}

/** The vitals panel. `preview` and `play` are the props of CharacterSheet; `narrow` is a sheet under 720px. */
export function VitalsPanel({ sheet, preview, narrow, play, onOpenForm }: VitalsPanelProps) {
  const vitals = useRef<HTMLDivElement>(null);
  // The name of the spell of the concentration mark, for the status text when the hit points go to 0 and it ends (ORC-486).
  const markName = useMarkName(sheet.concentration ?? "");
  const acMark = formMark(sheet, ({ armorClass }) => String(armorClass));
  const acPopup = useMarkPopup(acMark);
  const menu = armorClassMenu(sheet, play, acMark?.normal);
  return (
    // The wrapper gives the panel's width to a popup of the Hit points box on a narrow sheet.
    <div ref={vitals} className="grid">
      <ShadedPanel className="@container/vitals">
        <div className="flex justify-evenly gap-2">
          {/* With play, the box is a button that opens the menu "Show AC for" (ORC-325, ORC-486). A pick equips its pair (ORC-557). */}
          <RowBox label="Armor Class" shield menu={menu && { ...menu, tooltipTrigger: acPopup.trigger }}>
            <WithMark mark={acMark} large>
              {sheet.armorClass}
            </WithMark>
          </RowBox>
          {acPopup.tooltip}
          <RowBox label="Initiative" besideShield>
            <MarkedNumber name="Initiative" text={bonusStr(sheet.initiative)} mark={formMark(sheet, ({ initiative }) => bonusStr(initiative))} large />
          </RowBox>
          <RowBox label="Speed" besideShield>
            <Speeds sheet={sheet} keepsCaption={play !== undefined} />
          </RowBox>
        </div>
        {/* The three boxes share a row only when the panel is wide enough for the death save circles. The Death saves box
        is never narrower than its content, so a row of circles does not wrap (ORC-315), also with the 40px tap areas of a
        narrow sheet (ORC-485). On a narrow sheet, under the Hit points box, it has the width of its content, and Hit dice
        the rest: an intrinsic flexible column would grow to the width of the Hit points box above it. On a phone under 352px
        the rest is too narrow for "20 / 20", so each box has its own row (ORC-669). A wider sheet keeps the 4:5 columns. */}
        <div
          className={
            preview
              ? "grid grid-cols-[minmax(0,2fr)_minmax(0,1fr)] gap-2"
              : `grid gap-2 ${narrow ? "grid-cols-[minmax(0,1fr)_auto] @max-[300px]/vitals:grid-cols-1" : "grid-cols-[minmax(0,4fr)_minmax(0,5fr)]"} @min-[600px]/vitals:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(max-content,1.1fr)]`
          }
        >
          <HitPointsBox
            current={hitPointsNow(sheet)}
            // A character with no class has no hit points: the box is empty (ORC-342).
            max={sheet.classes.length > 0 ? sheet.maxHitPoints : null}
            caption={maxCaption(sheet)}
            temp={sheet.tempHitPoints}
            temporary={!preview}
            normal={sheet.form && { current: hitPointsNow(sheet.form.normal), max: sheet.form.normal.maxHitPoints }}
            onAction={play && ((action) => play.onHitPoints(action.kind === "remove-temp" || !sheet.concentration ? action : { ...action, markName }))}
            onRefusal={play?.onRefusal}
            popupWidthOf={narrow ? vitals : null}
            className={preview ? undefined : "col-span-full @min-[600px]/vitals:col-span-1"}
          />
          <HitDiceBox
            dice={sheet.hitDice}
            mark={formMark(sheet, hitDiceText)}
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
        <ConditionsBox
          sheet={sheet}
          onAction={play?.onConditions}
          onTurnBack={play?.onTurnBack}
          onSpellForm={play?.onSpellForm}
          onOpenForm={play && onOpenForm}
          popupWidthOf={narrow ? vitals : null}
        />
      </ShadedPanel>
    </div>
  );
}

/**
 * The speeds. Only the first speed's number is large. Its qualifier and the other speeds are small lines under it. When a
 * condition changes the speed, a caption in red caps gives the cause in the place of the qualifier (ORC-322). On the
 * sheet with play controls, the first speed keeps the line of the caption, so a cause moves nothing. A character with no
 * race has no speed: "—" with the muted caption "No race", or the cause of a condition (ORC-485). A dead character has no
 * speed: "—" with the caption "Dead" (ORC-486). In a form, the box has one form mark for all its speeds, on the first one,
 * and a speed of the stat block that has no numbers shows as its text, in the size of the small lines (ORC-659).
 */
function Speeds({ sheet, keepsCaption }: { sheet: Sheet; keepsCaption: boolean }) {
  const [first, ...others] = sheet.speeds;
  return (
    <>
      {first && <FirstSpeed sheet={sheet} speed={first} keepsCaption={keepsCaption} />}
      {others.map(({ feet, label }, i) => (
        <span key={i} className="block font-sans text-[11px] leading-snug text-ink-muted">
          {feet} ft. {label}
        </span>
      ))}
    </>
  );
}

function FirstSpeed({ sheet, speed, keepsCaption }: { sheet: Sheet; speed: Speed; keepsCaption: boolean }) {
  const { race, form, speedCause } = sheet;
  const hasNoRace = race === null && !form && speed.feet === 0;
  const noSpeed = hasNoRace || speedCause === DEAD_CAUSE;
  const caption = speedCause ?? (noSpeed ? "No race" : speed.label);
  const text = noSpeed ? null : form?.speedText;
  return (
    <span className="block">
      <span className={text ? "block max-w-32 font-sans text-[11px] leading-snug" : undefined}>
        <MarkedNumber name="Speed" text={noSpeed ? "—" : (text ?? `${speed.feet} ft.`)} mark={formMark(sheet, speedsText)} large />
      </span>
      {(caption || keepsCaption) && (
        <>
          {" "}
          <span
            data-speed-caption=""
            className={`block min-h-[1lh] font-sans text-[10.5px] leading-tight tracking-[0.08em] uppercase ${speedCause ? "font-semibold text-danger" : "font-medium text-ink-muted"}`}
          >
            {caption}
          </span>
        </>
      )}
    </span>
  );
}

/**
 * The menu of the Armor Class box: each row of the table "AC by armor" (ORC-325, ORC-557). None without play or with no
 * row: then the box is not a button. Until the handler is there (the Inventory data loads), the rows are disabled, so
 * the box does not change from a box to a button after the page shows (sheet-interactivity.md "No layout shift").
 */
function armorClassMenu(sheet: Sheet, play: SheetPlay | undefined, normal: string | undefined): RowBoxMenu | undefined {
  if (!play || sheet.armorClassOptions.length === 0) return undefined;
  const onAcPick = play.onAcPick;
  const { entries, checked, pickOf } = acMenu(sheet.armorClassOptions);
  return {
    name: acBoxName(sheet.armorClass),
    title: acMenuTitle(normal),
    items: entries.map((entry) => [entry.value, entry.text, entry.note] as const),
    checked,
    disabledValues: onAcPick ? undefined : entries.map((entry) => entry.value),
    onPick: (value) => {
      const pick = pickOf(value);
      if (pick) onAcPick?.(pick);
    },
  };
}
