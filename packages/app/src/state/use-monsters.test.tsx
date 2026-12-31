// The load of the creatures (docs/design/wild-shape.md "The monsters file"), and their join with the packs that are on
// ("The creatures of each source").
import "fake-indexeddb/auto";
import { isMonstersLoaded2014 } from "@orc-alchemy/engine/2014";
import { act, renderHook, waitFor } from "@testing-library/react";
import { expect, test, vi } from "vitest";
import { LANTERN_MOTH } from "../components/stat-block-gallery.tsx";
import { characterOf } from "../engine/character-2014.ts";
import { addAClass } from "../engine/class-block.ts";
import { engine2014, loadEngine2014 } from "../engine/engine-2014.ts";
import { loadMonsters } from "../engine/monsters.ts";
import { useHomebrew } from "./homebrew.ts";
import { useMonsters } from "./use-monsters.ts";

vi.mock("../engine/monsters.ts", async (original) => {
  const module = await original<typeof import("../engine/monsters.ts")>();
  return { ...module, loadMonsters: vi.fn(module.loadMonsters) };
});

const MARSH_BEASTS = `{:orcpub.dnd.e5/monsters
 {:wolf {:key :wolf :name "Marsh Wolf" :option-pack "Marsh Beasts" :size :large :type :beast :challenge 1}
  :lantern-moth {:key :lantern-moth :name "Lantern Moth" :option-pack "Marsh Beasts" :size :small :type :beast}}}`;

test("a druid in a form, and a hook that wants nothing, do not load the file; a load that fails works again after a retry", async () => {
  await loadEngine2014();
  const { NEW_PLAY, emptyCharacter, setClassLevel, startForm } = engine2014();
  const druid = characterOf({ entity: setClassLevel(addAClass(emptyCharacter(), "druid", {}), "druid", 2) });
  const inForm = characterOf({
    entity: druid.entity,
    play: { ...NEW_PLAY, form: startForm(druid.play, { source: "wild-shape", creature: LANTERN_MOTH }).form },
  });
  expect(inForm.play.form?.creature.name).toBe("Lantern Moth");
  const { result, rerender } = renderHook(({ wanted }) => useMonsters(wanted), { initialProps: { wanted: false } });
  expect(loadMonsters).not.toHaveBeenCalled();
  expect(isMonstersLoaded2014()).toBe(false);
  expect(result.current).toMatchObject({ creatures: undefined, problem: null });

  vi.mocked(loadMonsters).mockRejectedValueOnce(new Error("no connection"));
  rerender({ wanted: true });
  await waitFor(() => expect(result.current.problem).toBe("The creatures could not load: no connection"));
  expect(result.current.creatures).toBeUndefined();
  act(() => result.current.retry());
  await waitFor(() => expect(result.current.creatures).toHaveLength(317));
  expect(result.current.problem).toBeNull();
});

test("a pack creature has the name of its pack, and replaces the SRD creature with its key", async () => {
  const [one, two] = [renderHook(() => useMonsters()), renderHook(() => useMonsters())];
  await waitFor(() => expect(one.result.current.creatures).toBeDefined());
  await waitFor(() => expect(two.result.current.creatures).toBe(one.result.current.creatures));
  const srdOnly = one.result.current.creatures;
  await act(() => useHomebrew.getState().load("Marsh Beasts.orcbrew", MARSH_BEASTS));
  const { creatures = [] } = one.result.current;
  expect(creatures).not.toBe(srdOnly);
  expect(two.result.current.creatures).toBe(creatures);
  expect(creatures).toHaveLength(318);
  const named = (key: string) => creatures.filter(({ record }) => record.key === key).map(({ record, pack }) => [record.name, pack]);
  expect(named("wolf")).toEqual([["Marsh Wolf", "Marsh Beasts"]]);
  expect(named("lantern-moth")).toEqual([["Lantern Moth", "Marsh Beasts"]]);
  expect(named("black-bear")).toEqual([["Black Bear", undefined]]);
  one.rerender();
  expect(one.result.current.creatures).toBe(creatures);

  await act(() => useHomebrew.getState().setPackDisplayName("Marsh Beasts", "Beasts of the marsh"));
  expect(one.result.current.creatures?.find(({ record }) => record.key === "wolf")?.pack).toBe("Beasts of the marsh");
  await act(() => useHomebrew.getState().setPackEnabled("Marsh Beasts", false));
  expect(one.result.current.creatures).toHaveLength(317);
});
