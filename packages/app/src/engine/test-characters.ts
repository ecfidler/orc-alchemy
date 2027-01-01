// Test helpers for 2014 characters in the form of the app. The fixtures are strict entities of the old engine, so they
// come through the conversion of an old record.
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { evaluationOf, optionsOf, type PlayedEntity, type SavedCharacter, type UnbuiltCharacter } from "./character-2014.ts";
import { type Content, engine2014 } from "./engine-2014.ts";
import { convertOldCharacter, OLD_VALUES } from "./import.ts";
import { setPrepared } from "./spells.ts";

const root = join(import.meta.dirname, "../../../..");
const FOLDERS = ["fixtures/characters", "fixtures/legacy", "packages/app/e2e", "packages/app/src/engine"].map((folder) => join(root, folder));

/** A strict entity in Transit form, as the fixtures and the records of version 1 and 2 have it. */
export type OldEntity = Record<string, unknown>;

/** The strict entity of a fixture as it is: `fighter-1` of fixtures/characters, fixtures/legacy, or a strict file of the app's own tests. */
export function strictEntity(name: string): OldEntity {
  const file = FOLDERS.map((folder) => join(folder, `${name}.strict.json`)).find((path) => existsSync(path));
  if (file === undefined) throw new Error(`No strict entity ${name}`);
  return JSON.parse(readFileSync(file, "utf8"));
}

/** The strict entity with more stored values, by their keys without "~:". Undefined removes one. */
export function withOldValues(entity: OldEntity, values: Record<string, unknown>): OldEntity {
  const next = { ...(entity[OLD_VALUES] as object | undefined), ...Object.fromEntries(Object.entries(values).map(([key, value]) => [`~:${key}`, value])) };
  return { ...entity, [OLD_VALUES]: Object.fromEntries(Object.entries(next).filter(([, value]) => value !== undefined)) };
}

/** The character of a strict entity, as the app opens an old record: its choices and its play state. Await loadEngine2014 first. */
export const fromStrict = (entity: OldEntity, content: Content = { homebrew: undefined }): SavedCharacter => convertOldCharacter({ entity }, content);

/** The character of a fixture (strictEntity). Give the content when the character has homebrew. Await loadEngine2014 first. */
export const strictCharacter = (name: string, content?: Content): SavedCharacter => fromStrict(strictEntity(name), content);

/** 15 in each ability, so that each multiclass is allowed. */
export const ALL_15 = { str: 15, dex: 15, con: 15, int: 15, wis: 15, cha: 15 } as const;

/** The character with these picks, one after the other: the path of a selection and the key of its option. */
export const withPicks = <T extends UnbuiltCharacter>(character: T, picks: readonly [path: string[], key: string][], content?: Content): T => ({
  ...character,
  entity: picks.reduce((entity, [path, key]) => engine2014().select(entity, path, key, optionsOf(content)), character.entity),
});

/** The character with these classes at these levels: a class that it does not have is added, with its starting items. */
export function withClasses<T extends UnbuiltCharacter>(character: T, classes: readonly [key: string, level: number][], content?: Content): T {
  const { addClass, optionsAt, setClassLevel } = engine2014();
  const options = optionsOf(content);
  const entity = classes.reduce((next, [key, level]) => {
    const has = optionsAt(next, ["class"]).some((option) => option.key === key);
    return setClassLevel(has ? next : addClass(next, key, options), key, level, options);
  }, character.entity);
  return { ...character, entity };
}

/** A character with these classes and levels, these ability scores, and then these picks, by the calls of the builder. */
export function buildCharacter(
  classes: readonly [key: string, level: number][],
  picks: readonly [path: string[], key: string][] = [],
  scores: Readonly<Record<keyof typeof ALL_15, number>> = ALL_15,
  content?: Content,
): SavedCharacter {
  const { setAbilityScores, emptyCharacter, NEW_PLAY } = engine2014();
  const scored = { entity: setAbilityScores(emptyCharacter(), scores, "manual-entry"), play: NEW_PLAY };
  return withPicks(withClasses(scored, classes, content), picks, content);
}

/** The character with one more item: a key in the selection of its kind, such as "magic-weapons". */
export const withItem = <T extends PlayedEntity>(character: T, list: string, key: string, equipped = false, content?: Content): T => ({
  ...character,
  entity: engine2014().select(character.entity, [list], key, optionsOf(content), { quantity: 1, equipped }),
});

/** The keys of the SRD classes, for a test of each class: a test file lists its tests before the engine loads. */
export const SRD_CLASS_KEYS = [
  "barbarian",
  "bard",
  "cleric",
  "druid",
  "fighter",
  "monk",
  "paladin",
  "ranger",
  "rogue",
  "sorcerer",
  "warlock",
  "wizard",
] as const;

/** The subclass choice of an SRD class: the level of the choice, its key, its path, and the key of the SRD subclass. */
export function srdSubclass(classKey: string) {
  const { getRecord, listRecords } = engine2014();
  const { subclassLevel: level = 1, subclassSelectionKey: key = "" } = getRecord("classes", classKey)!;
  const { record } = listRecords("subclasses").find((entry) => entry.record.classKey === classKey)!;
  return { level, key, path: ["class", classKey, "levels", `level-${level}`, key], subclass: record.key };
}

/** The character with these spells of a class prepared. */
export const withPrepared = <T extends UnbuiltCharacter>(character: T, className: string, ...keys: string[]): T => ({
  ...character,
  entity: keys.reduce((entity, key) => setPrepared(evaluationOf(entity), className, key, true), character.entity),
});
