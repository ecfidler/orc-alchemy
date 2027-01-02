// The sections of the All tab of "Features & traits" (features-and-traits.md, "The All tab"), and each feature, in a use
// bubble when it has uses. A tab other than All draws its plain entries with Features too, with their type marks.
import { ClosingName, FactLine, LetterMark, UseBubble } from "@orc-alchemy/ui";
import type { ReactNode } from "react";
import type { SheetFeatureType } from "../engine/feature-identity.ts";
import type { SheetFeature } from "../engine/sheet.ts";
import { type FeatureSection, recoveryTag, usesDisplay } from "../engine/sheet-features.ts";
import type { SheetPlay } from "../engine/sheet-play.ts";
import { type Closer, openProps } from "../features/closing.ts";
import { SheetText } from "./LongText.tsx";
import { Merged } from "./Merged.tsx";
import { type CostForm, type Costs, optionCost } from "./ResourceEntries.tsx";

/** The heading of each section of "Features & traits". */
export const FEATURE_SECTION_TITLES: Record<FeatureSection, string> = {
  actions: "Actions",
  bonusActions: "Bonus Actions",
  reactions: "Reactions",
  traits: "Features, Traits, and Feats",
};

/**
 * The heading of a section of "Features & traits": small caps on a rule. The section Resources uses it too. `sticky`:
 * it stays at the top of the list that scrolls, on the fill of the box (`ui-sticky`), while its section moves below it
 * (ORC-473).
 */
export function SectionHeading({ children, sticky = false, plain = false }: { children: ReactNode; sticky?: boolean; plain?: boolean }) {
  // In a preview of a form, the title is not a heading of the page (ORC-489).
  const Title = plain ? "div" : "h3";
  return (
    <Title
      data-section-title=""
      className={`border-b border-rule font-sans text-[10.5px] font-medium tracking-[0.08em] text-ink-muted uppercase ${sticky ? "ui-sticky" : ""}`}
    >
      {children}
    </Title>
  );
}

/** Writes the spent uses of a feature (SheetPlay.onUses). */
type OnUses = SheetPlay["onUses"];

/**
 * One section of the All tab of "Features & traits": its heading, then its features. The
 * uses preview of the homebrew forms draws a feature with it too. With
 * `onUses`, the circles and pools of the use bubbles change the spent uses;
 * without it, they show the spent uses and take no clicks. With `onCost`, an
 * option of a resource (`resources`) and a slot cost (`slots`) have their cost button. With `closer`, each entry has
 * its chevron (ORC-473). `sticky`: the heading sticks at the top of the list that scrolls.
 */
export function EntrySection({
  section,
  items,
  onUses,
  closer,
  sticky,
  plainHeading,
  merged,
  ...costs
}: {
  section: FeatureSection;
  items: SheetFeature[];
  onUses?: OnUses;
  closer?: Closer;
  sticky?: boolean;
  plainHeading?: boolean;
  merged?: ReadonlySet<string>;
} & Costs) {
  return (
    <div className="grid gap-2.5">
      <SectionHeading sticky={sticky} plain={plainHeading}>
        {FEATURE_SECTION_TITLES[section]}
      </SectionHeading>
      <Features items={items} merged={merged} onUses={onUses} closer={closer} {...costs} />
    </div>
  );
}

/**
 * The UseBubble props for these uses: circles, or a pool for more than 8,
 * with the spent count. Uses each turn have no circles and no count. Unlimited
 * uses show the word "Unlimited" (ORC-476). With `onUses`, the circles and the
 * pool change the count of the feature `id`.
 */
export const bubbleUses = (id: string, uses: NonNullable<SheetFeature["uses"]>, onUses: OnUses | undefined) => {
  const display = usesDisplay(uses);
  if (display.kind === "unlimited") return { unlimited: true as const };
  const count = { spent: uses.spent, onSpentChange: onUses && ((spent: number) => onUses(id, spent)) };
  if (display.kind === "pool") return { pool: display.max, ...count };
  // A sheet feature's uses are 1 or more, so "plain" does not occur here; it would draw no circles.
  return display.kind === "circles" ? { uses: display.count, ...count } : {};
};

/**
 * Each feature's name on its own line above its text. A limited-use feature sits in a use bubble. An option of a
 * resource has its cost button at the right; with uses of its own, the button is under the tag of its bubble.
 * `marks`: each name has the type mark after it, as in a tab other than All. `form`: the form of the cost buttons.
 * `closer`: each name has its chevron, and a closed entry shows its name, its mark, its uses and its cost button
 * (ORC-473). `merged`: the identities of the merged items; an entry that such an item gives is muted, with its tag
 * (ORC-662).
 */
export function Features({ items, merged, ...props }: { items: SheetFeature[]; merged?: ReadonlySet<string> } & EntryProps) {
  return (
    <div className="grid gap-2.5 text-[14.5px]">
      {items.map((item, i) => (
        <Merged key={`${i}-${item.name}`} on={item.source.kind === "item" && (merged?.has(item.source.key) ?? false)}>
          {(tag) => <Entry item={item} tag={tag} {...props} />}
        </Merged>
      ))}
    </div>
  );
}

type EntryProps = { onUses?: OnUses; marks?: boolean; form?: CostForm; closer?: Closer } & Costs;

/** A feature. `tag`: a tag after its name and its type mark. */
function Entry({ item, tag, onUses, marks = false, form = "all", closer, ...costs }: { item: SheetFeature; tag?: ReactNode } & EntryProps) {
  const cost = optionCost(item, costs, form);
  const type = marks ? typeMark(item.type) : undefined;
  const mark =
    type && tag ? (
      <>
        {type} {tag}
      </>
    ) : (
      (type ?? tag)
    );
  const closing = openProps(closer, item.id);
  const open = closing.open ?? true;
  if (item.uses) {
    return (
      <UseBubble
        title={item.name}
        mark={mark}
        tag={recoveryTag(item.uses)}
        facts={item.facts}
        action={cost ?? undefined}
        {...bubbleUses(item.id, item.uses, onUses)}
        {...closing}
      >
        {item.category && <FeatCategory category={item.category} />}
        <SheetText name={item.name} text={item.text} />
      </UseBubble>
    );
  }
  return (
    <WithCost cost={cost}>
      <div className="grid min-w-0 gap-px" data-closes={closer ? "" : undefined}>
        <b className="font-semibold">
          {/* The mark is on the baseline of the name, and beside the first line of a name that wraps, as in a use bubble. */}
          <span className="inline-flex max-w-full items-baseline">
            <ClosingName name={item.name} {...closing}>
              {item.name}
            </ClosingName>
            {/* The 8px gap and the 10.5px text of the mark of a use bubble, so the marks line up; not a word space. */}
            {mark && <span className="ml-2 font-normal text-[10.5px]">{mark}</span>}
          </span>
          {item.category && (
            <>
              {" "}
              <FeatCategory category={item.category} />
            </>
          )}
        </b>
        {open && (
          <div className="ui-closes-text">
            <SheetText name={item.name} text={item.text} />
            {item.facts && <FactLine facts={item.facts} />}
          </div>
        )}
      </div>
    </WithCost>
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
