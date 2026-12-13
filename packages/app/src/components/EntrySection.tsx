// The sections of the All tab of "Features & traits" (features-and-traits.md, "The All tab"), and each feature, in a use
// bubble when it has uses. A tab other than All draws its plain entries with Features too, with their type marks.
import { LetterMark, UseBubble } from "@orc-alchemy/ui";
import type { ReactNode } from "react";
import type { SheetFeatureType } from "../engine/feature-identity.ts";
import type { SheetFeature, SheetPlay } from "../engine/sheet.ts";
import { type FeatureSection, recoveryTag, usesDisplay } from "../engine/sheet-features.ts";
import { type CostForm, type Costs, optionCost } from "./ResourceEntries.tsx";

/** The heading of each section of "Features & traits". */
export const FEATURE_SECTION_TITLES: Record<FeatureSection, string> = {
  actions: "Actions",
  bonusActions: "Bonus Actions",
  reactions: "Reactions",
  traits: "Features, Traits, and Feats",
};

/** The heading of a section of "Features & traits": small caps on a rule. The section Resources uses it too. */
export function SectionHeading({ children }: { children: ReactNode }) {
  return <h3 className="border-b border-rule font-sans text-[10.5px] font-medium tracking-[0.08em] text-ink-muted uppercase">{children}</h3>;
}

/** Writes the spent uses of a feature (SheetPlay.onUses). */
type OnUses = SheetPlay["onUses"];

/**
 * One section of the All tab of "Features & traits": its heading, then its features. The
 * uses preview of the homebrew forms draws a feature with it too. With
 * `onUses`, the circles and pools of the use bubbles change the spent uses;
 * without it, they show the spent uses and take no clicks. With `onCost`, an
 * option of a resource (`resources`) and a slot cost (`slots`) have their cost button.
 */
export function EntrySection({ section, items, onUses, ...costs }: { section: FeatureSection; items: SheetFeature[]; onUses?: OnUses } & Costs) {
  return (
    <div className="grid gap-2.5">
      <SectionHeading>{FEATURE_SECTION_TITLES[section]}</SectionHeading>
      <Features items={items} onUses={onUses} {...costs} />
    </div>
  );
}

/**
 * The UseBubble props for these uses: circles, or a pool for more than 8,
 * with the spent count. Uses each turn have no circles and no count. With
 * `onUses`, the circles and the pool change the count of the feature `id`.
 */
export const bubbleUses = (id: string, uses: NonNullable<SheetFeature["uses"]>, onUses: OnUses | undefined) => {
  const display = usesDisplay(uses);
  const count = { spent: uses.spent, onSpentChange: onUses && ((spent: number) => onUses(id, spent)) };
  if (display.kind === "pool") return { pool: display.max, ...count };
  // A sheet feature's uses are 1 or more, so "plain" does not occur here; it would draw no circles.
  return display.kind === "circles" ? { uses: display.count, ...count } : {};
};

/**
 * Each feature's name on its own line above its text. A limited-use feature sits in a use bubble. An option of a
 * resource has its cost button at the right; with uses of its own, the button is under the tag of its bubble.
 * `marks`: each name has the type mark after it, as in a tab other than All. `form`: the form of the cost buttons.
 */
export function Features({
  items,
  onUses,
  marks = false,
  form = "all",
  ...costs
}: { items: SheetFeature[]; onUses?: OnUses; marks?: boolean; form?: CostForm } & Costs) {
  return (
    <div className="grid gap-2.5 text-[14.5px]">
      {items.map((item, i) => {
        const cost = optionCost(item, costs, form);
        const mark = marks ? typeMark(item.type) : undefined;
        return item.uses ? (
          <UseBubble
            key={`${i}-${item.name}`}
            title={item.name}
            mark={mark}
            tag={recoveryTag(item.uses)}
            action={cost ?? undefined}
            {...bubbleUses(item.id, item.uses, onUses)}
          >
            {item.category && <FeatCategory category={item.category} />}
            {item.text}
          </UseBubble>
        ) : (
          <WithCost key={`${i}-${item.name}`} cost={cost}>
            <p className="grid gap-px">
              <b className="font-semibold">
                {item.name}
                {mark && (
                  <>
                    {" "}
                    <span className="font-normal">{mark}</span>
                  </>
                )}
                {item.category && (
                  <>
                    {" "}
                    <FeatCategory category={item.category} />
                  </>
                )}
              </b>
              <span>{item.text}</span>
            </p>
          </WithCost>
        );
      })}
    </div>
  );
}

/** The letters and the word of each type mark (features-and-traits.md, "The type mark"). */
const TYPE_MARKS: Record<SheetFeatureType, [string, string] | null> = {
  action: ["A", "Action"],
  "bonus action": ["BA", "Bonus action"],
  reaction: ["R", "Reaction"],
  none: null,
};

/** The type mark of a feature: "A", "BA" or "R" in a small square, whose name is the word. A type of "none" has none. */
export function typeMark(type: SheetFeatureType) {
  const mark = TYPE_MARKS[type];
  return mark ? <LetterMark letter={mark[0]} label={mark[1]} /> : undefined;
}

/** A plain entry, and its cost button at the right when it has one. The button is at the top, by the name. */
function WithCost({ cost, children }: { cost: ReactNode; children: ReactNode }) {
  if (cost === null) return children;
  return (
    <div className="flex items-start justify-between gap-3">
      {children}
      <span className="shrink-0">{cost}</span>
    </div>
  );
}

/** The category of the feat that gives a feature (2024). */
function FeatCategory({ category }: { category: string }) {
  return <span className="font-sans text-xs font-normal text-ink-muted">{category}</span>;
}
