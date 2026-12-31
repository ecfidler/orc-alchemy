// The resources in the box of "Features & traits" (features-and-traits.md, "The resource control" and "The All tab";
// ORC-469): the section Resources, with one bubble for each count, and the cost button of an option, also of a slot
// cost (ORC-470).
import { Button, type ClosesProps, CostButton, CostMenu, MAX_CIRCLES, UseBubble } from "@orc-alchemy/ui";
import { slotCostEntries } from "../engine/cast.ts";
import type { SheetFeature, Spellcasting } from "../engine/sheet.ts";
import type { SheetPlay } from "../engine/sheet-play.ts";
import { type Closer, openProps } from "../features/closing.ts";
import { WILD_SHAPE_ID } from "../forms/circle.ts";
import { UNLIMITED } from "../resources/amount.ts";
import { costStatus, hasUnitName, optionResource, type ResourceEntry, restTag, type SheetResources } from "../resources/sheet-resources.ts";
import { SectionHeading } from "./EntrySection.tsx";
import { SheetText } from "./LongText.tsx";

/** The heading of the section Resources. */
export const RESOURCES_TITLE = "Resources";

/** The count of a resource bubble: "Unlimited", circles for 8 or fewer, or a pool with the name of its unit. */
const countProps = ({ resource, count, spent }: ResourceEntry, onUses: SheetPlay["onUses"] | undefined) => {
  if (count.amount === UNLIMITED) return { unlimited: true as const };
  const change = { spent, onSpentChange: onUses && ((next: number) => onUses(count.id, next)) };
  return count.amount > MAX_CIRCLES ? { pool: count.amount, unit: resource.unit.many, ...change } : { uses: count.amount, ...change };
};

/** What the bubble of a resource changes. Without a handler, as in the builder preview, it has no such control. */
export type ResourceControls = Partial<Pick<SheetPlay, "onUses" | "onTransform">>;

/**
 * The UseBubble props of one resource count: its name, count, die, text, facts and rest rules. The count changes by
 * the id of the count, so the class tabs of a shared count change the same count. A resource group of a class tab
 * (ResourceGroup) takes them too. `closing` has the chevron of the bubble. Wild Shape has the button "Transform…"
 * (wild-shape.md "The Transform button of Wild Shape"), which a closed bubble hides.
 */
export const resourceBubbleProps = (entry: ResourceEntry, { onUses, onTransform }: ResourceControls, closing: ClosesProps = {}) => {
  const { resource } = entry;
  const transforms = onTransform && resource.id === WILD_SHAPE_ID && closing.open !== false;
  return {
    title: resource.name,
    tag: restTag(resource.rest),
    die: resource.die === undefined ? undefined : `d${resource.die}`,
    facts: resource.facts,
    children: resource.text === "" ? undefined : <SheetText name={resource.name} text={resource.text} />,
    // A closed resource hides its rest tag; a closed entry keeps it (features-and-traits.md, "Closed entries").
    closedHidesTag: true,
    action: transforms ? (
      <Button className="ui-cost-button ui-tap-area" aria-haspopup="dialog" onClick={() => onTransform()}>
        Transform…
      </Button>
    ) : undefined,
    ...countProps(entry, onUses),
    ...closing,
  };
};

/**
 * The section Resources: its heading, then one bubble for each count, in the order of resourceEntries. The caller
 * leaves it out for a character with no resource. With `controls.onUses`, the count changes by hand. With `closer`, each bubble
 * has its chevron, by the id of its count (ORC-473). `sticky`: the heading sticks at the top of the list that scrolls.
 */
export function ResourceSection({
  entries,
  controls,
  closer,
  sticky,
}: {
  entries: ResourceEntry[];
  controls: ResourceControls;
  closer?: Closer;
  sticky?: boolean;
}) {
  return (
    <div className="grid gap-2.5">
      <SectionHeading sticky={sticky}>{RESOURCES_TITLE}</SectionHeading>
      <div className="grid gap-2.5 text-[14.5px]">
        {entries.map((entry) => (
          <UseBubble key={entry.count.id} {...resourceBubbleProps(entry, controls, openProps(closer, entry.count.id))} />
        ))}
      </div>
    </div>
  );
}

/**
 * What the cost buttons need: the resources of the sheet, the spell slots of the sheet for a slot cost, the write of a
 * cost, and the popup that picks a form for a feature that gives forms. Without `onCost`, as in the builder preview, an option has no cost button.
 */
export type Costs = { resources?: SheetResources; slots?: Pick<Spellcasting, "slots" | "pact"> | null; onCost?: SheetPlay["onCost"] } & Pick<
  ResourceControls,
  "onTransform"
>;

/**
 * The form of a cost button (features-and-traits.md, "A cost button" and "The All tab"). "all": in the All tab the
 * button names the resource. "tab": in a class tab, below the resource, it shows the cost and the unit only.
 */
export type CostForm = "all" | "tab";

/** The units of a resource with no unit name, in a class tab. */
const USE = { one: "use", many: "uses" };

/**
 * The cost button of an option. In the All tab (`form` "all") it names the resource and shows no count, "1 ki point"
 * or "1 Channel Divinity", and "Spend ki points…" for a cost that the player chooses. In a class tab ("tab") it shows
 * "1 ki point" or "1 use", and also "Spend ki points…" for a chosen cost (ORC-573). It is disabled when the count left is below the cost. A
 * click spends the cost from the count of the resource, once for a shared count; from an Unlimited resource it
 * changes no count. A slot cost has the button "Spend a slot" (SlotCost). An option with no cost, an option whose
 * resource the character does not have, and a sheet with no play have no button. A feature that gives forms of Wild
 * Shape spends nothing: its button opens the popup that picks a form (wild-shape.md, "The cost buttons of a circle").
 */
export function optionCost(feature: SheetFeature, { resources, slots, onCost, onTransform }: Costs, form: CostForm = "all") {
  const cost = feature.cost;
  if (!onCost || !cost) return null;
  if (cost.kind === "slot") return <SlotCost name={feature.name} slots={slots ?? null} onCost={onCost} />;
  const resource = optionResource(feature, resources);
  if (!resources || !resource) return null;
  const { count } = resource;
  const spent = resources.spent[count.id] ?? 0;
  const left = count.amount === UNLIMITED ? UNLIMITED : count.amount - spent;
  const named = hasUnitName(resource.unit);
  const unit = named ? resource.unit : form === "all" ? { one: resource.name, many: resource.name } : USE;
  const spend = (amount: number) =>
    onCost(
      left === UNLIMITED
        ? { id: count.id, spent: null, status: costStatus(feature.name, amount, resource.unit, UNLIMITED) }
        : { id: count.id, spent: spent + amount, status: costStatus(feature.name, amount, resource.unit, left - amount) },
    );
  // The popup of the forms opens at one click, so a chosen cost has no field for its number then.
  const forms = onTransform && feature.forms;
  const amount = cost.kind === "fixed" ? cost.amount : (forms?.uses ?? "choose");
  return (
    <CostButton
      name={feature.name}
      cost={amount}
      left={left}
      unit={unit}
      opens={forms ? "choose a form" : undefined}
      onSpend={forms ? () => onTransform(forms.creature) : spend}
    />
  );
}

/** The text of the button of a slot cost. It is also the title of its menu. */
export const SPEND_A_SLOT = "Spend a slot";

/**
 * The button of a slot cost (features-and-traits.md, "A slot cost"): "Spend a slot", with the magic icon of the
 * Cast button, opens the menu of the slot levels of the character with the count left, as the menu of a cast. A
 * level with none left is disabled. The button is disabled when no slot is left, and with no spell slots. It is
 * not a split button and has no default level.
 */
function SlotCost({ name, slots, onCost }: { name: string; slots: Pick<Spellcasting, "slots" | "pact"> | null; onCost: SheetPlay["onCost"] }) {
  const entries = slots ? slotCostEntries(slots) : [];
  return (
    <CostMenu
      name={name}
      label={SPEND_A_SLOT}
      icon="sparkles"
      items={entries.map((entry) => ({ value: entry.group, label: entry.label, aside: entry.leftText, disabled: entry.left === 0 }))}
      onPick={(slot) => onCost({ name, slot })}
      disabled={entries.every((entry) => entry.left === 0)}
    />
  );
}
