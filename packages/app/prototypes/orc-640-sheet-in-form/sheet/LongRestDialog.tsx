// PROTOTYPE (ORC-640), throwaway: a copy of src/components/LongRestDialog.tsx with the parts for a form.
// The Long rest dialog and the Dawn dialog (ORC-319,
// docs/design/sheet-interactivity.md "Long rest" and "Dawn"). The rules are
// in engine/rest.ts.
import { Checkbox } from "@orc-alchemy/ui";
import { useState } from "react";
import { DawnRows, RestChanges, RestDialog, type RestDialogProps, Section } from "../../../src/components/RestDialog.tsx";
import type { RestAction } from "../../../src/engine/rest.ts";
import {
  type DawnFields,
  dawnBack,
  dawnChangesNothing,
  dawnReserve,
  dawnRest,
  dawnStart,
  longRest,
  longRestChangesNothing,
  longRestPicks,
  longRestReserve,
  longRestRows,
} from "../../../src/engine/rest.ts";
import { useForm } from "../view.tsx";

/**
 * The Long rest dialog: "This rest will change", then the checkboxes "Ate
 * and drank" (with an exhaustion level above 0) and "Dawn came during the
 * rest" (with Dawn uses), each on at the start, then the Dawn list. When
 * "Dawn came during the rest" is off, the Dawn list stays in its place,
 * disabled. What the rest can change is read once, at the open, so the size
 * of the dialog stays the same. Mount it again for each open.
 */
export function LongRestDialog({ open, sheet, onCancel, onFinish, finalFocus }: RestDialogProps) {
  // The form at the open. A druid of level 16 or more in Wild Shape can stay in it, and so can a True Polymorph.
  const [view] = useState(useForm());
  const canStay = view !== null && (view.form.source === "true-polymorph" || (view.form.source === "wild-shape" && sheet.totalLevel >= 16));
  const [stay, setStay] = useState(false);
  const formRow = view && !stay ? [{ key: "form", label: view.name, change: "turn back" }] : [];
  const [rest] = useState(() => longRest(view ? view.own : sheet));
  const [ate, setAte] = useState(true);
  const [dawn, setDawn] = useState(true);
  const [fields, setFields] = useState<DawnFields>(() => dawnStart(rest.dawn));
  const action = { ate, dawn, back: dawnBack(fields) };
  return (
    <RestDialog kind="long" open={open} onCancel={onCancel} finalFocus={finalFocus} onFinish={() => onFinish({ kind: "long", ...action, stay } as RestAction)}>
      <RestChanges
        rows={[...formRow, ...longRestRows(rest, action)]}
        nothing={formRow.length === 0 && longRestChangesNothing(rest, action)}
        reserve={longRestReserve(rest)}
      />
      {canStay && <Checkbox label={`Stay in the form of the ${view.monster.name}`} checked={stay} onCheckedChange={setStay} />}
      {longRestPicks(rest) && (
        <div className="grid gap-1">
          {rest.exhaustion > 0 && <Checkbox label="Ate and drank" checked={ate} onCheckedChange={setAte} />}
          {rest.dawn.length > 0 && (
            <>
              <Checkbox label="Dawn came during the rest" checked={dawn} onCheckedChange={setDawn} />
              {/* A hint that belongs to the checkbox: what "dawn" changes (ORC-486). */}
              <p className="pl-[26px] font-sans text-[13.5px] leading-snug text-ink-muted">Uses that come back at dawn, such as {rest.dawn[0]?.name}.</p>
            </>
          )}
        </div>
      )}
      {rest.dawn.length > 0 && (
        <Section title="At dawn">
          <DawnRows uses={rest.dawn} fields={fields} onChange={setFields} disabled={!dawn} />
        </Section>
      )}
    </RestDialog>
  );
}

/**
 * The Dawn dialog: each resource, feature and item with Dawn uses, with a
 * number field for the uses that come back. Each field starts at what comes
 * back (RestUse.back): the spent count of a feature. Mount it again for each open.
 */
export function DawnDialog({ open, sheet, onCancel, onFinish, finalFocus }: RestDialogProps) {
  const [rest] = useState(() => dawnRest(sheet));
  const { uses } = rest;
  const [fields, setFields] = useState<DawnFields>(() => dawnStart(uses));
  const back = dawnBack(fields);
  return (
    <RestDialog kind="dawn" open={open} onCancel={onCancel} finalFocus={finalFocus} onFinish={() => onFinish({ kind: "dawn", back })}>
      <RestChanges nothing={dawnChangesNothing(rest, back)} reserve={dawnReserve(uses)}>
        <DawnRows uses={uses} fields={fields} onChange={setFields} />
      </RestChanges>
    </RestDialog>
  );
}
