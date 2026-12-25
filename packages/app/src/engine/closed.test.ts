// Tests of the record of the closed entries (ORC-473, docs/design/features-and-traits.md "The record"): a value that is
// not valid reads as no closed entry, an id that no feature has stays, and no closed entry is no key.
import { beforeAll, expect, test } from "vitest";
import { characterOf, currentId } from "./character-2014.ts";
import { closedIds, setClosedIds } from "./closed.ts";
import { loadEngine } from "./engine.ts";
import type { Entity2014 } from "./engine-2014.ts";
import { withSheetValue } from "./sheet-value.ts";
import { strictCharacter } from "./test-characters.ts";

beforeAll(() => loadEngine());

const KEY = "orc-alchemy.sheet/closed";
/** The entity with this raw value of the key, as a record from another source could have it. */
const withRaw = (entity: Entity2014, value: unknown) => withSheetValue(entity, KEY, value);
const monk = () => strictCharacter("monk-20").entity;

test("a character with no key has no closed entry", () => {
  expect(closedIds(monk())).toEqual([]);
});

test("a value that is not a vector of ids reads as no closed entry; an item that is not an id is left out", () => {
  for (const bad of [true, 3, "class/monk/Ki", { a: 1 }, { "~#set": ["class/monk/Ki"] }, null]) expect(closedIds(withRaw(monk(), bad))).toEqual([]);
  expect(closedIds(withRaw(monk(), ["class/monk/Ki", 7, null, "", "class/monk/Ki", "pick/warlock/eldritch-invocations"]))).toEqual([
    "class/monk/Ki",
    "pick/warlock/eldritch-invocations",
  ]);
});

test("a write keeps each id once, also an id that no feature has now, and reads back in its order", () => {
  const ids = ["resource/monk/ki", "class/monk/Flurry of Blows", "class/gone/Old Feature", "~odd", "resource/monk/ki"];
  const written = setClosedIds(monk(), ids);
  expect(closedIds(written)).toEqual(["resource/monk/ki", "class/monk/Flurry of Blows", "class/gone/Old Feature", "~odd"]);
  // The record survives a round trip through its JSON text, as the store saves it.
  expect(closedIds(JSON.parse(JSON.stringify(written)))).toEqual(closedIds(written));
});

test("a write of no id removes the key", () => {
  const closed = setClosedIds(monk(), ["class/monk/Ki"]);
  expect(KEY in (closed.values?.other ?? {})).toBe(true);
  expect(setClosedIds(closed, []).values).toEqual(monk().values);
});

test("an id of an older record reads as the id of the engine, and an id that no feature has stays (ORC-543)", () => {
  const character = characterOf({ entity: monk() });
  const old = withRaw(monk(), ["class/monk/Flurry of Blows", "class/monk/flurry-of-blows", "resource/monk/ki", "class/gone/Old Feature"]);
  expect(closedIds(old, (id) => currentId(character, id))).toEqual(["class/monk/flurry-of-blows", "resource/monk/ki", "class/gone/Old Feature"]);
});
