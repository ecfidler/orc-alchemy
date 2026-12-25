// Test helpers for the tests of the Inventory popup (ORC-556 to ORC-559): the hooks of a test file, the fighter-20 fixture
// and changes of its items, the Inventory of a character, the parts of the popup, and the sheet page of the open
// character with the handlers that the app uses.
// The item view reads the stored packs for its links, so the tests need a browser store.
import "fake-indexeddb/auto";
import { cleanup, render, screen, within } from "@testing-library/react";
import { type ReactElement, useState } from "react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { afterEach, beforeAll } from "vitest";
import { characterOf, evaluationOf, type PlayedEntity, type SavedCharacter } from "../engine/character-2014.ts";
import { closedIds, setClosedIds } from "../engine/closed.ts";
import { type Content, loadEngine } from "../engine/engine.ts";
import { type Entity2014, engine2014 } from "../engine/engine-2014.ts";
import { organization, setOrganization } from "../engine/organization.ts";
import type { AcPick } from "../engine/play.ts";
import { usesChange } from "../engine/play-change.ts";
import { type Sheet, sheetOf } from "../engine/sheet.ts";
import type { SheetPlay } from "../engine/sheet-play.ts";
import { strictCharacter, strictEntity } from "../engine/test-characters.ts";
import type { ItemFacts } from "../items/facts.ts";
import { type Inventory, inventoryOf } from "../items/inventory.ts";
import { addCustom, type CustomFields } from "../items/item-adds.ts";
import { type ItemToastParts, itemHandlers } from "../items/item-handlers.ts";
import type { Rec } from "../items/item-lines.ts";
import { sheetWithItems } from "../items/sheet-items.ts";
import { useCharacter, useCharacterContent } from "../state/character.ts";
import { useHomebrew } from "../state/homebrew.ts";
import { changePlay } from "../state/sheet-change.ts";
import { closeCharacter } from "../state/test-open-character.ts";
import { CharacterSheet } from "./CharacterSheet.tsx";
import { playMocks } from "./test-sheet.ts";

export { fromStrict, withItem } from "../engine/test-characters.ts";

/** Adds the hooks of an Inventory test file: the engine loads first, and each test ends with a clean page and no open character. */
export function inventoryTestHooks() {
  beforeAll(() => loadEngine());
  afterEach(async () => {
    cleanup();
    await closeCharacter();
    useHomebrew.setState({ content: { homebrew: undefined } });
  });
}

/** fighter-20: plate and a shield worn, a +1 longsword, an attuned Amulet of Health; a longsword, a handaxe and chain mail from the picks. */
export const fighter = (): SavedCharacter => strictCharacter("fighter-20");
/** The strict entity of fighter-20. */
export const oldFighter = () => strictEntity("fighter-20");

/** The content with these stored homebrew magic items on, and nothing else. */
const contentWith = (magicItems: Rec[]): Content => ({ homebrew: undefined, magicItems });
const SRD: Content = { homebrew: undefined };

/** The character with a change of its entity. */
export const changed = <T extends PlayedEntity>(character: T, change: (entity: Entity2014) => Entity2014): T => ({
  ...character,
  entity: change(character.entity),
});

/** The character with a homebrew Wand of Embers that no content has, as after the user turned its pack off. */
export const withLeftOutWand = <T extends PlayedEntity>(character: T): T =>
  changed(character, (entity) => ({
    ...entity,
    selections: entity.selections.map((selection) =>
      selection.key === "other-magic-items" ? { ...selection, options: [...(selection.options ?? []), { key: "wand-of-embers" }] } : selection,
    ),
  }));

/** The character with `n` of an item that it has. */
export const withQuantity = <T extends PlayedEntity>(character: T, identity: string, n: number, content: Content = SRD): T =>
  changed(character, (entity) => engine2014().setInventoryQuantity(entity, evaluationOf(entity, content).built.inventory, identity, n));

/** The character with this pair worn. */
export const withWorn = <T extends PlayedEntity>(character: T, pair: AcPick): T =>
  changed(character, (entity) => engine2014().equipWornPair(entity, evaluationOf(entity), pair).entity);

/** The character with changed facts of an item. */
export const withFacts = <T extends PlayedEntity>(character: T, identity: string, facts: ItemFacts): T =>
  changed(character, (entity) => engine2014().changeItemFacts(entity, identity, facts));

/** The character with one more custom item, and the identity of the item. */
export function withCustomItem<T extends PlayedEntity>(character: T, fields: CustomFields): { character: T; identity: string } {
  const { entity, identity } = addCustom(character.entity, fields);
  return { character: { ...character, entity }, identity };
}

/** The Inventory of a character, as the sheet page reads it. `magicItems` are the records of the homebrew magic items that are on (ORC-568). */
export function inventoryFor(character: PlayedEntity, magicItems?: Rec[]): Inventory {
  const content = magicItems ? contentWith(magicItems) : SRD;
  return inventoryOf(characterOf(character, content), content);
}

/** The sheet of a character with its item rows, as the sheet page gives it to the rests. */
export const itemSheet = (character: PlayedEntity): Sheet => sheetWithItems(sheetOf(character), inventoryFor(character));

/** Renders an element in a router. */
export const inRouter = (element: ReactElement) => render(<RouterProvider router={createMemoryRouter([{ path: "*", element }])} />);

export const dialog = () => within(screen.getByRole("dialog", { name: "Inventory" }));
export const panel = () => within(document.querySelector<HTMLElement>("[data-pane=item]")!);

/** The character that is open now, as stored. */
export function current(): PlayedEntity {
  const { entity, play } = useCharacter.getState();
  if (entity === null || play === null) throw new Error("No character is open");
  return { entity, play };
}

/** The handlers of the sheet page for the items, the counts and the order of the entries, and the toast. */
function usePlay(content: Content): Partial<SheetPlay> {
  const [toast, setToast] = useState<{ text: string; key: number; refused?: boolean } & ItemToastParts>({ text: "", key: 0 });
  const say = (text: string, parts: ItemToastParts = {}) => setToast(({ key }) => ({ text, key: key + 1, ...parts }));
  const refuse = (text: string) => setToast(({ key }) => ({ text, key: key + 1, refused: true }));
  const { entity } = current();
  const { itemUndo } = toast;
  return {
    status: toast.text,
    statusKey: toast.key,
    statusRefused: toast.refused,
    statusItem: toast.item,
    onUndo:
      itemUndo &&
      (() => {
        itemUndo();
        say("");
      }),
    onRefusal: refuse,
    onUses: (id, spent) => {
      changePlay(usesChange(id, spent));
      say("");
    },
    onCost: (cost) => {
      if (!("id" in cost)) return;
      if (cost.spent !== null) changePlay(usesChange(cost.id, cost.spent));
      say(cost.status);
    },
    closed: closedIds(entity),
    onClosed: (ids) => useCharacter.getState().viewChange((now) => setClosedIds(now, ids)),
    organization: organization(entity),
    onOrganization: (next) => useCharacter.getState().viewChange((now) => setOrganization(now, next)),
    ...itemHandlers(content, { say, refuse }),
  };
}

/** The sheet page of the open character with its Inventory. */
function SheetPage({ readOnly }: { readOnly: boolean }) {
  useCharacter((state) => state.changes);
  useCharacter((state) => state.entity);
  const content = useCharacterContent();
  const play = usePlay(content);
  const character = characterOf(current(), content);
  const inventory = inventoryOf(character, content);
  return (
    <CharacterSheet
      sheet={sheetWithItems(sheetOf(current(), content), inventory)}
      inventory={inventory}
      play={readOnly ? undefined : { ...playMocks(), ...play }}
    />
  );
}

/** Opens the character and shows its sheet page: with the homebrew magic items that are on, or without play when `readOnly` is true. */
export function showPage(character: SavedCharacter, { magicItems, readOnly = false }: { magicItems?: Rec[]; readOnly?: boolean } = {}) {
  if (magicItems) useHomebrew.setState({ content: contentWith(magicItems) });
  useCharacter.getState().load("test-inventory", character);
  return inRouter(<SheetPage readOnly={readOnly} />);
}
