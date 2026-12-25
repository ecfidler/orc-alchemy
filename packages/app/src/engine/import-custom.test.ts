// dmv-character version 2 (ORC-137): a character's custom content in its
// file and in the dmv-export bundle, and the checks of custom content that a
// file brings in.
import "fake-indexeddb/auto";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { beforeAll, expect, test } from "vitest";
import { addCharacter } from "../state/character.ts";
import { orcbrewHomebrew, useHomebrew } from "../state/homebrew.ts";
import { type CharacterRecord, getCharacter } from "../storage/characters.ts";
import { evaluationOf, type SavedCharacter } from "./character-2014.ts";
import { BACKGROUND_TYPE, CONTENT_TYPES } from "./content.ts";
import { CUSTOM_PACK, characterContent, newCopy } from "./custom.ts";
import { type Content, type ContentType, engine, loadEngine } from "./engine.ts";
import { engine2014 } from "./engine-2014.ts";
import { characterFile, exportBundle, readCharacterFile } from "./import.ts";
import { CUSTOM_BUILD_FAILURE, importErrorText, importIssueText } from "./import-texts.ts";
import { exportOrcbrew } from "./orcbrew-export.ts";
import { sheetOf } from "./sheet.ts";
import { strictCharacter, strictEntity } from "./test-characters.ts";
import { FEATS_AT } from "./test-feats.ts";
import { RACE_TYPE } from "./test-races.ts";
import { remapChoice } from "./unresolved.ts";

beforeAll(() => loadEngine());

const fixturesDir = join(import.meta.dirname, "../../../../fixtures");
const SRD: Content = { homebrew: undefined };
const FEATS = "~:orcpub.dnd.e5/feats";

type Custom = Record<string, Record<string, Record<string, unknown>>>;
const customOf = ({ custom }: Pick<SavedCharacter, "custom">) => custom as Custom;

/** Gives the choice at the path a custom copy: the record through its validator, with CUSTOM_PACK. The picks that the copy does not have go. */
function copy(character: SavedCharacter, contentType: ContentType, path: string[], key: string, record: object): SavedCharacter {
  const { validator } = CONTENT_TYPES.find((t) => t.type === contentType)!;
  const { ok, item } = engine().validate[validator]({ ...record, "~:key": `~:${key}`, "~:option-pack": CUSTOM_PACK });
  expect(ok).toBe(true);
  const custom = { ...character.custom, [`~:${contentType}`]: { [`~:${key}`]: item } };
  const copied = remapChoice(character.entity, path, key);
  const { unresolved } = evaluationOf(copied, characterContent(SRD, custom));
  return {
    ...character,
    custom,
    entity: unresolved.reduce((entity, { path: lost }) => engine2014().removeOption(entity, lost.slice(0, -1), lost.at(-1)!), copied),
  };
}

/** fighter-20 with a custom copy of his feat Grappler, his background Acolyte and his race Human. */
async function customized() {
  const feat = copy(strictCharacter("fighter-20"), "orcpub.dnd.e5/feats", [...FEATS_AT, "grappler"], "grappler-custom", {
    "~:name": "Grappler (Custom)",
    "~:description": "You hold on tight.",
    "~:ability-increases": { "~#set": [] },
  });
  const background = copy(feat, BACKGROUND_TYPE, ["background", "acolyte"], "acolyte-custom-", newCopy(SRD, BACKGROUND_TYPE, "acolyte", "Acolyte")!);
  return copy(background, RACE_TYPE, ["race", "human"], "human-custom", newCopy(SRD, RACE_TYPE, "human", "Human")!);
}

/** The stored record of a character. */
const stored = async (character: SavedCharacter, legacyId: string | null = null) =>
  (await getCharacter(await addCharacter(character, legacyId))) as CharacterRecord;

const sheetOfRecord = (record: CharacterRecord) => sheetOf(record, characterContent(SRD, record.custom));

/** Imports the file's text as the import page does, and gives each stored record and the file's failures. */
async function importText(text: string) {
  const { characters, failures } = readCharacterFile(text);
  const records = await Promise.all(characters.map((character) => stored(character, character.legacyId)));
  return { characters, records, failures };
}

test("a character with a custom feat, background and race exports as version 3 and imports to the same record and sheet", async () => {
  const character = await customized();
  expect(Object.keys(customOf(character))).toEqual([FEATS, "~:orcpub.dnd.e5/backgrounds", "~:orcpub.dnd.e5/races"]);
  const record = await stored(character, "17");
  expect(record.custom).toEqual(character.custom);

  const file = characterFile(record);
  expect(file).toEqual({ ...record, version: 3 });
  const { characters, records, failures } = await importText(JSON.stringify(file));
  expect(failures).toEqual([]);
  expect(characters[0].unresolved).toEqual([]);
  const [back] = records;
  expect(back).toEqual({ ...record, id: back.id, updatedAt: back.updatedAt });
  expect(back.id).not.toBe(record.id);
  expect(sheetOfRecord(back)).toEqual(sheetOfRecord(record));
  expect(sheetOfRecord(back)).toMatchObject({ race: "Human (Custom)", background: "Acolyte (Custom)" });
});

/** A file of version 1 or 2 has the strict entity of the character. */
const oldFile = (version: 1 | 2, custom?: object) => ({
  format: "dmv-character",
  version,
  rules: "2014",
  id: "x",
  name: null,
  legacyId: null,
  entity: custom
    ? JSON.parse(
        JSON.stringify(strictEntity("fighter-20"))
          .replace('"~:grappler"', '"~:grappler-custom"')
          .replace('"~:acolyte"', '"~:acolyte-custom-"')
          .replace('"~:human"', '"~:human-custom"'),
      )
    : strictEntity("fighter-20"),
  ...(custom && { custom }),
});

test("a version 1 file imports, with no custom content", async () => {
  const record = await stored(strictCharacter("fighter-20"));
  const { records, failures } = await importText(JSON.stringify(oldFile(1)));
  expect(failures).toEqual([]);
  expect(records[0]).toEqual({ ...record, id: records[0].id, updatedAt: records[0].updatedAt });
  expect(records[0]).not.toHaveProperty("custom");
});

test.each([1, 2] as const)("a version %i file with custom content keeps it", async (version) => {
  const { custom } = await customized();
  const { entity, play } = strictCharacter("fighter-20");
  const copies: [path: string[], key: string][] = [
    [[...FEATS_AT, "grappler"], "grappler-custom"],
    [["background", "acolyte"], "acolyte-custom-"],
    [["race", "human"], "human-custom"],
  ];
  const record = await stored({ entity: copies.reduce((next, [path, key]) => remapChoice(next, path, key), entity), play, custom });
  const { records, failures } = await importText(JSON.stringify(oldFile(version, custom)));
  expect(failures).toEqual([]);
  expect(records[0]).toEqual({ ...record, id: records[0].id, updatedAt: records[0].updatedAt });
});

test("the bundle carries each character's custom content and imports it back; a character without custom content has none", async () => {
  const records = [await stored(await customized(), "17"), await stored(strictCharacter("fighter-20"))];
  const bundle = exportBundle(records, "https://alchemy.example");
  expect(bundle.characters).toEqual(records.map((record) => characterFile(record)));
  expect(bundle.characters[1]).not.toHaveProperty("custom");

  const back = await importText(JSON.stringify(bundle));
  expect(back.failures).toEqual([]);
  expect(back.records).toEqual(records.map((r, i) => ({ ...r, id: back.records[i].id, updatedAt: back.records[i].updatedAt })));
  expect(sheetOfRecord(back.records[0])).toEqual(sheetOfRecord(records[0]));
});

test("an old version 1 bundle of bare entities still imports", async () => {
  const bundle = {
    format: "dmv-export",
    version: 1,
    exportedFrom: "https://alchemy.example",
    characters: [strictEntity("fighter-20")],
    magicItems: [],
  };
  const { records, failures } = await importText(JSON.stringify(bundle));
  expect(failures).toEqual([]);
  expect(records).toEqual([
    {
      format: "dmv-character",
      version: 3,
      rules: "2014",
      id: records[0].id,
      name: "Ser Aldric",
      updatedAt: records[0].updatedAt,
      legacyId: null,
      ...strictCharacter("fighter-20"),
    },
  ]);
});

/** The file of the character with this custom content. */
const fileWith = async (custom: unknown) => JSON.stringify({ ...characterFile(await stored(await customized())), custom });

test("custom items the character does not select are dropped on import", async () => {
  const custom = customOf(await customized());
  const extra = { ...custom, [FEATS]: { ...custom[FEATS], "~:unused": { "~:key": "~:unused", "~:name": "Unused", "~:option-pack": CUSTOM_PACK } } };
  const { records, failures } = await importText(await fileWith(extra));
  expect(failures).toEqual([]);
  expect(records[0].custom).toEqual(custom);
});

test("the import keeps valid custom items, and leaves out the rest with a reason", async () => {
  const custom = customOf(await customized());
  const grappler = custom[FEATS]["~:grappler-custom"];
  const read = async (content: unknown) => {
    const { characters, failures } = readCharacterFile(await fileWith(content));
    return { custom: characters[0].custom, failures };
  };
  expect(await read(undefined)).toEqual({ custom: undefined, failures: [] });
  expect(await read(custom)).toEqual({ custom, failures: [] });
  expect(await read([1])).toEqual({
    custom: undefined,
    failures: ["Ser Aldric: The custom options were left out, because the file has them in a form that the app cannot read."],
  });
  expect(
    await read({
      [FEATS]: { "~:grappler-custom": { ...grappler, "~:option-pack": "Feat Pack" }, "~:no-name": { "~:key": "~:no-name" }, "~:text": "nope" },
      "~:orcpub.dnd.e5/races": "nope",
      "~:disabled?": true,
    }),
  ).toEqual({
    // The character is the source of its items: a pack name in one does not count.
    custom: { [FEATS]: { "~:grappler-custom": { ...grappler, "~:option-pack": "Feat Pack" } } },
    failures: [
      "Ser Aldric: The custom feat no-name was left out: name is missing.",
      "Ser Aldric: The custom feat text was left out, because the file has it in a form that the app cannot read.",
      "Ser Aldric: The custom races were left out, because the file has them in a form that the app cannot read.",
      "Ser Aldric: The custom options of the type disabled? were left out: the app has no such content type.",
    ],
  });
});

test("custom content that is not valid is left out with a message, and the character imports with its option unresolved", async () => {
  const custom = customOf(await customized());
  const broken = { ...custom, [FEATS]: { "~:grappler-custom": { ...custom[FEATS]["~:grappler-custom"], "~:name": "" } } };
  const { characters, records, failures } = await importText(await fileWith(broken));
  expect(failures).toEqual(["Ser Aldric: The custom feat grappler-custom was left out: name is missing."]);
  expect(characters[0].unresolved.map((u) => u.key)).toEqual(["grappler-custom"]);
  const { [FEATS]: _, ...rest } = custom;
  expect(records[0].custom).toEqual(rest);
});

test("the .orcbrew export has the packs only, never a character's custom content", async () => {
  await addCharacter(await customized());
  await useHomebrew.getState().load("warlock-test-content.orcbrew", readFileSync(join(fixturesDir, "orcbrew/warlock-test-content.orcbrew"), "utf8"));
  const homebrew = orcbrewHomebrew();
  expect(Object.keys(homebrew)).toEqual(["warlock-test-content"]);
  const result = exportOrcbrew(homebrew);
  if (!("text" in result)) throw new Error("The pack does not export");
  expect(result.text).toContain("warlock-test-content");
  for (const name of ["Grappler (Custom)", "Acolyte (Custom)", "Human (Custom)", CUSTOM_PACK]) expect(result.text).not.toContain(name);
});

test("the import leaves out an item whose key is not its map key, but not a background, which the engine keys by its name", async () => {
  const custom = customOf(await customized());
  const { "~:key": _, ...noKey } = custom[FEATS]["~:grappler-custom"];
  const human = custom["~:orcpub.dnd.e5/races"]["~:human-custom"];
  const acolyte = { ...custom[`~:${BACKGROUND_TYPE}`]["~:acolyte-custom-"], "~:key": "~:other" };
  const text = await fileWith({
    [FEATS]: { "~:grappler-custom": noKey },
    "~:orcpub.dnd.e5/races": { "~:human-custom": { ...human, "~:key": "~:human" } },
    [`~:${BACKGROUND_TYPE}`]: { "~:acolyte-custom-": acolyte },
  });
  const { characters, failures } = readCharacterFile(text);
  expect(characters[0].custom).toEqual({ [`~:${BACKGROUND_TYPE}`]: { "~:acolyte-custom-": acolyte } });
  expect(failures).toEqual([
    "Ser Aldric: The custom feat Grappler (Custom) was left out, because the file has it in a form that the app cannot read.",
    "Ser Aldric: The custom race Human (Custom) was left out, because the file has it in a form that the app cannot read.",
  ]);
});

test("a custom item with a field that the engine cannot use builds, and stays in the character", async () => {
  const custom = customOf(await customized());
  const odd = { ...custom, [FEATS]: { "~:grappler-custom": { ...custom[FEATS]["~:grappler-custom"], "~:ability-increases": "str" } } };
  const { characters, records, failures } = await importText(await fileWith(odd));
  expect(failures).toEqual([]);
  expect(characters[0].unresolved).toEqual([]);
  expect(records[0].custom).toEqual(odd);
  expect(sheetOfRecord(records[0])).toMatchObject({ race: "Human (Custom)" });
});

test("each change of an import has its text", () => {
  const { CharacterImportError } = engine2014();
  expect([
    importIssueText({ reason: "custom-does-not-build", message: "x" }),
    importIssueText({ reason: "converted-item", type: "other-magic-items", key: "driftglobe", id: "driftglobe", name: "Driftglobe" } as never),
    importIssueText({ reason: "unknown-feature-uses", name: "Rage" } as never),
    importIssueText({ reason: "homebrew-selection", path: ["class", "fighter", "skill-proficiency"] }),
    importIssueText({ reason: "custom-item-fields", name: "Lamp", fields: ["color", "damageType", "orcpub.dnd.e5/magical-ac-bonus", "equipped?"] }),
    importIssueText({ reason: "custom-item-fields", name: "", fields: ["name"] }),
    importErrorText(new CharacterImportError("damaged-character", "x", { path: ["entity", "selections", 0] } as never)),
    importErrorText(new CharacterImportError("does-not-build", "x")),
  ]).toEqual([
    CUSTOM_BUILD_FAILURE,
    "Driftglobe is now a custom item, because it is not in the SRD 5.1 rules.",
    "The spent uses of Rage were left out, because the character does not have this feature.",
    "Skill Proficiency has more picks than the rules allow. They all stay, and the builder shows how many to remove.",
    "Some details of the custom item Lamp were left out, because the app has no place for them: color, damage type, magical ac bonus, equipped.",
    "Some details of a custom item with no name were left out, because the app has no place for them: name.",
    "This character file is damaged, so the app cannot import it. Export the character again, then import the new file.",
    "The app cannot work out the sheet of this character, so it did not import it. Export the character again, then import the new file.",
  ]);
});
