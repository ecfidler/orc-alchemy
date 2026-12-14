// The summary card of the builder (ORC-341, docs/design/character-builder.md "The summary card"): a narrow card at
// the right of the step with the same lines on each step, and the button that opens the full sheet. Each line has a
// fixed height, and a value is one line that is cut with "…", so a value that comes or goes moves nothing. The name
// and the class line have a fixed place of two lines (ORC-488).
import { Button } from "@orc-alchemy/ui";
import { useId } from "react";
import type { Sheet } from "../engine/sheet.ts";
import { bonusStr } from "../engine/sheet-text.ts";
import { useSplitClassName } from "./ClassCards.tsx";

/**
 * The lines of the card, as label and value. "" is a line with no value: it keeps its place and shows nothing.
 * `className` gives a class name without its pack (useSplitClassName), so the pack shows nowhere on the card (ORC-488).
 */
export function summaryLines(sheet: Sheet, className: (name: string, key: string) => string): [string, string][] {
  // A character with no class has no level and no hit points (spec, "A character with no class").
  const classed = sheet.classes.length > 0;
  const race = sheet.race === null ? "" : sheet.subrace ? `${sheet.race} (${sheet.subrace})` : sheet.race;
  return [
    ["Class", sheet.classes.map((c) => `${className(c.name, c.key)} ${c.level}`).join(", ")],
    ["Level", classed ? String(sheet.totalLevel) : ""],
    ["Background", sheet.background ?? ""],
    ["Race", race],
    ["Hit points", classed ? String(sheet.maxHitPoints) : ""],
    ["Armor Class", String(sheet.armorClass)],
    // With no race the engine gives a speed of 0, which is not a value.
    ["Speed", sheet.race === null || sheet.speeds.length === 0 ? "" : `${sheet.speeds[0].feet} ft.`],
  ];
}

/**
 * The summary card, a region named "Summary", and the button "Open the full sheet" below it, which calls `onOpenSheet`.
 * The card has no other control. A long name, and a long class line, take two lines and are cut with "…" after them;
 * the full text is the title.
 */
export function SummaryCard({ sheet, onOpenSheet }: { sheet: Sheet; onOpenSheet: () => void }) {
  const id = useId();
  const splitClass = useSplitClassName();
  // An empty name is no name.
  const name = sheet.name || null;
  return (
    <section aria-labelledby={`${id}-label`} className="grid grid-cols-[minmax(0,1fr)] gap-2">
      <p id={`${id}-label`} className="font-sans text-[10.5px] font-medium tracking-[0.08em] text-ink-muted uppercase">
        Summary
      </p>
      <div className="rounded-md border-[1.5px] border-rule-strong bg-paper-raised px-3.5 py-3 text-[15px]">
        <dl>
          <div className="border-b-[1.5px] border-rule-strong">
            <dt id={`${id}-name`} className="sr-only">
              Name
            </dt>
            <dd
              aria-labelledby={`${id}-name`}
              title={name ?? undefined}
              className={`line-clamp-2 h-[61px] text-[24px] leading-[30px] font-medium [overflow-wrap:anywhere] ${name ? "" : "text-ink-muted"}`}
            >
              {name ?? "Unnamed character"}
            </dd>
          </div>
          {summaryLines(sheet, (name, key) => splitClass(name, key).name).map(([label, value], i) => {
            // The class line has a place of two lines (ORC-488).
            const twoLines = label === "Class";
            return (
              <div key={label} className={`flex items-center justify-between gap-2.5 border-b border-rule ${twoLines ? "h-[46px]" : "h-7"}`}>
                <dt id={`${id}-${i}`} className="flex-none font-sans text-[11px] tracking-[0.06em] text-ink-muted uppercase">
                  {label}
                </dt>
                <dd
                  aria-labelledby={`${id}-${i}`}
                  title={value || undefined}
                  className={`min-w-0 text-right ${twoLines ? "line-clamp-2 leading-[20px]" : "truncate"}`}
                >
                  {value}
                </dd>
              </div>
            );
          })}
        </dl>
        <dl aria-label="Abilities" className="mt-2.5 grid grid-cols-3 gap-1.5">
          {sheet.abilities.map((a) => {
            const label = `${id}-${a.ability}`;
            return (
              <div key={a.ability} className="grid h-[62px] content-center border border-rule-strong text-center">
                <dt id={label} className="font-sans text-[10.5px] tracking-[0.08em] text-ink-muted">
                  {a.ability.toUpperCase()}
                </dt>
                <dd aria-labelledby={label} className="leading-tight">
                  <span className="block text-[19px] font-medium">{a.score}</span>{" "}
                  <span className="block font-sans text-[12px] text-ink-muted">{bonusStr(a.modifier)}</span>
                </dd>
              </div>
            );
          })}
        </dl>
      </div>
      <Button className="w-full" onClick={onOpenSheet}>
        Open the full sheet
      </Button>
    </section>
  );
}

/**
 * The parts of the summary line (SummaryLine, ORC-508) from the lines of the card (summaryLines), as label and the text
 * that shows: "Cleric 1", "HP 11", "AC 18", "25 ft.". A character with no class has "No class", and a part with no
 * value is left out.
 */
export function summaryLineParts(lines: Map<string, string>): [label: string, shown: string][] {
  const parts: [string, string][] = [
    ["Class", lines.get("Class") || "No class"],
    ["Hit points", lines.get("Hit points") ? `HP ${lines.get("Hit points")}` : ""],
    ["Armor Class", lines.get("Armor Class") ? `AC ${lines.get("Armor Class")}` : ""],
    ["Speed", lines.get("Speed") ?? ""],
  ];
  return parts.filter(([, shown]) => shown !== "");
}

/**
 * The summary line of a page narrower than 860px, where the summary card does not show (ORC-508): the class line and
 * the main numbers, "Cleric 1 · HP 11 · AC 18 · 25 ft.". It has a fixed height, and a long line is cut with "…", so a
 * change does not move the page. It sticks at the top of the window while the step scrolls, so the player sees a pick
 * change the numbers.
 */
export function SummaryLine({ sheet }: { sheet: Sheet }) {
  const splitClass = useSplitClassName();
  const parts = summaryLineParts(new Map(summaryLines(sheet, (name, key) => splitClass(name, key).name)));
  const text = parts.map(([, shown]) => shown).join(" · ");
  return (
    <section
      aria-label="Summary line"
      className="sticky top-0 z-10 -mx-4 flex h-9 items-center border-b border-rule bg-paper px-4 font-sans text-[13.5px] min-[860px]:hidden"
    >
      <dl title={text} className="flex min-w-0 items-center truncate">
        {parts.map(([label, shown], i) => (
          <div key={label} className="contents">
            {i > 0 && (
              <span aria-hidden="true" className="px-1.5 text-ink-muted">
                ·
              </span>
            )}
            <dt className="sr-only">{label}</dt>
            <dd className={`whitespace-nowrap ${i === 0 ? "truncate font-semibold" : ""}`}>{shown}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
