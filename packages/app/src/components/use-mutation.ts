// useMutation (ORC-58), which makes an engine mutation with the loaded content, on the character that the controls
// work on (state/builder-character.tsx). A refusal of the engine shows in the status toast of the builder (ORC-343).
// usePendingMutation (ORC-369) makes it after the next paint, so the button that started it shows that it is busy first.
import { useRef, useState } from "react";
import { flushSync } from "react-dom";
import { optionsOf } from "../engine/character-2014.ts";
import type { Entity2014, EvaluateOptions2014 } from "../engine/engine-2014.ts";
import { useBuilderCharacterStore, useBuilderContent } from "../state/builder-character.tsx";
import { useBuilderStatus } from "./builder-context.tsx";

/** A change of a character, such as `(entity, options) => engine2014().addClass(entity, "fighter", options)`. */
export type Mutation = (entity: Entity2014, options: EvaluateOptions2014) => Entity2014;

/**
 * The function that makes an engine mutation with the loaded content. When the engine refuses it, its message shows
 * in the status toast of the builder (docs/design/character-builder.md, "A pick that the character cannot take"): an
 * inline text that comes and goes would move the page. The function returns false after a refusal, and else true.
 */
export function useMutation(): (mutate: Mutation) => boolean {
  const character = useBuilderCharacterStore();
  const content = useBuilderContent();
  const say = useBuilderStatus();
  return function run(mutate: Mutation) {
    try {
      character.getState().update((entity) => mutate(entity, optionsOf(content)));
      return true;
    } catch (error) {
      say(error instanceof Error ? error.message : String(error), "error");
      return false;
    }
  };
}

/** Calls `then` after the browser paints the next frame: a timeout from the frame callback runs after its paint. */
export function afterPaint(then: () => void) {
  if (typeof requestAnimationFrame === "function") requestAnimationFrame(() => setTimeout(then, 0));
  else setTimeout(then, 0);
}

/**
 * A mutation that starts from a button and can take more than a frame, such as a pick (docs/design/character-builder.md,
 * "A pick that is on its way"). `later(id, mutate)` adds `id` to `pending` at once, and makes the mutation after the
 * next paint, so the button can show that it is busy before the work starts. The mutation and the end of `pending`
 * come in one render, so the button stops being busy when the result shows. Each id stays in `pending` until its own
 * mutation is made, also when the user starts another one in the same frame. A second call with an id that is still
 * pending does nothing, so a double click picks once. `whileBusy(id, work)` does the same for work that is not one
 * mutation, such as the plan of a pick that asks first (ORC-376): `id` is pending until `work` returns. With `defer`
 * false, both do the work at once, for a control that has no busy look, and `pending` stays empty.
 */
export function usePendingMutation(defer = true): {
  pending: ReadonlySet<string>;
  later: (id: string, mutate: Mutation) => void;
  whileBusy: (id: string, work: () => void) => void;
} {
  const run = useMutation();
  const [pending, setPending] = useState<ReadonlySet<string>>(() => new Set());
  const queued = useRef(new Set<string>());
  function whileBusy(id: string, work: () => void) {
    if (!defer) {
      work();
      return;
    }
    if (queued.current.has(id)) return;
    queued.current.add(id);
    setPending((now) => new Set(now).add(id));
    afterPaint(() =>
      // In one render before the next input, so a click after it sees the new picks.
      flushSync(() => {
        queued.current.delete(id);
        work();
        setPending((now) => {
          const next = new Set(now);
          next.delete(id);
          return next;
        });
      }),
    );
  }
  const later = (id: string, mutate: Mutation) => whileBusy(id, () => void run(mutate));
  return { pending, later, whileBusy };
}
