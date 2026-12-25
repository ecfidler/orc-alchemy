// The backgrounds of a stored 2014 pack as engine records.
// Spec: docs/design/2014-engine.md ("`.orcbrew` pipeline, conflict
// settlement, and static validation"). Port of background-option of
// options.cljc.

import type { BackgroundRecord2014, CoinsGrant2014 } from "../../format/srd51-schema.ts";
import { COIN_KEYS } from "../../rules2014/constants.ts";
import { languageChoices, skillChoices } from "./choices.ts";
import type { ConvertContext } from "./context.ts";
import { startingChoices, startingItems, toolChoices } from "./equipment.ts";
import { asInt, asKey, asSkill, asText, given, keysAt, mapAt, type PackItem, report } from "./item.ts";
import { readTraits } from "./uses.ts";

function coinsOf(item: PackItem): CoinsGrant2014 | undefined {
  const treasure = mapAt(item, ["~:treasure"]);
  const coins = COIN_KEYS.flatMap((coin) => {
    const count = asInt(treasure[`~:${coin}`]);
    return count !== undefined && count > 0 ? [[coin, count]] : [];
  });
  return coins.length > 0 ? Object.fromEntries(coins) : undefined;
}

/** The fields that hold the names of items with no record, which only other tools write. */
const CUSTOM_FIELDS = ["~:custom-equipment", "~:custom-treasure"];

/** The skill choice, in the place where the engine puts the replacement of a skill that the character has two times. */
const skillsOf = (item: PackItem) => skillChoices(item, "all").map((choice) => ({ ...choice, ref: ["background", item.key, choice.selectionKey] }));

/** A background. The old engine reads the keys of its proficiencies without a look at their values. */
export function convertBackground(item: PackItem, { srd }: ConvertContext): BackgroundRecord2014 {
  for (const field of CUSTOM_FIELDS) {
    if (Object.keys(mapAt(item, [field])).length > 0) report(item, [field], "has custom starting items, and the engine leaves them out");
  }
  return {
    key: item.key,
    name: item.name,
    ...given("description", asText(item.data["~:help"])),
    ...given("skillProficiencies", keysAt(item, ["~:profs", "~:skill"], "all", "a skill", asSkill)),
    ...given("toolProficiencies", keysAt(item, ["~:profs", "~:tool"], "all", "a tool key", asKey)),
    ...given("weaponProficiencies", keysAt(item, ["~:profs", "~:weapon"], "all", "a weapon key", asKey)),
    ...given("armorProficiencies", keysAt(item, ["~:profs", "~:armor"], "all", "an armor key", asKey)),
    ...given("fixedStartingEquipment", startingItems(item, srd)),
    ...given("coins", coinsOf(item)),
    ...given("startingEquipmentChoices", startingChoices(item, srd)),
    ...given("features", readTraits(item)),
    ...given("choices", [...toolChoices(item, srd), ...skillsOf(item), ...languageChoices(item)]),
  };
}
