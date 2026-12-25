// The converter of the custom magic items against the recorded answers of
// the compiled 2014 engine: the options that each item gives, and a
// character that has them.
// Spec: docs/design/2014-engine.md ("Legacy DMV character and magic-item
// import/export").

import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { evaluate } from "../../facade.ts";
import { loadPack2014 } from "../../format/srd51-load.ts";
import type { MagicItemRecord2014 } from "../../format/srd51-schema.ts";
import { projectSheet } from "../../rules2014/sheet-projection.ts";
import { recordedOracle } from "../recorded-oracle.ts";
import { readServerEdn } from "../server-edn.ts";
import type { StoredMap, StoredValue } from "../stored.ts";
import { transitToEntity2014 } from "../strict-entity.ts";
import { CUSTOM_ITEMS_EDN } from "../testing.ts";
import { convertMagicItems } from "./magic-items.ts";
import { differentFields as fieldsOf, type RecordedSheet } from "./recorded-sheets.ts";

const answer = recordedOracle("magic-items");

const FIGHTER = JSON.parse(readFileSync(new URL("../../../../../fixtures/characters/fighter-5-custom-magic-items.strict.json", import.meta.url), "utf8"));

const M = "~:orcpub.dnd.e5.magic-items/";
const W = "~:orcpub.dnd.e5.weapons/";
const ABILITY = "~:orcpub.dnd.e5.character/";

const argument = (arg: string | number): StoredMap => ({ [`~:orcpub.modifiers/${typeof arg === "number" ? "int" : "keyword"}-arg`]: arg });
const modifier = (key: string, ...args: (string | number)[]): StoredMap => ({
  "~:orcpub.modifiers/key": `~:${key}`,
  ...(args.length > 0 && { "~:orcpub.modifiers/args": args.map(argument) }),
});
const stored = (type: string, name: string, fields: Record<string, StoredValue> = {}): StoredMap => ({
  [`${M}name`]: name,
  [`${M}type`]: `~:${type}`,
  ...fields,
});
const subtypes = (...keys: string[]) => ({ [`${M}subtypes`]: keys.map((key) => `~:${key}`) });

/** The option keys that the old engine gives some items. */
const oldKeys = (name: string) => answer<string[]>(`the keys of ${name}`);

function one(item: StoredMap): MagicItemRecord2014 {
  const { pack, issues } = convertMagicItems([item]);
  expect(issues).toEqual([]);
  expect(loadPack2014(JSON.parse(JSON.stringify(pack))).issues).toEqual([]);
  expect(pack.magicItems).toHaveLength(1);
  return pack.magicItems[0];
}

/** The fighter with the items in the place of his own ones. */
const fighterWith = (items: StoredMap[]) => evaluate(transitToEntity2014(FIGHTER), { rules: "2014", packs: [convertMagicItems(items).pack] }).built;

/** The sheet of the old engine for the fighter with no custom item. The answer of a case has only the fields that its items change. */
const PLAIN = answer<RecordedSheet>("no item");

/** The fighter on both engines, and the fields of his sheet that are not the same. */
function onBoth(name: string, items: StoredMap[]) {
  const changed = answer<RecordedSheet>(name);
  const built = fighterWith(items);
  const old: RecordedSheet = { ...changed, sheet: { ...PLAIN.sheet, ...changed.sheet } };
  return { old: old.sheet, built, fields: fieldsOf(old, built) };
}

/** The fields that differ for this fighter also with no custom item. The worn armor of the entity is a custom one. */
const ALWAYS = new Set(fieldsOf(PLAIN, fighterWith([])));
const differentFields = (name: string, items: StoredMap[]) => onBoth(name, items).fields.filter((field) => !ALWAYS.has(field));

describe("the custom items of the old server", () => {
  const items = readServerEdn(CUSTOM_ITEMS_EDN);
  const { pack, issues } = convertMagicItems(items);
  const byKey = new Map(pack.magicItems.map((record) => [record.key, record]));

  it("give the option keys of the compiled engine, in a valid pack with no issues", () => {
    expect(issues).toEqual([]);
    expect(loadPack2014(JSON.parse(JSON.stringify(pack))).issues).toEqual([]);
    expect([...byKey.keys()].sort()).toEqual(oldKeys("the items of the server"));
  });

  it("have their names, lists, attunement, bonuses and modifiers", () => {
    expect(byKey.get("emberbrand-longsword")).toMatchObject({
      name: "Emberbrand, Longsword",
      list: "magic-weapons",
      rarity: "rare",
      attunement: true,
      baseWeapon: "longsword",
      weapon: { category: "martial", damage: { count: 1, die: 8, type: "slashing" }, versatile: { count: 1, die: 10 } },
      magicalAttackBonus: 1,
      magicalDamageBonus: 2,
      modifiers: [{ kind: "damage-resistance", damageType: "fire" }],
    });
    expect(byKey.get("wardens-plate")).toMatchObject({
      name: "Warden's Plate",
      list: "magic-armor",
      rarity: "very-rare",
      attunement: false,
      baseArmor: "plate",
      armor: { category: "heavy", baseAc: 18 },
      magicalAcBonus: 2,
      modifiers: [{ kind: "save-bonus", abilities: ["con"], value: 1 }],
    });
    expect(byKey.get("circlet-of-the-hawk")).toMatchObject({
      list: "other-magic-items",
      modifiers: [
        { kind: "ability-increase", ability: "wis", value: 2, raisesMax: true },
        { kind: "speed-bonus", mode: "walk", value: 10 },
      ],
    });
  });

  it("give the fighter the sheet of the compiled engine", () => {
    const { old, built, fields } = onBoth("the items of the server", items);
    for (const field of ["abilities", "armorClass", "walk", "saveBonuses", "skillBonuses"]) expect(fields).not.toContain(field);
    expect(built.armorClass).toBe(22);
    expect(built.resistances).toContain("fire");
    // The greatsword is carried and not equipped. The old engine gives it an attack too.
    const equipped = projectSheet(built).weaponAttacks;
    expect(old.weaponAttacks).toEqual([expect.objectContaining({ key: "emberbrand-greatsword" }), ...equipped]);
  });

  it("give the same pack for the same array", () => {
    expect(convertMagicItems(items)).toBe(convertMagicItems(items));
    expect(convertMagicItems([...items])).not.toBe(convertMagicItems(items));
  });
});

describe("the bases of a weapon and an armor", () => {
  const SUBTYPES = ["all", "sword", "axe", "staff", "longsword", "arrow", "light", "heavy", "shield", "plate", "other", "laser"];
  const cases = [[], ...SUBTYPES.map((key) => [key]), ["other", "sword"], ["longsword", "arrow"], ["plate", "shield"], ["sword", "club"]];
  it.each(cases.flatMap((keys) => ["weapon", "armor", "ring"].map((type) => ({ type, keys }))))("$type of $keys", ({ type, keys }) => {
    const items = [stored(type, "Example", keys.length > 0 ? subtypes(...keys) : {})];
    const { pack } = convertMagicItems(items);
    expect(pack.magicItems.map(({ key }) => key).sort()).toEqual(oldKeys(`${type} of ${keys.join(" ")}`));
    expect(loadPack2014(JSON.parse(JSON.stringify(pack))).issues).toEqual([]);
  });

  it("a base that the SRD does not have gives no item, and an issue", () => {
    const { pack, issues } = convertMagicItems([stored("weapon", "Example", subtypes("laser"))]);
    expect(pack.magicItems).toEqual([]);
    expect(issues).toMatchObject([{ contentType: "orcpub.dnd.e5/magic-items", key: "example", reference: "laser" }]);
  });

  it("a weapon has its own details, also in the place of those of its base", () => {
    const own = {
      ...subtypes("other"),
      [`${W}type`]: "~:martial",
      [`${W}melee?`]: false,
      [`${W}ranged?`]: true,
      [`${W}damage-die-count`]: 2,
      [`${W}damage-die`]: 6,
      [`${W}damage-type`]: "~:fire",
      [`${W}range`]: { [`${W}min`]: 20, [`${W}max`]: 60 },
      [`${W}versatile`]: { [`${W}damage-die`]: 8 },
      [`${W}thrown?`]: true,
    };
    expect(one(stored("weapon", "Example", own)).weapon).toEqual({
      category: "martial",
      melee: false,
      ranged: true,
      damage: { count: 2, die: 6, type: "fire" },
      versatile: { count: 1, die: 8 },
      properties: ["thrown", "versatile"],
      range: [20, 60],
      thrownRange: [20, 60],
    });
    const changed = one(stored("weapon", "Example", { ...subtypes("longsword"), [`${W}finesse?`]: true, [`${W}damage-die`]: 12 }));
    expect(changed.weapon).toMatchObject({ damage: { count: 1, die: 12, type: "slashing" }, properties: ["versatile", "finesse"] });
  });

  it("the magical damage type of a weapon is its damage type on the sheet", () => {
    const item = stored("weapon", "Frost Fang", { ...subtypes("longsword"), [`${M}magical-damage-type`]: "~:cold" });
    expect(one(item)).toMatchObject({ magicalDamageType: "cold", weapon: { damage: { type: "slashing" } } });
    expect(one(stored("ring", "Example", { [`${M}magical-damage-type`]: "~:cold" })).magicalDamageType).toBeUndefined();
  });
});

describe("the modifiers give the fighter the sheet of the compiled engine", () => {
  const circlet = (...modifiers: StoredMap[]) => [stored("wondrous-item", "Circlet of the Hawk", { [`${M}modifiers`]: modifiers })];

  it.each([
    modifier("ability", `${ABILITY}str`, 10),
    modifier("ability-override", `${ABILITY}int`, 19),
    modifier("ability-override", `${ABILITY}str`, 0),
    modifier("saving-throw-bonus", `${ABILITY}wis`, 2),
    modifier("speed", 10),
    modifier("speed-override", 40),
    modifier("speed", 0),
    modifier("flying-speed-bonus", 20),
    modifier("flying-speed-override", 30),
    modifier("swimming-speed", 20),
    modifier("swimming-speed-override", 30),
    modifier("climbing-speed", 20),
    modifier("climbing-speed-override", 30),
    // With an empty list of arguments, the old engine builds this effect.
    { ...modifier("flying-speed-equal-to-walking"), "~:orcpub.modifiers/args": [] },
    { ...modifier("swimming-speed-equal-to-walking"), "~:orcpub.modifiers/args": [] },
    { ...modifier("climbing-speed-equal-to-walking"), "~:orcpub.modifiers/args": [] },
  ])("$~:orcpub.modifiers/key", (effect) => {
    expect(convertMagicItems(circlet(effect)).issues).toEqual([]);
    const name = JSON.stringify(effect).replaceAll(/~:orcpub[\w.]*\//g, "");
    expect(differentFields(name, circlet(effect))).toEqual([]);
  });

  it("the defenses and the darkvision", () => {
    const items = circlet(
      modifier("damage-resistance", "~:cold"),
      modifier("damage-immunity", "~:acid"),
      modifier("damage-vulnerability", "~:fire"),
      modifier("condition-immunity", "~:charmed"),
      modifier("darkvision", 120),
      modifier("darkvision-bonus", 30),
    );
    const built = fighterWith(items);
    const old = answer<{ resistances: string[]; vulnerabilities: string[]; conditionImmunities: string[]; darkvision: number }>("the defenses");
    expect([...built.resistances].sort()).toEqual(old.resistances);
    expect(built.vulnerabilities).toEqual(old.vulnerabilities);
    expect(built.conditionImmunities).toEqual(old.conditionImmunities);
    expect(built.conditionImmunities).toEqual(["charmed"]);
    expect(built.immunities).toContain("acid");
    expect(built.darkvision).toBe(old.darkvision);
    expect(built.darkvision).toBe(150);
  });

  it("the effect of an item with no arguments applies here, and the old engine drops it", () => {
    const { old, built } = onBoth("an effect with no arguments", circlet(modifier("flying-speed-equal-to-walking")));
    expect(old.fly).toBe(0);
    expect(built.speeds.fly).toBe(built.speed);
  });

  it("an ability score stops at 30", () => {
    expect(fighterWith(circlet(modifier("ability", `${ABILITY}str`, 20))).abilities.str).toBe(30);
  });

  it("an effect that the engine cannot read gives an issue, and the others stay", () => {
    const { pack, issues } = convertMagicItems(
      circlet(modifier("shrink", 1), modifier("speed", "~:fast"), modifier("ability", "~:luck", 1), modifier("speed", 5)),
    );
    expect(pack.magicItems[0].modifiers).toEqual([{ kind: "speed-bonus", mode: "walk", value: 5 }]);
    expect(issues.map(({ path }) => path.slice(0, 2))).toEqual([0, 1, 2].map((i) => ["orcpub.dnd.e5.magic-items/modifiers", i]));
  });
});

describe("two items with the same key", () => {
  const NAME = "Circlet of the Hawk";
  const fast = (value: number, name = NAME) => stored("ring", name, { [`${M}modifiers`]: [modifier("speed", value)] });

  it("the last custom item counts, with an issue", () => {
    const items = [fast(5), fast(10)];
    expect(convertMagicItems(items).issues).toMatchObject([{ kind: "duplicate-key", reference: "circlet-of-the-hawk" }]);
    expect(differentFields("two items with one key", items)).toEqual([]);
  });

  it("an SRD item keeps its place, with an issue", () => {
    const { pack, issues } = convertMagicItems([fast(5, "Ring of Protection")]);
    expect(pack.magicItems).toEqual([]);
    expect(issues).toMatchObject([{ kind: "duplicate-key", reference: "ring-of-protection" }]);
  });
});

describe("attunement", () => {
  const attuned = (...keys: string[]) => one(stored("ring", "Example", { [`${M}attunement`]: keys.map((key) => `~:${key}`) }));

  it.each([
    { keys: [], expected: { attunement: false } },
    { keys: ["any"], expected: { attunement: true } },
    { keys: ["druid", "wizard"], expected: { prerequisites: [{ kind: "class", classes: ["druid", "wizard"], label: "a druid or a wizard" }] } },
    { keys: ["spellcaster"], expected: { prerequisites: [{ kind: "spellcaster", label: "a spellcaster" }] } },
    { keys: ["elf"], expected: { prerequisites: [{ kind: "race", races: ["elf"], label: "an elf" }] } },
    { keys: ["good"], expected: { prerequisites: [{ kind: "alignment", alignments: ["good"], label: "a creature of good alignment" }] } },
    // One of the two is enough, and a record needs each of its prerequisites.
    { keys: ["wizard", "lawful-good"], expected: { prerequisites: [{ kind: "custom", label: "a wizard or a creature of lawful-good alignment" }] } },
    { keys: ["tinker"], expected: { attunementRequirement: "by a tinker", prerequisites: [{ kind: "custom", label: "a tinker" }] } },
  ])("$keys", ({ keys, expected }) => {
    expect(attuned(...keys)).toMatchObject(expected);
    if (keys.length === 0 || keys[0] === "any") expect(attuned(...keys)).not.toHaveProperty("prerequisites");
  });
});

it("reads the attunement `true` as an item for each creature, with no issue", () => {
  const { pack, issues } = convertMagicItems([stored("ring", "Example", { [`${M}attunement`]: true })]);
  expect([pack.magicItems[0], issues]).toEqual([expect.objectContaining({ attunement: true }), []]);
});

describe("the uses of this app", () => {
  const USES = "orc-alchemy.items/uses";
  const uses = {
    "~:unit": "charge",
    "~:amount": 7,
    "~:recharge": "dawn",
    "~:recover": "1d6 + 1",
    "~:later": 1,
    "~:options": [
      { "~:name": "Glow", "~:cost": "chosen" },
      { "~:name": "Flash", "~:cost": { "~:min": 1, "~:max": 3 } },
    ],
  };

  it("become the uses of the record, without the fields that the engine does not know", () => {
    const record = one(stored("wand", "Example", { [`~:${USES}`]: uses, "~:orc-alchemy.items/consumed": true }));
    expect(record[USES]).toEqual({
      unit: "charge",
      amount: 7,
      recharge: "dawn",
      recover: "1d6 + 1",
      options: [
        { name: "Glow", cost: "chosen" },
        { name: "Flash", cost: { min: 1, max: 3 } },
      ],
    });
    expect(record["orc-alchemy.items/consumed"]).toBe(true);
  });

  it("give an issue when they are not complete", () => {
    const { pack, issues } = convertMagicItems([stored("wand", "Example", { [`~:${USES}`]: { "~:amount": 7 } })]);
    expect(pack.magicItems[0]).not.toHaveProperty([USES]);
    expect(issues).toMatchObject([{ path: [USES] }]);
  });
});

it("an item with bad values loads without them, and one with no name does not load", () => {
  const bad = { [`${M}rarity`]: "~:shiny", [`${M}attunement`]: 3, [`${M}magical-ac-bonus`]: "two", [`${M}modifiers`]: "none" };
  const { pack, issues } = convertMagicItems([stored("hat", "Example", bad), { [`${M}type`]: "~:ring" }, "text" as unknown as StoredMap]);
  expect(pack.magicItems).toEqual([{ key: "example", name: "Example", list: "other-magic-items", type: "other", attunement: false }]);
  expect(issues.map(({ key, path }) => [key, ...path])).toEqual([
    ...["type", "rarity", "attunement", "modifiers", "magical-ac-bonus"].map((field) => ["example", `orcpub.dnd.e5.magic-items/${field}`]),
    ["2", "orcpub.dnd.e5.magic-items/name"],
    ["3", "orcpub.dnd.e5.magic-items/name"],
  ]);
});
