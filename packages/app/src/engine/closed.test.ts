// Tests of the record of the closed entries (ORC-473, docs/design/features-and-traits.md "The record"): a value that is
// not valid reads as no closed entry, an id that no feature has stays, and no closed entry is no key.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { beforeAll, expect, test } from "vitest";
import { characterOf, currentId } from "./character-2014.ts";
import { closedIds, setClosedIds } from "./closed.ts";
import { engine, loadEngine, type StrictEntity } from "./engine.ts";

beforeAll(() => loadEngine());

const VALUES = "~:orcpub.entity.strict/values";
const KEY = "~:orc-alchemy.sheet/closed";
const valuesOf = (entity: StrictEntity) => (JSON.parse(JSON.stringify(entity))[VALUES] ?? {}) as Record<string, unknown>;
/** The entity with this raw value of the key, as a record from another source could have it. */
const withRaw = (entity: StrictEntity, value: unknown) => {
  const copy = JSON.parse(JSON.stringify(entity));
  copy[VALUES] = { ...(copy[VALUES] ?? {}), [KEY]: value };
  return copy;
};
const monk = (): StrictEntity => JSON.parse(readFileSync(join(import.meta.dirname, "../../e2e/monk-20.strict.json"), "utf8"));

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
  const written = setClosedIds(engine(), monk(), ids);
  expect(closedIds(written)).toEqual(["resource/monk/ki", "class/monk/Flurry of Blows", "class/gone/Old Feature", "~odd"]);
  // The record survives a round trip through its JSON text, as the store saves it.
  expect(closedIds(JSON.parse(JSON.stringify(written)))).toEqual(closedIds(written));
});

test("a write of no id removes the key", () => {
  const closed = setClosedIds(engine(), monk(), ["class/monk/Ki"]);
  expect(KEY in valuesOf(closed)).toBe(true);
  expect(KEY in valuesOf(setClosedIds(engine(), closed, []))).toBe(false);
});

test("an id of an older record reads as the id of the engine, and an id that no feature has stays (ORC-543)", () => {
  const character = characterOf(monk());
  const old = withRaw(monk(), ["class/monk/Flurry of Blows", "class/monk/flurry-of-blows", "resource/monk/ki", "class/gone/Old Feature"]);
  expect(closedIds(old, (id) => currentId(character, id))).toEqual(["class/monk/flurry-of-blows", "resource/monk/ki", "class/gone/Old Feature"]);
});
