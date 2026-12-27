import { beforeAll, expect, test } from "vitest";
import { DESCRIPTION_FIELDS, setDescription, storedValue } from "./description.ts";
import { loadEngine } from "./engine.ts";
import { type Entity2014, engine2014 } from "./engine-2014.ts";
import { exportBundle, readCharacterFile } from "./import.ts";
import { sheetOf } from "./sheet.ts";

beforeAll(() => loadEngine());

/** A distinct text for each field: XP is "6500", and the flaws are blank. */
const typed = (key: string) => (key === "xps" ? "6500" : key === "flaws" ? "" : key.endsWith("Url") ? `https://example.com/${key}.png` : `The ${key}`);

test("every description field round-trips through export and import, and shows on the sheet", () => {
  let entity: Entity2014 = engine2014().emptyCharacter();
  for (const { key } of DESCRIPTION_FIELDS) entity = setDescription(entity, key, typed(key));

  const { characters, failures } = readCharacterFile(JSON.stringify(exportBundle([{ entity, play: engine2014().NEW_PLAY }], "test")));
  expect(failures).toEqual([]);
  const imported = characters[0].entity;
  expect(imported.values).toEqual(entity.values);
  expect(imported.values?.details).toMatchObject({ flaws: "", xps: 6500 });

  const sheet = sheetOf(characters[0]);
  expect(sheet).toMatchObject({
    name: "The name",
    playerName: "The playerName",
    xp: 6500,
    portrait: "https://example.com/imageUrl.png",
    factionName: "The factionName",
    factionImage: "https://example.com/factionImageUrl.png",
    details: {
      personalityTraits: ["The personalityTrait1", "The personalityTrait2"],
      ideals: "The ideals",
      bonds: "The bonds",
      flaws: null,
      description: "The description",
      age: "The age",
      sex: "The sex",
      height: "The height",
      weight: "The weight",
      hair: "The hair",
      eyes: "The eyes",
      skin: "The skin",
    },
  });
});

test("storedValue reads back what setDescription writes, and XP that is not a number is removed", () => {
  let entity: Entity2014 = engine2014().emptyCharacter();
  expect(storedValue(entity, "playerName")).toBe("");
  for (const { key } of DESCRIPTION_FIELDS) {
    entity = setDescription(entity, key, typed(key));
    expect(storedValue(entity, key)).toBe(typed(key));
  }
  entity = setDescription(entity, "playerName", "");
  expect(entity.values?.details?.playerName).toBe("");
  entity = setDescription(entity, "xps", "12.9");
  expect(entity.values?.details?.xps).toBe(12);
  for (const text of ["abc", ""]) {
    entity = setDescription(setDescription(entity, "xps", "300"), "xps", text);
    expect(storedValue(entity, "xps")).toBe("");
    expect(entity.values?.details).not.toHaveProperty("xps");
  }
});
