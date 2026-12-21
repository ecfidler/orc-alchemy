import { AlertNote, AlertNotes, Button, ButtonLink, useConfirm } from "@orc-alchemy/ui";
import { type ReactNode, useCallback, useEffect, useMemo, useState } from "react";
import type { RouteObject } from "react-router";
import { Link, Navigate, useBlocker, useLocation, useNavigate, useParams, useSearchParams } from "react-router";
import { PAGE_TITLE } from "../compendium/entry-parts.tsx";
import { AppShell } from "../components/AppShell.tsx";
import { Builder, SPELLS_STEP } from "../components/Builder.tsx";
import { reviewUsesPath } from "../components/builders/review-uses.ts";
import { CharacterActions, CharacterList, UNNAMED } from "../components/CharacterList.tsx";
import { CharacterSheet } from "../components/CharacterSheet.tsx";
import { DmvExporter } from "../components/DmvExporter.tsx";
import { ExportCharacter, ExportMessageLine } from "../components/Export.tsx";
import { Home } from "../components/Home.tsx";
import { HomebrewBuilder } from "../components/HomebrewBuilder.tsx";
import { ImportPage } from "../components/ImportPage.tsx";
import { useAskOnBlock } from "../components/leave-guard.tsx";
import { MyContent } from "../components/MyContent.tsx";
import { CharacterNotFound, NotFound, PageNotFound } from "../components/NotFound.tsx";
import { PackPage } from "../components/PackPage.tsx";
import { PageError } from "../components/PageError.tsx";
import { Preferences } from "../components/Preferences.tsx";
import { usePageTitle } from "../components/page-title.ts";
import type { PageHandle } from "../components/page-width.ts";
import { RestButton } from "../components/RestButton.tsx";
import { ReviewUses } from "../components/ReviewUses.tsx";
import { SpellsPanel } from "../components/SpellsPanel.tsx";
import { OpenCharacterGaps } from "../components/UnresolvedContent.tsx";
import { type StepName, stepFromUrl, stepHash } from "../engine/builder.ts";
import type { CastAction } from "../engine/cast.ts";
import { applyCast, applyCastUndo, applySlotCost, type CastUndo, sheetSlotLayout } from "../engine/cast-apply.ts";
import { closedIds, setClosedIds } from "../engine/closed.ts";
import type { ConcentrationNote, ConditionAction } from "../engine/conditions.ts";
import { applyConditions } from "../engine/conditions-apply.ts";
import { EngineGate } from "../engine/EngineGate.tsx";
import { engine } from "../engine/engine.ts";
import type { HitDiceAction } from "../engine/hit-dice.ts";
import { applyHitDice } from "../engine/hit-dice-apply.ts";
import type { HitPointAction } from "../engine/hit-points.ts";
import { applyHitPoints } from "../engine/hit-points-apply.ts";
import { type Organization, organization, setOrganization } from "../engine/organization.ts";
import { type DeathSaves, setDeathSaves, setInspiration } from "../engine/play.ts";
import type { RestAction } from "../engine/rest.ts";
import { applyRest } from "../engine/rest-apply.ts";
import type { Sheet, SpellRef } from "../engine/sheet.ts";
import { featureUses } from "../engine/sheet-features.ts";
import { type SlotGroup, setPrepared, setSpentSlots } from "../engine/spells.ts";
import { setFeatureSpent } from "../engine/spent.ts";
import type { Inventory } from "../items/inventory.ts";
import { sheetWithItems } from "../items/sheet-items.ts";
import { useInventory } from "../items/use-inventory.ts";
import { sheetSpentFeatures } from "../resources/sheet-resources.ts";
import { flushAutosave, readCharacter, useCharacter, useCharacterContent, useOpenCharacter } from "../state/character.ts";
import { restorePacks } from "../state/homebrew.ts";
import { useStorage } from "../storage/characters.ts";
import {
  addCustomInventoryItem,
  addInventoryOption,
  changeCustomInventoryItem,
  changeEquipped,
  changeItemUses,
  changeNotes,
  changeQuantity,
  changeWornPair,
  itemUsesBack,
  removeInventoryItem,
  spendConsumable,
  undoItemRemove,
} from "./item-changes.ts";
import { changeWithStatus, type Said } from "./sheet-change.ts";

type SheetRender = (id: string, sheet: Sheet) => ReactNode;
type OpenCharacterProps = { inventory?: Inventory | null; actions: SheetRender; children: SheetRender };

/**
 * Opens the character at the route's :id, and renders children once it is
 * open and built, under one row of buttons: Back to List on the left; on the
 * right, the save status, Save while it has unsaved changes to show (a sheet
 * change on its way to the record is not one), then the page's
 * `actions`, which get the id and the sheet, as `children` do. A draft found on open saves at
 * once; a note under the row says so only when that save fails (ORC-488).
 * With `inventory`, the sheet has the item rows, without the engine entries that the items replace (ORC-562).
 */
function OpenCharacter({ inventory, actions, children }: OpenCharacterProps) {
  const { id } = useParams() as { id: string };
  const openId = useCharacter((state) => state.id);
  const { sheet: engineSheet, dirty, unsaved } = useOpenCharacter();
  const sheet = useMemo(() => engineSheet && sheetWithItems(engineSheet, inventory), [engineSheet, inventory]);
  // The problem keeps the id of its character: at the address of another character, the frame of this one does not show.
  const [problem, setProblem] = useState<{ id: string; kind: "missing" | "unreadable" } | null>(null);
  const shown = problem?.id === id ? problem.kind : null;
  const [recovered, setRecovered] = useState(false);

  useEffect(() => {
    let current = true;
    setProblem(null);
    setRecovered(false);
    if (id !== useCharacter.getState().id) {
      // A slow open for a page already left must not replace this one's character.
      // The character opens once the stored packs are back, so it never builds or saves without them.
      Promise.all([readCharacter(id), restorePacks()]).then(
        ([found]) => {
          if (!current) return;
          if (found) {
            useCharacter.getState().load(id, found.entity, found.dirty, found.custom);
            // The draft kept the changes, so nothing is lost unless they still do not save.
            if (found.dirty) flushAutosave().catch(() => current && setRecovered(true));
          } else setProblem({ id, kind: "missing" });
        },
        () => current && setProblem({ id, kind: "unreadable" }),
      );
    }
    return () => {
      current = false;
    };
  }, [id]);

  // Going to another page starts the save of the pending changes at once; their draft keeps them
  // until then, so nothing is lost. Done and "Go to the sheet" thus do not wait for the timer (ORC-488). Leaving the
  // character's pages asks first only when a save has failed (beforeunload asks while one is pending too).
  const [confirm, confirmDialog] = useConfirm();
  const blocker = useBlocker(({ currentLocation, nextLocation }) => {
    const open = useCharacter.getState();
    if (!open.dirty || open.id !== id || nextLocation.pathname === currentLocation.pathname) return false;
    if (!useStorage.getState().failed || [`/sheet/${id}`, `/build/${id}`].includes(nextLocation.pathname)) {
      flushAutosave().catch(console.error);
      return false;
    }
    return true;
  });
  useAskOnBlock(blocker, confirm, "Saving your changes to this browser failed. Leave anyway?", "Leave");
  // The sheet and the builder have the name of the character as the tab title, once this character is open (ORC-512).
  usePageTitle(shown === null && openId === id && sheet !== null ? (sheet.name ?? UNNAMED) : undefined);

  if (shown === "missing") return <CharacterNotFound />;
  if (shown === "unreadable") return <NotFound heading="The character could not be read from this browser" />;
  if (openId !== id || sheet === null) return <p role="status">Opening the character…</p>;
  return (
    <>
      {confirmDialog}
      <div className="mb-4 @container">
        {/* Narrower than 720px, each button of the row is 40px tall, a tap target for a finger (ORC-485). The taller line
            keeps the label in the middle of a link button too. */}
        <div className="flex flex-wrap items-center justify-between gap-3 @max-[719px]:[&_.ui-button]:min-h-10 @max-[719px]:[&_.ui-button]:leading-[27px]">
          <ButtonLink icon="left" render={<Link to="/characters" aria-label="Back to List" />}>
            Back<span className="@max-[719px]:hidden"> to List</span>
          </ButtonLink>
          {/* Narrower than 720px, the buttons show their labels only (the icons are additions), so the row stays on one line at 390px. */}
          <div className="ml-auto flex flex-wrap items-center justify-end gap-3 @max-[719px]:[&_.ui-button>.ui-icon]:hidden">
            <span role="status" aria-label="Save status" className="text-sm text-ink-muted">
              {unsaved ? (
                <>
                  Unsaved<span className="@max-[719px]:sr-only"> changes</span>
                </>
              ) : (
                "Saved"
              )}
            </span>
            {unsaved && (
              <Button icon="save" onClick={() => flushAutosave().catch(console.error)}>
                Save
              </Button>
            )}
            {actions(id, sheet)}
          </div>
        </div>
      </div>
      {recovered && dirty && (
        <AlertNotes>
          <AlertNote tone="info" onDismiss={() => setRecovered(false)}>
            Unsaved changes from your last visit were recovered.
          </AlertNote>
        </AlertNotes>
      )}
      {children(id, sheet)}
    </>
  );
}

/** Sets the spent slots of a group (a level's other slots, or the pact slots), as a sheet change: it saves at once (ORC-282). */
function spendSlots(sheet: Sheet, group: SlotGroup, spent: number) {
  const layout = sheetSlotLayout(sheet);
  useCharacter.getState().sheetChange((entity) => setSpentSlots(engine(), entity, layout, group, spent));
}

/** Prepares a spell of a class, or stops preparing it, as a sheet change: it saves at once (ORC-287). */
function prepareSpell(spell: SpellRef, prepared: boolean) {
  useCharacter.getState().sheetChange((entity) => setPrepared(engine(), entity, spell.source, spell.key, prepared));
}

/**
 * Applies an action of the Hit points popups as one sheet change, which
 * writes the hit points, the temporary hit points and the death saves
 * together (ORC-314). The rules read the play state of the record as it is
 * now, with the maximum of the engine, which exhaustion can halve. Returns
 * the text of the status toast.
 */
function changeHitPoints(sheet: Sheet, action: HitPointAction): Said {
  return changeWithStatus((entity) => applyHitPoints(engine(), entity, sheet.baseMaxHitPoints, action));
}

/**
 * Applies an action of the Hit dice popup as one sheet change, which writes
 * the spent hit dice and, for Spend, the hit points and the death saves
 * together (ORC-317). Returns the text of the status toast.
 */
function changeHitDice(sheet: Sheet, action: HitDiceAction): string {
  return changeWithStatus((entity) => applyHitDice(engine(), entity, sheet, action)).status;
}

/**
 * Applies an action of the Conditions and statuses box as one sheet change
 * (ORC-322). An exhaustion level of 4 can also write the hit points down
 * (ORC-323). Returns the text of the status toast.
 */
function changeConditions(sheet: Sheet, action: ConditionAction): string {
  return changeWithStatus((entity) => applyConditions(engine(), entity, sheet.baseMaxHitPoints, action)).status;
}

/**
 * Applies a rest that the user finished in its dialog as one sheet change,
 * which writes all its changes together (ORC-318). Returns the text of the
 * status toast.
 */
function rest(sheet: Sheet, action: RestAction): string {
  return changeWithStatus((entity) => applyRest(engine(), entity, sheet, action)).status;
}

/**
 * Casts a spell from the Spells panel as one sheet change, which spends the
 * slot and sets the concentration mark together (ORC-320). Returns the text
 * of the status toast, and what the cast changed for its Undo button (ORC-502).
 */
function castSpell(sheet: Sheet, action: CastAction): Said {
  return changeWithStatus((entity) => applyCast(engine(), entity, sheet, action));
}

/** Undoes the last cast as one sheet change (ORC-502). Returns the text of the status toast. */
function undoCast(sheet: Sheet, undo: CastUndo): string {
  return changeWithStatus((entity) => applyCastUndo(engine(), entity, sheet, undo)).status;
}

/** Writes the death save counts as a sheet change: it saves at once (ORC-315). */
function changeDeathSaves(saves: DeathSaves) {
  useCharacter.getState().sheetChange((entity) => setDeathSaves(engine(), entity, saves));
}

/** Sets inspiration or removes it as a sheet change: it saves at once (ORC-324). */
function changeInspiration(on: boolean) {
  useCharacter.getState().sheetChange((entity) => setInspiration(engine(), entity, on));
}

/**
 * Writes the spent uses of a feature or of a resource count by its id as a sheet change: it saves at once (ORC-316,
 * ORC-467, ORC-469). The features and the resource counts of the sheet are for the move of a record saved before
 * ORC-467 (spent.ts).
 */
function changeUses(sheet: Sheet, id: string, spent: number) {
  useCharacter.getState().sheetChange((entity) => setFeatureSpent(engine(), entity, sheetSpentFeatures(sheet), id, spent));
}

/** Writes the ids of the closed entries of "Features & traits" as a sheet change: it saves with the character (ORC-473). */
function changeClosed(ids: readonly string[]) {
  useCharacter.getState().sheetChange((entity) => setClosedIds(engine(), entity, ids));
}

/** Writes the organization of "Features & traits" as a sheet change: it saves with the character (ORC-474). */
function changeOrganization(next: Organization) {
  useCharacter.getState().sheetChange((entity) => setOrganization(engine(), entity, next));
}

/**
 * What a toast of the sheet keeps with its text: the concentration note, the undo of a cast, the undo of a change of an
 * item (a remove, a Use, the way back to the source of the uses) as one sheet change, and the added item.
 */
type StatusParts = { note?: ConcentrationNote; undo?: CastUndo; itemUndo?: () => void; item?: string };

function SheetPage() {
  // The closed entries and the organization of "Features & traits" are in the record (ORC-473, ORC-474).
  const entity = useCharacter((state) => state.entity);
  // The items of the character, for the Inventory popup (ORC-556).
  const inventory = useInventory();
  const content = useCharacterContent();
  const closed = useMemo(() => (entity === null ? [] : closedIds(entity)), [entity]);
  const organized = useMemo(() => (entity === null ? {} : organization(entity)), [entity]);
  // Why an export failed shows under the action row, so the row keeps its one line. It belongs to the character it came from.
  const { id: openId } = useParams();
  const [exported, setExported] = useState<{ id: string; message: string | null } | null>(null);
  const exportMessage = exported !== null && exported.id === openId ? exported.message : null;
  // The Spells panel (ORC-285): open or not, and the spell it opened at. It is not in the URL, so a reload shows the sheet.
  // The spell stays while the panel closes, so the panel does not change during its close.
  const [spells, setSpells] = useState<{ open: boolean; at?: SpellRef }>({ open: false });
  // The status toast of the sheet (ORC-326): what the last action changed, also a cast in the Spells panel. It starts
  // empty, and it belongs to its character. Each action gives the text a new key, so that the toast shows a text that
  // is the same as the last one again, and a screen reader reads it again. The concentration note comes with Damage;
  // the next action, or its Dismiss button, removes it (ORC-322).
  // A refusal (ORC-486), for example an empty Amount field, shows on the danger red and keeps the note of the last action.
  // The text of a cast keeps what the cast changed, for its Undo button (ORC-502), and the text of the remove of an item
  // keeps the item (ORC-558). Each other action takes it away.
  const [status, setStatus] = useState<{ id: string | undefined; text: string; key: number; refused?: boolean } & StatusParts>({
    id: undefined,
    text: "",
    key: 0,
  });
  const statusText = status.id === openId ? status.text : "";
  const noUndo = { undo: undefined, itemUndo: undefined, item: undefined };
  // The undo and the item of the toast stay only while the toast of this character shows its text.
  const { undo: castUndo, itemUndo, item: statusItem } = statusText !== "" ? status : noUndo;
  const say = (text: string, parts: StatusParts = {}) => setStatus((last) => ({ id: openId, text, key: last.key + 1, ...parts }));
  const refuse = (text: string) => setStatus((last) => ({ ...last, ...noUndo, id: openId, text, key: last.key + 1, refused: true }));
  // A change of the spent slots keeps the text of the toast, but it is the next action, so it takes the note and the
  // undo away.
  const dropNote = () => setStatus((last) => ({ ...last, ...noUndo, note: undefined }));
  // A rest dialog covers the sheet: its status text hides, and the concentration note stays (ORC-486).
  const hideText = () => setStatus((last) => ({ ...last, ...noUndo, id: openId, text: "", key: last.key + 1, refused: false }));
  const spend = (sheet: Sheet, group: SlotGroup, spent: number) => {
    spendSlots(sheet, group, spent);
    dropNote();
  };
  return (
    <OpenCharacter
      inventory={inventory}
      actions={(id, sheet) => (
        <>
          {/* The text of the last action hides when a rest dialog opens, so it does not cover Finish (ORC-486). */}
          <RestButton sheet={sheet} onOpen={hideText} onRest={(action) => say(rest(sheet, action))} onRefusal={refuse} />
          <ButtonLink icon="pencil" render={<Link to={`/build/${id}`} />}>
            Edit
          </ButtonLink>
          <ExportCharacter id={id} label="Export" variant="ghost" onMessage={(message) => setExported({ id, message })} />
        </>
      )}
    >
      {(id, sheet) => (
        <>
          <ExportMessageLine message={exportMessage} className="mb-4" />
          <OpenCharacterGaps characterName={sheet.name ?? UNNAMED} />
          {/* The sheet and the Spells panel change the spent slots with the same handler, so they show the same state (ORC-286). */}
          <CharacterSheet
            sheet={sheet}
            characterId={id}
            inventory={inventory}
            onSpendSlots={(group, spent) => spend(sheet, group, spent)}
            onOpenSpells={(at) => setSpells({ open: true, at })}
            play={{
              status: statusText,
              statusKey: status.key,
              statusRefused: status.refused,
              // The Undo of a change of an item has no text of its own: the item is back as it was.
              onUndo: castUndo
                ? () => say(undoCast(sheet, castUndo))
                : itemUndo &&
                  (() => {
                    itemUndo();
                    say("");
                  }),
              concentrationNote: status.id === openId ? status.note : undefined,
              onDismissNote: dropNote,
              onRefusal: refuse,
              onHitPoints: (action) => {
                const { status: text, note } = changeHitPoints(sheet, action);
                say(text, { note });
              },
              onHitDice: (action) => say(changeHitDice(sheet, action)),
              // A change of the circles is the next action, so it takes the text of the last one away.
              onDeathSaves: (saves) => {
                changeDeathSaves(saves);
                say("");
              },
              onUses: (id, spent) => {
                changeUses(sheet, id, spent);
                say("");
              },
              // A cost button spends from the count of its resource; from an Unlimited resource it only says so (ORC-469).
              // A slot cost spends one slot with the slot write of a cast (ORC-470).
              onCost: (cost) => {
                if ("slot" in cost) return say(changeWithStatus((entity) => applySlotCost(engine(), entity, sheet, cost)).status);
                if (cost.spent !== null) changeUses(sheet, cost.id, cost.spent);
                say(cost.status);
              },
              onConditions: (action) => say(changeConditions(sheet, action)),
              onInspiration: (on) => {
                changeInspiration(on);
                say("");
              },
              // The writes of the items need the info of the Inventory: until it loads, the Armor Class box is not a button.
              // The toast is the toast of an armor swap, or none (inventory.md "Equip and Attune").
              onAcPick: inventory ? (pick) => say(changeWornPair(content, inventory, pick)) : undefined,
              onEquip: inventory ? (item, on) => say(changeEquipped(content, inventory, item, on)) : undefined,
              // The quantity and the notes have no toast; a remove says so, with Undo (inventory.md "Remove an item").
              onQuantity: (item, quantity) => {
                changeQuantity(item, quantity);
                say("");
              },
              onNotes: (item, notes) => {
                changeNotes(item, notes);
                say("");
              },
              onRemove: (item) => {
                const removed = removeInventoryItem(content, item);
                if (removed) say(removed.status, { itemUndo: () => undoItemRemove(removed.undo) });
              },
              // A Use and the way back to the source say so, with Undo; a save of the uses form says so (inventory.md "The uses form").
              onUseItem: (item) => {
                const used = spendConsumable(item);
                if (used) say(used.status, { itemUndo: used.undo });
              },
              onItemUses: (item, change) => say(changeItemUses(item, change)),
              onItemUsesBack: (item) => {
                const back = itemUsesBack(item);
                say(back.status, { itemUndo: back.undo });
              },
              // An add says so; the toast of a custom item has "Open" (inventory.md "Add an item").
              onAddItem: (option, had) => say(addInventoryOption(content, option, had)),
              onAddCustom: (fields) => {
                const added = addCustomInventoryItem(fields);
                say(added.status, { item: added.identity });
              },
              onChangeCustom: (item, fields) => {
                changeCustomInventoryItem(item, fields);
                say("");
              },
              statusItem,
              // A chevron changes the view, not the play state, so the toast keeps its text.
              closed,
              onClosed: changeClosed,
              organization: organized,
              onOrganization: changeOrganization,
            }}
          />
          {sheet.spellcasting && (
            <SpellsPanel
              open={spells.open}
              onOpenChange={(open) => setSpells((current) => ({ ...current, open }))}
              spellcasting={sheet.spellcasting}
              classes={sheet.classes}
              at={spells.at}
              builderHref={`/build/${openId}#${stepHash(SPELLS_STEP)}`}
              onSpendSlots={(group, spent) => spend(sheet, group, spent)}
              onPrepare={prepareSpell}
              concentration={sheet.concentration}
              onCast={(action) => {
                const { status: text, undo } = castSpell(sheet, action);
                say(text, { undo });
              }}
              uses={featureUses(sheet)}
            />
          )}
        </>
      )}
    </OpenCharacter>
  );
}

/** The old path of the Review interactivity page, content/review-uses/:pack, goes to the new path (ORC-547). */
function OldReviewPath() {
  const { pack = "" } = useParams();
  return <Navigate to={reviewUsesPath(pack)} replace />;
}

/**
 * The builder. The hash of the URL names the step, `#spells` (stepHash), and each change of step is an entry of the
 * browser history, so Back and Forward move between the steps (ORC-434). The old `?step=Spells` still opens its step.
 * Its last step links to the sheet.
 */
function BuildPage() {
  const [params] = useSearchParams();
  const { pathname, hash } = useLocation();
  const navigate = useNavigate();
  // A value that names no step gives the step that opens, which then takes its place in the URL.
  const step = stepFromUrl(hash) ?? stepFromUrl(params.get("step"));
  const onStepChange = useCallback(
    (to: StepName, replace: boolean) => navigate({ pathname, search: "", hash: stepHash(to) }, { replace }),
    [navigate, pathname],
  );
  return (
    <OpenCharacter
      actions={(id) => (
        <ButtonLink icon="check" render={<Link to={`/sheet/${id}`} />}>
          Done
        </ButtonLink>
      )}
    >
      {(id) => <Builder step={step} onStepChange={onStepChange} sheetLink={<Link to={`/sheet/${id}`} />} />}
    </OpenCharacter>
  );
}

/** The lazy route of a page of Compendium.tsx. */
/** The title of the Characters page: its h1 and its tab title. */
const CHARACTERS = "Characters";

const compendium = (name: "CompendiumLayout" | "TypeList" | "Entry") => () =>
  import("../compendium/Compendium.tsx").then((pages) => ({ Component: pages[name] }));

/**
 * The handle of a page route: the width of the page (ORC-428, docs/design/theme.md "Page widths"), and the fixed title
 * of the page for the browser tab, its h1 (ORC-512, "The title of the browser tab"). A page with a title from its data
 * gives it with usePageTitle.
 */
const page = (width: PageHandle["width"], title?: string): PageHandle => ({ width, title });

export const routes: RouteObject[] = [
  {
    element: <AppShell />,
    children: [
      // A page that fails shows PageError in the shell (ORC-544). An old tab asks for the lazy file of a page after a
      // deploy removed it; PageError then reloads the tab.
      {
        errorElement: <PageError />,
        children: [
          { index: true, element: <Home />, handle: page("text") },
          {
            path: "characters",
            handle: page("standard", CHARACTERS),
            element: (
              <>
                <h1 className={PAGE_TITLE}>{CHARACTERS}</h1>
                <CharacterActions />
                <div className="mt-6">
                  <CharacterList />
                </div>
              </>
            ),
          },
          { path: "import", element: <ImportPage />, handle: page("text", "Import") },
          { path: "import/dmv", element: <DmvExporter />, handle: page("text", "Moving from Dungeon Master's Vault") },
          { path: "content", element: <MyContent />, handle: page("standard", "My Content") },
          { path: "content/pack/:pack", element: <PackPage />, handle: page("standard") },
          { path: "preferences", element: <Preferences />, handle: page("text", "Preferences") },
          ...["content/new/:type", "content/edit/:type/:key", "content/edit/:type/:pack/:key"].map((path) => ({
            path,
            handle: page("text"),
            element: (
              <EngineGate>
                <HomebrewBuilder />
              </EngineGate>
            ),
          })),
          {
            path: "content/review-interactivity/:pack",
            handle: page("text"),
            element: (
              <EngineGate>
                <ReviewUses />
              </EngineGate>
            ),
          },
          { path: "content/review-uses/:pack", handle: page("text"), element: <OldReviewPath /> },
          {
            path: "sheet/:id",
            handle: page("standard"),
            element: (
              <EngineGate>
                <SheetPage />
              </EngineGate>
            ),
          },
          {
            path: "build/:id",
            handle: page("full"),
            element: (
              <EngineGate>
                <BuildPage />
              </EngineGate>
            ),
          },
          // The Compendium (ORC-391): its code, the index and the SRD files are chunks of their own, which load only when a
          // Compendium page opens.
          {
            path: "compendium",
            lazy: compendium("CompendiumLayout"),
            children: [
              {
                index: true,
                handle: page("text", "Compendium"),
                lazy: () => import("../compendium/CompendiumHome.tsx").then(({ CompendiumHome }) => ({ Component: CompendiumHome })),
              },
              // The spells table has eight columns, so it takes the full column; the other lists are standard.
              { path: ":type", handle: page(({ type }) => (type === "spells" ? "full" : "standard")), lazy: compendium("TypeList") },
              { path: ":type/srd/:key", handle: page("text"), lazy: compendium("Entry") },
              { path: ":type/pack/:pack/:key", handle: page("text"), lazy: compendium("Entry") },
            ],
          },
          // The 2024 rules preview (ORC-238, ORC-308). Its own chunk; the page checks the flag of the preview.
          {
            path: "dev/2024",
            handle: page("standard"),
            lazy: () => import("../components/Dev2024Sheet.tsx").then(({ Dev2024Sheet }) => ({ Component: Dev2024Sheet })),
          },
          // The gallery of the UI package (ORC-417), with the item view of the app (ORC-555). Its own chunk; Preferences has
          // the only link to it.
          {
            path: "dev/ui",
            handle: page("full", "UI gallery"),
            lazy: () => import("../items/item-view-gallery.tsx").then(({ GalleryPage }) => ({ Component: GalleryPage })),
          },
          {
            path: "*",
            handle: page("text"),
            element: <PageNotFound />,
          },
        ],
      },
    ],
  },
];
