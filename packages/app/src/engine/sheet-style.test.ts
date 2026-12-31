// The style of a character on its sheet (ORC-646, docs/design/notebook.md "The style of a character" and "The record").
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { beforeAll, expect, test } from "vitest";
import type { PlayedEntity } from "./character-2014.ts";
import { replaceClass } from "./class-block.ts";
import { setClosedIds } from "./closed.ts";
import { type Entity2014, engine2014, loadEngine2014 } from "./engine-2014.ts";
import { characterFile, readCharacterFile } from "./import.ts";
import { sheetOf } from "./sheet.ts";
import { classIcon, classStyle, setStyleChoice, styleChoice } from "./sheet-style.ts";
import { sheetValue, withSheetValue } from "./sheet-value.ts";
import { buildCharacter, SRD_CLASS_KEYS, strictCharacter, withClasses } from "./test-characters.ts";

const KEY = "orc-alchemy.sheet/style";

beforeAll(() => loadEngine2014());

const styled = (character: PlayedEntity, style: unknown): PlayedEntity => ({ ...character, entity: withSheetValue(character.entity, KEY, style) });
const recordOf = (entity: Entity2014) => sheetValue(entity, KEY);

test("each SRD class has its pattern, color and icon", () => {
  const styleOf = (key: string) => sheetOf(buildCharacter([[key, 1]])).style;
  expect(SRD_CLASS_KEYS.map((key) => [key, ...Object.values(styleOf(key))].join(" "))).toEqual([
    "barbarian zigzag orange anger",
    "bard waves pink note",
    "cleric suns yellow sun",
    "druid leaves green leaf",
    "fighter stripes gray helmet",
    "monk rings teal figure",
    "paladin checks light-blue shield",
    "ranger chevrons olive arrow",
    "rogue diamonds mauve dagger",
    "sorcerer spirals purple spiral",
    "warlock scallops violet chain",
    "wizard stars blue book",
  ]);
});

const other = { pattern: "paper", color: "brown", icon: "potion" };

test("a homebrew class and no class have paper tape in brown and the potion, and no class icon", () => {
  expect(classStyle("alchemist")).toEqual(other);
  expect(classStyle("constructor")).toEqual(other);
  expect(classStyle(undefined)).toEqual(other);
  expect(classIcon("alchemist")).toBeUndefined();
});

test("a character whose first class comes from a pack has paper tape in brown, with the pack and without it, also after levels of wizard", () => {
  const text = readFileSync(join(import.meta.dirname, "../../../../fixtures/orcbrew/duplicate-external-b.orcbrew"), "utf8");
  const content = { homebrew: engine2014().parseOrcbrew(text, { name: "duplicate-external-b" }).data! };
  const artificer = strictCharacter("ironwrought-artificer-3", content);
  const multiclass = withClasses(artificer, [["wizard", 4]], content);
  expect(sheetOf(artificer, content).classes.map(({ key }) => key)).toEqual(["artificer"]);
  expect(sheetOf(multiclass, content).classes.map(({ key }) => key)).toEqual(["artificer", "wizard"]);
  // Without the pack, the build has no artificer.
  expect(sheetOf(multiclass).classes.map(({ key }) => key)).toEqual(["wizard"]);
  for (const sheet of [sheetOf(artificer, content), sheetOf(multiclass, content), sheetOf(artificer), sheetOf(multiclass)]) expect(sheet.style).toEqual(other);
});

test("a fighter 1 that takes four levels of wizard keeps the gray stripes", () => {
  const fighter = strictCharacter("fighter-1");
  const multiclass = withClasses(fighter, [
    ["fighter", 1],
    ["wizard", 4],
  ]);
  expect(sheetOf(multiclass).classes.map(({ key, level }) => [key, level])).toEqual([
    ["fighter", 1],
    ["wizard", 4],
  ]);
  expect(sheetOf(multiclass).style).toEqual({ pattern: "stripes", color: "gray", icon: "helmet" });
});

test("a change of the class changes what the player did not choose, and keeps what the player chose", () => {
  const barbarian = strictCharacter("barbarian-5");
  const asWizard = (character: PlayedEntity) => ({ ...character, entity: replaceClass(character.entity, "barbarian", "wizard", {}) });
  const pink = { ...barbarian, entity: setStyleChoice(barbarian.entity, "color", "pink") };
  expect(recordOf(pink.entity)).toEqual({ color: "pink" });
  expect(sheetOf(asWizard(barbarian)).style).toEqual({ pattern: "stars", color: "blue", icon: "book" });
  expect(sheetOf(asWizard(pink)).style).toEqual({ pattern: "stars", color: "pink", icon: "book" });
});

test("a key that the app does not know reads as no choice, and the record keeps it", () => {
  const wizard = styled(strictCharacter("wizard-5"), { icon: "unicorn", color: "red", pattern: 3 });
  expect(sheetOf(wizard).style).toEqual({ pattern: "stars", color: "blue", icon: "book" });
  expect(recordOf(setStyleChoice(wizard.entity, "color", "teal"))).toEqual({ icon: "unicorn", color: "teal", pattern: 3 });
  expect(styleChoice(styled(wizard, "leaves").entity)).toEqual({});
});

test("a choice keeps the other values of the sheet, and the removal of the last choice gives the record from before it", () => {
  const entity = setClosedIds(strictCharacter("wizard-5").entity, ["class/wizard/arcane-recovery"]);
  const chosen = setStyleChoice(setStyleChoice(entity, "pattern", "leaves"), "icon", "cat");
  expect(chosen).toEqual({ ...entity, values: { ...entity.values, other: { ...entity.values?.other, [KEY]: { pattern: "leaves", icon: "cat" } } } });
  const one = setStyleChoice(chosen, "pattern", undefined);
  expect(recordOf(one)).toEqual({ icon: "cat" });
  expect(setStyleChoice(one, "icon", undefined)).toEqual(entity);
});

test("an export and an import keep the three choices", () => {
  const style = { pattern: "leaves", color: "pink", icon: "paw" };
  const character = styled(strictCharacter("fighter-5"), style);
  const imported = readCharacterFile(JSON.stringify(characterFile(character))).characters[0]!;
  expect(imported.entity).toEqual(character.entity);
  expect(sheetOf(imported).style).toEqual(style);
});
