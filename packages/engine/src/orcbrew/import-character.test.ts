// The importer and the exporter of a 2014 character (ORC-242). The sections
// are the scenarios and the quirks R1 to R10 of the specs:
// docs/design/2014-engine.md ("Legacy DMV character and magic-item
// import/export") and docs/plan/01-compatibility-contract.md ("C2").

import { readFileSync } from "node:fs";
import { importCharacter as importOracle, readServerEdn as readServerEdnOracle, reconcileMissingContent } from "@pubdoor/dmv";
import { describe, expect, it } from "vitest";
import { loadStoredPacks } from "../../scripts/stored-packs.ts";
import { optionsAt } from "../core/entity.ts";
import { evaluate } from "../facade.ts";
import { NEW_PLAY } from "../play/state.ts";
import {
  type CharacterImportError,
  characterLimits,
  convertMagicItems,
  exportCharacter,
  featureIdOf,
  type ImportedCharacter,
  importCharacter,
  readServerEdn,
  readStoredPlay,
} from "./index.ts";
import type { StoredMap } from "./stored.ts";
import type { Homebrew } from "./stored-helpers.ts";
import { type CharacterFolder, CUSTOM_ITEMS_EDN, characterNames, EQUIPMENT, readStrict, strictOfClass, withItems, withValues } from "./testing.ts";

const SERVER_EDN = readFileSync(new URL("fighter-1.server.edn", import.meta.url), "utf8");
const legacy = (name: string) => importCharacter(readStrict("legacy", name));
const optionsOf = ({ entity }: ImportedCharacter, list: string) => entity.selections.find(({ key }) => key === list)?.options;

/** The error of an import, as plain data. */
function errorOf(input: unknown) {
  try {
    importCharacter(input);
  } catch (error) {
    const { name, code, line, column, value, path } = error as CharacterImportError;
    return { name, code, line, column, value, path };
  }
}

const FIXTURES = (["characters", "legacy"] as const).flatMap((folder) => characterNames(folder).map((name) => [folder, name] as const));
const MAGIC_ITEMS = readServerEdn(CUSTOM_ITEMS_EDN);

function contentOf(folder: CharacterFolder, name: string) {
  const meta = JSON.parse(readFileSync(new URL(`../../../../fixtures/${folder}/${name}.meta.json`, import.meta.url), "utf8")) as {
    orcbrew: string[];
    magicItems?: string;
  };
  const stored = loadStoredPacks(meta.orcbrew);
  const homebrew: Homebrew = Object.fromEntries(stored.map((pack) => [pack.name, pack.plugin]));
  return {
    packs: [...stored, ...(meta.magicItems ? [convertMagicItems(MAGIC_ITEMS).pack] : [])],
    homebrew,
    magicItems: meta.magicItems ? readServerEdnOracle(CUSTOM_ITEMS_EDN) : undefined,
  };
}

describe.each(FIXTURES)("the fixture %s/%s", (folder, name) => {
  const strict = readStrict(folder, name);
  const { packs, homebrew, magicItems } = contentOf(folder, name);
  const imported = importCharacter(strict, { packs });

  it("imports with no issue, and evaluates", () => {
    expect(imported.issues).toEqual([]);
    expect(() => evaluate(imported.entity, { rules: "2014", packs })).not.toThrow();
  });

  it("has the unresolved keys of the old engine", () => {
    const oracle = reconcileMissingContent(importOracle(strict).entity, homebrew, { magicItems });
    const expected = [...oracle.items, ...oracle.unresolvedOptions].map(({ path }) => path.join("/")).sort();
    // The old engine keeps each feat at the root.
    const oldPath = (path: readonly string[]) => path.join("/").replace(/^.*\/feats\//, "feats/");
    expect(imported.unresolved.map(({ path }) => oldPath(path)).sort()).toEqual(expected);
  });

  it("comes back from its file", () => {
    const file = exportCharacter({ ...imported, play: imported.storedPlay });
    expect(JSON.stringify(file)).not.toContain("~:");
    expect(importCharacter(file, { packs })).toEqual(imported);
    expect(importCharacter(JSON.stringify(file), { packs })).toEqual(imported);
  });
});

describe("the evaluation of an imported character", () => {
  const strict = () => structuredClone(readStrict("characters", "fighter-20"));

  it("is the one of the imported entity with its options", () => {
    const { entity, evaluation, options } = importCharacter(strict());
    expect(evaluation.built).toEqual(evaluate(entity, { ...options, rules: "2014" }).built);
  });

  it("gives the same limits as characterLimits, and the same play state as readStoredPlay", () => {
    const imported = importCharacter(withValues(strict(), { "current-hit-points": 3, "orc-alchemy.play/hit-dice-spent": { "~i10": 99 } }));
    const { entity, evaluation, options, storedPlay, unresolved, hasLimits } = imported;
    const limits = characterLimits(entity, evaluation, options);
    expect(limits).toMatchObject({ unresolved, hasLimits });
    expect(readStoredPlay(storedPlay, evaluation.built, limits)).toEqual(imported.play);
    expect([storedPlay.hitDiceSpent, imported.play.hitDiceSpent]).toEqual([{ d10: 99 }, { d10: 20 }]);
  });
});

describe("featureIdOf", () => {
  it.each([
    ["warlock-10-drow", "class/warlock/Eldritch Invocation: Agonizing Blast", "class/warlock/invocation/agonizing-blast"],
    ["warlock-10-drow", "race/Fey Ancestry", "race/elf/fey-ancestry"],
    ["fighter-20", "class/fighter/Second Wind", "class/fighter/second-wind"],
    ["scaled-uses-fighter-6-barbarian-1", "class/fighter/Defense Fighting Style", "class/fighter/defense"],
    ["scaled-uses-fighter-6-barbarian-1", "background/Shelter the Faithful", "background/acolyte/shelter-of-the-faithful"],
    // An id of this engine, an id of a group and an id that no feature has stay.
    ["fighter-20", "class/fighter/second-wind", "class/fighter/second-wind"],
    ["fighter-20", "resource/monk/ki", "resource/monk/ki"],
    ["fighter-20", "class/fighter/Gone", "class/fighter/Gone"],
  ])("of %s: %s is %s", (name, old, id) => {
    const { evaluation, options } = importCharacter(readStrict("characters", name));
    expect(featureIdOf(old, evaluation.built, options)).toBe(id);
  });
});

describe("the quirks of old records", () => {
  it("R1: reads an item list that is a map", () => {
    const strict = readStrict("characters", "fighter-1");
    const list = {
      "~:key": "~:equipment",
      "~:options": { "~:torch": { [`${EQUIPMENT}quantity`]: 3, [`${EQUIPMENT}equipped?`]: true }, "~:rope-hempen": null },
    };
    const selections = [...(strict["~:orcpub.entity.strict/selections"] as StoredMap[]).filter((s) => s["~:orcpub.entity.strict/key"] !== "~:equipment"), list];
    const imported = importCharacter({ ...strict, "~:orcpub.entity.strict/selections": selections });
    expect(optionsOf(imported, "equipment")).toEqual([
      { key: "torch", value: { quantity: 3, equipped: true } },
      { key: "rope-hempen", value: { quantity: 1, equipped: false } },
    ]);
  });

  it("R2: reads the prepared spells from records and from a map, by the class name", () => {
    const strict = readStrict("characters", "wizard-5");
    const record = (name: string, spells: unknown) => ({ "~:orcpub.dnd.e5.character/class-name": name, "~:orcpub.dnd.e5.character/prepared-spells": spells });
    const preparedOf = (value: unknown) => {
      const { entity } = importCharacter(withValues(strict, { "prepared-spells-by-class": value }));
      return evaluate(entity, { rules: "2014" }).built.spellcasting[0].prepared;
    };
    for (const spells of [["~:alarm", "~:sleep"], { "~#set": ["~:alarm", "~:sleep"] }, { "~#list": ["~:alarm", "~:sleep"] }]) {
      expect(preparedOf([record("Wizard", spells)])).toEqual(["alarm", "sleep"]);
      expect(preparedOf({ Wizard: spells })).toEqual(["alarm", "sleep"]);
    }
  });

  it("R2: finds the class of a pack by its name with and without the pack", () => {
    const packs = loadStoredPacks(["duplicate-external-b.orcbrew"]);
    const { built } = evaluate(importCharacter(readStrict("legacy", "r8-unresolved-keys"), { packs }).entity, { rules: "2014", packs });
    const preparedOf = (name: string, options = {}) => {
      const value = [{ "~:class-name": name, "~:prepared-spells": ["~:alarm"] }];
      return importCharacter(withValues(readStrict("legacy", "r8-unresolved-keys"), { "prepared-spells-by-class": value }), options).entity.values
        ?.preparedSpells;
    };
    expect(built.classes).toEqual(["artificer"]);
    expect(preparedOf("Artificer (Any Pack)", { packs })).toEqual({ artificer: ["alarm"] });
    expect(preparedOf("Artificer (Any Pack)")).toEqual({ artificer: ["alarm"] });
  });

  it("R2: gives a name that no class has to the one class that no content has", () => {
    const preparedOf = (classes: string[], name: string) => {
      const strict = readStrict("legacy", "r8-unresolved-keys");
      const options = classes.map((key) => ({ "~:orcpub.entity.strict/key": `~:${key}` }));
      const entity = {
        ...strict,
        "~:orcpub.entity.strict/selections": [{ "~:orcpub.entity.strict/key": "~:class", "~:orcpub.entity.strict/options": options }],
      };
      const value = [{ "~:class-name": name, "~:prepared-spells": ["~:alarm"] }];
      return importCharacter(withValues(entity, { "prepared-spells-by-class": value })).entity.values?.preparedSpells;
    };
    expect(preparedOf(["wizard", "tinkerer-2"], "Tinkerer (Any Pack)")).toEqual({ "tinkerer-2": ["alarm"] });
    expect(preparedOf(["tinkerer-2", "gone"], "Tinkerer")).toEqual({ tinkerer: ["alarm"] });
    expect(preparedOf(["wizard"], "Tinkerer")).toEqual({ tinkerer: ["alarm"] });
    // A class of the content that the character does not have now.
    expect(preparedOf(["tinkerer-2"], "Cleric")).toEqual({ cleric: ["alarm"] });
  });

  it("R3: reads the spent slots from vectors with integer keys", () => {
    expect(legacy("r3-slots-used-vectors").play.slotsSpent).toEqual({ regular: { 1: 2, 2: 1 }, pact: 0 });
  });

  it("R4: keeps an option value of 0 and an empty text", () => {
    const { entity, name } = legacy("r4-zero-int-value");
    expect(JSON.stringify(entity)).toContain('{"key":"roll","value":0}');
    expect([entity.values?.name, name]).toEqual(["", null]);
    const text = { "~:key": "~:background", "~:option": { "~:key": "~:acolyte", "~:string-value": "" } };
    expect(importCharacter({ "~:selections": [text] }).entity.selections[0].option).toEqual({ key: "acolyte", value: "" });
  });

  it("R5: reads the experience points from a text", () => {
    expect(legacy("r5-xps-string").entity.values?.details?.xps).toBe(6500);
    expect(legacy("r5-xps-blank-string").entity.values?.details?.xps).toBe(0);
    expect(importCharacter(withValues(readStrict("characters", "fighter-1"), { xps: "many" })).entity.values?.details?.xps).toBe(0);
  });

  it("R6: reads a quantity from a text", () => {
    expect(optionsOf(legacy("r6-quantity-string"), "equipment")?.find(({ key }) => key === "incense")?.value).toMatchObject({ quantity: 5 });
    const items = { torch: { [`${EQUIPMENT}quantity`]: " " }, bell: { [`${EQUIPMENT}quantity`]: "x" }, ink: {} };
    const imported = importCharacter(withItems(strictOfClass("fighter", 1), "equipment", items));
    expect(optionsOf(imported, "equipment")?.map(({ value }) => value)).toEqual([
      { quantity: 0, equipped: false },
      { quantity: 0, equipped: false },
      { quantity: 1, equipped: false },
    ]);
  });

  it("R7: reads the keys without a namespace", () => {
    const { entity, name } = legacy("r7-unqualified-keys");
    expect(name).toBe("Durga Anvilmar");
    expect(entity.selections.find(({ key }) => key === "ability-scores")?.option?.value).toEqual({ str: 16, dex: 12, con: 15, int: 10, wis: 13, cha: 8 });
    expect(entity.values).toEqual({
      name: "Durga Anvilmar",
      wornArmor: "chain-mail",
      wieldedShield: "shield",
      mainHandWeapon: "longsword",
      customItems: [{ name: "Clan signet", quantity: 1, equipped: true }],
      details: { xps: 6500 },
    });
  });

  it("R8: keeps and reports the keys that no content has", () => {
    const { unresolved } = legacy("r8-unresolved-keys");
    expect(unresolved).toEqual([
      { kind: "race", key: "ironwrought", path: ["race", "ironwrought"] },
      { kind: "subrace", key: "envoy", path: ["race", "ironwrought", "subrace", "envoy"] },
      { kind: "class", key: "artificer", path: ["class", "artificer"] },
      { kind: "subclass", key: "alchemist", path: ["class", "artificer", "levels", "level-3", "artificer-specialization", "alchemist"] },
    ]);
    const packs = loadStoredPacks(["duplicate-external-b.orcbrew"]);
    expect(importCharacter(readStrict("legacy", "r8-unresolved-keys"), { packs }).unresolved).toEqual([]);
  });

  it("R9: keeps two options with one key", () => {
    const { entity } = legacy("r9-duplicate-options");
    const increases = optionsAt(entity, ["class", "wizard", "levels", "level-4", "asi-or-feat", "ability-score-improvement", "asi"]);
    expect(increases.map(({ key }) => key)).toEqual(["int", "int"]);
  });

  it("R10: reads the EDN of the old server, and drops its ids", () => {
    const imported = importCharacter(SERVER_EDN);
    expect(imported).toMatchObject({ legacyId: "17592373603283", name: "Brannor Ironfist", unresolved: [], issues: [] });
    expect(imported.entity.values).toEqual({ name: "Brannor Ironfist" });
    expect(JSON.stringify(imported.entity)).not.toMatch(/db\/id|example-user/);
    expect(importCharacter(readServerEdn(SERVER_EDN)[0])).toEqual(imported);
    expect(importCharacter(`(${SERVER_EDN})`)).toEqual(imported);
  });
});

describe("the values of the sheet", () => {
  const strict = withValues(readStrict("characters", "fighter-1"), {
    "player-name": "~~Ada",
    age: 31,
    "personality-trait-1": "Brave",
    ideals: "",
    "image-url": "https://example.com/a.png",
    "image-url-failed": "https://example.com/a.png",
    "faction-name": "Guild",
    notes: null,
    "share?": true,
    "orc-alchemy.sheet/closed": ["class/fighter/Second Wind", "~^odd"],
    "orc-alchemy.sheet/organization": { "~:hidden": ["all"], "~:orders": {} },
    "some.pack/lucky-numbers": { "~#set": [3, "~:seven"] },
    "some.pack/empty": { "~#set": [] },
  });

  it("puts the known texts in the details, and keeps each other value", () => {
    const { details, other } = importCharacter(strict).entity.values ?? {};
    expect(details).toEqual({ xps: 0, playerName: "~Ada", age: "31", personalityTrait1: "Brave", imageUrl: "https://example.com/a.png", factionName: "Guild" });
    expect(other).toEqual({
      "orcpub.dnd.e5.character/share?": true,
      "orc-alchemy.sheet/closed": ["class/fighter/Second Wind", "^odd"],
      "orc-alchemy.sheet/organization": { hidden: ["all"], orders: {} },
      "some.pack/lucky-numbers": [3, "seven"],
    });
  });

  it("keeps a known value that it cannot read", () => {
    const { entity } = importCharacter(withValues(strictOfClass("fighter", 1), { "worn-armor": 3, notes: { "~:a": 1 } }));
    expect(entity.values).toEqual({ other: { "orcpub.dnd.e5.character/worn-armor": 3, "orcpub.dnd.e5.character/notes": { a: 1 } } });
  });

  it("leaves out each part of the item facts that is not valid", () => {
    const facts = { "weapons/longsword": { "~:notes": "~^Odd", "~:weight": "heavy", "~:uses": { "~:amount": 2, "~:recharge": "dawn" } }, "weapons/club": 3 };
    const { entity } = importCharacter(withValues(strictOfClass("fighter", 1), { "orc-alchemy.items/facts": facts }));
    expect(entity.values?.itemFacts).toEqual({ "weapons/longsword": { notes: "^Odd", uses: { amount: 2, recharge: "dawn" } } });
  });

  it("leaves out only the bad part of the uses and of the picked state", () => {
    const options = [
      { "~:name": "Wish", "~:cost": -1 },
      { "~:cost": 1 },
      { "~:name": "Fly", "~:uses": { "~:amount": 1, "~:recharge": 5 } },
      { "~:name": "Run", "~:uses": { "~:recharge": "dawn" } },
    ];
    const facts = {
      a: { "~:uses": { "~:amount": -2, "~:unit": "charge", "~:recover": "1d6", "~:options": options } },
      b: { "~:uses": { "~:amount": "many" }, "~:picked": { "~:quantity": 2.5, "~:equipped": "yes" } },
    };
    const { entity } = importCharacter(withValues(strictOfClass("fighter", 1), { "orc-alchemy.items/facts": facts }));
    expect(entity.values?.itemFacts).toEqual({
      a: { uses: { unit: "charge", recover: "1d6", options: [{ name: "Wish" }, { name: "Fly", uses: { amount: 1 } }, { name: "Run" }] } },
      b: { picked: { quantity: 2 } },
    });
  });

  it("limits each number to what a file can hold", () => {
    const huge = "9".repeat(400);
    const strict = withItems(readStrict("legacy", "r8-unresolved-keys"), "equipment", { torch: { [`${EQUIPMENT}quantity`]: huge } });
    const imported = importCharacter(
      withValues(strict, {
        xps: huge,
        "current-hit-points": 1e300,
        "custom-equipment": [
          { "~:name": "Balloon", "~:quantity": 1e300, "~:weight": -3 },
          { "~:name": "Star", "~:weight": huge },
        ],
        "orc-alchemy.play/temp-hit-points": 1e300,
        "orc-alchemy.play/spent": { a: 1e300 },
        "orc-alchemy.items/facts": { "equipment/torch": { "~:picked": { "~:quantity": 1e300 } } },
      }),
    );
    const max = Number.MAX_SAFE_INTEGER;
    expect(imported.entity.values).toMatchObject({
      details: { xps: max },
      customItems: [
        { name: "Balloon", quantity: max, weight: 0 },
        { name: "Star", quantity: 1 },
      ],
      itemFacts: { "equipment/torch": { picked: { quantity: max } } },
    });
    expect(imported.play).toMatchObject({ currentHp: max, tempHp: max, spent: { a: max } });
    expect(imported.issues).toEqual([{ reason: "custom-item-fields", name: "Star", fields: ["weight"] }]);
    expect(importCharacter(JSON.stringify(exportCharacter(imported)))).toEqual({ ...imported, issues: [] });
  });
});

describe("the custom content of a character", () => {
  const FEATS = "~:orcpub.dnd.e5/feats";
  const feat = (key: string, name = key) => ({ "~:key": `~:${key}`, "~:name": name, "~:option-pack": "Custom", "~:description": "Text" });
  const withFeat = withItems(strictOfClass("fighter", 4), "feats", { quick: {} });
  const fileOf = (custom: unknown, version = 2) => ({ format: "dmv-character", version, rules: "2014", entity: withFeat, custom, legacyId: "12" });

  it("keeps the valid items that the character uses, and reports the others", () => {
    const custom = { [FEATS]: { "~:quick": feat("quick"), "~:unused": feat("unused"), "~:bad": { "~:key": "~:bad" } } };
    const imported = importCharacter(fileOf(custom));
    expect(imported.custom).toEqual({ [FEATS]: { "~:quick": feat("quick") } });
    expect(imported.legacyId).toBe("12");
    expect(imported.issues).toEqual([
      { reason: "custom-content", problem: expect.objectContaining({ reason: "invalid", type: "orcpub.dnd.e5/feats", key: "bad" }) },
    ]);
    const file = exportCharacter(imported);
    expect(file.custom).toEqual(imported.custom);
    expect(importCharacter(file)).toEqual({ ...imported, issues: [] });
  });

  it("reads it from a file of version 1 too", () => {
    expect(importCharacter(fileOf({ [FEATS]: { "~:quick": feat("quick") } }, 1)).custom).toBeDefined();
  });
});

describe("a new character, which has no choices", () => {
  const entity = { selections: [] };

  it.each([
    ["a strict entity", { "~:orcpub.entity.strict/selections": [] }],
    ["a file of version 3", exportCharacter({ entity, play: NEW_PLAY })],
  ])("imports from %s with full hit points", (_, input) => {
    const imported = importCharacter(input);
    expect(imported).toMatchObject({ entity, storedPlay: NEW_PLAY, name: null, unresolved: [], issues: [] });
    expect(importCharacter(exportCharacter({ entity, play: imported.storedPlay })).storedPlay).toEqual(NEW_PLAY);
  });
});

describe("the hit points to store", () => {
  const storedHp = (name: string, hitPoints?: number) =>
    importCharacter(withValues(readStrict("characters", name), { "current-hit-points": hitPoints })).storedPlay.currentHp;

  it("are null for full ones, and a number below the maximum", () => {
    expect([undefined, 999, 5, 0].map((hitPoints) => storedHp("fighter-20", hitPoints))).toEqual([null, null, 5, 0]);
  });

  it("stay a number when the race is missing, because the maximum is not known", () => {
    expect([undefined, 999, 5].map((hitPoints) => storedHp("ironwrought-artificer-3", hitPoints))).toEqual([null, 999, 5]);
  });
});

describe("the errors", () => {
  it.each([[{ hello: "world" }], [null], [[]], [{}], [42], ["42"], ["{}"], ["hello"], ["()"], ["[:a]"], [{ selections: [] }]])(
    "refuses %j, which is not a character",
    (input) => {
      expect(errorOf(input)).toMatchObject({ name: "CharacterImportError", code: "not-a-character" });
    },
  );

  it("gives the line and the column of an EDN error", () => {
    expect(errorOf("{:a 1\n :b }")).toMatchObject({ code: "not-json-or-edn", line: 2, column: 2 });
    expect(errorOf("")).toMatchObject({ code: "not-json-or-edn" });
    expect(errorOf("{:a 1 :a 2}")).toMatchObject({ code: "not-json-or-edn" });
  });

  it("refuses a text with two characters, another format, a new version and other rules", () => {
    expect(errorOf(`[${SERVER_EDN} ${SERVER_EDN}]`)).toMatchObject({ code: "several-characters", value: 2 });
    expect(errorOf({ format: "dmv-export", version: 2, characters: [] })).toMatchObject({ code: "unsupported-format", value: "dmv-export" });
    expect(errorOf({ format: "dmv-character", version: 4 })).toMatchObject({ code: "unsupported-version", value: 4 });
    expect(errorOf({ format: "dmv-character", version: 2, rules: "2024" })).toMatchObject({ code: "unsupported-rules", value: "2024" });
  });

  const file = exportCharacter(importCharacter(readStrict("characters", "fighter-1")));
  const { play, entity } = file;
  it.each([
    [{ entity: { selections: [{ key: "race", option: { key: 3 } }] } }, ["entity", "selections", 0, "option", "key"]],
    [{ entity: { ...entity, values: { wornArmor: 1 } } }, ["entity", "values", "wornArmor"]],
    [{ play: { ...play, currentHp: -1 } }, ["play", "currentHp"]],
    [{ play: { ...play, spent: { a: "x" } } }, ["play", "spent", "a"]],
    [{ play: undefined }, ["play"]],
  ])("names the damaged part of a file of version 3", (change, path) => {
    expect(errorOf({ ...file, ...change })).toMatchObject({ code: "damaged-character", path });
  });

  it("refuses a file of version 3 with no entity", () => {
    for (const empty of [undefined, {}]) expect(errorOf({ ...file, entity: empty })).toMatchObject({ code: "not-a-character" });
  });
});
