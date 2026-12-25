// Test helpers for the tests of the Inventory popup (ORC-556 to ORC-559): the hooks that load the item data, the
// fighter-20 fixture with an added item, the Inventory of an entity, the parts of the popup, and the sheet page with its
// state, to which each test file gives its own play handlers.
// The item view reads the stored packs for its links, so the tests need a browser store.
import "fake-indexeddb/auto";
import { cleanup, render, screen, within } from "@testing-library/react";
import { type ReactElement, useState } from "react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { afterEach, beforeAll } from "vitest";
import { magicItemKey } from "../engine/content.ts";
import { type Built2014, engine, loadEngine, type StrictEntity } from "../engine/engine.ts";
import { itemWeights, setCarried } from "../engine/equipment.ts";
import { type Sheet, sheetOf } from "../engine/sheet.ts";
import type { SheetPlay } from "../engine/sheet-play.ts";
import { keyToName } from "../engine/sheet-text.ts";
import { setSpentCounts } from "../engine/spent.ts";
import { srdList } from "../engine/srd-lists.ts";
import { loadWeightRules, type WeightRules } from "../engine/weight-rules.ts";
import { type ItemInfoOf, type ItemsContext, itemInfoOf } from "../items/equipped.ts";
import { type Inventory, inventoryOf } from "../items/inventory.ts";
import type { RemoveUndo } from "../items/item-changes.ts";
import { loadItemData } from "../items/item-data.ts";
import { engineMagicIds, type Rec } from "../items/item-lines.ts";
import { sheetWithItems } from "../items/sheet-items.ts";
import { CharacterSheet } from "./CharacterSheet.tsx";
import { playMocks, strictOf } from "./test-sheet.ts";

let info: ItemInfoOf;
let engineWeights: Map<string, number>;
let engineMagic: Set<string>;
let rules: WeightRules;

/** Adds the hooks of an Inventory test file: the engine and the item data load first, and each test ends with a clean page. */
export function inventoryTestHooks() {
  beforeAll(async () => {
    rules = await loadWeightRules();
    await loadEngine();
    await loadItemData();
    info = itemInfoOf(await srdList("armor"), await srdList("magic-items"));
    engineWeights = await itemWeights();
    engineMagic = engineMagicIds(await srdList("magic-items"));
  });
  afterEach(cleanup);
}

/** fighter-20: plate and a shield worn, a +1 longsword, an attuned Amulet of Health; a longsword, a handaxe and chain mail from the picks. */
export const fighter = (): StrictEntity => strictOf("fighter-20");

/** Adds an item to a stored list, with its flag on or off. */
export function withItem(entity: StrictEntity, list: string, key: string, on = false): StrictEntity {
  const e = engine();
  return setCarried(e.addInventoryItem(entity, list, key) as StrictEntity, list, key, on);
}

/** What the writes of the items need for an entity: its build and the info of the items. */
export const ctxOf = (entity: StrictEntity): ItemsContext => ({ entity, built: engine().evaluate(entity).built, info });

/** The build of an entity with the homebrew magic items that are on. */
const builtOf = (entity: StrictEntity, magicItems: Rec[]) => engine().evaluate(entity, { homebrew: undefined, magicItems }).built;

/** The Inventory of an entity, as the sheet page reads it. `magicItems` are the records of the homebrew magic items that are on (ORC-568). */
export const inventoryFor = (entity: StrictEntity, built?: Built2014, magicItems: Rec[] = []): Inventory =>
  inventoryOf(entity, built ?? builtOf(entity, magicItems), {
    info,
    itemName: keyToName,
    engineWeights,
    engineMagic,
    rules,
    homebrew: new Map(magicItems.map((item) => [magicItemKey(item), item])),
  });

/** The sheet of an entity with its item rows, as the sheet page gives it to the rests. */
export function itemSheet(entity: StrictEntity): Sheet {
  const built = engine().evaluate(entity).built;
  return sheetWithItems(sheetOf(entity), inventoryFor(entity, built));
}

/** The ids of the counts of the Staff of Fire and of the Wand of Web. */
export const FIRE = "item/magic-weapons/staff-of-fire";
export const WEB = "item/other-magic-items/wand-of-web";

/** fighter-20 with a Staff of Fire and a Wand of Web, and these spent counts. */
export const withStaffAndWand = (...spent: [id: string, n: number][]) =>
  setSpentCounts(engine(), withItem(withItem(fighter(), "magic-weapons", "staff-of-fire"), "other-magic-items", "wand-of-web"), new Map(spent));

/** Renders an element in a router. */
export const inRouter = (element: ReactElement) => render(<RouterProvider router={createMemoryRouter([{ path: "*", element }])} />);

export const dialog = () => within(screen.getByRole("dialog", { name: "Inventory" }));
export const panel = () => within(document.querySelector<HTMLElement>("[data-pane=item]")!);

/** The state of the sheet page of a test: the entity, the text of the toast, and what the toast keeps. */
export interface PageState {
  entity: StrictEntity;
  status: string;
  key: number;
  refused?: boolean;
  /** The identity of an added custom item, for "Open". */
  item?: string;
  undo?: RemoveUndo;
  /** The Undo of another change of an item, as a change of the entity (ORC-560). */
  revert?: (entity: StrictEntity) => StrictEntity;
}

/** What the play handlers of a test file get from the sheet page. */
export interface Page {
  state: PageState;
  built: Built2014;
  inventory: Inventory;
  /** Writes an entity with the text of its toast, and what the toast keeps; the other parts of the toast go. */
  set: (entity: StrictEntity, status?: string, keep?: Pick<PageState, "item" | "undo" | "revert">) => void;
  /** Shows a refusal: the toast on a red note, without the undo. */
  refuse: (text: string) => void;
}

/** The last entity of the sheet page of the test. */
export let current: StrictEntity;

/** The sheet page with its Inventory: `playOf` gives the play handlers of the test file; null shows the sheet without play. */
function SheetPage({ initial, playOf, magicItems }: { initial: StrictEntity; playOf: ((page: Page) => Partial<SheetPlay>) | null; magicItems: Rec[] }) {
  const [state, setState] = useState<PageState>({ entity: initial, status: "", key: 0 });
  current = state.entity;
  const built = builtOf(state.entity, magicItems);
  const inventory = inventoryFor(state.entity, built, magicItems);
  const set: Page["set"] = (entity, status = "", keep = {}) => setState((last) => ({ entity, status, key: last.key + 1, ...keep }));
  const refuse = (text: string) => setState((last) => ({ ...last, status: text, key: last.key + 1, refused: true, undo: undefined }));
  const play = playOf && {
    ...playMocks(),
    status: state.status,
    statusKey: state.key,
    statusRefused: state.refused,
    statusItem: state.item,
    ...playOf({ state, built, inventory, set, refuse }),
  };
  return (
    <CharacterSheet
      sheet={sheetWithItems(sheetOf(state.entity, { homebrew: undefined, magicItems }), inventory)}
      inventory={inventory}
      play={play ?? undefined}
    />
  );
}

/** Shows the sheet page of an entity, with the play handlers of `playOf` and the homebrew magic items that are on. */
export const showPage = (initial: StrictEntity, playOf: ((page: Page) => Partial<SheetPlay>) | null, magicItems: Rec[] = []) =>
  inRouter(<SheetPage initial={initial} playOf={playOf} magicItems={magicItems} />);
