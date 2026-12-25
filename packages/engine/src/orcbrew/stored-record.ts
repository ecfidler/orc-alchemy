// A record of the 2014 engine as an item of a stored pack, as the race,
// background and feat forms edit it: the reverse of the converter for the
// fields that these forms hold.
// Spec: docs/design/2014-engine.md ("Custom Origin and editable built-in
// records").

import type {
  BackgroundRecord2014,
  FeatRecord2014,
  OriginChoiceSpec2014,
  OriginFeatureSpec2014,
  OriginMechanics2014,
  RaceRecord2014,
  StartingEquipmentChoice2014,
} from "../format/srd51-schema.ts";
import { getBuiltIn2014 } from "../rules2014/built-in.ts";
import { type Content2014, findRecord2014, recordsOf2014 } from "../rules2014/content.ts";
import { proseBlocksToText2014 } from "../rules2014/invocation-builder.ts";
import { titleFromKey2014 } from "../rules2014/pool-helpers.ts";
import { isToolGroup, toolChoice } from "./convert/choices.ts";
import { saveAdvantageText } from "./convert/props.ts";
import { AMOUNT_KEY } from "./convert/uses.ts";
import { asSet, type StoredMap, type StoredValue, storedText, tag } from "./stored.ts";

/** The records that a player can copy and edit as a stored item. */
export interface StoredRecordTypes {
  races: RaceRecord2014;
  backgrounds: BackgroundRecord2014;
  feats: FeatRecord2014;
}

const ABILITY = "orcpub.dnd.e5.character/";
const UNIT = "orcpub.dnd.e5.units/";

const isEmpty = (value: StoredValue | undefined) => value === undefined || (typeof value === "object" && value !== null && Object.keys(value).length === 0);

/** A stored map with the fields that have a value. A list and a map with nothing in them are left out. */
const stored = (fields: Record<string, StoredValue | undefined>): StoredMap =>
  Object.fromEntries(Object.entries(fields).flatMap(([key, value]) => (isEmpty(value) ? [] : [[tag(key), value as StoredValue]])));

/** A list of keys as a form stores it: `{:perception true}`. */
const flags = (keys: readonly string[] = []): StoredMap => Object.fromEntries(keys.map((key) => [tag(key), true]));

const text = (value: string | undefined) => (value ? storedText(value) : undefined);

/** An amount with each key, and each text in it, as a keyword. */
function taggedAmount(value: unknown): StoredValue {
  if (Array.isArray(value)) return value.map(taggedAmount);
  if (typeof value === "object" && value !== null) return Object.fromEntries(Object.entries(value).map(([key, item]) => [tag(key), taggedAmount(item)]));
  return typeof value === "string" ? tag(value) : (value as StoredValue);
}

function usesOf(uses: OriginFeatureSpec2014["uses"]): StoredMap {
  if (!uses) return {};
  const { amount, recharge } = uses;
  const scaled =
    typeof amount === "object"
      ? amount
      : amount === "unlimited"
        ? { kind: "table", steps: [{ from: 1, value: "unlimited" }] }
        : { kind: "number", value: amount };
  const isPlain = scaled.kind === "number" && Object.keys(scaled).length === 2;
  return {
    [tag("frequency")]: { [tag("units")]: tag(`${UNIT}${recharge === "dawn" ? "day" : recharge}`), [tag("amount")]: isPlain ? (scaled.value as number) : 1 },
    ...(isPlain ? {} : { [AMOUNT_KEY]: taggedAmount(scaled) }),
  };
}

const SECTION_TYPES: Readonly<Record<string, string>> = { action: "action", "bonus-action": "b-action", reaction: "reaction" };

/** The section and the uses of a feature, as a trait or a feat stores them. */
const featureParts = ({ section = "trait", uses }: OriginFeatureSpec2014): StoredMap => ({
  ...(section in SECTION_TYPES ? { [tag("type")]: tag(SECTION_TYPES[section]) } : {}),
  ...usesOf(uses),
});

const traitsOf = (features: readonly OriginFeatureSpec2014[] = []): StoredMap[] =>
  features.map((feature) => ({ ...stored({ name: text(feature.name), description: text(feature.text), level: feature.level }), ...featureParts(feature) }));

const FLAG_PROPS = [
  ["dualWieldOneHanded", "two-weapon-any-one-handed"],
  ["mediumArmorStealth", "medium-armor-stealth"],
] as const;

/** What the forms store in `:props`. */
function propsOf(record: OriginMechanics2014, content: Content2014): StoredMap {
  const damageTypes = new Set(recordsOf2014(content, "damageTypes").map(({ key }) => key));
  return {
    ...stored({
      "weapon-prof": flags(record.weaponProficiencies),
      "skill-prof": flags(record.skillProficiencies),
      "skill-prof-or-expertise": flags(record.skillProficiencyOrExpertise),
      "tool-prof-or-expertise": flags(record.toolProficiencyOrExpertise),
      "armor-prof": flags(record.armorProficiencies),
      "damage-resistance": flags(record.resistances),
      "damage-immunity": flags(record.immunities?.filter((key) => damageTypes.has(key))),
      "max-hp-bonus": record.hpPerLevel,
      initiative: record.initiativeBonus,
      speed: record.speedBonus,
      "flying-speed": record.speeds?.fly,
      "swimming-speed": record.speeds?.swim,
    }),
    ...flags([
      ...FLAG_PROPS.flatMap(([field, prop]) => (record[field] ? [prop] : [])),
      ...(record.speedsEqualWalking?.includes("fly") ? ["flying-speed-equals-walking-speed"] : []),
      ...(record.mediumArmorMaxDex === 3 ? ["medium-armor-max-dex-3"] : []),
      ...(record.passivePerceptionBonus === 5 ? ["passive-perception-5"] : []),
      ...(record.passiveInvestigationBonus === 5 ? ["passive-investigation-5"] : []),
    ]),
  };
}

/** The choice with the key, as `:profs` stores it: the number to choose, and the options. `all` is the options of a choice from each value. */
function choiceOf(
  choices: readonly OriginChoiceSpec2014[] = [],
  key: string,
  kind: "skills" | "languages" | "weapons",
  all: readonly string[] = ["any"],
): StoredMap | undefined {
  const choice = choices.find(({ selectionKey }) => selectionKey === key);
  const pool = choice?.optionPool;
  if (!choice?.max || pool?.kind !== kind) return undefined;
  return { [tag("choose")]: choice.max, [tag("options")]: flags(pool.from ?? all) };
}

function raceItem(record: RaceRecord2014, content: Content2014): StoredMap {
  const { choices, innateSpells = [], languages = [] } = record;
  // The race form lists each option, and does not know `:any`.
  const all = (type: "languages" | "skills" | "weapons") => recordsOf2014(content, type).map(({ key }) => key);
  const abilities: StoredMap = {};
  for (const { ability, amount } of record.abilityIncreases ?? []) {
    const key = tag(`${ABILITY}${ability}`);
    abilities[key] = Number(abilities[key] ?? 0) + amount;
  }
  return {
    ...stored({
      help: text(record.description ?? proseBlocksToText2014(record.blocks)),
      size: record.size && tag(record.size),
      speed: record.speed,
      darkvision: record.darkvision,
      abilities,
      props: propsOf(record, content),
      profs: stored({
        tool: flags(record.toolProficiencies),
        "language-options": choiceOf(choices, "languages", "languages", all("languages")),
        "skill-options": choiceOf(choices, "skill-proficiency", "skills", all("skills")),
        "weapon-proficiency-options": choiceOf(choices, "weapon-proficiency", "weapons", all("weapons")),
      }),
      spells: innateSpells.map(({ spell, ability, minLevel, castLevel }) =>
        stored({
          level: minLevel ?? 1,
          value: stored({ level: castLevel ?? findRecord2014(content, "spells", spell)?.level ?? 0, ability: tag(`${ABILITY}${ability}`), key: tag(spell) }),
        }),
      ),
    }),
    // A race stores its languages by their names.
    [tag("languages")]: asSet(languages.map((key) => findRecord2014(content, "languages", key)?.name ?? titleFromKey2014(key))),
    [tag("traits")]: traitsOf(record.features),
  };
}

const CHOICE_PREFIX = "Starting Equipment: ";

/** An equipment choice, when the background form can hold it: each option is some of one item. */
function equipmentChoice(choice: StartingEquipmentChoice2014, content: Content2014): StoredMap[] {
  const items =
    choice.pool === "holy-symbols"
      ? recordsOf2014(content, "equipment").flatMap(({ key, record }) => (record.category === "holy-symbol" ? [{ key, count: 1 }] : []))
      : (choice.options ?? []).flatMap((option) => {
          const [item] = option.items ?? [];
          return item?.list === "equipment" && option.items?.length === 1 && !option.choices ? [{ key: item.key, count: item.quantity ?? 1 }] : [];
        });
  const optionCount = (choice.options ?? []).filter((option) => !option.none).length;
  if (items.length === 0 || items.length < optionCount || !choice.name.startsWith(CHOICE_PREFIX)) return [];
  const options = Object.fromEntries(items.map(({ key, count }) => [tag(key), count]));
  return [{ [tag("name")]: storedText(choice.name.slice(CHOICE_PREFIX.length)), [tag("options")]: options }];
}

const TOOL_GROUPS = ["artisans-tool", "musical-instrument", "gaming-set"].filter(isToolGroup);

function backgroundItem(record: BackgroundRecord2014, content: Content2014): StoredMap {
  const { choices = [], feature } = record;
  const itemsOf = (list: string) =>
    Object.fromEntries((record.fixedStartingEquipment ?? []).filter((item) => item.list === list).map(({ key, quantity = 1 }) => [tag(key), quantity]));
  const toolGroups = choices.flatMap(({ selectionKey, max }) =>
    TOOL_GROUPS.filter((key) => max && toolChoice([{ key, name: key, count: max }]).selectionKey === selectionKey).map((key) => [tag(key), max]),
  );
  const features = record.features ?? (feature ? [{ name: feature.name, text: proseBlocksToText2014(feature.text) }] : []);
  return {
    ...stored({
      help: text(record.description ?? proseBlocksToText2014(record.blocks)),
      profs: stored({
        skill: flags(record.skillProficiencies),
        tool: flags(record.toolProficiencies),
        weapon: flags(record.weaponProficiencies),
        armor: flags(record.armorProficiencies),
        "skill-options": choiceOf(choices, "skill-proficiency", "skills"),
        "language-options": choiceOf(choices, "languages", "languages"),
        "tool-options": Object.fromEntries(toolGroups),
      }),
      equipment: itemsOf("equipment"),
      weapons: itemsOf("weapons"),
      armor: itemsOf("armor"),
      treasure: { ...itemsOf("treasure"), ...stored({ ...record.coins }) },
      "equipment-choices": (record.startingEquipmentChoices ?? []).flatMap((choice) => equipmentChoice(choice, content)),
    }),
    [tag("traits")]: traitsOf(features),
  };
}

/** The abilities that a feat increases by 1: one, or a choice of some. `:saves?` adds the saving throw of the ability. */
function abilityIncreasesOf({ abilityIncreases = [], savingThrowProficiencies = [], choices = [] }: FeatRecord2014): StoredValue {
  const pool = choices.find(({ selectionKey }) => selectionKey === "asi")?.optionPool;
  const [only] = abilityIncreases;
  const chosen = pool?.kind === "asi" ? (pool.from ?? []) : only ? [only.ability] : [];
  const hasSave = pool?.kind === "asi" ? pool.savingThrow : only !== undefined && savingThrowProficiencies.includes(only.ability);
  return asSet([...chosen, ...(hasSave ? ["saves?"] : [])].map((key) => tag(key === "saves?" ? key : `${ABILITY}${key}`)));
}

function featItem(record: FeatRecord2014, content: Content2014): StoredMap {
  const { prerequisites: { minAbility = {}, spellcasting, armorProficiency = [], race } = {}, features = [], saveAdvantages = [] } = record;
  // The text, the uses and the section of a feat are those of its own feature.
  const own = features[0]?.name === record.name ? features[0] : undefined;
  const conditions = recordsOf2014(content, "conditions").filter(({ key }) => saveAdvantages.some(({ against }) => against === saveAdvantageText(key)));
  const prereqs = [
    ...Object.entries(minAbility).flatMap(([ability, minimum]) => (minimum === 13 ? [`${ABILITY}${ability}`] : [])),
    ...(spellcasting ? ["spellcasting"] : []),
    ...[armorProficiency].flat(),
  ];
  return {
    ...stored({
      description: text(own?.text ?? record.description ?? proseBlocksToText2014(record.blocks)),
      ...(prereqs.length > 0 ? { prereqs: asSet(prereqs.map(tag)) } : {}),
      "path-prereqs": stored({ race: flags(race) }),
      props: {
        ...propsOf(record, content),
        ...stored({ language: flags(record.languages), "saving-throw-advantage": flags(conditions.map(({ key }) => key)) }),
        ...flags(saveAdvantages.some(({ against }) => against === "traps") ? ["saving-throw-advantage-traps"] : []),
      },
      traits: traitsOf(own ? features.slice(1) : features),
    }),
    ...(own ? featureParts(own) : {}),
    [tag("ability-increases")]: abilityIncreasesOf(record),
  };
}

/**
 * The record as an item of a stored pack, for its form. It has no key and no option source, and the converter gives the
 * same values for it. The fields that a form cannot hold are not in it: a copy takes them from its original (`COPY_OF`).
 * `content` gives the names of the languages and the items of a list.
 */
export function storedRecordOf<T extends keyof StoredRecordTypes>(type: T, record: StoredRecordTypes[T], content: Content2014 = getBuiltIn2014()): StoredMap {
  const items = { races: raceItem, backgrounds: backgroundItem, feats: featItem } as {
    [K in T]: (record: StoredRecordTypes[K], content: Content2014) => StoredMap;
  };
  return { [tag("name")]: storedText(record.name), ...items[type](record, content) };
}
