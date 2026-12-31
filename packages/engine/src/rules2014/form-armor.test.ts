// The Armor Class of a character in the form of a creature: docs/design/wild-shape.md ("Armor Class").

import { describe, expect, it } from "vitest";
import type { PlayForm } from "../play/state.ts";
import { creature } from "../play/testing.ts";
import { built, character, formOf, optionsWith } from "./form-testing.ts";
import { type Built2014, type Entity2014, select2014 } from "./index.ts";

const acRows = ({ armorClassOptions }: Built2014) => armorClassOptions.map(({ name, ac }) => `${name}: ${ac}`);
const SHIELD = "armor/shield";
const barbarian = character({ barbarian: 1, druid: 4 }, { scores: { con: 16, dex: 14, str: 15, wis: 13 } });

describe("Armor Class", () => {
  it("of a barbarian and druid with Constitution 16 as a Brown Bear is 13, and the menu has the row Brown Bear (natural armor) with 11", () => {
    const bear = built(barbarian, formOf("brown-bear"));
    expect(bear.armorClass).toBe(13);
    expect(acRows(bear)).toEqual(["Brown Bear (natural armor): 11", "Unarmored Defense (10 + DEX + CON): 13"]);
  });

  const armored = character(
    { druid: 5 },
    { items: { [SHIELD]: true, "armor/leather": true, "armor/hide": true }, values: { wornArmor: "leather", wieldedShield: "shield" } },
  );

  it("of a Wolf that wears a Shield is 15, and the menu has no row for the merged armor", () => {
    const wolf = built(armored, formOf("wolf", { unmerged: [SHIELD] }));
    expect(wolf).toMatchObject({ armorClass: 15, baseArmorClass: 13, wornArmor: null, wornArmorStats: null, shield: "shield", shieldStats: { baseAc: 2 } });
    expect(acRows(wolf)).toEqual(["Wolf (natural armor) + Shield: 15"]);
  });

  it("of a Wolf with each item merged is that of the stat block", () => {
    const wolf = built(armored, formOf("wolf"));
    expect(wolf).toMatchObject({ armorClass: 13, armorClassFormula: "form", wornArmor: null, shield: null, shieldStats: null });
    expect(acRows(wolf)).toEqual(["Wolf (natural armor): 13"]);
  });

  it("has a row for the armor that the form wears, with the Dexterity of the form", () => {
    const cat = built(armored, formOf("cat", { unmerged: [SHIELD, "armor/leather", "armor/hide"] }));
    expect(acRows(cat)).toEqual(["Cat + Shield: 14", "Leather + Shield: 15"].map((row) => row.replace("Leather", cat.wornArmorStats?.name ?? "")));
    expect(cat).toMatchObject({ armorClass: 15, baseArmorClass: 13, wornArmor: "leather", armorClassFormula: "leather+shield" });
  });

  it("shows the pick for this form while it is in the list, and the form wears the same items", () => {
    const pick = (shownAc: PlayForm["shownAc"], unmerged = [SHIELD, "armor/leather"]) => built(armored, formOf("cat", { unmerged, shownAc }));
    expect(pick("form")).toMatchObject({ armorClass: 14, armorClassFormula: "form+shield", wornArmor: "leather" });
    expect(pick({ armor: "leather", shield: "shield" })).toMatchObject({ armorClass: 15 });
    expect(pick({ armor: "leather", shield: "shield" }, [SHIELD])).toMatchObject({ armorClass: 14 });
    const bear = built(barbarian, formOf("brown-bear", { shownAc: "form" }));
    expect(bear).toMatchObject({ armorClass: 11, baseArmorClass: 11 });
    expect(built(barbarian, formOf("brown-bear", { shownAc: { armor: null, shield: null } })).armorClass).toBe(13);
  });

  it("of a barbarian and druid who wears Leather armor as a Brown Bear has no row for Unarmored Defense", () => {
    const items = { "armor/leather": true, [SHIELD]: true };
    const wearer = character(
      { barbarian: 1, druid: 4 },
      { scores: { con: 16, str: 13, wis: 13 }, items, values: { wornArmor: "leather", wieldedShield: "shield" } },
    );
    const bear = built(wearer, formOf("brown-bear", { unmerged: ["armor/leather"] }));
    expect(bear.armorClassOptions).toMatchObject([
      { key: "form", ac: 11 },
      { key: "leather", ac: 11 },
    ]);
    expect(bear.armorClass).toBe(11);
    expect(built(wearer, formOf("brown-bear", { unmerged: [SHIELD] })).armorClassOptions).toMatchObject([
      { key: "form+shield", ac: 13 },
      { key: "unarmored-defense-barbarian+shield", ac: 15 },
    ]);
  });

  it("of a monk and druid with a Shield has no row for the formula that does not allow a shield", () => {
    const monk = character(
      { monk: 1, druid: 4 },
      { scores: { wis: 18, dex: 13 }, items: { [SHIELD]: true }, values: { wornArmor: null, wieldedShield: "shield" } },
    );
    expect(built(monk, formOf("wolf")).armorClass).toBe(16);
    expect(built(monk, formOf("wolf", { unmerged: [SHIELD] })).armorClassOptions).toMatchObject([{ key: "form+shield", ac: 15 }]);
  });

  it("does not add the Shield when the note of the stat block names one", () => {
    const guard = built(armored, formOf(creature("guard"), { source: "shapechange", unmerged: [SHIELD] }));
    expect(guard.armorClassOptions).toMatchObject([{ key: "form", ac: 16 }]);
    expect(guard.armorClass).toBe(16);
  });

  it("has the bonus of worn Bracers of Defense only without armor and without a shield", () => {
    const bracers = "other-magic-items/bracers-of-defense";
    const wearer = character({ druid: 5 }, { items: { [bracers]: true, [SHIELD]: true }, values: { wieldedShield: "shield" } });
    const armorClass = (key: string, unmerged: string[]) => built(wearer, formOf(key, { source: "shapechange", unmerged })).armorClass;
    expect([armorClass("wolf", [bracers]), armorClass("wolf", [bracers, SHIELD])]).toEqual([15, 15]);
    expect(armorClass("knight", [bracers])).toBe(18);
  });

  it("has the bonus of the Defense fighting style only in armor, also in that of the stat block", () => {
    const parts = { scores: { str: 13, wis: 13 }, items: { "armor/leather": true }, values: { wornArmor: "leather" } };
    const fighter = select2014(character({ fighter: 1, druid: 4 }, parts), ["class", "fighter", "fighting-style"], "defense");
    const armorClass = (key: string, unmerged: string[]) => built(fighter, formOf(key, { source: "shapechange", unmerged })).armorClass;
    expect(armorClass("knight", [])).toBe(19);
    expect([armorClass("wolf", []), armorClass("wolf", ["armor/leather"])]).toEqual([13, 14]);
  });

  it("does not have the natural armor of the race", () => {
    const formula = { key: "natural-armor-lizardfolk", name: "Natural Armor (13 + DEX)", base: 13, abilities: ["dex" as const], shield: true };
    const race = { key: "lizard", name: "Lizard", size: "medium" as const, speed: 30, armorClassFormulas: [formula] };
    const options = optionsWith({ races: [race] });
    const lizard = { selections: [{ key: "race", option: { key: "lizard" } }] } as Entity2014;
    expect(built(lizard, undefined, options).armorClass).toBe(13);
    expect(acRows(built(lizard, formOf("cat"), options))).toEqual(["Cat: 12"]);
  });
});
