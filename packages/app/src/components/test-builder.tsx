// A test helper for the steps of the builder (ORC-347, ORC-348): a new fighter, open in the builder on a step, and
// the reset of the character and the packs after each test.
import { act, cleanup, render } from "@testing-library/react";
import { type CharacterBuild, evaluationOf, optionsOf, type UnbuiltCharacter } from "../engine/character-2014.ts";
import { addAClass } from "../engine/class-block.ts";
import { engine2014 } from "../engine/engine-2014.ts";
import { withPicks } from "../engine/test-characters.ts";
import { useCharacter } from "../state/character.ts";
import { useHomebrew } from "../state/homebrew.ts";
import { Builder } from "./Builder.tsx";

/** Unmounts the builder, closes the character and removes each pack. Give it to afterEach. */
export async function resetBuilder(): Promise<void> {
  cleanup();
  useCharacter.setState({ id: null, entity: null, play: null, custom: undefined, dirty: false });
  for (const { id } of useHomebrew.getState().packs) await useHomebrew.getState().remove(id);
}

/** The character, open in the builder on the step, or on its first step. */
export function openStep(step: string | undefined, character: UnbuiltCharacter): void {
  act(() => useCharacter.getState().load("builder-test", character));
  render(<Builder step={step} />);
}

/** What the engine builds from the open character, with the loaded packs. */
export const openBuild = (): CharacterBuild => evaluationOf(useCharacter.getState().entity!, useHomebrew.getState().content);

/** A new fighter with these picks, made with the loaded packs, open in the builder on the step. */
export function openFighter(step: string, picks: [path: string[], key: string][] = []): void {
  const content = useHomebrew.getState().content;
  const start: UnbuiltCharacter = { entity: addAClass(engine2014().emptyCharacter(), "fighter", optionsOf(content)) };
  openStep(step, withPicks(start, picks, content));
}
