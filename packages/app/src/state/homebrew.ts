// The loaded homebrew (doc 04 §Storage): the stored pack records, and the
// multi-plugin map built from them, the old app's :plugins, keyed by pack
// name; and the stored custom magic items (ORC-77). A stored pack record that
// does not read or build is quarantined: it stays in storage as it is, is not
// used, and the UI warns about it. A stored magic item record that is not
// well formed is skipped, with a warning in the console.
import { create } from "zustand";
import { applyResolutions, type Resolution } from "../engine/conflicts.ts";
import {
  type BackgroundKeyWarning,
  backgroundKeyWarnings,
  disabledInFile,
  isMap,
  itemAt,
  magicItemKey,
  withDisabledFlag,
  withItem,
  withoutDisabledFlag,
  withoutItem,
} from "../engine/content.ts";
import { CUSTOM_PACK, reservedPackMessage } from "../engine/custom.ts";
import { buildTemplate, type Content, engine, loadEngine, type ParsedOrcbrew } from "../engine/engine.ts";
import type { BundleHomebrew } from "../engine/import.ts";
import { homebrewWithoutUnknownWeapons, knownWeapons, withoutUnknownWeapons } from "../engine/unknown-weapons.ts";
import {
  deleteMagicItem,
  deletePack,
  flagsOf,
  listMagicItems,
  listPacks,
  type MagicItemRecord,
  type PackRecord,
  saveMagicItems,
  savePacks,
  shapeProblem,
} from "../storage/packs.ts";
import { forgetSkipped } from "./skipped-uses.ts";

interface HomebrewState {
  /** The stored packs that read and build, sorted by name. */
  packs: PackRecord[];
  /** The stored records not used, with why. */
  quarantined: { id: string; reason: string }[];
  /**
   * The enabled packs without their disabled items, or undefined with none,
   * so the character builds against the SRD alone. A new object only when
   * packs changes.
   */
  homebrew: Record<string, object> | undefined;
  /** The stored custom magic items that are well formed, sorted by key. */
  magicItems: MagicItemRecord[];
  /**
   * The enabled magic items' maps, or undefined with none. A new array only
   * when they change.
   */
  magicItemsOn: object[] | undefined;
  /**
   * What characters build against: homebrew and magicItemsOn, as the engine's
   * options take them. A new object only when either changes.
   */
  content: Content;
  /**
   * Names the homebrew: the enabled packs and magic items with the times
   * they last changed, or "" with none. A character summary stores it, so
   * the list page can find summaries built with other homebrew.
   */
  fingerprint: string;
  /** The last import, kept raw, with the name of its file: the UI shows its log and its conflicts. */
  lastImport: LastImport | null;
  /** An .orcbrew import that waits for a choice on each of its key conflicts, or null. */
  pending: PendingImport | null;
  /**
   * Merges an .orcbrew file's text into the stored packs, skipping invalid
   * items, or, with strict, refusing the whole file if an item is invalid. A
   * single-plugin file loads as a pack named for the file. New packs are
   * enabled. A failed import leaves the packs as they were. A file with key
   * conflicts stores nothing yet: it becomes pending, and resolveConflicts or
   * cancelImport ends it. A file with a pack named CUSTOM_PACK stores
   * nothing, and its log says why. Throws, leaving the packs as they were and
   * lastImport null, if the file has a pack named as a quarantined record,
   * or if the importer throws.
   * Needs the engine loaded.
   */
  load: (fileName: string, text: string, options?: { strict?: boolean }) => Promise<void>;
  /**
   * Merges a dmv-export bundle's packs into the stored packs, as load merges
   * a multi-plugin file, and gives each bundle pack its flags from the
   * bundle. A bundle pack without flags keeps its stored flags, or is
   * enabled when new. Its key conflicts do not make it pending: the packs
   * come from this app, so their conflicts were resolved when they were
   * loaded. Throws as load does. Needs the engine loaded.
   */
  loadBundle: (bundle: BundleHomebrew, fileName: string) => Promise<void>;
  /**
   * Applies a choice to each of the pending import's key conflicts, then
   * stores the packs as load does. The applied renames join its log. Throws,
   * and keeps the import pending, if a choice is missing or a rename fails.
   */
  resolveConflicts: (choices: Record<string, Resolution>) => Promise<void>;
  /** Drops the pending import. Nothing of it was stored. */
  cancelImport: () => void;
  /**
   * Removes a pack from storage, and forgets its skipped rows of the Review
   * uses page. It also drops a pending import: that import was read with the
   * pack in it, so applying it would store the pack again.
   */
  remove: (pack: string) => Promise<void>;
  /**
   * Stores custom magic items, each as validate.magicItem returned it, keyed
   * by magicItemKey. An item replaces a stored one with its key, and keeps
   * its stored on or off flag. A new item loads enabled.
   */
  loadMagicItems: (items: object[]) => Promise<void>;
  /** Turns a magic item on or off. Throws if it is not stored. */
  setMagicItemEnabled: (key: string, enabled: boolean) => Promise<void>;
  /** Removes a magic item from storage. */
  removeMagicItem: (key: string) => Promise<void>;
  /**
   * Stores one item, as its type's validator returned it, under its key in
   * the pack named pack. It replaces the item with that key. A pack that is
   * not stored is created, enabled. contentType is Transit-encoded. Throws,
   * and stores nothing, if the item has no key, if the pack is quarantined
   * or named CUSTOM_PACK, or if the packs do not build with the item. Needs
   * the engine loaded.
   */
  saveItem: (pack: string, contentType: string, item: object) => Promise<void>;
  /**
   * Stores items of the pack named pack in one write, each under its tagged
   * key, as saveItem stores one item: it replaces the item with that key,
   * and the packs must build with them. Each change gives the tagged content
   * type, the tagged key and the item. The Review uses page saves its rows
   * with it. Throws, and stores nothing, if the pack is named CUSTOM_PACK,
   * if it is not stored, if it is quarantined, or if the packs do not build
   * with the items. Needs the engine loaded.
   */
  saveItems: (pack: string, items: ItemChange[]) => Promise<void>;
  /** Removes a record that could not be read from storage, and its warning. */
  removeQuarantined: (id: string) => Promise<void>;
  /**
   * Removes one item from a pack, and from its disabled items. contentType
   * and key are Transit-encoded, as in disabledItems. Throws if the pack is
   * not stored.
   */
  removeItem: (pack: string, contentType: string, key: string) => Promise<void>;
  /**
   * Turns a pack on or off. Turning it on also removes the old app's off flag
   * from its data, if it has one (see packOn).
   */
  setPackEnabled: (pack: string, enabled: boolean) => Promise<void>;
  /** Gives a pack its display name (ORC-412, packName). A name of only spaces, or the stored name, removes it. */
  setPackDisplayName: (pack: string, name: string) => Promise<void>;
  /**
   * Turns an item on or off. Turning it on also removes the old app's off
   * flag from the item, if it has one (see itemOn).
   */
  setItemEnabled: (pack: string, contentType: string, key: string, enabled: boolean) => Promise<void>;
}

/** One item to store with saveItems: its tagged content type, its tagged key, and the item. */
export interface ItemChange {
  contentType: string;
  key: string;
  item: object;
}

/** One import's result without its data, and the name of the file it read. */
export type LastImport = Omit<ParsedOrcbrew, "data"> & {
  fileName: string;
  /** The names of the packs in the file. Not there for an import that did not parse. */
  packs?: string[];
  /** The backgrounds in the loaded packs, after this import, whose key is not the key of their name. Not there for an import that did not parse. */
  backgroundKeyWarnings?: BackgroundKeyWarning[];
};

/** An import held for its key conflicts: its result, and the homebrew it parsed (the stored packs with the file merged in). */
export interface PendingImport {
  /** New for each pending import, so the UI starts each one with no choices. */
  id: string;
  result: LastImport;
  homebrew: Record<string, object>;
}

interface MergeOptions {
  /** The file the text came from, for the import log. */
  fileName: string;
  /** The pack name for a single-plugin file. */
  name: string;
  flags: BundleHomebrew["flags"];
  strict?: boolean;
  /** Hold an import that has key conflicts as pending, instead of storing it. */
  askOnConflicts?: boolean;
}

export const useHomebrew = create<HomebrewState>()((set, get) => {
  let queue: Promise<unknown> = Promise.resolve();
  /** Runs a change after the ones before it, so each starts from the packs the last one left. */
  function queued<T>(change: () => Promise<T>): Promise<T> {
    const running = queue.then(change);
    queue = running.catch(() => {}); // a failed change does not stop the next
    return running;
  }

  /** Stores a changed pack and puts it in the state; change returns null when the pack is already as asked. */
  const update = (pack: string, change: (record: PackRecord) => Partial<PackRecord> | null) =>
    queued(async () => {
      const record = get().packs.find((p) => p.id === pack);
      if (record === undefined) throw new Error(`No pack named ${pack}`);
      const fields = change(record);
      if (fields === null) return;
      const changed = { ...record, ...fields, updatedAt: now() };
      await savePacks([changed]);
      set(withPacks(get().packs.map((p) => (p.id === pack ? changed : p))));
    });

  /** Stores a changed magic item and puts it in the state; change returns null when the item is already as asked. */
  const updateMagicItem = (key: string, change: (record: MagicItemRecord) => Partial<MagicItemRecord> | null) =>
    queued(async () => {
      const record = get().magicItems.find((r) => r.id === key);
      if (record === undefined) throw new Error(`No magic item with the key ${key}`);
      const fields = change(record);
      if (fields === null) return;
      const changed = { ...record, ...fields, updatedAt: now() };
      await saveMagicItems([changed]);
      set(withMagicItems(get().magicItems.map((r) => (r.id === key ? changed : r))));
    });

  /**
   * Parses .orcbrew text over the stored packs, strictly if asked, and
   * stores the packs it changes, or holds it as pending for its key
   * conflicts if asked. The import's log becomes lastImport; an import that
   * throws clears it. Runs inside queued.
   */
  async function merge(text: string, { fileName, name, flags, strict = false, askOnConflicts = false }: MergeOptions) {
    set({ lastImport: null, pending: null }); // so an error is not shown under an earlier file's log
    await restorePacks();
    const { packs } = get();
    const existing = packs.length === 0 ? undefined : pluginMap(packs);
    const { data: parsed, ...result } = engine().parseOrcbrew(text, { name, existing, strict });
    if (parsed === null) return set({ lastImport: { ...result, fileName } });
    // ORC-310: a weapon that the engine does not know stops the build. The app removes it, and the log shows the change.
    const { homebrew: data, changes: weaponChanges } = homebrewWithoutUnknownWeapons(parsed, await knownWeapons());
    const withoutData = { ...result, log: { ...result.log, changes: [...result.log.changes, ...weaponChanges] } };
    // data holds the stored packs too, and the engine's result does not name the packs of the file, so the
    // file is read once more alone for their names. That takes about 90 ms for 1,200 features.
    const lastImport = {
      ...withoutData,
      fileName,
      packs: existing === undefined ? Object.keys(data) : Object.keys(engine().parseOrcbrew(text, { name }).data ?? {}),
    };
    // A character's own content builds as the pack CUSTOM_PACK (ORC-133), so no stored pack can have the name.
    if (CUSTOM_PACK in data) return set({ lastImport: refused(lastImport, reservedPackMessage()) });
    checkQuarantine(data);
    if (askOnConflicts && lastImport.conflicts.length > 0) return set({ pending: { id: crypto.randomUUID(), result: lastImport, homebrew: data } });
    await store(data, flags, lastImport);
  }

  /** The import's result when nothing of it is stored, with the reason as an error of its log. */
  function refused(lastImport: LastImport, reason: string): LastImport {
    const { log } = lastImport;
    return {
      ...lastImport,
      success: false,
      log: { ...log, message: "Nothing was loaded from the file.", errors: [...log.errors, reason] },
      conflicts: [],
      packs: [],
    };
  }

  /** Throws if the homebrew has a pack named as a quarantined record. */
  function checkQuarantine(data: Record<string, object>) {
    const blocked = get().quarantined.find((q) => q.id in data);
    if (blocked) {
      throw new Error(`A stored pack named ${blocked.id} could not be read; it is kept as it is, so a pack of that name cannot be loaded.`);
    }
  }

  /**
   * Stores the packs of the homebrew that differ from the stored ones, and
   * makes lastImport the import's result, with the background key warnings
   * of the loaded packs. A changed pack takes its flags from
   * flags, or keeps its stored ones, or is enabled when new.
   */
  async function store(data: Record<string, object>, flags: BundleHomebrew["flags"], lastImport: LastImport) {
    const { packs } = get();
    const changed = Object.entries(data).flatMap(([id, plugin]): PackRecord[] => {
      const stored = packs.find((p) => p.id === id);
      const { enabled, disabledItems } = flags[id] ?? stored ?? { enabled: true, disabledItems: [] };
      const displayName = flags[id]?.displayName ?? stored?.displayName; // flags of before ORC-412 have no name
      if (
        stored !== undefined &&
        JSON.stringify(stored.plugin) === JSON.stringify(plugin) &&
        stored.enabled === enabled &&
        stored.displayName === displayName &&
        JSON.stringify(stored.disabledItems) === JSON.stringify(disabledItems)
      ) {
        return [];
      }
      return [{ id, rules: "2014", enabled, disabledItems, ...(displayName !== undefined && { displayName }), plugin, updatedAt: now() }];
    });
    // From every loaded pack, not only the changed ones: a file that is loaded again changes nothing and must still warn.
    lastImport = { ...lastImport, backgroundKeyWarnings: Object.entries(data).flatMap(([id, plugin]) => backgroundKeyWarnings(id, plugin)) };
    if (changed.length === 0) return set({ lastImport });
    await savePacks(changed);
    set({ ...withPacks([...packs.filter((p) => !changed.some((c) => c.id === p.id)), ...changed]), lastImport });
  }

  /**
   * Stores the items in the pack, and creates the pack, enabled, if it is
   * not stored. Throws, and stores nothing, if the pack is quarantined or the
   * packs do not build with the items. what names the items in the error.
   * Runs inside queued.
   */
  async function putItems(pack: string, items: ItemChange[], what: string) {
    checkPackName(pack);
    checkQuarantine({ [pack]: {} });
    const { packs } = get();
    const stored: Omit<PackRecord, "updatedAt"> = packs.find((p) => p.id === pack) ?? { id: pack, rules: "2014", enabled: true, disabledItems: [], plugin: {} };
    const plugin = items.reduce((result, { contentType, key, item }) => withItem(result, contentType, key, item), stored.plugin);
    const changed: PackRecord = { ...stored, plugin, updatedAt: now() };
    const others = packs.filter((p) => p.id !== pack);
    const reason = buildProblem(pluginMap([...others, changed]));
    if (reason !== null) throw new Error(`The engine could not build the packs with ${what}: ${reason}`);
    await savePacks([changed]);
    set(withPacks([...others, changed]));
  }

  return {
    packs: [],
    quarantined: [],
    homebrew: undefined,
    magicItems: [],
    magicItemsOn: undefined,
    content: { homebrew: undefined },
    fingerprint: "",
    lastImport: null,
    pending: null,
    load: (fileName, text, { strict } = {}) =>
      queued(() => merge(text, { fileName, name: fileName.replace(/\.orcbrew$/i, ""), flags: {}, strict, askOnConflicts: true })),
    // Through .orcbrew text, so the bundle's packs get the same checks as a file's.
    loadBundle: ({ homebrew, flags }, fileName) => queued(() => merge(engine().orcbrewToEdn(homebrew), { fileName, name: "dmv-export", flags })),
    resolveConflicts: (choices) =>
      queued(async () => {
        const pending = get().pending;
        if (pending === null) throw new Error("No import is waiting on its conflicts");
        const { result, homebrew } = pending;
        const { homebrew: resolved, renames } = applyResolutions(homebrew, result.conflicts, choices);
        const renamed = renames.map(({ pack, contentType, from, to }) => ({ type: "key-renamed", pack, "content-type": contentType, from, to }));
        await store(resolved, {}, { ...result, log: { ...result.log, changes: [...result.log.changes, ...renamed] }, conflicts: [] });
        set({ pending: null });
      }),
    cancelImport: () => set({ pending: null }),
    remove: (pack) =>
      queued(async () => {
        await deletePack(pack);
        forgetSkipped(pack);
        set({ ...withPacks(get().packs.filter((p) => p.id !== pack)), pending: null });
      }),
    loadMagicItems: (items) =>
      queued(async () => {
        await restorePacks();
        const stored = get().magicItems;
        const changed = new Map<string, MagicItemRecord>();
        for (const item of items) {
          const id = magicItemKey(item);
          const old = stored.find((r) => r.id === id);
          if (old !== undefined && JSON.stringify(old.item) === JSON.stringify(item)) changed.delete(id);
          else changed.set(id, { id, enabled: old?.enabled ?? true, item, updatedAt: now() });
        }
        if (changed.size === 0) return;
        await saveMagicItems([...changed.values()]);
        set(withMagicItems([...stored.filter((r) => !changed.has(r.id)), ...changed.values()]));
      }),
    setMagicItemEnabled: (key, enabled) => updateMagicItem(key, (record) => (record.enabled === enabled ? null : { enabled })),
    removeMagicItem: (key) =>
      queued(async () => {
        await deleteMagicItem(key);
        set(withMagicItems(get().magicItems.filter((r) => r.id !== key)));
      }),
    saveItem: (pack, contentType, item) =>
      queued(async () => {
        await restorePacks();
        const key = (item as Record<string, unknown>)["~:key"];
        if (typeof key !== "string") throw new Error("The item has no key");
        await putItems(pack, [{ contentType, key, item }], "this item");
      }),
    saveItems: (pack, items) =>
      queued(async () => {
        await restorePacks();
        checkPackName(pack); // before the next check, so the reserved name gets its own message
        if (!get().packs.some((p) => p.id === pack)) throw new Error(`No pack named ${pack}`);
        await putItems(pack, items, "these items");
      }),
    removeQuarantined: (id) =>
      queued(async () => {
        await deletePack(id);
        set({ quarantined: get().quarantined.filter((q) => q.id !== id) });
      }),
    removeItem: (pack, contentType, key) =>
      update(pack, ({ plugin, disabledItems }) => {
        const removed = withoutItem(plugin, contentType, key);
        if (removed === plugin) return null;
        return { plugin: removed, disabledItems: disabledItems.filter((item) => !sameItem(item, contentType, key)) };
      }),
    setPackEnabled: (pack, enabled) =>
      update(pack, (record) => {
        if (packOn(record) === enabled) return null;
        return enabled ? { enabled, plugin: withoutDisabledFlag(record.plugin) } : { enabled };
      }),
    setPackDisplayName: (pack, name) =>
      update(pack, (record) => {
        const displayName = name.trim() === "" || name.trim() === pack ? undefined : name.trim();
        return record.displayName === displayName ? null : { displayName };
      }),
    setItemEnabled: (pack, contentType, key, enabled) =>
      update(pack, (record) => {
        if (itemOn(record, contentType, key) === enabled) return null;
        const others = record.disabledItems.filter((item) => !sameItem(item, contentType, key));
        if (!enabled) return { disabledItems: [...others, [contentType, key]] };
        const item = itemAt(record.plugin, contentType, key);
        if (item === undefined || !disabledInFile(item)) return { disabledItems: others };
        return { disabledItems: others, plugin: withItem(record.plugin, contentType, key, withoutDisabledFlag(item)) };
      }),
  };
});

let restoring: Promise<void> | undefined;

/**
 * Reads the stored packs and magic items into useHomebrew once; later calls
 * return the same promise, or try again after a failed read. Loads the
 * engine to check them when there are any. Wait for it before building a
 * character to store.
 */
export function restorePacks(): Promise<void> {
  restoring ??= Promise.all([listPacks(), listMagicItems()])
    .then(async ([records, items]) => {
      if (records.length === 0 && items.length === 0) return;
      await loadEngine();
      useHomebrew.setState(withMagicItems(items.filter(wellFormedMagicItem)));
      if (records.length === 0) return;
      const shaped: PackRecord[] = [];
      const quarantined: HomebrewState["quarantined"] = [];
      for (const record of records) {
        const reason = shapeProblem(record);
        if (reason === null) shaped.push(record as PackRecord);
        else quarantined.push({ id: String((record as { id?: unknown } | null)?.id), reason });
      }
      await removeStoredUnknownWeapons(shaped);
      // One build checks them all. If it fails, the packs are added one at a time in
      // name order, and each that does not build with the ones before it is quarantined.
      let packs = shaped;
      if (shaped.length > 0 && buildProblem(pluginMap(shaped)) !== null) {
        packs = [];
        for (const pack of shaped) {
          const reason = buildProblem(pluginMap([...packs, pack]));
          if (reason === null) packs.push(pack);
          else quarantined.push({ id: pack.id, reason: `The engine could not build it: ${reason}` });
        }
      }
      useHomebrew.setState({ ...withPacks(packs), quarantined });
    })
    .catch((e) => {
      restoring = undefined;
      throw e;
    });
  return restoring;
}

/** Throws if the pack name is CUSTOM_PACK, which no stored pack can have. */
function checkPackName(pack: string) {
  if (pack === CUSTOM_PACK) throw new Error(reservedPackMessage());
}

/**
 * True if the pack is on: its own flag is on, and its data does not carry
 * the old app's off flag, which an .orcbrew file can have.
 */
export const packOn = ({ enabled, plugin }: PackRecord) => enabled && !disabledInFile(plugin);

/**
 * True if the item is on: it is not in the pack's disabled items, and it
 * does not carry the old app's off flag. contentType and key are tagged.
 */
export const itemOn = ({ plugin, disabledItems }: PackRecord, contentType: string, key: string) =>
  !disabledItems.some((item) => sameItem(item, contentType, key)) && !disabledInFile(itemAt(plugin, contentType, key));

const sameItem = ([t, k]: [string, string], contentType: string, key: string) => t === contentType && k === key;

/**
 * The packs as the old app's .orcbrew export writes them: as stored, with
 * each pack or item that is off marked with the old app's :disabled? flag.
 */
export function orcbrewHomebrew(): Record<string, object> {
  return Object.fromEntries(
    useHomebrew.getState().packs.map(({ id, enabled, plugin, disabledItems }) => {
      const flagged = disabledItems.reduce((result, [contentType, key]) => {
        const item = itemAt(result, contentType, key);
        return item === undefined ? result : withItem(result, contentType, key, withDisabledFlag(item));
      }, plugin);
      return [id, enabled ? flagged : withDisabledFlag(flagged)];
    }),
  );
}

/** The loaded packs as stored, disabled ones too, with their flags: the homebrew of a dmv-export bundle. */
export function bundleHomebrew(): BundleHomebrew {
  const { packs } = useHomebrew.getState();
  return {
    homebrew: pluginMap(packs),
    flags: Object.fromEntries(packs.map((pack) => [pack.id, flagsOf(pack)])),
  };
}

/** The multi-plugin map of these packs, as stored. */
const pluginMap = (packs: PackRecord[]) => Object.fromEntries(packs.map((p) => [p.id, p.plugin]));

/** True if the stored record is a magic item record whose item is valid; else warns, so it is skipped. */
function wellFormedMagicItem(record: unknown): record is MagicItemRecord {
  const ok =
    isMap(record) &&
    typeof record.id === "string" &&
    typeof record.enabled === "boolean" &&
    typeof record.updatedAt === "string" &&
    isMap(record.item) &&
    engine().validate.magicItem(record.item).ok;
  if (!ok) console.warn("A stored magic item is not well formed, so it is not used:", record);
  return ok;
}

/**
 * Removes the weapons that the engine does not know from the stored packs
 * (ORC-310), and stores each pack that changes. The changed records replace
 * the old ones in records. A pack imported before ORC-310 can have such
 * weapons.
 */
async function removeStoredUnknownWeapons(records: PackRecord[]) {
  const isKnown = await knownWeapons();
  const changed: PackRecord[] = [];
  records.forEach((record, i) => {
    const { plugin, changes } = withoutUnknownWeapons(record.id, record.plugin, isKnown);
    if (changes.length === 0) return;
    for (const change of changes) console.warn(`${record.id}: ${change.description}`);
    records[i] = { ...record, plugin, updatedAt: now() };
    changed.push(records[i]);
  });
  if (changed.length > 0) await savePacks(changed);
}

function buildProblem(homebrew: Record<string, object>): string | null {
  try {
    buildTemplate(homebrew);
    return null;
  } catch (e) {
    return e instanceof Error ? e.message : String(e);
  }
}

const byId = (a: { id: string }, b: { id: string }) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);

type Derived = Pick<HomebrewState, "content" | "fingerprint">;

/** packs, sorted by name so the homebrew is the same after a reload, and the homebrew built from them, with the content and fingerprint. */
function withPacks(packs: PackRecord[]): Pick<HomebrewState, "packs" | "homebrew"> & Derived {
  const sorted = [...packs].sort(byId);
  const enabled = sorted.filter(packOn);
  const homebrew = enabled.length === 0 ? undefined : Object.fromEntries(enabled.map((p) => [p.id, withoutDisabled(p)]));
  const { magicItems, magicItemsOn } = useHomebrew.getState();
  return { packs: sorted, homebrew, ...derived(sorted, homebrew, magicItems, magicItemsOn) };
}

/** The magic items, sorted by key, and the enabled ones' maps, with the content and fingerprint. */
function withMagicItems(records: MagicItemRecord[]): Pick<HomebrewState, "magicItems" | "magicItemsOn"> & Derived {
  const sorted = [...records].sort(byId);
  const on = sorted.filter((r) => r.enabled).map((r) => r.item);
  const { packs, homebrew, magicItemsOn: previous = [] } = useHomebrew.getState();
  const same = on.length === previous.length && on.every((item, i) => item === previous[i]);
  const magicItemsOn = on.length === 0 ? undefined : same ? previous : on;
  return { magicItems: sorted, magicItemsOn, ...derived(packs, homebrew, sorted, magicItemsOn) };
}

function derived(
  packs: PackRecord[],
  homebrew: HomebrewState["homebrew"],
  magicItems: MagicItemRecord[],
  magicItemsOn: HomebrewState["magicItemsOn"],
): Derived {
  const { content } = useHomebrew.getState();
  // Every change to a pack or an item, its flags included, sets its updatedAt.
  const parts = [...packs.filter(packOn).map((p) => [p.id, p.updatedAt]), ...magicItems.filter((r) => r.enabled).map((r) => ["magic-item", r.id, r.updatedAt])];
  return {
    content: content.homebrew === homebrew && content.magicItems === magicItemsOn ? content : { homebrew, magicItems: magicItemsOn },
    fingerprint: parts.length === 0 ? "" : JSON.stringify(parts),
  };
}

// Items with the old app's off flag stay in: the engine leaves them out.
const withoutDisabled = ({ plugin, disabledItems }: PackRecord): object =>
  disabledItems.reduce((result, [contentType, key]) => withoutItem(result, contentType, key), plugin);

const now = () => new Date().toISOString();
