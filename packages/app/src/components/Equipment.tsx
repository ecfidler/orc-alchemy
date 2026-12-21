// The Equipment step (ORC-59): the inventory lists, as the old builder's
// inventory selectors, the one "Add items" list modal for all of them
// (ORC-373), and the worn armor, shield and weapons in hand, as the old
// sheet's Equipped Items. Each list is a table (ORC-374). Each change is an
// engine mutation.
import { AddButton, Button, Checkbox, FieldLabel, type ListItem, ListModal, SectionRule, Select, TextInput, XButton } from "@orc-alchemy/ui";
import { type ReactNode, useEffect, useId, useMemo, useRef, useState } from "react";
import type { BuilderSelection } from "../engine/builder.ts";
import {
  addCustomItem,
  attunedItems,
  CUSTOM_VALUES,
  changeCustomItem,
  customItems,
  foldPacks,
  type Hand,
  hand,
  type Item,
  itemWeights,
  type PackContents,
  packContents,
  pickedItems,
  removeCustomItem,
  removeStoredItem,
  setAttuned,
  setCarried,
  setQuantity,
  storedItems,
  wield,
  withPackWeights,
} from "../engine/equipment.ts";
import { isItemList } from "../items/identity.ts";
import { useOpenCharacter } from "../state/character.ts";
import { BoundedNumberField } from "./AbilityScores.tsx";
import { SectionGroupProvider } from "./builder-context.tsx";
import { HEADING_CLASSES, Heading } from "./selection-heading.tsx";
import { useMutation, usePendingMutation } from "./use-mutation.ts";

const MAGIC_LISTS = ["magic-weapons", "magic-armor", "other-magic-items"];
/** As the SRD: a character can attune to no more than 3 magic items at once. */
const MAX_ATTUNED = 3;

/** An item to add: its inventory list, such as "armor", and its key. */
type ItemPick = { list: string; key: string };
const pickId = ({ list, key }: ItemPick) => `${list}/${key}`;

/**
 * The "Add items" button of the step, and its list modal (ORC-373): a group for each inventory list, in the order of
 * `lists`, with the items that are not in the list yet, A to Z. A pick goes to its own list. The modal stays open, and
 * the picked item leaves it. A row is busy while its pick is on its way.
 */
export function AddItems({ lists }: { lists: BuilderSelection[] }) {
  const { entity } = useOpenCharacter();
  const { pending, later } = usePendingMutation();
  const [open, setOpen] = useState(false);
  const [added, setAdded] = useState(0);
  const button = useRef<HTMLButtonElement>(null);
  const items: ListItem<ItemPick>[] = lists.flatMap((selection) => {
    const stored = new Set(storedItems(entity!, selection.key).map((item) => item.key));
    return selection.options
      .filter((o) => !stored.has(o.key))
      .sort((a, b) => a.name.localeCompare(b.name))
      .map((o) => {
        const value = { list: selection.key, key: o.key };
        return { value, label: o.name, group: selection.name, ...(pending.has(pickId(value)) && { busy: true }) };
      });
  });
  function pick(value: ItemPick) {
    if (pending.has(pickId(value))) return;
    setAdded((n) => n + 1);
    later(pickId(value), (e, entity) => e.addInventoryItem(entity, value.list, value.key));
  }
  return (
    <>
      <AddButton
        ref={button}
        label="Add items"
        // A pick that is on its way is busy until it shows in its list. When the modal closes first, the button shows it.
        aria-busy={pending.size > 0 || undefined}
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => {
          setAdded(0);
          setOpen(true);
        }}
      />
      <ListModal
        open={open}
        onOpenChange={setOpen}
        title="Add items"
        items={items}
        onPick={pick}
        stayOpen
        picked={added}
        pickedText={(n) => `${n} ${n === 1 ? "item" : "items"} added`}
        search
        finalFocus={button}
      />
    </>
  );
}

/**
 * The starting equipment picks of the classes and the background, as one group under the heading "Starting equipment"
 * (ORC-506), as the groups of the Proficiencies step. Each pick is a section with a short heading, "Armor" for
 * "Starting Equipment: Armor", and option cards as wide as their names. A pick and the sections that it opens, such as
 * the weapon of "Simple Weapon", are one cell, so a pick does not move the other picks. The cells are two in a row when
 * the group is 640px wide or more.
 */
export function StartingEquipment({ picks, section }: { picks: BuilderSelection[]; section: (selection: BuilderSelection) => ReactNode }) {
  const id = useId();
  return (
    <div role="group" aria-labelledby={id} data-starting-equipment="" className="@container/starting space-y-3 pt-2">
      <div id={id}>
        <SectionRule level={3}>Starting equipment</SectionRule>
      </div>
      <SectionGroupProvider prefix="Starting Equipment: ">
        <div className="grid items-start gap-x-6 gap-y-4 @min-[640px]/starting:grid-cols-2">
          {picks.map((pick) => (
            <div key={JSON.stringify(pick.actualPath)} data-starting-pick="" className="min-w-0 space-y-4">
              {section(pick)}
            </div>
          ))}
        </div>
      </SectionGroupProvider>
    </div>
  );
}

const POUNDS = new Intl.NumberFormat("en-US", { maximumFractionDigits: 2 });
/** A weight in pounds, as the inventory tables show it: "65 lb.", "0.05 lb."; a dash for no weight. */
const lb = (pounds: number | null) => (pounds === null ? "—" : `${POUNDS.format(pounds)} lb.`);

/** The weight of each SRD item and pack, and the items of each SRD pack (itemWeights, packContents). */
type ItemData = { weights: Map<string, number>; packs: PackContents };
let loadedData: ItemData | null = null;
const NO_DATA: ItemData = { weights: new Map(), packs: new Map() };

/**
 * The weight of one of each SRD item, by key, and the items of each SRD pack. Until they load, or when they cannot
 * load, no item has a weight and no pack folds.
 */
function useItemData(): ItemData {
  const [data, setData] = useState(loadedData);
  useEffect(() => {
    if (data !== null) return;
    let live = true;
    Promise.all([itemWeights(), packContents()])
      .then(([weights, packs]) => {
        // This table reads a weight by the key alone; itemWeights gives it by the identity "<list>/<key>" (ORC-564).
        const byKey = new Map([...weights].map(([identity, pounds]) => [identity.slice(identity.indexOf("/") + 1), pounds]));
        loadedData = { weights: withPackWeights(byKey, packs), packs };
        if (live) setData(loadedData);
      })
      // Offline, the weights show as dashes.
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [data]);
  return data ?? NO_DATA;
}

/** The attuned box of a row of a magic list. */
type Attuned = { checked: boolean; disabled: boolean; onChange: (on: boolean) => void };

/** One row of an inventory table, for an item or a custom item: Carried, Name, Attuned (magic lists), Weight, Quantity, Remove. */
function ItemRow(props: {
  name: string;
  /** The Name cell: the name, or the name field of a custom item. */
  nameCell: ReactNode;
  carried: boolean;
  onCarried: (carried: boolean) => void;
  /** The Attuned box, in a magic list only. */
  attuned?: Attuned;
  weight: number | null;
  quantity: number;
  onQuantity: (quantity: number) => void;
  onRemove: () => void;
}) {
  const { name, attuned } = props;
  return (
    <tr className="border-t border-rule">
      <td className="py-1 pr-2 text-center">
        <Checkbox aria-label={`Carried: ${name}`} checked={props.carried} onCheckedChange={props.onCarried} />
      </td>
      {/* The name is the row header, so a screen reader names the item with each cell. */}
      <th scope="row" className="w-full py-1 pr-2 text-left font-normal">
        {props.nameCell}
      </th>
      {attuned !== undefined && (
        <td className="py-1 pr-2 text-center">
          <Checkbox aria-label={`Attuned: ${name}`} checked={attuned.checked} disabled={attuned.disabled} onCheckedChange={attuned.onChange} />
        </td>
      )}
      <td className="py-1 pr-2 text-right whitespace-nowrap tabular-nums">{lb(props.weight)}</td>
      <td className="py-1 pr-2">
        <BoundedNumberField label={`Quantity: ${name}`} min={1} value={props.quantity} onCommit={props.onQuantity} />
      </td>
      <td className="py-1">
        <XButton aria-label={`Remove ${name}`} size="small" onClick={props.onRemove} />
      </td>
    </tr>
  );
}

/** The muted tag after the name of an item of the starting equipment (ORC-506). */
const StartingTag = () => (
  <span data-starting="" className="ml-2 border border-rule px-[5px] align-[2px] font-sans text-[11.5px] leading-[18px] whitespace-nowrap text-ink-muted">
    Starting
  </span>
);

/**
 * The row of an item that a starting equipment pick gives (pickedItems, ORC-506): the name with the Starting tag, its
 * weight and its quantity, as text. The player changes it with its pick above the tables, so it has no box to change,
 * no quantity field and no Remove button.
 */
function PickedRow({ name, item, weight, magic }: { name: string; item: Item; weight: number | null; magic: boolean }) {
  return (
    <tr data-picked="" className="border-t border-rule">
      <td className="py-1 pr-2 text-center">
        <Checkbox aria-label={`Carried: ${name}`} checked={item.equipped} disabled onCheckedChange={() => {}} />
      </td>
      <th scope="row" className="w-full py-1 pr-2 text-left font-normal">
        {name}
        <StartingTag />
      </th>
      {magic && <td className="py-1 pr-2" />}
      <td className="py-1 pr-2 text-right whitespace-nowrap tabular-nums">{lb(weight)}</td>
      {/* The quantity and an empty place of the X have the widths of the field and the X of the other rows. */}
      <td className="py-1 pr-2">
        <span className="inline-block w-14 text-center tabular-nums">{item.quantity}</span>
      </td>
      <td className="py-1">
        <span className="block w-6" />
      </td>
    </tr>
  );
}

/** The header row of an inventory table. */
function HeaderRow({ magic }: { magic: boolean }) {
  const th = "pb-1 pr-2 font-bold";
  return (
    <tr className="font-sans text-[12.5px]">
      <th scope="col" className={th}>
        Carried
      </th>
      <th scope="col" className={th}>
        Name
      </th>
      {magic && (
        <th scope="col" className={th}>
          Attuned
        </th>
      )}
      <th scope="col" className={`${th} text-right`}>
        Weight
      </th>
      <th scope="col" className={th}>
        Quantity
      </th>
      <th scope="col" className="pb-1">
        <span className="sr-only">Remove</span>
      </th>
    </tr>
  );
}

/**
 * An inventory list, such as Armor, as a table (ORC-374): a row per item, then a row per custom item, and the total
 * weight under it. The total adds weight × quantity of each item with a known weight. An empty list shows one line.
 */
export function Inventory({ selection }: { selection: BuilderSelection }) {
  const id = useId();
  const { entity, built } = useOpenCharacter();
  const run = useMutation();
  const { weights, packs } = useItemData();
  const list = selection.key;
  // The Builder shows each selection with the tag equipment here: each is an engine list of the items.
  const itemList = isItemList(list) ? list : null;
  const customKey = CUSTOM_VALUES[list];
  const items = useMemo(() => storedItems(entity!, list), [entity, list]);
  const custom = useMemo(() => (customKey ? customItems(entity!, customKey) : []), [entity, customKey]);
  // A pack that a starting pick gives is one row (ORC-510).
  const picked = useMemo(() => (built ? foldPacks(pickedItems(built, entity!, list), entity!, packs) : []), [built, entity, list, packs]);
  const attuned = useMemo(() => attunedItems(entity!), [entity]);
  const nameOf = (key: string) => selection.options.find((o) => o.key === key)?.name ?? key;
  const magic = MAGIC_LISTS.includes(list);
  const known = [...items, ...picked].flatMap((item) => {
    const weight = weights.get(item.key) ?? null;
    return weight === null ? [] : [weight * item.quantity];
  });
  const total = known.length > 0 ? known.reduce((sum, weight) => sum + weight, 0) : null;
  const attunedBox = (key: string): Attuned => {
    const on = attuned.includes(key);
    return { checked: on, disabled: !on && attuned.length >= MAX_ATTUNED, onChange: (next) => run((e, entity) => setAttuned(e, entity, key, next)) };
  };

  const addCustom = customKey && (
    <Button icon="plus" onClick={() => run((e, entity) => addCustomItem(e, entity, customKey))} size="small">
      Add custom item
    </Button>
  );
  // An empty list folds to one muted line: its name, "None yet." and the Add custom item button (ORC-506).
  if (items.length + picked.length + custom.length === 0)
    return (
      <section aria-labelledby={id} data-empty-list="" className="flex min-h-7 flex-wrap items-center gap-x-2 gap-y-1 font-sans text-[13.5px] text-ink-muted">
        <h3 id={id} className="font-semibold">
          {selection.name}
        </h3>
        <span>None yet.</span>
        {addCustom && <span className="ml-auto">{addCustom}</span>}
      </section>
    );

  return (
    <section aria-labelledby={id} className="space-y-2">
      {/* An inventory list has no picks to make, so it has no mark. */}
      <Heading id={id} selection={selection} mark={false} />

      {/* At a narrow width the table scrolls in its own box, not the page. The box is relative, so that the hidden
      Remove header scrolls with the table and does not make the page wider. */}
      <div className="relative overflow-x-auto">
        <table aria-labelledby={id} className="w-full border-collapse text-left text-[15px]">
          <thead>
            <HeaderRow magic={magic} />
          </thead>
          <tbody>
            {items.map((item) => {
              const name = nameOf(item.key);
              return (
                <ItemRow
                  key={item.key}
                  name={name}
                  nameCell={
                    <>
                      {name}
                      {item.starting && <StartingTag />}
                    </>
                  }
                  carried={item.equipped}
                  onCarried={(carried) => run((e, entity, opts) => setCarried(e, entity, list, item.key, carried, opts))}
                  attuned={magic ? attunedBox(item.key) : undefined}
                  weight={weights.get(item.key) ?? null}
                  quantity={item.quantity}
                  onQuantity={(n) => run((e, entity, opts) => setQuantity(e, entity, list, item.key, n, opts))}
                  // An item removed is no longer attuned, and its facts go with it.
                  onRemove={() =>
                    run((e, entity) => (itemList ? removeStoredItem(e, entity, itemList, item.key).entity : e.removeInventoryItem(entity, list, item.key)))
                  }
                />
              );
            })}
            {picked.map((item) => (
              <PickedRow key={`picked-${item.key}`} name={nameOf(item.key)} item={item} weight={weights.get(item.key) ?? null} magic={magic} />
            ))}
            {custom.map((item, i) => (
              <ItemRow
                key={`custom-${i}`}
                name={item.name}
                nameCell={
                  item.starting ? (
                    item.name
                  ) : (
                    <TextInput
                      aria-label={`Custom item ${i + 1} name`}
                      width="full"
                      value={item.name}
                      onValueChange={(name) => run((e, entity) => changeCustomItem(e, entity, customKey, item.id ?? i, { name }))}
                    />
                  )
                }
                carried={item.equipped}
                onCarried={(equipped) => run((e, entity) => changeCustomItem(e, entity, customKey, item.id ?? i, { equipped }))}
                weight={null}
                quantity={item.quantity}
                onQuantity={(n) => run((e, entity) => changeCustomItem(e, entity, customKey, item.id ?? i, { quantity: n }))}
                onRemove={() => run((e, entity) => removeCustomItem(e, entity, customKey, item.id ?? i).entity)}
              />
            ))}
          </tbody>
        </table>
      </div>
      <p className="font-sans text-[13.5px]">
        Total weight: <span className="tabular-nums">{lb(total)}</span>
      </p>

      {addCustom}
    </section>
  );
}

/**
 * The worn armor, wielded shield and weapons in hand, as the old sheet: each
 * lists the carried items that fit. The off hand shows only when it is set,
 * or the main hand holds a weapon that can be dual-wielded.
 */
export function Hands({ lists }: { lists: BuilderSelection[] }) {
  const id = useId();
  const { entity, built, sheet } = useOpenCharacter();
  const run = useMutation();
  if (!sheet || !built) return null;
  const { armorClassOptions, equipment, weaponAttacks } = sheet;
  const all = [...equipment.weapons, ...equipment.armor, ...equipment.magicItems];
  // The carried flag of the build, not the sheet's equipped state, which for an armor or a shield is the worn pair
  // (ORC-557). The builder step keeps the old meaning until its rebuild (ORC-565).
  const carried = new Set(
    [built.weapons, built.armor, built["magic-weapons"], built["magic-armor"], built["magic-items"]].flatMap((inventory) =>
      Object.entries(inventory ?? {}).flatMap(([key, item]) => (item["orcpub.dnd.e5.character.equipment/equipped?"] === true ? [key] : [])),
    ),
  );
  const nameOf = (key: string) => lists.flatMap((l) => l.options).find((o) => o.key === key)?.name ?? all.find((item) => item.key === key)?.name ?? key;
  const keysOf = (keys: (string | undefined)[]) => [...new Set(keys)].filter((key) => key !== undefined && carried.has(key)) as string[];
  const armor = keysOf(armorClassOptions.map((o) => o.armor?.key));
  const shields = keysOf(armorClassOptions.map((o) => o.shield?.key));
  const weapons = keysOf(weaponAttacks.map((w) => w.key));
  const dualWield = keysOf(weaponAttacks.filter((w) => w.offHandDamageModifier !== null).map((w) => w.key));
  // With no armor or shield stored, the best combination, as the sheet's AC.
  const [worn, wielded] = [hand(entity!, "worn-armor"), hand(entity!, "wielded-shield")];
  const best =
    worn === null && wielded === null
      ? armorClassOptions.reduce<(typeof armorClassOptions)[number] | undefined>((a, o) => (a && a.ac >= o.ac ? a : o), undefined)
      : undefined;
  const main = hand(entity!, "main-hand-weapon") ?? "none";
  const off = hand(entity!, "off-hand-weapon") ?? "none";
  const showOff = off !== "none" || dualWield.includes(main);

  const dropdown = (label: string, key: Hand, value: string, keys: string[]) => (
    // The label style of each other builder field: Inter caps above the select (ORC-488).
    <FieldLabel label={label}>
      <Select
        aria-label={label}
        // A stored item that is no longer carried shows as none, as the old dropdowns did.
        value={keys.includes(value) ? value : "none"}
        options={[["none", "None"], ...keys.map((k): [string, string] => [k, nameOf(k)])]}
        onValueChange={(next) => run((e, entity) => wield(e, entity, key, next))}
        className="w-56 max-w-full"
      />
    </FieldLabel>
  );
  return (
    <section aria-labelledby={id} className="space-y-2">
      <h3 id={id} className={HEADING_CLASSES}>
        Equipped Items
      </h3>
      <div className="flex flex-wrap gap-4">
        {dropdown("Worn armor", "worn-armor", worn ?? best?.armor?.key ?? "none", armor)}
        {dropdown("Wielded shield", "wielded-shield", wielded ?? best?.shield?.key ?? "none", shields)}
        {dropdown("Main hand", "main-hand-weapon", main, weapons)}
        {showOff && dropdown("Off hand", "off-hand-weapon", off, dualWield)}
      </div>
    </section>
  );
}
