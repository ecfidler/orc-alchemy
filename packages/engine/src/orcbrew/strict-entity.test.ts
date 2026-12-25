// The strict entities of the old app as plain entities (ORC-239, ORC-242, ORC-571).

import { describe, expect, it } from "vitest";
import { importCharacter } from "./import-character.ts";
import { CharacterImportError } from "./import-error.ts";
import { transitToEntity2014 } from "./strict-entity.ts";
import { bareKey } from "./strict-parts.ts";

const QUANTITY = "~:orcpub.dnd.e5.character.equipment/quantity";
const EQUIPPED = "~:orcpub.dnd.e5.character.equipment/equipped?";
const convert = (selections: unknown[], values: Record<string, unknown> = {}) =>
  transitToEntity2014({ "~:orcpub.entity.strict/selections": selections, "~:orcpub.entity.strict/values": values });

it("keeps the equipped flag of an item, and reads a missing flag as off", () => {
  const item = (key: string, value: Record<string, unknown>) => ({ "~:orcpub.entity.strict/key": key, "~:orcpub.entity.strict/map-value": value });
  const options = [
    item("~:mace", { [QUANTITY]: 2, [EQUIPPED]: false }),
    item("~:dagger", { [QUANTITY]: 0, [EQUIPPED]: true }),
    item("~:club", { [QUANTITY]: 3 }),
    { "~:orcpub.entity.strict/key": "~:whip" },
  ];
  const entity = convert([{ "~:orcpub.entity.strict/key": "~:weapons", "~:orcpub.entity.strict/options": options }]);
  expect(entity.selections[0].options?.map((option) => option.value)).toEqual([
    { quantity: 2, equipped: false },
    { quantity: 0, equipped: true },
    { quantity: 3, equipped: false },
    { quantity: 1, equipped: false },
  ]);
});

it("reads the custom gear and the custom treasure, each with its id", () => {
  const NAME = "~:orcpub.dnd.e5.character.equipment/name";
  const entity = convert([], {
    "~:orcpub.dnd.e5.character/custom-equipment": [{ [NAME]: "Lamp", [QUANTITY]: 1, "~:orc-alchemy.items/id": "k3f9x2ab" }],
    "~:orcpub.dnd.e5.character/custom-treasure": [{ [NAME]: "Idol", [QUANTITY]: 2 }],
  });
  expect(entity.values?.customItems).toEqual([
    { id: "k3f9x2ab", name: "Lamp", quantity: 1 },
    { type: "treasure", name: "Idol", quantity: 2 },
  ]);
});

it('reads a worn slot of "none" as nothing worn, and a null as not stored', () => {
  const values = convert([], { "~:orcpub.dnd.e5.character/worn-armor": "~:none", "~:orcpub.dnd.e5.character/wielded-shield": null }).values;
  expect(values).toEqual({ wornArmor: null });
});

it("reads an AC pick with a slot that is missing, and none with a slot that is not a key", () => {
  const picked = (pick: object) => convert([], { "~:orc-alchemy.play/ac-pick": pick }).values?.acPick;
  expect(picked({ "~:armor": "~:leather" })).toEqual({ armor: "leather", shield: null });
  for (const bad of [{ "~:armor": 3 }, { "~:armor": "~:leather", "~:shield": [] }, {}]) expect(picked(bad)).toBeUndefined();
});

it("reads the item values that the app stores", () => {
  const values = convert([], {
    "~:orc-alchemy.items/facts": {
      "weapons/longsword": { "~:notes": "~^Odd", "~:picked": { "~:quantity": 2, "~:equipped": false } },
      "custom/k3f9x2ab": { "~:uses": { "~:amount": 3, "~:recharge": "dawn", "~:options": [{ "~:name": "Wish", "~:cost": "choice" }] } },
    },
    "~:orc-alchemy.items/size": "~:large",
    "~:orc-alchemy.items/variant-encumbrance": true,
    "~:orc-alchemy.play/ac-pick": { "~:armor": "~:chain-mail", "~:shield": null },
  }).values;
  expect(values).toEqual({
    itemFacts: {
      "weapons/longsword": { notes: "^Odd", picked: { quantity: 2, equipped: false } },
      "custom/k3f9x2ab": { uses: { amount: 3, recharge: "dawn", options: [{ name: "Wish", cost: "choice" }] } },
    },
    carryingSizeOverride: "large",
    variantEncumbrance: true,
    acPick: { armor: "chain-mail", shield: null },
  });
});

it("reports each selection with the homebrew mark, also a nested one", () => {
  const HOMEBREW = "~:orcpub.entity.strict/homebrew?";
  const node = (key: string, more: Record<string, unknown> = {}) => ({ "~:orcpub.entity.strict/key": key, ...more });
  const skills = node("~:skills", { [HOMEBREW]: true, "~:orcpub.entity.strict/options": [node("~:arcana")] });
  const fighter = node("~:fighter", { "~:orcpub.entity.strict/selections": [skills] });
  const selections = [
    node("~:race", { [HOMEBREW]: false }),
    node("~:feats", { [HOMEBREW]: true }),
    node("~:class", { "~:orcpub.entity.strict/options": [fighter] }),
  ];
  const { issues, entity } = importCharacter({ "~:orcpub.entity.strict/selections": selections });
  expect(issues).toEqual([
    { reason: "homebrew-selection", path: ["feats"] },
    { reason: "homebrew-selection", path: ["class", "fighter", "skills"] },
  ]);
  expect(JSON.stringify(entity)).not.toContain("homebrew");
});

it("reports the fields of a custom item that it leaves out", () => {
  const items = [
    { "~:name": "Lamp", "~:color": "~:red", "~:cost": null, "~:weight": "heavy" },
    { "~:name": "Rope", "~:weight": "—", "~:class-starting-equipment?": true },
    { "~:name": "Dust", "~:weight": "0/0 lb." },
    { "~:name": 7, "~:equipped?": "yes", "~:id": 3 },
  ];
  const { issues, entity } = importCharacter({ "~:selections": [], "~:values": { "~:custom-equipment": items } });
  expect(issues).toEqual([
    { reason: "custom-item-fields", name: "Lamp", fields: ["color", "weight"] },
    { reason: "custom-item-fields", name: "Dust", fields: ["weight"] },
    { reason: "custom-item-fields", name: "", fields: ["name", "equipped?", "id"] },
  ]);
  expect(entity.values?.customItems).toEqual([
    { name: "Lamp", quantity: 1 },
    { name: "Rope", quantity: 1, starting: "class" },
    { name: "Dust", quantity: 1 },
    { name: "", quantity: 1 },
  ]);
});

describe("transitToEntity2014", () => {
  it("strips Transit prefixes and namespaces, ignores :db/id, and unwraps ~#set", () => {
    expect(bareKey("~:orcpub.dnd.e5.character/str")).toBe("str");
    expect(bareKey("~:fighter")).toBe("fighter");
    expect(bareKey("plain")).toBe("plain");

    const entity = transitToEntity2014({
      "~:db/id": 123,
      "~:orcpub.entity.strict/selections": [
        {
          "~:db/id": 124,
          "~:orcpub.entity.strict/key": "~:ability-scores",
          "~:orcpub.entity.strict/option": {
            "~:orcpub.entity.strict/key": "~:standard-scores",
            "~:orcpub.entity.strict/map-value": {
              "~:db/id": 125,
              "~:orcpub.dnd.e5.character/str": 15,
              "~:dex": 14,
              "~:con": 13,
              "~:int": 12,
              "~:wis": 10,
              "~:cha": 8,
            },
          },
        },
        {
          "~:orcpub.entity.strict/key": "~:equipment",
          "~:orcpub.entity.strict/options": {
            "~#set": [
              {
                "~:orcpub.entity.strict/key": "~:incense",
                "~:orcpub.entity.strict/map-value": {
                  "~:db/id": 126,
                  "~:orcpub.dnd.e5.character.equipment/quantity": "5",
                },
              },
            ],
          },
        },
      ],
      "~:orcpub.entity.strict/values": {
        "~:db/id": 127,
        "~:orcpub.dnd.e5.character/character-name": "",
        "~:orcpub.dnd.e5.character/worn-armor": "~:chain-mail",
        "~:orcpub.dnd.e5.character/wielded-shield": "~:shield",
        "~:orcpub.dnd.e5.character/main-hand-weapon": "~:longsword",
        "~:orcpub.dnd.e5.character/off-hand-weapon": null,
        "~:orcpub.dnd.e5.character/attuned-magic-items": { "~#set": ["~:ring-of-protection"] },
        "~:custom-equipment": [{ "~:name": "Relic", "~:quantity": "2", "~:weight": "1½ lb.", "~:equipped?": true }],
      },
    });

    expect(entity.selections[0].option?.value).toEqual({ str: 15, dex: 14, con: 13, int: 12, wis: 10, cha: 8 });
    expect(entity.selections[1].options?.[0]).toEqual({ key: "incense", value: { quantity: 5, equipped: false } });
    expect(entity.values).toEqual({
      name: "",
      wornArmor: "chain-mail",
      wieldedShield: "shield",
      mainHandWeapon: "longsword",
      offHandWeapon: null,
      attunedItems: ["ring-of-protection"],
      customItems: [{ name: "Relic", quantity: 2, equipped: true, weight: 1.5 }],
    });
  });

  it("throws for a value that is not a strict entity, and names the damaged part", () => {
    const codeOf = (raw: unknown) => {
      try {
        transitToEntity2014(raw);
      } catch (error) {
        return error instanceof CharacterImportError ? [error.code, error.path] : error;
      }
    };
    const race = (option: unknown) => ({ "~:orcpub.entity.strict/selections": [{ "~:key": "~:race", "~:option": option }] });
    for (const raw of [null, [], {}, { selections: [] }]) expect(codeOf(raw)).toEqual(["not-a-character", undefined]);
    expect(codeOf({ "~:orcpub.entity.strict/selections": [{}] })).toEqual(["damaged-character", []]);
    expect(codeOf(race({ "~:key": "elf" }))).toEqual(["damaged-character", ["race"]]);
    expect(codeOf(race({ "~:key": "~:elf", "~:selections": 3 }))).toEqual(["damaged-character", ["race", "elf"]]);
  });
});
