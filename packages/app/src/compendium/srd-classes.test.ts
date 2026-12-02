// The SRD text of the classes and the subclasses agrees with the engine (ORC-396, docs/design/compendium.md "The
// tests"). The test builds each class one time: one character with the SRD subclass, at each level from 1 to 20.

import type { Built2014 } from "@pubdoor/dmv";
import { beforeAll, describe, expect, test } from "vitest";
import { type LevelColumn, subclassChoice } from "../engine/class-detail.ts";
import { buildTemplate, engine, loadEngine, type StrictEntity } from "../engine/engine.ts";
import { addFirstClass, newCharacter } from "../engine/new-character.ts";
import { loadSrd, makeIndex, TYPES, type TypeWord } from "./index.ts";
import { loadSrdClass, MARKED_LINK, SRD_CLASS_KEYS, type SrdClass } from "./srd-text.ts";

type Option = { key: string; name: string; selections?: { key: string; name: string; max?: number; tags?: string[]; options: Option[] }[] };

let classes: SrdClass[];
/** The class options of the engine template with no homebrew. */
let template: Option[];
/** The built character of each class at each level, 1 to 20, with the SRD subclass from the level of its choice. */
const builds = new Map<string, Built2014[]>();

beforeAll(async () => {
  await loadEngine();
  classes = (await Promise.all(SRD_CLASS_KEYS.map(loadSrdClass))) as SrdClass[];
  template = (buildTemplate().shape as unknown as { key: string; options: Option[] }[]).find((s) => s.key === "class")!.options;
  const e = engine();
  for (const { key, subclasses } of classes) {
    const choice = subclassChoice(key, { homebrew: undefined })!;
    let entity = addFirstClass(e, newCharacter(e), key);
    const levels: Built2014[] = [];
    for (let level = 1; level <= 20; level++) {
      if (level > 1) entity = e.addLevel(entity, key) as StrictEntity;
      if (level === choice.level) entity = e.select(entity, ["class", key, "levels", `level-${level}`, choice.key], subclasses[0].key) as StrictEntity;
      levels.push(e.evaluate(entity).built as Built2014);
    }
    builds.set(key, levels);
  }
  // 240 builds: about 9 s alone, and more when other test files run at the same time.
}, 60_000);

const levelOptions = (key: string) => template.find((o) => o.key === key)!.selections!.find((s) => s.key === "levels")!.options;
const featuresOf = (built: Built2014) => [...built.traits, ...built.actions, ...built["bonus-actions"], ...built.reactions];
/** A name with the apostrophe of the engine. */
const plain = (name: string) => name.replace("’", "'");

test("the classes and the subclasses of the files are those of the engine", () => {
  const keyName = (items: readonly { key: string; name: string }[]) => items.map(({ key, name }) => [key, name]).sort();
  expect(keyName(classes)).toEqual(keyName(template));
  for (const { key, subclasses, subclassTitle } of classes) {
    const selection = levelOptions(key)
      .flatMap((level) => level.selections ?? [])
      .find((s) => s.tags?.includes("subclass"))!;
    expect(selection.name, key).toBe(subclassTitle);
    expect(keyName(subclasses), key).toEqual(keyName(selection.options.filter((o) => o.key !== "custom")));
    expect(subclasses.map((s) => s.class)).toEqual(subclasses.map(() => key));
  }
});

describe("the features agree in two directions", () => {
  /** The names of the engine that differ from the SRD: two typing errors, and features that the SRD has under another feature. */
  const ENGINE_NAMES: Record<string, string> = {
    "Nature's Santuary": "Nature's Sanctuary",
    "Eldrich Master": "Eldritch Master",
    "Flurry of Blows": "Ki",
    "Patient Defense": "Ki",
    "Step of the Wind": "Ki",
    "Sorcery Points": "Font of Magic",
    "Flexible Casting": "Font of Magic",
  };
  /**
   * The features of the files that the engine does not have as a feature. It gives them as data (a proficiency, an
   * armor class, an attack, spell slots, a speed) or as a choice (the subclass, a fighting style, a skill, a spell).
   */
  const AS_DATA: Record<string, string[]> = {
    all: ["Ability Score Improvement", "Spellcasting", "Fighting Style", "Expertise", "Unarmored Defense"],
    barbarian: ["Primal Path", "Primal Champion"],
    bard: ["Bard College", "Magical Secrets", "Bonus Proficiencies", "Additional Magical Secrets"],
    cleric: ["Divine Domain", "Bonus Proficiency"],
    druid: ["Druid Circle", "Bonus Cantrip", "Circle Spells"],
    fighter: ["Extra Attack", "Martial Archetype", "Improved Critical", "Additional Fighting Style", "Superior Critical"],
    monk: ["Extra Attack", "Unarmored Movement", "Monastic Tradition", "Purity of Body"],
    paladin: ["Extra Attack", "Sacred Oath", "Tenets of Devotion", "Oath Spells"],
    ranger: ["Extra Attack", "Ranger Archetype", "Hunter's Prey", "Defensive Tactics", "Multiattack", "Superior Hunter's Defense"],
    rogue: ["Roguish Archetype", "Slippery Mind"],
    sorcerer: ["Sorcerous Origin", "Metamagic", "Sorcerous Restoration", "Dragon Ancestor"],
    warlock: ["Otherworldly Patron", "Pact Magic", "Eldritch Invocations", "Pact Boon", "Expanded Spell List"],
    wizard: ["Arcane Tradition"],
  };

  test.each(SRD_CLASS_KEYS)("%s", (key) => {
    const srd = classes.find((c) => c.key === key)!;
    const fileLevels = new Map([...srd.features, ...srd.subclasses[0].features].map((f) => [plain(f.name), f.level]));
    // The level at which the engine gives each feature first. "Channel Divinity: Turn Undead" is part of Channel Divinity.
    const engineLevels = new Map<string, number>();
    builds.get(key)!.forEach((built, i) => {
      for (const { name } of featuresOf(built)) {
        const srdName = ENGINE_NAMES[name] ?? (fileLevels.has(name) ? name : name.split(":")[0]);
        if (!engineLevels.has(srdName)) engineLevels.set(srdName, i + 1);
      }
    });
    const asData = new Set([...AS_DATA.all, ...AS_DATA[key]]);
    const fromFile = [...fileLevels].filter(([name]) => !asData.has(name));
    expect(fromFile.sort()).toEqual([...engineLevels].sort());
    // Each name of the list of differences is a feature of the file.
    expect(AS_DATA[key].filter((name) => !fileLevels.has(name))).toEqual([]);
  });
});

describe("each cell of a level table that the engine gives as data agrees with the engine", () => {
  const heading = (column: LevelColumn) => (typeof column === "string" ? column : column.heading);
  const ordinal = (n: number) => `${n}${["th", "st", "nd", "rd"][n > 3 ? 0 : n]}`;
  const count = (n: number | undefined) => (n ? String(n) : "—");
  const usesOf = (built: Built2014, name: string) => featuresOf(built).find((f) => f.name === name)?.frequency?.amount;

  test.each(SRD_CLASS_KEYS)("%s", (key) => {
    const { name, table } = classes.find((c) => c.key === key)!;
    expect(table.rows).toHaveLength(20);
    const levels = levelOptions(key);
    /** The sum, up to the level, of the choices with one of the names in the template: cantrips, spells, invocations. */
    const known = (level: number, ...names: string[]) =>
      levels
        .slice(0, level)
        .flatMap((option) => option.selections ?? [])
        .filter((s) => names.includes(s.name))
        .reduce((sum, s) => sum + (s.max ?? 0), 0);
    // The cell of each column for a level, or undefined for a column that the engine has only as text.
    const cells: Record<string, (built: Built2014, level: number) => string | undefined> = {
      Level: (_, level) => ordinal(level),
      "Proficiency Bonus": (built) => `+${built["proficiency-bonus"]}`,
      "Cantrips Known": (_, level) => count(known(level, `${name} Cantrips Known`)),
      // The Bard column is the sum of two choices of the engine.
      "Spells Known": (_, level) => count(known(level, `${name} Spells Known`, "Bard Magical Secrets")),
      "Invocations Known": (_, level) => count(known(level, "Eldritch Invocations")),
      "Spell Slots": (built) => String(Object.values(built["spell-slots"] ?? {})[0]),
      "Slot Level": (built) => ordinal(Number(Object.keys(built["spell-slots"] ?? {})[0])),
      // The engine has 6 Rages at level 20, and the SRD has "Unlimited".
      Rages: (built, level) => (level === 20 ? "Unlimited" : String(usesOf(built, "Rage"))),
      "Sorcery Points": (built) => count(usesOf(built, "Sorcery Points")),
      "Martial Arts": (built) => `1d${built.attacks?.find((attack) => attack.name === "Martial Arts")?.["damage-die"]}`,
      "Unarmored Movement": (built) => (built["unarmored-speed-bonus"] ? `+${built["unarmored-speed-bonus"]} ft.` : "—"),
    };
    builds.get(key)!.forEach((built, i) => {
      table.columns.forEach((column, c) => {
        const slot = typeof column === "object" ? count(built["spell-slots"]?.[Number.parseInt(column.heading, 10)]) : undefined;
        const expected = slot ?? cells[heading(column)]?.(built, i + 1);
        if (expected !== undefined) expect(table.rows[i][c], `${key} level ${i + 1}, ${heading(column)}`).toBe(expected);
      });
    });
    expect(table.rows.every((row) => row.length === table.columns.length)).toBe(true);
  });
});

test("each marked link of a class file has a type word of the nine and a key that is in the index, and not the key of its own item", async () => {
  const index = makeIndex(await loadSrd(), undefined);
  // Each item on its own, so that a subclass is not in the text of its class.
  const items: { key: string }[] = classes.flatMap((c) => [{ ...c, subclasses: [] }, ...c.subclasses]);
  // The strings one at a time: the start of the rows of a table in JSON, `[["`, is not the start of a mark.
  const strings = (value: unknown): string[] =>
    typeof value === "string" ? [value] : value && typeof value === "object" ? Object.values(value).flatMap(strings) : [];
  const marks = items.flatMap((item) =>
    strings(item).flatMap((text) => [...text.matchAll(MARKED_LINK)].map(([, word, key]) => ({ word, key, own: item.key }))),
  );
  expect(marks.length).toBeGreaterThan(0);
  for (const { word, key, own } of marks) {
    expect(
      TYPES.map((t) => t.word),
      `${word}:${key}`,
    ).toContain(word);
    expect(index.item(word as TypeWord, "SRD", key), `${word}:${key}`).toBeDefined();
    expect(key, `${word}:${key}`).not.toBe(own);
  }
});
