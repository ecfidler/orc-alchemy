// The character that the builder's controls work on (ORC-598, docs/design/level-up.md "The draft"). Each control reads
// and changes its character through this module, and not through the store of the open character. On a builder step it
// is the open character. The Level up popup gives its controls a draft (BuilderCharacterProvider): a character that is
// apart from the open one, and that nothing saves.
import { createContext, type ReactNode, useContext } from "react";
import { createStore, type StoreApi, useStore } from "zustand";
import { characterContent } from "../engine/custom.ts";
import type { Content, StrictEntity } from "../engine/engine.ts";
import { useCharacter, useCharacterBuild } from "./character.ts";
import { useHomebrew } from "./homebrew.ts";

/** What a control knows of its character. The store of the open character has these members too, with more. */
export interface BuilderCharacter {
  entity: StrictEntity | null;
  /** The custom content of the character, or undefined with none. */
  custom: object | undefined;
  /** Applies an engine mutation. The custom content stays. When the mutation throws, nothing changes. */
  update: (mutate: (entity: StrictEntity) => StrictEntity) => void;
  /** Replaces the custom content and applies an engine mutation in one change. */
  updateWithCustom: (custom: object | undefined, mutate: (entity: StrictEntity) => StrictEntity) => void;
}

/** The store of a character for the controls: the open character (useCharacter), or a draft (createDraft). */
type BuilderCharacterStore = Pick<StoreApi<BuilderCharacter>, "getState" | "getInitialState" | "subscribe">;

const BuilderCharacterContext = createContext<BuilderCharacterStore>(useCharacter);

/** The controls in `children`, and the dialogs that they open, work on the character of `store` in place of the open character. */
export function BuilderCharacterProvider({ store, children }: { store: BuilderCharacterStore; children: ReactNode }) {
  return <BuilderCharacterContext.Provider value={store}>{children}</BuilderCharacterContext.Provider>;
}

/**
 * The store of a draft that starts as `entity` with the custom content `custom`. It is only in memory: it has no
 * storage id, and autosave does not see it.
 */
export function createDraft(entity: StrictEntity, custom: object | undefined): StoreApi<BuilderCharacter> {
  return createStore<BuilderCharacter>()((set, get) => ({
    entity,
    custom,
    update: (mutate) => get().updateWithCustom(get().custom, mutate),
    updateWithCustom: (custom, mutate) => {
      const { entity } = get();
      if (entity === null) throw new Error("The draft has no character");
      set({ entity: mutate(entity), custom });
    },
  }));
}

/** The store of the character that the controls work on, for an event handler: getState gives the character as it is then. */
export const useBuilderCharacterStore = (): BuilderCharacterStore => useContext(BuilderCharacterContext);

/** A part of the character that the controls work on. The component renders again when that part changes. */
export function useBuilderCharacter<T>(select: (character: BuilderCharacter) => T): T {
  return useStore(useBuilderCharacterStore(), select);
}

/** What the character builds against: the loaded content with the custom content of the character (characterContent). */
export function useBuilderContent(): Content {
  const custom = useBuilderCharacter((character) => character.custom);
  const content = useHomebrew((state) => state.content);
  return characterContent(content, custom);
}

/**
 * The character that the controls work on, built with its content, as { entity, content, built, sheet, selections };
 * built, sheet and selections are null with no character. A page of the open character uses useOpenCharacter.
 */
export function useBuiltCharacter() {
  const entity = useBuilderCharacter((character) => character.entity);
  const content = useBuilderContent();
  return { entity, content, ...useCharacterBuild(entity, content) };
}
