// The count of the user's changes in the store of the open character (ORC-607).
import "fake-indexeddb/auto";
import { beforeAll, expect, test } from "vitest";
import { loadEngine } from "../engine/engine.ts";
import { type Entity2014, engine2014 } from "../engine/engine-2014.ts";
import { getCharacter } from "../storage/characters.ts";
import { addCharacter, flushAutosave, useCharacter } from "./character.ts";

beforeAll(() => loadEngine());

const empty = () => ({ entity: engine2014().emptyCharacter() });
const named = (entity: Entity2014, name: string) => engine2014().setValue(entity, "name", name);
const changes = () => useCharacter.getState().changes;

test("each change of the user counts, and a save and a change of the view do not; a change of the view saves too", async () => {
  const id = await addCharacter(empty());
  useCharacter.getState().load(id, empty());
  const { sheetChange, update, viewChange } = useCharacter.getState();
  const start = changes();

  viewChange((entity) => named(entity, "Pike"));
  await flushAutosave();
  expect((await getCharacter(id))?.name).toBe("Pike");
  expect(changes()).toBe(start);

  sheetChange(({ entity }) => ({ entity: named(entity, "Mara") }));
  update((entity) => engine2014().setValue(entity, "details", { playerName: "Sam" }));
  await flushAutosave();
  expect(changes()).toBe(start + 2);

  // The play state is part of the character, and a change to what was there does not count.
  sheetChange(({ play }) => ({ play: { ...play, tempHp: 4 } }));
  sheetChange(({ play }) => ({ play: { ...play, tempHp: 4 } }));
  await flushAutosave();
  expect(changes()).toBe(start + 3);
  expect((await getCharacter(id))?.play).toMatchObject({ tempHp: 4 });

  useCharacter.getState().load(id, empty());
  expect(changes()).toBe(start + 4);
});
