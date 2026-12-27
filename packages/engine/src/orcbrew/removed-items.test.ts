// The magic items that the old engine has and the SRD 5.1 does not, as
// custom items (ORC-242).

import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import { evaluate, getRecord } from "../facade.ts";
import type { Pack2014 } from "../format/srd51-schema.ts";
import { initialPlayState } from "../play/state.ts";
import { convertMagicItems, convertRemovedItems, importCharacter } from "./index.ts";
import { REMOVED_ITEMS } from "./removed-items.ts";
import { EQUIPMENT, strictOfClass, withItems, withValues } from "./testing.ts";

const LIST = "other-magic-items";
const state = (quantity: number, equipped: boolean) => ({ [`${EQUIPMENT}quantity`]: quantity, [`${EQUIPMENT}equipped?`]: equipped });
const unit = (name: string) => `~:orcpub.dnd.e5.units/${name}`;

const strict = withValues(
  withItems(strictOfClass("warlock", 3), LIST, { driftglobe: state(2, true), "sending-stones": state(1, false), "bag-of-holding": state(1, true) }),
  {
    "attuned-magic-items": ["~:driftglobe"],
    "custom-equipment": [{ [`${EQUIPMENT}name`]: "Lamp", [`${EQUIPMENT}quantity`]: 1, "~:orc-alchemy.items/id": "driftglobe" }],
    "orc-alchemy.items/facts": { [`${LIST}/driftglobe`]: { "~:notes": "From the mage" }, [`${LIST}/bag-of-holding`]: { "~:notes": "Full" } },
    "orc-alchemy.play/spent": { [`item/${LIST}/driftglobe`]: 1, "other/Sending Stones": 1, [`item/${LIST}/sending-stones/call`]: 2 },
  },
);

/** A pack with a magic item. */
const packWith = (list: Pack2014["magicItems"][number]["list"]): Pack2014 => {
  const { pack } = convertMagicItems([{ "~:orcpub.dnd.e5.magic-items/name": "Driftglobe" }]);
  return { ...pack, magicItems: pack.magicItems.map((item) => ({ ...item, list })) };
};

it("has the items of the old engine that the SRD 5.1 content does not have", () => {
  const baseline = gunzipSync(readFileSync(new URL("../../../../fixtures/orcbrew/_srd-baseline.template.json.gz", import.meta.url))).toString("utf8");
  const { shape } = JSON.parse(baseline) as { shape: { key: string; options: { key: string; name: string }[] }[] };
  const magicItems = shape.filter(({ key }) => ["magic-weapons", "magic-armor", LIST].includes(key)).flatMap(({ options }) => options);
  expect(magicItems.length).toBeGreaterThan(800);
  const removed = magicItems.filter(({ key }) => getRecord("magicItems", key, { rules: "2014" }) === undefined);
  expect(REMOVED_ITEMS.map(({ key, name }) => ({ key, name })).sort((a, b) => (a.key < b.key ? -1 : 1))).toEqual(
    removed.map(({ key, name }) => ({ key, name })).sort((a, b) => (a.key < b.key ? -1 : 1)),
  );
});

describe("an imported character with the items", () => {
  it("gets a custom item for each one, with its state, its notes and its spent count", () => {
    const { entity, play, issues, unresolved } = importCharacter(strict);
    expect(entity.selections.find(({ key }) => key === LIST)?.options).toEqual([{ key: "bag-of-holding", value: { quantity: 1, equipped: true } }]);
    expect(entity.values).toEqual({
      customItems: [
        { id: "driftglobe", name: "Lamp", quantity: 1 },
        { id: "driftglobe-2", name: "Driftglobe", quantity: 2, equipped: true },
        { id: "sending-stones", name: "Sending Stones", quantity: 1, equipped: false },
      ],
      itemFacts: { [`${LIST}/bag-of-holding`]: { notes: "Full" }, "custom/driftglobe-2": { notes: "From the mage" } },
    });
    expect(play.spent).toEqual({ "item/custom/driftglobe-2": 1, "item/custom/sending-stones": 1, "item/custom/sending-stones/call": 2 });
    expect(unresolved).toEqual([]);
    expect(issues).toEqual([
      { reason: "converted-item", key: "driftglobe", name: "Driftglobe", id: "driftglobe-2" },
      { reason: "converted-item", key: "sending-stones", name: "Sending Stones", id: "sending-stones" },
    ]);
    const { built, problems } = evaluate(entity, { rules: "2014" });
    expect(problems.filter(({ kind }) => kind === "unknown-choice")).toEqual([]);
    expect(built.inventory.find(({ identity }) => identity === "custom/driftglobe-2")).toMatchObject({
      name: "Driftglobe",
      quantity: 2,
      notes: "From the mage",
    });
  });

  it("gets the uses that the old app counts by the name of a feature", () => {
    const items = Object.fromEntries(REMOVED_ITEMS.map(({ key }) => [key, state(1, true)]));
    const used = { [unit("day")]: ["Driftglobe Emanation (daylight)-0", "Cloak of Invisibility-0"], [unit("long-rest")]: ["Rod of the Pact Keeper-0"] };
    const { play, issues } = importCharacter(withValues(withItems(strictOfClass("warlock", 3), LIST, items), { "features-used": used }));
    const ids = ["driftglobe", "cloak-of-invisibility", "rod-of-the-pact-keeper-1", "rod-of-the-pact-keeper-2", "rod-of-the-pact-keeper-3"];
    expect(play.spent).toEqual(Object.fromEntries(ids.map((id) => [`item/custom/${id}`, 1])));
    expect(issues).toHaveLength(6);
  });

  it("keeps an item that a pack has in the same list", () => {
    const { entity, play, issues } = importCharacter(strict, { packs: [packWith(LIST)] });
    expect(entity.selections.find(({ key }) => key === LIST)?.options?.map(({ key }) => key)).toEqual(["driftglobe", "bag-of-holding"]);
    expect(entity.values?.attunedItems).toEqual(["driftglobe"]);
    expect(play.spent[`item/${LIST}/driftglobe`]).toBe(1);
    expect(issues).toEqual([{ reason: "converted-item", key: "sending-stones", name: "Sending Stones", id: "sending-stones" }]);
    expect(importCharacter(strict, { packs: [packWith("magic-weapons")] }).issues).toHaveLength(2);
  });
});

describe("convertRemovedItems", () => {
  const play = initialPlayState({ maxHitPoints: 8 });

  it("gives the same objects for a character with none of the items", () => {
    const entity = { selections: [{ key: LIST, options: [{ key: "bag-of-holding" }] }] };
    const result = convertRemovedItems(entity, play);
    expect(result.entity).toBe(entity);
    expect(result.play).toBe(play);
    expect(result.converted).toEqual([]);
  });

  it("does not change its input, and a second call changes nothing", () => {
    const entity = { selections: [{ key: LIST, options: [{ key: "driftglobe" }, { key: "driftglobe", value: 3 }] }] };
    const before = structuredClone(entity);
    const first = convertRemovedItems(entity, play);
    expect(entity).toEqual(before);
    // A plain number has no flag, which means equipped.
    expect(first.entity).toEqual({ selections: [], values: { customItems: [{ id: "driftglobe", name: "Driftglobe", quantity: 3, equipped: true }] } });
    expect(convertRemovedItems(first.entity, first.play).entity).toBe(first.entity);
  });
});
