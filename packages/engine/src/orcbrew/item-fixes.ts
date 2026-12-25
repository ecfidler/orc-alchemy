// The fixes of an .orcbrew import for forms that the 2014 engine ignores:
// bare ability keys (drift forms 10 and 12, ORC-40) and a skill choice with
// no number of picks (drift form 11, ORC-39).
// Spec: docs/design/2014-engine.md ("`.orcbrew` pipeline, conflict
// settlement, and static validation"). Port of the ability key and the
// skill choice steps of import_validation.cljs.

import { ABILITY_KEYS } from "../format/schema.ts";
import type { Fixed } from "./clean.ts";
import { type ItemPlace, mapImportItems } from "./content.ts";
import { plainPath, plainValue, prStr, type StoredPath } from "./display.ts";
import {
  asSet,
  collectionItems,
  isStoredMap,
  isStoredSet,
  type StoredMap,
  type StoredValue,
  setItems,
  tag,
  uniqueItems,
  untag,
  valueAt,
  withValueAt,
} from "./stored.ts";
import type { ImportChange } from "./types.ts";

/** The qualified key for each bare ability key. */
const QUALIFIED_ABILITIES = new Map(ABILITY_KEYS.map((name) => [tag(name), tag(`orcpub.dnd.e5.character/${name}`)]));

/** The qualified key for a bare ability key, or undefined for another value. */
const qualifiedAbility = (value: StoredValue | undefined) => (typeof value === "string" ? QUALIFIED_ABILITIES.get(value) : undefined);

/**
 * Where an item holds ability keys that the engine reads as qualified keys.
 * "keys" is a map with ability keys as its keys, "elements" a set or a
 * vector of them, and "value" one of them. A racial spell is not here: the
 * engine qualifies its ability itself.
 */
const ABILITY_PLACES: readonly { place: readonly string[]; kind: "keys" | "elements" | "value"; only?: string }[] = [
  { place: ["~:abilities"], kind: "keys" },
  { place: ["~:ability-increases"], kind: "elements" },
  { place: ["~:prereqs"], kind: "elements", only: "~:orcpub.dnd.e5/feats" },
  { place: ["~:profs", "~:save"], kind: "keys" },
  { place: ["~:spellcasting", "~:ability"], kind: "value" },
];

const itemPath = ({ pack, type, key }: ItemPlace): string[] => (pack === undefined ? [type, key] : [pack, type, key]);

/** One fix of the ability keys at a place of an item: the log, and the place it names. */
class AbilityLog {
  constructor(
    private readonly changes: ImportChange[],
    private readonly item: ItemPlace,
    private readonly place: StoredPath,
  ) {}

  private get where(): string {
    const place = this.place.map((step) => (typeof step === "number" ? step : untag(step).replace(/^.*\//, ""))).join(" ");
    return `${place} of ${prStr(this.item.key)}`;
  }

  private add(from: string, to: string, description: string, more?: object): void {
    const path = plainPath([...itemPath(this.item), ...this.place]);
    this.changes.push({ type: "normalized-ability-key", path, from: untag(from), to: untag(to), description, ...more });
  }

  rewrote(from: string, to: string): void {
    this.add(from, to, `Rewrote ability key ${prStr(from)} as ${prStr(to)} in the ${this.where}`);
  }

  /** The item has the qualified key too, and the engine reads that one: the bare one goes. */
  dropped(from: string, to: string, values?: { dropped: StoredValue; kept: StoredValue }): void {
    const [a, b] = values === undefined ? ["", ""] : [` ${prStr(values.dropped)}`, ` ${prStr(values.kept)}`];
    this.add(from, to, `Dropped ${prStr(from)}${a} from the ${this.where}, which already has ${prStr(to)}${b}`, {
      dropped: true,
      ...(values !== undefined && { "dropped-value": plainValue(values.dropped), "kept-value": plainValue(values.kept) }),
    });
  }
}

function qualifyKeys(map: StoredMap, log: AbilityLog): StoredMap {
  return Object.fromEntries(
    Object.entries(map).flatMap(([key, value]) => {
      const to = qualifiedAbility(key);
      if (to === undefined) return [[key, value]];
      const kept = map[to];
      if (kept !== undefined) {
        log.dropped(key, to, { dropped: value, kept });
        return [];
      }
      log.rewrote(key, to);
      return [[to, value]];
    }),
  );
}

function qualifyElements(items: readonly StoredValue[], log: AbilityLog): StoredValue[] {
  const rewritten = items.map((item) => {
    const to = qualifiedAbility(item);
    if (to === undefined) return item;
    if (items.includes(to)) log.dropped(String(item), to);
    else log.rewrote(String(item), to);
    return to;
  });
  return uniqueItems(rewritten);
}

function qualifyAbilities(value: StoredValue, kind: "keys" | "elements" | "value", log: AbilityLog): StoredValue {
  if (kind === "keys") return isStoredMap(value) ? qualifyKeys(value, log) : value;
  if (kind === "elements") {
    if (Array.isArray(value)) return qualifyElements(value, log);
    if (!isStoredSet(value)) return value;
    // A set has no order, so the log names its keys in the order of their text.
    const sorted = setItems(value)
      .map((item) => ({ item, text: prStr(item) }))
      .sort((a, b) => (a.text < b.text ? -1 : 1));
    return asSet(
      qualifyElements(
        sorted.map(({ item }) => item),
        log,
      ),
    );
  }
  const to = qualifiedAbility(value);
  if (to === undefined) return value;
  log.rewrote(String(value), to);
  return to;
}

/** The level modifiers with a qualified :ability in each :spell one. One without :ability gets nil, as the compiled engine writes it. */
function qualifySpellModifiers(modifiers: StoredValue[], changes: ImportChange[], item: ItemPlace): StoredValue[] {
  return modifiers.map((modifier, i) => {
    if (!isStoredMap(modifier) || modifier["~:type"] !== "~:spell") return modifier;
    const value = modifier["~:value"];
    if (!isStoredMap(value)) return modifier;
    const log = new AbilityLog(changes, item, ["~:level-modifiers", i, "~:value", "~:ability"]);
    return { ...modifier, "~:value": { ...value, "~:ability": qualifyAbilities(value["~:ability"] ?? null, "value", log) } };
  });
}

/**
 * The data with each bare ability key, such as :con, as the qualified key
 * that the engine reads, in the places of ABILITY_PLACES and in the :spell
 * level modifiers. The items of the monsters keep their bare keys.
 */
export function qualifyAbilityKeys(data: StoredMap): Fixed {
  const changes: ImportChange[] = [];
  const fixed = mapImportItems(data, (item, where) => {
    if (where.type === "~:orcpub.dnd.e5/monsters") return item;
    let result = item;
    for (const { place, kind, only } of ABILITY_PLACES) {
      const value = valueAt(item, place);
      if (value === undefined || value === null || (only !== undefined && only !== where.type)) continue;
      result = withValueAt(result, place, qualifyAbilities(value, kind, new AbilityLog(changes, where, place)));
    }
    const modifiers = item["~:level-modifiers"];
    return Array.isArray(modifiers) ? { ...result, "~:level-modifiers": qualifySpellModifiers(modifiers, changes, where) } : result;
  });
  return { data: fixed, changes };
}

/** The skill choices that the engine builds with no limit when they have no :choose, with their names for the log. */
const SKILL_CHOICES: readonly (readonly [field: string, label: string])[] = [
  ["~:skill-options", "skill proficiency choice"],
  ["~:multiclass-skill-options", "multiclass skill proficiency choice"],
];

const hasItems = (value: StoredValue | undefined) => {
  if (isStoredMap(value)) return Object.keys(value).length > 0;
  return (collectionItems(value) ?? []).length > 0;
};

/** The data with :choose 1, the default of the old builder, in each skill choice that has options and no :choose. */
export function defaultSkillChoose(data: StoredMap): Fixed {
  const changes: ImportChange[] = [];
  const fixed = mapImportItems(data, (item, where) => {
    if (where.type === "~:orcpub.dnd.e5/monsters") return item;
    let result = item;
    for (const [field, label] of SKILL_CHOICES) {
      const choice = valueAt(item, ["~:profs", field]);
      if (!isStoredMap(choice) || !hasItems(choice["~:options"]) || (choice["~:choose"] ?? null) !== null) continue;
      result = withValueAt(result, ["~:profs", field, "~:choose"], 1);
      changes.push({
        type: "defaulted-choose",
        path: plainPath([...itemPath(where), "~:profs", field]),
        field: "choose",
        to: 1,
        description: `Set the ${label} of ${prStr(where.key)} to 1, the builder's default`,
      });
    }
    return result;
  });
  return { data: fixed, changes };
}
