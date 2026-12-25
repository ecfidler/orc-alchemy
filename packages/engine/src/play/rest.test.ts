// Spec: docs/design/2014-engine.md ("Short Rest, Long Rest, and Dawn"),
// docs/design/sheet-interactivity.md ("Rests"), docs/design/
// features-and-traits.md ("Rests") and docs/design/inventory.md ("Rests and
// Dawn").

import { describe, expect, it } from "vitest";
import type { InventoryItem2014, ItemUsesEntry2014 } from "../rules2014/built.ts";
import { select2014, setOptionValue2014 } from "../rules2014/lifecycle.ts";
import type { PlayedCharacter } from "./character.ts";
import { playCounts, regainUses, setSpent, spendUses, usesLeft } from "./counts.ts";
import { hitDiceBack } from "./hit-dice.ts";
import { allowedSlotPicks, dawn, highestRoll, longRest, restUses, type SlotRecovery, shortRest, slotRecoveries } from "./rest.ts";
import type { PlayState } from "./state.ts";
import { classCharacter2014, classCharacter2024, played2014, played2024, playedEntity, playedEntity2024, playOf } from "./testing.ts";

const ATE = { ateAndDrank: true };
const wizard = playedEntity(classCharacter2014({ wizard: 5 }));
const ARCANE_RECOVERY = "class/wizard/arcane-recovery";

/** What a rest gives back of each spent count, by id. */
const backOf = (play: PlayState, character: PlayedCharacter, rest: "short" | "long" | "dawn") =>
  Object.fromEntries(restUses(play, character, rest).map(({ count, back }) => [count.id, back]));

/** A character with one class resource. */
const withResource = (level: Readonly<Record<string, number>>, key: string) => {
  const character = playedEntity(classCharacter2014(level));
  const resource = character.built.resources.find(({ id }) => id.endsWith(`/${key}`));
  if (!resource) throw new Error(`No resource ${key}`);
  return { character, id: resource.id, max: resource.max as number };
};

describe("the counts", () => {
  it("are spent and given back between 0 and the amount", () => {
    const count = { id: "a", amount: 3 };
    const play = playOf(wizard, { spent: { a: 1, other: 7 } });
    expect(spendUses(play, count, 2)?.spent).toEqual({ a: 3, other: 7 });
    expect(spendUses(play, count, 3)).toBeNull();
    expect(regainUses(play, count, 9).spent).toEqual({ other: 7 });
    expect(setSpent(play, count, 9).spent).toEqual({ a: 3, other: 7 });
    expect(usesLeft(playOf(wizard, { spent: { a: 9 } }), count)).toBe(0);
  });

  it("have one entry for a resource, and none for the feature that it replaces", () => {
    const { character, id } = withResource({ cleric: 5, paladin: 3 }, "channel-divinity");
    const names = playCounts(character).map(({ name }) => name);
    expect(id).toBe("shared/channel-divinity");
    expect(names.filter((name) => name === "Channel Divinity")).toHaveLength(1);
  });

  it("do not have unlimited uses", () => {
    const character = playedEntity(classCharacter2014({ barbarian: 20 }));
    expect(character.built.resources.find(({ key }) => key === "rage")?.max).toBe("unlimited");
    expect(playCounts(character).filter(({ name }) => name === "Rage")).toEqual([]);
  });

  it("have a count for each spell with its own uses", () => {
    const tiefling = playedEntity(classCharacter2014({ warlock: 13 }, [["race", "tiefling"]]));
    const spells = playCounts(tiefling).filter(({ kind }) => kind === "spell");
    expect(spells.map(({ id }) => id.split("/").slice(0, 3).join("/"))).toEqual([
      "class/warlock/mystic-arcanum-spell-level-6",
      "class/warlock/mystic-arcanum-spell-level-7",
      "innate/tiefling/hellish-rebuke",
      "innate/tiefling/darkness",
    ]);
    const tiefling2024 = playedEntity2024(classCharacter2024("srd52:wizard", 5, [["species", "srd52:tiefling"]]));
    expect(playCounts(tiefling2024).some(({ id }) => id.startsWith("spell/srd52:tiefling/"))).toBe(true);
  });
});

describe("a Short Rest", () => {
  it("gives back the Pact Magic slots and the short-rest counts, and keeps the rest", () => {
    const warlock = playedEntity(classCharacter2014({ warlock: 5, fighter: 3 }));
    const play = playOf(warlock, {
      currentHp: 3,
      tempHp: 2,
      slotsSpent: { regular: {}, pact: 2 },
      spent: { "class/fighter/second-wind": 1, unknown: 1 },
      conditions: ["poisoned"],
      concentration: "hex",
      exhaustion: 1,
      inspiration: true,
    });
    expect(shortRest(play, warlock)).toEqual({ ...play, slotsSpent: { regular: {}, pact: 0 }, spent: { unknown: 1 } });
  });

  it("spends the picked Hit Dice, and stops at full hit points", () => {
    const { con } = wizard.built.abilityModifiers;
    const max = wizard.built.maxHitPoints;
    const roll = { die: "d6", roll: 6 };
    const rested = shortRest(playOf(wizard, { currentHp: max - 6 - con - 1 }), wizard, { hitDice: [roll, { die: "d6", roll: 7 }, roll, roll] });
    expect(rested).toMatchObject({ currentHp: max, hitDiceSpent: { d6: 2 } });
  });

  it("lets a level 5 Wizard recover 3 slot levels with Arcane Recovery, one time", () => {
    const play = playOf(wizard, { slotsSpent: { regular: { 1: 4, 2: 2, 3: 2 }, pact: 0 } });
    expect(slotRecoveries(play, wizard)).toEqual([
      {
        featureId: ARCANE_RECOVERY,
        limit: 3,
        slots: [
          { level: 1, spent: 4 },
          { level: 2, spent: 2 },
          { level: 3, spent: 2 },
        ],
      },
    ]);
    const rested = shortRest(play, wizard, { slotRecovery: { [ARCANE_RECOVERY]: { 1: 1, 2: 1 } } });
    expect(rested).toMatchObject({ slotsSpent: { regular: { 1: 3, 2: 1, 3: 2 } }, spent: { [ARCANE_RECOVERY]: 1 } });
    expect(slotRecoveries(rested, wizard)).toEqual([]);
    expect(shortRest(rested, wizard, { slotRecovery: { [ARCANE_RECOVERY]: { 1: 1 } } })).toEqual(rested);
    // The use is once a day: a long rest without dawn keeps it.
    expect(longRest(rested, wizard, ATE).spent).toEqual({ [ARCANE_RECOVERY]: 1 });
    expect(longRest(rested, wizard, { ...ATE, dawn: true }).spent).toEqual({});
  });

  it("recovers no slot of level 6 or higher, and no Pact Magic slot", () => {
    const character = played2014({
      ...wizard.built,
      classLevels: { wizard: 20, warlock: 3 },
      spellSlots: [4, 3, 3, 3, 3, 2, 2, 1, 1],
      pactSlots: { count: 2, level: 2 },
    });
    const play = playOf(character, { slotsSpent: { regular: { 5: 1, 6: 1 }, pact: 2 } });
    expect(slotRecoveries(play, character)[0]).toEqual({ featureId: ARCANE_RECOVERY, limit: 10, slots: [{ level: 5, spent: 1 }] });
    const rested = shortRest(play, character, { slotRecovery: { [ARCANE_RECOVERY]: { 6: 1 } } });
    expect(rested).toMatchObject({ slotsSpent: { regular: { 5: 1, 6: 1 } }, spent: {} });
  });

  it("allows picks up to the limit and the spent slots", () => {
    const recovery: SlotRecovery = {
      featureId: "a",
      limit: 5,
      slots: [
        { level: 1, spent: 2 },
        { level: 3, spent: 1 },
      ],
    };
    expect(allowedSlotPicks(recovery, { 1: 9 })).toEqual({ 1: 2 });
    expect(allowedSlotPicks(recovery, { 1: 2, 3: 1 })).toEqual({ 1: 2, 3: 1 });
    expect(allowedSlotPicks({ ...recovery, limit: 4 }, { 1: 2, 3: 1 })).toEqual({ 1: 2 });
    expect(allowedSlotPicks(recovery, { 2: 1 })).toEqual({});
  });

  it.each([
    ["2014 Wizard", wizard, ARCANE_RECOVERY, "dawn"],
    ["2014 Circle of the Land", playedEntity(classCharacter2014({ druid: 6 })), "subclass/druid/circle-of-the-land/natural-recovery", "long rest"],
    ["2024 Wizard", playedEntity2024(classCharacter2024("srd52:wizard", 5)), "srd52:wizard/arcane-recovery", "long rest"],
    ["2024 Circle of the Land", playedEntity2024(classCharacter2024("srd52:druid", 6)), "srd52:circle-of-the-land/natural-recovery", "long rest"],
  ] as const)("finds the slot recovery of a %s from the built character", (_, character, featureId, recharge) => {
    const play = playOf(character, { slotsSpent: { regular: { 1: 1 }, pact: 0 } });
    expect(slotRecoveries(play, character)).toEqual([{ featureId, limit: 3, slots: [{ level: 1, spent: 1 }] }]);
    const rested = shortRest(play, character, { slotRecovery: { [featureId]: { 1: 1 } } });
    expect(rested).toMatchObject({ slotsSpent: { regular: {} }, spent: { [featureId]: 1 } });
    expect(shortRest(rested, character).spent).toEqual({ [featureId]: 1 });
    expect(longRest(rested, character, ATE).spent).toEqual(recharge === "dawn" ? { [featureId]: 1 } : {});
    expect(longRest(rested, character, { ...ATE, dawn: true }).spent).toEqual({});
  });

  it("gives back a part of a count by the rules of its class level", () => {
    const sorcerer = withResource({ sorcerer: 20 }, "sorcery-points");
    const spentAll = playOf(sorcerer.character, { spent: { [sorcerer.id]: sorcerer.max } });
    expect(backOf(spentAll, sorcerer.character, "short")).toMatchObject({ [sorcerer.id]: 4 });
    expect(backOf(spentAll, sorcerer.character, "long")).toMatchObject({ [sorcerer.id]: 20 });
    const [bard4, bard5] = [withResource({ bard: 4 }, "bardic-inspiration"), withResource({ bard: 5 }, "bardic-inspiration")];
    expect(backOf(playOf(bard4.character), bard4.character, "short")).not.toHaveProperty([bard4.id]);
    expect(backOf(playOf(bard5.character, { spent: { [bard5.id]: 2 } }), bard5.character, "short")).toMatchObject({ [bard5.id]: 2 });
  });

  it("gives back one use of a 2024 Second Wind, and a Long Rest all of them", () => {
    const fighter = playedEntity2024(classCharacter2024("srd52:fighter", 1));
    const id = "srd52:fighter/second-wind";
    const play = playOf(fighter, { spent: { [id]: 2 } });
    expect(shortRest(play, fighter).spent).toEqual({ [id]: 1 });
    expect(longRest(play, fighter, ATE).spent).toEqual({});
  });
});

describe("a Long Rest", () => {
  const used: Partial<PlayState> = {
    currentHp: 1,
    tempHp: 4,
    deathSaves: { successes: 1, failures: 2 },
    slotsSpent: { regular: { 1: 4, 3: 1 }, pact: 1 },
    concentration: "fly",
    conditions: ["poisoned"],
    exhaustion: 2,
    inspiration: true,
    spent: { [ARCANE_RECOVERY]: 1, unknown: 1 },
  };

  it("restores the character, and keeps the conditions and Inspiration", () => {
    expect(longRest(playOf(wizard, used), wizard, { ...ATE, dawn: true })).toEqual(
      playOf(wizard, { conditions: ["poisoned"], inspiration: true, exhaustion: 1, spent: { unknown: 1 } }),
    );
  });

  it("lowers the exhaustion by 1 only with food and water, in both editions", () => {
    for (const character of [wizard, played2024({ maxHitPoints: 30 })]) {
      const levelAfter = (ateAndDrank: boolean, exhaustion: number) => longRest(playOf(character, { exhaustion }), character, { ateAndDrank }).exhaustion;
      expect([levelAfter(true, 2), levelAfter(false, 2), levelAfter(true, 0)]).toEqual([1, 2, 0]);
    }
  });

  it("heals to the maximum of the exhaustion level after the rest", () => {
    const character = played2014({ maxHitPoints: 45 });
    const play = playOf(character, { currentHp: 0, exhaustion: 4 });
    expect(longRest(play, character, { ateAndDrank: true }).currentHp).toBe(45);
    expect(longRest(play, character, { ateAndDrank: false }).currentHp).toBe(22);
  });

  it("gives back half the 2014 Hit Dice, the largest first", () => {
    const character = playedEntity(classCharacter2014({ fighter: 3, wizard: 2 }));
    const play = playOf(character, { hitDiceSpent: { d10: 3, d6: 2, d12: 1 } });
    expect(hitDiceBack(play, character)).toEqual({ d10: 2 });
    expect(longRest(play, character, ATE).hitDiceSpent).toEqual({ d10: 1, d6: 2, d12: 1 });
    expect(hitDiceBack(playOf(character, { hitDiceSpent: { d10: 1, d6: 2 } }), character)).toEqual({ d10: 1, d6: 1 });
    const first = played2014({ hitPointDice: { d8: 1 } });
    expect(hitDiceBack(playOf(first, { hitDiceSpent: { d8: 1 } }), first)).toEqual({ d8: 1 });
  });

  it("gives back all 2024 Hit Point Dice", () => {
    const character = played2024({ maxHitPoints: 40, hitPointDice: { d10: 3, d6: 2 } });
    const play = playOf(character, { hitDiceSpent: { d10: 3, d6: 2 } });
    expect(hitDiceBack(play, character)).toEqual({ d10: 3, d6: 2 });
    expect(longRest(play, character, ATE).hitDiceSpent).toEqual({});
  });

  it("gives back a count that has only a short rest rule", () => {
    const { character, id } = withResource({ monk: 5 }, "ki");
    expect(backOf(playOf(character, { spent: { [id]: 4 } }), character, "long")).toMatchObject({ [id]: 4 });
  });

  it("uses the rule that gives back more when a count has a rule for both rests", () => {
    const [resource] = withResource({ monk: 5 }, "ki").character.built.resources;
    const rest = [
      { rest: "short", amount: "all" },
      { rest: "long", amount: 1 },
    ] as const;
    const both = played2014({ maxHitPoints: 10, resources: [{ ...resource, id: "a", max: 5, rest, replaces: [] }] });
    expect(longRest(playOf(both, { spent: { a: 5 } }), both, ATE).spent).toEqual({});
  });

  it("changes nothing for a rested character", () => {
    expect(longRest(playOf(wizard), wizard, ATE)).toEqual(playOf(wizard));
  });
});

describe("the uses of the items", () => {
  const item = (key: string, uses: ItemUsesEntry2014["uses"], optionIds: string[] = []): ItemUsesEntry2014 => ({
    id: `item/other-magic-items/${key}`,
    list: "other-magic-items",
    key,
    name: key,
    uses,
    consumed: false,
    source: "srd",
    optionIds,
  });
  const row = (key: string, quantity: number) => ({ list: "other-magic-items", key, name: key, quantity }) as InventoryItem2014;
  const wand = item("wand", { unit: "charge", amount: 7, recharge: "dawn", recover: "1d6 + 1" });
  const WAND = wand.id;
  const character = played2014({ maxHitPoints: 10, itemUses: [wand], inventory: [row("wand", 1)] });

  it("come back at Dawn: the Wand of Magic Missiles with 4 of 7 charges spent and a roll of 3", () => {
    const entity = select2014(classCharacter2014({ wizard: 1 }), ["other-magic-items"], "wand-of-magic-missiles");
    const held = playedEntity(setOptionValue2014(entity, ["other-magic-items", "wand-of-magic-missiles"], { quantity: 1, equipped: true }));
    const id = "item/other-magic-items/wand-of-magic-missiles";
    const play = playOf(held, { spent: { [id]: 4 } });
    expect(dawn(play, held, { [id]: 3 }).spent).toEqual({ [id]: 1 });
  });

  it("start a roll at its highest result, and stop at the spent count", () => {
    const useOf = (spent: number) => {
      const [{ back, most, roll }] = restUses(playOf(character, { spent: { [WAND]: spent } }), character, "dawn");
      return { back, most, roll };
    };
    expect(useOf(7)).toEqual({ back: 7, most: 7, roll: "1d6 + 1" });
    expect(useOf(2)).toEqual({ back: 2, most: 2, roll: "1d6 + 1" });
    const play = playOf(character, { spent: { [WAND]: 5 } });
    expect(dawn(play, character, { [WAND]: 99 }).spent).toEqual({});
    expect(dawn(play, character, { [WAND]: 0 })).toEqual(play);
  });

  it("come back by the highest result of a roll at a Short Rest and a Long Rest", () => {
    const afterRests = (recharge: string) => {
      const ring = played2014({
        maxHitPoints: 10,
        itemUses: [item("ring", { unit: "charge", amount: 10, recharge, recover: "1d6" })],
        inventory: [row("ring", 1)],
      });
      const id = ring.built.itemUses[0].id;
      const play = playOf(ring, { spent: { [id]: 9 } });
      return [shortRest(play, ring).spent[id], longRest(play, ring, ATE).spent[id]];
    };
    expect([afterRests("short-rest"), afterRests("long-rest"), afterRests("7 days")]).toEqual([
      [3, 3],
      [9, 3],
      [9, 9],
    ]);
  });

  it("can take a number of the user when the highest result of the roll is 0", () => {
    const zero = played2014({ maxHitPoints: 10, itemUses: [{ ...wand, uses: { ...wand.uses, recover: "1d4 - 4" } }], inventory: [row("wand", 1)] });
    const play = playOf(zero, { spent: { [WAND]: 3 } });
    expect(restUses(play, zero, "dawn")).toMatchObject([{ spent: 3, back: 0, most: 3 }]);
    expect(dawn(play, zero)).toEqual(play);
    expect(dawn(play, zero, { [WAND]: 1 }).spent).toEqual({ [WAND]: 2 });
  });

  it("have no count for a row with no copies, and keep its spent uses", () => {
    const none = played2014({ maxHitPoints: 10, itemUses: [wand], inventory: [row("wand", 0)] });
    expect(playCounts(none)).toEqual([]);
    const play = playOf(none, { spent: { [WAND]: 3 } });
    expect(longRest(play, none, { ...ATE, dawn: true })).toEqual(play);
  });

  it("read the highest result of a roll", () => {
    expect(["1d6 + 4", "d6", "2d4-1", "3", "10 − 1d4", "1 - 4", "the DM says"].map(highestRoll)).toEqual([10, 6, 7, 3, 9, 0, null]);
  });

  it("come back in a Long Rest only when dawn came", () => {
    const play = playOf(character, { spent: { [WAND]: 4 } });
    expect(longRest(play, character, { ateAndDrank: true }).spent).toEqual({ [WAND]: 4 });
    expect(longRest(play, character, { ateAndDrank: true, dawn: true, dawnBack: { [WAND]: 3 } }).spent).toEqual({ [WAND]: 1 });
  });

  it("follow the recharge, the number and the quantity of each item, and the options with their own uses", () => {
    const staff = item("staff", { options: [{ name: "Absorb", uses: { amount: 1, recharge: "long-rest" } }, { name: "Light" }] }, ["absorb", "light"]);
    const horn = item("horn", { unit: "use", amount: 3, recharge: "short-rest", recover: 1 });
    const gem = item("gem", { unit: "use", amount: 1, recharge: "none", recover: "all" });
    const all = played2014({ maxHitPoints: 10, itemUses: [staff, horn, gem], inventory: [row("staff", 1), row("horn", 2), row("gem", 1)] });
    const play = playOf(all, { spent: { absorb: 1, [horn.id]: 6, [gem.id]: 1 } });
    expect(playCounts(all).map(({ id, name, amount }) => [id, name, amount])).toEqual([
      ["absorb", "staff: Absorb", 1],
      [horn.id, "horn", 6],
      [gem.id, "gem", 1],
    ]);
    expect(shortRest(play, all).spent).toEqual({ absorb: 1, [horn.id]: 5, [gem.id]: 1 });
    expect(longRest(play, all, ATE).spent).toEqual({ [horn.id]: 5, [gem.id]: 1 });
    expect(dawn(play, all)).toEqual(play);
  });

  it("list a resource with a dawn rule at its number", () => {
    const [resource] = wizard.built.resources.length ? wizard.built.resources : withResource({ monk: 5 }, "ki").character.built.resources;
    const dawnOnly = played2014({ maxHitPoints: 10, resources: [{ ...resource, id: "a", max: 5, rest: [{ rest: "dawn", amount: 2 }], replaces: [] }] });
    const play = playOf(dawnOnly, { spent: { a: 4 } });
    expect(restUses(play, dawnOnly, "dawn")).toMatchObject([{ spent: 4, back: 2, most: 2 }]);
    expect(dawn(play, dawnOnly, { a: 4 }).spent).toEqual({ a: 2 });
  });
});
