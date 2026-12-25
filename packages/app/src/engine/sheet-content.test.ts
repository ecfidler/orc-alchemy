// Tests of the item names that the Inventory shows (sheet-content.ts, ORC-105): of the SRD lists and of the custom magic items.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { Built2014, TemplateSelection } from "@pubdoor/dmv";
import * as dmv from "@pubdoor/dmv";
import { expect, test } from "vitest";
import { loadSheetContent } from "./sheet-content.ts";

const fixtures = join(import.meta.dirname, "../../../../fixtures");
const builtOf = (name: string): Built2014 => JSON.parse(readFileSync(join(fixtures, `characters/${name}.expected.json`), "utf8"));

/** The name of each option of the template's equipment selections, by key: the names that the old app shows. */
const templateNames = (shape: TemplateSelection[]) =>
  new Map(shape.filter((s) => s.tags?.includes("equipment")).flatMap((s) => s.options.map((o): [string, string] => [o.key, o.name])));

test("each item name is the name of its option in the template", async () => {
  const { itemNames } = await loadSheetContent(builtOf("fighter-20"));
  expect(["crossbow-light", "gp", "longsword-1"].map((key) => itemNames.get(key))).toEqual(["Crossbow, light", "Gold Pieces (GP)", "Longsword +1"]);
  expect([...templateNames(dmv.buildTemplate().shape)].filter(([key, name]) => itemNames.get(key) !== name)).toEqual([]);
});

test("a character with no magic item gets the content without the magic item list", async () => {
  const { itemNames } = await loadSheetContent(builtOf("fighter-1"));
  expect(itemNames.get("longsword")).toBe("Longsword");
  expect(itemNames.has("longsword-1")).toBe(false);
});

test("the custom magic items give their names, the ones of each base too", async () => {
  const MI = "~:orcpub.dnd.e5.magic-items/";
  const weapon = (name: string, subtypes: string[]) => ({ [`${MI}name`]: name, [`${MI}type`]: "~:weapon", [`${MI}subtypes`]: subtypes });
  const fixtureItems = dmv.readServerEdn(readFileSync(join(fixtures, "magic-items/custom-items.edn"), "utf8")) as object[];
  const magicItems = [...fixtureItems, weapon("Frost Fang", ["~:longsword"]), weapon("Twin Edge", ["~:longsword", "~:dagger"])];
  const built = builtOf("fighter-5-custom-magic-items");
  const content = await loadSheetContent(built, { homebrew: undefined, magicItems });
  const names = templateNames(dmv.buildTemplate(undefined, { magicItems }).shape);
  const carried = Object.keys({ ...built["magic-weapons"], ...built["magic-armor"], ...built["magic-items"] });
  expect(carried.length).toBeGreaterThan(3);
  for (const key of [...carried, "frost-fang", "twin-edge-longsword", "twin-edge-dagger"]) expect(content.itemNames.get(key), key).toBe(names.get(key));
  expect([...content.itemNames.keys()].filter((key) => key.startsWith("twin-edge-"))).toHaveLength(2);
  // The same content object gives the same result, so each component of a page shares it.
  expect(await loadSheetContent(built, { homebrew: undefined, magicItems })).toBe(content);
});
