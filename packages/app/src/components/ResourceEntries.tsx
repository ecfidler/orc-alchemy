// The resources in the box of "Features & traits" (features-and-traits.md, "The resource control" and "The All tab";
// ORC-469): the section Resources, with one bubble for each count, and the cost button of an option.
import { CostButton, UseBubble } from "@orc-alchemy/ui";
import type { SheetFeature, SheetPlay } from "../engine/sheet.ts";
import { UNLIMITED } from "../resources/amount.ts";
import { costStatus, hasUnitName, optionResource, type ResourceEntry, restTag, type SheetResources } from "../resources/sheet-resources.ts";
import { SectionHeading } from "./FeatureGroup.tsx";

/** The heading of the section Resources. */
export const RESOURCES_TITLE = "Resources";

/** The count of a resource bubble: "Unlimited", circles for 8 or fewer, or a pool with the name of its unit. */
const countProps = ({ resource, count, spent }: ResourceEntry, onUses: SheetPlay["onUses"] | undefined) => {
  if (count.amount === UNLIMITED) return { unlimited: true as const };
  const change = { spent, onSpentChange: onUses && ((next: number) => onUses(count.id, next)) };
  return count.amount > 8 ? { pool: count.amount, unit: resource.unit.many, ...change } : { uses: count.amount, ...change };
};

/** One resource count: its name, count, die, text, facts and rest rules, with no options. Its id is the id of the count. */
function ResourceBubble({ entry, onUses }: { entry: ResourceEntry; onUses?: SheetPlay["onUses"] }) {
  const { resource } = entry;
  return (
    <UseBubble
      title={resource.name}
      tag={restTag(resource.rest)}
      die={resource.die === undefined ? undefined : `d${resource.die}`}
      facts={resource.facts}
      {...countProps(entry, onUses)}
    >
      {resource.text}
    </UseBubble>
  );
}

/**
 * The section Resources: its heading, then one bubble for each count, in the order of resourceEntries. The caller
 * leaves it out for a character with no resource. With `onUses`, the count changes by hand.
 */
export function ResourceSection({ entries, onUses }: { entries: ResourceEntry[]; onUses?: SheetPlay["onUses"] }) {
  return (
    <div className="grid gap-2.5">
      <SectionHeading>{RESOURCES_TITLE}</SectionHeading>
      <div className="grid gap-2.5 text-[14.5px]">
        {entries.map((entry) => (
          <ResourceBubble key={entry.count.id} entry={entry} onUses={onUses} />
        ))}
      </div>
    </div>
  );
}

/**
 * The cost button of an option in the All tab: it names the resource and shows no count, "1 ki point" or
 * "1 Channel Divinity", and "Spend ki points…" for a cost that the player chooses. It is disabled when the count
 * left is below the cost. A click spends the cost from the count of the resource, once for a shared count; from an
 * Unlimited resource it changes no count. An option with no cost, a slot cost (ORC-470), an option whose resource
 * the character does not have, and a sheet with no play have no button.
 */
export function optionCost(feature: SheetFeature, resources: SheetResources | undefined, onCost: SheetPlay["onCost"] | undefined) {
  const cost = feature.cost;
  const resource = optionResource(feature, resources);
  if (!onCost || !resources || !resource || !cost || cost.kind === "slot") return null;
  const { count } = resource;
  const spent = resources.spent[count.id] ?? 0;
  const left = count.amount === UNLIMITED ? UNLIMITED : count.amount - spent;
  const unit = hasUnitName(resource.unit) ? resource.unit : { one: resource.name, many: resource.name };
  const spend = (amount: number) =>
    onCost(
      left === UNLIMITED
        ? { id: count.id, spent: null, status: costStatus(feature.name, amount, resource.unit, UNLIMITED) }
        : { id: count.id, spent: spent + amount, status: costStatus(feature.name, amount, resource.unit, left - amount) },
    );
  return (
    <CostButton
      name={feature.name}
      cost={cost.kind === "chosen" ? "choose" : cost.amount}
      left={left}
      unit={unit}
      label={cost.kind === "chosen" ? `Spend ${unit.many}…` : undefined}
      onSpend={spend}
    />
  );
}
