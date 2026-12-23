// The size for the carrying capacity on the Race step (ORC-565, docs/design/character-builder.md "The size for the
// capacity" and inventory.md "The size for the capacity"): a field under the block of the race. It is not a pick, thus
// it has no mark. It starts at the size of the race, and the record keeps only another size.
import { FieldLabel, Select } from "@orc-alchemy/ui";
import { capitalized } from "../engine/sheet-text.ts";
import { itemSize, SIZES, type Size, setItemSize } from "../items/facts.ts";
import { useRaceSize } from "../items/use-inventory.ts";
import { useBuilderCharacter } from "../state/builder-character.tsx";
import { useMutation } from "./use-mutation.ts";

/** The label of the field (the owner's text). */
export const CARRY_SIZE = "Size you count as for carrying capacity";

const OPTIONS = SIZES.map((size) => [size, capitalized(size)] as const);

/**
 * The field for the picked race. A pick of the size of the race removes the stored size, so the field follows a later
 * change of the race. While the data of the races loads, the field is there with no value and is disabled: a pick of the
 * size of the race would be stored. When that load fails, the field works with no start value, and each pick is stored.
 */
export function CarrySize({ raceKey }: { raceKey: string }) {
  const entity = useBuilderCharacter((state) => state.entity);
  const run = useMutation();
  const raceSize = useRaceSize(raceKey);
  if (entity === null) return null;
  return (
    <FieldLabel label={CARRY_SIZE} className="mt-4">
      <Select<Size>
        aria-label={CARRY_SIZE}
        value={itemSize(entity) ?? SIZES.find((size) => size === raceSize) ?? null}
        disabled={raceSize === "loading"}
        options={OPTIONS}
        onValueChange={(size) => run((e, character) => setItemSize(e, character, size === raceSize ? null : size))}
        className="w-56 max-w-full"
      />
    </FieldLabel>
  );
}
