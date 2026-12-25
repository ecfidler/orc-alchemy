// Tests of the record of the organization (ORC-474, docs/design/features-and-traits.md "The record" and "The
// organization"): a value that is not valid reads as the layout of the app, an id that no feature has stays, an empty
// part goes, no part is no key, and an export and an import keep the record.
import { beforeAll, expect, test } from "vitest";
import { characterOf, currentId } from "./character-2014.ts";
import { loadEngine } from "./engine.ts";
import { type Entity2014, engine2014 } from "./engine-2014.ts";
import { characterFile, exportBundle, readCharacterFile } from "./import.ts";
import { type Organization, organization, setOrganization } from "./organization.ts";
import { sheetValue, withSheetValue } from "./sheet-value.ts";
import { fromStrict, strictCharacter, strictEntity, withOldValues } from "./test-characters.ts";

beforeAll(() => loadEngine());

const KEY = "orc-alchemy.sheet/organization";
/** The entity with this raw value of the key, as a record from another source could have it. */
const withRaw = (entity: Entity2014, value: unknown) => withSheetValue(entity, KEY, value);
const cleric = () => strictCharacter("cleric-6-paladin-4").entity;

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
  const written = setOrganization(cleric(), FULL);
  expect(organization(written)).toEqual(FULL);
  expect(organization(JSON.parse(JSON.stringify(written)))).toEqual(FULL);
});

test("a value that is not valid reads as the layout of the app; a part that is not valid is left out", () => {
  for (const bad of [true, 3, "x", ["orders"], null]) expect(organization(withRaw(cleric(), bad))).toEqual({});
  const mixed = withRaw(cleric(), {
    tabRow: "class/cleric",
    hidden: ["race", 4, "", "race", null],
    userTabs: [{ id: "user/1" }, { id: "user/2", name: "B", items: 3 }, { id: "user/2", name: "C" }, "user/3"],
    orders: { "class/cleric": ["a", 2, "b"], race: "a", other: [] },
    optionOrders: [["x"]],
    nextTab: 1.5,
  });
  expect(organization(mixed)).toEqual({ hidden: ["race"], userTabs: [{ id: "user/2", name: "B" }], orders: { "class/cleric": ["a", "b"] } });
});

test("a write leaves out each empty part, and a write with no part removes the key", () => {
  const written = setOrganization(cleric(), { tabRow: [], hidden: [], orders: { race: [] }, optionOrders: { g: ["a", "a"] }, userTabs: [] });
  expect(sheetValue(written, KEY)).toEqual({ optionOrders: { g: ["a"] } });
  expect(sheetValue(setOrganization(written, { orders: {} }), KEY)).toBeUndefined();
  expect(setOrganization(written, {}).values).toEqual(cleric().values);
  // next-tab stays only while the map holds another part (ORC-475).
  expect(sheetValue(setOrganization(written, { nextTab: 4, userTabs: [] }), KEY)).toBeUndefined();
  expect(organization(withRaw(cleric(), { nextTab: 4 }))).toEqual({});
  expect(organization(withRaw(cleric(), { hidden: ["race"], nextTab: -2 }))).toEqual({ hidden: ["race"] });
});

test("an export and an import keep the organization", () => {
  const character = { entity: setOrganization(cleric(), FULL), play: engine2014().NEW_PLAY };
  for (const file of [characterFile(character), exportBundle([character], "test")]) {
    expect(organization(readCharacterFile(JSON.stringify(file)).characters[0].entity)).toEqual(FULL);
  }
});

test("the organization of an older record reads with the ids of the engine, and an id that no feature has stays (ORC-543)", () => {
  const old = withOldValues(strictEntity("cleric-6-paladin-4"), {
    [KEY]: {
      "~:tab-row": ["race", "class/cleric"],
      "~:user-tabs": [{ "~:id": "user/1", "~:name": "Combat", "~:items": ["class/cleric/Channel Divinity: Turn Undead", "resource/paladin/lay-on-hands"] }],
      "~:orders": { "class/cleric": ["class/cleric/Destroy Undead", "class/gone/Old Feature"] },
      "~:option-orders": { "resource/cleric/channel-divinity": ["class/cleric/Channel Divinity: Preserve Life"] },
      "~:next-tab": 2,
    },
  });
  const { entity } = fromStrict(old);
  const character = characterOf({ entity });
  expect(organization(entity, (id) => currentId(character, id))).toEqual({
    tabRow: ["race", "class/cleric"],
    userTabs: [{ id: "user/1", name: "Combat", items: ["class/cleric/channel-divinity-turn-undead", "resource/paladin/lay-on-hands"] }],
    orders: { "class/cleric": ["class/cleric/destroy-undead", "class/gone/Old Feature"] },
    optionOrders: { "resource/cleric/channel-divinity": ["subclass/cleric/life-domain/channel-divinity-preserve-life"] },
    nextTab: 2,
  });
});
