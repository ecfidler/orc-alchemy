// PROTOTYPE (ORC-640), throwaway: the sample characters, from the test fixtures, built by the real engine.
import druid5 from "../../../../fixtures/corpus/srd-druid-5-half-elf.strict.json";
import druid20 from "../../../../fixtures/corpus/srd-druid-20-halfling.strict.json";
import fighter5 from "../../../../fixtures/corpus/srd-fighter-5-half-orc.strict.json";
import { characterOf, evaluationOf, optionsOf, type PlayedEntity } from "../../src/engine/character-2014.ts";
import { engine2014, type StoredPlay } from "../../src/engine/engine-2014.ts";
import { convertOldCharacter } from "../../src/engine/import.ts";
import { setPrepared } from "../../src/engine/spells.ts";
import { inventoryOf } from "../../src/items/inventory.ts";

export type Who = "druid5" | "druid20" | "fighter5" | "bat";
const NONE = { homebrew: undefined };

const PEOPLE: Record<Who, { name: string; old: unknown; level: number; className: string; prepared: string[]; items?: [string, string][] }> = {
  druid5: {
    name: "Maren Ashgrove",
    old: druid5,
    level: 5,
    className: "Druid",
    prepared: ["entangle", "goodberry", "moonbeam", "call-lightning"],
    items: [
      ["other-magic-items", "pearl-of-power"],
      ["other-magic-items", "eyes-of-charming"],
    ],
  },
  druid20: {
    name: "Pip Underbough",
    old: druid20,
    level: 20,
    className: "Druid",
    prepared: ["moonbeam", "polymorph", "animal-shapes", "shapechange", "true-resurrection"],
    items: [["other-magic-items", "pearl-of-power"]],
  },
  fighter5: { name: "Gorrak", old: fighter5, level: 5, className: "Fighter", prepared: [] },
  bat: { name: "Gorrak", old: fighter5, level: 5, className: "Fighter", prepared: [], items: [["other-magic-items", "cloak-of-the-bat"]] },
};

const built = new Map<Who, PlayedEntity & { play: StoredPlay }>();

/** The character. `play` is what the viewer did on the sheet; without it, the character is rested. */
export function playedOf(who: Who, play: Partial<StoredPlay> | null): PlayedEntity & { play: StoredPlay } {
  let start = built.get(who);
  if (!start) {
    const person = PEOPLE[who];
    const converted = convertOldCharacter({ entity: person.old as Record<string, unknown> }, NONE);
    let entity = engine2014().setValue(converted.entity, "name", person.name);
    for (const key of person.prepared) entity = setPrepared(evaluationOf(entity, NONE), person.className, key, true);
    for (const [list, key] of person.items ?? []) entity = engine2014().select(entity, [list], key, optionsOf(NONE), { quantity: 1, equipped: true });
    start = { entity, play: converted.play };
    built.set(who, start);
  }
  return { entity: start.entity, play: { ...start.play, ...play } };
}

export const personOf = (who: Who) => PEOPLE[who];
export const inventoryFor = (played: PlayedEntity) => inventoryOf(characterOf(played, NONE), NONE);
