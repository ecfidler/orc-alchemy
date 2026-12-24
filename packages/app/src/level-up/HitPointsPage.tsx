// The page Hit points of the Level up popup (docs/design/level-up.md, "Hit points"): the hit points of the new level only.
import { Button, SegmentedToggle } from "@orc-alchemy/ui";
import { useId } from "react";
import { BoundedNumberField } from "../components/AbilityScores.tsx";
import { useMutation, usePendingMutation } from "../components/use-mutation.ts";
import type { ClassHitPointsMethod } from "../engine/classes.ts";
import { rollLevelUp, setLevelUpMethod, typeLevelUp } from "../engine/level-up.ts";
import { bonusStr } from "../engine/sheet-text.ts";
import type { LevelUpFrame } from "./frame.ts";

const METHODS = [
  ["average", "Average"],
  ["by-level", "Roll or type"],
] as const satisfies [ClassHitPointsMethod, string][];

export function HitPointsPage({ hitPoints }: { hitPoints: LevelUpFrame["hitPoints"] }) {
  const run = useMutation();
  const { pending, later } = usePendingMutation();
  const totalId = useId();
  const { die, value, stored, bonus, otherBonuses, from, to } = hitPoints;
  const method = stored === null ? null : stored === "average" ? "average" : "by-level";
  const average = method === "average";
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <SegmentedToggle
          aria-label="Hit points of this level"
          value={method}
          options={METHODS}
          onValueChange={(next) => run((e, entity, content) => setLevelUpMethod(e, entity, hitPoints, next, content))}
          className="max-[719px]:min-h-10"
        />
        <span className="flex items-center gap-2">
          <Button
            icon="dice"
            disabled={average}
            aria-busy={pending.size > 0 || undefined}
            onClick={() => later("roll", (e, entity, content) => rollLevelUp(e, entity, hitPoints, Math.random, content))}
            className="max-[719px]:min-h-10"
          >
            Roll a d{die}
          </Button>
          <BoundedNumberField
            label={`Hit points from the d${die}`}
            min={1}
            max={die}
            value={value}
            disabled={average}
            onCommit={(n) => run((e, entity, content) => typeLevelUp(e, entity, hitPoints, n, content))}
            className="h-10 w-16 text-center text-[20px]"
          />
        </span>
      </div>
      <dl className="grid max-w-[420px] grid-cols-[1fr_auto] gap-y-1 border-y border-rule-strong py-2.5 text-[16px] tabular-nums">
        <dt>From the d{die}</dt>
        <dd className="text-right">{value ?? "None"}</dd>
        <dt>{otherBonuses ? "Constitution and other bonuses" : "Constitution"}</dt>
        <dd className="text-right">{bonusStr(bonus)}</dd>
      </dl>
      <p role="group" aria-labelledby={totalId} className="flex flex-wrap items-baseline gap-x-3">
        <span id={totalId} className="font-sans text-[13px] tracking-[0.05em] text-ink-muted uppercase">
          Hit point maximum
        </span>
        <span className="text-[30px] leading-none font-semibold tabular-nums">
          <span className="text-ink-muted">{from}</span>
          <span aria-hidden="true" className="mx-2 text-ink-muted">
            →
          </span>
          <span className="sr-only"> to </span>
          {to}
        </span>
      </p>
    </div>
  );
}
