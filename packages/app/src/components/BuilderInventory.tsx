// The Inventory part of the Equipment step (ORC-565, docs/design/character-builder.md "The Inventory part"): the boxes,
// the bar, the list and the item panel of the Inventory popup (InventoryPart.tsx) in a frame of the page, at the height
// of the popup. The item panel changes the character with the handlers of the sheet, but it has no control that spends a
// use. The texts of the changes show in the status toast of the builder. Under the part is the switch of the variant
// encumbrance.
import { accentStyle, Checkbox, SectionRule } from "@orc-alchemy/ui";
import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { characterStyle } from "../engine/sheet-style.ts";
import { setVariantEncumbrance, variantEncumbrance } from "../items/facts.ts";
import { itemHandlers } from "../items/item-handlers.ts";
import { useInventory } from "../items/use-inventory.ts";
import { useBuilderCharacter } from "../state/builder-character.tsx";
import { useCharacter, useCharacterContent } from "../state/character.ts";
import { useBuilderStatus } from "./builder-context.tsx";
import type { ItemControls } from "./InventoryItemControls.tsx";
import { InventoryBody, InventoryBoxes } from "./InventoryPart.tsx";
import { ItemHeadingLevelProvider } from "./item-headings.ts";
import { useMutation } from "./use-mutation.ts";

/** The label of the switch of the variant encumbrance. */
export const VARIANT_ENCUMBRANCE = "Variant encumbrance";
/** The rule text under the switch. */
export const VARIANT_ENCUMBRANCE_RULE =
  "An optional rule. Carrying over 5 times your Strength score in pounds drops your speed by 10 feet. Carrying over 10 times your Strength score drops it by 20 feet, and gives you disadvantage on ability checks, attack rolls and saving throws that use Strength, Dexterity or Constitution. The sheet shows a mark beside the weight. It does not change your speed or your rolls.";

/** The width of the frame under which the list and the item are two views. A narrow part of the builder is one under 560px. */
const TWO_VIEWS_WIDTH = 560;

/**
 * The height of the popup: the window less its margins. On a narrow page also less the summary line at the top (36px)
 * and the bar at the foot, which stay over the page, so that the full part shows between them.
 */
const FRAME_HEIGHT =
  "h-[calc(100dvh-32px)] min-h-[420px] max-[860px]:h-[calc(100dvh-68px)] max-[720px]:h-[calc(100dvh-68px-var(--builder-bar-height)-env(safe-area-inset-bottom,0px))]";

/** The handlers of the item panel in the builder, and the item that "Open" of a toast shows in the part. */
function useItemControls() {
  const content = useCharacterContent();
  const status = useBuilderStatus();
  const [opened, setOpened] = useState<{ at?: string; key?: number }>({});
  // "Open" acts on this part: its toast goes when the user leaves the step.
  const openShows = useRef(false);
  useEffect(
    () => () => {
      if (openShows.current) status("");
    },
    [status],
  );
  const refuse = (text: string) => {
    openShows.current = false;
    status(text, "error");
  };
  const { onUseItem: _use, ...handlers } = itemHandlers(content, {
    say: (text, { itemUndo, item } = {}) => {
      openShows.current = item !== undefined;
      if (itemUndo)
        status(text, undefined, {
          label: "Undo",
          onClick: () => {
            itemUndo();
            status("");
          },
        });
      else if (item !== undefined)
        status(text, undefined, {
          label: "Open",
          onClick: () => {
            setOpened((last) => ({ at: item, key: (last.key ?? 0) + 1 }));
            openShows.current = false;
            status("");
          },
        });
      else status(text);
    },
    refuse,
  });
  // No onUses, no onCost and no onUseItem: the builder has no control that spends a use.
  const controls: ItemControls = { ...handlers, onRefusal: refuse };
  return { controls, opened };
}

/** True when the element is narrower than TWO_VIEWS_WIDTH, measured before paint. A width of 0 is a part with no layout (jsdom). */
function useNarrowFrame() {
  const frame = useRef<HTMLDivElement>(null);
  const [narrow, setNarrow] = useState(false);
  useLayoutEffect(() => {
    const element = frame.current;
    if (element === null) return;
    const measure = () => setNarrow(element.clientWidth > 0 && element.clientWidth < TWO_VIEWS_WIDTH);
    measure();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  return { frame, narrow };
}

/** The Inventory part with the switch under it. */
export function BuilderInventory() {
  const inventory = useInventory();
  const accent = useCharacter((state) => state.entity && characterStyle(state.entity).color);
  const { controls, opened } = useItemControls();
  const { frame, narrow } = useNarrowFrame();
  const panes = useRef<HTMLDivElement>(null);
  const id = useId();
  return (
    <section aria-labelledby={id} data-inventory-part="" className="space-y-3 pt-2">
      <SectionRule level={3} id={id}>
        Inventory
      </SectionRule>
      {/* The look of the dialog: paper, with an ink border and an ink rule under the boxes. */}
      <div
        ref={frame}
        data-inventory-frame=""
        style={accent ? accentStyle(accent) : undefined}
        className={`@container/inventory relative flex flex-col overflow-hidden border-[1.5px] border-ink bg-paper ${FRAME_HEIGHT}`}
      >
        {inventory && (
          <ItemHeadingLevelProvider value={4}>
            <div className="flex-none border-b-[1.5px] border-ink px-[18px] pt-3 pb-2.5 max-[600px]:px-4">
              <InventoryBoxes inventory={inventory} onCoin={controls.onCoin} />
            </div>
            <InventoryBody inventory={inventory} at={opened.at} openKey={opened.key} panes={panes} controls={controls} inPage narrow={narrow} />
          </ItemHeadingLevelProvider>
        )}
      </div>
      <EncumbranceSwitch />
    </section>
  );
}

/** The switch of the variant encumbrance (inventory.md "The mark"), off at the start, with the text of its rule. */
function EncumbranceSwitch() {
  const entity = useBuilderCharacter((state) => state.entity);
  const run = useMutation();
  const ruleId = useId();
  if (entity === null) return null;
  return (
    <div>
      <Checkbox
        label={VARIANT_ENCUMBRANCE}
        aria-describedby={ruleId}
        checked={variantEncumbrance(entity)}
        onCheckedChange={(on) => run((character) => setVariantEncumbrance(character, on))}
        className="flex w-fit font-sans text-[14px] max-[719px]:min-h-10"
      />
      <p id={ruleId} className="mt-1 max-w-[70ch] font-sans text-[13px] text-ink-muted">
        {VARIANT_ENCUMBRANCE_RULE}
      </p>
    </div>
  );
}
