import { useEffect, useRef, useState } from "react";
import type { Content } from "../engine/engine.ts";

/**
 * The value that `steps` makes for the content, in short parts between the frames, as a features table that takes a
 * build at each level: `known` while it is made already, else null until the steps end. `id` names what the steps
 * make: a new content or a new id starts new steps. The steps keep what they make for the content (../engine/class-steps.ts),
 * and `known` reads it.
 */
export function useMadeInParts<T>(content: Content, id: string, known: T | undefined, steps: () => Generator<void, T>): T | null {
  const [made, setMade] = useState<{ content: Content; id: string; value: T } | null>(null);
  const start = useRef(steps);
  start.current = steps;
  const isKnown = known !== undefined;
  useEffect(() => {
    if (isKnown) return;
    const run = start.current();
    let timer: ReturnType<typeof setTimeout>;
    const part = () => {
      const until = performance.now() + 12;
      for (;;) {
        const step = run.next();
        if (step.done) return setMade({ content, id, value: step.value });
        if (performance.now() > until) break;
      }
      timer = setTimeout(part, 0);
    };
    timer = setTimeout(part, 0);
    return () => clearTimeout(timer);
  }, [content, id, isKnown]);
  return known ?? (made?.content === content && made.id === id ? made.value : null);
}
