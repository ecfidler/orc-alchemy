// The monsters of a stored 2014 pack as engine records.
// Spec: docs/design/2014-engine.md ("`.orcbrew` pipeline, conflict
// settlement, and static validation"). Port of process-plugin-monster of
// spell_subs.cljs.

import { ABILITY_KEYS, Size } from "../../format/schema.ts";
import type { MonsterAbsent2014 } from "../../format/srd51-monster-schema.ts";
import type { MonsterEntry2014, MonsterRecord2014 } from "../../format/srd51-schema.ts";
import { collectionItems, type StoredValue } from "../stored.ts";
import { asAbility, asInt, asKey, asSkill, asText, given, intFrom, keysAt, mapAt, mapsAt, type PackItem, readAt, readValue, report } from "./item.ts";

/** The text of the keys of a prop that are on, or the text of the field: "fire, cold". */
function listText(item: PackItem, prop: string, field: string): string | undefined {
  const names = keysAt(item, ["~:props", prop], "on", "a key", asKey).map((key) => key.replaceAll("-", " "));
  return names.length > 0 ? names.join(", ") : asText(item.data[field]);
}

/** The bonuses at a path, such as `{:wis 5}`. */
function bonuses<K extends string>(item: PackItem, path: string[], what: string, read: (key: StoredValue) => K | undefined): Record<K, number> | undefined {
  const entries = Object.entries(mapAt(item, path)).flatMap(([key, value]) => {
    if (value === null) return [];
    const name = readValue(item, [...path, key], key, what, read);
    const bonus = name && readValue(item, [...path, key], value, "a whole number", asInt);
    return name && bonus !== undefined ? [[name, bonus]] : [];
  });
  return entries.length > 0 ? Object.fromEntries(entries) : undefined;
}

type Entries = Record<"traits" | "actions" | "reactions" | "legendary", MonsterEntry2014[]>;

const ENTRY_LISTS: Readonly<Record<string, keyof Entries>> = { action: "actions", reaction: "reactions", "legendary-action": "legendary" };

function entriesOf(item: PackItem): Entries {
  const entries: Entries = { traits: [], actions: [], reactions: [], legendary: [] };
  for (const { value: trait } of mapsAt(item, ["~:traits"])) {
    const list = ENTRY_LISTS[asKey(trait["~:type"]) ?? ""] ?? "traits";
    entries[list].push({
      name: asText(trait["~:name"]) ?? "[Missing Trait Name]",
      description: asText(trait["~:description"]) ?? "",
      ...given("notes", asText(trait["~:notes"])),
    });
  }
  return entries;
}

/** The hit points. Without a mean, they are the average of the dice; without the dice too, they are absent. */
function hitPointsOf(item: PackItem, absent: MonsterAbsent2014[]): MonsterRecord2014["hitPoints"] {
  const at = (field: string) => ["~:hit-points", field];
  const storedCount = readAt(item, at("~:die-count"), "a number of dice", intFrom(1));
  const storedDie = readAt(item, at("~:die"), "a die", intFrom(1));
  const modifier = readAt(item, at("~:modifier"), "a whole number", asInt);
  const storedMean = readAt(item, at("~:mean"), "a whole number", intFrom(1));
  if (storedCount === undefined || storedDie === undefined) absent.push(storedMean === undefined ? "hitPoints" : "hitDice");
  const dieCount = storedCount ?? 1;
  const die = storedDie ?? 8;
  const mean = storedMean ?? Math.max(1, Math.floor((dieCount * (die + 1)) / 2) + (modifier ?? 0));
  return { mean, dieCount, die, ...given("modifier", modifier) };
}

const subtypesOf = (value: StoredValue | undefined): string[] =>
  (collectionItems(value) ?? []).flatMap((one) => asKey(one)?.replaceAll("-", " ") ?? asText(one) ?? []);

const challengeOf = (value: StoredValue) => (typeof value === "number" && value >= 0 ? value : undefined);

/** A monster. The numbers that a stat block needs and that the pack does not have get a default: 10 for a score or the AC, 0 for the challenge. `absent` names them. */
export function convertMonster(item: PackItem): MonsterRecord2014 {
  const { data } = item;
  const { traits, actions, reactions, legendary } = entriesOf(item);
  const legendaryText = asText(mapAt(item, ["~:legendary-actions"])["~:description"]);
  const absent: MonsterAbsent2014[] = [];
  const orDefault = <T>(name: MonsterAbsent2014, value: T | undefined, other: T): T => {
    if (value === undefined) absent.push(name);
    return value ?? other;
  };
  if (data["~:challenge"] == null) report(item, ["~:challenge"], "has no challenge rating, and the engine uses 0");
  return {
    key: item.key,
    name: item.name,
    size: orDefault(
      "size",
      readAt(item, ["~:size"], "a size", (value) => Size.safeParse(asKey(value)?.toLowerCase()).data),
      "medium",
    ),
    type: orDefault("type", readAt(item, ["~:type"], "a creature type", asKey), "humanoid"),
    ...given("subtypes", subtypesOf(data["~:subtypes"])),
    alignment: asText(data["~:alignment"]) ?? "",
    armorClass: orDefault("armorClass", readAt(item, ["~:armor-class"], "an Armor Class", intFrom(0)), 10),
    ...given("armorNotes", asText(data["~:armor-notes"])),
    hitPoints: hitPointsOf(item, absent),
    speed: asText(data["~:speed"]) ?? "",
    abilities: Object.fromEntries(
      ABILITY_KEYS.map((key) => [key, orDefault(key, readAt(item, [`~:${key}`], "an ability score", intFrom(1, 30)), 10)]),
    ) as MonsterRecord2014["abilities"],
    ...given("savingThrows", bonuses(item, ["~:saving-throws"], "an ability", asAbility)),
    ...given("skills", bonuses(item, ["~:skills"], "a skill", asSkill)),
    ...given("damageVulnerabilities", listText(item, "~:damage-vulnerability", "~:damage-vulnerabilities")),
    ...given("damageResistances", listText(item, "~:damage-resistance", "~:damage-resistances")),
    ...given("damageImmunities", listText(item, "~:damage-immunity", "~:damage-immunities")),
    ...given("conditionImmunities", listText(item, "~:condition-immunity", "~:condition-immunities")),
    ...given("senses", asText(data["~:senses"])),
    ...given("languages", listText(item, "~:language", "~:languages")),
    challenge: orDefault("challenge", readAt(item, ["~:challenge"], "a challenge rating", challengeOf), 0),
    ...given("description", asText(data["~:description"])),
    ...given("traits", traits),
    ...given("actions", actions),
    ...given("reactions", reactions),
    ...(legendary.length > 0 ? { legendaryActions: { description: legendaryText ?? "", actions: legendary } } : {}),
    // The last one: the fields before it fill the list.
    ...given("absent", absent),
  };
}
