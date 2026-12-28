// PROTOTYPE, throwaway: six sample characters from the test fixtures, each in the middle of a fight, so the marks and the stickers show.

import barbarian from "../../../../fixtures/characters/barbarian-5.strict.json";
import wizard from "../../../../fixtures/characters/wizard-5.strict.json";
import bard from "../../../../fixtures/corpus/srd-bard-11-gnome.strict.json";
import druid from "../../../../fixtures/corpus/srd-druid-5-half-elf.strict.json";
import ranger from "../../../../fixtures/corpus/srd-ranger-11-dragonborn.strict.json";
import rogue from "../../../../fixtures/corpus/srd-rogue-11-dwarf.strict.json";
import cleric from "../../e2e/life-cleric-9.strict.json";
import type { PlayedEntity } from "../../src/engine/character-2014.ts";
import { engine2014, type StoredPlay } from "../../src/engine/engine-2014.ts";
import { convertOldCharacter } from "../../src/engine/import.ts";

type Person = { label: string; name: string; old: Record<string, unknown>; play: Partial<StoredPlay> };
const slots = (regular: Record<number, number>) => ({ slotsSpent: { regular, pact: 0 } });

/** The key is the class, which gives the tape and the icon. */
export const PEOPLE_BY_KEY: Record<string, Person> = {
  wizard: {
    label: "Wizard 5",
    name: "Fimble Nackle",
    old: wizard,
    play: { inspiration: true, conditions: ["charmed"], concentration: "haste", currentHp: 21, tempHp: 5, ...slots({ 1: 2, 2: 1, 3: 1 }) },
  },
  barbarian: { label: "Barbarian 5", name: "Korga Stormhide", old: barbarian, play: { conditions: ["grappled", "deafened"], currentHp: 34 } },
  cleric: {
    label: "Cleric 9",
    name: "Ilsa Brightwater",
    old: cleric,
    play: { inspiration: true, conditions: ["blinded"], concentration: "bless", currentHp: 18, ...slots({ 1: 3, 2: 1, 3: 1 }) },
  },
  rogue: { label: "Rogue 11", name: "Brynja Coalhand", old: rogue, play: { conditions: ["poisoned"], currentHp: 40 } },
  druid: {
    label: "Druid 5",
    name: "Maren Ashgrove",
    old: druid,
    play: { inspiration: true, conditions: ["restrained"], currentHp: 25, ...slots({ 1: 1, 2: 2 }) },
  },
  bard: { label: "Bard 11", name: "Tock Wrenspring", old: bard, play: { conditions: ["frightened"], currentHp: 44, ...slots({ 1: 2, 3: 1 }) } },
  ranger: { label: "Ranger 11", name: "Vezrik Ashscale", old: ranger, play: { conditions: ["prone"], currentHp: 60, ...slots({ 1: 1 }) } },
};

const converted = new Map<string, PlayedEntity>();

/** The entity and the play state of a sample. `play` is what the viewer did on the sheet; without it, the sample starts in its fight. */
export function playedOf(who: string, play?: StoredPlay): PlayedEntity {
  let start = converted.get(who);
  if (!start) {
    const person = PEOPLE_BY_KEY[who];
    const { entity, play: fresh } = convertOldCharacter({ entity: person.old }, { homebrew: undefined });
    start = { entity: engine2014().setValue(entity, "name", person.name), play: { ...fresh, ...person.play } };
    converted.set(who, start);
  }
  return play ? { entity: start.entity, play } : start;
}
