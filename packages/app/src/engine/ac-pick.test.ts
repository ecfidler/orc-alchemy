import { readFileSync } from "node:fs";
import { join } from "node:path";
import { beforeAll, describe, expect, test } from "vitest";
import { equipPair, type ItemInfoOf, type ItemsContext, itemInfoOf, setWornPair, swapToast, wornPair } from "../items/equipped.ts";
import { AC_MENU_TITLE, acBoxName, acMenu, acRowName, acShown } from "./ac-pick.ts";
import { engine, loadEngine, type StrictEntity } from "./engine.ts";
import { characterFile, exportBundle, readCharacterFile } from "./import.ts";
import { acPick, setAcPick } from "./play.ts";
import { toSheet } from "./sheet.ts";
import { keyToName } from "./sheet-text.ts";
import { srdList } from "./srd-lists.ts";

// The rows of fighter-20: plate and a shield worn.
const ROWS = [
  { armor: "chain-mail", shield: "shield", ac: 18 },
  { armor: "chain-mail", shield: null, ac: 16 },
  { armor: "plate", shield: "shield", ac: 20 },
  { armor: "plate", shield: null, ac: 18 },
  { armor: null, shield: "shield", ac: 15 },
  { armor: null, shield: null, ac: 13 },
];
const PLATE_SHIELD = { armor: "plate", shield: "shield" };

test("the AC of the worn pair shows, and its row is worn and shown", () => {
  expect(acShown(ROWS, PLATE_SHIELD, 13)).toEqual({ ac: 20, wornRow: 2, shownRow: 2 });
  expect(acShown(ROWS, { armor: null, shield: null }, 13)).toEqual({ ac: 13, wornRow: 5, shownRow: 5 });
});

test("the best pair of wornPair shows with no tag worn, also when another row has a better AC; with no row, the AC with no armor shows", () => {
  expect(acShown(ROWS, { armor: "chain-mail", shield: "shield", from: "best" }, 13)).toEqual({ ac: 18, wornRow: null, shownRow: 0 });
  expect(acShown(ROWS.slice(0, 5), { armor: null, shield: null, from: "best" }, 13)).toEqual({ ac: 13, wornRow: null, shownRow: null });
});

test("with no worn pair, or a worn pair that is not in the table, the best AC shows, no row is worn, and the first row with that AC shows", () => {
  expect(acShown(ROWS, null, 13)).toEqual({ ac: 20, wornRow: null, shownRow: 2 });
  for (const worn of [
    { armor: "leather", shield: null },
    { armor: "plate", shield: "buckler" },
    { armor: null, shield: "shield-of-faith" },
  ])
    expect(acShown(ROWS, worn, 13), JSON.stringify(worn)).toEqual({ ac: 20, wornRow: null, shownRow: 2 });
  // An AC of the engine above each row: no row shows it.
  expect(acShown(ROWS.slice(5), null, 15)).toEqual({ ac: 15, wornRow: null, shownRow: null });
});

test("with no rows, the AC of the engine shows", () => {
  expect(acShown([], { armor: "plate", shield: null }, 12)).toEqual({ ac: 12, wornRow: null, shownRow: null });
});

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
  expect(AC_MENU_TITLE).toBe("Show AC for");
});

describe("with the engine", () => {
  let info: ItemInfoOf;
  beforeAll(async () => {
    await loadEngine();
    info = itemInfoOf(await srdList("armor"), []);
  });
  const VALUES = "~:orcpub.entity.strict/values";
  const AC_PICK = "~:orc-alchemy.play/ac-pick";
  const valuesOf = (entity: StrictEntity) => (JSON.parse(JSON.stringify(entity))[VALUES] ?? {}) as Record<string, unknown>;
  const fighter = (): StrictEntity => JSON.parse(readFileSync(join(import.meta.dirname, "../../../../fixtures/characters/fighter-20.strict.json"), "utf8"));
  /** fighter-20 with no worn armor and no wielded shield, as a saved character with an AC pick and nothing worn. */
  const unworn = (): StrictEntity => {
    const strict = fighter() as Record<string, Record<string, unknown>>;
    for (const key of ["worn-armor", "wielded-shield"]) delete strict[VALUES]![`~:orcpub.dnd.e5.character/${key}`];
    return strict;
  };
  const sheetOf = (entity: StrictEntity) => toSheet(engine().evaluate(entity).built, entity);
  const checkedOf = (entity: StrictEntity) => acMenu(sheetOf(entity).armorClassOptions).checked;
  const ctxOf = (entity: StrictEntity): ItemsContext => ({ entity, built: engine().evaluate(entity).built, info });
  const nameOf = (_list: string, key: string) => keyToName(key);

  test("given a stored AC pick and no worn armor, the pair of the pick is the worn pair: its row is checked; export and import keep it", () => {
    const entity = setAcPick(engine(), unworn(), { armor: "chain-mail", shield: "shield" });
    const sheet = sheetOf(entity);
    expect(sheet.armorClass).toBe(18);
    expect(sheet.armorClassOptions.filter((row) => row.worn || row.shown).map((row) => [acRowName(row), row.worn, row.shown])).toEqual([
      ["Chain Mail + Shield", true, true],
    ]);
    expect(checkedOf(entity)).toBe("chain-mail/shield");
    expect(wornPair(entity, engine().evaluate(entity).built)).toEqual({ armor: "chain-mail", shield: "shield", from: "ac-pick" });
    // Export and import, as one file and as a bundle: the pair shows.
    for (const read of [readCharacterFile(JSON.stringify(characterFile({ entity }))), readCharacterFile(JSON.stringify(exportBundle([{ entity }], "test")))]) {
      const imported = read.characters[0]!.entity;
      expect(valuesOf(imported)).toEqual(valuesOf(entity));
      expect(sheetOf(imported).armorClass).toBe(18);
    }
  });

  test("an unarmored AC pick with nothing worn is the worn pair: Unarmored is checked", () => {
    const entity = setAcPick(engine(), unworn(), { armor: null, shield: null });
    expect(acPick(entity)).toEqual({ armor: null, shield: null });
    expect(sheetOf(entity).armorClass).toBe(13);
    expect(checkedOf(entity)).toBe("/");
  });

  test("a stored worn pair wins over a stored AC pick; a stored pick of a pair that is not in the table is ignored", () => {
    expect(sheetOf(setAcPick(engine(), fighter(), { armor: "chain-mail", shield: null })).armorClass).toBe(20);
    const ignored = setAcPick(engine(), unworn(), { armor: "leather", shield: null });
    expect(sheetOf(ignored).armorClass).toBe(20);
    expect(wornPair(ignored, engine().evaluate(ignored).built).from).toBe("best");
  });

  test("given Chain mail and a Shield equipped, a pick of Leather armor equips Leather and no shield; the record has worn-armor, and the toast names the two armors", () => {
    const e = engine();
    let entity = e.addInventoryItem(fighter(), "armor", "leather") as StrictEntity;
    entity = setWornPair(e, ctxOf(entity), { armor: "chain-mail", shield: "shield" }).entity;
    expect(checkedOf(entity)).toBe("chain-mail/shield");
    const change = equipPair(e, ctxOf(entity), { armor: "leather", shield: null }, nameOf);
    expect(change.status).toBe("Leather equipped in place of Chain Mail.");
    expect(swapToast(keyToName("leather"), keyToName("chain-mail"))).toBe(change.status);
    const values = valuesOf(change.entity);
    expect([values["~:orcpub.dnd.e5.character/worn-armor"], values["~:orcpub.dnd.e5.character/wielded-shield"]]).toEqual(["~:leather", "~:none"]);
    expect(values[AC_PICK]).toBeUndefined();
    expect(checkedOf(change.entity)).toBe("leather/");
    // A pick that only takes the shield off replaces nothing: no toast.
    expect(equipPair(e, ctxOf(entity), { armor: "chain-mail", shield: null }, nameOf).status).toBe("");
  });

  test("given a saved character with an AC pick and nothing worn, a pick writes the worn pair and removes the AC pick", () => {
    const e = engine();
    const entity = setAcPick(e, unworn(), { armor: "chain-mail", shield: "shield" });
    const change = equipPair(e, ctxOf(entity), { armor: "plate", shield: "shield" }, nameOf);
    const values = valuesOf(change.entity);
    expect([values["~:orcpub.dnd.e5.character/worn-armor"], values["~:orcpub.dnd.e5.character/wielded-shield"], values[AC_PICK]]).toEqual([
      "~:plate",
      "~:shield",
      undefined,
    ]);
    expect(change.status).toBe("Plate equipped in place of Chain Mail.");
    expect(checkedOf(change.entity)).toBe("plate/shield");
  });
});
