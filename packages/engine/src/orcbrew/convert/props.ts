// The "~:props" of a stored 2014 pack item: the bounded list of effects that
// the forms of the old app offer.
// Spec: docs/design/2014-engine.md ("`.orcbrew` pipeline, conflict
// settlement, and static validation"). Port of make-feat-modifiers and
// make-feat-selections of options.cljc.

import type { OriginChoiceSpec2014, OriginMechanics2014 } from "../../format/srd51-schema.ts";
import { NATURAL_ARMOR_LIZARDFOLK, NATURAL_ARMOR_TORTLE } from "../../rules2014/constants.ts";
import { isNothing, type StoredValue } from "../stored.ts";
import { featWeaponChoice, languageChoice, magicInitiateChoice, ritualCasterChoice, skillOrToolChoice, spellSniperChoice } from "./choices.ts";
import { asInt, asKey, asSkill, intFrom, keysAt, mapAt, type PackItem, readValue, report } from "./item.ts";

const PROPS = "~:props";

/** The props whose rule the engine does not apply: the text of the item gives it (docs/design/inventory.md, "The engine release"). */
const TEXT_ONLY = new Set(["~:two-weapon-ac-1", "~:improvised-weapons-prof"]);

const CONDITIONS = new Set(
  "blinded charmed deafened frightened grappled incapacitated invisible paralyzed petrified poisoned prone restrained stunned unconscious".split(" "),
);

/** What a saving throw advantage is against, as the SRD records say it. */
export const saveAdvantageText = (key: string): string => (CONDITIONS.has(key) ? `being ${key}` : key.replaceAll("-", " "));

type Prop = (item: PackItem, prop: string, value: StoredValue) => OriginMechanics2014;

const int =
  (min: number, make: (value: number) => OriginMechanics2014): Prop =>
  (item, prop, value) => {
    const read = readValue(item, [PROPS, prop], value, "a whole number that it can have", intFrom(min));
    return read === undefined ? {} : make(read);
  };

const flag =
  (mechanics: OriginMechanics2014): Prop =>
  () =>
    mechanics;

const keys =
  <T>(what: string, read: (key: StoredValue) => T | undefined, make: (keys: T[]) => OriginMechanics2014): Prop =>
  (item, prop) => {
    const on = keysAt(item, [PROPS, prop], "on", what, read);
    return on.length === 0 ? {} : make(on);
  };

const ANY = Number.MIN_SAFE_INTEGER;

const MECHANICS: Readonly<Record<string, Prop>> = {
  "~:initiative": int(ANY, (initiativeBonus) => ({ initiativeBonus })),
  "~:max-hp-bonus": int(1, (hpPerLevel) => ({ hpPerLevel })),
  "~:passive-investigation-5": flag({ passiveInvestigationBonus: 5 }),
  "~:passive-perception-5": flag({ passivePerceptionBonus: 5 }),
  "~:two-weapon-any-one-handed": flag({ dualWieldOneHanded: true }),
  "~:medium-armor-max-dex-3": flag({ mediumArmorMaxDex: 3 }),
  "~:medium-armor-stealth": flag({ mediumArmorStealth: true }),
  "~:speed": int(ANY, (speedBonus) => ({ speedBonus })),
  "~:flying-speed": int(0, (fly) => ({ speeds: { fly } })),
  "~:flying-speed-equals-walking-speed": flag({ speedsEqualWalking: ["fly"] }),
  "~:swimming-speed": int(0, (swim) => ({ speeds: { swim } })),
  "~:saving-throw-advantage-traps": flag({ saveAdvantages: [{ against: "traps" }] }),
  "~:saving-throw-advantage": keys("a key", asKey, (on) => ({ saveAdvantages: on.map((key) => ({ against: saveAdvantageText(key) })) })),
  "~:lizardfolk-ac": flag({ armorClassFormulas: [{ ...NATURAL_ARMOR_LIZARDFOLK, abilities: [...NATURAL_ARMOR_LIZARDFOLK.abilities] }] }),
  "~:tortle-ac": flag({ armorClassFormulas: [{ ...NATURAL_ARMOR_TORTLE, abilities: [] }] }),
  "~:language": keys("a language key", asKey, (languages) => ({ languages })),
  "~:skill-prof": keys("a skill", asSkill, (skillProficiencies) => ({ skillProficiencies })),
  "~:skill-prof-or-expertise": keys("a skill", asSkill, (skillProficiencyOrExpertise) => ({ skillProficiencyOrExpertise })),
  "~:tool-prof-or-expertise": keys("a tool key", asKey, (toolProficiencyOrExpertise) => ({ toolProficiencyOrExpertise })),
  "~:armor-prof": keys("an armor key", asKey, (armorProficiencies) => ({ armorProficiencies })),
  "~:weapon-prof": keys("a weapon key", asKey, (weaponProficiencies) => ({ weaponProficiencies })),
  "~:damage-resistance": keys("a damage type", asKey, (resistances) => ({ resistances })),
  "~:damage-immunity": keys("a damage type", asKey, (immunities) => ({ immunities })),
};

/** The props that give a choice. The old engine reads them only on a feat. */
const CHOICES: Readonly<Record<string, (count: number) => OriginChoiceSpec2014[]>> = {
  "~:weapon-prof-choice": (count) => [featWeaponChoice(count)],
  "~:language-choice": (count) => [languageChoice(count)],
  "~:skill-tool-choice": (count) => Array.from({ length: count }, (_, i) => skillOrToolChoice(i + 1)),
  "~:ritual-casting": () => [ritualCasterChoice()],
  "~:magic-novice": () => [magicInitiateChoice()],
  "~:attack-spell": () => [spellSniperChoice()],
};
const COUNTED = new Set(["~:weapon-prof-choice", "~:language-choice", "~:skill-tool-choice"]);

/** The mechanics of two sources in one: their lists together, and the speeds by their kind. */
export function mergeMechanics(...sources: readonly OriginMechanics2014[]): OriginMechanics2014 {
  const merged: Record<string, unknown> = {};
  for (const source of sources) {
    for (const [field, value] of Object.entries(source)) {
      const own = merged[field];
      if (value === undefined) continue;
      if (Array.isArray(value)) merged[field] = [...((own as unknown[] | undefined) ?? []), ...value];
      else merged[field] = field === "speeds" ? { ...(own as object | undefined), ...value } : value;
    }
  }
  return merged;
}

/** The props of an item that are on. */
const propsOn = (item: PackItem) => Object.entries(mapAt(item, [PROPS])).filter(([, value]) => !isNothing(value));

/** The fixed effects of the props of an item. A prop that the engine does not know gives an issue. */
export function propMechanics(item: PackItem): OriginMechanics2014 {
  const isFeat = item.type === "orcpub.dnd.e5/feats";
  const effects = propsOn(item).map(([prop, value]): OriginMechanics2014 => {
    if (Object.hasOwn(MECHANICS, prop)) return MECHANICS[prop](item, prop, value);
    if (!TEXT_ONLY.has(prop) && !(isFeat && Object.hasOwn(CHOICES, prop))) {
      report(item, [PROPS, prop], "has an effect that the engine does not know, and the engine leaves it out");
    }
    return {};
  });
  return mergeMechanics(...effects);
}

/** The choices of the props of a feat. */
export function propChoices(item: PackItem): OriginChoiceSpec2014[] {
  return propsOn(item).flatMap(([prop, value]) => {
    if (!Object.hasOwn(CHOICES, prop)) return [];
    // An imported text field can hold a number that is out of range: 40 is more than each list has.
    const count = COUNTED.has(prop) ? readValue(item, [PROPS, prop], value, "a number from 1 to 40", intFrom(1, 40)) : (asInt(value) ?? 1);
    return count === undefined ? [] : CHOICES[prop](count);
  });
}
