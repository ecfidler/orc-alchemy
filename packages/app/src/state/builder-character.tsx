// The character that the builder's controls work on (ORC-598, docs/design/level-up.md "The draft"). Each control reads
// and changes its character through this module, and not through the store of the open character. On a builder step it
// is the open character. The Level up popup gives its controls a draft (BuilderCharacterProvider): a character that is
// apart from the open one, and that nothing saves.
import { createContext, type ReactNode, useContext } from "react";
import { createStore, type StoreApi, useStore } from "zustand";
import type { SavedCharacter } from "../engine/character-2014.ts";
import type { Content } from "../engine/engine.ts";
import type { Entity2014, StoredPlay } from "../engine/engine-2014.ts";
import { type SheetMutation, useCharacter, useCharacterBuild, useContentWith } from "./character.ts";

/** What a control knows of its character. The store of the open character has these members too, with more. */
export interface BuilderCharacter {
  entity: Entity2014 | null;
  /** The play state, or null with no character. */
  play: StoredPlay | null;
  /** The custom content of the character, or undefined with none. */
  custom: object | undefined;
  /** Applies an engine mutation. The custom content stays. When the mutation throws, nothing changes. */
  update: (mutate: (entity: Entity2014) => Entity2014) => void;
  /** Replaces the custom content and changes the character in one change: the entity, the play state, or the two. */
  updateWithCustom: (custom: object | undefined, mutate: SheetMutation) => void;
  /** As update, for a change that can change the play state too, such as a pick whose item has spent uses. */
  updateWithPlay: (mutate: SheetMutation) => void;
}

/** The store of a character for the controls: the open character (useCharacter), or a draft (createDraft). */
type BuilderCharacterStore = Pick<StoreApi<BuilderCharacter>, "getState" | "getInitialState" | "subscribe">;

const BuilderCharacterContext = createContext<BuilderCharacterStore>(useCharacter);

/** The controls in `children`, and the dialogs that they open, work on the character of `store` in place of the open character. */
export function BuilderCharacterProvider({ store, children }: { store: BuilderCharacterStore; children: ReactNode }) {
  return <BuilderCharacterContext.Provider value={store}>{children}</BuilderCharacterContext.Provider>;
}

/** The store of a draft that starts as `character`. It is only in memory: it has no storage id, and autosave does not see it. */
export function createDraft({ entity, play, custom }: SavedCharacter): StoreApi<BuilderCharacter> {
  return createStore<BuilderCharacter>()((set, get) => {
    const write = (custom: object | undefined, mutate: SheetMutation) => {
      const { entity, play } = get();
      if (entity === null || play === null) throw new Error("The draft has no character");
      set({ entity, play, ...mutate({ entity, play }), custom });
    };
    return {
      entity,
      play,
      custom,
      update: (mutate) => write(get().custom, ({ entity }) => ({ entity: mutate(entity) })),
      updateWithCustom: write,
      updateWithPlay: (mutate) => write(get().custom, mutate),
    };
  });
}

/** The store of the character that the controls work on, for an event handler: getState gives the character as it is then. */
export const useBuilderCharacterStore = (): BuilderCharacterStore => useContext(BuilderCharacterContext);

/** A part of the character that the controls work on. The component renders again when that part changes. */
export function useBuilderCharacter<T>(select: (character: BuilderCharacter) => T): T {
  return useStore(useBuilderCharacterStore(), select);
}

/** What the character builds against: the loaded content with the custom content of the character (characterContent). */
export function useBuilderContent(): Content {
  return useContentWith(useBuilderCharacter((character) => character.custom));
}

/**
 * The character that the controls work on, built with its content, as { entity, play, content, built, selections,
 * contributions, sheet }; the parts of the character are null with no character. A control that needs only the entity or the content uses the
 * hooks above, which build nothing. A page of the open character uses useOpenCharacter.
 */
export function useBuilderEvaluation() {
  const entity = useBuilderCharacter((character) => character.entity);
  const play = useBuilderCharacter((character) => character.play);
  const content = useBuilderContent();
  return { entity, play, content, ...useCharacterBuild(entity, content, play) };
}
