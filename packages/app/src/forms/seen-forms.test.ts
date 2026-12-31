// The seen forms in the record (docs/design/wild-shape.md "The seen forms in the record").
import { beforeAll, expect, test } from "vitest";
import { evaluationOf } from "../engine/character-2014.ts";
import { loadEngine2014 } from "../engine/engine-2014.ts";
import { characterFile, exportBundle, readCharacterFile } from "../engine/import.ts";
import { sheetValue, withSheetValue } from "../engine/sheet-value.ts";
import { buildCharacter } from "../engine/test-characters.ts";
import { seenForms, setSeenForm } from "./seen-forms.ts";

beforeAll(() => loadEngine2014());

const KEY = "orc-alchemy.sheet/seen-forms";
const WOLF = { key: "wolf", name: "Wolf" };
const ASH_ELK = { key: "ash-elk", name: "Ash Elk" };
const druid = () => buildCharacter([["druid", 2]]);

test("a check adds the key and the name one time, and the uncheck of the last form removes the value", () => {
  const { entity } = druid();
  expect(seenForms(entity)).toEqual([]);
  const wolf = setSeenForm(entity, WOLF, true);
  const both = setSeenForm(setSeenForm(wolf, ASH_ELK, true), ASH_ELK, true);
  expect(sheetValue(both, KEY)).toEqual([WOLF, ASH_ELK]);
  const none = setSeenForm(setSeenForm(both, ASH_ELK, false), WOLF, false);
  // The engine keeps an empty `values`, as after each value that it removes.
  expect(none).toStrictEqual({ ...entity, values: {} });
});

test("a value that is not valid gives an empty list, and an item with no key is left out", () => {
  const { entity } = druid();
  for (const bad of ["wolf", 3, null, { key: "wolf" }]) expect(seenForms(withSheetValue(entity, KEY, bad))).toEqual([]);
  const mixed = [null, "wolf", { name: "Wolf" }, { key: 3 }, { key: "giant-owl" }, WOLF, WOLF];
  expect(seenForms(withSheetValue(entity, KEY, mixed))).toEqual([{ key: "giant-owl", name: "Giant Owl" }, WOLF]);
});

test("a check does not evaluate the character again", () => {
  const { entity } = druid();
  const { built } = evaluationOf(entity);
  expect(evaluationOf(setSeenForm(entity, WOLF, true)).built).toBe(built);
});

test("an export and an import keep the list, also for a creature that the content does not have", () => {
  const start = druid();
  const character = { ...start, entity: setSeenForm(setSeenForm(start.entity, WOLF, true), ASH_ELK, true) };
  for (const file of [characterFile(character), exportBundle([character], "test")]) {
    const { characters } = readCharacterFile(JSON.stringify(file));
    expect(characters[0]!.entity).toEqual(character.entity);
    expect(seenForms(characters[0]!.entity)).toEqual([WOLF, ASH_ELK]);
  }
});
