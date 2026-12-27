import { beforeAll, expect, test } from "vitest";
import { evaluationOf, type SavedCharacter } from "./character-2014.ts";
import { loadEngine2014 } from "./engine-2014.ts";
import { type PrepareCount, sheetOf } from "./sheet.ts";
import { prepareCountText, prepareSpells } from "./spell-prepare.ts";
import type { SpellLookup, SpellRecordResult } from "./spells.ts";
import { setPrepared } from "./spells.ts";
import { buildCharacter, strictCharacter } from "./test-characters.ts";

// The prepare rule (ORC-287, docs/design/spells-panel.md "Preparing spells").

beforeAll(() => loadEngine2014());

const spellcastingOf = (character: SavedCharacter) => sheetOf(character).spellcasting!;
const prepareAll = (character: SavedCharacter, className: string, keys: string[]): SavedCharacter => ({
  ...character,
  entity: keys.reduce((entity, key) => setPrepared(evaluationOf(entity), className, key, true), character.entity),
});

/** A Life cleric 5 with Wisdom 16: a limit of 8 (5 + 3), and no prepared spell. */
const lifeCleric5 = () =>
  buildCharacter([["cleric", 5]], [[["class", "cleric", "levels", "level-1", "divine-domain"], "life-domain"]], {
    str: 10,
    dex: 12,
    con: 14,
    int: 8,
    wis: 16,
    cha: 13,
  });

/** Nine spells of the cleric list up to the 3rd level that are not Life domain spells. */
const NINE = ["command", "detect-magic", "guiding-bolt", "healing-word", "sanctuary", "shield-of-faith", "aid", "prayer-of-healing", "spirit-guardians"];

test("the count text in each state, with and without the class name", () => {
  const count = (prepared: number, limit: number | null): PrepareCount => {
    const [state, remove] =
      limit === null
        ? (["no-limit", 0] as const)
        : prepared < limit
          ? (["under", 0] as const)
          : prepared === limit
            ? (["at", 0] as const)
            : (["over", prepared - limit] as const);
    return { className: "Cleric", prepared, limit, state, remove, left: limit === null ? null : limit - prepared };
  };
  expect(prepareCountText(count(5, 8), false)).toBe("5 of 8 prepared");
  expect(prepareCountText(count(8, 8), true)).toBe("Cleric: 8 of 8 prepared");
  expect(prepareCountText(count(9, 8), false)).toBe("9 of 8 prepared. Remove 1 spell.");
  expect(prepareCountText(count(10, 8), true)).toBe("Cleric: 10 of 8 prepared. Remove 2 spells.");
  expect(prepareCountText(count(3, null), false)).toBe("3 prepared");
  expect(prepareCountText(count(3, null), true)).toBe("Cleric: 3 prepared");
});

test("the Life cleric 9 of the e2e tests has 8 of 12 prepared: the domain spells and the cantrips are not in the count", () => {
  const spellcasting = spellcastingOf(strictCharacter("life-cleric-9"));
  expect(spellcasting.prepareCounts).toEqual([{ className: "Cleric", prepared: 8, limit: 12, state: "under", remove: 0, left: 4 }]);
  // A cleric knows its full class list, so the spells that it can prepare and has not prepared are in the sheet model.
  const firstLevel = spellcasting.byLevel.find((row) => row.level === 1)!.spells;
  expect(firstLevel.find((spell) => spell.key === "command")).toMatchObject({ prepared: false, prepareKind: "can-change" });
  const kinds = new Map(firstLevel.map((spell) => [spell.key, spell.prepareKind]));
  expect([kinds.get("bless"), kinds.get("cure-wounds"), kinds.get("command"), kinds.get("healing-word")]).toEqual([
    "always",
    "always",
    "can-change",
    "can-change",
  ]);
}, 20_000);

test("the spells with a prepare box: no cantrip, each with its kind, and the names of the records when a lookup is there", () => {
  const spellcasting = spellcastingOf(strictCharacter("life-cleric-9"));
  const rows = prepareSpells(spellcasting, "Cleric");
  expect(rows.some((spell) => spell.level === 0)).toBe(false);
  expect(rows.filter((spell) => spell.prepareKind === "can-change" && spell.prepared)).toHaveLength(spellcasting.prepareCounts[0]!.prepared);
  const byKey = new Map(rows.map((spell) => [spell.key, spell]));
  expect([byKey.get("bless"), byKey.get("command")]).toMatchObject([
    { level: 1, prepareKind: "always", prepared: true, name: "Bless" },
    { level: 1, prepareKind: "can-change", prepared: false, name: "Command" },
  ]);
  // The order is the order of byLevel.
  expect(rows.map((spell) => spell.key)).toEqual(
    spellcasting.byLevel.filter((row) => row.level > 0).flatMap((row) => row.spells.filter((spell) => spell.source === "Cleric").map((spell) => spell.key)),
  );
  // A lookup gives the name of the record; a key with no record keeps the name from its key.
  const lookup: SpellLookup = (key) => (key === "command" ? ({ record: { name: "Command (record)" }, from: "SRD" } as SpellRecordResult) : undefined);
  const named = new Map(prepareSpells(spellcasting, "Cleric", lookup).map((spell) => [spell.key, spell.name]));
  expect([named.get("command"), named.get("bless")]).toEqual(["Command (record)", "Bless"]);
  // A class that is not a caster of the character has no rows.
  expect(prepareSpells(spellcasting, "Wizard")).toEqual([]);
}, 20_000);

test("a cleric with a limit of 8: under, at the limit, and a ninth spell is over, with one spell to remove", () => {
  let character = lifeCleric5();
  expect(spellcastingOf(character).prepareCounts).toEqual([{ className: "Cleric", prepared: 0, limit: 8, state: "under", remove: 0, left: 8 }]);
  character = prepareAll(character, "Cleric", NINE.slice(0, 8));
  expect(spellcastingOf(character).prepareCounts[0]).toMatchObject({ prepared: 8, state: "at", remove: 0 });
  // Nothing stops the ninth spell, and nothing is removed.
  character = prepareAll(character, "Cleric", NINE.slice(8));
  const [count] = spellcastingOf(character).prepareCounts;
  expect(count).toEqual({ className: "Cleric", prepared: 9, limit: 8, state: "over", remove: 1, left: -1 });
  expect(prepareCountText(count!, true)).toBe("Cleric: 9 of 8 prepared. Remove 1 spell.");
}, 20_000);

test("a domain spell in the stored prepared spells is still always prepared, and it is not in the count", () => {
  const character = prepareAll(lifeCleric5(), "Cleric", ["bless", "command"]);
  const spellcasting = spellcastingOf(character);
  const bless = spellcasting.byLevel.find((row) => row.level === 1)!.spells.find((spell) => spell.key === "bless")!;
  expect(bless.prepareKind).toBe("always");
  expect(spellcasting.prepareCounts[0]).toMatchObject({ prepared: 1 });
}, 20_000);

test("a sorcerer and a warlock have no class that prepares: no count, and each spell is known or a cantrip", () => {
  const spellcasting = spellcastingOf(strictCharacter("warlock-10-sorcerer-9"));
  expect(spellcasting.prepareCounts).toEqual([]);
  const kinds = new Set(spellcasting.byLevel.flatMap(({ spells }) => spells.map((spell) => spell.prepareKind)));
  expect([...kinds].sort()).toEqual(["cantrip", "known"]);
  expect([prepareSpells(spellcasting, "Sorcerer"), prepareSpells(spellcasting, "Warlock")]).toEqual([[], []]);
}, 20_000);

test("a cleric 3 / wizard 2 has a count for each class, in the order of the classes of the character", () => {
  const character = prepareAll(
    buildCharacter(
      [
        ["cleric", 3],
        ["wizard", 2],
      ],
      [
        [["class", "cleric", "levels", "level-1", "divine-domain"], "life-domain"],
        [["class", "wizard", "wizard-cantrips-known"], "fire-bolt"],
        ...["alarm", "burning-hands", "magic-missile", "shield", "sleep", "mage-armor"].map((key): [string[], string] => [
          ["class", "wizard", "wizard-spells-known"],
          key,
        ]),
      ],
      { str: 8, dex: 12, con: 13, int: 14, wis: 16, cha: 10 },
    ),
    "Cleric",
    ["command", "aid"],
  );
  const prepared = prepareAll(character, "Wizard", ["shield"]);
  const sheet = sheetOf(prepared);
  expect(sheet.spellcasting!.casters.map((caster) => caster.name)).toEqual(["Cleric", "Wizard"]);
  const counts = sheet.spellcasting!.prepareCounts;
  expect(counts.map((count) => [count.className, count.prepared, count.state])).toEqual([
    ["Cleric", 2, "under"],
    ["Wizard", 1, "under"],
  ]);
  const limits = new Map(sheet.spellcasting!.casters.map((caster) => [caster.name, caster.canPrepare]));
  expect(counts.map((count) => count.limit)).toEqual([limits.get("Cleric"), limits.get("Wizard")]);
}, 20_000);

test("the spells to prepare are capped by the spells that can change: a wizard with 1 spell in the spellbook has 1, then 0 (ORC-504)", () => {
  const wizard = buildCharacter([["wizard", 2]], [[["class", "wizard", "wizard-spells-known"], "sleep"]], {
    str: 8,
    dex: 12,
    con: 13,
    int: 16,
    wis: 14,
    cha: 10,
  });
  const [open] = spellcastingOf(wizard).prepareCounts;
  expect(open).toMatchObject({ prepared: 0, limit: 5, state: "under", left: 1 });
  expect(spellcastingOf(prepareAll(wizard, "Wizard", ["sleep"])).prepareCounts[0]).toMatchObject({ prepared: 1, limit: 5, state: "under", left: 0 });
}, 20_000);
