// The count of the user's changes in the store of the open character (ORC-607).
import "fake-indexeddb/auto";
import { beforeAll, expect, test } from "vitest";
import { engine, loadEngine } from "../engine/engine.ts";
import { getCharacter } from "../storage/characters.ts";
import { addCharacter, flushAutosave, useCharacter } from "./character.ts";

beforeAll(() => loadEngine());

const changes = () => useCharacter.getState().changes;

test("each change of the user counts, and a save and a change of the view do not; a change of the view saves too", async () => {
  const id = await addCharacter(engine().emptyCharacter(), "2014", null);
  useCharacter.getState().load(id, engine().emptyCharacter());
  const { sheetChange, update, viewChange } = useCharacter.getState();
  const start = changes();

  viewChange((entity) => engine().setValue(entity, "character-name", "Pike"));
  await flushAutosave();
  expect((await getCharacter(id))?.name).toBe("Pike");
  expect(changes()).toBe(start);

  sheetChange((entity) => engine().setValue(entity, "character-name", "Mara"));
  update((entity) => engine().setValue(entity, "player-name", "Sam"));
  await flushAutosave();
  expect(changes()).toBe(start + 2);

  useCharacter.getState().load(id, engine().emptyCharacter());
  expect(changes()).toBe(start + 3);
});
