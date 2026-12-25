// The Short rest dialog (ORC-318, docs/design/sheet-interactivity.md
// "Short rest"): Spend hit dice, the slot recoveries and "This rest will
// change". The rules are in engine/rest.ts.
import { Button, Token, Tokens } from "@orc-alchemy/ui";
import { useLayoutEffect, useRef, useState } from "react";
import { dieName } from "../engine/hit-dice.ts";
import {
  canPickSlot,
  canSpendDie,
  diceLeft,
  healingOf,
  nothingChanges,
  type RecoveredSlots,
  type ShortRest,
  type SlotPicks,
  type SlotRecovery,
  type SpentDie,
  shortRest,
  shortRestPicks,
  shortRestRows,
  signed,
  slotLevelSum,
  slotsName,
  withoutOtherPicks,
} from "../engine/rest.ts";
import { HitDiceRow } from "./HitDiceBox.tsx";
import { NO_CHANGE, RestChanges, RestDialog, type RestDialogProps, ROW, Section, TotalLine } from "./RestDialog.tsx";

/**
 * The spent dice of one size, as tokens with only their result ("+6") and
 * an X that takes the die back. The line keeps a hidden token for each die
 * that the user can still spend, so a new token takes a place that is
 * there already, and the line never grows. With no die spent, it says "No
 * dice spent".
 */
function SpentDice({ die, results, room, onTakeBack }: { die: number; results: number[]; room: number; onTakeBack: (i: number) => void }) {
  const token = "[&>.ui-token-label]:min-w-[3ch] [&>.ui-token-label]:text-right tabular-nums";
  return (
    <div role="group" aria-label={`Spent ${dieName(die)}`} className="relative min-h-[30px]">
      {results.length === 0 && <span className={`absolute top-0.5 left-0 ${NO_CHANGE}`}>No dice spent</span>}
      <Tokens>
        {results.map((result, i) => (
          <Token
            key={i}
            label={signed(result)}
            removeName={`Take back the ${dieName(die)}, ${signed(result)}`}
            onRemove={() => onTakeBack(i)}
            className={token}
          />
        ))}
        {Array.from({ length: room }, (_, i) => (
          <Token key={`room-${i}`} label="+00" onRemove={() => {}} className={`invisible ${token}`} />
        ))}
      </Tokens>
    </div>
  );
}

/**
 * The section "Spend hit dice": a HitDiceRow without Regain for each die size, and its spent dice. The list "This rest
 * will change" shows the hit points after them. A roll that is not valid shows its note in the toast (ORC-486).
 */
function SpendHitDice({
  rest,
  dice,
  onChange,
  onRefusal,
  random,
}: {
  rest: ShortRest;
  dice: SpentDie[];
  onChange: (dice: SpentDie[]) => void;
  onRefusal: (text: string) => void;
  random?: () => number;
}) {
  const section = useRef<HTMLDivElement>(null);
  // The die size whose last token the user took back: its X went, so the focus goes to the X before it, or else to its Roll field.
  const [refocus, setRefocus] = useState<number | null>(null);
  useLayoutEffect(() => {
    if (refocus === null) return;
    setRefocus(null);
    const active = document.activeElement;
    if (active && active !== document.body) return;
    const block = section.current?.querySelector(`[data-die="${refocus}"]`);
    const xs = [...(block?.querySelectorAll<HTMLElement>(".ui-token:not(.invisible) > .ui-x-button") ?? [])];
    (xs.at(-1) ?? block?.querySelector<HTMLElement>("input:not([disabled])"))?.focus();
  }, [refocus]);
  const [start] = useState(() => diceLeft(rest, []));
  const left = diceLeft(rest, dice);
  return (
    <Section title="Spend hit dice">
      <div ref={section} className="grid gap-2.5">
        {left.map((hitDie, d) => {
          const mine = dice.flatMap((spent, i) => (spent.die === hitDie.die ? [i] : []));
          return (
            <div key={hitDie.die} data-die={hitDie.die} className="grid gap-1.5 border-b border-rule pb-2.5">
              <div className="max-w-[22rem]">
                <HitDiceRow
                  hitDie={hitDie}
                  disabled={!canSpendDie(rest, dice, hitDie.die)}
                  onSpend={(roll) => onChange([...dice, { die: hitDie.die, roll }])}
                  onRefusal={onRefusal}
                  random={random}
                />
              </div>
              <SpentDice
                die={hitDie.die}
                results={mine.flatMap((i) => dice[i] ?? []).map((spent) => healingOf(rest, spent))}
                room={Math.max(0, (start[d]?.left ?? 0) - mine.length)}
                onTakeBack={(n) => {
                  const i = mine[n];
                  onChange(dice.filter((_, j) => j !== i));
                  setRefocus(hitDie.die);
                }}
              />
            </div>
          );
        })}
      </div>
    </Section>
  );
}

/** The picks of a recovery that has none. */
const NO_SLOTS: SlotPicks = new Map();

interface SlotRecoveryPicksProps {
  recovery: SlotRecovery;
  /** The picks of each recovery. A slot that another one gives back is not here to pick. */
  recovered: RecoveredSlots;
  onChange: (picks: SlotPicks) => void;
}

/** The section of a slot recovery, with the name of its feature: a count of slots for each slot level that it can give back, and the slot levels picked. */
function SlotRecoveryPicks({ recovery, recovered, onChange }: SlotRecoveryPicksProps) {
  const picks = recovered.get(recovery.featureId) ?? NO_SLOTS;
  const change = (level: number, by: number) => {
    const next = new Map(picks);
    const n = (next.get(level) ?? 0) + by;
    if (n > 0) next.set(level, n);
    else next.delete(level);
    onChange(next);
  };
  return (
    <Section title={recovery.name}>
      <p className={NO_CHANGE}>
        Pick spent slots to get back, with {recovery.limit} slot {recovery.limit === 1 ? "level" : "levels"} or fewer in all. This spends {recovery.name}.
      </p>
      {recovery.slots.length === 0 ? (
        <p className="text-ink-muted italic">No slot that it can give back is spent.</p>
      ) : (
        <ul className="grid">
          {recovery.slots.map(({ level, spent }) => {
            const n = picks.get(level) ?? 0;
            const name = slotsName(level);
            return (
              <li key={level} role="group" aria-label={name} className={ROW}>
                <span>
                  {name} <span className={NO_CHANGE}>({spent} spent)</span>
                </span>
                <span className="flex items-center gap-1">
                  <Button size="small" icon="minus" aria-label={`One less ${oneSlotName(name)}`} disabled={n === 0} onClick={() => change(level, -1)} />
                  <output aria-label={`${name} to get back`} className="min-w-[2ch] text-center tabular-nums">
                    {n}
                  </output>
                  <Button
                    size="small"
                    icon="plus"
                    aria-label={`One more ${oneSlotName(name)}`}
                    disabled={!canPickSlot(withoutOtherPicks(recovery, recovered), picks, level)}
                    onClick={() => change(level, 1)}
                  />
                </span>
              </li>
            );
          })}
        </ul>
      )}
      <TotalLine label="Slot levels picked" current={slotLevelSum(picks)} max={recovery.limit} reserve={recovery.limit} />
    </Section>
  );
}

/** The name of the slots of a level as one slot: "1st-level slots" gives "1st-level slot". */
const oneSlotName = (name: string) => name.replace(/s$/, "");

export interface ShortRestDialogProps extends RestDialogProps {
  /** The random source of Roll for me. Math.random by default. */
  random?: () => number;
  /** Shows the note of a roll that is not valid in the toast (ORC-486). */
  onRefusal: (text: string) => void;
}

/**
 * The Short rest dialog: one page with "Spend hit dice", a section
 * for each slot recovery that the character can use, such as Arcane
 * Recovery, and "This rest will change". What the rest
 * can change is read once, at the open, so the set of rows and the size of
 * the dialog stay the same while the user spends dice and picks slots.
 * Nothing changes before Finish. Mount it again for each open, so that it
 * starts with no picks.
 */
export function ShortRestDialog({ open, sheet, onCancel, onFinish, finalFocus, random, onRefusal }: ShortRestDialogProps) {
  const [rest] = useState(() => shortRest(sheet));
  const [dice, setDice] = useState<SpentDie[]>([]);
  const [recovered, setRecovered] = useState<RecoveredSlots>(new Map());
  const rows = shortRestRows(rest, { dice, recovered });
  return (
    <RestDialog kind="short" open={open} onCancel={onCancel} finalFocus={finalFocus} onFinish={() => onFinish({ kind: "short", dice, recovered })}>
      <SpendHitDice rest={rest} dice={dice} onChange={setDice} onRefusal={onRefusal} random={random} />
      {rest.recoveries.map((recovery) => (
        <SlotRecoveryPicks
          key={recovery.featureId}
          recovery={recovery}
          recovered={recovered}
          onChange={(picks) => setRecovered(new Map(recovered).set(recovery.featureId, picks))}
        />
      ))}
      <RestChanges rows={rows} nothing={nothingChanges(rows)} reserve={shortRestPicks(rest)} />
    </RestDialog>
  );
}
