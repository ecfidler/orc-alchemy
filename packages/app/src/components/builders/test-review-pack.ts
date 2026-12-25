// The test pack of the Review uses page (ORC-207): the texts of the test pack
// of suggested uses (test-suggestion-pack.ts) put on the features of each
// item type that has features, as an importable single-plugin .orcbrew file.
// The vitest tests and the e2e specs use it. It is not under fixtures/,
// which is a copy of the fork.
import type { StoredMap } from "../../engine/engine-2014.ts";
import { toEdn } from "../../engine/test-edn.ts";
import type { SelectionInfo } from "./cost-form.ts";
import { nameToKey } from "./fields.tsx";
import { RESOURCE_PACK, type ResourcePackItem, resourcePackRecord, SUGGESTION_PACK } from "./test-suggestion-pack.ts";

/** The name of the pack when the file is imported as "Review Pack.orcbrew". */
export const REVIEW_PACK = "Review Pack";
export const REVIEW_PACK_FILE = `${REVIEW_PACK}.orcbrew`;

type TransitMap = StoredMap;

const text = (name: string) => {
  const feature = SUGGESTION_PACK.find((f) => f.name === name);
  if (!feature) throw new Error(`No feature ${name} in the test pack`);
  return feature.description;
};
const trait = (name: string, more: TransitMap = {}): TransitMap => ({ "~:name": name, "~:description": text(name), ...more });

/** A feature whose text gives uses, but which has uses: the page does not list it. */
export const WITH_USES = {
  "~:name": "Held Breath",
  "~:description": text("Tidal Surge"),
  "~:frequency": { "~:units": "~:orcpub.dnd.e5.units/short-rest", "~:amount": 2 },
};

/**
 * The plugin of the test pack, as a stored pack has it (Transit-encoded):
 * a race with every feature of the test pack and one with uses, and one
 * item of each other type with features. Each item has the fields that its
 * type needs, so it imports with no fix.
 */
export function reviewPlugin(pack = REVIEW_PACK): TransitMap {
  const item = (key: string, name: string, more: TransitMap) => ({ [`~:${key}`]: { "~:key": `~:${key}`, "~:name": name, "~:option-pack": pack, ...more } });
  return {
    "~:orcpub.dnd.e5/races": item("tidecaller", "Tidecaller", {
      "~:speed": 30,
      "~:size": "~:medium",
      "~:traits": [...SUGGESTION_PACK.map((f) => trait(f.name)), WITH_USES],
    }),
    "~:orcpub.dnd.e5/subraces": item("reefborn", "Reefborn", { "~:race": "~:tidecaller", "~:traits": [trait("Second Breath")] }),
    "~:orcpub.dnd.e5/backgrounds": item("pearl-diver", "Pearl Diver", { "~:traits": [trait("Old Charm")] }),
    "~:orcpub.dnd.e5/classes": item("wavecaller", "Wavecaller", {
      "~:hit-die": 8,
      "~:ability-increase-levels": [4, 8, 12, 16, 19],
      "~:level-modifiers": [],
      "~:traits": [trait("Sure Footing", { "~:level": 2 })],
    }),
    "~:orcpub.dnd.e5/subclasses": item("deep-path", "Deep Path", {
      "~:class": "~:barbarian",
      "~:level-modifiers": [],
      "~:traits": [trait("Warding Hand", { "~:level": 3 })],
    }),
    "~:orcpub.dnd.e5/feats": item("tide-touched", "Tide-Touched", {
      "~:description": text("Tidal Surge"),
      "~:ability-increases": { "~#set": [] },
      "~:traits": [trait("Mist Walk"), trait("Keen Strike")],
    }),
    "~:orcpub.dnd.e5/monsters": item("sea-hag", "Sea Hag", {
      "~:size": "~:medium",
      "~:type": "~:fey",
      "~:alignment": "chaotic evil",
      "~:armor-class": 14,
      "~:hit-points": { "~:die-count": 7, "~:die": 8, "~:modifier": 14 },
      "~:speed": "30 ft., swim 40 ft.",
      "~:str": 16,
      "~:dex": 13,
      "~:con": 16,
      "~:int": 12,
      "~:wis": 12,
      "~:cha": 13,
      "~:challenge": 2,
      "~:traits": [trait("Tidal Surge"), trait("Song of Courage")],
    }),
  };
}

/** The test pack as the text of a single-plugin .orcbrew file. */
export const reviewOrcbrew = (pack = REVIEW_PACK) => toEdn(reviewPlugin(pack));

/**
 * The names of the rows that the page lists for the test pack, "<Item>
 * <Feature>", in its order, with the uses that each starts with: a
 * suggestion or a hint.
 */
export const REVIEW_ROWS: [name: string, kind: "suggestion" | "hint"][] = [
  ["Sea Hag Tidal Surge", "suggestion"],
  ["Sea Hag Song of Courage", "suggestion"],
  ["Pearl Diver Old Charm", "hint"],
  ...SUGGESTION_PACK.filter((f) => f.uses !== null).map((f): [string, "suggestion" | "hint"] => [
    `Tidecaller ${f.name}`,
    f.uses === "hint" ? "hint" : "suggestion",
  ]),
  ["Reefborn Second Breath", "suggestion"],
  ["Wavecaller Sure Footing", "suggestion"],
  ["Deep Path Warding Hand", "suggestion"],
  ["Tide-Touched Feat", "suggestion"],
  ["Tide-Touched Mist Walk", "suggestion"],
];

/**
 * A big pack for a size test, about the size of a large real pack: 16
 * races, each with the 17 features of the test pack and 52 plain features.
 * That is 1,104 features, of which 224 are rows.
 */
export function bigPlugin(pack = "Big Pack"): TransitMap {
  const plain = Array.from({ length: 52 }, (_, i) => ({ "~:name": `Plain ${i + 1}`, "~:description": "You have darkvision out to 60 feet." }));
  const races: TransitMap = {};
  for (let i = 1; i <= 16; i++) {
    const key = `~:race-${String(i).padStart(2, "0")}`;
    races[key] = {
      "~:key": key,
      "~:name": `Race ${i}`,
      "~:option-pack": pack,
      "~:speed": 30,
      "~:size": "~:medium",
      "~:traits": [...SUGGESTION_PACK.map((f) => trait(f.name)), WITH_USES, ...plain],
    };
  }
  return { "~:orcpub.dnd.e5/races": races };
}

/** The name of the pack of RESOURCE_PACK (ORC-480) when "Resource Pack.orcbrew" is imported. */
export const RESOURCE_REVIEW_PACK = "Resource Pack";

/**
 * The test pack of the rules for a resource and an option (RESOURCE_PACK) as a stored pack has it: the first item a
 * class, the others subclasses of the class in their name, and the selections of the items. Each item has the fields
 * that its type needs, so it imports with no fix.
 */
export function resourceReviewPlugin(pack = RESOURCE_REVIEW_PACK): TransitMap {
  const keyOf = (name: string) => nameToKey(name.replace(/\s*\(.*\)$/, ""));
  const item = (name: string, more: TransitMap) => ({ "~:key": `~:${keyOf(name)}`, "~:name": name.replace(/\s*\(.*\)$/, ""), "~:option-pack": pack, ...more });
  const [first, ...rest] = RESOURCE_PACK;
  const record = (i: ResourcePackItem) => {
    const { "~:name": _name, ...fields } = resourcePackRecord(i);
    return fields;
  };
  const selections = Object.assign({}, ...RESOURCE_PACK.map((i) => i.selections ?? {})) as Record<string, SelectionInfo>;
  return {
    "~:orcpub.dnd.e5/classes": {
      [`~:${keyOf(first.name)}`]: item(first.name, {
        "~:hit-die": 8,
        "~:ability-increase-levels": [4, 8, 12, 16, 19],
        "~:level-modifiers": [],
        ...record(first),
      }),
    },
    "~:orcpub.dnd.e5/subclasses": Object.fromEntries(
      rest.map((i) => [`~:${keyOf(i.name)}`, item(i.name, { "~:class": `~:${i.context.classKey}`, "~:level-modifiers": [], ...record(i) })]),
    ),
    "~:orcpub.dnd.e5/selections": Object.fromEntries(
      Object.entries(selections).map(([key, s]) => [
        `~:${key}`,
        { "~:key": `~:${key}`, "~:name": s.name, "~:option-pack": pack, "~:options": s.options.map((o) => ({ "~:name": o.name, "~:description": o.text })) },
      ]),
    ),
  };
}

/** RESOURCE_PACK as the text of a single-plugin .orcbrew file. */
export const resourceReviewOrcbrew = (pack = RESOURCE_REVIEW_PACK) => toEdn(resourceReviewPlugin(pack));
