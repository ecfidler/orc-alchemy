// The keys that an .orcbrew import has twice, or shares with the loaded
// homebrew, and a new key for each.
// Spec: docs/design/2014-engine.md ("`.orcbrew` pipeline, conflict
// settlement, and static validation"). Port of the duplicate key detection
// of import_validation.cljs and of build-conflict-list in facade.cljs.

import { nameToKey } from "../core/template.ts";
import { packEntries, unqualify } from "./content.ts";
import { plainKey, plainValue } from "./display.ts";
import { type Homebrew, isStoredKeyword, isStoredMap, untag } from "./stored.ts";
import type { ConflictSource, KeyConflict, KeyConflictReport, KeyWarning } from "./types.ts";

/** The sources of each key, by the stored content type and the stored key of the item. */
type Sources = Map<string, Map<string, ConflictSource[]>>;

function itemName(key: string, item: unknown): unknown {
  const name = isStoredMap(item) ? item["~:name"] : undefined;
  if (name !== undefined && name !== null && name !== false) return plainValue(name);
  if (!isStoredKeyword(key)) return null;
  return unqualify(untag(key)).replace(/-+$/, "").replaceAll("-", " ");
}

function sourcesOf(homebrew: Homebrew): Sources {
  const sources: Sources = new Map();
  for (const [pack, plugin] of Object.entries(homebrew)) {
    if (!isStoredMap(plugin)) continue;
    for (const { type, key, item } of packEntries(plugin)) {
      const byKey = sources.get(type) ?? new Map<string, ConflictSource[]>();
      sources.set(type, byKey);
      const source = { source: plainKey(pack), name: itemName(key, item) };
      const same = byKey.get(key);
      if (same === undefined) byKey.set(key, [source]);
      else same.push(source);
    }
  }
  return sources;
}

/**
 * The keys that more than one of the packs of the file have, and the keys
 * that a loaded pack of another name has too.
 */
export function findKeyConflicts(imported: Homebrew, existing: Homebrew | undefined): KeyConflictReport {
  const report: KeyConflictReport = { "internal-conflicts": [], "external-conflicts": [] };
  const loaded = existing === undefined ? undefined : sourcesOf(existing);
  for (const [type, byKey] of sourcesOf(imported)) {
    const contentType = untag(type);
    for (const [key, sources] of byKey) {
      const conflict = { key: plainKey(key), "content-type": contentType, "content-type-name": unqualify(contentType) };
      if (sources.length > 1) report["internal-conflicts"].push({ ...conflict, sources });
      const other = loaded?.get(type)?.get(key)?.[0];
      if (other === undefined) continue;
      for (const { source, name } of sources) {
        if (source === other.source) continue;
        report["external-conflicts"].push({
          ...conflict,
          "import-source": source,
          "import-name": name,
          "existing-source": other.source,
          "existing-name": other.name,
        });
      }
    }
  }
  return report;
}

/** Each conflict of a report as a warning for the user. */
export function keyWarnings(report: KeyConflictReport): KeyWarning[] {
  const internal = report["internal-conflicts"].map((conflict): KeyWarning => {
    const packs = conflict.sources.map(({ source }) => source).join(", ");
    return {
      type: "internal-duplicate",
      severity: "warning",
      message: `Duplicate ${conflict["content-type-name"]} key :${unqualify(conflict.key)} found in: ${packs}`,
    };
  });
  const external = report["external-conflicts"].map((conflict): KeyWarning => {
    const imported = `"${conflict["import-name"] ?? ""}" from ${conflict["import-source"]}`;
    const loaded = `"${conflict["existing-name"] ?? ""}" from ${conflict["existing-source"]}`;
    return {
      type: "external-duplicate",
      severity: "warning",
      key: conflict.key,
      "content-type-name": conflict["content-type-name"],
      message: `Key :${unqualify(conflict.key)} (${conflict["content-type-name"]}) conflicts: ${imported} vs ${loaded}`,
    };
  });
  return [...internal, ...external];
}

/** A new key for an item, with its pack in it: "artificer" of "Kibbles' Tasty" gives "artificer-kibbles-tasty". */
export const suggestedKey = (key: string, pack: string): string => `${unqualify(key)}-${nameToKey(pack)}`;

/** Each conflict of a report with the keys that would settle it. */
export function conflictList(report: KeyConflictReport): KeyConflict[] {
  const internal = report["internal-conflicts"].map((conflict, i): KeyConflict => {
    const renames = conflict.sources.map(({ source }) => ({ source, "new-key": suggestedKey(conflict.key, source) }));
    return { id: `internal-${i}`, type: "internal", ...conflict, "suggested-renames": renames };
  });
  const external = report["external-conflicts"].map(
    (conflict, i): KeyConflict => ({
      id: `external-${i}`,
      type: "external",
      ...conflict,
      "suggested-new-key": suggestedKey(conflict.key, conflict["import-source"]),
    }),
  );
  return [...internal, ...external];
}
