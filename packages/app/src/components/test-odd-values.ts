// The items of the tests of odd values: a valid item of each type with a form, and its copies with a value of another
// kind in one field. A pack keeps an item as its file has it, so any field can have any value (ORC-543).
import { tag } from "@orc-alchemy/engine/2014/stored";
import { MI, magicItem, subtypes } from "../compendium/test-magic-items.ts";
import type { StoredMap, StoredValue } from "../engine/engine-2014.ts";
import { AMOUNT_KEY, COST_KEY, PICK_COSTS_KEY, RESOURCES_KEY } from "../resources/pack-keys.ts";

const set = (...items: StoredValue[]): StoredMap => ({ "~#set": items });
const CON = "~:orcpub.dnd.e5.character/con";
const TEXT = "Once you use this feature, you must finish a long rest before you can use it again.";
const item = (key: string, name: string, more: StoredMap = {}): StoredMap => ({ "~:key": `~:${key}`, "~:name": name, "~:option-pack": "Odd", ...more });
const trait = (more: StoredMap = {}): StoredMap => ({
  "~:name": "Gift",
  "~:type": "~:action",
  "~:description": TEXT,
  "~:frequency": { "~:units": "~:orcpub.dnd.e5.units/long-rest", "~:amount": { "~:type": "~:ability", "~:ability": CON } },
  [AMOUNT_KEY]: { "~:kind": "~:ability", "~:ability": "~:con", "~:plus": 1 },
  ...more,
});
const choice = (key: string): StoredMap => ({ "~:choose": 1, "~:options": { [tag(key)]: true } });
const casting: StoredMap = {
  "~:level-factor": 1,
  "~:ability": CON,
  "~:known-mode": "~:schedule",
  "~:cantrips?": true,
  "~:cantrips-known": { "~i1": 2, "~i4": 1 },
  "~:spells-known": { "~i1": 2 },
  "~:spell-list": { "~i0": set("~:light"), "~i1": set("~:sleep") },
};
/** What the class form and the subclass form both have. */
const levels: StoredMap = {
  "~:profs": {
    "~:save": { [CON]: true },
    "~:armor": { "~:light": true },
    "~:weapon": { "~:simple": true },
    "~:tool-options": { "~:artisans-tool": 1 },
    "~:skill-options": choice("arcana"),
    "~:skill-expertise-options": choice("arcana"),
  },
  "~:level-modifiers": [
    { "~:type": "~:armor-prof", "~:level": 2, "~:value": "~:heavy" },
    { "~:type": "~:spell", "~:level": 3, "~:value": { "~:level": 1, "~:ability": CON, "~:key": "~:sleep" } },
  ],
  "~:level-selections": [{ "~:type": "~:tricks", "~:level": 2, "~:num": 2 }],
  "~:traits": [trait({ "~:level": 2, [COST_KEY]: { "~:resource": "~:focus", "~:amount": 1 } })],
  [RESOURCES_KEY]: [
    {
      "~:key": "~:focus",
      "~:name": "Focus",
      "~:level": 1,
      "~:amount": { "~:kind": "~:table", "~:steps": [{ "~:from": 1, "~:value": 2 }] },
      "~:rest": [{ "~:rest": "~:long-rest", "~:amount": "~:all" }],
      "~:die": [{ "~:from": 1, "~:value": 6 }],
      "~:facts": [{ "~:name": "Save", "~:steps": [{ "~:from": 1, "~:value": 10 }] }],
      "~:text": "x",
    },
  ],
  [PICK_COSTS_KEY]: [{ "~:selection": "~:tricks", "~:resource": "~:focus", "~:amount": 1, "~:picks": { "~:flip": 2 } }],
};
const props: StoredMap = {
  "~:damage-resistance": { "~:fire": true },
  "~:flying-speed": 30,
  "~:initiative": 2,
  "~:skill-prof": { "~:arcana": true },
  "~:max-hp-bonus": 1,
};
const origin: StoredMap = {
  "~:help": "x",
  "~:abilities": { [CON]: 2 },
  "~:size": "~:medium",
  "~:speed": 30,
  "~:darkvision": 60,
  "~:languages": set("Common"),
  "~:props": props,
  "~:profs": { "~:tool": { "~:smiths-tools": true }, "~:skill-options": choice("arcana"), "~:weapon-proficiency-options": choice("longsword") },
  "~:spells": [{ "~:level": 3, "~:value": { "~:level": 1, "~:ability": CON, "~:key": "~:sleep" } }],
  "~:traits": [trait()],
};

/** A valid pack item of each content type with a form, by the name of its form. */
export const ODD_ITEMS: Readonly<Record<string, { type: string; item: StoredMap }>> = {
  spell: {
    type: "spells",
    item: item("spark", "Spark", {
      "~:level": 1,
      "~:school": "evocation",
      "~:casting-time": "1 action",
      "~:range": "60 feet",
      "~:duration": "Instantaneous",
      "~:description": "x",
      "~:ritual": true,
      "~:attack-roll?": true,
      "~:components": { "~:verbal": true, "~:material": true, "~:material-component": "a match" },
      "~:spell-lists": { "~:wizard": true },
    }),
  },
  monster: {
    type: "monsters",
    item: item("imp", "Imp", {
      "~:size": "~:small",
      "~:type": "~:fiend",
      "~:alignment": "chaotic evil",
      "~:armor-class": 12,
      "~:armor-notes": "natural",
      "~:hit-points": { "~:die": 6, "~:die-count": 3, "~:modifier": 1 },
      "~:speed": "30 ft.",
      "~:str": 10,
      "~:challenge": 1,
      "~:saving-throws": { "~:dex": 2 },
      "~:skills": { "~:stealth": 4 },
      "~:props": { "~:damage-resistance": { "~:fire": true }, "~:language": { "~:common": true } },
      "~:senses": "x",
      "~:description": "x",
      "~:traits": [trait()],
      "~:legendary-actions": { "~:description": "x" },
    }),
  },
  race: { type: "races", item: item("kin", "Kin", origin) },
  subrace: { type: "subraces", item: item("deep-kin", "Deep Kin", { "~:race": "~:elf", ...origin }) },
  background: {
    type: "backgrounds",
    item: item("diver", "Diver", {
      "~:help": "x",
      "~:profs": {
        "~:skill": { "~:athletics": true },
        "~:tool": { "~:navigators-tools": true },
        "~:tool-options": { "~:artisans-tool": 1 },
        "~:language-options": { "~:choose": 1, "~:options": { "~:any": true } },
      },
      "~:equipment": { "~:rope-hempen": 1 },
      "~:equipment-choices": [{ "~:name": "Holy Symbol", "~:options": { "~:amulet": 1 } }],
      "~:treasure": { "~:gp": 10 },
      "~:traits": [trait()],
    }),
  },
  class: {
    type: "classes",
    item: item("sage", "Sage", {
      "~:hit-die": 8,
      "~:help": "x",
      "~:subclass-level": 3,
      "~:subclass-title": "Path",
      "~:subclass-help": "x",
      "~:ability-increase-levels": [4, 8],
      "~:spellcasting": casting,
      ...levels,
    }),
  },
  subclass: {
    type: "subclasses",
    item: item("tide", "Tide", {
      "~:class": "~:cleric",
      "~:description": "x",
      "~:cleric-spells": { "~i1": { "~i0": "~:sleep" } },
      "~:warlock-spells": { "~i1": { "~i0": "~:sleep" } },
      ...levels,
    }),
  },
  feat: {
    type: "feats",
    item: item("lucky", "Lucky Dip", {
      "~:description": TEXT,
      "~:prereqs": set("~:spellcasting", "~:orcpub.dnd.e5.character/str"),
      "~:path-prereqs": { "~:race": { "~:elf": true } },
      "~:ability-increases": set(CON),
      "~:props": { ...props, "~:language-choice": 1, "~:weapon-prof-choice": 2, "~:skill-tool-choice": 1 },
      ...trait({ "~:name": "Lucky Dip" }),
      "~:traits": [trait()],
    }),
  },
  language: { type: "languages", item: item("gull", "Gull", { "~:description": "x" }) },
  invocation: { type: "invocations", item: item("gaze", "Gaze", { "~:description": TEXT }) },
  boon: { type: "boons", item: item("pact-of-the-key", "Pact of the Key", { "~:description": TEXT }) },
  selection: {
    type: "selections",
    item: item("tricks", "Tricks", { "~:options": [{ "~:name": "Flip", "~:description": "x" }, { "~:name": "Roll" }] }),
  },
};

const mod = (key: string, ...args: StoredMap[]): StoredMap => ({ "~:orcpub.modifiers/key": tag(key), "~:orcpub.modifiers/args": args });
const word = (name: string): StoredMap => ({ "~:orcpub.modifiers/keyword-arg": tag(name) });
const int = (n: number): StoredMap => ({ "~:orcpub.modifiers/int-arg": n });

/** A homebrew magic item with the fields of the form. */
export const ODD_MAGIC_ITEM: StoredMap = magicItem("Odd Blade", "weapon", {
  [`${MI}rarity`]: "~:rare",
  [`${MI}description`]: TEXT,
  [`${MI}attunement`]: ["~:wizard"],
  [`${MI}magical-attack-bonus`]: 1,
  [`${MI}magical-damage-bonus`]: 1,
  [`${MI}magical-ac-bonus`]: 1,
  [`${MI}modifiers`]: [
    mod("ability", word("orcpub.dnd.e5.character/str"), int(2)),
    mod("saving-throw-bonus", word("orcpub.dnd.e5.character/con"), int(1)),
    mod("damage-resistance", word("fire")),
    mod("flying-speed-bonus", int(10)),
  ],
  "~:orc-alchemy.items/consumed": true,
  "~:orc-alchemy.items/uses": { "~:amount": 3, "~:unit": "charge", "~:recharge": "dawn", "~:options": [{ "~:name": "Slash", "~:cost": 1 }] },
  ...subtypes("longsword"),
});

/** The odd values: of each kind that a field does not have. */
const ODD: readonly StoredValue[] = [5, "x", null, [null], {}, true];

/** The value with `odd` in the place of each field at the depth: the fields of the value itself at 1, and those of its maps and vectors at 2. */
function withOdd(value: StoredValue, depth: number, odd: StoredValue): StoredValue {
  if (depth === 0) return odd;
  if (Array.isArray(value)) return value.map((child) => withOdd(child, depth - 1, odd));
  if (value === null || typeof value !== "object") return value;
  return Object.fromEntries(Object.entries(value).map(([key, child]) => [key, withOdd(child, depth - 1, odd)]));
}

/** The copies of a pack item with an odd value in each field but its key and its name, or in each field one level deeper. */
export const oddCopies = (item: StoredMap): StoredMap[] =>
  [1, 2, 3].flatMap((depth) =>
    ODD.map((odd) => ({ ...(withOdd(item, depth, odd) as StoredMap), "~:key": item["~:key"], "~:name": item["~:name"], "~:option-pack": "Odd" })),
  );

/** The copies of a magic item, each with an odd value in one field but its name. The store takes only some of them. */
export const oddMagicItems = ({ [`${MI}name`]: name, ...fields }: StoredMap): StoredMap[] =>
  Object.keys(fields).flatMap((field) => ODD.map((odd) => ({ [`${MI}name`]: name, ...fields, [field]: odd })));
