// Tests of the record of the organization (ORC-474, docs/design/features-and-traits.md "The record" and "The
// organization"): a value that is not valid reads as the layout of the app, an id that no feature has stays, an empty
// part goes, no part is no key, and an export and an import keep the record.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { beforeAll, expect, test } from "vitest";
import { characterOf, currentId } from "./character-2014.ts";
import { engine, loadEngine, type StrictEntity } from "./engine.ts";
import { characterFile, exportBundle, readCharacterFile } from "./import.ts";
import { type Organization, organization, setOrganization } from "./organization.ts";

beforeAll(() => loadEngine());

const VALUES = "~:orcpub.entity.strict/values";
const KEY = "~:orc-alchemy.sheet/organization";
const valuesOf = (entity: StrictEntity) => (JSON.parse(JSON.stringify(entity))[VALUES] ?? {}) as Record<string, unknown>;
/** The entity with this raw value of the key, as a record from another source could have it. */
const withRaw = (entity: StrictEntity, value: unknown) => {
  const copy = JSON.parse(JSON.stringify(entity));
  copy[VALUES] = { ...(copy[VALUES] ?? {}), [KEY]: value };
  return copy;
};
const cleric = (): StrictEntity => JSON.parse(readFileSync(join(import.meta.dirname, "../../e2e/cleric-6-paladin-4.strict.json"), "utf8"));

const FULL: Organization = {
  tabRow: ["class/paladin", "class/cleric", "user/1", "race"],
  hidden: ["background"],
  userTabs: [
    { id: "user/1", name: "Combat ~ main", items: ["class/cleric/Turn Undead", "resource/paladin/lay-on-hands"] },
    { id: "user/2", name: "~Empty" },
  ],
  orders: { "class/cleric": ["class/cleric/Turn Undead", "resource/cleric/channel-divinity", "class/gone/Old Feature"], "~odd tab": ["~a"] },
  optionOrders: { "resource/cleric/channel-divinity": ["class/cleric/Channel Divinity: Turn Undead", "class/cleric/Channel Divinity: Preserve Life"] },
  nextTab: 3,
};

test("a character with no key has the layout of the app", () => {
  expect(organization(cleric())).toEqual({});
});

test("a full organization reads back as written, also through the JSON text that the store saves", () => {
  const written = setOrganization(engine(), cleric(), FULL);
  expect(organization(written)).toEqual(FULL);
  expect(organization(JSON.parse(JSON.stringify(written)))).toEqual(FULL);
  // The parts are keywords, the tab ids and group ids are string keys.
  expect(Object.keys(valuesOf(written)[KEY] as object).sort()).toEqual(["~:hidden", "~:next-tab", "~:option-orders", "~:orders", "~:tab-row", "~:user-tabs"]);
});

test("a value that is not valid reads as the layout of the app; a part that is not valid is left out", () => {
  for (const bad of [true, 3, "x", ["~:orders"], null]) expect(organization(withRaw(cleric(), bad))).toEqual({});
  const mixed = withRaw(cleric(), {
    "~:tab-row": "class/cleric",
    "~:hidden": ["race", 4, "", "race", null],
    "~:user-tabs": [{ "~:id": "user/1" }, { "~:id": "user/2", "~:name": "B", "~:items": 3 }, { "~:id": "user/2", "~:name": "C" }, "user/3"],
    "~:orders": { "class/cleric": ["a", 2, "b"], race: "a", other: [] },
    "~:option-orders": [["x"]],
    "~:next-tab": 1.5,
  });
  expect(organization(mixed)).toEqual({ hidden: ["race"], userTabs: [{ id: "user/2", name: "B" }], orders: { "class/cleric": ["a", "b"] } });
});

test("a write leaves out each empty part, and a write with no part removes the key", () => {
  const written = setOrganization(engine(), cleric(), { tabRow: [], hidden: [], orders: { race: [] }, optionOrders: { g: ["a", "a"] }, userTabs: [] });
  expect(valuesOf(written)[KEY]).toEqual({ "~:option-orders": { g: ["a"] } });
  expect(KEY in valuesOf(setOrganization(engine(), written, { orders: {} }))).toBe(false);
  expect(valuesOf(setOrganization(engine(), written, {}))).toEqual(valuesOf(cleric()));
  // next-tab stays only while the map holds another part (ORC-475).
  expect(KEY in valuesOf(setOrganization(engine(), written, { nextTab: 4, userTabs: [] }))).toBe(false);
  expect(organization(withRaw(cleric(), { "~:next-tab": 4 }))).toEqual({});
  expect(organization(withRaw(cleric(), { "~:hidden": ["race"], "~:next-tab": -2 }))).toEqual({ hidden: ["race"] });
});

test("an export and an import keep the organization", () => {
  const entity = setOrganization(engine(), cleric(), FULL);
  for (const read of [readCharacterFile(JSON.stringify(characterFile({ entity }))), readCharacterFile(JSON.stringify(exportBundle([{ entity }], "test")))]) {
    expect(organization(read.characters[0].entity)).toEqual(FULL);
  }
});

test("the ids of an older record read as the ids of the engine, and an id that no feature has stays (ORC-543)", () => {
  const written = setOrganization(engine(), cleric(), {
    userTabs: [{ id: "user/1", name: "Combat", items: ["class/cleric/Channel Divinity: Turn Undead", "resource/paladin/lay-on-hands"] }],
    orders: { "class/cleric": ["class/cleric/Destroy Undead", "class/gone/Old Feature"] },
    optionOrders: { "resource/cleric/channel-divinity": ["class/cleric/Channel Divinity: Preserve Life"] },
  });
  const character = characterOf(written);
  expect(organization(written, (id) => currentId(character, id))).toEqual({
    userTabs: [{ id: "user/1", name: "Combat", items: ["class/cleric/channel-divinity-turn-undead", "resource/paladin/lay-on-hands"] }],
    orders: { "class/cleric": ["class/cleric/destroy-undead", "class/gone/Old Feature"] },
    optionOrders: { "resource/cleric/channel-divinity": ["subclass/cleric/life-domain/channel-divinity-preserve-life"] },
  });
});
