// The features of the 2014 sheet, from the character of the new engine (character-2014.ts): their identity, their uses,
// the entries that the sheet leaves out, and the special attacks (docs/design/features-and-traits.md).
import type { Character2014 } from "./character-2014.ts";
import { type Built2014, engine2014, type Feature2014 } from "./engine-2014.ts";
import type { FeatureSource, SheetFeatureGroup, SheetFeatureType } from "./feature-identity.ts";
import type { Sheet, SheetFeature } from "./sheet.ts";
import { type FeatureSection, recharge, type SheetUses, TYPE_OF_SECTION } from "./sheet-features.ts";
import { classRecordsOf } from "./sheet-records.ts";
import { bonusStr, byName, featureText, keyToName, nameOf, sentence } from "./sheet-text.ts";

/** The section of the sheet for each section of the engine. */
const SECTIONS: Record<Feature2014["section"], FeatureSection> = {
  action: "actions",
  "bonus-action": "bonusActions",
  reaction: "reactions",
  trait: "traits",
};

/** The section of the sheet that has the feature. */
export const sectionOf = (feature: Feature2014): FeatureSection => SECTIONS[feature.section];

/** The type of the feature that a resource replaces, or none. */
export const featureTypeOf = (feature: Feature2014 | undefined): SheetFeatureType => (feature ? TYPE_OF_SECTION[sectionOf(feature)] : "none");

/** The last part of an id: the key of the feature in its record. */
const keyOf = (id: string) => id.slice(id.lastIndexOf("/") + 1);
/** The class key of the id of a class or a subclass feature: `class/<class key>/…`, `subclass/<class key>/<subclass key>/…`. */
export const classKeyOf = (id: string) => (/^(?:sub)?class\//.test(id) ? id.split("/")[1] : undefined);

/** The Feature source that an id of the engine gives. A feature of a magic item has the key of its item as the source. */
function sourceOf({ id, source }: Pick<Feature2014, "id" | "source">, { inventory }: Pick<Built2014, "inventory">): FeatureSource {
  const [kind = "", owner = "", part = ""] = id.split("/");
  switch (kind) {
    case "class":
      return { kind, key: owner };
    case "subclass":
      return { kind: "class", key: owner, subclass: part };
    case "feat":
      return { kind, key: owner };
    case "race":
    case "subrace":
      return { kind: "race" };
    case "background":
      return { kind };
    default: {
      const item = inventory.find(({ key }) => key === source);
      return item ? { kind: "item", key: item.identity ?? `${item.list}/${item.key}` } : { kind: "other" };
    }
  }
}

/** The unit that the rests and the tags of the sheet read, for a recharge of the engine: "dawn" is the stored unit `day`. */
const unitsOf = (rechargeOf: string) => (rechargeOf === "none" ? null : rechargeOf === "dawn" ? "day" : rechargeOf);

/** The uses of a feature or a spell of the engine, with its spent uses. */
export function featureUsesOf(uses: NonNullable<Feature2014["uses"]>, name: string, spent: number): SheetUses {
  const { amount } = uses;
  const units = unitsOf(uses.recharge);
  if (amount === "unlimited") return { amount, recharge: recharge(units ?? undefined, 1), units, name, spent: 0 };
  return { amount, recharge: recharge(units ?? undefined, amount), units, name, spent: Math.min(amount, spent) };
}

/** What the rest of a character decides of a feature: its level, its group, its uses and its spent uses. */
interface FeaturePlace {
  level: number | null;
  group?: SheetFeatureGroup;
  uses?: Feature2014["uses"];
  spent?: number;
}

/** A feature of the engine as an entry of the sheet. Its text is Markdown, or the plain text of a pack. */
export function toSheetFeature(feature: Feature2014, built: Pick<Built2014, "inventory">, { level, group, uses, spent = 0 }: FeaturePlace): SheetFeature {
  const { id, facts } = feature;
  const name = nameOf(feature);
  return {
    id,
    source: sourceOf(feature, built),
    level,
    type: featureTypeOf(feature),
    ...(group && { group }),
    name,
    text: featureText(feature.text),
    ...(facts && { facts }),
    ...(uses && { uses: featureUsesOf(uses, name, spent) }),
  };
}

/** A choice of a class or its subclass: the name of its pick group, and the keys of its options. */
interface ClassChoice {
  /** The start of the ids of the class or the subclass: `class/<class key>`. */
  owner: string;
  key: string;
  name: string;
  /** The class level that gives the choice. */
  level: number;
  options: ReadonlySet<string>;
}

type ChoiceSpec = NonNullable<NonNullable<ReturnType<typeof classRecordsOf>["record"]>["choices"]>[number];

/** The choices of the classes of the character, also the ones that an option of a choice gives. */
function classChoices(character: Character2014): ClassChoice[] {
  const read = (owner: string, specs: readonly ChoiceSpec[] = []): ClassChoice[] =>
    specs.flatMap(({ selectionKey, pickGroup, name, level, options = [] }) => [
      { owner, key: pickGroup ?? selectionKey, name, level, options: new Set(options.map(({ key }) => key)) },
      ...options.flatMap(({ choices }) => read(owner, choices)),
    ]);
  return character.built.classes.flatMap((classKey) => {
    const { record, subclass } = classRecordsOf(character, classKey);
    return [...read(`class/${classKey}`, record?.choices), ...read(`subclass/${classKey}/${subclass?.key}`, subclass?.choices)];
  });
}

/**
 * The features that only announce a choice or a rule that the sheet shows in another place, by their key: the ability
 * scores, a second pick of a group, and the skills and the tools with expertise. The rest comes from the content: the
 * choice of the subclass (its title in the class record) and the heading of a pick group.
 */
const ANNOUNCEMENTS: ReadonlySet<string> = new Set(["ability-score-improvement", "additional-fighting-style", "expertise", "expertise-thieves-tools"]);
/** The features with the rules of the spells of a class. They stay for a class that has no entry in the box Spellcasting. */
const SPELL_RULES: ReadonlySet<string> = new Set(["spellcasting", "pact-magic"]);

/** What decides if the sheet shows a feature, and in which pick group. */
interface FeatureRules {
  groupOf(feature: Feature2014): SheetFeatureGroup | undefined;
  levelOf(feature: Feature2014): number | null;
  isShown(feature: Feature2014): boolean;
}

function featureRules(character: Character2014): FeatureRules {
  const { built } = character;
  const choices = classChoices(character);
  const ids = new Set(built.features.map(({ id }) => id));
  const records = new Map(built.classes.map((key) => [key, classRecordsOf(character, key)]));
  const ownKeys = new Map(
    [...records].map(([key, { record, subclass }]) => [key, new Set([...(record?.features ?? []), ...(subclass?.features ?? [])].map((f) => f.key))]),
  );
  const casters = new Set(built.spellcasting.map(({ classKey }) => classKey));
  const replaced = new Set(built.resources.flatMap(({ replaces }) => replaces));

  /** The choice whose option gives the feature, for a feature that is not one of the class itself. */
  const choiceOf = (classKey: string, { id, pickGroup, level }: Feature2014) => {
    const key = keyOf(id);
    // A choice of more than one level, such as Metamagic, has the options of all its levels together.
    const ofOwner = choices.filter(({ owner }) => id.startsWith(`${owner}/`)).sort((a, b) => a.level - b.level);
    if (pickGroup !== undefined) return ofOwner.find((c) => c.key === pickGroup) ?? { key: pickGroup, name: keyToName(pickGroup), level: level ?? null };
    return ownKeys.get(classKey)?.has(key) ? undefined : ofOwner.find((c) => c.options.has(key));
  };
  /** True when the class has a feature with the key of the choice: the text above its options. */
  const hasHeading = ({ id }: Feature2014, key: string) => !ANNOUNCEMENTS.has(key) && ids.has(`${id.slice(0, id.lastIndexOf("/"))}/${key}`);

  const groupOf = (feature: Feature2014): SheetFeatureGroup | undefined => {
    const classKey = classKeyOf(feature.id);
    if (classKey === undefined) return undefined;
    const choice = choiceOf(classKey, feature);
    if (choice === undefined || (feature.pickGroup === undefined && !hasHeading(feature, choice.key))) return undefined;
    // The pick group of features-and-traits.md, "Groups", with the name of the selection as its heading.
    return { kind: "pick", id: `pick/${classKey}/${choice.key}`, key: choice.key, name: choice.name };
  };
  const headings = new Set(
    built.features.flatMap((feature) => {
      const group = groupOf(feature);
      return group ? [`${classKeyOf(feature.id)}/${group.key}`] : [];
    }),
  );
  const isAnnouncement = (classKey: string, feature: Feature2014) => {
    const key = keyOf(feature.id);
    if (ANNOUNCEMENTS.has(key) || feature.name === records.get(classKey)?.record?.subclassTitle) return true;
    if (SPELL_RULES.has(key)) return casters.has(classKey);
    if (headings.has(`${classKey}/${key}`)) return true;
    // An option with no group and no heading above it is only the name of the choice: "One Skill/Thieves' Tools".
    return feature.pickGroup === undefined && groupOf(feature) === undefined && choiceOf(classKey, feature) !== undefined;
  };
  const levelOf = (feature: Feature2014) => {
    const classKey = classKeyOf(feature.id);
    return classKey === undefined ? null : (choiceOf(classKey, feature)?.level ?? feature.level ?? null);
  };
  return {
    groupOf,
    levelOf,
    isShown: (feature) => {
      const classKey = classKeyOf(feature.id);
      if (classKey === undefined || feature.uses || feature.cost || feature.resourceId !== undefined || replaced.has(feature.id)) return true;
      return !isAnnouncement(classKey, feature);
    },
  };
}

/**
 * The features of the four sections, each list by name. The use of an invocation that casts a spell is a use of the spell in the engine; the sheet
 * shows it on the invocation too. The features that a resource replaces stay in the lists (resources/sheet-resources.ts).
 */
export function toFeatureSections(character: Character2014): Sheet["features"] {
  const { built, play } = character;
  const { groupOf, isShown, levelOf } = featureRules(character);
  const invocationUses = engine2014().invocationUses2014(built);
  const toFeature = (feature: Feature2014): SheetFeature => {
    const { id, uses = invocationUses.get(id) } = feature;
    return toSheetFeature(feature, built, { level: levelOf(feature), group: groupOf(feature), uses, spent: play.spent[id] });
  };
  const shown = built.features.filter(isShown);
  const list = (section: FeatureSection) => byName(shown.filter((feature) => sectionOf(feature) === section).map(toFeature));
  return { actions: list("actions"), bonusActions: list("bonusActions"), reactions: list("reactions"), traits: list("traits") };
}

type SpecialAttack = Built2014["specialAttacks"][number];

/** The shape of a special attack: "Melee", "15 ft. cone", "5 x 30 ft. line". */
function shapeOf(attack: SpecialAttack): string {
  if (attack.kind !== "area") return attack.kind;
  const { shape, size, width } = attack.area;
  return shape === "line" && width !== undefined ? `${width} x ${size} ft. line` : `${size} ft. ${shape}`;
}

/** The special attacks: "Melee, +5 to hit, 1d12+3 slashing damage, DC13 dex save." A special attack has the type "none". */
export function toSpecialAttacks({ built }: Character2014): SheetFeature[] {
  const toAttack = (attack: SpecialAttack): SheetFeature => {
    // The attack of a feature, such as Breath Weapon, has the source of the feature.
    const feature = built.features.find(({ id }) => keyOf(id) === attack.key);
    const toHit = attack.kind !== "area" && attack.attackBonus !== undefined ? `${bonusStr(attack.attackBonus)} to hit` : null;
    const damage = attack.damage === undefined ? null : [attack.damage.replace(/-/g, "−"), attack.damageType, "damage"].filter(Boolean).join(" ");
    const save = attack.save === undefined ? null : `DC${attack.saveDc} ${attack.save} save`;
    return {
      id: engine2014().specialAttackId(attack.source, attack.key),
      source: feature ? sourceOf(feature, built) : { kind: "other" },
      level: null,
      type: "none",
      name: attack.name,
      text: sentence([attack.kind === "area" ? attack.damageType : attack.text, shapeOf(attack), toHit, damage, save].filter(Boolean).join(", ")),
    };
  };
  return byName(built.specialAttacks.map(toAttack));
}
