// The spells, languages, Eldritch Invocations and Pact Boons of a stored
// 2014 pack as engine records.
// Spec: docs/design/2014-engine.md ("`.orcbrew` pipeline, conflict
// settlement, and static validation").

import type { Records2014, SpellRecord2014, SpellSchool2014 } from "../../format/srd51-schema.ts";
import { SPELL_SCHOOLS_2014 } from "../../format/srd51-schema.ts";
import { isStoredMap } from "../stored.ts";
import type { ConvertContext } from "./context.ts";
import { asKey, asText, given, intFrom, type PackItem, readAt, report } from "./item.ts";

const asSchool = (value: Parameters<typeof asKey>[0]): SpellSchool2014 | undefined => {
  const school = asKey(value)?.toLowerCase();
  return SPELL_SCHOOLS_2014.find((known) => known === school);
};

/** A spell, or undefined with no valid level. A spell with no valid school gets Evocation, because the engine needs one. */
export function convertSpell(item: PackItem, { spells }: ConvertContext): SpellRecord2014 | undefined {
  const { data } = item;
  const level = readAt(item, ["~:level"], "a spell level", intFrom(0, 9));
  if (level === undefined) {
    if (data["~:level"] == null) report(item, ["~:level"], "has no level, and the engine leaves it out");
    return undefined;
  }
  const school = asSchool(data["~:school"]);
  if (school === undefined) report(item, ["~:school"], "has no school of magic that the engine knows, and the engine uses Evocation");
  const components = isStoredMap(data["~:components"]) ? data["~:components"] : {};
  const material = asText(components["~:material-component"]);
  const duration = asText(data["~:duration"]) ?? "";
  return {
    key: item.key,
    name: item.name,
    level,
    school: school ?? "evocation",
    castingTime: asText(data["~:casting-time"]) ?? "",
    range: asText(data["~:range"]) ?? "",
    components: {
      verbal: Boolean(components["~:verbal"]),
      somatic: Boolean(components["~:somatic"]),
      material: Boolean(components["~:material"]),
      ...(components["~:material"] ? given("materialComponent", material) : {}),
    },
    duration,
    concentration: /\bconcentration\b/i.test(duration),
    ritual: Boolean(data["~:ritual"]),
    description: asText(data["~:description"]) ?? "",
    classes: [...(spells.get(item.key)?.classes ?? [])],
    ...(data["~:attack-roll?"] ? { attack: { kind: "attack" } } : {}),
  };
}

/** A language. A pack does not say if a language is exotic, so each choice offers it. */
export const convertLanguage = (item: PackItem): Records2014["languages"] => ({ key: item.key, name: item.name, exotic: false });

/** An invocation or a boon: a name and a text. */
export const convertWarlockOption = (item: PackItem): Records2014["invocations"] & Records2014["boons"] => ({
  key: item.key,
  name: item.name,
  ...given("description", asText(item.data["~:description"])),
});
