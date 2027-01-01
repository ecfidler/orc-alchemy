// The level tables of the SRD classes agree with the engine (ORC-396, docs/design/compendium.md "The tests"): the record of
// a class has its table as text, and a character of the class gets its numbers from the rules.

import { beforeAll, describe, expect, test } from "vitest";
import { type ClassTableColumn2014, type Evaluation2014, engine2014, loadEngine2014 } from "../engine/engine-2014.ts";
import { ordinal } from "../engine/sheet-text.ts";
import { buildCharacter, SRD_CLASS_KEYS } from "../engine/test-characters.ts";
import { loadSrd, makeIndex, TYPES, type TypeWord } from "./index.ts";
import { MARKED_LINK } from "./markdown-blocks.ts";

beforeAll(() => loadEngine2014());

describe("each cell of a level table that the engine gives as data agrees with the engine", () => {
  const heading = (column: ClassTableColumn2014) => (typeof column === "string" ? column : column.heading);
  const count = (n: number | undefined) => (n ? String(n) : "—");
  /** The sum of the picks of the choices with one of the keys. */
  const picks = ({ selections }: Evaluation2014, ...keys: string[]) =>
    selections.filter(({ key }) => keys.includes(key)).reduce((sum, { max }) => sum + (max ?? 0), 0);
  const usesOf = ({ built }: Evaluation2014, key: string) => built.resources.find((resource) => resource.key === key)?.max;

  /** The cell of each column for a character of a class, or none for a column that the engine has only as text. */
  const CELLS: Record<string, (character: Evaluation2014, key: string) => string> = {
    Level: ({ built }) => ordinal(built.totalLevel),
    "Proficiency Bonus": ({ built }) => `+${built.proficiencyBonus}`,
    "Cantrips Known": (character, key) => count(picks(character, `${key}-cantrips-known`)),
    // The Bard column is the sum of two choices of the engine.
    "Spells Known": (character, key) => count(picks(character, `${key}-spells-known`, "bard-magical-secrets")),
    "Invocations Known": (character) => count(picks(character, "eldritch-invocations")),
    "Spell Slots": ({ built }) => String(built.pactSlots?.count),
    "Slot Level": ({ built }) => ordinal(built.pactSlots?.level ?? 0),
    Rages: (character) => String(usesOf(character, "rage")).replace("unlimited", "Unlimited"),
    "Sorcery Points": (character) => count(Number(usesOf(character, "sorcery-points") ?? 0)),
    "Ki Points": (character) => count(Number(usesOf(character, "ki") ?? 0)),
    "Martial Arts": ({ built }) => `1d${built.martialArtsDie}`,
    "Sneak Attack": ({ built }) => `${built.sneakAttackDice}d6`,
    "Unarmored Movement": ({ built }) => {
      const bonus = built.conditionalSpeedBonuses.reduce((sum, { amount }) => sum + amount, 0);
      return bonus === 0 ? "—" : `+${bonus} ft.`;
    },
  };

  test.each(SRD_CLASS_KEYS)("%s", (key) => {
    const { table } = engine2014().getRecord("classes", key)!;
    expect(table!.rows).toHaveLength(20);
    table!.rows.forEach((row, i) => {
      const { entity } = buildCharacter([[key, i + 1]]);
      const character = engine2014().evaluate(entity, { packs: [] });
      table!.columns.forEach((column, c) => {
        const slots = typeof column === "object" ? count(character.built.spellSlots[Number.parseInt(column.heading, 10) - 1]) : undefined;
        const expected = slots ?? CELLS[heading(column)]?.(character, key);
        if (expected !== undefined) expect(row[c], `${key} level ${i + 1}, ${heading(column)}`).toBe(expected);
      });
    });
  });
});

test("each marked link of an SRD text has a type word and a key that is in the index", async () => {
  const index = makeIndex(await loadSrd(), undefined);
  const { contentFor2014, listRecords, srd51Catalogs } = engine2014();
  const { weaponProperties, equipmentGroups } = srd51Catalogs(contentFor2014());
  const lists = [
    "classes",
    "subclasses",
    "races",
    "subraces",
    "backgrounds",
    "feats",
    "invocations",
    "boons",
    "spells",
    "armor",
    "weapons",
    "equipment",
    "monsters",
  ] as const;
  // The strings one at a time: the start of the rows of a table in JSON, `[["`, is not the start of a mark.
  const strings = (value: unknown): string[] =>
    typeof value === "string" ? [value] : value && typeof value === "object" ? Object.values(value).flatMap(strings) : [];
  const texts = strings([weaponProperties, equipmentGroups, lists.map((list) => listRecords(list).map(({ record }) => record))]);
  const marks = new Set(texts.flatMap((text) => [...text.matchAll(MARKED_LINK)].map(([, word, key]) => `${word}:${key}`)));
  expect(marks.size).toBeGreaterThan(100);
  const words = TYPES.map((type) => type.word as string);
  const broken = [...marks].filter((mark) => {
    const [word, key] = mark.split(":");
    return !words.includes(word) || index.item(word as TypeWord, "SRD", key) === undefined;
  });
  expect(broken).toEqual([]);
});
