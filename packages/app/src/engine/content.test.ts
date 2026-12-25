import { readFileSync } from "node:fs";
import { join } from "node:path";
import { CONTENT_TYPES, itemsAt, tag } from "@orc-alchemy/engine/2014/stored";
import { beforeAll, expect, test } from "vitest";
import { DEFAULT_PACK, listOf, mapRows, packItems, packType, plainText } from "./content.ts";
import { type ContentType, engine2014, loadEngine2014 } from "./engine-2014.ts";

beforeAll(() => loadEngine2014());

const PACK = "duplicate-external-b";
const CLASSES: ContentType = "orcpub.dnd.e5/classes";
const pack = () => {
  const text = readFileSync(join(import.meta.dirname, "../../../../fixtures/orcbrew", `${PACK}.orcbrew`), "utf8");
  return engine2014().parseOrcbrew(text, { name: PACK }).data![PACK];
};

test("packItems lists the items of a type by key, and the name of a class ends with its pack", () => {
  const items = packItems(PACK, pack(), CLASSES);
  expect(items.length).toBeGreaterThan(1);
  expect(items.map(({ key }) => key)).toEqual(items.map(({ key }) => key).sort());
  for (const { name } of items) expect(name).toMatch(/ \(duplicate-external-b\)$/);

  const stored = itemsAt(pack(), tag(CLASSES))!;
  const names = Object.keys(stored)
    .sort()
    .map((key) => (stored[key] as Record<string, unknown>)["~:name"]);
  expect(packItems(DEFAULT_PACK, pack(), CLASSES).map(({ name }) => name)).toEqual(names);
});

test("packItems names an item without a name by its key", () => {
  const plugin = { [tag(CLASSES)]: { "~:nameless": { "~:key": "~:nameless" } } };
  expect(packItems(DEFAULT_PACK, plugin, CLASSES)).toEqual([{ key: "nameless", tagged: "~:nameless", name: "nameless" }]);
});

test("each content type has a validator of the engine", () => {
  for (const { type } of CONTENT_TYPES) expect(engine2014().validate[packType(type).validator], type).toBeTypeOf("function");
});

test("the readers of a stored value give a value of their kind, and a set has the items of a vector", () => {
  expect(listOf([4, 8])).toEqual([4, 8]);
  expect(listOf({ "~#set": [4, 8] })).toEqual([4, 8]);
  for (const odd of [5, "x", null, undefined, { "~:a": 1 }]) expect(listOf(odd)).toEqual([]);
  expect(mapRows([{ "~:name": "A" }, null])).toEqual([{ "~:name": "A" }, {}]);
  expect([plainText("~~tilde"), plainText("plain"), plainText(5)]).toEqual(["~tilde", "plain", undefined]);
});
