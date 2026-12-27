// The item values that diff-transit.ts keeps for the 2014 engine (ORC-571).

import { expect, it } from "vitest";
import { transitToEntity2014 } from "./diff-transit.ts";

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
