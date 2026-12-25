// What the tests of the .orcbrew pipeline share: the fixtures, and a form of
// a result that does not depend on the order of a Clojure map.

import { existsSync, readdirSync, readFileSync } from "node:fs";
import type { StoredMap } from "./stored.ts";

const DIR = new URL("../../../../fixtures/orcbrew/", import.meta.url);

/** The text of a fixture. */
export const read = (name: string): string => readFileSync(new URL(name, DIR), "utf8");

export const FIXTURES: readonly string[] = readdirSync(DIR).filter((name) => name.endsWith(".orcbrew"));

/** A private export of the owner, which is not in the repository. A test can show its counts, and not its content. */
export const PRIVATE = "private/all-content3.orcbrew";
export const HAS_PRIVATE = existsSync(new URL(PRIVATE, DIR));

/** A copy with the keys of each object, and the items of each Transit set, in order. */
export function sorted(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(sorted);
  if (typeof value !== "object" || value === null) return value;
  const entries = Object.entries(value).map(([key, item]) => [key, key === "~#set" ? bySortedText(item as unknown[]) : sorted(item)] as const);
  return Object.fromEntries(entries.sort(([a], [b]) => (a < b ? -1 : 1)));
}

/** Each item as text, in order. */
export const bySortedText = (items: readonly unknown[]) => items.map((item) => JSON.stringify(sorted(item))).sort();

/** The body of the old server's GET /dnd/5e/items: the custom magic items of a user. */
export const CUSTOM_ITEMS_EDN = readFileSync(new URL("../magic-items/custom-items.edn", DIR), "utf8");

/** A folder of fixture characters. */
export type CharacterFolder = "characters" | "legacy" | "corpus";

const strictUrl = (folder: CharacterFolder, name: string) => new URL(`../${folder}/${name}.strict.json`, DIR);

/** The metadata of a fixture character: the packs that it uses, and what it is for. */
export const readMeta = <T>(folder: CharacterFolder, name: string): T => JSON.parse(readFileSync(new URL(`../${folder}/${name}.meta.json`, DIR), "utf8")) as T;

/** The strict entity of a fixture character, in verbose Transit-JSON. */
export const readStrict = (folder: CharacterFolder, name: string): StoredMap => JSON.parse(readFileSync(strictUrl(folder, name), "utf8"));

/** The names of the fixture characters in a folder. */
export const characterNames = (folder: CharacterFolder): string[] =>
  readdirSync(new URL(`../${folder}/`, DIR))
    .filter((name) => name.endsWith(".strict.json"))
    .map((name) => name.replace(".strict.json", ""));

const STRICT = "~:orcpub.entity.strict/";
const CHARACTER = "~:orcpub.dnd.e5.character/";
export const EQUIPMENT = "~:orcpub.dnd.e5.character.equipment/";

/** The strict entity with more values. A name without a namespace is a value of the old app. */
export function withValues(strict: StoredMap, values: Record<string, unknown>): StoredMap {
  const added = Object.entries(values).map(([name, value]) => [name.includes("/") ? `~:${name}` : `${CHARACTER}${name}`, value]);
  return { ...strict, [`${STRICT}values`]: { ...(strict[`${STRICT}values`] as StoredMap), ...Object.fromEntries(added) } };
}

/** The strict entity with one more list of items, each with its stored value. */
export function withItems(strict: StoredMap, list: string, items: Record<string, StoredMap>): StoredMap {
  const options = Object.entries(items).map(([key, value]) => ({ [`${STRICT}key`]: `~:${key}`, [`${STRICT}map-value`]: value }));
  const selection = { [`${STRICT}key`]: `~:${list}`, [`${STRICT}options`]: options };
  return { ...strict, [`${STRICT}selections`]: [...(strict[`${STRICT}selections`] as StoredMap[]), selection] };
}

/** A strict entity with a race, one class and its levels. */
export function strictOfClass(classKey: string, level: number, race = "human"): StoredMap {
  const node = (key: string, more: StoredMap = {}): StoredMap => ({ [`${STRICT}key`]: `~:${key}`, ...more });
  const levels = Array.from({ length: level }, (_, i) => node(`level-${i + 1}`));
  const classOption = node(classKey, { [`${STRICT}selections`]: [node("levels", { [`${STRICT}options`]: levels })] });
  return { [`${STRICT}selections`]: [node("race", { [`${STRICT}option`]: node(race) }), node("class", { [`${STRICT}options`]: [classOption] })] };
}
