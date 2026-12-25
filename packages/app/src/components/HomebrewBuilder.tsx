// The homebrew builder (ORC-74), as the old app's builder pages
// (views.cljs builder-page): one item's form, checked by its type's
// validator at each change, saved into the pack its option source names,
// or, for a type stored outside packs, by the type's own save. Each type
// with a form plugs in a BuilderType (builders/fields.tsx).

import { isStoredMap, itemAt, optionKeyOf, tag, untag } from "@orc-alchemy/engine/2014/stored";
import { Autocomplete, Button, ButtonLink, FieldLabel, SectionHeadings } from "@orc-alchemy/ui";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router";
import { PAGE_TITLE } from "../compendium/entry-parts.tsx";
import { TYPES } from "../compendium/index.ts";
import { entryPath } from "../compendium/list.ts";
import { DEFAULT_PACK, magicItemKey, magicItemName, OPTION_PACK } from "../engine/content.ts";
import { flash } from "../state/flash.ts";
import { restorePacks, useHomebrew } from "../state/homebrew.ts";
import { type FormDraft, magicItemDraftId, newDraftId, packItemDraftId } from "../storage/form-drafts.ts";
import { type PackRecord, packName } from "../storage/packs.ts";
import { backgroundBuilder } from "./builders/BackgroundForm.tsx";
import { boonBuilder } from "./builders/BoonForm.tsx";
import { classBuilder } from "./builders/ClassForm.tsx";
import { FormProblems, useCheckedRecord, useShownProblems } from "./builders/checked-form.tsx";
import { featBuilder } from "./builders/FeatForm.tsx";
import type { BuilderType, ItemRecord, Problem } from "./builders/fields.tsx";
import { invocationBuilder } from "./builders/InvocationForm.tsx";
import { languageBuilder } from "./builders/LanguageForm.tsx";
import { magicItemBuilder } from "./builders/MagicItemForm.tsx";
import { monsterBuilder } from "./builders/MonsterForm.tsx";
import { raceBuilder } from "./builders/RaceForm.tsx";
import { selectionBuilder } from "./builders/SelectionForm.tsx";
import { spellBuilder } from "./builders/SpellForm.tsx";
import { subclassBuilder } from "./builders/SubclassForm.tsx";
import { subraceBuilder } from "./builders/SubraceForm.tsx";
import { useDraftRead, useFormDraft } from "./form-draft.tsx";
import { useLeaveGuard } from "./leave-guard.tsx";
import { NotFound } from "./NotFound.tsx";
import { usePageTitle } from "./page-title.ts";
import { usePhoneTaps } from "./phone-taps.ts";

/**
 * The types that have a form, by the name in the routes /content/new/:type
 * and /content/edit/:type/:pack/:key, or /content/edit/:type/:key for a
 * type stored outside packs.
 */
export const BUILDERS: Record<string, BuilderType> = {
  spell: spellBuilder,
  monster: monsterBuilder,
  race: raceBuilder,
  subrace: subraceBuilder,
  class: classBuilder,
  subclass: subclassBuilder,
  magicItem: magicItemBuilder,
  background: backgroundBuilder,
  feat: featBuilder,
  language: languageBuilder,
  invocation: invocationBuilder,
  boon: boonBuilder,
  selection: selectionBuilder,
};

/**
 * The address of the homebrew form of a pack item of the content type, with the pack and the key of the item in the
 * pack, or undefined for a type with no form.
 */
export function editPath(contentType: string, pack: string, key: string): string | undefined {
  const builder = Object.keys(BUILDERS).find((name) => BUILDERS[name].contentType === contentType);
  return builder && `/content/edit/${builder}/${encodeURIComponent(pack)}/${encodeURIComponent(key)}`;
}

/** The address of the form of a homebrew magic item, which is in no pack, by its key. */
export const magicItemEditPath = (key: string) => `/content/edit/magicItem/${encodeURIComponent(key)}`;

/** The address of the page of a pack on My Content (ORC-423). */
export const packPath = (pack: string) => `/content/pack/${encodeURIComponent(pack)}`;

/** The router state of a form that opens from the Edit button of a Compendium entry: the address of the entry. */
export interface FromEntry {
  entry: string;
}

/** The router state of a form that opens from the page of a pack (ORC-423): the stored name of the pack. */
export interface FromPack {
  pack: string;
}

/** The page: a new item of the route's type, or the stored item at its pack and key. */
export function HomebrewBuilder() {
  const { type = "", pack, key } = useParams();
  const builder = BUILDERS[type];
  const packs = useHomebrew((state) => state.packs);
  const [restore, setRestore] = useState<{ done: boolean; error: string | null }>({ done: false, error: null });
  // The draft of the form (ORC-514), read in the same wait as the packs.
  const draftId = draftIdOf(type, builder, pack, key);
  const { done: draftRead, draft: opened } = useDraftRead(draftId);
  const draft = { id: draftId, opened };

  useEffect(() => {
    restorePacks().then(
      () => setRestore({ done: true, error: null }),
      (e) => setRestore({ done: true, error: `The stored homebrew could not be read from this browser: ${e instanceof Error ? e.message : String(e)}` }),
    );
  }, []);

  if (builder === undefined) return <FormNotFound text="There is no form for this content type" />;
  if (restore.error !== null) return <p role="alert">{restore.error}</p>;
  if (!restore.done || !draftRead) return <p role="status">Reading the stored homebrew…</p>;
  if (key === undefined)
    return (
      <BuilderForm key={draftId} builder={builder} initial={builder.save ? builder.empty : { ...builder.empty, [OPTION_PACK]: DEFAULT_PACK }} draft={draft} />
    );
  if (builder.save) {
    const item = builder.load(key);
    if (item === undefined) return <FormNotFound text={`There is no ${builder.one} ${key}`} />;
    return <BuilderForm key={draftId} builder={builder} initial={item} editing={key} draft={draft} />;
  }
  if (pack === undefined) return <FormNotFound text={`There is no ${builder.one} ${key}`} />;
  const stored = packs.find((p) => p.id === pack);
  const item = stored && itemAt(stored.plugin, tag(builder.contentType), tag(key));
  if (!isStoredMap(item)) return <FormNotFound text={`There is no ${builder.one} ${key} in the pack ${pack}`} />;
  // The item saves back into its pack, unless the option source changes.
  return <BuilderForm key={draftId} builder={builder} initial={{ ...item, [OPTION_PACK]: pack }} editing={key} draft={draft} />;
}

/**
 * The id of the draft of the form at the address. A type stored outside packs is the custom magic item, the one type
 * with its own save. A route with no pack or no type finds no item, so its id only has to be an id.
 */
function draftIdOf(type: string, builder: BuilderType | undefined, pack: string | undefined, key: string | undefined): string {
  if (key === undefined) return newDraftId(type);
  if (builder?.save) return magicItemDraftId(key);
  return packItemDraftId(pack ?? "", builder?.contentType ?? type, key);
}

/** The page for a form that has nothing to show, with the Back button to My Content. */
function FormNotFound({ text }: { text: string }) {
  return <NotFound heading={text} to="/content" back="Back to My Content" />;
}

/** Where a form goes back to: the entry or the pack that it opened from, or My Content. */
function backOf(from: string | undefined, fromPack: PackRecord | undefined, fromPackId: string | undefined): { to: string; label: string } {
  if (from !== undefined) return { to: from, label: "Back to the entry" };
  if (fromPackId === undefined) return { to: "/content", label: "Back to My Content" };
  return { to: packPath(fromPackId), label: `Back to ${fromPack ? packName(fromPack) : fromPackId}` };
}

/**
 * The problem of a save that would replace another item (ORC-489): the pack has an item with the key of this one, and
 * it is not the item that the form opened. Without it, the save of a new "Fire Pop" replaces a stored Fire Pop.
 */
function useTakenName(builder: BuilderType, optionPack: string, opened: { pack: unknown; key?: string }): (item: ItemRecord) => Problem[] {
  const plugin = useHomebrew((state) => state.packs.find((p) => p.id === optionPack)?.plugin);
  const { contentType, one } = builder;
  const { pack, key } = opened;
  return useCallback(
    (item: ItemRecord) => {
      const itemKey = item[tag("key")];
      if (contentType === undefined || plugin === undefined || typeof itemKey !== "string") return [];
      if (pack === optionPack && untag(itemKey) === key) return [];
      if (itemAt(plugin, tag(contentType), itemKey) === undefined) return [];
      return [{ path: ["name"], text: `This pack already has a ${one} with this name.` }];
    },
    [contentType, one, plugin, optionPack, pack, key],
  );
}

/**
 * The form of a new item, or, with editing, of the stored item with that key. Save and Cancel return to My Content, to
 * the page of the pack that the form opened from (ORC-423), or to the Compendium entry that the form opened from
 * (ORC-400). Save then opens the entry of the saved item, at a new
 * address when the save changes its key or its pack. After a save, the status toast of the page that opens says so
 * (ORC-489). The form keeps a draft of its changes (ORC-514): `draft` has its id and the draft as read at open.
 */
function BuilderForm({
  builder,
  initial,
  editing,
  draft,
}: {
  builder: BuilderType;
  initial: ItemRecord;
  editing?: string;
  draft: { id: string; opened: FormDraft | undefined };
}) {
  const { one, fields, Form } = builder;
  const navigate = useNavigate();
  const state = useLocation().state as Partial<FromEntry & FromPack> | null;
  const from = state?.entry;
  const fromPack = state?.pack;
  const packs = useHomebrew((state) => state.packs);
  const packNames = useMemo(() => packs.map((p) => p.id), [packs]);
  const formDraft = useFormDraft(draft.id, draft.opened, initial, { one, isNew: editing === undefined });
  const { record, setRecord } = formDraft;
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // A blank option source is the default pack, as the old field's placeholder shows.
  const typedPack = String(record[OPTION_PACK] ?? "").trim();
  const optionPack = typedPack || DEFAULT_PACK;
  // A type stored outside packs has no option source.
  const outside = builder.save !== undefined;
  const taken = useTakenName(builder, optionPack, { pack: initial[OPTION_PACK], key: editing });
  const check = useCallback((item: ItemRecord) => [...(builder.check?.(item, editing) ?? []), ...taken(item)], [builder, editing, taken]);
  const { problems, item, ok, changed } = useCheckedRecord(builder, record, initial, { optionPack: outside ? undefined : optionPack, check });
  const form = useRef<HTMLFormElement>(null);
  // A field shows its problem after the user changes it, thus the changes of a draft show none at open (ORC-514).
  const gate = useShownProblems(problems, record, formDraft.start, form);
  // Leaving a changed form asks first (ORC-211), because Leave drops the changes and their draft. A reload warns only
  // while a change is not in the draft yet (ORC-514).
  const guard = useLeaveGuard(changed, `This ${one} has changes that are not saved. Leave anyway?`, {
    warn: formDraft.unwritten,
    onLeave: () => void formDraft.remove(),
  });
  const back = backOf(
    from,
    packs.find((p) => p.id === fromPack),
    fromPack,
  );
  // The type outside packs is the magic item, whose name has its own key.
  const nameOf = (item: ItemRecord) => (outside ? magicItemName(item) : String(item[tag("name")] ?? "")).trim();
  const storedName = nameOf(initial);
  // The title names the stored item; it does not change while the name field changes. It is the tab title too (ORC-512).
  const title = `${editing ? "Edit" : "New"} ${one}${editing && storedName !== "" ? `: ${storedName}` : ""}`;
  usePageTitle(title);
  // The phone taps and the bar of the forms (ORC-489, index.css).
  usePhoneTaps("forms");

  async function save() {
    setError(null);
    setSaving(true);
    try {
      if (builder.save) await builder.save(item, editing);
      else await useHomebrew.getState().saveItem(optionPack, tag(builder.contentType), item);
      guard.pass();
      await formDraft.remove();
      const name = nameOf(item) || `the ${one}`;
      flash(outside ? `Saved ${name}.` : `Saved ${name} in ${optionPack}.`);
      // From My Content, return there. From the page of a pack, open the page of the pack that has the item now. From
      // an entry, open the entry of the saved item. A pact boon has no entry, so
      // its form returns to the place that it opened from.
      // The one type outside the packs is the magic item, whose key comes from its name: a rename opens the entry at the
      // new address. A save keeps the item on or off. The entry of an item that is off is the page of an entry that is
      // not there, as for a pack item in a pack that is off.
      const type = builder.contentType && TYPES.find((t) => t.contentType === builder.contentType && t.pages !== "none");
      const key = builder.contentType && optionKeyOf(builder.contentType, item, String(item["~:key"]));
      if (from === undefined) navigate(fromPack === undefined || outside ? "/content" : packPath(optionPack));
      else if (outside) navigate(entryPath({ type: "magic-items", source: "Homebrew", key: magicItemKey(item) }));
      else navigate(type && key ? entryPath({ type: type.word, source: { pack: optionPack }, key }) : from);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      setSaving(false);
    }
  }

  return (
    <form
      ref={form}
      aria-label={`${editing ? "Edit" : "New"} ${one}`}
      // Save is always on. A save with problems shows them and saves nothing (ORC-489).
      onSubmit={(e) => {
        e.preventDefault();
        if (ok) save();
        else gate.tryNow();
      }}
      onBlur={gate.onBlur}
      // Enter in a one-line field does not save and leave the page (ORC-489). A text area keeps its new line, and a
      // button keeps its click.
      onKeyDown={(e) => {
        if (e.key === "Enter" && e.target instanceof HTMLInputElement) e.preventDefault();
      }}
      className="space-y-3"
    >
      {guard.dialog}
      {formDraft.toast}
      <ButtonLink icon="left" render={<Link to={back.to} />}>
        {back.label}
      </ButtonLink>
      <h1 className={`mt-4 ${PAGE_TITLE}`}>{title}</h1>
      {formDraft.note}
      <FormProblems problems={gate.shown} fields={fields} />
      {!outside && (
        <div>
          <FieldLabel label="Pack to save in">
            <Autocomplete
              value={String(record[OPTION_PACK] ?? "")}
              onValueChange={(pack) => setRecord({ ...record, [OPTION_PACK]: pack })}
              suggestions={packNames}
              placeholder={DEFAULT_PACK}
              openOnClick
              className="w-full max-w-[26rem]"
            />
          </FieldLabel>
          <p className="mt-1 text-[14.5px] text-ink-muted">
            {typedPack !== "" && typedPack !== DEFAULT_PACK && !packNames.includes(typedPack)
              ? "This is a new pack that will be created on save."
              : `The pack to save the ${one} in or the name of a new pack.`}
          </p>
        </div>
      )}
      <SectionHeadings level={2}>
        <Form record={record} onChange={setRecord} problems={gate.shown} />
      </SectionHeadings>
      {/* The bar stays at the foot of the window at each width, so Save is in reach from each place of a long form
          (ORC-489, index.css). A save that fails says why in the bar. */}
      <div data-form-bar="" className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <Button type="submit" variant="solid" icon="check" disabled={saving}>
          Save
        </Button>
        <ButtonLink icon="x" render={<Link to={back.to} />}>
          Cancel
        </ButtonLink>
        {gate.line}
        {error && (
          <p role="alert" className="min-w-0 basis-full text-danger sm:basis-auto">
            {error}
          </p>
        )}
      </div>
    </form>
  );
}
