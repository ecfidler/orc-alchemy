// The section "Item view" of the gallery at /dev/ui (ORC-555): the item view of each item type, in a frame of the width
// of the item panel. The gallery of the UI package shows it after its own sections. This module is the page of the
// route, in the chunk of the gallery.

import { Example, Examples, Gallery, type GallerySection } from "@orc-alchemy/ui/gallery";
import type { ReactNode } from "react";
import { EngineGate } from "../engine/EngineGate.tsx";
import { ItemView, type ItemViewProps } from "./ItemView.tsx";

/** One state: its label, the name that the frame draws, and the view. */
function Framed({ label, name, children }: { label: string; name: string; children: ReactNode }) {
  return (
    <Example label={label} className="w-full max-w-[28rem]">
      <div className="rounded-md border border-rule p-4">
        <h3 className="text-[22px] leading-[1.2] font-semibold">{name}</h3>
        <div className="mt-1">{children}</div>
      </div>
    </Example>
  );
}

const STATES: { label: string; name: string; props: ItemViewProps }[] = [
  { label: "Weapon: Thrown and Versatile", name: "Spear", props: { item: { list: "weapons", key: "spear" } } },
  { label: "Weapon: the special text", name: "Net", props: { item: { list: "weapons", key: "net" } } },
  { label: "Weapon: the special text", name: "Lance", props: { item: { list: "weapons", key: "lance" } } },
  { label: "Armor", name: "Chain mail", props: { item: { list: "armor", key: "chain-mail" } } },
  { label: "Shield", name: "Shield", props: { item: { list: "armor", key: "shield" } } },
  { label: "Gear", name: "Tinderbox", props: { item: { list: "equipment", key: "tinderbox" } } },
  { label: "Gear: the paragraph of its group", name: "Lute", props: { item: { list: "equipment", key: "lute" } } },
  { label: "Gear: a pack", name: "Explorer's Pack", props: { item: { list: "equipment", key: "explorers-pack" } } },
  { label: "Magic item: Base items", name: "Adamantine Armor, Chain Shirt", props: { item: { list: "magic-armor", key: "adamantine-armor-chain-shirt" } } },
  { label: "Magic item", name: "Robe of the Archmagi", props: { item: { list: "other-magic-items", key: "robe-of-the-archmagi" } } },
  {
    label: "Treasure: a gem with notes",
    name: "Gem (50 gp)",
    props: { item: { list: "treasure", key: "gem-50-gp" }, quantity: 3, notes: "A star rose quartz." },
  },
  {
    label: "Custom item",
    name: "Shrine water",
    props: { item: { custom: "gear", facts: { weight: 0.5, cost: 2, notes: "Water from the shrine of the dawn." } }, quantity: 3 },
  },
];

function ItemViews() {
  return (
    <EngineGate>
      <Examples>
        {STATES.map(({ label, name, props }) => (
          <Framed key={name} label={label} name={name}>
            <ItemView {...props} />
          </Framed>
        ))}
      </Examples>
    </EngineGate>
  );
}

const ITEM_VIEW_SECTIONS: readonly GallerySection[] = [{ id: "item-view", title: "Item view", shows: [], Body: ItemViews }];

/** The page at /dev/ui: the gallery of the UI package, with the section of the item view. */
export function GalleryPage() {
  return <Gallery sections={ITEM_VIEW_SECTIONS} />;
}
