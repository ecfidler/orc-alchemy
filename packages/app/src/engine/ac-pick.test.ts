import { beforeAll, describe, expect, test } from "vitest";
import { acBoxName, acMenu, acMenuTitle, acRowName } from "./ac-pick.ts";
import type { PlayedEntity } from "./character-2014.ts";
import { loadEngine2014 } from "./engine-2014.ts";
import { characterFile, exportBundle, readCharacterFile } from "./import.ts";
import { type AcPick, acPick, setAcPick } from "./play.ts";
import { sheetOf } from "./sheet.ts";
import { strictCharacter } from "./test-characters.ts";

const named = (key: string | null, name: string) => (key === null ? null : { key, name });
const NAMED = [
  { armor: named("plate", "Plate"), shield: named("shield", "Shield"), ac: 20, shown: false },
  { armor: named("chain-mail", "Chain Mail"), shield: null, ac: 16, shown: true },
  { armor: null, shield: named("shield", "Shield"), ac: 15, shown: false },
  { armor: null, shield: null, ac: 13, shown: false },
];

test("a row name is its armor and shield, or Unarmored", () => {
  expect(NAMED.map(acRowName)).toEqual(["Plate + Shield", "Chain Mail", "Unarmored + Shield", "Unarmored"]);
});

test("the menu: each row with its AC; the row whose AC shows is checked", () => {
  const { entries, checked } = acMenu(NAMED);
  expect(entries.map(({ value, text, note }) => [value, text, note])).toEqual([
    ["plate/shield", "Plate + Shield", "20"],
    ["chain-mail/", "Chain Mail", "16"],
    ["/shield", "Unarmored + Shield", "15"],
    ["/", "Unarmored", "13"],
  ]);
  expect(entries.map((entry) => entry.pick)).toEqual([
    { armor: "plate", shield: "shield" },
    { armor: "chain-mail", shield: null },
    { armor: null, shield: "shield" },
    { armor: null, shield: null },
  ]);
  expect(checked).toBe("chain-mail/");
  // The values are distinct, so a pick finds one entry.
  expect(new Set(entries.map((entry) => entry.value)).size).toBe(entries.length);
});

test("with no row that shows, no entry is checked; with no rows, the menu is empty", () => {
  expect(acMenu(NAMED.map((row) => ({ ...row, shown: false }))).checked).toBe("");
  expect(acMenu([])).toMatchObject({ entries: [], checked: "" });
});

test("pickOf gives the pair of an entry, and null for a value that is not in the menu", () => {
  const { entries, pickOf } = acMenu(NAMED);
  expect(entries.map((entry) => pickOf(entry.value))).toEqual(entries.map((entry) => entry.pick));
  expect(pickOf("leather/")).toBeNull();
  expect(pickOf("worn")).toBeNull();
});

test("the name of the box and the title of the menu", () => {
  expect(acBoxName(18)).toBe("Armor class, 18");
  expect(acMenuTitle()).toBe("Show AC for");
  expect(acMenuTitle("15")).toBe("Show AC for (your normal 15)");
});

describe("with the engine", () => {
  beforeAll(() => loadEngine2014());
  /** fighter-20 with no worn armor and no wielded shield, and with this AC pick, as a saved character of before the worn pair. */
  const unworn = (pick: AcPick) => {
    const { wornArmor: _armor, wieldedShield: _shield, ...values } = strictCharacter("fighter-20").entity.values!;
    const character = strictCharacter("fighter-20");
    return { ...character, entity: setAcPick({ ...character.entity, values }, pick) };
  };
  const checkedOf = (character: PlayedEntity) => acMenu(sheetOf(character).armorClassOptions).checked;

  test("given a stored AC pick and no worn armor, the pair of the pick is the worn pair: its row is checked; export and import keep it", () => {
    const character = unworn({ armor: "chain-mail", shield: "shield" });
    const sheet = sheetOf(character);
    expect(sheet.armorClass).toBe(18);
    expect(sheet.armorClassOptions.filter((row) => row.worn || row.shown).map((row) => [acRowName(row), row.worn, row.shown])).toEqual([
      ["Chain mail + Shield", true, true],
    ]);
    expect(checkedOf(character)).toBe("chain-mail/shield");
    // Export and import, as one file and as a bundle: the pair shows.
    for (const file of [characterFile(character), exportBundle([character], "test")]) {
      const imported = readCharacterFile(JSON.stringify(file)).characters[0]!;
      expect(imported.entity.values).toEqual(character.entity.values);
      expect(sheetOf(imported).armorClass).toBe(18);
    }
  });

  test("an unarmored AC pick with nothing worn is the worn pair: Unarmored is checked", () => {
    const character = unworn({ armor: null, shield: null });
    expect(acPick(character.entity)).toEqual({ armor: null, shield: null });
    expect(sheetOf(character).armorClass).toBe(13);
    expect(checkedOf(character)).toBe("/");
  });

  test("a stored worn pair wins over a stored AC pick; a stored pick of a pair that is not in the table is ignored", () => {
    const fighter = strictCharacter("fighter-20");
    expect(sheetOf({ ...fighter, entity: setAcPick(fighter.entity, { armor: "chain-mail", shield: null }) }).armorClass).toBe(20);
    expect(sheetOf(unworn({ armor: "leather", shield: null })).armorClass).toBe(20);
  });
});
