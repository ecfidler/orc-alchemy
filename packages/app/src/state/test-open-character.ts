// Test helpers for the open character (character.ts): how a page opens a stored character, and the reset after each test.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { vi } from "vitest";
import { type Entity2014, engine2014 } from "../engine/engine-2014.ts";
import { flushAutosave, readCharacter, useCharacter } from "./character.ts";
import { useHomebrew } from "./homebrew.ts";

const fixturesDir = join(import.meta.dirname, "../../../../fixtures");

export const loadPack = (name: string) => useHomebrew.getState().load(`${name}.orcbrew`, readFileSync(join(fixturesDir, "orcbrew", `${name}.orcbrew`), "utf8"));
export const removePack = (name: string) => useHomebrew.getState().remove(name);

/** A character with no choices. */
export const empty = () => ({ entity: engine2014().emptyCharacter() });
export const named = (entity: Entity2014, name: string) => engine2014().setValue(entity, "name", name);

/** Opens a stored character as the sheet page does. */
export async function openCharacter(id: string) {
  const found = await readCharacter(id);
  if (found) useCharacter.getState().load(id, found.character, found.dirty);
  return found !== null;
}

/** For afterEach: saves and closes the open character, and removes each pack. */
export async function closeCharacter() {
  await flushAutosave();
  vi.useRealTimers();
  useCharacter.setState({ id: null, entity: null, play: null, custom: undefined, dirty: false, unsaved: false });
  for (const { id } of useHomebrew.getState().packs) await useHomebrew.getState().remove(id);
  useHomebrew.setState({ lastImport: null });
}
