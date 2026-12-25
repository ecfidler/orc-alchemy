// The engine of a character comes from the `rules` tag on its envelope
// (ORC-238, docs/design/2024-engine.md, "The seam to the app"). A missing tag
// is "2014". The rules and the content of each edition load in their own chunks,
// so a 2014 character loads no 2024 content. The import of a file still refuses a tag that is not "2014"
// (import.ts), because users cannot make 2024 characters yet.

import type { Entity2024 } from "@orc-alchemy/engine";
import type { PlayedEntity } from "./character-2014.ts";
import { type Content, loadEngine2014 } from "./engine-2014.ts";
import { type Sheet, sheetOf } from "./sheet.ts";

export type Edition = "2014" | "2024";

/** The envelope of a stored character, with its `rules` tag. */
export interface RulesTag {
  rules?: string;
}

/** The edition of a character from the `rules` tag of its envelope. Throws for a tag that the app does not know. */
export function editionOf(envelope: RulesTag): Edition {
  const rules = envelope.rules ?? "2014";
  if (rules !== "2014" && rules !== "2024") throw new Error(`Unknown rules edition: ${rules}`);
  return rules;
}

/**
 * Loads the engine of the character's edition and builds its Sheet. `content`
 * is the 2014 homebrew; homebrew for 2024 characters arrives with ORC-235.
 */
export async function loadSheet(envelope: RulesTag, character: PlayedEntity | { entity: Entity2024 }, content?: Content): Promise<Sheet> {
  if (editionOf(envelope) === "2014") {
    await loadEngine2014();
    return sheetOf(character as PlayedEntity, content);
  }
  const [{ evaluate, loadMonsters, needsMonsters }, { toSheet2024 }] = await Promise.all([import("@orc-alchemy/engine"), import("./sheet-2024.ts")]);
  const entity2024 = character.entity as Entity2024;
  if (needsMonsters(entity2024)) await loadMonsters();
  return toSheet2024(evaluate(entity2024, { rules: "2024" }).built);
}
