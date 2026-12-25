// The fixtures of the Customize tests (ORC-134): the character fighter-20,
// who takes the SRD feat Grappler, and a pack feat with a skill choice.
import type { Entity2014 } from "./engine-2014.ts";
import { strictCharacter } from "./test-characters.ts";

/** fighter-20 ("Ser Aldric") of the fork's fixtures. He takes the SRD feat Grappler at level 6 (FEATS_AT). */
export const fighter20 = (): Entity2014 => strictCharacter("fighter-20").entity;

/** The path of the feat selection of fighter-20 that has Grappler. */
export const FEATS_AT = ["class", "fighter", "levels", "level-6", "asi-or-feat", "feat", "feats"];

export const FEAT_PACK = "Feat Pack";

/** A pack feat with one skill or tool of the character's choice: the selection skill-tool-1. */
export const SKILL_EXPERT = {
  "~:key": "~:skill-expert",
  "~:name": "Skill Expert",
  "~:option-pack": FEAT_PACK,
  "~:description": "You know skills.",
  "~:ability-increases": { "~#set": [] },
  "~:props": { "~:skill-tool-choice": 1 },
};

/** A pack feat with one point for Strength or Charisma, and with the skill or tool of Skill Expert (ORC-605). */
export const STAGE_FIGHTER = {
  ...SKILL_EXPERT,
  "~:key": "~:stage-fighter",
  "~:name": "Stage Fighter",
  "~:description": "You fight for a crowd.",
  "~:ability-increases": { "~#set": ["~:orcpub.dnd.e5.character/str", "~:orcpub.dnd.e5.character/cha"] },
};

/** The path of Skill Expert's skill choice, in the place of Grappler. */
export const SKILL = [...FEATS_AT, "skill-expert", "skill-tool-1"];
