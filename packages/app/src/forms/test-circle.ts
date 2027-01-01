// The druid circle of the tests of ORC-660: the invented circle of test-wild-shape-pack.ts with its costs and its stored
// Wild Shape limits, and a druid of it.
import {
  AIR_ELEMENTAL,
  CALM_THE_HERD,
  DRIFT_FORM,
  DRIFT_LIMITS,
  STORM_FORMS,
  WEATHER_PACK,
  WILD_SHAPE,
  weatherCircle,
  weatherPlugin,
} from "../components/builders/test-wild-shape-pack.ts";
import type { SavedCharacter } from "../engine/character-2014.ts";
import type { Content, StoredMap } from "../engine/engine-2014.ts";
import { buildCharacter } from "../engine/test-characters.ts";

const spends = (trait: StoredMap, amount: number): StoredMap => ({
  ...trait,
  "~:orc-alchemy.content/cost": { "~:resource": "~:wild-shape", "~:amount": amount },
});

/** A row of the other forms, as stored. */
export const otherForm = (key: string, name: string, from: number, uses: number, feature?: string): StoredMap => ({
  "~:key": `~:${key}`,
  "~:name": name,
  "~:from": from,
  "~:uses": uses,
  ...(feature && { "~:feature": feature }),
});

/** The limit of Drift Form, and the Air Elemental of Storm Forms from level 10 for 2 uses. */
const LIMITS: StoredMap = {
  "~:limits": DRIFT_LIMITS,
  "~:other-forms": [{ ...AIR_ELEMENTAL, "~:feature": "Storm Forms" }],
  "~:features": ["Drift Form"],
};

/** The pack of the circle, with these parts of its limits in place of the normal ones. */
export const circlePlugin = (limits: StoredMap = {}, more: StoredMap = {}): StoredMap =>
  weatherPlugin(weatherCircle([spends(DRIFT_FORM, 1), spends(CALM_THE_HERD, 1), spends(STORM_FORMS, 2)], { [WILD_SHAPE]: { ...LIMITS, ...limits }, ...more }));

export const contentOf = (plugin: StoredMap): Content => ({ homebrew: { [WEATHER_PACK]: plugin } });

/** A druid of the circle, and other classes. */
export const circleDruid = (content: Content, level: number, ...others: [key: string, level: number][]): SavedCharacter =>
  buildCharacter([["druid", level], ...others], [[["class", "druid", "levels", "level-2", "druid-circle"], "circle-of-the-weathervane"]], undefined, content);
