// The test pack of the suggested Wild Shape limits (ORC-658): a druid circle whose features give a resource, a limit,
// other forms and a cost for another effect, and a creature of the pack. The circle and its texts are invented for these
// tests; they are not from a pack of a user.
import type { StoredMap } from "../../engine/engine-2014.ts";
import { toEdn } from "../../engine/test-edn.ts";

export const WEATHER_PACK = "Weather Pack";
export const SUBCLASSES = "~:orcpub.dnd.e5/subclasses";
export const WILD_SHAPE = "~:orc-alchemy.content/wild-shape";

const trait = (name: string, level: number, description: string): StoredMap => ({ "~:name": name, "~:level": level, "~:description": description });

export const WIND_RESERVE = trait("Wind Reserve", 2, "You have a pool of 3 wind points. You regain all expended wind points when you finish a long rest.");
export const DRIFT_FORM = trait(
  "Drift Form",
  2,
  "You can use Wild Shape to transform into a beast with a challenge rating as high as 1. At 6th level, it is your druid level divided by 3, rounded down.",
);
export const CALM_THE_HERD = trait("Calm the Herd", 6, "You can expend a use of Wild Shape to calm a beast.");
export const STORM_FORMS = trait("Storm Forms", 10, "You can expend two uses of Wild Shape to transform into an air elemental.");
export const MIST_FORM = trait("Mist Form", 14, "Your Wild Shape can also change its limits: you can turn into a mist hound.");

/** The rows that DRIFT_FORM gives, as stored. */
export const DRIFT_LIMITS = [
  [2, 1],
  [6, 2],
  [9, 3],
  [12, 4],
  [15, 5],
  [18, 6],
].map(([from, value]) => ({ "~:from": from, "~:value": value }));
export const AIR_ELEMENTAL = { "~:key": "~:air-elemental", "~:name": "Air Elemental", "~:from": 10, "~:uses": 2 };

/** The circle as a stored item, with the given features. */
export const weatherCircle = (traits: StoredMap[], more: StoredMap = {}): StoredMap => ({
  "~:key": "~:circle-of-the-weathervane",
  "~:name": "Circle of the Weathervane",
  "~:option-pack": WEATHER_PACK,
  "~:class": "~:druid",
  "~:traits": traits,
  ...more,
});

export const weatherPlugin = (circle: StoredMap): StoredMap => ({
  [SUBCLASSES]: { "~:circle-of-the-weathervane": circle },
  "~:orcpub.dnd.e5/monsters": {
    "~:mist-hound": {
      "~:key": "~:mist-hound",
      "~:name": "Mist Hound",
      "~:option-pack": WEATHER_PACK,
      "~:type": "~:elemental",
      "~:size": "~:medium",
      "~:challenge": 2,
    },
  },
});

export const weatherOrcbrew = (circle: StoredMap) => toEdn(weatherPlugin(circle));
