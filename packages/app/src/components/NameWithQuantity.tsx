// The name of an item with its quantity, "Torch ×10", which the list of the Inventory popup and the lines of the
// Equipment box share (ORC-561, docs/design/inventory.md "A line of the box"). A quantity of 1 has no count.

/** The parts of an item that the name with the quantity reads. */
export interface NamedQuantity {
  name: string;
  quantity: number;
}

/** The name of an item with its quantity as text: "Dagger ×2". A quantity of 1 has no count. */
export const nameWithQuantity = (item: NamedQuantity) => (item.quantity === 1 ? item.name : `${item.name} ×${item.quantity}`);

/** The name and then the count in tabular figures, so that the names line up (ORC-485). A quantity of 1 has no count. */
export function NameWithQuantity({ item }: { item: NamedQuantity }) {
  return (
    <>
      {item.name}
      {item.quantity !== 1 && <span className="tabular-nums"> ×{item.quantity}</span>}
    </>
  );
}
